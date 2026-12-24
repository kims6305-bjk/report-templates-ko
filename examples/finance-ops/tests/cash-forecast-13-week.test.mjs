import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers/page.mjs';

const open = () => load('cash-forecast-13-week', { today: '2027-01-06' }); // 다음 월요일 = 2027-01-11
const wk = o => Array.from({ length: 13 }, (_, i) => o[i + 1] ?? 0);
const plan = (start, keep) => ({ start, keep, rows: [
  { id: 'a', g: 'in', name: '입금', v: wk({ 1: 30, 3: 100, 13: 10 }) },
  { id: 'b', g: 'out', name: '출금', v: wk({ 1: 60, 2: 50 }) },
] });
const n = s => Number(s.replace(/,/g, '').replace('−', '-') || 0);
const cell = (p, k) => n(p.q(`[data-c="${k}"]`).textContent);

test('정상: 기말잔액, 최저 주차, 필요 조달액', () => {
  const r = plain(open().win.__cf13.compute(plan(100, 50), { delay: 0, grow: 0 }));
  // W1 100+30−60 = 70, W2 70−50 = 20, W3 20+100 = 120, W4~W12 그대로, W13 +10 = 130
  assert.deepEqual(r.end, [70, 20, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 130]);
  assert.equal(r.minIdx, 1);
  assert.equal(r.need, 30); // 유지잔액 50 − 최저 20
  assert.deepEqual(r.low, [1]);
  assert.deepEqual(r.neg, []);
});

test('정상: 입금 1주 지연과 지출 10% 증가', () => {
  const r = plain(open().win.__cf13.compute(plan(100, 50), { delay: 1, grow: 10 }));
  // 출금 66, 55. 입금은 W2 30, W4 100, W13분 10은 계획 밖
  // W1 100−66 = 34, W2 34+30−55 = 9, W3 9, W4 109
  assert.deepEqual(r.end.slice(0, 4), [34, 9, 9, 109]);
  assert.equal(r.end[12], 109);
  assert.equal(r.pushed, 10);
  assert.equal(r.need, 41); // 50 − 9
});

test('경계: 최저잔액이 유지잔액과 같으면 미달이 아니다', () => {
  const r = plain(open().win.__cf13.compute(plan(100, 20), { delay: 0, grow: 0 }));
  assert.equal(r.need, 0);
  assert.deepEqual(r.low, []);
});

test('경계: 기초잔액 0이면 음수 주차와 조달액이 나온다', () => {
  const r = plain(open().win.__cf13.compute(plan(0, 50), { delay: 0, grow: 0 }));
  // W1 −30, W2 −80, W3 20
  assert.deepEqual(r.neg, [0, 1]);
  assert.equal(r.need, 130); // 50 − (−80)
});

test('샘플 첫 주: 화면 표의 값을 손으로 더한 값과 대조', () => {
  const p = open();
  // W1 = 1/11(월)~1/17. 입금 180
  // 출금: 매입채무 120 + 원천세 48·4대보험 52(1/10이 일요일이라 1/11) + 법인카드 38(1/15 금) = 258
  // 기말 520 + 180 − 258 = 442
  assert.equal(cell(p, 'in-0'), 180);
  assert.equal(cell(p, 'out-0'), 258);
  assert.equal(cell(p, 'end-0'), 442);
});

