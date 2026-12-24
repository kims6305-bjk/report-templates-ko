import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => { const s = open(curated('fair-value-input-sensitivity')); for (const [k, v] of Object.entries(o)) s.set(k, v); return s; };
const cells = (s) => s.$('heat').querySelectorAll('td');

test('정상: 12,000, 할인율 10%±1, 성장률 0%', () => {
  // g=0이면 가치 ∝ 1/r. 9% → 12,000×10/9 = 13,333 (+11.1%), 11% → 12,000×10/11 = 10,909 (−9.1%)
  const s = page({ g: '0' });
  assert.equal(s.text('fR'), '−9.1% ~ +11.1%');
  assert.match(s.text('draft'), /할인율 1%p 상승 시 1,091백만원 감소, 하락 시 1,333백만원 증가/);
  // 최소는 11%·−0.5%: 12,000 × 0.995 × 10/11.5 = 10,383 (−13.5%)
  assert.equal(s.text('minP'), '−13.5%');
  assert.match(s.text('minC'), /^10,383백만원/);
});

test('경계: 정확히 +10%는 임계값 10% 초과가 아니다', () => {
  // 11% → 10%: 12,000 × 11/10 = 13,200 = 정확히 +10%
  const s = page({ r: '11', g: '0' });
  const c = cells(s).filter((x) => x.textContent.startsWith('13,200'));
  assert.equal(c.length, 1);
  assert.equal(c[0].classList.contains('hit'), false);
});

test('소수로 넣은 기준가치는 그 자리까지 보여주고 차이도 맞는다', () => {
  // 10.35 × 10/11 = 9.409 → 9.41. 10.35 − 9.41 = 0.94
  const s = page({ v0: '10.35', g: '0' });
  assert.equal(s.text('fBase'), '10.35백만원');
  assert.match(s.text('draft'), /상승 시 0\.94백만원 감소/);
});

test('경계: 할인율 ≤ 성장률 조합이 있으면 상한을 말하지 않는다', () => {
  // 할인율 8.99%, 성장률 9.00% → 산정 불가
  const s = page({ g: '8.5', wr: '1.01', wg: '0.5' });
  assert.equal(s.text('maxP'), '상한 없음');
  assert.match(s.text('draft'), /상한은 산정할 수 없습니다/);
  assert.doesNotMatch(s.text('draft'), /까지 달라집니다/);
  // 0.99%p면 9.01% − 9.00% = 0.01%p라 산정된다: 12,000×1.09/1.085×1.5/0.01 = 1,808,295
  const t = page({ g: '8.5', wr: '0.99', wg: '0.5' });
  assert.match(t.text('maxC'), /^1,808,295백만원/);
});

test('경계: 서로 다른 할인율은 머리글도 다르다', () => {
  const s = page({ r: '3.02', g: '3', wr: '0.01', wg: '0.01' });
  s.click('n7');
  const head = s.$('heat').querySelectorAll('thead tr')[1].children.map((c) => c.textContent);
  assert.equal(head.length, 7);
  assert.equal(new Set(head).size, 7);
  assert.match(head[1], /^3\.013%/); // 3.02 − 0.01×2/3 = 3.01333
});

test('잘못된 입력은 직전 결과임을 밝히고 복사를 막는다', () => {
  for (const [id, v] of [['v0', '1만2천'], ['r', ''], ['r', '150'], ['g', '10'], ['th', '-1'], ['name', '']]) {
    const s = page({ [id]: v });
    assert.notEqual(s.text('e-' + id), '', id);
    assert.match(s.text('state'), /직전 결과/);
    assert.equal(s.$('copy').disabled, true);
  }
});

test('측정 대상 이름은 태그로 실행되지 않는다', () => {
  const s = page({ name: '<img src=x onerror=1>' });
  assert.equal(s.document.querySelectorAll('img').length, 0);
  assert.match(s.text('draft'), /<img src=x onerror=1>/);
});

test('공시 초안과 안내는 유의성을 측정치 전체로 보고 수치 공시 조건을 좁힌다', () => {
  const s = page();
  assert.match(s.text('draft'), /측정치 전체에 유의적인 관측할 수 없는 투입변수를 사용하였으므로/);
  assert.match(s.document.querySelector('.side').textContent, /반복적으로 측정하는 수준 3 금융자산·금융부채/);
});
