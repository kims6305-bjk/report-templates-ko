import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => {
  const s = open(curated('depreciation-disposal-gain'));
  const base = { name: '시험 자산', acq: '2024-01-01', life: '5', cost: '12000000', res: '0', dd: '', dp: '' };
  for (const [k, v] of Object.entries({ ...base, ...o })) if (k !== 'm') s.set(k, v);
  if (o.m) { const r = s.document.querySelector(`input[value=${o.m}]`); r.checked = true; r.dispatch('change'); }
  s.rows = () => s.$('tbody').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent));
  return s;
};

test('정상: 정액법 18개월 뒤 처분', () => {
  // 연 2,400,000 × 1.5 = 3,600,000. 장부 8,400,000. 8,000,000 − 8,400,000 = −400,000
  const s = page({ dd: '2025-07-01', dp: '8000000' });
  assert.equal(s.text('heroVal'), '−400,000원');
  assert.match(s.text('heroSub'), /장부가액 8,400,000원 · 보유 18개월 · 처분손실/);
});

test('정률법: 상각률 0.451', () => {
  // 1 − 0.05^(1/5) = 0.4507 → 0.451. 10,000,000×0.451 = 4,510,000. 5,490,000×0.451 = 2,475,990
  const s = page({ cost: '10000000', m: 'db' });
  assert.equal(s.rows()[0][2], '4,510,000');
  assert.equal(s.rows()[1][2], '2,475,990');
  assert.equal(s.rows()[4][4], '0'); // 마지막 해에 잔존가치 0까지
});

test('경계: 윤년 2월 29일 취득, 이듬해 2월 28일이면 12개월, 27일이면 11개월', () => {
  assert.match(page({ acq: '2024-02-29', dd: '2025-02-28', dp: '0' }).text('heroSub'), /보유 12개월/);
  assert.match(page({ acq: '2024-02-29', dd: '2025-02-27', dp: '0' }).text('heroSub'), /보유 11개월/);
});

test('경계: 취득일 당일 처분은 0개월, 내용연수 뒤 처분은 장부 0', () => {
  assert.equal(page({ dd: '2024-01-01', dp: '12000000' }).text('heroVal'), '0원');
  assert.equal(page({ dd: '2030-01-01', dp: '100000' }).text('heroVal'), '+100,000원');
});

test('경계: 12월 결산이면 10월 취득 첫해는 3개월, 합계는 상각대상금액', () => {
  // 2,400,000 × 3/12 = 600,000. 마지막 2029년은 9개월 1,800,000
  const s = page({ acq: '2024-10-01' });
  s.set('basis', '12');
  assert.equal(s.rows()[0][0], '2024년');
  assert.equal(s.rows()[0][2], '600,000');
  assert.equal(s.rows()[5][2], '1,800,000');
  assert.match(s.text('tfoot'), /합계12,000,00012,000,0000/);
});

test('잘못된 입력은 이유를 적고 결과를 비운다', () => {
  for (const [id, v] of [['cost', '1만2천'], ['cost', ''], ['cost', '-100'], ['res', ''], ['res', '12000000'], ['life', '0'], ['life', '2.5'], ['acq', ''], ['acq', '2025-02-29'], ['acq', '0055-01-01']]) {
    const s = page({ [id]: v });
    assert.notEqual(s.text('e-' + id), '', id + v);
    assert.equal(s.text('heroVal'), '—');
    assert.equal(s.$('csvDl').disabled, true);
  }
  const s = page({ dd: '2023-12-31', dp: '1' });
  assert.match(s.text('e-dd'), /취득일\(2024-01-01\)보다 빠릅니다/);
  assert.match(s.text('err'), /처분손익 없이/);
});

test('CSV에서 자산명이 수식이 되지 않는다', () => {
  const s = page({ name: '=1+1' });
  s.click('csvDl');
  assert.match(s.blobs[0], /자산명,"'=1\+1"/);
  assert.match(s.blobs[0], /\r\n1,2400000,2400000,9600000,2024-01-01,2024-12-31,2400000\r\n/);
});

// 라벨 글자 상자(글줄 위 11, 아래 2, 글자 폭 숫자 8·한글 13)와 점선 사이의 세로 간격. 겹치면 0
const labelGap = (s) => {
  const t = s.document.querySelector('.val'), x = Number(t.getAttribute('x')), y = Number(t.getAttribute('y'));
  const half = [...t.textContent].reduce((a, c) => a + (/[가-힣]/.test(c) ? 13 : 8), 0) / 2;
  const p = s.document.querySelector('.other').getAttribute('points').split(' ').map((q) => q.split(',').map(Number));
  let gap = Infinity;
  for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k <= 200; k++) {
    const px = p[i][0] + (p[i + 1][0] - p[i][0]) * k / 200, py = p[i][1] + (p[i + 1][1] - p[i][1]) * k / 200;
    if (px >= x - half && px <= x + half) gap = Math.min(gap, py < y - 11 ? y - 11 - py : py > y + 2 ? py - y - 2 : 0);
  }
  assert.ok(y - 11 >= 0 && y + 2 <= 220, '차트 안에 있어야 한다: ' + y);
  return gap;
};

test('차트 라벨이 점선과 겹치지 않는다 (1440px, 390px)', () => {
  let n = 0;
  for (const [w, inner] of [[786, 1440], [340, 390]]) for (const i of [0, 1, 2]) for (const m of ['sl', 'db']) for (const dd of ['2024-05-01', '2025-03-01', '2026-09-01']) {
    const s = open(curated('depreciation-disposal-gain'));
    s.$('chart').parentNode.clientWidth = w; s.win.innerWidth = inner;
    s.document.querySelector(`[data-sample="${i}"]`).click();
    const r = s.document.querySelector(`input[value=${m}]`); r.checked = true; r.dispatch('change');
    s.set('dd', dd);
    assert.ok(labelGap(s) >= 3, [w, i, m, dd, labelGap(s)].join(' '));
    n++;
  }
  assert.equal(n, 36);
});

test('차트 라벨은 겹칠 때만 옮긴다', () => {
  // 차량 샘플: 첫해 정률 18,942,000 → 눈금 끝 2,000만. 그림 높이 250−26−30 = 194, 바닥 220
  // 처분 연도 6개월분 4,200,000: 220 − 4.2/20 × 194 = 179.3. 막대 위 7px = 172.3
  const s = open(curated('depreciation-disposal-gain'));
  s.$('chart').parentNode.clientWidth = 786; s.win.innerWidth = 1440;
  s.document.querySelector('[data-sample="0"]').click();
  assert.equal(s.document.querySelector('.val').textContent, '420만');
  assert.equal(s.document.querySelector('.val').getAttribute('y'), '172.3');
});

test('세무 근거 조문과 2027년 시행 개정을 화면에 적는다', () => {
  const t = open(curated('depreciation-disposal-gain')).document.querySelector('footer').textContent;
  assert.match(t, /사업에 사용한 날부터.*제26조 제9항/);
  assert.match(t, /제15조와 별표 2~6/);
  assert.match(t, /2027-01-01 시행.*제22152호.*반영하지 않습니다/);
});
