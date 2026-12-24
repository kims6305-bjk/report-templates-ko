import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const TOPIC = '결산·회계|세무·신고|급여·인사|자금·채권|공시·내부통제|경제·산업 통계|개발·AI 도구|업무 도구'.split('|');
const SHAPE = 'trend|compare|cashflow|plan-actual|checklist|calculator|other'.split('|');

test('manifest와 curated가 1:1', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(list.map((x) => x.slug).sort(), files.sort());
  assert.equal(new Set(list.map((x) => x.source_id)).size, list.length);
  for (const x of list) {
    assert.match(x.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPIC.includes(x.topic)); assert.ok(SHAPE.includes(x.shape));
    assert.ok(x.title && x.description && x.fixed.length && x.law_constants.length);
    for (const c of x.law_constants) {
      assert.ok(c.name && c.value && c.basis);
      assert.ok(['맞음', '수정함', '미확인', '가정'].includes(c.verdict), c.name); assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https?:\/\/\S+$/); assert.doesNotMatch(c.basis, /미대조/);
    }
  }
});
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
// 화면별 [글자색 변수, 바탕색 변수]
const PAIRS = {
  'vat-filing-schedule': [['ink-2', 'bg'], ['ink-3', 'bg'], ['ink-3', 'row'], ['accent', 'bg'], ['accent', 'row'], ['bad', 'row'], ['good', 'row']],
  'tax-invoice-issue-deadline': [['ink-2', 'bg'], ['ink-3', 'bg'], ['ink-3', 'surf'], ['amber', 'surf'], ['amber', 'amber-soft'], ['bad', 'surf'], ['bad', 'bg'], ['surf', 'bad']],
  'input-vat-deduction-check': [['muted', 'paper'], ['accent', 'paper'], ['bad', 'paper'], ['bad', 'bad-bg']],
  'vat-supply-price-calculator': [['muted', 'bg'], ['muted', 'head'], ['danger', 'danger-soft'], ['danger', 'cell'], ['accent', 'cell'], ['accent-ink', 'accent']],
  'card-receipt-checklist': [['ink-2', 'paper'], ['ink-3', 'paper'], ['ink-3', 'sheet'], ['bad', 'bad-soft'], ['warn', 'warn-soft'], ['bad', 'paper'], ['ink', 'hl']],
  'simple-vs-general-vat': [['muted', 'bg'], ['accent', 'bg'], ['bad', 'bg'], ['on-dark', 'simple'], ['ink', 'general']],
  'simplified-payment-statement-deadline': [['sub', 'wall'], ['sub', 'leaf'], ['sub', 'tint'], ['mark', 'wall'], ['mark', 'tint'], ['on', 'mark']],
  'business-closure-checklist': [['sub', 'paper'], ['sub', 'tint'], ['accent', 'paper'], ['bad', 'paper'], ['paper', 'accent']],
};
for (const slug of files) {
  const html = readFileSync(curated(slug), 'utf8'), css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  test(`${slug}: 공통 규칙`, () => {
    assert.doesNotMatch(html, /<(?:script|img|iframe|link)[^>]*\s(?:src|href)=|@import|url\(|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
    for (const m of css.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 12, m[0]);
    const { document: d } = open(curated(slug)), body = d.querySelector('body').textContent;
    const at = html.indexOf('가상 데이터', html.indexOf('<body'));
    assert.ok(at > 0 && at < html.search(/<(input|select|textarea)\b/), '가상 데이터 표시가 입력칸보다 위');
    assert.match(body, /2026-12-24\s*기준, 신고 전 원문 확인/);
    // 넓은 표는 position:relative + overflow-x:auto 상자 안
    for (const r of css.matchAll(/\{[^}]*overflow-x:auto[^}]*\}/g)) if (!/font-size:20px/.test(r[0])) assert.match(r[0], /position:relative/);
    // 이름표
    for (const e of d.querySelectorAll('input,select,textarea')) {
      if (e.getAttribute('aria-hidden')) continue;
      assert.ok(e.getAttribute('aria-label') || e.closest('label') || d.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id), '이름표 없음: ' + e.outerHTML);
    }
    for (const b of d.querySelectorAll('button')) assert.ok(b.getAttribute('aria-label') || b.textContent.trim(), b.outerHTML);
  });
  test(`${slug}: 명암비 4.5 이상`, () => {
    const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
    assert.ok(PAIRS[slug]?.length > 0);
    for (const [a, b] of PAIRS[slug]) assert.ok(ratio(v[a], v[b]) >= 4.5, `${a}/${b} ${ratio(v[a], v[b]).toFixed(2)}`);
  });
}
