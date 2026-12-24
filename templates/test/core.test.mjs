import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as K from '../testlib/checks.mjs';

const require = createRequire(import.meta.url);
const C = require('../src/core.js');
require('../src/intake.js');
const T = Object.fromEntries(['trend', 'compare', 'cashflow', 'plan-actual', 'checklist'].map((id) => [id, require(`../src/${id}.js`)]));
const { same, run } = K;
const msgs = (r) => r.errors.map(C.errorText);

test('숫자 해석', () => K.numbers(C));
test('이스케이프와 JSON 끼워넣기', () => K.safety(C));
test('CSV 수식 주입 방지, 음수는 숫자', () => K.csv(C));
test('증감률과 비교 불가', () => K.growth(C));
test('현금흐름 손계산', () => K.cashflow(C, T.cashflow));
test('계획 대비 실적 손계산', () => K.planActual(C, T['plan-actual']));

test('일부러 망가뜨린 구현은 같은 검사에서 실패한다', () => {
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const load = (file, from, to) => {
    const ctx = vm.createContext({ TextDecoder });
    for (const f of ['core.js', 'intake.js', 'cashflow.js', 'plan-actual.js']) {
      let s = src(f);
      if (f === file) { assert.ok(s.includes(from), `바꿀 곳이 없음: ${from}`); s = s.replace(from, () => to); }
      vm.runInContext(s, ctx);
      ctx[f] = ctx.TplPage;
    }
    return ctx;
  };
  const cases = [
    ['△를 양수로', 'core.js', "neg = sign[1] !== '+'", "neg = sign[1] === '-'", (x) => K.numbers(x.TplCore)],
    ['빈칸을 0으로', 'core.js', "return { kind: 'blank' }", "return { kind: 'num', value: 0, pct: false, dec: 0 }", (x) => K.numbers(x.TplCore)],
    ['이스케이프 없음', 'core.js', "v === false ? '' : esc(v)", "v === false ? '' : v", (x) => K.safety(x.TplCore)],
    ['수식 방지 없음', 'core.js', `s = "'" + s`, 's = s', (x) => K.csv(x.TplCore)],
    ['음수 분모 허용', 'core.js', "if (prev < 0 && cur < 0)", 'if (false)', (x) => K.growth(x.TplCore)],
    ['지출을 더함', 'cashflow.js', 'r.out == null ? null : -r.out]);\n', 'r.out]);\n', (x) => K.cashflow(x.TplCore, x['cashflow.js'])],
    ['비용 초과를 유리로', 'plan-actual.js', "kind === '비용' ? diff < 0 : diff > 0", 'diff > 0', (x) => K.planActual(x.TplCore, x['plan-actual.js'])],
  ];
  for (const [name, file, from, to, check] of cases) {
    check(load(file, 'use strict', 'use strict')); // 바꾸지 않으면 통과해야 비교가 성립한다
    assert.throws(() => check(load(file, from, to)), { name: 'AssertionError' }, name);
  }
});

test('표 해석: 따옴표, 칸 안 줄바꿈, CSV', () => {
  const rec = (t) => C.splitRecords(C.normalizeText(t), C.detectDelim(t)).rows;
  same(rec('a\tb\r\n"x\ny"\t"q""z"\r\n'), [['a', 'b'], ['x\ny', 'q"z']]);
  same(rec('a,b\n"1,234","x\ny"'), [['a', 'b'], ['1,234', 'x\ny']]);
  same(rec('a\tb\n"미완 따옴표\t1'), [['a', 'b'], ['"미완 따옴표', '1']]);
  same(rec('"가\t나",b\n1,2'), [['가\t나', 'b'], ['1', '2']]);
  same(rec('a\tb\n1\t'), [['a', 'b'], ['1', '']]);
  same(msgs(C.readGrid('a,b\n"열림,1')), ['2행 1열: 따옴표(")의 짝이 맞지 않습니다']);
});

test('파일 인코딩: UTF-8, BOM, CP949', () => {
  const bytes = (...b) => Uint8Array.from(b);
  assert.equal(C.normalizeText(C.decodeBytes(new TextEncoder().encode('\uFEFF항목,값'))), '항목,값');
  assert.equal(C.decodeBytes(bytes(0xc7, 0xd7, 0xb8, 0xf1, 0x2c, 0xb0, 0xaa)), '항목,값');
  assert.equal(C.normalizeText(C.decodeBytes(bytes(0xff, 0xfe, 0x00, 0xac, 0x09, 0x00))), '가\t');
  assert.throws(() => C.decodeBytes(bytes(0x50, 0x4b, 0xff, 0xff, 0x00)), /xlsx/);
});

