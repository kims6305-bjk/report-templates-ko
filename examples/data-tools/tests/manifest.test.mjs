import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();

test('manifest와 curated가 1:1이고 칸이 채워져 있다', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(list.map((m) => m.slug).sort(), files);
  assert.equal(new Set(list.map((m) => m.source_id)).size, list.length);
  const topics = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
  const shapes = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];
  for (const m of list) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(m.title && m.description && topics.includes(m.topic) && shapes.includes(m.shape), m.slug);
    assert.ok(m.fixed.length > 0 && Array.isArray(m.law_constants), m.slug);
  }
});

const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
// 화면마다 글자색 × 그 글자가 놓이는 바탕색(:root 변수 이름)
const PAIRS = {
  'csv-cleanup-preview': [['ink-2', 'bg'], ['ink-3', 'bg'], ['ink-3', 'panel'], ['ink-3', 'bad-soft'], ['acc-ink', 'panel'], ['acc-ink', 'bg'], ['bad', 'bad-soft'], ['bad', 'bg']],
  'meeting-action-items': [['ink-2', 'paper'], ['ink-3', 'paper'], ['ink-3', 'bad-soft'], ['bad', 'bad-soft'], ['bad', 'paper'], ['accent', 'paper'], ['accent-ink', 'accent']],
  'excel-mixed-format-cleanup': [['ink-2', 'bg'], ['ink-3', 'bg'], ['ink-3', 'head'], ['warn', 'warn-soft'], ['warn', 'bg'], ['accent', 'accent-soft'], ['ok', 'bg'], ['accent-ink', 'accent']],
  'excel-formula-error-helper': [['muted', 'bg'], ['dim', 'bg'], ['muted', 'panel'], ['bad', 'bg'], ['bad', 'panel'], ['accent', 'bg'], ['accent-ink', 'accent']],
  'table-join-duplicate-preview': [['ink2', 'bg'], ['ink2', 'soft'], ['ink2', 'diff'], ['acc', 'bg'], ['bad', 'bg']],
  'document-version-diff': [['ink-2', 'bg'], ['ink-3', 'bg'], ['ink-3', 'del'], ['ink-3', 'acc-tint'], ['ink-3', 'acc-tint-2'], ['acc', 'bg'], ['acc', 'acc-tint'], ['ink-2', 'del']],
  'personal-info-masking-preview': [['sub', 'desk'], ['sub', 'paper'], ['ink', 'mark'], ['paper', 'ink']],
  'excel-prompt-step-splitter': [['sub', 'bg'], ['sub', 'head'], ['sub', 'paper'], ['accent', 'paper'], ['accent', 'tint'], ['bad', 'paper'], ['bad', 'bg'], ['paper', 'accent']],
};
for (const slug of files) {
  test(`공통 규칙: ${slug}`, () => {
    const html = readFileSync(curated(slug), 'utf8');
    assert.doesNotMatch(html, /https?:\/\/|<link|@import|src=["']\/\//, '외부 주소');
    const sizes = [...html.matchAll(/font(?:-size)?:[^;}"]*?(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]);
    assert.ok(sizes.length > 0 && Math.min(...sizes) >= 12, '12px 미만 글자: ' + Math.min(...sizes));
    assert.doesNotMatch(html, /[;{]grid-template-columns:(?:[^;}]*\s)?1fr/, 'minmax(0,1fr)을 쓰지 않은 grid');
    const page = open(curated(slug));
    assert.match(page.document.querySelectorAll('.fake, #fake').map((e) => e.textContent).join(), /가상 데이터/);
    const vars = Object.fromEntries([...html.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2]]));
    for (const [fg, bg] of PAIRS[slug]) assert.ok(ratio(vars[fg], vars[bg]) >= 4.5, `${fg} on ${bg}: ${ratio(vars[fg], vars[bg]).toFixed(2)}`);
    // 입력칸과 버튼에 이름이 있다
    for (const e of page.document.querySelectorAll('input, select, textarea')) {
      const named = e.getAttribute('aria-label') || (e.id && page.document.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id)) || e.closest('label');
      assert.ok(named, `이름 없는 입력칸: ${e.outerHTML.slice(0, 80)}`);
    }
    for (const b of page.document.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.getAttribute('aria-label'), '이름 없는 버튼');
  });
}
