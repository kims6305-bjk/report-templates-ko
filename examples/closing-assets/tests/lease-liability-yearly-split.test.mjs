import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const run = (o) => {
  const s = open(curated('lease-liability-yearly-split'));
  for (const [k, v] of Object.entries(o)) if (k !== 'timing') s.set(k, v);
  if (o.timing) { const r = s.document.querySelector(`input[value=${o.timing}]`); r.checked = true; r.dispatch('change'); }
  s.submit = () => s.$('form').dispatch('submit');
  s.rows = () => s.$('tbody').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
  s.submit();
  return s;
};

test('정상: 매월 말 2개월, 연 12%', () => {
  // 월 1%. 1,020,100/1.01 = 1,010,000, 1,020,100/1.0201 = 1,000,000 → 부채 2,010,000
  // 지급 2,040,200 − 2,010,000 = 이자 30,200. 상각 2,010,000. 총비용 2,040,200
  const s = run({ pay: '1020100', term: '2', rate: '12' });
  assert.equal(s.text('k-liab'), '2,010,000원');
  assert.equal(s.text('k-rou'), '2,010,000원');
  assert.equal(s.text('k-cost'), '2,040,200원');
  assert.deepEqual(s.rows(), [['1차년도', '2', '2,040,200', '30,200', '2,010,000', '0', '2,010,000', '0', '2,040,200']]);
  assert.match(s.text('recon'), /0원 \(일치\)/);
});

test('매월 초: 개시일에 낸 첫 달분은 부채에서 빼고 사용권자산에 더한다', () => {
  // 개시일에 안 낸 것은 한 달 뒤 1건: 1,020,100/1.01 = 1,010,000. 사용권자산 1,010,000 + 1,020,100 = 2,030,100
  // 이자 1,020,100 − 1,010,000 = 10,100. 총비용 10,100 + 2,030,100 = 2,040,200 (낸 돈 전부)
  const s = run({ pay: '1020100', term: '2', rate: '12', timing: 'begin' });
  assert.equal(s.text('k-liab'), '1,010,000원');
  assert.equal(s.text('k-rou'), '2,030,100원');
  assert.equal(s.text('k-cost'), '2,040,200원');
  assert.match(s.text('k-cost-note'), /이자 10,100원/);
});

test('경계: 할인율 0%, 13개월이면 2차년도에 한 달만 남는다', () => {
  // 13 × 1,000,000 = 13,000,000. 12개월 뒤 부채와 장부금액 모두 1,000,000
  const s = run({ pay: '1,000,000', term: '13', rate: '0' });
  assert.deepEqual(s.rows(), [
    ['1차년도', '12', '12,000,000', '0', '12,000,000', '1,000,000', '12,000,000', '1,000,000', '12,000,000'],
    ['2차년도', '1', '1,000,000', '0', '1,000,000', '0', '1,000,000', '0', '1,000,000']]);
  assert.match(s.text('sens'), /해당 없음/);
});

test('경계: 매월 초 1개월이면 부채가 0이고 화면이 멈추지 않는다', () => {
  const s = run({ pay: '500000', term: '1', rate: '5', timing: 'begin' });
  assert.equal(s.text('k-liab'), '0원');
  assert.equal(s.text('k-rou'), '500,000원');
  assert.equal(s.$('chart-box').hidden, true);
  assert.doesNotMatch(s.text('out'), /NaN|Infinity/);
});

test('행을 더하면 합계가 된다 (기본값 60개월)', () => {
  const s = run({});
  const n = (t) => Number(t.replace(/[,−]/g, ''));
  const foot = s.$('tfoot').querySelectorAll('td').map((c) => c.textContent);
  for (const i of [2, 3, 4, 6, 8]) assert.equal(s.rows().reduce((a, r) => a + n(r[i]), 0), n(foot[i]));
  assert.equal(foot[2], '180,000,000'); // 3,000,000 × 60
});

test('잘못된 입력은 계산하지 않고 칸 옆에 이유를 적는다', () => {
  for (const [id, v] of [['pay', '1만2천'], ['pay', ''], ['pay', '-3,000,000'], ['pay', '0'], ['rate', ''], ['rate', '150'], ['term', '12.5'], ['term', '601'], ['prepaid', ''], ['rvg', 'abc']]) {
    const s = run({ [id]: v });
    assert.notEqual(s.text(id + '-err'), '', id + ' ' + v);
    assert.equal(s.$('out').hidden, true, id + ' ' + v);
    assert.equal(s.$(id).value, v);
  }
});

test('계산 뒤 입력을 바꾸면 예전 결과를 내린다', () => {
  const s = run({});
  assert.equal(s.$('out').hidden, false);
  s.set('term', '24');
  assert.equal(s.$('out').hidden, true);
  s.click('dl');
  assert.equal(s.blobs.length, 0);
});

test('첫 화면과 기본값 버튼은 샘플로 계산한 결과를 바로 보여 준다', () => {
  // 월 0.375%, 60회. 1.00375^60 = e^(60 × 0.00374298628) = e^0.224579177 = 1.2517958
  // (1 − 1/1.2517958) ÷ 0.00375 = 53.63938. × 3,000,000 = 약 160,918,100원
  const s = open(curated('lease-liability-yearly-split'));
  const shown = () => {
    assert.equal(s.$('out').hidden, false);
    assert.equal(s.$('empty').hidden, true);
    assert.ok(Math.abs(Number(s.text('k-liab').replace(/[,원]/g, '')) - 160918100) < 300, s.text('k-liab'));
    assert.match(s.text('k-liab-sub'), /180,000,000원/); // 3,000,000 × 60
    assert.equal(s.$('tbody').querySelectorAll('tr').length, 5);
    assert.equal(s.$('chart').querySelectorAll('.bar').length, 6); // 개시 + 5년
  };
  shown();
  s.set('pay', '1만2천'); s.set('term', '24');
  assert.equal(s.$('out').hidden, true);
  s.click('reset');
  shown();
  assert.equal(s.text('pay-err'), '');
});

test('사용권자산 결과 옆에 반영하지 않은 항목을 적는다', () => {
  const s = open(curated('lease-liability-yearly-split'));
  assert.match(s.$('k-rou').closest('.kpi-row').textContent, /받은 리스 인센티브, 리스개설직접원가, 복구원가 추정치는 미반영/);
});
