import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1이고 항목이 모두 있다', () => {
  assert.equal(list.length, 8);
  assert.deepEqual(list.map((m) => m.slug).sort(), files.sort());
  assert.equal(new Set(list.map((m) => m.source_id)).size, 8);
  for (const m of list) {
    assert.match(m.slug, /^[a-z]+(-[a-z0-9]+)*$/); assert.ok(TOPICS.includes(m.topic)); assert.ok(SHAPES.includes(m.shape));
    assert.ok(m.title && m.description && m.fixed.length > 0);
    m.law_constants.forEach((c) => { assert.ok(c.name && c.value && c.basis); assert.ok(['맞음', '미확인', '수정함', '가정'].includes(c.verdict), c.name); assert.equal(c.checked_at, '2026-12-24'); assert.match(c.source_url, /^https:\/\//); });
  }
});

const lum = (h) => { const [r, g, b] = h.match(/[0-9a-f]{2}/gi).map((x) => { const v = parseInt(x, 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [글자색 변수들, 바탕색 변수들]
const PAIRS = {
  'ecl-aging-allowance': [['ink', 'ink-2', 'ink-3', 'accent', 'bad', 'good'], ['paper', 'paper-2']],
  'consolidation-package-tracker': [['ink', 'ink2', 'muted', 'accent', 'bad'], ['bg', 'surface', 'bad-bg']],
  'intercompany-elimination-preview': [['ink', 'ink-2', 'ink-3', 'accent'], ['paper', 'sheet']],
  'equity-rollforward-oci': [['ink', 'mute', 'acc', 'bad', 'good'], ['paper', 'sheet']],
  'provision-contingency-check': [['ink', 'ink-3', 'acc', 'bad', 'good'], ['paper', 'paper-2']],
  'current-noncurrent-classification': [['ink', 'mute', 'accent'], ['bg', 'field', 'sel']],
  'cash-equivalents-restricted-deposits': [['ink', 'sub', 'copper', 'bad'], ['sheet', 'on', 'sel']],
  'noncash-transactions-disclosure': [['ink', 'soft', 'mustard', 'bad'], ['desk', 'sheet']],
};
for (const slug of files) {
  test('공통 점검: ' + slug, () => {
    const h = readFileSync(curated(slug), 'utf8'), css = h.slice(h.indexOf('<style>'), h.indexOf('</style>'));
    assert.doesNotMatch(h, /https?:\/\/|<link|@import|url\(|src=/);
    assert.match(h.slice(h.indexOf('<body>'), h.indexOf('<body>') + 80), /<b>가상 데이터<\/b>/); assert.doesNotMatch(h, /가상 샘플/);
    for (const m of css.matchAll(/font(?:-size)?:[^;}]*?(\d*\.?\d+)(px|rem)/g)) assert.ok(m[1] * (m[2] === 'rem' ? 16 : 1) >= 12, m[0]);
    for (const m of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\(0,[\d.]*fr\)/g, ''), /fr\b/, 'grid 자식은 minmax(0,1fr): ' + m[0]);
    const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
    for (const f of PAIRS[slug][0]) for (const b of PAIRS[slug][1]) assert.ok(ratio(v[f], v[b]) >= 4.5, `${f} on ${b} ${ratio(v[f], v[b]).toFixed(2)}`);
    const p = open(curated(slug));
    for (const t of p.document.querySelectorAll('table')) { const c = p.document.querySelectorAll('div').filter((d) => /scroll|wrap|tw/.test(d.className) && d.querySelectorAll('table').includes(t)); assert.ok(c.length || t.className === 'led', '넓은 표는 상자 안'); }
    const labels = p.document.querySelectorAll('label');
    for (const e of p.document.querySelectorAll('input,select,textarea')) assert.ok(e.getAttribute('aria-label') || labels.some((l) => l.getAttribute('for') === e.id && e.id) || (e.closest('label')?.textContent.trim()), '이름표 없음 ' + e.outerHTML.slice(0, 80));
    for (const e of p.document.querySelectorAll('button')) assert.ok(e.getAttribute('aria-label') || e.textContent.trim() || e.hidden, '빈 버튼');
    const item = list.find((m) => m.slug === slug);
    if (item.law_constants.some((c) => !c.basis.startsWith('reference/'))) assert.match(h, /2026-12-24 기준, 신고 전 원문 확인/);
    if (item.law_constants.some((c) => c.verdict === '미확인')) assert.match(h, /확인하지 못한 가정/);
  });
}
