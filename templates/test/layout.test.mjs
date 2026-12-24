import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as L from '../testlib/layout.mjs';
import { open } from '../testlib/fake-dom.mjs';

const require = createRequire(import.meta.url);
const C = require('../src/core.js');
require('../src/intake.js');
const IDS = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist'];
const T = Object.fromEntries(IDS.map((id) => [id, require(`../src/${id}.js`)]));
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const page = (id) => readFileSync(new URL(`../dist/${id}.html`, import.meta.url), 'utf8');
const draw = (id, over = {}, w = 944) => { const st = { ...C.sampleState(T[id]), ...over }; const r = C.evaluate(T[id], st); assert.equal(r.errors.length, 0); return { r, st, chart: String(T[id].chart(r.model, st, w)), summary: String(T[id].summary(r.model, st)) }; };
const count = (s, re) => [...s.matchAll(re)].length;

test('비교: 이름이 기준선·막대·값과 겹치지 않는다', () => L.compareLayout(C, T.compare));
test('계획 대비 실적: 수익과 비용의 축척이 같다', () => L.sameScale(C, T['plan-actual']));

test('일부러 망가뜨린 배치는 같은 검사에서 실패한다', () => {
  const load = (file, from, to) => {
    const ctx = vm.createContext({});
    for (const f of ['core.js', 'intake.js', 'compare.js', 'plan-actual.js']) {
      let s = src(f);
      if (f === file) { assert.ok(s.includes(from), from); s = s.replace(from, () => to); }
      vm.runInContext(s, ctx);
      ctx[f] = ctx.TplPage;
    }
    return ctx;
  };
  for (const [file, from, to, check] of [
    ['core.js', 'const x0 = nameMax + 12;', 'const x0 = 0;', (x) => L.compareLayout(x.TplCore, x['compare.js'])],
    ['core.js', 'const basis = o.basis || rows;', 'const basis = rows;', (x) => L.sameScale(x.TplCore, x['plan-actual.js'])],
  ]) {
    check(load(file, 'use strict', 'use strict'));
    assert.throws(() => check(load(file, from, to)), { name: 'AssertionError' }, from);
  }
});

test('다섯 템플릿: 샘플과 극단 자료에서 글자가 겹치지 않는다', () => {
  let n = 0;
  const widths = [280, 334, 362, 660, 944];
  for (const id of IDS) for (const w of widths) {
    const views = T[id].viewOptions ? T[id].viewOptions(draw(id).r.model).map((o) => o.value) : [''];
    for (const view of views) n += L.noOverlap(C, draw(id, { view }, w).chart, `${id}/샘플/${view}/${w}`);
  }
  const long = '아주 긴 이름의 사업장 '.repeat(8);
  const sets = { one: [1, () => 5], many: [30, (i) => (i % 3 ? 5 * i : -4 * i)], neg: [4, (i) => -7 * (i + 1)], zero: [4, () => 0], big: [3, (i) => 1e12 * (i + 1)], long: [3, (i) => 9 + i], low: [6, (i) => [9, 2, -30, 4, 5, -60][i]] };
  for (const [k, [len, val]] of Object.entries(sets)) {
    const rows = [...Array(len).keys()];
    const nm = (i) => (k === 'long' ? long + i : `${i + 1}월`);
    const lines = {
      trend: [`항목\t${rows.map(nm).join('\t')}`, `값\t${rows.map(val).join('\t')}`],
      compare: ['대상\t갑\t을(명)', ...rows.map((i) => `${nm(i)}\t${val(i)}\t${val(i)}`)],
      cashflow: ['기간\t수입\t지출', ...rows.map((i) => `${nm(i)}\t${val(i)}\t3`)],
      'plan-actual': ['항목\t구분\t계획\t실적', ...rows.map((i) => `${nm(i)}\t${i % 2 ? '비용' : '수익'}\t${val(i)}\t${val(i)}`)],
      checklist: ['업무\t담당\t기한\t상태', ...rows.map((i) => `${nm(i)}\t${nm(i)}\t2026-01-01\t${['대기', '진행', '완료'][i % 3]}`)],
    };
    for (const id of IDS) for (const w of widths) n += L.noOverlap(C, draw(id, { sample: false, text: lines[id].join('\n'), input: '' }, w).chart, `${id}/${k}/${w}`);
  }
  assert.ok(n > 3000, `확인한 글자 ${n}`);
});

test('추이: 설명·요약·그래프가 같은 항목이고 비교 기간이 적힌다', () => {
  const { r, st, chart, summary } = draw('trend');
  const first = r.model.items[0].name;
  assert.ok(st.meta.desc.startsWith(first) && summary.includes(`<b>${first}</b>`) && chart.includes(`aria-label="${first} `));
  // 12,680/8,420 = +50.6%, 12,680/11,240 = +12.8%
  assert.ok(summary.includes('2022년 대비 +50.6%') && summary.includes('2025년 대비 +12.8%'), summary);
  assert.ok(!/직전 대비/.test(summary));
  assert.ok(draw('trend', { view: '4' }).summary.includes('2022년 대비 +10.8%p'));
  const head = T.trend.table(r.model, st).head.map((h) => h.sub);
  assert.deepEqual(head.slice(-3), ['2025년→2026년', '2025년→2026년', '2022년→2026년']);
});

