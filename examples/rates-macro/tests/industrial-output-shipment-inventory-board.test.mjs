import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('industrial-output-shipment-inventory-board');
const bars = (p) => p.document.querySelectorAll('#bars .brow').map((r) => r.textContent);
const cell = (p, k) => p.document.querySelector(`#readout-body [data-k="${k}"]`).textContent;

test('정상: 가동률과 제조업 전체', () => {
  const p = open(F);
  assert.equal(p.text('kpi-util'), '31.4'); assert.equal(p.text('kpi-util-d'), '+0.6%p'); // 31.4 − 30.8
  assert.equal(cell(p, 'yoy-p'), '+2.0%'); // 317.4 ÷ 311.1 = 1.02025
  assert.equal(cell(p, 'last-r'), '101.3'); // 317.1 ÷ 312.9 = 1.01342
  assert.equal(cell(p, 'yoy-r'), '−4.4p'); // 101.3 − 105.7(324.6÷307.2=1.05664)
  assert.match(bars(p)[1], /반도체\+11\.6%/); // 525.3 ÷ 470.7
});
test('DATA를 바꾸면 기준월·그래프·업종 비교·CSV가 따라온다', () => {
  const p = open(F, { today: '2027-03-02', change: (d) => {
    d.months = Array.from({ length: 24 }, (_, i) => `${2025 + Math.floor((i + 1) / 12)}-${String((i + 1) % 12 + 1).padStart(2, '0')}`);
    const x = d.industries[2]; x.name = '@신업종'; x.production = [...Array(12).fill(200), ...Array(12).fill(300)]; x.shipment = Array(24).fill(250); x.inventory = Array(24).fill(100);
  } });
  p.document.querySelectorAll('[data-base-month]').forEach((e) => assert.equal(e.textContent, '2027-01'));
  assert.match(bars(p)[1], /@신업종\+50\.0%/);
  p.document.querySelector('#seg [data-ind="2"]').click();
  assert.equal(p.text('trend-name'), '@신업종'); assert.equal(cell(p, 'last-r'), '40.0'); // 100÷250
  p.click('csv');
  const l = p.blobs[0].trim().split('\r\n');
  assert.equal(l.length, 26); assert.equal(l[25], "2027-01,'@신업종,300,250,100,40,50"); assert.equal(l[2], "2025-02,'@신업종,200,250,100,40,");
});
test('경계: 1년 전 값이 없는 달은 — 로 둔다', () => {
  const p = open(F); p.set('month', '0');
  assert.equal(p.text('month-out'), '2024-12'); assert.equal(cell(p, 'yoy-p'), '—'); assert.equal(cell(p, 'yoy-r'), '—');
  p.click('month-reset'); assert.equal(p.text('month-out'), '2026-11'); assert.equal(p.$('month-reset').disabled, true);
});
test('경계: 재고 비교는 좋고 나쁨 색을 쓰지 않고, 변화 0은 ±0.0%', () => {
  const p = open(F, { change: (d) => { d.industries[1].inventory = Array(24).fill(300); } });
  p.set('metric', 'inventory');
  assert.match(bars(p).find((r) => r.startsWith('반도체')), /±0\.0%/);
  assert.equal(p.document.querySelectorAll('#bars .up').length, 0); assert.equal(p.text('bars-name'), '재고');
});
test('경계: 0인 지수나 글자는 그리지 않고 알린다', () => {
  assert.match(open(F, { change: (d) => { d.industries[0].shipment[3] = 0; } }).text('bad'), /지수는 0보다/);
  assert.match(open(F, { change: (d) => { d.util[3] = '70'; } }).text('bad'), /가동률에 숫자가 아닌/);
});
const ends = (p) => p.document.querySelectorAll('#chart .le').map((t) => [t.textContent, +t.getAttribute('y')]);
test('경계: 끝값이 모두 같아도 라벨 3개가 19px씩 떨어진다', () => {
  // 모두 300이면 눈금은 270~330을 넘지 않는 범위이고 300은 그래프 가운데. 첫 라벨은 제자리, 나머지는 19px씩 아래
  const flat = (v) => (d) => { ['production', 'shipment', 'inventory'].forEach((k) => { d.industries[0][k] = Array(24).fill(300); d.industries[0][k][0] = v; }); };
  const y = ends(open(F, { change: flat(300) })).map((e) => e[1]);
  assert.equal(y.length, 3);
  assert.deepEqual([y[1] - y[0], y[2] - y[1]].map((v) => Math.round(v * 10) / 10), [19, 19]);
  // 끝값이 맨 아래 눈금(300)이면 바닥은 높이 300 − 아래 여백 26 = 274. 위로 되밀어 274, 255, 236
  assert.deepEqual(ends(open(F, { change: flat(400) })).map((e) => e[1]).sort((a, b) => a - b), [236, 255, 274]);
});
test('계절조정지수인지 원지수인지에 따라 안내가 바뀐다', () => {
  assert.match(open(F).text('adj'), /계절조정지수입니다/);
  const p = open(F, { change: (d) => { d.seasonal = false; } });
  assert.match(p.text('adj'), /원지수라서 이 비율이 공표 재고율과 다를 수/); assert.match(p.text('trend-meta'), /원지수$/);
  assert.match(open(F, { change: (d) => { d.seasonal = '예'; } }).text('bad'), /seasonal/);
});
