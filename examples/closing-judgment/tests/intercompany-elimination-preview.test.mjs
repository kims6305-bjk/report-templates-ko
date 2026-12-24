import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('intercompany-elimination-preview'));
const cons = (p) => Object.fromEntries(p.$('bbody').children.map((r) => { const c = r.children.map((x) => x.textContent); return [c[0], c[3]]; }));

test('정상: 샘플 분개와 연결 잔액', () => {
  const p = page();
  // 하향 미실현 1,200×40%×25%=120, 상향 500×30%×20%=30, 비지배 20% 몫 6, 배당 100=80+20
  // 차변 1,200+120+500+30+6+350+80+20 = 2,306
  assert.equal(p.text('dr'), '2,306'); assert.equal(p.text('cr'), '2,306'); assert.equal(p.$('jbody').children.length, 8);
  // 매출 8,600-1,700 / 원가 6,100-1,700+150 / 재고 1,450-150 / 채권 2,240-350 / 채무 1,720-350 / 배당 80-80
  assert.deepEqual(cons(p), { 매출: '6,900', 매출원가: '4,550', 재고자산: '1,300', 매출채권: '1,890', 매입채무: '1,370', 배당금수익: '0' });
  // 비지배순이익 900×20%=180, -6 = 174. 분개상 비지배지분 -(6+20)
  assert.equal(p.$('nci').querySelector('.big').textContent, '174'); assert.match(p.text('nci'), /\(26\)/);
});

test('경계: 잘못된 입력이면 분개를 만들지 않는다', () => {
  for (const [id, v] of [['own', '150'], ['own', '-10'], ['own', '0'], ['own', 'abc'], ['amt-0', '1만2천'], ['amt-0', '-1200'], ['remain-0', '150'], ['margin-0', ''], ['sni', '9,00'], ['sim-0', '글자']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('dr'), '—', id + v); assert.equal(p.text('seal'), '입력 확인');
    assert.notEqual(p.text('e-' + id), ''); assert.equal(p.$('nci').querySelector('.big'), null);
  }
});

test('경계: 지분율 100%, 제거액이 잔액보다 큰 경우', () => {
  const p = page(); p.set('own', '100');
  // 비지배 줄 2개가 사라져 2,306-26 + 배당 80→100 (+20) = 2,300
  assert.equal(p.$('jbody').children.length, 6); assert.equal(p.text('dr'), '2,300');
  assert.equal(cons(p).배당금수익, '(20)'); assert.match(p.text('warn'), /배당금수익/);
  p.set('sim-5', '100'); assert.equal(cons(p).배당금수익, '0'); assert.equal(p.text('warn'), '');
});

test('경계: 소수와 순손실의 반올림', () => {
  const p = page(); p.set('amt-1', '100.01'); p.set('remain-1', '33.33'); p.set('margin-1', '10');
  // 100.01×33.33%×10% = 3.33333 → 3.33, 비지배 20% = 0.666 → 0.67. 180-0.67 = 179.33
  assert.equal(p.$('nci').querySelector('.big').textContent, '179.33');
  p.set('sni', '-900'); // -180-0.67
  assert.equal(p.$('nci').querySelector('.big').textContent, '(180.67)');
});

test('문구: 배분 규칙을 기준서의 명시 규칙처럼 적지 않는다', () => {
  const t = page().document.querySelector('.foot').textContent;
  assert.match(t, /전액 제거합니다\(K-IFRS 1110 문단 B86\)/); assert.match(t, /실무 처리이며.*기준서 문단에는 없어 이 화면이 정한 가정/);
});
