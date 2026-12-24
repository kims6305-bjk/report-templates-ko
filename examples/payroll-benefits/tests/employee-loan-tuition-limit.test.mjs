import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}, months) => {
  const p = open(curated('employee-loan-tuition-limit'));
  for (const [k, v] of Object.entries(o)) p.set(k, v);
  if (months) p.document.querySelector(`[data-m="${months}"]`).click();
  return p;
};
const row = (p, n) => p.document.querySelector(`tr[data-n="${n}"]`).children.map((c) => c.textContent);

test('정상: 한도는 셋 중 가장 낮은 금액', () => {
  const p = page();
  assert.equal(p.text('limit'), '25,200,000원'); // min(5,000만, 근속 7년 3,000만, 420만×6)
  assert.match(p.text('verdict'), /4,800,000원 많음/); // 3,000만 − 2,520만
  p.set('request', '10,000,000');
  // 월이율 0.25%, 1.0025^12 = 1.030416. 10,000,000×0.0025 ÷ (1 − 1/1.030416) = 846,937
  assert.equal(row(p, 12)[1], '846,937');
});
test('2차: 당좌대출이자율 이상이어도 가중평균차입이자율이 원칙이라고 알린다', () => {
  const p = page({ rate: '4.6' }); // 4.6 − 4.6 = 0이면 차이 안내는 없다
  assert.equal(p.document.getElementById('tax'), null);
  assert.match(p.text('rule'), /가중평균차입이자율이 원칙/);
  assert.equal(p.document.getElementById('edurule'), null);
  p.set('rate', '4.599'); assert.match(p.text('tax'), /0\.001%p 낮아/);
  p.document.querySelector('[data-tab="edu"]').click();
  assert.match(p.text('edurule'), /제44조 제7호.*임원 대여액은 따로/);
});
test('리뷰 1: 정확히 기준과 같으면 기준 안', () => {
  const p = page({ salary: '4,000,000', request: '6,720,000', rate: '0', warn: '7' }); // 280,000 ÷ 4,000,000 = 7%
  assert.match(p.text('alert'), /기준 7% 안\. 기준까지 월 0원/);
});
test('리뷰 2: 마지막 회차 초과를 잡는다', () => {
  const p = page({ request: '20,160,001', rate: '0' }); // 23×840,000 뒤 840,001 > 840,000
  assert.match(p.text('alert'), /상환 비율 초과.*마지막 회차 840,001원/);
});
test('리뷰 3: 안내한 최대 금액이 실제 최대다', () => {
  const p = page({ salary: '5,043,800', request: '30,000,000', rate: '2.5', warn: '10' });
  assert.match(p.text('alert'), /28,420,000원 이하로/);
  p.set('request', '28,420,000'); p.document.querySelector('[data-m="60"]').click();
  assert.match(p.text('alert'), /기준 10% 안/);
  p.set('request', '28,430,000');
  assert.match(p.text('alert'), /초과/);
});
test('리뷰 4: 깨진 쉼표와 글자, 음수, 빈칸은 멈춘다', () => {
  for (const v of ['4,200,00', '420만', '-1', '', '3,5']) {
    const p = page({ salary: v });
    assert.equal(p.text('limit'), '—', v); assert.notEqual(p.text('e-salary'), '');
  }
  assert.equal(page({ warn: '150' }).text('limit'), '—');
});
test('리뷰 5: 급여 기준이 0원이면 근속을 약속하지 않는다', () => {
  assert.match(page({ tenure: '0', mult: '0' }).text('verdict'), /급여 기준이 0원이라 지원 불가/);
  assert.match(page({ tenure: '0' }).text('verdict'), /근속 1년부터/);
});
test('리뷰 6: 기준보다 높으면 높게 보인다', () => {
  const p = page({ request: '20,184,000', rate: '0', warn: '20.01' }); // 841,000 ÷ 4,200,000 = 20.0238%
  assert.match(p.text('alert'), /20\.02%로 기준 20\.01%/);
});
test('리뷰 7: 소액은 남은 잔액보다 더 내지 않는다', () => {
  const p = page({ request: '100', rate: '0' }, 60); // 월 2원 × 50회 = 100원
  assert.equal(row(p, 60)[4], '100');
  assert.match(p.text('notes'), /50회차에 모두 갚음\. 마지막 납부액은 2원/);
});
test('리뷰 8: 첫 달 이자 차이는 각각 반올림한 값의 차', () => {
  const p = page({ request: '10,000,250' }); // 38,334 − 25,001 = 13,333
  assert.match(p.text('notes'), /첫 달 이자가 13,333원 적음/);
});
