import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).map((f) => f.replace(/\.html$/, '')).sort();
const TOPIC = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPE = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1이고 항목이 다 있다', () => {
  assert.equal(list.length, 8);
  assert.deepEqual(list.map((x) => x.slug).sort(), files);
  assert.equal(new Set(list.map((x) => x.source_id)).size, 8);
  for (const x of list) {
    assert.match(x.slug, /^[a-z]+(-[a-z]+)*$/); assert.ok(TOPIC.includes(x.topic)); assert.ok(SHAPE.includes(x.shape));
    assert.ok(x.title && x.description && x.fixed.length && x.law_constants.length);
    x.law_constants.forEach((c) => {
      assert.ok(c.name && c.value && c.basis); assert.ok(['맞음', '틀림', '가정', '미확인', '수정함'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24'); assert.match(c.source_url, /^https:\/\//); assert.doesNotMatch(c.basis, /대조 못 함/);
    });
    // 확인하지 못한 값이 있는 화면은 그 사실을 화면에 적는다
    if (x.law_constants.some((c) => c.verdict === '미확인')) assert.match(open(curated(x.slug)).document.querySelector('body').textContent, /확인하지 못한 가정/, x.slug);
  }
});
/* 글자색/바탕색 짝. 이름은 화면 :root 변수, # 은 값 그대로 */
const PAIR = {
  'services-output-index-by-industry': 'ink/bg ink2/bg ink2/panel good/bg bad/bg good/panel bad/panel ink/acc bg/ink cx/bg',
  'policy-rate-cpi-fx-board': 'ink/paper ink-2/paper ink-2/paper-2 accent/paper on-accent/accent warn/paper cx/paper',
  'fx-turnover-swap-rate-board': 'ink/bg ink2/bg ink2/well ink3/bg acc/bg bad/bg #ffffff/acc ink/t1 ink/t2 ink/t4 cx/bg',
  'jobs-prices-household-board': 'ink/paper ink-2/paper muted/paper muted/sheet good/paper good/sheet bad/paper bad/sheet sheet/ink cx/paper',
  'trade-fx-commodity-board': 'ink/panel ink-2/panel ink-3/panel ink-3/bg accent/panel bad/panel good/panel cx/panel #A4A8AF/ink #155C40/#DDEDE5 #8C2B24/#F6E2DF',
  'balance-of-payments-reserves-board': 'ink/paper ink2/paper ink2/field good/paper bad/paper good/sel bad/sel accent/sel cx/paper',
  'industrial-output-shipment-inventory-board': 'ink/sheet ink-2/ground muted/sheet muted/ground accent/sheet accent-ink/accent good/sheet bad/sheet inv/sheet ship/sheet cx/sheet',
  'government-debt-bond-yield-board': 'text/bg sub/bg sub/raise accent/bg bg/accent bad/bg good/bg cx/bg',
};
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

for (const slug of files) test('공통 점검: ' + slug, () => {
  const h = readFileSync(curated(slug), 'utf8'), p = open(curated(slug)), d = p.document;
  assert.doesNotMatch(h.replaceAll('http://www.w3.org/2000/svg', ''), /https?:|<link|@import|url\(|src=/, '외부 요청');
  assert.match(h, /<script>\n\/\*[^]*?\*\/\nconst DATA = \{/, 'DATA가 스크립트 맨 위');
  assert.match(p.text('vd'), /^가상 데이터/); assert.ok(!p.$('vd').hidden);
  assert.ok(h.indexOf('id="vd"') < h.indexOf('<h1'), '제목보다 위');
  assert.match(d.querySelector('body').textContent, /2026-12-24 기준, 신고 전 원문 확인/);
  assert.equal(p.$('bad').hidden, true);
  assert.ok(open(curated(slug), { change: (x) => { x.fictional = false; } }).$('vd').hidden);
  assert.doesNotMatch(d.body.childNodes.filter((n) => n.childNodes).map((n) => (n.tagName === 'SCRIPT' ? '' : n.innerHTML)).join(''), /NaN|undefined|Infinity/);
  // 끝 라벨(13px 글자)은 서로 18px 이상 떨어지고 그래프 안에 있다
  let labels = 0;
  for (const g of d.querySelectorAll('svg.lc')) {
    const H = +g.getAttribute('viewBox').split(' ')[3], ys = g.querySelectorAll('.le').map((t) => +t.getAttribute('y')).sort((a, b) => a - b);
    labels += ys.length;
    ys.forEach((y, i) => { assert.ok(y >= 10 && y <= H - 20, '라벨이 그래프 밖 ' + y); if (i) assert.ok(y - ys[i - 1] >= 18, '라벨 붙음 ' + ys); });
  }
  assert.ok(labels > 0);
  const css = /<style>([^]*?)<\/style>/.exec(h)[1];
  for (const m of h.matchAll(/font(?:-size)?:[^;}"]*?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 12, m[0]);
  for (const m of css.matchAll(/grid-template-columns:([^;}]*)/g)) assert.doesNotMatch(m[1].replace(/minmax\(0,[\d.]+fr\)/g, ''), /\dfr/, m[0]);
  const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
  for (const pr of PAIR[slug].split(' ')) {
    const [a, b] = pr.split('/').map((x) => (x[0] === '#' ? x : v[x])), [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    assert.ok((x + 0.05) / (y + 0.05) >= 4.5, pr + ' 명암비');
  }
  for (const t of d.querySelectorAll('table')) {
    let q = t, ok = false; while ((q = q.parentNode) && q.className !== undefined) if (/\b(tw|tbl|tablewrap|tblwrap|tscroll|scroll)\b/.test(q.className)) ok = true;
    assert.ok(ok || t.id === 'readout' || t.closest('.source'), '옆으로 미는 상자 밖의 표 ' + t.className);
  }
  for (const e of d.querySelectorAll('input,select,button')) {
    const named = e.tagName === 'BUTTON' ? e.textContent.trim() || e.getAttribute('aria-label') : e.getAttribute('aria-label') || e.closest('label') || d.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id);
    assert.ok(named, '이름표 없음 ' + e.outerHTML.slice(0, 80));
  }
});
