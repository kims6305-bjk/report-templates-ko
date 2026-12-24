// 모든 화면에 똑같이 적용하는 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

// 글자색/바탕색 짝. 이름은 각 화면 :root의 변수
const PAIRS = {
  'elderly-pension-recipients': ['ink/bg', 'ink-2/bg', 'ink-3/bg', 'accent/bg', 'accent/accent-wash', 'paper/ink'],
  'rd-patent-trend': ['ink/paper', 'ink-2/paper', 'ink-3/paper', 'accent/paper', 'good/paper', 'bad/paper', 'ink-3/accent-soft', 'good/accent-soft', 'bad/accent-soft', 'accent/accent-soft'],
  'local-finance-self-reliance': ['text/bg', 'muted/bg', 'faint/bg', 'gold/bg', 'good/bg', 'bad/bg', 'text/surface'],
  'insurance-loss-ratio': ['ink/bg', 'ink2/bg', 'ink3/bg', 'accent-ink/bg', 'good/good-soft', 'bad/bad-soft', 'ink2/line', 'ink/panel'],
  'self-employed-industry-age': ['ink/paper', 'ink2/paper', 'acc/paper', 'acc/wash', 'bad/paper', 'ink/s1', 'ink/s2', 'ink/s3', 'onacc/s4', 'onacc/s5'],
  'insurer-solvency-asset-mix': ['ink/paper', 'ink2/paper', 'accent/paper', 'bad/paper', 'bad/tint', 'field/accent', 'ink/field'],
  'labor-union-density': ['ink/paper', 'sub/paper', 'accent/paper', 'bad/paper'],
  'child-allowance-parent-benefit': ['ink/ground', 'muted/ground', 'accent/ground', 'on-accent/ink', 'on-accent/accent', 'ink/step', 'muted/faint', 'ink/faint'],
};
function lum(hex) {
  const h = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c) : hex.slice(1).match(/../g);
  const [r, g, b] = h.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('manifest와 curated가 1:1이고 칸이 채워져 있다', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), files);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape) && m.title && m.description, m.slug);
    assert.ok(m.fixed.length > 0);
    for (const c of m.law_constants) {
      assert.ok(c.name && c.value && c.basis, m.slug + ' ' + c.name);
      assert.ok(['맞음', '미확인', '수정함', '가정'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    }
  }
});

for (const slug of files) {
  const html = readFileSync(curated(slug), 'utf8');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  test(slug + ': 외부 주소와 링크가 없다', () => {
    const rest = html.replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(rest, /https?:\/\/|\/\/[a-z]+\.[a-z]|<link|@import|<a\s|fetch\(|XMLHttpRequest/);
  });
  test(slug + ': 가상 데이터 표시와 DATA 위치', () => {
    const p = open(curated(slug));
    assert.match(p.document.querySelector('.fake').textContent, /^가상 데이터/);
    assert.equal(p.$('dataErr').hidden, true);
    assert.match(html, /<script>\n\/\*\n DATA만 바꾸면[\s\S]*?\*\/\nconst DATA = \{/);
    assert.equal(html.split('<script').length, 2);
  });
  test(slug + ': 글자 12px 이상, 좁은 화면에서 줄어드는 칸', () => {
    const sizes = [...html.matchAll(/font(?:-size)?\s*[:=]\s*"?(?:\d{3} )?(\d+(?:\.\d+)?)(?:px|")/g)].map((m) => +m[1]);
    assert.ok(sizes.length > 5);
    assert.ok(Math.min(...sizes) >= 12, String(Math.min(...sizes)));
    for (const m of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\(0,[\d.]+fr\)/g, ''), /\dfr/, m[0]);
    for (const m of css.matchAll(/\n(\.\w+)\{[^}]*overflow-x:auto/g)) assert.match(css, new RegExp('\\' + m[1] + '\\{[^}]*position:relative'), m[1]);
  });
  test(slug + ': 그래프 글자가 그림 밖으로 나가지 않는다', () => {
    // 글자 폭을 어림해(한글 0.92em, 숫자 0.6em, % 0.9em, 기호 0.3em) 양 끝 좌표를 본다. 실제 렌더링은 아니다
    let seen = 0; const out = [];
    for (const width of [326, 520]) for (const svg of open(curated(slug), { width }).document.querySelectorAll('svg')) {
      const W = +(svg.getAttribute('viewBox') || '').split(' ')[2]; if (!W) continue;
      for (const t of svg.querySelectorAll('text')) {
        const size = +(/font-size:(\d+)/.exec(t.getAttribute('style') || '')?.[1] || t.getAttribute('font-size') || 12);
        const w = size * [...t.textContent].reduce((s, c) => s + (/[가-힣]/.test(c) ? 0.92 : c === '%' ? 0.9 : /[ .,·()]/.test(c) ? 0.3 : 0.6), 0);
        const x = +t.getAttribute('x') + +(t.getAttribute('dx') || 0), a = t.getAttribute('text-anchor'), l = x - (a === 'end' ? w : a === 'middle' ? w / 2 : 0);
        seen++; if (l < -0.5 || l + w > W + 0.5) out.push(`${width} ${t.textContent} ${l.toFixed(1)}~${(l + w).toFixed(1)} / ${W}`);
      }
    }
    assert.ok(seen > 0); assert.deepEqual(out, []);
  });
  test(slug + ': 명암비 4.5 이상', () => {
    const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1], m[2]]));
    assert.ok(PAIRS[slug]?.length);
    for (const pair of PAIRS[slug]) { const [a, b] = pair.split('/'); assert.ok(contrast(v[a], v[b]) >= 4.5, `${pair} ${contrast(v[a], v[b]).toFixed(2)}`); }
    const f = css.match(/\.fake\{[^}]*background:(#\w+);color:(#\w+)/);
    assert.ok(contrast(f[1], f[2]) >= 4.5);
  });
  test(slug + ': 버튼과 입력칸에 이름표', () => {
    const { document } = open(curated(slug));
    for (const b of document.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.getAttribute('aria-label'), b.outerHTML);
    for (const e of document.querySelectorAll('input,select')) {
      assert.ok(e.getAttribute('aria-label') || e.closest('label') || document.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id && l.textContent.trim()), e.outerHTML);
    }
  });
  test(slug + ': 법령·기준 값이 있으면 확인 문구가 있다', () => {
    if (manifest.find((m) => m.slug === slug).law_constants.length) assert.match(html, /2026-12-24 기준, 신고 전 원문 확인/);
  });
}
