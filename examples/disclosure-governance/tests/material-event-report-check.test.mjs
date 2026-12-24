import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => { const p = open(curated('material-event-report-check')); for (const k in o) p.set(k, o[k]); return p; };
const asset = (o) => page({ ev: 'assbuy', bk: '0', ...o });
const cells = (p, i = 0) => p.document.querySelectorAll('#rows tr')[i].children.map((c) => c.textContent);
const due = (p) => p.document.querySelector('#due strong').textContent;

test('영업양수 처음 데이터', () => {
  // 자산 max(41,300, 52,500) ÷ 482,000 = 10.892% → 이상, 매출 29,800÷356,000 = 8.370%, 부채 18,400÷211,000 = 8.720%
  // 2026-12-24(목) 다음 날은 성탄절, 토, 일 → 12/28(월)
  const p = page();
  assert.deepEqual(cells(p).slice(3), ['48,200', '10.89%', '이상']);
  assert.deepEqual(cells(p, 1).slice(4), ['8.37%', '미달']); assert.deepEqual(cells(p, 2).slice(4), ['8.72%', '미달']);
  assert.equal(due(p), '2026년 12월 28일(월)');
});
test('기준과 같으면 해당, 1원 모자라면 미달이고 표시도 어긋나지 않는다', () => {
  // 100,000의 10% = 10,000
  const a = asset({ pr: '10,000', ta: '100,000' });
  assert.deepEqual(cells(a).slice(4), ['10.00%', '이상']); assert.match(a.text('verdict'), /10,000백만원과 같습니다/);
  assert.deepEqual(cells(asset({ pr: '9,999.999999', ta: '100,000' })).slice(4), ['9.99%', '미달']);
  // 100.004 − 100 = 0.004
  assert.match(asset({ pr: '100.004', ta: '1,000' }).text('verdict'), /100백만원보다 0\.004백만원 많습니다/);
});
test('기준 비율의 소수를 버리지 않는다', () => {
  // 10,002 ÷ 100,000 = 10.002% < 10.004%
  const p = asset({ pr: '10,002', ta: '100,000', th: '10.004' });
  assert.deepEqual(cells(p).slice(4), ['10.002%', '미달']); assert.match(p.text('basis'), /0개가 10\.004% 이상/);
  // 0.1 ÷ 1 = 10% < 10.000001%
  assert.deepEqual(cells(asset({ pr: '0.1', ta: '1', th: '10.000001' })).slice(4), ['10.00%', '미달']);
});
test('잘못된 금액은 읽지 않는다', () => {
  for (const bad of ['1,00', '1만2천', '-5', '', '99.9999999', '1e3']) {
    const p = asset({ pr: bad, ta: '1,000' }); assert.notEqual(p.text('prE'), '', bad); assert.equal(cells(p)[5], '입력 필요');
    assert.match(p.text('att'), /판정 대기/);
  }
  const z = asset({ pr: '100', ta: '0' }); assert.equal(cells(z)[4], '–'); assert.match(z.text('taE'), /0으로는/);
  assert.match(asset({ pr: '100', ta: '1,000', th: '' }).text('verdict'), /기준 비율을 넣어야/);
});
test('휴일이 두 달 이어져도 끝까지 민다', () => {
  // 부도 발생 2026-01-01, 1/2부터 3/4까지 모두 휴일로 넣으면 첫 영업일은 3/5(목)
  const list = []; for (let t = Date.UTC(2026, 0, 2); t <= Date.UTC(2026, 2, 4); t += 864e5) list.push(new Date(t).toISOString().slice(0, 10) + ' 가상 휴일');
  assert.equal(due(page({ ev: 'bounce', date: '2026-01-01', hol: list.join('\n') })), '2026년 3월 5일(목)');
});
test('노동절 대체공휴일과 미확인 연도', () => {
  // 2027-04-30(금) 다음 날 5/1(토), 5/2(일), 5/3(대체) → 5/4(화)
  assert.equal(due(page({ ev: 'bounce', date: '2027-04-30' })), '2027년 5월 4일(화)');
  // 2027-12-31(금) 다음 날 2028-01-01은 토 → 목록이 없어 1/3(월), 미확인으로 알림
  const p = page({ ev: 'bounce', date: '2027-12-31' });
  assert.equal(due(p), '2028년 1월 3일(월)'); assert.match(p.text('due'), /2028년은 공휴일 미확인 연도/);
});
test('납입 1주 전이 휴일이면 앞당기고 문구가 그렇게 말한다', () => {
  // 납입 2027-01-01 − 7일 = 12/25(성탄절) → 직전 영업일 12/24. 다음 날 기한 12/28보다 이르다
  const p = page({ ev: 'cb', date: '2026-12-24', pay: '2027-01-01' });
  assert.equal(due(p), '2026년 12월 24일(목)'); assert.match(p.text('set'), /납입 1주 전 날짜는 반대로 직전 영업일로 앞당김/);
});
test('일반 기한을 바꾸면 합병 메모도 바뀐다', () => {
  // 합병 3일: 2026-04-06(월) → 4/9(목)
  const p = page({ ev: 'merge', date: '2026-04-06', d1: '2' });
  assert.equal(due(p), '2026년 4월 9일(목)'); assert.match(p.text('due'), /다른 사유는 발생일 뒤 2일까지/);
});
test('휴일 이름의 태그는 실행되지 않는다', () => {
  const p = page({ ev: 'bounce', date: '2026-04-06', hol: '2026-04-07 <img src=x>' });
  assert.equal(due(p), '2026년 4월 8일(수)'); assert.equal(p.document.querySelectorAll('img').length, 0);
});

