import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/page.mjs';

const open = () => load('automation-roi-calculator');
const set = (p, o) => Object.entries(o).forEach(([k, v]) => p.type(k, String(v)));
// 한 달 10번 × 60분 × 1명 × 100,000원, 100% 감소 = 월 1,000,000원 절감
const million = { cnt: 10, min: 60, ppl: 1, cut: 100, wage: 100000, ecnt: 0, ecost: 0, ecut: 0, run: 0 };

test('정상: 전표 대사 샘플의 회수기간과 3년 효과', () => {
  const p = open();
  // 22×40×2÷60 = 29.33시간 × 28,000 × 80% = 657,066.67 → 657,067원. 재작업 3×45,000×70% = 94,500원
  // 월 절감 751,567, 운영비 150,000을 빼면 601,567. 6,500,000÷601,567 = 10.81 → 올림 10.9개월
  assert.equal(p.text('pay'), '10.9개월');
  assert.equal(p.text('gross'), '9,018,804원'); // 751,567×12
  assert.equal(p.text('net'), '7,218,804원'); // 601,567×12
  assert.equal(p.text('cum36'), '15,156,412원'); // 601,567×36 − 6,500,000
  assert.match(p.text('roi'), /127\.4%/); // ÷ (6,500,000 + 150,000×36 = 11,900,000)
  assert.match(p.text('cap'), /^11개월째 말에/);
});

test('표 합계: 연차별 효과의 합 = 3년 누적', () => {
  const p = open(), n = id => Number(p.text(id).replace(/[,원]/g, '').replace('−', '-'));
  assert.equal(n('y1'), 718804); // 7,218,804 − 6,500,000
  assert.equal(n('y1') + n('y2') + n('y3'), n('ysum'));
  assert.equal(n('ysum'), n('t3'));
  assert.equal(n('lab') + n('err'), n('gross'));
  assert.equal(n('gross') + n('oper'), n('net'));
});

test('경계: 정확히 나누어떨어지는 달은 본전, 다음 달부터 양수', () => {
  const p = open();
  set(p, { ...million, build: 12000000 });
  assert.equal(p.text('pay'), '12개월');
  assert.match(p.text('cap'), /12개월째에 본전이고, 13개월째 말에 1,000,000원/);
  p.type('at', '12');
  assert.equal(p.text('atv'), '0원');
});

test('경계: 구축비 0, 절감액 = 운영비, 절감액 < 운영비', () => {
  const p = open();
  set(p, { ...million, build: 0 });
  assert.equal(p.text('pay'), '0개월');
  set(p, { build: 12000000, run: 1000000 });
  assert.equal(p.text('pay'), '회수 안 됨');
  assert.equal(p.text('net'), '0원');
  p.type('run', '1200000');
  assert.match(p.text('why'), /200,000원 많습니다/);
  assert.equal(p.text('cum36'), '−19,200,000원'); // −200,000×36 − 12,000,000
});

test('경계: 빈칸·음수·상한 초과·잘못된 쉼표는 계산을 멈춘다', () => {
  for (const [id, v] of [['wage', ''], ['cnt', '-1'], ['cut', '100.1'], ['build', 'abc'], ['build', '6,500,00']]) {
    const p = open();
    p.type(id, v);
    assert.equal(p.text('pay'), '—', id + ' ' + v);
    assert.equal(p.text('gross'), '—');
    assert.ok(p.$('copy').disabled);
    assert.equal(p.$(id).getAttribute('aria-invalid'), 'true');
  }
  const p = open();
  p.type('cut', '100'); // 상한은 유효: 29.33시간 × 28,000 = 821,333.33 → 821,333 × 12
  assert.equal(p.text('lab'), '9,855,996원');
});

test('경계: 확인할 개월 수는 1~36 정수', () => {
  const p = open();
  for (const v of ['0', '37', '1.5', '']) { p.type('at', v); assert.equal(p.text('atv'), '—', v); }
  p.type('at', '36');
  assert.equal(p.text('atv'), '15,156,412원');
});

test('업무 이름의 HTML은 실행되지 않는다', () => {
  const p = open();
  p.type('name', '<img src=x onerror=alert(1)>');
  p.click('copy');
  assert.equal(p.qa('img').length, 0);
  assert.match(p.clip[0], /^<img src=x onerror=alert\(1\)> 자동화 제안\n/);
});
