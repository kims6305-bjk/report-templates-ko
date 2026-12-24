// 같은 검사를 정상 구현과 일부러 망가뜨린 구현 양쪽에 돌리기 위해 함수로 둔다.
import assert from 'node:assert/strict';

const plainObj = (x) => JSON.parse(JSON.stringify(x));
export const same = (a, b, m = "값이 다름") => assert.equal(JSON.stringify(plainObj(a), null, 1), JSON.stringify(plainObj(b), null, 1), m);
export const run = (C, T, text, over = {}) => C.evaluate(T, { ...C.sampleState(T), sample: false, text, input: '', ...over });

export function numbers(C) {
  const v = (s) => { const p = C.parseNumber(s); return p.kind === 'num' ? p.value : p.kind; };
  const table = [
    ['1,234', 1234], ['(1,234)', -1234], ['△1,234', -1234], ['▲1,234', -1234], ['-1,234', -1234], ['−1,234', -1234], ['△ 1,234 ', -1234], ['( 1,234 )', -1234],
    ['12.3%', 12.3], ['△12.3%', -12.3], ['(12.3%)', -12.3], ['0', 0], ['', 'blank'], ['  \u00a0', 'blank'], ['₩1,234', 1234], ['-₩1,234', -1234], ['１，２３４', 1234],
    ['1,000,000,000,000', 1e12], ['.5', 0.5], ['-', 0],
    ['1,23', 'bad'], ['12,34,567', 'bad'], ['12abc', 'bad'], ['1.2E+12', 'bad'], ['####', 'bad'], ['#N/A', 'bad'], ['(-1)', 'bad'], ['1 234', 'bad'], ['①', 'bad'], ['10²', 'bad'], ['1,234원', 'bad'], ['99999999999999999', 'bad'], ['%', 'bad'], ['.', 'bad'], ['()', 'bad'],
  ];
  for (const [s, want] of table) assert.equal(v(s), want, `"${s}"`);
  assert.equal(C.parseNumber('12.3%').pct, true);
  assert.ok(!Object.is(v('△0'), -0));
}

export function safety(C) {
  const evil = '<img src=x onerror=alert(1)>"\'`&</script>';
  const out = String(C.html`<b title="${evil}">${[evil]}</b>`);
  const safe = '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&#96;&amp;&lt;/script&gt;';
  assert.equal(out, `<b title="${safe}">${safe}</b>`);
  assert.ok(!/[<>&\u2028]/.test(C.embedJson({ a: evil + '\u2028<!--' })));
  same(JSON.parse(C.embedJson({ a: evil })), { a: evil });
}

export function csv(C) {
  const t = (s) => C.toCsv({ head: [{ label: 'h' }], rows: [{ cells: [C.txt(s)] }] }).split('\r\n').slice(1, -1).join('\r\n');
  for (const s of ['=1+1', '+1', '-1', '@A1', '\t=1', ' =1', '＝1']) assert.ok(/^"?'/.test(t(s)), JSON.stringify(s));
  assert.equal(t('a,"b"\nc'), '"a,""b""\nc"');
  const n = C.toCsv({ head: [{ label: 'h' }, { label: 'i' }, { label: 'j' }], rows: [{ cells: [C.num(-1234.5, 1), C.num(-3, 1, { suffix: '%' }), C.num(null, 0)] }] });
  assert.equal(n, '\uFEFFh,i,j\r\n-1234.5,-3.0%,\r\n');
}

export function growth(C) {
  const g = (a, b) => C.growthText(C.growth(a, b));
  same([g(100, 120), g(200, 150), g(100, 0), g(0, 5), g(0, 0), g(-5, 0), g(-5, 5), g(5, -5), g(-5, -3), g(null, 3), g(3, null)],
    ['+20.0%', '-25.0%', '-100.0%', '비교 불가', '비교 불가', '비교 불가', '흑자전환', '적자전환', '비교 불가(적자지속)', '–', '–']);
}

export function cashflow(C, T) {
  // 100 +50 -30 = 120, 120 +0.1 -0.3 = 119.8, 119.8 +0 -200 = -80.2
  const r = run(C, T, '기간\t수입\t지출\n1월\t50\t30\n2월\t0.1\t0.3\n3월\t\t200\n합계\t50.1\t230.3', { input: '100' });
  same(r.errors, []);
  same(r.model.rows.map((x) => x.close), [120, 119.8, -80.2]);
  same([r.model.totalIn, r.model.totalOut, r.model.closing, r.model.firstShort.name], [50.1, 230.3, -80.2, '3월']);
  assert.equal(r.model.rows[2].inn, null, '빈칸은 0이 아니라 빈칸');
  assert.ok(r.notices.some((n) => n.includes('합계 행 1개')));
}

export function planActual(C, T) {
  const r = run(C, T, '항목\t구분\t계획\t실적\nA\t수익\t100\t130\nB\t비용\t100\t130\nC\t비용\t50\t40\nD\t비용\t10\t\nE\t수익\t0\t5\nF\t\t10\t20');
  same(r.errors, []);
  const x = Object.fromEntries(r.model.groups.flatMap((g) => g.items).map((i) => [i.name, i]));
  same([x.A.verdict, x.B.verdict, x.C.verdict, x.D.verdict, x.F.verdict], ['초과 · 유리', '초과 · 불리', '절감 · 유리', '자료 없음', '초과']);
  same([x.A.diff, x.A.rate.value, x.C.rate.value, x.E.rate.label], [30, 130, 80, '비교 불가']);
  const cost = r.model.groups.find((g) => g.kind === '비용');
  same([cost.plan, cost.actual, cost.diff, cost.skipped, cost.verdict], [150, 170, 20, 1, '초과 · 불리']); // D는 양쪽 모두 제외
}
