// 모든 화면에 공통인 규칙. curated/와 manifest.json만 읽는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const USED = 'ai-token-budget-calculator annual-leave-balance automation-roi-calculator bad-debt-vat-credit bond-effective-interest carbon-cost-calculator cash-forecast-13-week cashflow checklist compare corporate-tax-interim cost-allocation-breakeven debt-covenant-headroom defined-benefit-sensitivity depreciation-method-comparison fx-forward-hedge-simulator fx-year-end-translation health-insurance-reserve-forecast inventory-count-variance inventory-nrv journal-entry-anomaly-check lease-amortization-schedule local-tax-schedule month-end-close-checklist national-tax-budget-progress night-holiday-premium parental-leave-benefit plan-actual power-mix-reserve-margin quarterly-earnings-compare regional-population-jobs-compare revenue-percentage-of-completion segregation-of-duties-check semiconductor-export-trend tourism-receipts-breakdown trend withholding-tax-deadline'.split(' ');
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1이고 칸이 채워져 있다', () => {
  assert.equal(files.length, 8);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), files);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z]+(-[a-z0-9]+)+$/);
    assert.ok(!USED.includes(m.slug), m.slug);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.title && m.description && m.fixed.length > 0 && Array.isArray(m.law_constants), m.slug);
    const html = readFileSync(curated(m.slug), 'utf8');
    assert.ok(html.includes(`<title>${m.title}</title>`), m.slug + ' 제목');
    for (const c of m.law_constants) {
      assert.ok(c.name && c.value && c.basis, m.slug);
      assert.ok(['맞음', '틀림', '미확인', '수정함'].includes(c.verdict), m.slug + ' ' + c.name);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\/(www\.)?law\.go\.kr\//);
    }
    if (m.law_constants.length) assert.match(html, /2026-12-24 기준, 신고 전 원문 확인/);
  }
});

