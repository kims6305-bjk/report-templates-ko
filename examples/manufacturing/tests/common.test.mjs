// 모든 화면에 같은 기준으로 거는 검사. curated/, manifest.json만 읽는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated, readData } from './dom.mjs';

const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

const lum = (h) => {
  const x = h.length === 4 ? [...h.slice(1)].map((c) => c + c).join('') : h.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// 글자색 변수 / 그 글자가 놓이는 바탕 변수. 뒤의 짝은 반전된 버튼 등 개별 조합
const COLORS = {
  'content-game-exports': [['tx', 'tx2', 'tx3', 'acc', 'good', 'bad'], ['bg', 'bg2'], [['acc-ink', 'acc']]],
  'shipbuilding-orders-backlog': [['ink', 'ink-2', 'ink-3', 'accent-ink', 'up', 'down'], ['bg'], [['ink', 'plate'], ['plate', 'ink']]],
  'auto-parts-output-exports': [['ink', 'ink2', 'ink3', 'acc', 'bad', 'good'], ['bg'], [['bg', 'ink']]],
  'machinery-orders-lead-lag': [['ink', 'ink2', 'ink3', 'acc', 'bad', 'good'], ['bg'], [['bg', 'ink']]],
  'ict-exports-by-item': [['ink', 'mute', 'acc', 'down'], ['bg', 'field'], [['field', 'ink']]],
  'cement-output-stock-ratio': [['ink', 'ink2', 'bad', 'good'], ['bg', 'pale'], [['on', 'ink'], ['on', 'hot']]],
  'textile-apparel-exports': [['ink', 'muted', 'acc'], ['paper', 'field'], [['field', 'ink']]],
  'refinery-petrochemical-utilization': [['ink', 'ink2', 'accent', 'bad'], ['page', 'paper'], []],
  'home-appliance-shipments': [['ink', 'sub', 'dom', 'exp'], ['ground'], [['ground', 'ink'], ['ink', 'season']]],
};

test('manifest와 curated가 1:1이고 칸이 다 차 있다', () => {
  assert.equal(slugs.length, 9);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, 9);
  for (const m of manifest) {
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.description && m.fixed.length && Array.isArray(m.law_constants), m.slug);
    assert.equal(open(curated(m.slug)).document.querySelector('title').textContent, m.title);
  }
});

