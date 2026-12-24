// 모든 화면에 공통인 정적 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();

test('manifest와 curated가 1:1이고 칸이 모두 있다', () => {
  assert.equal(files.length, 10);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), files);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, 10);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'].includes(m.shape));
    assert.ok(m.title && m.topic && m.description && m.fixed.length && Array.isArray(m.law_constants));
  }
});

test('law_constants마다 대조 결과가 있다', () => {
  const all = manifest.flatMap((m) => m.law_constants);
  assert.equal(all.length, 13); // 1 + 1 + 5 + 3 + 3
  for (const c of all) {
    assert.ok(c.name && c.value && c.basis); assert.ok(['맞음', '미확인', '수정함', '가정'].includes(c.verdict), c.name);
    assert.equal(c.checked_at, '2026-12-24'); assert.match(c.source_url, /^https:\/\//); assert.doesNotMatch(c.basis, /웹 대조 전/);
  }
});

// 상대 휘도 명암비(WCAG)
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// 화면별 [글자 색 변수들, 바탕 변수들]
const PAIRS = {
  'agent-run-log-scorecard': ['text muted faint bad good warn accent', 'bg surface'],
  'answer-evidence-overlap': ['ink ink-2 ink-3 accent', 'paper sheet'],
  'json-schema-error-locator': ['ink mute acc bad good', 'bg code'],
  'log-error-spike-finder': ['ink mid dim spike bad', 'bg well raise'],
  'uuid-ulid-decoder': ['ink mute accent bad', 'bg field pick'],
  'llm-token-cost-statement': ['text mute amber bad', 'bg raise well'],
  'yaml-toml-converter': ['ink mute accent bad', 'bg pane'],
  'subnet-port-calculator': ['ink muted accent error', 'concrete plate'],
  'prompt-template-filler': ['ink muted var', 'bg paper var-tint'],
  'log-timestamp-normalizer': ['ink mute acc bad', 'bg paper'],
};

for (const slug of files) {
  const html = readFileSync(curated(slug), 'utf8');
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  test(`${slug}: 외부 요청 없음, 가상 데이터 표시`, () => {
    assert.doesNotMatch(html, /<link|@import|<script[^>]+src|<iframe|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i);
    assert.doesNotMatch(css, /url\((?!["']?data:)/);
    const p = open(curated(slug)); // fetch 등은 dom.mjs에서 부르면 실패한다
    assert.match(p.text('srcTag'), /^가상 데이터/);
    assert.match(p.document.querySelector('h1').textContent + (p.document.querySelector('header')?.textContent ?? ''), /가상 데이터/);
  });
  test(`${slug}: 글자 12px 이상, 명암비 4.5 이상`, () => {
    const sizes = [...html.matchAll(/font(?:-size)?:[^;}"]*?(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]);
    assert.ok(sizes.length > 5); assert.ok(Math.min(...sizes) >= 12, String(Math.min(...sizes)));
    const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
    const [fg, bg] = PAIRS[slug].map((s) => s.split(' '));
    for (const f of fg) for (const b of bg) { assert.ok(vars[f] && vars[b], f + b); assert.ok(ratio(vars[f], vars[b]) >= 4.5, `${f}/${b} ${ratio(vars[f], vars[b]).toFixed(2)}`); }
  });
  test(`${slug}: 좁은 화면 규칙과 이름표`, () => {
    assert.match(html, /name="viewport"/);
    const naked = [...css.matchAll(/grid-template-columns:([^;}]*)/g)].map((m) => m[1].replace(/minmax\([^)]*\)/g, '')).filter((v) => /\dfr/.test(v));
    assert.deepEqual(naked, [], 'minmax(0,…)로 감싸지 않은 fr');
    const d = open(curated(slug)).document;
    if (d.querySelector('table') || /<table/.test(html)) assert.match(css, /position:relative;[^}]*overflow(-x)?:auto/);
    let n = 0;
    for (const e of d.querySelectorAll('button,input,select,textarea')) {
      n++;
      let inLabel = false; for (let q = e.parentNode; q; q = q.parentNode) if (q.tagName === 'LABEL' && q.textContent.trim()) inLabel = true;
      const by = e.attrs['aria-labelledby'], ok = e.attrs['aria-label'] || inLabel || (by && d.getElementById(by).textContent.trim())
        || (e.tagName === 'BUTTON' && e.textContent.trim()) || (e.id && d.querySelectorAll('label').some((l) => l.attrs.for === e.id && l.textContent.trim()));
      assert.ok(ok, e.outerHTML.slice(0, 120));
    }
    assert.ok(n > 2);
  });
}