test('표 합계: 시나리오를 켜도 행 합과 열 합이 맞는다', () => {
  const p = open();
  p.type('delay', '2'); p.type('grow', '7');
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} ≠ ${b}`);
  for (const [g, tot, adj] of [['in', 'in', 'adjIn'], ['out', 'out', 'adjOut']]) {
    const ids = plain(p.win.__cf13.state().rows).filter(r => r.g === g).map(r => r.id).concat(adj);
    near(ids.reduce((a, id) => a + cell(p, id + '-tot'), 0), cell(p, tot + '-tot'), g);
  }
  for (let i = 0; i < 13; i++) near(cell(p, 'open-' + i) + cell(p, 'in-' + i) - cell(p, 'out-' + i), cell(p, 'end-' + i), 'W' + (i + 1));
  near(cell(p, 'open-0') + cell(p, 'net-tot'), cell(p, 'end-12'), '기초+순증감');
});

test('경계: 잘못된 칸은 표시하고, 그 상태로는 CSV를 만들지 않는다', () => {
  for (const [v, why] of [['abc', '숫자만'], ['1,00', '쉼표 위치'], ['99999999', '한도 초과']]) {
    const p = open(), el = p.q('input[data-r="ar"][data-w="0"]');
    p.type(el, v);
    assert.equal(p.text('err-ar-0'), why);
    assert.match(p.text('cellNote'), /고치기 전 값 180 사용 중/);
    assert.equal(cell(p, 'end-0'), 442);
    p.click('saveCsv');
    assert.equal(p.files.length, 0);
    assert.equal(p.text('saveNote'), '잘못된 칸을 고친 뒤 저장하세요');
    p.type(el, '1,180');
    assert.equal(cell(p, 'end-0'), 1442); // 442 + 1,000
    p.click('saveCsv');
    assert.equal(p.files.length, 1);
  }
});

test('경계: 기초잔액·유지잔액의 빈칸은 0으로 바뀌지 않는다', () => {
  const p = open();
  p.type('start', '');
  assert.equal(p.text('startErr'), '입력 필요, 520 사용 중');
  p.type('keep', '-1');
  assert.equal(p.text('keepErr'), '0 이상만, 100 사용 중');
  p.click('saveCsv');
  assert.equal(p.files.length, 0);
});

test('경계: 납부일 이월은 공휴일·대체공휴일·노동절이 이어지면 계속 밀린다', () => {
  const s = open().win.__cf13.shift;
  // 10/10(일) → 10/11(월, 한글날 대체) → 10/12(화)
  assert.equal(s('2027-10-10', 'next'), '2027-10-12');
  // 5/1(토, 노동절) → 5/2(일) → 5/3(월, 노동절 대체) → 5/4(화). 5/5 어린이날에는 닿지 않는다
  assert.equal(s('2027-05-01', 'next'), '2027-05-04');
  // 7/17(토, 제헌절) → 7/18(일) → 7/19(월, 대체) → 7/20(화)
  assert.equal(s('2027-07-17', 'next'), '2027-07-20');
  // 휴일이 아닌 날은 그대로, 주말만 걸리면 월요일: 7/10(토) → 7/12(월)
  assert.equal(s('2027-11-10', 'next'), '2027-11-10');
  assert.equal(s('2027-07-10', 'next'), '2027-07-12');
  // 급여는 앞으로: 2026-09-25(금, 추석) → 9/24(목, 연휴) → 9/23(수)
  assert.equal(s('2026-09-25', 'prev'), '2026-09-23');
});

test('정상: 화면의 납부일과 주차가 공휴일 이월을 따른다', () => {
  // 2027-09-30(목)에 열면 10/4(월)부터 13주
  const a = load('cash-forecast-13-week', { today: '2027-09-30' });
  assert.equal(a.text('dueLine'), '이 기간 납부일: 원천세·4대보험 2027-10-12, 2027-11-10, 2027-12-10 / 부가세 2027-10-25');
  // 2026-12-24에 열면 W1 = 12/28~1/3, W2 = 1/4~1/10
  // 임차료 1/1(금)은 공휴일이라 1/2(토)·1/3(일)을 지나 1/4(월) = W2. 2/1(월) = W6, 3/1(월, 삼일절) → 3/2 = W10
  const b = load('cash-forecast-13-week', { today: '2026-12-24' });
  const rent = plain(b.win.__cf13.state().rows).find(r => r.id === 'rent').v;
  assert.deepEqual(rent, wk({ 2: 45, 6: 45, 10: 45 }));
  assert.equal(b.text('holWarn'), '');
});

test('경계: 공휴일 목록이 없는 연도는 화면과 CSV에 알린다', () => {
  // 2028-01-05(수)에 열면 1/10(월)부터 13주라 모두 2028년
  const p = load('cash-forecast-13-week', { today: '2028-01-05' });
  assert.match(p.text('holWarn'), /^2028년은 공휴일 미확인 연도/);
  assert.match(p.text('dueLine'), /2028-02-10\(공휴일 미확인\)/);
  p.click('saveCsv');
  assert.match(p.files[0].split('\r\n')[0], /2028년은 공휴일 미확인 연도/);
});
