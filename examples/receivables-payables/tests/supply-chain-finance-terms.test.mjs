import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const fill = (p, o) => { Object.entries(o).forEach(([k, v]) => p.set(k, v)); return p; };
const sample = () => open(curated('supply-chain-finance-terms'));
/** 매입 365억(하루 1억), 차입 5%, 연장 10일, SCF 4%, 보전 50%, 수수료 1,000만원, 할인 1%, 20일 조기 */
const page = () => fill(sample(), { A: '365', D: '60', i: '5', N: '10', p: '4', s: '50', F: '1,000', d: '1', T: '20' });
const numOf = (s) => Number(s.replace('−', '-').replace(/[^\d-]/g, ''));

test('정상: 지급연장과 조기 지급 순효과', () => {
  const p = page();
  assert.equal(p.text('wc'), '10억원'); // 1억×10일
  assert.equal(p.text('save'), '+50,000,000원'); // 10억×5%
  assert.equal(p.text('comp'), '−20,000,000원'); // 10억×4%×50%
  assert.equal(p.text('net'), '+20,000,000원'); // 5,000만−2,000만−1,000만
  assert.equal(p.text('hero'), '+2,000만원');
  // 손익분기: 하루 1억×(5%−2%)=300만원 → 1,000만/300만 = 3.3일
  assert.match(p.text('verdict'), /손익분기 3\.3일을 6\.7일 넘겨/);
  // 조기: 365억×1% − 365억×99%×5%×20/365 = 3.65억 − 0.99억 = 2.66억
  assert.equal(p.text('payV'), '+26,600만원');
  // 70일이라 10일 초과. 중소·소기업 80/240 → 121.67억×15.5%×10/365 = 51,666,667
  assert.match(p.text('law'), /10일 늦게 준다면 지연이자가 5,167만원/);
});

test('규모별 표의 합이 합계와 같다', () => {
  const p = sample();
  p.set('A', '100.0001'); p.set('N', '37');
  for (const j of [0, 1, 2, 3]) {
    const parts = [0, 1, 2, 3].map((k) => numOf(p.text(`c${k}_${j}`))).reduce((a, b) => a + b, 0);
    assert.equal(parts, numOf(p.text('c4_' + j)), '열 ' + j);
  }
  assert.equal(p.text('c4_0'), '10,000,010,000원'); // 100.0001억
  assert.equal(numOf(p.text('save')) + numOf(p.text('comp')) + numOf(p.text('fee')), numOf(p.text('net')));
});

test('경계: 손익분기 바로 아래는 손실로 적는다', () => {
  const p = sample(); p.set('F', '5,920');
  // 240억×30/365×3% = 59,178,082 − 59,200,000 = −21,918 (절감 102,575,342 − 보전 43,397,260 = 59,178,082)
  assert.equal(p.text('net'), '−21,918원');
  assert.match(p.text('verdict'), /아직 21,918원 손실/);
});

test('경계: 매입액 0, 순효과가 늘 0인 조건, 0일', () => {
  const p = sample();
  fill(p, { A: '0', F: '0', T: '30' });
  assert.equal(p.text('zone'), '없음');
  assert.match(p.text('verdict'), /순효과가 없습니다/);
  assert.doesNotMatch(p.text('supNote'), /이득/);
  const q = fill(sample(), { i: '2.2', F: '0', N: '365' }); // 4.4%×50% = 2.2%
  assert.match(q.text('verdict'), /며칠을 미뤄도 순효과가 0원/);
  const r = sample().$('days').querySelector('tbody').querySelector('tr').querySelectorAll('td');
  assert.equal(r[3].textContent, '해당 없음');
});

test('경계: 연환산 할인율이 차입 금리와 같다', () => {
  const p = fill(sample(), { D: '365', T: '365', d: '20', i: '25' }); // 20/80 = 25%
  assert.match(p.text('barNote'), /같습니다/);
  assert.equal(p.text('payV'), '0원');
});

