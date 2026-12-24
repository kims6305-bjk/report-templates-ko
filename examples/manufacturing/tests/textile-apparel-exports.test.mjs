import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('textile-apparel-exports');
// 47개월(2030-01 ~ 2033-11). ex(t)로 월 수출액을 정하고 지역은 6:4로 나눈다
const item = (name, weight, ex, im = 10, out = 100) => ({ name, weight, exports: Array.from({ length: 47 }, (_, t) => ex(t)), imports: Array(47).fill(im), output: Array(47).fill(out), byRegion: Array.from({ length: 23 }, (_, k) => { const e = ex(24 + k); return [e * 0.6, e - e * 0.6, 0]; }) });
const mk = (...items) => () => ({ start: '2030-01', fx: 1000, regions: ['갑', '을', '기타'], items });

test('정상: 2026년 11월 전체', () => {
  const s = open(F);
  assert.equal(s.text('big'), '434.0'); // 77+68+24+82+64+54+48+17
  // 품목별 합이 전체와 같다
  const v = s.$('rank').querySelectorAll('button').map((b) => Number(b.children.at(-1).textContent));
  assert.equal(v.reduce((a, b) => a + b, 0), 434);
  assert.match(s.text('kv'), /6,076억 원환율 1,400/); // 434백만 달러×1400원 = 607,600백만 원
});
test('경계: 환율에 글자·빈칸·음수·범위 밖·잘못된 쉼표를 넣으면 환산하지 않는다', () => {
  const s = open(F);
  for (const bad of ['', '천사백', '-1400', '1만4천', '14,00', '1,4', '100', '99999', '1400원', '1e3']) {
    s.set('fx', bad);
    assert.notEqual(s.text('fxe'), '', bad);
    assert.match(s.text('kv'), /수출액 원화 환산—환율 확인/, bad);
  }
  s.set('fx', '1,300.5'); assert.equal(s.text('fxe'), '');
  assert.match(s.text('kv'), /5,644억 원환율 1,300\.50/); // 434×1300.5/100 = 5644.17
});
test('경계: 전년 0은 비교 불가로 맨 끝, 적자 전환을 말로 쓴다', () => {
  // 가: 전년(t=34) 12 → 올해(t=46) 6, 나: 전년 0 → 올해 5
  const s = open(F, mk(item('나', 1, (t) => (t === 34 ? 0 : 5), 0), item('가', 3, (t) => (t >= 40 ? 6 : 12), 10)));
  assert.match(s.text('rank'), /^1가▼ 50\.0%6\.02나비교 불가5\.0$/);
  s.set('item', 'i1');
  assert.match(s.text('kv'), /무역수지−4\.0적자 전환/); // 6-10 = -4, 전년 12-10 = +2
});
test('3개월 합은 석 달을 더하고 전년 같은 석 달과 비교한다', () => {
  const s = open(F, mk(item('가', 1, (t) => (t >= 44 ? 10 * (t - 43) : 10))));
  s.$('win').querySelector('button[data-w="3"]').click();
  assert.equal(s.text('big'), '60.0'); // 10+20+30
  assert.equal(s.text('yoy'), '▲ 100.0%'); // 60 대 30
});
test('지역을 빼면 남은 지역으로 100%를 다시 나누고 마지막 한 곳은 못 뺀다', () => {
  const s = open(F, mk(item('가', 1, () => 10)));
  assert.match(s.text('regs'), /갑6\.060\.0%을4\.040\.0%/);
  const r = (i) => s.$('regs').querySelector(`button[data-r="r${i}"]`).click();
  r(0); assert.match(s.text('regs'), /제외을4\.0100\.0%/); assert.equal(s.text('ramt'), '4.0');
  r(1); assert.match(s.text('rnote'), /수출액이 0이라/); assert.equal(s.text('rsum'), '—');
  r(2); assert.match(s.text('rmsg'), /마지막 한 곳/);
});
test('DATA를 바꾸면 달·계절 지수·가중 지수가 따라온다', () => {
  // 11월(t=10,22,34,46)만 20, 나머지 10 → 12개월 평균 130/12, 11월 지수 20/(130/12)×100 = 184.6, 나머지 92.3
  const s = open(F, mk(item('가', 1, (t) => (t % 12 === 10 ? 20 : 10), 10, 100), item('나', 3, (t) => (t % 12 === 10 ? 20 : 10), 10, 200)));
  assert.match(s.text('hl'), /2033년 11월/);
  assert.match(s.text('seah'), /성수기 11월 184\.6/);
  assert.match(s.text('kv'), /생산지수 \(2020=100\)175\.0/); // (100×1+200×3)/4
  assert.match(open(F, (d) => { d.items[0].byRegion[0][0] += 1; }).text('dataErr'), /합계 .*다릅니다/);
});
