// 화면의 PASTE 정의를 DATA와 함께 시험한다. 사용: check(파일) → 화면 이름, 칸 수. 틀리면 예외.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function load(file) {
  const h = typeof file === 'string' && file.includes('<') ? file : readFileSync(file, 'utf8');
  const m = /\bconst DATA = [\s\S]*?\/\* 붙여넣기 끝 \*\//.exec(h);
  assert.ok(m, 'const DATA = … /* 붙여넣기 끝 */ 구간이 있어야 합니다');
  assert.equal(h.split('/* DATA 끝 */').length, 2); assert.match(m[0], /;\n(?:\/\/ DATA 끝\n)?\/\* DATA 끝 \*\/\nconst PASTE = /);
  const box = { module: { exports: {} } };
  vm.runInNewContext(m[0] + '\n;globalThis.D = DATA; globalThis.P = PASTE;', box);
  return { D: box.D, P: box.P, api: box.module.exports, html: h };
}
const plain = (x) => JSON.parse(JSON.stringify(x));
const real = (d) => { const o = plain(d); for (const k of ['virtual', 'fictional']) if (k in o) o[k] = false; return o; };
/** 자료를 표로 쓴다. → { id: 줄 배열 } */
export const tables = (s, d = s.D) => plain(s.P.write(d));
export const read = (s, t) => s.api.parse(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typeof v === 'string' ? v : s.api.toText(v)])));

export function check(file) {
  const s = load(file), T = tables(s), real0 = JSON.stringify(real(s.D));
  assert.ok(s.P.tables.length >= 1 && s.P.tables.length <= 6, '표는 1~6개');
  assert.deepEqual(Object.keys(T).sort(), [...s.P.tables].map((t) => t.id).sort());
  const ok = read(s, T);
  assert.deepEqual([...ok.errs], []); assert.deepEqual(plain(ok.data), JSON.parse(real0), '양식을 그대로 다시 넣으면 자료가 같아야 합니다');
  const base = JSON.stringify(plain(ok.data));
  assert.deepEqual(plain(s.D), plain(load(file).D), '읽기가 원래 자료를 바꾸면 안 됩니다');
  let cells = 0;
  for (const def of s.P.tables) {
    const [head, ...rows] = T[def.id];
    assert.ok(def.name && def.help && def.help.length >= 10 && /[.요]$/.test(def.help), def.id + ': name과 help');
    assert.equal(new Set(head).size, head.length); assert.ok(head.every((h) => typeof h === 'string' && h.trim()));
    for (const h of def.head) assert.ok(head.includes(h), `${def.id}: ${h}`);
    if (!def.more) assert.equal(head.length, def.head.length);
    assert.ok(rows.length >= 1 && rows.length <= 5000 && head.length <= 200); assert.ok(rows.every((r) => r.length === head.length));
    // 열 순서를 뒤집어도 정해진 열은 이름으로 찾는다
    if (!def.more) { const r = read(s, { ...T, [def.id]: [head, ...rows].map((x) => [...x].reverse()) }); assert.deepEqual([...r.errs], []); assert.equal(JSON.stringify(plain(r.data)), JSON.stringify(plain(ok.data)), '열 순서'); }
    // 모든 열이 실제로 쓰이는지, 틀린 칸을 알리는지
    head.forEach((h, c) => {
      for (const i of new Set([0, rows.length >> 1, rows.length - 1])) {
        const v = rows[i][c]; cells++;
        const put = (x) => { const t = plain(T); t[def.id][i + 1][c] = x; return read(s, t); };
        if (typeof v === 'number') {
          const bad = put('약 12'); assert.ok(bad.errs.length, `${def.id}/${h}: 숫자가 아닌 칸을 받아들임`); assert.ok(bad.errs.some((e) => e.includes(`${i + 2}행 ${c + 1}열`)), `${def.id}/${h}: 오류에 위치가 없음 ${bad.errs[0]}`);
          assert.ok(put('').errs.length || JSON.stringify(plain(put('').data)) !== base, `${def.id}/${h}: 빈칸을 조용히 받아들임`);
        }
        const other = put(typeof v === 'number' ? v + 1 : String(v) + '가');
        assert.ok(other.errs.length || JSON.stringify(plain(other.data)) !== base, `${def.id}/${h}: 고쳐도 자료에 반영되지 않음`);
      }
    });
    // 머리글이 빠지면 알린다
    assert.ok(read(s, { ...T, [def.id]: rows }).errs.length, def.id + ': 머리글 없는 표를 받아들임');
  }
  return { cells, tables: s.P.tables.length };
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) for (const f of process.argv.slice(2)) try { console.log('ok', f, JSON.stringify(check(f))); } catch (e) { process.exitCode = 1; console.log('NG', f, e.message.slice(0, 600)); }