test('오류 위치', () => {
  same(msgs(run(C, T.trend, '항목\t2025년\t2026년\n매출\t10\t12\n비용\t5\t7백')), ['3행 3열(2026년) “7백”: 숫자로 읽을 수 없습니다']);
  assert.match(msgs(run(C, T.trend, '\n항목\t2025년\n\n매출\tx'))[0], /^4행 2열/); // 빈 줄도 센다
  assert.match(msgs(run(C, T.trend, '항목\t2025\t2026\n이익률\t1%\t2'))[0], /^2행 3열.*섞여/);
  assert.match(msgs(run(C, T.trend, '항목\t2025\n매출\t1\t9'))[0], /^2행 3열.*머리글이 없습니다/);
  assert.match(msgs(run(C, T.compare, '대상\t매출\nA\t1\n\t2'))[0], /^3행 1열.*비어/);
  assert.match(msgs(run(C, T.cashflow, '기간\t수입\n1월\t1'))[0], /“지출” 열을 찾지 못했습니다/);
  assert.match(msgs(run(C, T.cashflow, '기간\t수입\t지출\n1월\t1\t2', { input: 'abc' }))[0], /기초잔액 “abc”/);
  assert.match(msgs(run(C, T['plan-actual'], '항목\t구분\t계획\t실적\nA\t기타\t1\t2'))[0], /^2행 2열\(구분\) “기타”/);
  assert.match(msgs(run(C, T['plan-actual'], '항목\t계획(원)\t실적(천원)\nA\t1\t2'))[0], /단위가 서로 다릅니다/);
  assert.match(msgs(run(C, T.checklist, '업무\t기한\t상태\nA\t2027-02-30\t대기'))[0], /^2행 2열\(기한\) “2027-02-30”/);
  assert.equal(run(C, T.trend, '').errors.length, 1);
  assert.equal(run(C, T.trend, '항목\t2025').errors.length, 1);
});

test('추이 손계산: 증감, %p, 기간 순서', () => {
  const r = run(C, T.trend, '항목\t2024\t2025\t2026\n매출\t100\t80\t120\n이익률(%)\t5.0\t7.5\t9.1\n손익\t10\t△20\t30\n빈것\t1\t\t2');
  const [a, b, c, d] = r.model.items;
  same([a.diff, a.lastGrowth.value, a.fullGrowth.value], [40, 50, 20]);
  same([b.pct, b.diff, b.lastGrowth.kind], [true, 1.6, 'none']);
  same([c.lastGrowth.label, c.fullGrowth.value], ['흑자전환', 200]);
  same([d.values, d.lastGrowth.kind, d.fullGrowth.value], [[1, null, 2], 'none', 100]);
  const back = run(C, T.trend, '항목\t당기\t전기\n매출\t120\t100');
  same([back.model.periods, back.model.items[0].lastGrowth.value], [['전기', '당기'], 20]);
  assert.ok(back.notices[0].includes('최신→과거'));
  same([['2026', '2025'], ['1Q26', '4Q25', '3Q25'], ['12월', '1월', '2월'], ['가', '나'], ['2026']].map(C.isDescending), [true, true, false, false, false]);
});

test('비교: 지표별 단위, 정렬, 최대·최소', () => {
  const r = run(C, T.compare, '지점\t매출(국내)\t인원(명)\t이익률\nA\t10\t3\t1.5%\nB\t30\t\t△2.0%\nC\t20\t5\t0.0%', { meta: { title: '', unit: '백만원', asOf: '', source: '', desc: '' } });
  same(r.model.metrics.map((m) => [m.name, m.unit]), [['매출(국내)', ''], ['인원', '명'], ['이익률', '%']]);
  same(T.compare.order(r.model, { view: '0' }), [1, 2, 0]);
  same(T.compare.order(r.model, { view: '1' }), [2, 0, 1]); // 빈칸은 맨 뒤
  same([r.model.metrics[2].max, r.model.metrics[2].min], [1.5, -2]);
});

test('체크리스트: 지연, 진행률, 날짜', () => {
  const meta = { title: '', unit: '', asOf: '2026-12-24', source: '', desc: '' };
  const r = run(C, T.checklist, '업무\t담당\t기한\t상태\t메모\nA\t가\t2026-12-23\t진행중\t\nB\t가\t2026. 12. 24.\t대기\t\nC\t나\t12월 20일\t완료\t\nD\t\t상시\t검토\t', { meta });
  same(r.errors, []);
  same(r.model.items.map((x) => [x.due, x.left, x.late, x.status]), [['2026-12-23', -1, true, '진행'], ['2026-12-24', 0, false, '대기'], ['2026-12-20', -4, false, '완료'], [null, null, false, '기타']]);
  same([r.model.rate, r.model.late, r.model.owners.map((o) => [o.name, o.total, o.late])], [25, 1, [['가', 2, 1], ['나', 1, 0], ['담당 없음', 1, 0]]]);
  assert.ok(r.notices.some((n) => n.includes('2026년')) && r.notices.some((n) => n.includes('검토')));
  assert.equal(C.daysBetween('2028-02-28', '2028-03-01'), 2);
  same(['2026-13-01', '3/4/26', '26.12.24', '20261224', '2026-12-24(목)'].map((s) => C.parseDate(s)?.iso ?? null), [null, null, '2026-12-24', '2026-12-24', '2026-12-24']);
});

