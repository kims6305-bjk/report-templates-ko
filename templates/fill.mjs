// 정리된 글(prompts/*.md 형식) → 내용이 담긴 HTML. 화면과 같은 코드로 검사한다.
// node fill.mjs trend 정리.txt -o 결과.html [--source 원문.txt] [--accept]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build, IDS } from './build.mjs';

const require = createRequire(import.meta.url);
const C = require('./src/core.js');
require('./src/intake.js');

/** 표의 숫자가 원문에 글자로 있는지 본다. 자릿수를 잘못 옮긴 값을 잡는다. */
export function notInSource(grid, source) {
  const norm = (s) => String(s).replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/(\d),(?=\d{3})/g, '$1');
  const raw = new Map(grid.doc.converted.map((x) => [`${x.row}:${x.col}`, x.from]));
  const seen = new Set((norm(source).match(/\d+(?:\.\d+)?/g) || []).map(Number));
  const out = [];
  for (const r of grid.rows) for (const c of grid.cols.slice(1)) {
    const n = C.parseNumber(r.cells[c.i]);
    const from = raw.get(`${r.no}:${c.i + 1}`); // 단위를 맞춘 칸은 바꾸기 전 글자로 찾는다
    const found = from ? (norm(from).match(/\d+(?:\.\d+)?/g) || []).every((x) => seen.has(Number(x))) : seen.has(Math.abs(n.value));
    if (n.kind === 'num' && !n.dash && !found) out.push(`${C.oneLine(r.cells[grid.cols[0].i])} ${c.name}: ${C.oneLine(r.cells[c.i])}`);
  }
  return out;
}

export function fill(id, text, { source, today = new Date().toLocaleDateString('sv') } = {}) {
  const T = require(`./src/${id}.js`);
  const state = C.nextState(T, C.sampleState(T), text, today);
  const r = C.evaluate(T, state);
  if (r.errors.length) return { errors: r.errors.map(C.errorText) };
  const v = r.review;
  const stop = [
    ...v.checks.filter((c) => c.status !== 'ok' && c.status !== 'round').map((c) => c.text), ...v.warnings, ...v.questions.map((q) => `확인 필요: ${q}`),
    ...(id !== 'checklist' && !v.evidence.length ? ['[근거]가 없습니다. 숫자마다 자료의 위치를 적어 주세요'] : []),
    ...(id !== 'checklist' && id !== 'compare' && !(state.meta.unit || r.model.unit) ? ['단위가 없습니다'] : []),
    ...(id === 'cashflow' && !state.input ? ['기초잔액이 없어 0으로 계산했습니다'] : []),
    ...(source == null ? [] : notInSource(C.readGrid(text), source).map((s) => `원문에서 찾지 못한 숫자. ${s}`)),
  ];
  return { errors: [], stop, review: v, html: build(id, state).html, title: state.meta.title };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (k) => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; };
  const out = opt('-o');
  const src = opt('--source');
  const ai = a.indexOf('--accept');
  if (ai >= 0) a.splice(ai, 1);
  const [id, file] = a;
  if (!IDS.includes(id) || !file || !out) {
    console.error(`사용법: node fill.mjs <${IDS.join('|')}> <정리.txt> -o <결과.html> [--source <원문.txt>] [--accept]`);
    process.exit(2);
  }
  const r = fill(id, readFileSync(file, 'utf8'), { source: src ? readFileSync(src, 'utf8') : null });
  if (r.errors.length) { console.error('오류\n- ' + r.errors.join('\n- ')); process.exit(1); }
  for (const [k, t] of r.review.facts) console.log(`${k}: ${t}`);
  for (const c of r.review.checks) console.log(`합계 ${{ ok: '맞음', round: '반올림 차이', bad: '다름', blank: '빈칸 있음', skip: '대조 못 함' }[c.status]}: ${c.text}`);
  if (r.stop.length) console.log('확인할 것\n- ' + r.stop.join('\n- '));
  if (r.stop.length && ai < 0) { console.log('파일을 만들지 않았습니다. 고치거나, 사용자가 확인했으면 --accept를 붙이세요.'); process.exit(3); }
  writeFileSync(out, r.html);
  console.log(`저장: ${out}`);
}
