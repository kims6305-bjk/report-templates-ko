import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const seg = (p, k, v) => p.document.querySelector(`button[data-k="${k}"][data-v="${v}"]`).click();
const row = (p, id, i) => p.$(id).querySelector('tbody').querySelectorAll('tr')[i].querySelectorAll('td').map((c) => c.textContent);
/** 채권 1,000 / 고정 1% / 연 7.3% / 100일 / 차입 7.3% */
const page = () => {
  const p = open(curated('factoring-recourse-check'));
  Object.entries({ amt: '1,000', fee: '1', dis: '7.3', day: '100', alt: '7.3', ast: '10,000', lia: '6,000' }).forEach(([k, v]) => p.set(k, v));
  return p;
};

test('정상: 비용, 연율, 매각 분개', () => {
  const p = page();
  // 수수료 1,000×1%=10, 할인료 1,000×7.3%×100/365=20 → 비용 30, 실수령 970
  assert.deepEqual(row(p, 'cost', 2), ['30.00', '11.29%']); // 30/970×3.65 = 11.2887%
  assert.equal(row(p, 'cost', 3)[0], '970.00');
  // 차입 이자 970×7.3%×100/365 = 19.40 → 차이 10.60
  assert.match(p.text('lead'), /19\.40백만원, 팩토링이 10\.60백만원 더/);
  assert.equal(p.text('verdict'), '매각');
  assert.match(p.text('why'), /현금 970\.00, 매출채권처분손실 30\.00 \/ 대\) 매출채권 1,000\.00/);
  // 매각: 자산 10,000−30=9,970, 부채 6,000, 자본 3,970 → 151.1%. 차입: 10,970 / 6,970 / 4,000 → 174.3%
  assert.deepEqual(row(p, 'debt', 3), ['150.0%', '151.1%', '174.3%']);
});

test('판정: 권리·소구권·위험·통제 조합', () => {
  const p = page();
  seg(p, 'trf', 0); assert.equal(p.text('verdict'), '차입'); seg(p, 'trf', 1);
  seg(p, 'rec', 1); assert.equal(p.text('verdict'), '차입');
  assert.match(p.text('why'), /대\) 단기차입금 970\.00/); seg(p, 'rec', 0);
  seg(p, 'lat', 0); seg(p, 'ctl', 0); assert.equal(p.text('verdict'), '지속적 관여');
  seg(p, 'cre', 0); assert.equal(p.text('verdict'), '차입');
});

test('경계: 위험 일부를 남긴 매각은 남긴 의무를 부채로 잡는다', () => {
  const p = page();
  assert.equal(p.$('guaRow').hidden, true);
  seg(p, 'cre', 0);
  assert.equal(p.text('verdict'), '매각');
  assert.equal(p.$('guaRow').hidden, false);
  // 금액을 넣기 전에는 분개와 매각 열을 내지 않는다
  assert.match(p.text('guaE'), /값을 넣으세요/);
  assert.doesNotMatch(p.text('why'), /대\)/);
  assert.equal(row(p, 'debt', 1)[1], '—');
  p.set('gua', '15');
  // 손실 30+15=45, 부채 6,015, 자산 9,970, 자본 3,955 → 152.1%
  assert.match(p.text('why'), /처분손실 45\.00 \/ 대\) 매출채권 1,000\.00, 남긴 의무 부채 15\.00/);
  assert.equal(row(p, 'debt', 1)[1], '6,015.0');
  assert.equal(row(p, 'debt', 3)[1], '152.1%');
});

test('경계: 연체 위험을 넘겼으면 소구권이 있어도 연체이자를 내지 않는다', () => {
  const p = page();
  p.set('ovd', '73'); p.set('lrt', '10'); seg(p, 'rec', 1);
  assert.equal(row(p, 'scn', 2)[1], '0.00');
  assert.match(p.text('scnN'), /양수인이 부담/);
  seg(p, 'lat', 0); // 1,000 × 10% × 73/365 = 20
  assert.equal(row(p, 'scn', 2)[1], '−20.00');
  assert.equal(row(p, 'scn', 3)[1], '−1,000.00');
});

test('경계: 비용이 조금 다르면 같다고 하지 않는다', () => {
  const p = page();
  Object.entries({ amt: '10,000', fee: '0', dis: '10', day: '365', alt: '11.11' }).forEach(([k, v]) => p.set(k, v));
  // 실수령 9,000. 팩토링 1,000.00, 차입 9,000×11.11% = 999.90
  assert.match(p.text('lead'), /0\.10백만원 더 듭니다/);
  p.set('dis', '0'); p.set('alt', '0');
  assert.match(p.text('lead'), /같습니다/);
});

test('잘못된 입력은 결과를 비우고 하한을 바르게 알린다', () => {
  const p = page();
  for (const [k, v] of [['amt', '1만2천'], ['amt', '1,000 2,000'], ['amt', '0.005'], ['fee', '-1'], ['dis', '150'], ['day', ''], ['day', '1.5'], ['fee', '1,5']]) {
    const q = page(); q.set(k, v);
    assert.notEqual(q.text(k + 'E'), '', `${k}=${v}`);
    assert.equal(q.text('rate'), '—', `${k}=${v}`);
  }
  p.set('amt', '0.005'); assert.match(p.text('amtE'), /0\.01 이상/);
  p.set('amt', '500.49'); p.set('ast', '500');
  assert.match(p.text('astE'), /500\.49백만원 이상/);
});

test('문구: 문단 3.2.5의 지급의무, 남은 권리, 국문본 미확인', () => {
  const p = page();
  seg(p, 'trf', 0);
  assert.match(p.text('why'), /3\.2\.5의 지급의무 조건도 충족하지 않는/);
  assert.match(p.text('basis'), /3\.2\.5 포함/);
  seg(p, 'trf', 1); seg(p, 'cre', 0);
  assert.match(p.text('why'), /남은 권리는 자산으로.*들어 있지 않으니/);
  assert.match(p.document.querySelector('footer').textContent, /국문 원문은 확인하지 못해/);
});
