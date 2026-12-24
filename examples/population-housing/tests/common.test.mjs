// 모든 화면에 공통인 약속: 외부 요청 없음, 글자 크기, 명암비, 이름표, 가상 표시, manifest 1:1
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { open, curated, svgTexts, hit } from './dom.mjs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const slugs = readdirSync(new URL('curated/', root)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

const lum = (h) => {
  if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join('');
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// 화면별 [글자색, 바탕색]. 이름은 :root 변수, #은 직접 쓴 색
const PAIRS = {
  'school-age-population-pyramid': 'ink/paper ink-2/paper ink-3/paper accent/paper',
  'home-price-jeonse-ratio': 'text/bg text-2/bg text-3/bg accent/bg s1/bg s2/bg s3/bg s4/bg text/bg-2 text-2/bg-2',
  'birth-marriage-household-trend': 'ink/bg ink-2/bg ink-3/bg ink-2/paper #a04526/bg paper/ink series2/bg',
  'construction-progress-employment': 'ink/bg ink-2/bg ink-3/bg accent/bg ink-2/slab ink-3/slab accent/slab',
  'housing-orders-unsold-trend': 'ink/bg muted/bg accent/bg good/bg bad/bg s2lb/bg ink/panel',
  'population-projection-dependency': 'ink/panel ink2/panel ink3/panel ink2/bg ink3/bg acc/panel ink/accSoft acc/bg #ffffff/ink',
  'multicultural-birth-marriage': 'ink/bg ink2/bg ink2/surface bad/surface accent/bg ink/t1 ink/t2 ink/t3 on/t4 on/t5 on/ink',
  'local-extinction-risk-index': 'ink/bg mute/bg mute/paper ink/paper accent/bg err/bg on/s0 on/s1 ink/s2 ink/s3 ink/s4',
  'newlywed-youth-housing-support': 'ink/bg sub/bg ink/tile sub/tile accent/bg accent/tile on/ink',
  'small-home-rent-burden': 'ink/sheet sub/sheet plum/sheet on/plum ink/paper',
};

test('화면이 하나 이상 있고 manifest와 1:1이다', () => {
  assert.equal(slugs.length, 10);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  assert.deepEqual(Object.keys(PAIRS).sort(), slugs);
});

for (const m of manifest) {
  test(`${m.slug}: manifest 항목`, () => {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape));
    assert.ok(m.title && m.description && m.fixed.length > 0);
    for (const c of m.law_constants) {
      assert.ok(c.name && c.value && c.basis);
      assert.ok(['맞음', '수정함', '미확인', '가정'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    }
    assert.ok(existsSync(new URL(`tests/${m.slug}.test.mjs`, root)));
  });
}

for (const slug of slugs) {
  const html = readFileSync(curated(slug), 'utf8');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  test(`${slug}: 외부 요청이 없다`, () => {
    assert.doesNotMatch(html, /https?:\/\/|<link|<iframe|<img|@import|\bsrc=|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
  });
  test(`${slug}: 글자가 12px 이상이다`, () => {
    const sizes = [...html.matchAll(/font-size['"]?\s*[:=]\s*["']?(\d+(?:\.\d+)?)(?:px)?/g)].map((x) => +x[1]);
    assert.ok(sizes.length > 0);
    assert.ok(Math.min(...sizes) >= 12, '가장 작은 글자 ' + Math.min(...sizes));
  });
  test(`${slug}: 글자 명암비가 4.5 이상이다`, () => {
    const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((x) => [x[1], x[2]]));
    for (const p of PAIRS[slug].split(' ')) {
      const [a, b] = p.split('/').map((k) => (k[0] === '#' ? k : vars[k]));
      assert.ok(a && b, p);
      assert.ok(contrast(a, b) >= 4.5, `${p} ${contrast(a, b).toFixed(2)}`);
    }
  });
  test(`${slug}: 가상 표시가 맨 위에 있고 DATA가 스크립트 맨 앞에 있다`, () => {
    const p = open(curated(slug));
    const first = p.document.querySelector('.virtual');
    assert.match(first.textContent, /^가상 데이터/);
    assert.ok(html.indexOf('class="virtual"') < html.indexOf('<h1'));
    assert.match(html.slice(html.indexOf('<script>') + 8), /^\s*\/\*[\s\S]*?\*\/\s*const DATA ?=/);
  });
  // 최소 DOM은 못 잡는다: 브라우저의 window.top 등은 전역에서 다시 선언하면 스크립트 전체가 멈춘다
  test(`${slug}: DATA 말고는 전역에 선언하지 않는다`, () => {
    // "내 자료 넣기"의 표 정의(PASTE)와 공용 부품은 DATA 바로 뒤에 정해진 꼴로만 온다. 그 뒤는 전처럼 함수 하나여야 한다
    const all = html.slice(html.indexOf('/* DATA 끝 */') + 13, html.lastIndexOf('</script>'));
    const paste = /^const PASTE = \{\n[\s\S]*?\n\};\n\/\* PASTE 끝 \*\/\n(?:\/\*.*\*\/\n)+\(function \(DATA, PASTE, MINE\) \{[\s\S]*?\n\}\)\(DATA, PASTE, null\);\n\/\* 붙여넣기 끝 \*\/\n/.exec(all);
    assert.ok(paste, 'PASTE 정의와 부품이 DATA 바로 뒤에 있어야 한다');
    const js = all.slice(paste[0].length).trim();
    assert.match(js, /^\(function\(\)\{/);
    assert.match(js, /\}\)\(\);$/);
  });
  test(`${slug}: 입력칸과 버튼에 이름표가 있다`, () => {
    const d = open(curated(slug)).document;
    const labels = new Set(d.querySelectorAll('label').map((l) => l.getAttribute('for')));
    const all = d.querySelectorAll('input,select,button');
    assert.ok(all.length > 0);
    for (const e of all) {
      const ok = e.tagName === 'BUTTON' ? e.textContent.trim() || e.getAttribute('aria-label') : labels.has(e.id) || e.closest('label') || e.getAttribute('aria-label');
      assert.ok(ok, e.outerHTML.slice(0, 80));
    }
  });
  test(`${slug}: 넘칠 수 있는 상자가 position:relative이고 고정 1fr이 없다`, () => {
    for (const r of css.matchAll(/\{([^}]*overflow-x:auto[^}]*)\}/g)) assert.match(r[1], /position:relative/);
    for (const g of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(g[1].replace(/minmax\([^)]*\)/g, ''), /\d*\.?\d+fr/, g[0]);
  });
  test(`${slug}: 그래프 글자가 잘리거나 서로 겹치지 않는다`, () => {
    for (const w of [354, 740]) for (const s of svgTexts(open(curated(slug), null, w))) {
      for (const b of s.boxes) assert.ok(b.l >= -1 && b.r <= s.W + 1, `${w} ${s.id} 잘림 ${b.s}`);
      s.boxes.forEach((a, i) => s.boxes.slice(i + 1).forEach((b) => assert.ok(!hit(a, b), `${w} ${s.id} 겹침 ${a.s} / ${b.s}`)));
    }
  });
  test(`${slug}: 화면에 NaN·undefined·Infinity가 없다`, () => {
    const d = open(curated(slug)).document;
    d.querySelectorAll('script').forEach((s) => s.remove());
    assert.doesNotMatch(d.body.innerHTML, /NaN|undefined|Infinity|null/);
  });
}
