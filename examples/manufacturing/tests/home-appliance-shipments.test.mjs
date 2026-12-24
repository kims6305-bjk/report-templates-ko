import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('home-appliance-shipments');
const it = (name, weight, dom, exp, o = {}) => ({ name, weight, peak: [11, 12, 1], idx: Array(36).fill(100), dom: Array(36).fill(dom), exp: Array(36).fill(exp), imp: Array(36).fill(0), ...o });
const mk = (...items) => () => ({ start: '2030-01', totalPeak: [3, 5], items });
const spec = (s) => s.$('spec').querySelectorAll('tr').map((r) => r.children.slice(1).map((c) => c.textContent));

test('정상: 전체 2026.10', () => {
  const s = open(F);
  assert.equal(s.text('domAmt'), '530억원'); assert.equal(s.text('expAmt'), '785억원');
  assert.equal(s.text('domPct'), '40.3%'); // 530/1315 = 40.30%
  assert.equal(s.text('expPct'), '59.7%');
  assert.equal(spec(s)[2][0], '1,315억원'); // 530+785
});
test('모든 품목에서 내수%+수출% = 100.0', () => {
  const s = open(F);
  for (const li of s.$('cmp').querySelectorAll('li').slice(1)) {
    const [d, e] = li.querySelectorAll('.l').map((c) => Math.round(+c.textContent * 10));
    assert.equal(d + e, 1000);
  }
});
test('증감: 전월·전년·최근 3개월', () => {
  const dom = Array(36).fill(100); dom[23] = 80; dom[34] = 50; dom[35] = 60;
  const s = open(F, mk(it('가', 1, 0, 100, { dom })));
  assert.deepEqual(spec(s)[0], ['60억원', '+20.0%', '−25.0%']); // 60/50, 60/80
  // 최근 3개월 100+50+60 = 210, 전년 100+100+80 = 280 → -25%
  assert.match(s.text('trendTitle'), /수출 ±0\.0%, 내수 −25\.0%/);
});
test('경계: 전년 0은 비교 불가, 내수·수입이 모두 0이면 수입 비중은 —', () => {
  const dom = Array(36).fill(0); dom[34] = 5;
  const s = open(F, mk(it('가', 1, 0, 100, { dom })));
  assert.deepEqual(spec(s)[0], ['0억원', '−100.0%', '비교 불가']);
  assert.deepEqual(spec(s)[3], ['—', '비교 불가', '비교 불가']);
});
test('경계: 해를 넘기는 성수기와 떨어진 성수기, 열두 달 모두 성수기', () => {
  const s = open(F, mk(it('가', 1, 50, 50), it('나', 1, 50, 50, { peak: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] })));
  assert.equal(s.text('peakTxt'), '3·5월');
  s.$('items').children[1].click(); assert.equal(s.text('peakTxt'), '11–1월');
  s.$('items').children[2].click(); assert.match(s.text('trendSub'), /성수기 월평균 출하는 100억원입니다/);
  assert.match(open(F, mk(it('가', 1, 0, 0))).text('dataErr'), /내수\+수출이 0/);
});
test('DATA를 바꾸면 가중 지수·달·품목 이름이 따라온다', () => {
  const s = open(F, mk(it('가', 1, 30, 10), it('나', 3, 10, 50, { idx: Array(36).fill(200) })));
  assert.equal(s.text('idx'), '175.0'); // (100×1+200×3)/4
  assert.equal(s.text('specMonth'), '2032.12');
  assert.match(s.text('note'), /가 1, 나 3의 가중평균/);
  assert.match(s.text('cmp'), /나16\.783\.3가75\.025\.0전체40\.060\.0$/); // 10/60, 30/40, 40/100
  s.$('plot').dispatch('keydown', { key: 'ArrowLeft' }); assert.match(s.text('read'), /^2032\.12/);
  s.$('plot').dispatch('keydown', { key: 'ArrowLeft' }); assert.match(s.text('read'), /^2032\.11/);
});