test('“-” 표시는 0으로 읽되 위치를 알린다', () => {
  const r = run(C, T.trend, '항목\t2025\t2026\n매출\t -   \t5');
  assert.equal(r.model.items[0].values[0], 0);
  assert.match(r.notices[0], /1칸은 0으로.*2행 2열/);
});

test('표시: 1조, 부호, 소수', () => {
  same([C.fmt(1e12, 0), C.fmt(-1234.5, 1), C.fmt(-0.04, 1), C.fmt(5, 0, { sign: true }), C.short(1.5e12, 0), C.clean(0.1 + 0.2), C.clean(1234567890123)],
    ['1,000,000,000,000', '-1,234.5', '0.0', '+5', '1.50조', 0.3, 1234567890123]);
});

test('내보낸 CSV를 다시 열면 같은 자료', () => {
  for (const [id, t] of Object.entries(T)) {
    const s = C.sampleState(t);
    const a = C.evaluate(t, s);
    const b = C.evaluate(t, { ...s, text: C.toCsv(t.table(a.model, s)) });
    same(b.errors.map(C.errorText), [], id);
    same(b.model, JSON.parse(JSON.stringify(a.model)), id);
  }
});

test('극단 자료에서 차트 좌표가 깨지지 않는다', () => {
  const long = '아주긴이름'.repeat(20);
  const shapes = { one: [1, 5], many: [30, 5], neg: [4, -7], zero: [4, 0], big: [3, 1e12], blank: [3, ''], long: [3, 9] };
  let drawn = 0;
  for (const [k, [n, v]] of Object.entries(shapes)) {
    const rows = [...Array(n).keys()];
    const nm = (i) => (k === 'long' ? long + i : `${i + 1}월`);
    const val = (i) => (typeof v === 'number' && v && k !== 'big' ? v * (i + 1) : v);
    const texts = {
      trend: ['항목\t2025\t2026', ...rows.map((i) => `${nm(i)}\t${val(i)}\t${v}`)],
      compare: ['대상\t갑\t을(명)', ...rows.map((i) => `${nm(i)}\t${val(i)}\t${v}`)],
      cashflow: ['기간\t수입\t지출', ...rows.map((i) => `${nm(i)}\t${val(i)}\t${v}`)],
      'plan-actual': ['항목\t구분\t계획\t실적', ...rows.map((i) => `${nm(i)}\t${i % 2 ? '비용' : '수익'}\t${val(i)}\t${v}`)],
      checklist: ['업무\t담당\t상태', ...rows.map((i) => `${nm(i)}\t${nm(i)}\t대기`)],
    };
    for (const [id, lines] of Object.entries(texts)) for (const width of [330, 1000]) {
      const st = { ...C.sampleState(T[id]), sample: false, text: lines.join('\n'), input: '' };
      const r = C.evaluate(T[id], st);
      same(r.errors, [], `${id}/${k}`);
      const out = String(T[id].chart(r.model, st, width)) + C.renderTable(T[id].table(r.model, st), 'x') + T[id].summary(r.model, st);
      assert.ok(!/NaN|Infinity|undefined|\[object|(width|height|r)="-/.test(out), `${id}/${k}/${width}: ${/.{40}(NaN|Infinity|undefined|\[object|(width|height|r)="-).{20}/.exec(out)?.[0]}`);
      // 도형이 그림 밖으로 나가지 않는다
      for (const s of out.matchAll(/<svg viewBox="0 0 ([\d.]+) ([\d.]+)"(.*?)<\/svg>/gs)) {
        for (const m of s[3].matchAll(/<rect class="(?:bar|st)[^"]*" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
          assert.ok(+m[1] >= -0.2 && +m[1] + +m[3] <= +s[1] + 0.3 && +m[2] >= 0 && +m[2] + +m[4] <= +s[2], `${id}/${k}/${width} ${m[0]}`);
          drawn++;
        }
        for (const m of s[3].matchAll(/<text class="[^"]*" x="[^"]*" y="([-\d.]+)"/g)) assert.ok(+m[1] >= 8 && +m[1] <= +s[2], `${id}/${k}/${width} 글자 ${m[0]}`);
      }
    }
  }
  assert.ok(drawn > 100);
});

test('명암비 4.5 이상', () => {
  const css = readFileSync(new URL('../src/base.css', import.meta.url), 'utf8');
  const tok = Object.fromEntries([...css.matchAll(/--([\w-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(tok[a]), lum(tok[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [a, b] of [['ink', 'paper'], ['muted', 'paper'], ['muted', 'ground'], ['main', 'paper'], ['main', 'main-soft'], ['muted', 'main-soft'], ['neg', 'paper'], ['neg', 'main-soft'], ['note-ink', 'note'], ['ink', 'neg-soft']]) assert.ok(ratio(a, b) >= 4.5, `${a}/${b} ${ratio(a, b)}`);
});
