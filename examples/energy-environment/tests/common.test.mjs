// 모든 화면이 함께 지켜야 하는 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const globals = { __TODAY__: '2026-12-16' };
// 화면에서 글자색으로 쓰는 [글자, 바탕] 색 이름
const PAIRS = {
  'heat-rain-region-compare': [['ink', 'bg'], ['ink2', 'bg'], ['muted', 'bg'], ['ink', 'panel'], ['muted', '#e1e7ec'], ['heat-deep', 'bg']],
  'park-visitors-yoy': [['ink', 'bg'], ['ink-2', 'bg'], ['muted', 'bg'], ['muted', 'paper'], ['muted', 'pine-soft'], ['pine', 'bg'], ['pine', 'paper'], ['paper', 'ink']],
  'air-quality-monthly-trend': [['ink', 'bg'], ['ink2', 'bg'], ['ink3', 'bg'], ['accent', 'bg'], ['warn', 'bg'], ['good', 'bg'], ['paper', 'accent'], ['warn', 'warn-soft'], ['ink3', 'paper']],
  'forest-fire-season-trend': [['ink', 'bg'], ['muted', 'bg'], ['accent', 'bg'], ['accent', 'band'], ['muted', 'band'], ['bg', 'ink']],
  'waste-recycling-rate': [['ink', 'bg'], ['sub', 'bg'], ['moss', 'bg'], ['bad', 'bg'], ['field', 'ink'], ['ink', 'field'], ['ink', 'grid']],
  'water-use-leakage-compare': [['ink', 'water'], ['ink-2', 'water'], ['ink-2', 'slip'], ['acc', 'water'], ['acc', 'band'], ['ink-2', 'band'], ['slip', 'acc'], ['slip', 'ink']],
  'power-reserve-daily-fuel-price': [['text', 'bg'], ['muted', 'bg'], ['muted', 'panel'], ['axis', 'panel'], ['axis', 'bg'], ['accent', 'bg'], ['bad', 'bg'], ['bg', 'text']],
  'river-bod-algae-season': [['ink', 'ground'], ['sub', 'ground'], ['moss', 'ground'], ['bad', 'ground'], ['bad', 'g1'], ['ink', 'g4'], ['on-dark', 'g5'], ['on-dark', 'g6'], ['on-dark', 'ink'], ['sub', 'g1']],
  'city-gas-demand-weather-split': [['ink', 'bg'], ['mid', 'bg'], ['dim', 'bg'], ['dim', 'band'], ['flame', 'bg'], ['flame', 'band'], ['onflame', 'flame'], ['mid', 'band']],
};
const lum = (h) => {
  if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join('');
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test('manifest와 curated가 1:1이고 필수 칸이 있다', () => {
  assert.equal(files.length, 9);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), [...files].sort());
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, 9);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'].includes(m.shape));
    assert.ok(m.title && m.topic && m.description && m.fixed.length && Array.isArray(m.law_constants));
    for (const l of m.law_constants) {
      assert.ok(l.name && l.value && l.basis);
      assert.ok(['맞음', '수정함', '가정', '미확인'].includes(l.verdict), l.name);
      assert.equal(l.checked_at, '2026-12-24');
      assert.match(l.source_url, /^https:\/\//);
    }
  }
});

for (const m of manifest) {
  const html = readFileSync(curated(m.slug), 'utf8');
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1];
  test(`${m.slug}: 가상 표시, DATA 위치, 외부 주소 없음`, () => {
    const p = open(curated(m.slug), { globals });
    const b = p.document.querySelector('.virtual');
    assert.match(b.textContent, /^가상 데이터/);
    const script = /<script>\s*([\s\S]*?)<\/script>/.exec(html)[1];
    assert.match(script, /^\/\*[\s\S]*?\*\/\s*const DATA = /); // 주석 다음 첫 문장이 DATA
    assert.deepEqual([...html.matchAll(/https?:\/\/[^\s'"<]+/g)].map((x) => x[0]).filter((u) => u !== 'http://www.w3.org/2000/svg'), []);
    assert.doesNotMatch(html, /<(link|iframe|img)\b|@import|\burl\(|\ssrc="/i);
    const shown = p.document.body.outerHTML.replace(/<script>[\s\S]*?<\/script>/g, '');
    assert.doesNotMatch(shown, /NaN|undefined|Infinity|\[object/);
    if (m.law_constants.length) assert.match(html, /2026-12-24 기준, 신고 전 원문 확인/);
    if (m.law_constants.some((l) => l.verdict === '미확인')) assert.match(p.document.body.textContent, /확인하지 못한 가정/);
  });
  test(`${m.slug}: 글자 크기·명암비·이름표·줄어드는 grid`, () => {
    for (const x of html.matchAll(/font-size[:=]"?([\d.]+)px/g)) assert.ok(+x[1] >= 12, x[0]);
    for (const x of css.matchAll(/font:[^;}]*?([\d.]+)px/g)) assert.ok(+x[1] >= 12, x[0]);
    const v = Object.fromEntries([.../:root\{([\s\S]*?)\}/.exec(css)[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((x) => [x[1], x[2]]));
    for (const [f, b] of PAIRS[m.slug]) {
      const [a, c] = [f, b].map((n) => lum(n[0] === '#' ? n : v[n])).sort((x, y) => y - x);
      const ratio = (a + 0.05) / (c + 0.05);
      assert.ok(ratio >= 4.5, `${f} on ${b}: ${ratio.toFixed(2)}`);
    }
    for (const x of css.matchAll(/grid-template-columns:([^;}]*)/g)) assert.doesNotMatch(x[1].replace(/minmax\([^)]*\)/g, ''), /fr/);
    const p = open(curated(m.slug), { globals });
    for (const e of p.document.querySelectorAll('input,select')) {
      const named = e.getAttribute('aria-label') || (e.id && p.document.querySelectorAll('label').some((l) => l.attrs.for === e.id && l.textContent.trim())) || e.closest('label')?.textContent.trim();
      assert.ok(named, e.outerHTML.slice(0, 80));
    }
    for (const e of p.document.querySelectorAll('button')) assert.ok(e.getAttribute('aria-label') || e.textContent.trim());
    // 표는 넘칠 때 스스로 밀리는 상자 안에 있다. 발전원 범례(#legend)만 세 칸짜리 짧은 표라 예외
    const box = ['scroll', 'tscroll', 'tbl', 'tbl-wrap', 'log'].filter((c) => new RegExp('\\.' + c + '\\{[^}]*overflow(-x)?:auto').test(css));
    for (const e of p.document.querySelectorAll('table')) assert.ok(e.id === 'legend' || box.some((c) => e.closest('.' + c)), e.outerHTML.slice(0, 80));
    assert.match(css, /\.scroll,\.tscroll,\.tbl,\.tbl-wrap,\.log,\.years\{position:relative\}/);
  });
}
