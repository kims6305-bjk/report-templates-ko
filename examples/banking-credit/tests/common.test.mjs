// 모든 화면 공통 검사: 가상 표시, 외부 주소, 글자 크기, 명암비, 이름표, manifest 1:1
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { open, curated, textBoxes } from './dom.mjs';
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const man = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
// [바탕 변수, 글자 변수들]
const PAIRS = {
  'bill-default-rate-trend': [['bg', 'panel'], ['ink', 'ink-2', 'ink-3', 'accent', 'bad', 'good']],
  'household-debt-loan-rates': [['paper'], ['ink', 'ink-2', 'ink-3', 'accent']],
  'payment-method-mix': [['paper'], ['ink', 'ink-2', 'ink-3', 'accent', 'up', 'down']],
  'loan-to-deposit-ratio': [['bg', 'paper'], ['ink', 'ink-2', 'ink-3', 'accent', 'good', 'bad']],
  'small-business-outlook': [['bg'], ['ink', 'ink2', 'ink3', 'accent-ink', 'pos', 'neg']],
  'bank-delinquency-npl': [['bg', 's1', 'accDim'], ['ink', 'ink2', 'ink3', 'acc', 'bad', 'good']],
  'corporate-funding-spread': [['paper'], ['ink', 'text', 'muted', 'accent', 'bad', 'good']],
  'fx-deposit-loan-position': [['bg', 'panel', 'sel'], ['ink', 'sub', 'dep', 'loan', 'warn']],
};
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('manifest와 curated가 1:1이고 항목이 채워져 있다', () => {
  assert.equal(slugs.length, 8); assert.deepEqual(man.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(man.map((m) => m.source_id)).size, 8);
  for (const m of man) { assert.ok(m.title && m.description && m.topic && m.shape && m.fixed.length && Array.isArray(m.law_constants)); m.law_constants.forEach((l) => assert.ok(l.name && l.value && l.basis && ['맞음', '틀림', '미확인', '수정함', '가정'].includes(l.verdict) && l.checked_at === '2026-12-24' && /^https:/.test(l.source_url))); }
});
for (const s of slugs) test(s + ': 공통 규칙', () => {
  const h = readFileSync(curated(s), 'utf8'), p = open(curated(s)), css = /<style>([\s\S]*?)<\/style>/.exec(h)[1];
  assert.match(p.document.querySelector('.fake').textContent, /^가상 데이터/);
  assert.ok(h.indexOf('class="fake"') < h.indexOf('<h1'));
  assert.match(h, /<script>\n\/\*[\s\S]*?\*\/\nconst DATA = /); assert.match(h, /실데이터를 넣을 때 참고할 기관/);
  assert.equal(p.$('dataErr').hidden, true);
  assert.deepEqual((h.match(/https?:\/\/[^'"\s)]+/g) || []).filter((u) => u !== 'http://www.w3.org/2000/svg'), []);
  assert.doesNotMatch(h, /<link|@import|url\(|fetch\(|<img|src=/);
  for (const m of h.matchAll(/font-size['"]?\s*:\s*(\d*\.?\d+)(px)?/g)) if (m[2] || !m[0].includes('.')) assert.ok(+m[1] >= 12, m[0]);
  const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
  for (const bg of PAIRS[s][0]) for (const fg of [...PAIRS[s][1], 'fake']) { assert.ok(v[bg] && v[fg], bg + ' ' + fg); assert.ok(ratio(v[fg], v[bg]) >= 4.5, `${fg} on ${bg} ${ratio(v[fg], v[bg]).toFixed(2)}`); }
  for (const b of p.document.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.getAttribute('aria-label'));
  for (const i of p.document.querySelectorAll('input, select')) assert.ok(i.getAttribute('aria-label') || p.document.querySelector(`label[for="${i.id}"]`), i.id);
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*overflow-x:auto[^{}]*)\}/g)) assert.match(m[2], /position:relative/, m[1]);
  for (const m of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\([^()]*(\([^)]*\))?[^()]*\)/g, ''), /\dfr/, m[1]);
  assert.doesNotMatch(p.document.innerHTML.replace(/<script>[\s\S]*?<\/script>/g, ''), /NaN|Infinity|undefined/);
});
test('폭이 고정된 그래프는 viewBox보다 좁아지지 않는다(줄어들면 글자가 12px 밑으로 내려간다)', () => {
  const W = { 'bill-default-rate-trend': [760], 'payment-method-mix': [600, 1000], 'loan-to-deposit-ratio': [620], 'bank-delinquency-npl': [676] };
  for (const [s, ws] of Object.entries(W)) {
    const css = /<style>([\s\S]*?)<\/style>/.exec(readFileSync(curated(s), 'utf8'))[1];
    const seen = open(curated(s)).document.querySelectorAll('svg').map((e) => +e.getAttribute('viewBox').split(' ')[2]);
    assert.deepEqual([...new Set(seen)].sort((a, b) => a - b), ws);
    ws.forEach((w) => assert.ok(css.includes(`min-width:${w}px`), s + ' ' + w));
  }
});
for (const s of slugs) test(s + ': 그래프 글자가 그림 밖으로 나가거나 서로 겹치지 않는다(어림 폭)', () => {
  let n = 0;
  for (const width of [342, 519, 676, 1124]) for (const svg of open(curated(s), undefined, { width }).document.querySelectorAll('svg')) {
    const [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number), b = textBoxes(svg);
    b.forEach((a, i) => {
      n++;
      assert.ok(a.l >= -1 && a.r <= W + 1 && a.top >= -1 && a.bot <= H + 1, `${width}px ${a.t} ${a.l.toFixed(0)}~${a.r.toFixed(0)} / ${W}`);
      b.slice(i + 1).forEach((c) => assert.ok(a.r <= c.l + 1 || c.r <= a.l + 1 || a.bot <= c.top + 1 || c.bot <= a.top + 1, `${width}px 겹침 ${a.t} | ${c.t}`));
    });
  }
  assert.ok(n > 0);
});
test('좌표: 폭이 고정된 두 그래프가 1440px 화면의 칸보다 넓지 않다', () => {
  // 예대율: 본문 1120-48=1072, 1072×1.6/2.6=659.7, 여백 28 → 631. 연체율: 1220-56=1164, 1164×1.4/2.3=708.5, 여백 28 → 680
  for (const [s, room] of [['loan-to-deposit-ratio', 631], ['bank-delinquency-npl', 680]]) {
    const w = open(curated(s)).document.querySelectorAll('svg').map((e) => +e.getAttribute('viewBox').split(' ')[2]);
    assert.ok(w.length > 0 && w.every((x) => x <= room), s + ' ' + w);
  }
});