test('작은 매입액의 개선액 변화가 보인다', () => {
  const p = sample(); p.set('A', '1'); p.set('N', '37');
  assert.equal(p.text('wc'), '0.101억원'); // 1억×37/365 = 10,136,986
  p.set('N', '54');
  assert.equal(p.text('wc'), '0.148억원'); // 14,794,521
});

test('잘못된 입력은 직전 정상 값을 썼다고 알린다', () => {
  for (const v of ['1,5', '1만2천', '-5', '', '1 000', '1e3']) {
    const p = page(); p.set('A', v);
    assert.match(p.text('eA'), /계산에는 365 사용/, v);
    assert.match(p.text('warn'), /1칸/);
    assert.equal(p.text('net'), '+20,000,000원', v);
  }
  const p = page(); p.set('s', '150');
  assert.match(p.text('es'), /0~100 범위.*50 사용/);
});

test('거래를 모두 끄면 협력사 쪽은 산정 불가', () => {
  const p = sample();
  for (let k = 0; k < 10; k++) p.check('t' + k, false);
  p.set('A', '240');
  assert.equal(p.text('c4_1'), '산정 불가');
  assert.equal(p.text('opp'), '산정 불가');
  assert.match(p.text('law'), /산정 불가/);
});

test('아주 작은 금리를 넣은 뒤 칸을 비워도 멈추지 않는다', () => {
  const p = page();
  p.set('i', '0.0000001'); p.set('i', ''); p.set('N', '20');
  assert.match(p.text('ei'), /0\.0000001 사용/);
  assert.equal(p.text('wc'), '20억원'); // 1억×20일
});

test('좌표: 입력칸 이름표가 모두 두 줄이라 입력칸 높이가 같다', () => {
  const p = sample(), css = p.document.querySelector('style').textContent;
  assert.match(css, /\.f label \.n\{display:block\}/); // 단위는 늘 둘째 줄
  const sets = p.$('form').querySelectorAll('fieldset');
  // 본문 폭: 1440px 화면에서 1120−48=1072, 3단이 시작되는 1001px 화면에서 1001−48=953. 단 사이 32×2, 칸 사이 12
  for (const body of [1072, 953]) [[3, 3], [4, 4], [2, 2]].forEach(([fr, cols], k) => {
    const cell = ((body - 64) * fr / 9 - 12 * (cols - 1)) / cols;
    const labels = sets[k].querySelectorAll('.f label');
    assert.equal(labels.length, cols);
    for (const l of labels) {
      assert.equal(l.querySelectorAll('.n').length, 1);
      const name = l.childNodes[0].textContent.trim();
      const w = [...name].reduce((a, c) => a + (c === ' ' ? 4 : 13), 0); // 13px 글자를 넉넉히 전각으로 잡음
      assert.ok(w <= cell, `${name} ${w}px > ${cell.toFixed(1)}px`);
    }
  });
});

test('경계: 60일 당일과 61일', () => {
  const p = page();
  p.set('N', '0'); // 60일
  assert.match(p.text('law'), /60일로 하도급대금 지급 한도 60일 안입니다.*가능한 짧은 기한/);
  p.set('N', '1'); // 61일. 365억 × 80/240 = 12,166,666,667 × 15.5% × 1/365 = 5,166,667
  assert.match(p.text('law'), /1일 늦게 준다면 지연이자가 517만원/);
});

test('확인한 값은 근거를 적고, 확인하지 못한 값은 그렇게 적고 예외를 알린다', () => {
  const p = sample();
  assert.match(p.text('rateN'), /15\.5%.*고시\(공정거래위원회고시 제2018-21호\)/);
  assert.match(p.text('lawN'), /예외.*단축 추진.*확인하지 못했습니다/);
  assert.match(p.document.querySelector('footer').textContent, /제1007호·제1107호.*문단 44F~44H.*문단 B11F/);
});