test('현금흐름: 최저 잔액 값이 그래프에 있고 아래 제목과 떨어져 있다', () => {
  for (const w of [334, 944]) {
    const { chart } = draw('cashflow', {}, w); // 600+820-760+640-890+910-1240+580-930 = -270
    const { texts } = L.shapes(C, L.charts(chart)[0]);
    const low = texts.find((t) => t.t === '최저 -270');
    assert.ok(low, '최저 표시 없음');
    const title = texts.find((t) => t.t.startsWith('수입(위)'));
    const above = texts.filter((t) => t.bottom <= title.top + 1);
    assert.ok(above.includes(low) && title.top - Math.max(...above.map((t) => t.bottom)) >= 10);
    const under = texts.filter((t) => t.cls === 'tick' && t.top > title.top);
    assert.ok(Math.min(...under.map((t) => t.top)) - title.bottom >= 4);
  }
});

test('계획 대비 실적: 비용은 집행률, 계획선은 막대와 떨어져 보인다', () => {
  const { r, st, chart } = draw('plan-actual');
  const [rev, cost] = chart.split('<section').slice(1);
  assert.ok(rev.includes('숫자는 달성률') && cost.includes('숫자는 집행률') && !cost.split('</section>')[0].includes('달성률'));
  assert.ok(cost.includes('108.8% 불리')); // 4460/4100
  assert.equal(T['plan-actual'].table(r.model, st).head[5].sub, '비용은 집행률');
  assert.equal(count(chart, /class="marker"/g), 7);
  assert.equal(count(chart, /class="marker-gap" d="([^"]+)"\/><path class="marker" d="\1"/g), 7);
});

test('체크리스트: 담당자 막대에 지연과 대기가 드러난다', () => {
  const { r, chart } = draw('checklist'); // 지연: 담당 A 1건, 담당 C 1건
  assert.deepEqual(r.model.owners.map((o) => o.late), [1, 0, 1]);
  assert.equal(count(chart, /class="late-bar" x="[\d.]+" y="[\d.]+" width="[\d.]+" height="4"/g), 5); // 전체 2(진행·대기) + A + C + 범례
  assert.equal(count(chart, /지연 1<\/tspan>/g), 2);
  const only = draw('checklist', { sample: false, text: '업무\t담당\t상태\nA\t가\t대기' }).chart;
  assert.ok(only.includes('대기 1</text>'));
  assert.ok(!/\.st2\{fill:var\(--paper\)/.test(src('checklist.css')));
});

test('빗금은 음수에만 쓴다', () => {
  for (const id of IDS) {
    const css = src(`${id}.css`);
    assert.ok(!/hatch|rotate|gradient/.test(css + src(`${id}.js`)), id);
    const negatives = id === 'compare' ? 3 : 0; // △145, △4.0, △96
    assert.equal(count(draw(id).chart, /class="bar-neg"/g), negatives, id);
  }
  assert.equal(count(src('base.css'), /url\(#hatch\)/g), 1);
  assert.ok(draw('plan-actual', { sample: false, text: '항목\t계획\t실적\nA\t5\t△3' }).chart.includes('class="bar-neg"'));
});

test('글자 크기 12px 이상, 막대 안 글자 명암비 4.5 이상', () => {
  let n = 0;
  for (const f of readdirSync(new URL('../src', import.meta.url)).filter((x) => x.endsWith('.css'))) {
    for (const m of src(f).matchAll(/font(?:-size)?:(?:\d+ )?([\d.]+)(px|pt)/g)) { n++; assert.ok(+m[1] * (m[2] === 'pt' ? 4 / 3 : 1) >= 12, `${f} ${m[0]}`); }
  }
  assert.ok(n > 20);
  const tok = Object.fromEntries([...src('base.css').matchAll(/--([\w-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [a, b] of [['ink', 'prog'], ['ink', 'wait'], ['ink', 'etc'], ['paper', 'main'], ['muted', 'paper'], ['neg', 'paper']]) {
    const [x, y] = [lum(tok[a]), lum(tok[b])].sort((p, q) => q - p);
    assert.ok((x + 0.05) / (y + 0.05) >= 4.5, `${a}/${b}`);
  }
});

test('붙여넣기 칸: 적용하면 접히고 오류면 펼쳐진다', async () => {
  for (const id of IDS) {
    const h = page(id);
    assert.match(h, /<details id="paste-box" open>\s*<summary[^>]*>[^<]+<\/summary>(?:(?!<\/details>)[\s\S])*data-testid="paste"/);
    assert.match(h, /id="asOf" data-testid="as-of" type="date"/);
    const w = open(h);
    const box = w.els['paste-box'];
    assert.equal(box.open, true, '샘플은 펼침');
    const good = readFileSync(new URL(`../samples/${id}.tsv`, import.meta.url), 'utf8');
    w.els.paste.value = good; await w.els.apply.fire('click'); await w.els.confirm.fire('click');
    assert.equal(box.open, false, `${id}: 적용 뒤 접힘`);
    assert.equal(w.els['paste-toggle'].focused, true);
    box.open = true;
    w.els.paste.value = '한 줄뿐'; await w.els.apply.fire('click');
    assert.equal(w.els.error.hidden, false);
    assert.equal(box.open, true, `${id}: 오류면 펼침 유지`);
    await w.els['save-html'].fire('click');
    assert.equal(open(w.downloads[0].text).els['paste-box'].open, false);
    await w.els.reset.fire('click');
    assert.equal(box.open, true);
  }
});
