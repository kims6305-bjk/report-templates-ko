import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('refinery-petrochemical-utilization');
const sec = (o = {}) => ({ name: '가', unit: '톤', decimals: 0, capacity: 200, stock: [50, 50], maint: [], rate: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50], mix: [['a', 60, 50], ['b', 40, 50]], ...o });
const mk = (...sectors) => () => ({ start: '2030-11', dropMin: 3, sectors });

test('정상: 정유 최종월', () => {
  const s = open(F);
  assert.match(s.text('finding'), /3개월 연속 하락, 59\.5%에서 54\.0%로 내렸습니다/);
  assert.equal(s.text('kProd'), '540만 배럴'); // 1000×54%
  assert.match(s.text('kStockSub'), /생산 33\.3일분, 전월 대비 \+20\.0%/); // 600/(540/30), 600/500
  assert.match(s.text('mixNote'), /^경유 162만 배럴.*−2\.0%p/); // 540×30%, 30-32
});
test('경계: 하락 구간은 2개월 이상이면서 3.0%p 이상일 때만', () => {
  // t1→t3: 60→58→57 (−3.0, 잡힘) / t5→t6: 60→50 한 달짜리(빠짐) / t8→t10: 55→54→52.1 (−2.9, 빠짐)
  const r = [58, 60, 58, 57, 58, 60, 50, 54, 55, 54, 52.1, 53, 54, 55];
  const s = open(F, mk(sec({ rate: r })));
  assert.equal(s.$('dropRows').children.length, 1);
  assert.equal(s.text('dropRows'), '가2030.12–2031.0260.0 → 57.0%−3.0%p없음');
  assert.equal(s.text('dropMin'), '3.0%p');
});
test('경계: 정기보수가 저점 달에 걸치면 겹침, 고점 달에 끝났으면 아님', () => {
  const r = [58, 60, 58, 57, 58, 58, 58, 58, 58, 58, 58, 58, 58, 58];
  assert.match(open(F, mk(sec({ rate: r, maint: [['2031-02', '2031-03']] }))).text('dropRows'), /2031\.02–2031\.03$/);
  assert.match(open(F, mk(sec({ rate: r, maint: [['2030-11', '2030-12']] }))).text('dropRows'), /없음$/);
});
test('경계: 변화 0, 재고 전월 0, 가동률 0에서도 틀린 말을 쓰지 않는다', () => {
  assert.match(open(F, mk(sec())).text('finding'), /50\.0%, 전월과 같습니다/);
  const down = sec({ rate: [...Array(12).fill(50), 40, 0], stock: [50, 0] });
  const s = open(F, mk(down));
  assert.match(s.text('finding'), /전월이 0이라 비교할 수 없습니다/);
  assert.match(s.text('kStockSub'), /일수 계산 불가, 전월 대비 비교 불가/);
});
test('경계: 60~90을 벗어난 값도 세로축 안에 그린다', () => {
  const s = open(F, mk(sec({ rate: [12, ...Array(12).fill(50), 103] })));
  const ys = s.$('chart').querySelector('.trend').getAttribute('points').split(' ').map((p) => +p.split(',')[1]);
  const cur = s.$('cur'), top = +cur.getAttribute('y1'), bottom = +cur.getAttribute('y2');
  assert.ok(ys.every((y) => y >= top && y <= bottom), ys.join());
});
test('DATA를 바꾸면 업종·기간·표가 따라오고 비중 합이 틀리면 오류', () => {
  const s = open(F, mk(sec({ name: '갑' }), sec({ name: '을', rate: [...Array(13).fill(50), 60], capacity: 10, decimals: 1 })));
  assert.equal(s.text('period'), '2030.11–2031.12');
  s.set('focus', '1');
  assert.match(s.text('finding'), /^을 가동률 전월보다 상승, 50\.0%에서 60\.0%로/);
  assert.equal(s.text('kProd'), '6.0톤');
  assert.match(s.text('kRate'), /\+10\.0%p.*\+10\.0%p/);
  assert.match(open(F, mk(sec({ mix: [['a', 60, 50], ['b', 30, 50]] }))).text('dataErr'), /최종월 비중 합계가 90\.0%/);
});
test('좌표: 하락 주석은 그림 아래 전용 줄에 있고 끄면 줄도 없어진다', () => {
  const s = open(F, null, 960), notes = () => s.$('chart').querySelectorAll('.note');
  const bottom = +s.$('cur').getAttribute('y2'), h = () => +s.$('chart').querySelector('svg').getAttribute('height');
  // 정유: 60→52(−8.0, 보수), 61→52.5(−8.5, 보수), 59.5→54(−5.5, 보수 외). 60→58은 −2.0이라 빠진다
  assert.deepEqual(notes().map((e) => e.textContent), ['−5.5%p 보수 외', '−8.5%p 보수', '−8.0%p 보수']);
  assert.ok(notes().every((e) => +e.getAttribute('y') === bottom + 17));
  // 한 달 폭 (960−56−232)/24 = 28. 18번째 달(2026.05)의 가운데 = 56+17.5×28 = 546
  assert.equal(notes()[1].getAttribute('x'), '546.0');
  const on = h(); s.check('drops', false);
  assert.equal(notes().length, 0); assert.equal(on - h(), 22);
});