for (const slug of slugs) {
  const html = readFileSync(curated(slug), 'utf8');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

  test(`${slug}: 가상 데이터 띠가 맨 위에 있고 오류 없이 열린다`, () => {
    const s = open(curated(slug));
    const first = s.document.body.querySelector('.vdata');
    assert.match(first.textContent, /가상 데이터.*지어낸 값/);
    assert.ok(html.indexOf('class="vdata"') < html.indexOf('<h1>'));
    assert.equal(s.$('dataErr').hidden, true);
    assert.doesNotMatch(s.$('app').textContent, /NaN|undefined|Infinity|null/);
    assert.doesNotMatch(s.$('app').innerHTML, /="[^"]*(NaN|undefined|Infinity)/);
  });

  test(`${slug}: 모든 선택지와 버튼을 눌러도 NaN·undefined가 나오지 않는다`, () => {
    const s = open(curated(slug));
    let n = 0;
    const ok = (what) => { n++; assert.doesNotMatch(s.$('app').innerHTML, /NaN|undefined|Infinity/, what); };
    for (const id of s.document.querySelectorAll('select').map((e) => e.id)) {
      for (const v of s.$(id).querySelectorAll('option').map((o) => o.attrs.value ?? o.textContent)) { s.set(id, v); ok(id + '=' + v); }
    }
    for (const e of s.document.querySelectorAll('input')) if (e.type === 'checkbox') { s.check(e.id, !e.checked); ok(e.id); }
    for (let i = 0; i < s.document.querySelectorAll('button').length; i++) { const b = s.document.querySelectorAll('button')[i]; if (!b.disabled) b.click(); ok('button ' + i); }
    assert.ok(n > 5);
  });

  test(`${slug}: const DATA가 스크립트 맨 위 한 곳에 있고 바로 위에 설명이 있다`, () => {
    assert.match(js, /^\s*\/\*[^]*?단위[^]*?\*\/\s*const DATA = \{/);
    assert.equal(js.split('const DATA').length, 2);
    assert.equal((html.match(/<script/g) || []).length, 1);
    assert.ok(Object.keys(readData(curated(slug))).length > 1);
  });

  test(`${slug}: 외부 요청과 링크가 없다`, () => {
    assert.doesNotMatch(html, /https?:|\/\/[a-z]+\.[a-z]|@import|url\(|fetch\(|XMLHttpRequest|sendBeacon|<a\s|<link|<img|<iframe|\ssrc=/i);
  });

  test(`${slug}: 글자 12px 이상, 명암비 4.5 이상`, () => {
    const sizes = [...html.matchAll(/font-size[:=]"?([\d.]+)(?=px|")/g), ...css.matchAll(/font:[^;}]*?([\d.]+)px/g)].map((m) => +m[1]);
    assert.ok(sizes.length > 5);
    assert.ok(Math.min(...sizes) >= 12, 'min ' + Math.min(...sizes));
    const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]));
    const [fg, bg, extra] = COLORS[slug];
    for (const [f, b] of [...fg.flatMap((f) => bg.map((b) => [f, b])), ...extra]) {
      assert.ok(contrast(v[f], v[b]) >= 4.5, `${f} on ${b}: ${contrast(v[f], v[b]).toFixed(2)}`);
    }
  });

  test(`${slug}: grid는 minmax, 표는 스크롤 상자 안에 있다`, () => {
    for (const m of css.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\([^)]*\)/g, ''), /\dfr/, m[1]);
    const s = open(curated(slug));
    const boxes = [...css.matchAll(/^\.([\w-]+)\{([^}]*)\}/gm)].filter((m) => /position:relative/.test(m[2]) && /overflow-x:auto/.test(m[2])).map((m) => m[1]);
    for (const t of s.document.querySelectorAll('table')) assert.ok(boxes.some((b) => t.closest('.' + b)), '표가 상자 밖에 있다');
  });

  test(`${slug}: 버튼과 입력칸에 이름표가 있다`, () => {
    const s = open(curated(slug));
    for (const e of s.document.querySelectorAll('input,select')) {
      const named = e.getAttribute('aria-label') || e.closest('label') || s.document.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id);
      assert.ok(named, e.outerHTML.slice(0, 80));
    }
    for (const b of s.document.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.getAttribute('aria-label'));
  });

  test(`${slug}: DATA가 틀리면 이유를 알리고 결과를 숨긴다`, () => {
    // 첫 달(해)을 망가뜨린다
    const s = open(curated(slug), (d) => { if (d.years) d.years[0] = 1900; else d.start = '2024-13'; });
    assert.equal(s.$('dataErr').hidden, false);
    assert.match(s.text('dataErr'), /DATA를 확인하세요.*(1년씩|YYYY-MM)/);
    assert.equal(s.$('app').hidden, true);
  });

  test(`${slug}: DATA의 이름에 태그를 넣어도 요소로 실행되지 않는다`, () => {
    const bad = '<b id="pwn">&"x';
    const s = open(curated(slug), (d) => {
      const list = d.exports ?? d.types ?? d.industries ?? d.items ?? d.regions ?? d.sectors;
      if (slug === 'cement-output-stock-ratio') d.regions.names[0] = bad;
      else if (Array.isArray(list[0])) list[0][0] = bad;
      else list[0].name = bad;
    });
    assert.equal(s.$('dataErr').hidden, true);
    assert.equal(s.document.getElementById('pwn'), null);
    assert.ok(s.$('app').textContent.includes(bad));
  });
}
