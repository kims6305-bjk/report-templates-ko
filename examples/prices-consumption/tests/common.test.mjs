// 모든 화면에 공통인 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated, longNowrap } from './dom.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => !f.startsWith('.')).sort();
const slugs = files.map((f) => f.replace(/\.html$/, ''));
const TOPICS = '결산·회계|세무·신고|급여·인사|자금·채권|공시·내부통제|경제·산업 통계|개발·AI 도구|업무 도구'.split('|');
const SHAPES = 'trend|compare|cashflow|plan-actual|checklist|calculator|other'.split('|');

test('manifest와 curated가 1:1이고 항목이 채워져 있다', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug + '.html').sort(), files);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.title && m.description && m.fixed.length > 0 && Array.isArray(m.law_constants), m.slug);
  }
});

const lum = (h) => { const c = h.length === 4 ? [...h.slice(1)].map((x) => x + x) : h.slice(1).match(/../g); const [r, g, b] = c.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const slug of slugs) {
  const html = readFileSync(curated(slug), 'utf8');
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1].replace(/\/\*[\s\S]*?\*\//g, '');
  const js = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');

  test(slug + ': 외부 요청이 없다', () => {
    assert.doesNotMatch(html.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\/|\bsrc=["']|@import|url\(|<link|fetch\(|XMLHttpRequest|sendBeacon/);
  });
  test(slug + ': DATA가 스크립트 맨 위에 있고 바로 위 주석에 모양을 적었다', () => {
    assert.match(js, /^\s*(\/\/[^\n]*\n)+const DATA = \{\n[\s\S]*?\n\};\n\/\/ DATA 끝/);
    assert.equal(js.split('const DATA =').length, 2);
  });
  test(slug + ': 가상 데이터 표시가 맨 위에 있고, virtual을 false로 하면 사라진다', () => {
    const p = open(curated(slug));
    const bar = p.document.querySelector('.vbar');
    assert.match(bar.textContent, /가상 데이터.*지어낸 값/);
    assert.equal(bar.hidden, false);
    assert.equal(bar.parentNode.children[0].tagName === 'svg' || bar.parentNode.children.indexOf(bar) <= 1, true);
    const d = JSON.parse(JSON.stringify(p.get('DATA')));
    const q = open(curated(slug), { data: { ...d, virtual: false } });
    assert.ok(q.document.querySelectorAll('.virtual').every((e) => e.hidden));
  });
  test(slug + ': DATA의 글자에 태그가 있어도 요소로 만들지 않는다', () => {
    const d = JSON.parse(JSON.stringify(open(curated(slug)).get('DATA')), (k, v) => (typeof v === 'string' && /[가-힣]/.test(v) ? v + '<img src=x onerror=1>' : v));
    const p = open(curated(slug), { data: d });
    assert.equal(p.$('dataErr').hidden, true, p.text('dataErr'));
    assert.equal(p.document.querySelectorAll('img').length, 0);
  });
  test(slug + ': NaN·undefined가 화면에 없다', () => {
    const b = open(curated(slug)).document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '');
    assert.doesNotMatch(b, /NaN|undefined|Infinity/);
  });
  test(slug + ': 줄바꿈이 막힌 긴 글이 390px을 넘지 않는다', () => {
    const { checked, out } = longNowrap(open(curated(slug)));
    assert.ok(checked > 0);
    assert.deepEqual(out, []);
  });
  test(slug + ': 글자 12px 이상', () => {
    const sizes = [...html.matchAll(/font-size["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)(px)?/g), ...css.matchAll(/font:[^;}]*?(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]);
    assert.ok(sizes.length > 0);
    assert.deepEqual(sizes.filter((v) => v < 12), []);
  });
  test(slug + ': 글자색 명암비 4.5 이상', () => {
    const vars = Object.fromEntries([...css.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1], m[2]]));
    const col = (v) => { const m = /var\((--[\w-]+)\)|(#[0-9a-fA-F]{3,6})\b/.exec(v || ''); return m && (m[2] || vars[m[1]]); };
    // 영수증 화면은 글자가 모두 흰 종이(--paper) 위에 있다
    const page = /\.receipt\{[^}]*background:var\(--paper\)/.test(css) ? vars['--paper'] : col(/(?:^|\n)(?:html|body)\{[^}]*background:([^;}]+)/.exec(css)[1]);
    const paper = [page, ...['--paper', '--tint', '--paper-2', '--tag', '--faint'].map((k) => vars[k])].filter((c) => c && lum(c) > 0.5);
    const low = []; let n = 0;
    for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const c = col(/(?:^|;)\s*color:([^;]+)/.exec(body)?.[1]) || (/text|tick|lab|\.al|t-hi|t-mute|end|\.pr/.test(sel) && col(/(?:^|;)\s*fill:([^;]+)/.exec(body)?.[1]));
      if (!c) continue;
      const own = col(/background(?:-color)?:([^;]+)/.exec(body)?.[1]);
      if (/edge/.test(sel)) continue;                       // 영수증 톱니 장식. 글자가 아니다
      for (const b of own ? [own] : paper) { n++; if (ratio(c, b) < 4.5) low.push(`${sel.trim()} ${c}/${b} ${ratio(c, b).toFixed(2)}`); }
    }
    // 스크립트가 직접 그리는 SVG 글자색
    for (const m of js.matchAll(/fill:\s*['"]?(#[0-9a-f]{3,6})|fill="\$\{T\('(--[\w-]+)'\)|fill:\s*C\.(muted|ink2?)\b/g)) {
      const c = m[1] || vars[m[2]] || vars['--' + m[3]];
      if (c !== '#a9a9a9') { n++; if (ratio(c, page) < 4.5) low.push(m[0] + ' ' + ratio(c, page).toFixed(2)); } // #a9a9a9는 막대 색
    }
    assert.ok(n > 0);
    assert.deepEqual(low, []);
  });
  test(slug + ': 입력칸·선택칸·버튼에 이름이 있다', () => {
    const { document } = open(curated(slug));
    const els = document.querySelectorAll('input,select,button,summary');
    assert.ok(els.length > 0);
    for (const e of els) {
      const label = e.getAttribute('aria-label') || document.querySelectorAll('label').find((l) => l.getAttribute('for') === e.id && e.id)?.textContent || e.closest('label')?.textContent || (['BUTTON', 'SUMMARY'].includes(e.tagName) && e.textContent);
      assert.ok(label && label.trim(), e.outerHTML.slice(0, 120));
    }
  });
  test(slug + ': 넓은 표는 스크롤 상자 안에 있고 grid에 맨 1fr이 없다', () => {
    const boxes = [...css.matchAll(/\.([\w-]+)\{([^}]*)\}/g)].filter((m) => /position:relative/.test(m[2]) && /overflow-x:auto/.test(m[2])).map((m) => m[1]);
    const { document } = open(curated(slug));
    for (const t of document.querySelectorAll('table')) {
      if (t.matches('.board') || t.matches('.ft')) continue; // 좁은 화면에서 카드로 바뀌는 표, 세 칸짜리 좁은 표
      assert.ok(boxes.some((b) => t.closest('.' + b)), t.outerHTML.slice(0, 80));
    }
    const bare = [...css.matchAll(/grid-template-columns:([^;}]+)/g)].map((m) => m[1]).filter((v) => /(^|[\s(])[\d.]+fr/.test(v.replace(/minmax\([^)]*\)/g, '')));
    assert.deepEqual(bare, []);
  });
}
