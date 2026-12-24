import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).sort();
const TOPIC = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPE = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(list.map((m) => m.slug + '.html').sort(), files);
  assert.equal(new Set(list.map((m) => m.source_id)).size, list.length);
  for (const m of list) {
    assert.deepEqual(Object.keys(m), ['slug', 'title', 'source_id', 'topic', 'shape', 'description', 'fixed', 'law_constants']);
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)+$/);
    assert.ok(TOPIC.includes(m.topic) && SHAPE.includes(m.shape), m.slug);
    assert.ok(m.description && m.fixed.length > 0);
    m.law_constants.forEach((c) => {
      assert.ok(c.name && c.value && c.basis);
      assert.ok(['맞음', '수정함', '미확인', '가정'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    });
  }
});

const lum = (h) => { const n = h.length === 4 ? [...h.slice(1)].map((c) => c + c) : h.slice(1).match(/../g); const [r, g, b] = n.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// 화면별 [글자색 변수들, 바탕색 변수들]
const COLORS = {
  'credit-limit-breach-alert': [['--text', '--muted', '--dim', '--accent', '--bad'], ['--bg', '--panel']],
  'note-discount-proceeds': [['--ink', '--ink2', '--muted', '--accent'], ['--bg', '--tint', '--accent-soft']],
  'npl-recovery-scenarios': [['--ink', '--ink2', '--acc', '--bad'], ['--bg']],
  'receivables-aging-priority': [['--ink', '--ink2', '--muted', '--accent', '--bad'], ['--paper', '--sheet']],
  'factoring-recourse-check': [['--ink', '--sub', '--accent'], ['--paper', '--field']],
  'transfer-fee-split-planner': [['--ink', '--sub', '--bad', '--accent'], ['--bg', '--slip', '--field']],
  'card-sales-settlement-calendar': [['--ink', '--sub', '--sea', '--bad'], ['--bg', '--paper', '--off']],
  'supply-chain-finance-terms': [['--ink', '--sub', '--accent'], ['--bg', '--field']],
};

for (const m of list) {
  const html = readFileSync(curated(m.slug), 'utf8');
  test(`${m.slug}: 가상 데이터 표시, 외부 요청 없음, 글자 크기, 명암비`, () => {
    const p = open(curated(m.slug));
    assert.match(p.document.querySelector('.vd').textContent, /가상 데이터/);
    assert.equal(p.document.body.children[0].className, 'vd');
    assert.equal(p.document.querySelector('title').textContent, m.title);
    assert.doesNotMatch(html, /https?:\/\/|\bfetch\(|XMLHttpRequest|@import|<link|\ssrc=/);
    for (const [, n] of html.matchAll(/font-size[:=]"?\s*([\d.]+)(?:px)?/g)) assert.ok(+n >= 12, 'font-size ' + n);
    for (const [, n] of html.matchAll(/font:[^;}]*?([\d.]+)px/g)) assert.ok(+n >= 12, 'font ' + n);
    const v = Object.fromEntries([...html.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((x) => [x[1], x[2]]));
    for (const f of COLORS[m.slug][0]) for (const b of COLORS[m.slug][1]) assert.ok(ratio(v[f], v[b]) >= 4.5, `${f} on ${b} ${ratio(v[f], v[b]).toFixed(2)}`);
  });
  test(`${m.slug}: 넓은 표 상자, 이름표`, () => {
    const p = open(curated(m.slug));
    assert.doesNotMatch(html, /grid-template-columns:[^;}]*(?<![(,\d.])1fr/, '맨 1fr은 minmax(0,1fr)로');
    for (const [, body] of html.matchAll(/\{([^{}]*overflow-x:auto[^{}]*)\}/g)) assert.match(body, /position:relative/);
    for (const e of p.document.querySelectorAll('input,select')) {
      const named = e.getAttribute('aria-label') || e.closest('label') || p.document.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id && e.id);
      assert.ok(named, '이름표 없음: ' + e.outerHTML);
    }
    for (const b of p.document.querySelectorAll('button')) if (!b.hidden) assert.ok((b.getAttribute('aria-label') || b.textContent).trim(), b.outerHTML);
  });
}
test('기준서·법령 값이 있는 화면은 확인일을, 미확인 값은 가정임을 적는다', () => {
  const law = list.filter((m) => m.law_constants.some((c) => !c.name.includes('공휴일')));
  assert.equal(law.length, 2);
  for (const m of law) assert.match(readFileSync(curated(m.slug), 'utf8'), /2026-12-24 기준, 신고 전 원문 확인/);
  // 미확인 항목이 있는 화면에는 표시가 있고, 없는 화면에는 표시가 남아 있지 않다
  for (const m of list) {
    const un = m.law_constants.some((c) => c.verdict === '미확인');
    assert.equal(/확인하지 못한 가정/.test(readFileSync(curated(m.slug), 'utf8')), un, m.slug);
  }
});

test('폭을 style로 주는 인라인 요소는 모두 블록으로 그려진다', () => {
  let n = 0;
  for (const m of list) {
    const p = open(curated(m.slug));
    const rules = [...p.document.querySelector('style').textContent.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    for (const e of p.document.querySelectorAll('span,i,b')) {
      if (!/(^|;)\s*width:/.test(e.getAttribute('style') || '') && !e.style.width) continue;
      n++;
      const ok = rules.some(([, sel, body]) => /display:(inline-)?block|position:absolute/.test(body) && sel.split(',').some((s) => { try { return e.matches(s.trim()); } catch { return false; } }));
      assert.ok(ok, m.slug + ' ' + e.outerHTML.slice(0, 120));
    }
  }
  assert.ok(n > 0);
});
