import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('vat-filing-schedule'));
const rows = (p) => p.$('board').children.map((r) => r.textContent);

test('정상: 법인 2026년 2기 확정', () => {
  const p = page();
  // 12/31 + 25일 = 2027-01-25(월). 자료 수집은 14일 전 = 1/11(월). 12/19 → 1/11 = 12일 + 11일 = 23일
  assert.equal(p.text('legal'), '2027-01-25(월)');
  assert.equal(p.text('dn'), 'D-23');
  assert.equal(p.text('remain'), '6 / 6');
  // 1차 검토는 8일 전 = 1/17(일) → 앞 영업일 1/15(금). 나머지는 평일이라 조정 1건
  assert.match(rows(p)[2], /2027-01-17\(일\)2027-01-15\(금\)/);
  assert.equal(p.text('adjCount'), '1건');
  assert.equal(p.$('holWarn').hidden, true);
});
test('경계: 법정기한이 쉬는 날이면 앞이 아니라 뒤로 간다', () => {
  const p = page();
  p.set('yr', '2027'); p.set('half', '1');            // 2027-07-25(일) → 7/26(월)
  assert.equal(p.text('legal'), '2027-07-26(월)');
  p.set('yr', '2026'); p.set('kind', 'pre');          // 2026-04-25(토) → 4/27(월)
  assert.equal(p.text('legal'), '2026-04-27(월)');
});
test('경계: 연도를 넘겨 공휴일 목록이 없으면 알린다', () => {
  const p = page();
  p.set('yr', '2027');                                // 2027년 2기 → 2028-01-25
  assert.match(p.text('legal'), /^2028-01-25/);
  assert.match(p.text('holWarn'), /공휴일 미확인 연도: 2028년/);
});
test('경계: 간이과세는 기수와 무관하게 1년 단위', () => {
  const p = page();
  p.set('ty', 'simple'); p.set('half', '1');
  assert.equal(p.$('base').value, '2026-12-31');
  assert.equal(p.$('half').disabled, true);
});
test('경계: 당일과 지난 날', () => {
  const p = page();
  p.set('today', '2027-01-11'); assert.equal(p.text('dn'), 'D-DAY');
  p.set('today', '2027-01-12'); assert.equal(p.text('dn'), 'D+1');
});
test('잘못된 오늘 날짜는 직전 값으로 표시한다고 적는다', () => {
  const p = page();
  for (const v of ['', '2027-02-30', '글자']) {
    p.set('today', v);
    assert.match(p.text('todayErr'), /직전 정상 날짜 2026-12-19/);
    assert.equal(p.text('dn'), 'D-23');
  }
});
test('단계 완료 표시', () => {
  const p = page();
  const c = p.$('ck').querySelector('input'); c.checked = true; c.dispatch('change');
  assert.equal(p.text('remain'), '5 / 6');
  // 다음 단계는 11일 전 = 1/14(목). 12/19부터 26일
  assert.equal(p.text('dn'), 'D-26');
});
test('개인 예정신고 선택 요건과 간이 예정부과 문구', () => {
  const p = page();
  p.set('ty', 'indiv'); p.set('kind', 'pre');
  assert.match(p.text('ck'), /공급가액 또는 납부세액이 직전 과세기간의 1\/3에 미달/); assert.match(p.text('ck'), /조기환급/);
  p.set('ty', 'simple'); // 6/30 + 25일 = 2026-07-25(토) → 7/27(월)
  assert.equal(p.text('legal'), '2026-07-27(월)'); assert.match(p.text('nextLine'), /간이과세자 예정부과/);
});
test('좌표: 타임라인의 눈금·라벨·세로선이 겹치지 않는다', () => {
  const p = page(), px = (e, k) => +new RegExp('(?:^|;)' + k + ':(-?[\\d.]+)px').exec(e.getAttribute('style'))[1];
  let seen = 0;
  for (const ty of ['corp', 'indiv', 'simple']) for (const kind of ['pre', 'final']) for (const today of ['2026-12-19', '2027-01-21', '2025-01-02', '2027-03-02', '2010-05-01']) {
    p.set('ty', ty); p.set('kind', kind); p.set('today', today);
    const tl = p.$('tl'), axis = px(tl.querySelector('.axis'), 'top');
    // 글자 폭 어림: 한글 13px, 숫자·기호·빈칸 8px. 줄 높이는 20px
    const lab = tl.querySelectorAll('.lab').map((e) => { const x = px(e, 'left'), y = px(e, 'top'); return { x, y, r: x + [...e.textContent].reduce((w, c) => w + (/[가-힣]/.test(c) ? 13 : 8), 0), b: y + 20 }; });
    const stem = tl.querySelectorAll('.stem').map((e) => ({ x: px(e, 'left'), y: px(e, 'top'), b: px(e, 'top') + px(e, 'height') }));
    const tick = tl.querySelectorAll('.tick').map((e) => px(e, 'left'));
    assert.ok(lab.length > 2 && lab.length === stem.length && tick.length > 0);
    lab.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.r <= 760, '라벨이 상자 밖'); assert.ok(a.b <= axis - 6, '라벨이 마커에 닿음');
      lab.forEach((c, j) => { if (i < j) assert.ok(a.b <= c.y || c.b <= a.y || a.r <= c.x || c.r <= a.x, '라벨끼리 겹침'); });
      stem.forEach((s) => { seen++; assert.ok(s.x + 2 <= a.x || s.x >= a.r || s.y >= a.b || s.b <= a.y, '세로선이 라벨을 지남'); });
    });
    for (const s of stem) assert.ok(s.b <= axis, '세로선이 눈금 글자까지 내려감'); // 눈금 글자는 축 아래 10px, 마커는 축 아래 8px까지
    for (let i = 1; i < tick.length; i++) assert.ok(tick[i] - tick[i - 1] >= 45, '눈금 글자가 붙음');
  }
  assert.ok(seen > 0);
});
