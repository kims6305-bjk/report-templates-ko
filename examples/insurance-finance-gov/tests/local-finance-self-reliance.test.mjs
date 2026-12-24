import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, swap } from './dom.mjs';
const F = curated('local-finance-self-reliance');
const row = (p, n) => p.document.querySelector(`tr[data-name="${n}"]`).querySelectorAll('td').map((c) => c.textContent);

test('정상: 전국 자립도는 합계끼리 나눈 값', () => {
  const p = open(F);
  assert.equal(p.text('heroVal'), '42.9%');               // 자체수입 141.50 ÷ 예산 330 = 42.88
  assert.match(p.text('heroNote'), /▲ 0\.2%p/);           // 전년 133.96 ÷ 313.5 = 42.73 → 42.9 − 42.7
  assert.equal(p.text('kTax'), '113.20조원');             // 자체수입 141.5 × 0.8로 지은 값
  assert.equal(p.text('kRank'), '55.0%p');                // 가람 28 ÷ 40 = 70, 도담 3 ÷ 20 = 15
  assert.match(p.text('tableNote'), /더하면 전국 행과 같습니다/);
});
test('경계: 취득세 −30% 시나리오와 되돌리기', () => {
  const p = open(F);
  p.set('acq', '-30');
  // 취득세 28.30 × 30% = 8.49 감소. (141.5 − 8.49) ÷ 330 = 40.31
  assert.equal(p.text('heroVal'), '40.3%');
  assert.equal(p.text('kTaxNote'), '기준 대비 −8.49조원');
  assert.equal(p.text('acqOut'), '−30%');
  p.click('reset');
  assert.equal(p.text('heroVal'), '42.9%');
});
test('경계: 지역 선택과 동순위', () => {
  const p = open(F);
  p.document.querySelector('tr[data-name="가람"] button').click();
  assert.equal(p.text('heroVal'), '70.0%');
  assert.equal(p.text('kRank'), '1위 / 17곳');
  assert.equal(p.text('kRankNote'), '전국보다 27.1%p 높음');   // 70.0 − 42.9
  // 라온 10 ÷ 20과 마루 5 ÷ 10은 둘 다 50% → 공동 4위, 다음은 6위
  assert.deepEqual([row(p, '라온')[0], row(p, '마루')[0], row(p, '바론')[0]], ['4', '4', '6']);
  assert.equal(row(p, '마루')[3], '▼ 0.9%p');               // 전년 4.84 ÷ 9.5 = 50.95 → 50.9 (반올림), 50.0 − 50.9
});
test('경계: 지방세가 0인 지역은 구성비를 계산하지 않는다', () => {
  const p = open(F, { edit: swap(['tax: [5.6, 4.48, 4.48, 3.36, 2.24, 2.24]', 'tax: [0, 0, 0, 0, 0, 0]']) });
  p.set('region', '가람');
  assert.match(p.text('donutCap'), /계산하지 않습니다/);
  assert.equal(p.text('heroVal'), '70.0%');
});
test('DATA 교체: 이름·값·연도 문구가 따라온다', () => {
  const p = open(F, { edit: swap(['2024, 2025, 2026]', '2024, 2025, 2030]'], ['n: "가람"', 'n: "<img src=x>"'], ['26.22, 28]', '26.22, 40]']) });
  assert.match(p.text('heroLab'), /2030/);
  assert.equal(p.text('heroVal'), '46.5%');                // (141.5 + 12) ÷ 330 = 46.52
  assert.match(p.text('kRankNote'), /최고 <img src=x>/);
  assert.equal(p.document.querySelectorAll('img').length, 0);
});
test('DATA 오류: 지방세가 자체수입보다 크거나 예산이 0이면 알린다', () => {
  assert.match(open(F, { edit: swap(['tax: [5.6,', 'tax: [50,']) }).text('dataErr'), /가람의 지방세 합이 자체수입보다 큽니다/);
  assert.match(open(F, { edit: swap(['36, 38, 40]', '36, 38, 0]']) }).text('dataErr'), /가람의 예산에 0/);
});
test('좌표: 추이 그래프 세로축 라벨이 왼쪽에서 잘리지 않는다', () => {
  for (const width of [326, 520]) {
    const p = open(F, { width });
    const L = p.$('trend').querySelectorAll('text').filter((t) => t.getAttribute('text-anchor') === 'end');
    assert.ok(L.length >= 3);
    // 12px 글자: 숫자 7.5, 소수점 3.5, %는 11px로 넉넉히 잡는다. "42.5%" = 22.5 + 3.5 + 11 = 37
    for (const t of L) {
      const w = [...t.textContent].reduce((s, c) => s + (c === '%' ? 11 : c === '.' ? 3.5 : 7.5), 0);
      assert.ok(+t.getAttribute('x') - w >= 2, t.textContent + ' x=' + t.getAttribute('x'));
    }
    assert.ok(L.some((t) => t.textContent.includes('.')), '소수 라벨이 있는 경우를 본다');
  }
});
test('DATA 교체: 세목 설명도 따라온다', () => {
  const p = open(F, { edit: swap(['taxNote: "기타 세목은', 'taxNote: "나머지는']) });
  assert.match(p.text('taxNote'), /^나머지는 등록면허세/);
  assert.match(p.document.body.textContent, /순계 예산.*총계 예산/);
});
