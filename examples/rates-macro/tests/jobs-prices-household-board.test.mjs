import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('jobs-prices-household-board');
const card = (p, k) => p.document.querySelector(`#cards [data-k="${k}"]`);
const rows = (p) => p.document.querySelectorAll('#mbody tr').map((r) => r.textContent);

test('정상: 실업률 표와 요약', () => {
  const p = open(F); card(p, 0).click();
  assert.equal(p.text('hval'), '15.0');
  assert.match(p.text('hchg'), /전월 대비 변동 없음전년 동월 대비 ▲ 0\.2%p/); // 15.0 − 14.8
  // 12개월 합 14.9+15+15.1+15.3+15.2+15+15+14.8+14.8+14.9+15+15 = 180.0 ÷ 12 = 15.00
  assert.match(p.text('stats'), /평균 15\.00%.*최고 15\.3\(26\.03\).*기간 변화 \+0\.1%p/); // 15.0 − 14.9
  assert.equal(rows(p).length, 12);
});
test('경계: 가계신용은 분기 통계로 다룬다', () => {
  const p = open(F); card(p, 4).click();
  assert.match(p.text('hlab'), /2026년 3분기/);
  assert.match(p.text('hchg'), /전분기 대비 ▲ 11\.6조 원전년 동기 대비 ▲ 78\.4조 원/); // 7806.8−7795.2, 7806.8−7728.4
  assert.equal(rows(p).length, 4); // 12개월 = 4분기
  assert.match(rows(p)[3], /^2025년 4분기7,753\.2/); // 연도 넘김
  p.document.querySelector('.seg [data-p="24"]').click();
  assert.equal(rows(p).length, 8);
});
test('경계: 전년 대비 증감 지표는 전년 대비를 내지 않는다', () => {
  const p = open(F); card(p, 2).click();
  assert.match(p.text('hchg'), /전년 동월 대비 해당 없음/);
  p.click('csv');
  assert.match(p.blobs[0], /2026-11,450,10,해당 없음/); // 450 − 440
});
test('DATA를 바꾸면 카드·표·CSV가 따라오고 수식·태그가 되지 않는다', () => {
  const p = open(F, { change: (d) => { const x = d.indicators[0]; x.name = '=1+1<b>'; x.v = x.v.map(() => 4); x.v[35] = 3.5; } });
  card(p, 0).click();
  assert.match(card(p, 0).textContent, /=1\+1<b>3\.5%.*▼ 0\.5%p/);
  assert.equal(p.document.querySelectorAll('#cards b').length, 0);
  assert.match(p.text('stats'), /평균 3\.96%.*최저 3\.5\(26\.11\)/); // (4×11+3.5)÷12 = 3.958
  p.click('csv');
  assert.match(p.blobs[0].split('\r\n')[1], /^월,'=1\+1<b>\(%\)/);
});
test('경계: 값 개수가 다르면 그리지 않는다', () => {
  const p = open(F, { change: (d) => { d.indicators[4].v.pop(); } });
  assert.match(p.text('bad'), /가계신용 값이 11개입니다\(기간 12개\)/); assert.equal(p.$('main').hidden, true);
});
test('정의: 실업률에 계절조정을 붙이지 않는다', () => {
  const r = open(F).document.querySelectorAll('#dbody tr').map((x) => x.textContent);
  assert.match(r[0], /^실업률실업자 ÷ 경제활동인구 × 100\./); assert.doesNotMatch(r[0], /비율\(계절조정\)/);
  assert.match(r[5], /월말 값.*규정에 없어 이 화면이 정한 집계 기준/); assert.match(r[2], /국가데이터처 국가통계포털\(KOSIS\)$/);
});
test('경계: 문장이 든 줄은 줄바꿈된다(390px 넘침)', () => {
  const p = open(F), css = p.document.querySelector('style').textContent;
  // .num은 줄바꿈을 막으므로 표 밖에서 문장을 담는 요소는 이 규칙으로 풀어야 한다
  assert.match(css, /p\.num,b\.num,\.ind \.d\.num\{white-space:normal\}/);
  for (const id of ['stats', 'hchg', 'read', 'asof']) assert.ok(['P', 'B'].includes(p.$(id).tagName), id);
});
