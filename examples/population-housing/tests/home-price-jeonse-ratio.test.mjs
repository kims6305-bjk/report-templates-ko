import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, textBox } from './dom.mjs';
const F = curated('home-price-jeonse-ratio');
const flat = (v, last) => [...Array(12).fill(v), last];
const small = (D) => {
  D.start = '2024.12'; D.base = '2024.12'; D.jeonseWarn = 80;
  D.regions = [
    { name: '갑', group: '안', weight: 3, index: flat(100, 110), sales: flat(200, 150), jeonse: flat(70, 80) },
    { name: '을', group: '밖', weight: 1, index: flat(100, 90), sales: flat(0, 40), jeonse: flat(70, 79.8) },
  ];
};
test('정상: 가중평균, 전월·12개월 증감, 권역 차이', () => {
  const p = open(F, small);
  assert.equal(p.text('h-month'), '2025.12 기준');          // 2024.12부터 13번째 달
  assert.equal(p.text('h-val'), '110.00');
  assert.equal(p.text('h-mom'), '▲ +10.00%');
  assert.equal(p.text('k-nat'), '105.00');                  // (110×3 + 90×1)/4
  assert.equal(p.text('k-jr'), '79.9%');                    // (80 + 79.8)/2
  assert.equal(p.text('k-txn-d'), '전월 ▼ −25.0%');          // (150−200)/200
  assert.equal(p.text('insight'), '최근 12개월 안 +10.0%, 밖 −10.0%, 차이 20.0%p');
});
test('경계: 전세가율이 기준과 같으면 주의, 조금 아래면 아니다', () => {
  const p = open(F, small);
  const [gap, eul] = p.document.querySelectorAll('tr.rw').map((r) => r.textContent);
  assert.match(gap, /^1갑주의80\.0%/);
  assert.match(eul, /^2을79\.8%/);
});
test('경계: 전월 거래가 0이면 증감률을 내지 않는다', () => {
  const p = open(F, small); p.set('region', '을');
  assert.equal(p.text('k-txn-d'), '전월 —');
});
test('경계: 첫 달은 전월·12개월 비교를 하지 않고 달을 넘기면 해가 바뀐다', () => {
  const p = open(F, small); p.set('month', '0');
  assert.equal(p.text('h-mom'), '—');
  assert.equal(p.text('h-yoy'), '— (자료 12개월 미만)');
  assert.equal(p.$('prev').disabled, true);
  p.click('next');
  assert.equal(p.text('h-month'), '2025.01 기준');
});
test('DATA: 기본 자료에서 값과 기준을 바꾸면 표가 따라오고 같은 값은 같은 순위다', () => {
  const p = open(F, (D) => { D.jeonseWarn = 95; D.regions[0].jeonse[23] = 99.9; D.regions[1].jeonse[23] = 99.9; });
  const rows = p.document.querySelectorAll('tr.rw').map((r) => r.textContent);
  assert.match(rows[0], /^1가온주의99\.9%/);
  assert.match(rows[1], /^1나루주의99\.9%/);
  assert.match(rows[2], /^3/);
  assert.equal(p.text('jr-warn'), '95%');
});
test('좌표: 기준월 값 글자는 어느 달이든 그래프 선보다 위에 있고 화면 안에 있다', () => {
  const p = open(F, null, 354);
  for (let m = 0; m < 24; m++) {
    p.set('month', String(m));
    const svg = p.$('line'), t = svg.querySelector('.pick'), box = textBox(t);
    const ys = svg.querySelectorAll('path').flatMap((e) => [...e.getAttribute('d').matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((x) => +x[1]));
    assert.ok(ys.length >= 24 * 4);                         // 전체·권역 둘·선택 지역, 24달씩
    assert.ok(box.b < Math.min(...ys), `${m}번째 달`);
    assert.ok(box.l >= 0 && box.r <= 354, `${m}번째 달 ${box.l} ${box.r}`);
  }
  assert.match(p.$('line').querySelector('.pick').textContent, /^26\.11가온 109\.51전체 /); // DATA의 마지막 달 값
});
test('문구: 주의 기준이 법정 기준도 보증 가입 기준도 아니라고 적는다', () => {
  assert.match(open(F).document.body.textContent, /법정 기준도, 전세보증 가입 기준도 아닙니다/);
});
