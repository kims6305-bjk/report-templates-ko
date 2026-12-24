import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('critical-path-planner'));
const bar = (p, id, cls) => p.document.querySelector(`[data-bar="${id}"]`).querySelector(cls);
const num = (e, k) => Number(e.getAttribute(k));

test('정상: 샘플 25일, 2027-02-05 금요일 완료', () => {
  const p = page();
  // 가장 긴 길 A4+B6+E8+G5+H2 = 25. 월요일 시작 25작업일 = 5주 → 1/4 + 32일 = 2/5(금)
  assert.equal(p.text('total'), '25일');
  assert.equal(p.text('end'), '2027.2.5 (금)');
  assert.equal(p.text('path'), 'A → B → E → G → H');
  assert.match(p.text('due'), /남는 날 없음/); // 마감일 당일
  // C: 빠른 시작 4, 종료 7. F 6일은 G 시작 18 전까지 → 총여유 18-6-7 = 5
  assert.match(p.document.querySelector('[data-f="C"]').textContent, /5일/);
});
test('경계: 기간 0001은 1일, 0·1만2천·음수는 오류', () => {
  const p = page();
  p.set('d-E', '0001');
  // E=1이면 A4+B6+1+5+2=18, A4+C3+F6+G5+H2=20
  assert.equal(p.text('total'), '20일');
  for (const v of ['0', '1만2천', '-3', '1000', '']) {
    p.set('d-E', v);
    assert.equal(p.text('total'), '–');
    assert.match(p.text('errs'), /E 기간.*오류가 나기 전 계산/);
  }
});
test('경계: 일정이 줄어도 기준안 위치가 끝까지 보인다', () => {
  const p = page();
  p.set('d-E', '1');
  // 폭 800, 왼쪽 8, 오른쪽 84 → 하루 (800-92)/25 = 28.32. H 기준안 23~25일 → 659.4 ~ 716
  assert.equal(num(bar(p, 'H', '.gh'), 'x1'), 659.4);
  assert.equal(num(bar(p, 'H', '.gh'), 'x2'), 716);
  assert.ok(bar(p, 'G', '.gh'));
});
test('경계: 1일짜리 막대가 완료선을 넘지 않는다', () => {
  const p = page();
  for (const id of ['D', 'E', 'F', 'G', 'H']) p.click('x-' + id);
  p.check('wk', false);
  p.set('p-C', 'A'); p.set('d-A', '363'); p.set('d-B', '2');
  p.$('chart').clientWidth = 360;
  p.set('d-C', '1');
  assert.equal(p.text('total'), '365일');
  // 하루 (360-92)/365 = 0.734. C의 끝 364일 → 8+267.27 = 275.3, 완료선 276
  const b = bar(p, 'C', '.bar');
  assert.ok(Math.abs(num(b, 'x') + num(b, 'width') - 275.3) < 0.05);
});
test('경계: 평일 공휴일, 주말 시작, 미확인 연도를 알린다', () => {
  const p = page();
  // 2/8(월)·2/9(화)는 2027년 공휴일. 25작업일이면 3/12(금)까지라 3/1도 들어간다 → 3일
  p.set('start', '2027-02-08');
  assert.match(p.text('hol'), /공휴일 3일.*2027\.2\.8.*2027\.2\.9.*2027\.3\.1/);
  p.set('start', '2027-01-09'); // 토요일 → 11일(월)부터
  assert.match(p.text('hol'), /주말이라 2027\.1\.11 \(월\)/);
  p.set('start', '2027-12-20');
  assert.match(p.text('hol'), /공휴일 미확인 연도: 2028년/);
});
test('경계: 한 해 전체의 평일 공휴일은 2026년 16일, 2027년 15일', () => {
  // 2026년(목~목)과 2027년(금~금)은 52주 + 평일 하루 = 261작업일. A를 261-(6+8+5+2)=240일로 두면 12/31에 끝난다
  for (const [y, end, days] of [[2026, '2026.12.31 (목)', 16], [2027, '2027.12.31 (금)', 15]]) {
    const p = page();
    p.set('d-A', '240');
    p.set('start', y + '-01-01');
    assert.equal(p.text('end'), end);
    assert.match(p.text('hol'), new RegExp('공휴일 ' + days + '일'));
    assert.doesNotMatch(p.text('hol'), /미확인/);
  }
});
test('경계: 순환 참조와 CSV 수식', () => {
  const p = page();
  p.set('t-A', '=1+1');
  p.click('csv');
  assert.match(p.blobs[0], /"A","'=1\+1","4"/);
  p.set('p-A', 'H');
  assert.match(p.text('errs'), /순환 참조/);
});