const lum = (h) => {
  if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join('');
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// 화면마다 실제로 겹치는 [글자색, 바탕색]. 색은 화면의 :root에서 읽는다.
const PAIRS = {
  'wage-hours-by-industry': 'ink/bg ink-2/bg muted/bg muted/paper accent/bg accent/paper paper/ink ink/track',
  'job-vacancy-ratio-trend': 'ink/bg ink2/bg ink3/bg accent/bg accent/accent-soft ink2/#fafafa',
  'labor-participation-by-age': 'ink/bg ink-2/bg muted/bg muted/paper rust/bg rust/paper bad/bg bad/paper good/bg good/paper #ffffff/rust ink-2/rust-soft',
  'foreign-workers-by-visa': 'ink/bg ink2/bg ink3/bg accent/bg up/bg down/bg on-accent/t1 on-accent/t2 ink/t3 ink/t4 ink/t5',
  'nonregular-employment-mix': 'ink/bg ink-2/bg ink-3/bg accent/bg accent/panel #a02e1e/bg ink/panel',
  'womens-career-break-trend': 'ink/bg ink2/bg ink3/bg acc/bg acc/accSoft good/bg bad/bg',
  'adult-learning-participation': 'ink/bg muted/bg accent/bg bad/bg ink/cell ink/cell2 on/accent',
  'youth-employment-trend': 'ink/paper muted/paper accent/paper ink/field',
};

// 그래프 글자끼리 겹치는지 어림한다. 한글 1em, 그 밖 0.6em(실제보다 넉넉하다). 크기를 CSS로 정한 글자는 12px로 본다.
const boxes = (svg) => svg.querySelectorAll('text').filter((t) => t.textContent.trim() && !t.getAttribute('transform')).map((t) => {
  const s = Number(t.getAttribute('font-size')) || 12, txt = t.textContent, a = t.getAttribute('text-anchor');
  const w = [...txt].reduce((n, c) => n + (/[가-힣]/.test(c) ? 1 : 0.6), 0) * s;
  const x = Number(t.getAttribute('x')) - (a === 'end' ? w : a === 'middle' ? w / 2 : 0), y = Number(t.getAttribute('y'));
  return { txt, x0: x, x1: x + w, y0: y - s * 0.85, y1: y + s * 0.2 };
});

for (const slug of files) {
  test(`${slug}: 그래프 글자가 서로 겹치지 않음(넓은 폭·좁은 폭)`, () => {
    let seen = 0;
    for (const width of [640, 342]) {
      for (const svg of open(curated(slug), { width }).document.querySelectorAll('svg')) {
        const b = boxes(svg);
        seen += b.length;
        b.forEach((p, i) => b.slice(i + 1).forEach((q) => assert.ok(p.x1 <= q.x0 || q.x1 <= p.x0 || p.y1 <= q.y0 || q.y1 <= p.y0, `${width}px: ${p.txt} / ${q.txt}`)));
      }
    }
    assert.ok(seen > 0);
  });
  const html = readFileSync(curated(slug), 'utf8');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  test(`${slug}: 외부 요청 없음, DATA가 맨 위, 가상 데이터 표시`, () => {
    assert.doesNotMatch(html.replaceAll('http://www.w3.org/2000/svg', ''), /https?:|\/\/[a-z]+\.[a-z]|@import|\ssrc=|<link|<iframe|fetch\(|XMLHttp|sendBeacon/i);
    const script = html.slice(html.indexOf('<script>') + 8).replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '');
    assert.ok(script.startsWith('const DATA = '), 'DATA보다 앞선 코드');
    const body = html.slice(html.indexOf('<body>'));
    assert.ok(body.indexOf('<b>가상 데이터</b>') > 0 && body.indexOf('<b>가상 데이터</b>') < body.indexOf('<h1'));
    assert.match(html, /실데이터를 넣을 때 참고할 기관/);
  });
  test(`${slug}: 글자 12px 이상, 명암비 4.5 이상, 격자 칸이 넘치지 않음`, () => {
    const sizes = [...html.matchAll(/font-size(?::|["']?\s*[:=]\s*["']?)\s*([\d.]+)(px|rem)?/g)].map((m) => [m[0], Number(m[1]) * (m[2] === 'rem' ? 16 : 1)]);
    assert.ok(sizes.length > 10);
    for (const [t, v] of sizes) if (!/em/.test(t) || /rem/.test(t)) assert.ok(v >= 12 || v < 1, t); // .42em 같은 상대값은 큰 숫자 안에만 있다
    const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]));
    const col = (n) => { const c = n[0] === '#' ? n : vars[n]; assert.ok(c, '색 없음 ' + n); return c; };
    for (const p of PAIRS[slug].split(' ')) { const [f, b] = p.split('/'); const r = ratio(col(f), col(b)); assert.ok(r >= 4.5, `${p} ${r.toFixed(2)}`); }
    for (const m of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\([^)]*\)/g, ''), /\dfr/, m[0]);
    for (const m of css.matchAll(/\{([^}]*overflow-x:auto[^}]*)\}/g)) assert.match(m[1], /position:relative/);
  });
  test(`${slug}: 버튼과 입력칸에 이름표, id 중복 없음`, () => {
    const p = open(curated(slug));
    const ctl = p.document.querySelectorAll('input,select,textarea,button');
    assert.ok(ctl.length > 0);
    for (const e of ctl) {
      const named = e.getAttribute('aria-label') || (e.tagName === 'BUTTON' && e.textContent.trim()) || e.closest('label') || (e.id && p.document.querySelector(`label[for="${e.id}"]`));
      assert.ok(named, e.outerHTML.slice(0, 120));
    }
    const ids = [...p.document.walk()].map((e) => e.id).filter(Boolean);
    assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
    assert.equal(p.$('dataErr').hidden, true);
    assert.doesNotMatch(p.document.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, ''), /NaN|undefined|Infinity/);
  });
}
