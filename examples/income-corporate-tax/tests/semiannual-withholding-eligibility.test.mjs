import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, svgOverflow } from './dom.mjs';
const page = () => open(curated('semiannual-withholding-eligibility'));
const heads = (p, arr) => p.document.querySelectorAll('#months input').forEach((e, i) => { e.value = String(arr[i]); e.dispatch('input'); });
const table = (p) => p.document.querySelectorAll('#tb tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('정상: 2026년 인원 합 225명 → 2027년 신청 가능', () => {
  const p = page();
  // 17+17+18+18+19+19+20+21+20+19+19+18 = 225, 225÷12 = 18.75
  assert.match(p.text('avg'), /합계 225명 ÷ 12 = 평균 18\.75명/);
  assert.equal(p.text('vBig'), '신청 가능');
  // 2027-07-10은 토요일 → 07-12 월요일. 2028-01-10은 월요일이지만 공휴일 미확인
  assert.match(p.text('tl'), /2027\.07\.12 \(월\)/);
  assert.match(p.text('tl'), /2028\.01\.10 \(월\)\*/);
  assert.match(p.text('holNote'), /2028년은 공휴일 미확인 연도/);
});

test('정상: 늦춰지는 날짜 합과 이자 효과', () => {
  const p = page();
  // 상반기(7/12까지): 2/10→152, 3/10→124, 4/12→91, 5/10→63, 6/10→32, 7/12→0 = 462
  // 하반기(2028-1/10까지): 8/10→153, 9/10→122, 10/12→90, 11/10→61, 12/10→31, 0 = 457
  assert.deepEqual(table(p).map((r) => r[3]), ['152일', '124일', '91일', '63일', '32일', '0일', '153일', '122일', '90일', '61일', '31일', '0일']);
  // 3,200,000 × 919 × 3.5% ÷ 365 = 281,994.5 → 281,995 / 평균 919÷12 = 76.6 → 77일
  assert.match(p.text('cmpHead'), /평균 77일 늦게 납부 · 연 3\.5% 기준 이자 효과 281,995원/);
});

test('경계: 일요일 다음이 대체공휴일이면 하루 더 미룬다', () => {
  const p = page();
  // 2027-10-10 일 → 10-11 월(한글날 대체공휴일) → 10-12 화
  assert.equal(table(p)[8][1], '2027.10.12 (화)');
  p.set('year', '2026');
  // 2027-01-10 일 → 01-11 월
  assert.equal(table(p)[11][1], '2027.01.11 (월)');
  assert.equal(p.text('holNote'), '');
});

test('경계: 평균 정확히 20명은 충족, 한 명 넘으면 미충족', () => {
  const p = page();
  heads(p, Array(12).fill(20)); assert.equal(p.text('vBig'), '신청 가능');
  heads(p, [21, ...Array(11).fill(20)]); // 241 ÷ 12 = 20.08
  assert.equal(p.text('vBig'), '대상 아님');
  assert.match(p.text('vWhy'), /20\.08명으로 20명을 넘습니다/);
  assert.match(p.text('cmpTitle'), /참고용/);
});

test('경계: 금융·보험업은 인원과 무관하게 대상 아님', () => {
  const p = page();
  const r = p.document.querySelectorAll('input[name="ind"]')[1]; r.checked = true; r.dispatch('change');
  assert.equal(p.text('vBig'), '대상 아님');
});

test('경계: 빈칸·글자·음수·범위 밖은 이유를 알린다', () => {
  for (const bad of ['', '스물', '-3', '18.5']) {
    const p = page(); heads(p, [bad, ...Array(11).fill(18)]);
    assert.equal(p.text('vBig'), '입력 부족', bad); assert.match(p.text('mErr'), /^1월: /);
  }
  const p = page();
  p.set('year', '2050'); assert.equal(p.text('vBig'), '입력 확인'); assert.equal(table(p).length, 0); assert.notEqual(p.text('yearErr'), '');
  p.set('year', '2027'); p.set('rate', '150');
  assert.notEqual(p.text('rateErr'), ''); assert.doesNotMatch(p.text('cmpHead'), /이자 효과 [\d]/);
  p.set('rate', '3.5'); p.set('tax', '3백만'); assert.notEqual(p.text('taxErr'), ''); assert.doesNotMatch(p.text('cmpHead'), /[\d]원/);
});

test('그래프: 맨 오른쪽 막대의 값 라벨이 잘리지 않는다', () => {
  const p = page(), svg = () => p.document.querySelector('#chart svg');
  // 320만 × 6 = 1,920만
  assert.equal(svg().querySelectorAll('.lab').at(-1).textContent, '1,920만');
  for (const t of ['3,200,000', '3,333,333', '99,999,999,999', '1']) { p.set('tax', t); assert.deepEqual(svgOverflow(svg()), [], t); }
  p.set('tax', '99,999,999,999'); assert.equal(svg().querySelectorAll('.lab').at(-1).textContent, '6,000억');
});

test('안내: 반기납부에서 빠지는 세액 세 가지를 모두 적는다', () => {
  const t = page().document.body.textContent;
  for (const re of [/법인세법 제67조에 따라 처분된 상여·배당·기타소득/, /국제조세조정에 관한 법률 제13조 또는 제22조/, /소득세법 제156조의5/]) assert.match(t, re);
});