test('전환사채는 2025-07-22 전 발생분에 납입 1주 전 기한을 쓰지 않는다', () => {
  // 2025-07-21(월) 발생, 납입 7/25(금): 다음 날 7/22(화). 1주 전 7/18을 쓰지 않는다
  const a = page({ ev: 'cb', date: '2025-07-21', pay: '2025-07-25' });
  assert.equal(due(a), '2025년 7월 22일(화)'); assert.match(a.text('due'), /시행 전에 발생한 건/);
  // 2025-07-22(화) 발생, 납입 7/30(수): 1주 전 7/23(수)과 다음 날 7/23이 같다. 납입 7/29면 7/22(화)
  assert.equal(due(page({ ev: 'cb', date: '2025-07-22', pay: '2025-07-30' })), '2025년 7월 23일(수)');
  assert.equal(due(page({ ev: 'cb', date: '2025-07-22', pay: '2025-07-29' })), '2025년 7월 22일(화)');
});
test('영업 일부 정지의 10%는 가정이라고 결과 옆에 적는다', () => {
  // 매출 40,000 ÷ 356,000 = 11.235% → 이상
  const p = page({ ev: 'stop', stop: 'part', sa: '40,000' });
  assert.deepEqual(cells(p).slice(4), ['11.23%', '이상']); assert.match(p.text('verdict'), /10%는 가정이니/);
  assert.doesNotMatch(page().text('verdict'), /가정/);
});
test('만기 연장 가능 사채는 고시 사채일 때만 해당한다', () => {
  // 2026-04-06(월) 다음 날 4/7(화)
  const p = page({ ev: 'perp', date: '2026-04-06' }); assert.equal(due(p), '2026년 4월 7일(화)');
  const g = p.document.querySelector('[data-g="major"]'); g.checked = false; g.dispatch('input');
  assert.match(p.text('verdict'), /해당하지 않는 것으로.*고시한 사채가 아닌/);
});
test('대조한 서류에는 표시가 없고 확인하지 못한 고시 사채에는 표시가 있다', () => {
  const marks = (ev) => page({ ev }).document.querySelectorAll('#att label').map((l) => l.textContent.includes('원문 확인'));
  assert.deepEqual(marks('bounce'), [false]); assert.deepEqual(marks('bank'), [false]); assert.deepEqual(marks('merge'), [false, false, false]);
  assert.match(page({ ev: 'perp' }).text('basis'), /고시 본문을 확인하지 못함[^\n]*?원문 확인/);
  assert.match(page({ ev: 'merge' }).text('att'), /제4-5조.*이 목록에 없으니/);
});
test('2027년 2월 4일 시행 예정본은 확인하지 못했다고 알린다', () => {
  // 2027-02-03(수) 발생 → 2/4(목)부터 안내, 2/2(화) 발생 → 2/3은 안내 없음
  assert.match(page({ ev: 'bounce', date: '2027-02-03' }).text('due'), /2027년 2월 4일 시행 예정/);
  assert.doesNotMatch(page({ ev: 'bounce', date: '2027-02-02' }).text('due'), /시행 예정/);
});
