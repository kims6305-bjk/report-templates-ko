import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('cement-output-stock-ratio');
const led = (s, k) => s.$('ledger').querySelector(`tr[data-k="${k}"]`).children.slice(1).map((c) => c.textContent);
const num = (t) => Number(t.replace(/,/g, ''));
// 12개월, 매달 생산 100·내수 80·수출 20 → 재고는 처음 값 그대로
const flat = (o = {}) => () => ({ start: '2030-03', open: 360, limit: 36, prod: Array(12).fill(1000), domestic: Array(12).fill(800), exports: Array(12).fill(200), regions: { names: ['갑', '을'], values: Array(12).fill([500, 300]) }, ...o });

test('정상: 최근 12개월 재고율', () => {
  const s = open(F);
  // 내수 970+720+740+860+910+920+870+800+800+870+890+920 = 10270, 수출 100+110+120+110+130+110+120+130+130+130+140+130 = 1460
  // 월평균 출하 11730/12 = 977.5천톤. 생산 11620. 기초 680 → 기말 680+11620-11730 = 570
  assert.equal(s.text('ratio'), '58.3'); // 570/977.5 = 58.31%
  assert.match(s.text('verdict'), /초과 ▲ 22\.3%p/); // 58.3-36
  assert.match(s.text('act'), /21\.8만톤 감축.*약 17일치/); // 570-0.36×977.5 = 218.1천톤, 0.5831×30 = 17.5 → 표시 17
});
test('재고 흐름표: 기초+생산−내수−수출 = 기말 (모든 기간)', () => {
  const s = open(F);
  for (const p of [6, 12, 24]) {
    s.$('period').querySelector(`button[data-p="${p}"]`).click();
    const [o, a, b, c, e] = ['open', 'prod', 'dom', 'exp', 'end'].map((k) => Math.round(num(led(s, k)[0]) * 10));
    assert.equal(o + a - b - c, e, p + '개월');
  }
  assert.equal(led(s, 'prod')[1], '—'); // 24개월이면 전년 자료가 없다
  assert.match(s.text('lnote'), /24개월뿐/);
});
test('경계: 6개월의 전년 같은 기간은 정확히 12개월 전', () => {
  const s = open(F); s.$('period').querySelector('button[data-p="6"]').click();
  // 2026.06~11 생산 1000+920+920+980+1020+1000 = 5840, 2025.06~11 980+970+940+980+990+1070 = 5930 → -90/5930 = -1.52%
  assert.deepEqual(led(s, 'prod'), ['584.0', '▼ 1.5%']);
});
test('경계: 상한과 같으면 "같음", 잘못된 상한은 판정하지 않는다', () => {
  const s = open(F, flat()); // 360/1000 = 36%
  assert.match(s.text('verdict'), /상한 36%와 같음/);
  for (const bad of ['', '150', '150%', '-5', '0', '1e1', '36.55', '1만2천', '삼십']) {
    s.set('limit', bad);
    assert.match(s.text('err'), /판정을 내지 않았다/, bad);
    assert.doesNotMatch(s.text('verdict'), /초과|여유|같음/, bad);
  }
  s.set('limit', '40'); assert.equal(s.text('err'), '');
  assert.match(s.text('verdict'), /까지 ▼ 4\.0%p 여유/); assert.match(s.text('act'), /4\.0만톤 더/); // 400-360 = 40천톤
  s.click('reset'); assert.equal(s.$('limit').value, '36');
});
test('경계: 권역 합계 불일치·음수 재고는 오류', () => {
  assert.match(open(F, (d) => { d.regions.values[0][0] += 10; }).text('dataErr'), /1번째 달 합계 980이 domestic 970과 다릅니다/);
  assert.match(open(F, flat({ open: 0, prod: [999, ...Array(11).fill(1000)] })).text('dataErr'), /1번째 달 월말 재고가 음수입니다\(-1\)/);
});
test('DATA를 바꾸면 달·권역·표가 따라온다', () => {
  const s = open(F, flat());
  assert.equal(s.text('range'), '2030.03~2031.02');
  assert.match(s.text('rttl'), /^갑 62\.5%, 1위/); // 500/800
  assert.match(s.text('ttl'), /2031\.02은 생산과 출하가 같았다/);
  assert.equal(s.$('rows').children.length, 12);
  assert.match(s.text('sttl'), /내수 80\.0%/); // 800/1000
});
test('좌표: 생산·출하 선이 축 위끝에 닿지 않는다', () => {
  const s = open(F, null, 600);
  // 최근 12개월 생산·출하는 80.0~110.0만톤. 범위 30의 4% = 1.2를 넓혀 78.8~111.2 → 10단위 눈금 70~120
  // 높이 250 중 그림은 y 10~226(216px). 110.0의 y = 10 + 216×(120−110)/50 = 53.2
  assert.match(s.text('axis1'), /세로축 70부터/);
  const ys = s.$('c1').querySelectorAll('path').flatMap((p) => p.getAttribute('d').slice(1).split('L').map((q) => +q.split(' ')[1]));
  assert.equal(ys.length, 24);
  assert.equal(Math.min(...ys), 53.2);
});
