import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('ecl-aging-allowance'));

test('정상: 샘플의 충당금, 구성비, 민감도, 증감', () => {
  const p = page();
  // 1억×0.5%=50만, 5천만×2%=100만, 2천만×10%=200만, 1천만×30%=300만, 5백만×100%=500만 → 1,150만
  assert.equal(p.text('f-alw'), '11,500,000');
  assert.equal(p.text('big'), '11,500,000원');
  assert.equal(p.text('f-amt'), '185,000,000');
  // 1,150만 ÷ 1억 8,500만 = 6.216%
  assert.equal(p.text('f-rate'), '평균 6.2%');
  // 50/1150=4.348, 100/1150=8.696, 17.391, 26.087, 43.478. 내림 합 99.6 → 나머지가 큰 네 곳에 0.1씩
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => p.text('mix' + i)), ['4.3%', '8.7%', '17.4%', '26.1%', '43.5%']);
  // -1%p: 0(멈춤)+50만+180만+290만+495만=1,015만 / +1%p: 150만+150만+220만+310만+500만(멈춤)=1,330만
  assert.equal(p.text('s-minus'), '10,150,000 (−1,350,000)');
  assert.equal(p.text('s-plus'), '13,300,000 (+1,800,000)');
  assert.match(p.text('tb-sens'), /0%에서 멈춤/);
  assert.match(p.text('tb-sens'), /100%에서 멈춤/);
  // 1,150만-980만=170만, 170/980=17.35%
  assert.equal(p.text('diff'), '▲ 1,700,000원');
  assert.equal(p.text('diff-rate'), '+17.3%');
});

test('경계: 잘못된 입력은 0이나 100%로 바꾸지 않고 결과를 비운다', () => {
  for (const [id, v] of [['rate0', '150'], ['rate0', '-1'], ['rate0', ''], ['amt0', '1만2천'], ['amt0', '-100'], ['amt0', '1,00,000'], ['amt0', '글자']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('alw0'), '—', v); assert.equal(p.text('big'), '—', v); assert.equal(p.text('f-alw'), '—', v);
    assert.equal(p.$(id).getAttribute('aria-invalid'), 'true'); assert.equal(p.$('banner').hidden, false);
    assert.equal(p.text('alw1'), '1,000,000', '멀쩡한 줄은 그대로');
  }
  const p = page(); p.set('delta', '101');
  assert.equal(p.text('s-plus'), '—'); assert.equal(p.text('big'), '11,500,000원');
});

test('경계: 전기 0원, 채권 전부 0원, 0.5원 반올림', () => {
  const p = page(); p.set('prior', '0');
  assert.equal(p.text('diff-rate'), '계산 불가(전기 0원)');
  for (let i = 0; i < 5; i++) p.set('amt' + i, '0');
  assert.equal(p.text('f-mix'), '—'); assert.equal(p.text('f-rate'), '평균 —'); assert.equal(p.text('big'), '0원');
  p.set('amt0', '1'); p.set('rate0', '50'); // 1원×50%=0.5 → 1원
  assert.equal(p.text('alw0'), '1');
  p.set('delta', '0.25'); assert.equal(p.text('th-plus'), '+0.25%p');
});
