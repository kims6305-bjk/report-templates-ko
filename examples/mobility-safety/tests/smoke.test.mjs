// 모든 선택지·버튼·그래프 위 포인터를 한 번씩 움직여 예외와 깨진 숫자가 없는지 본다.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { page } from './util.mjs';
const M = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
for (const { slug } of M) test(`${slug}: 모든 조작`, () => {
  const p = page(slug), d = p.document, label = (e) => d.querySelectorAll('label').some((l) => l.attrs.for === e.id) || e.closest('label') || e.attrs['aria-label'];
  let n = 0; const ok = (what) => { n++; assert.doesNotMatch(p.$('app').innerHTML, /NaN|undefined|Infinity|\[object/, what); };
  ok('처음');
  for (const s of d.querySelectorAll('select')) { assert.ok(label(s), s.id); for (const o of s.querySelectorAll('option').map((x) => x.attrs.value)) { p.set(s.id, o); ok(`${s.id}=${o}`); } }
  for (const i of d.querySelectorAll('input')) assert.ok(label(i), i.id);
  for (const b of d.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.attrs['aria-label']);
  for (let k = 0, t = d.querySelectorAll('button').length; k < t; k++) { const b = d.querySelectorAll('button')[k]; if (b) { b.click(); ok(`버튼 ${k}`); } }
  for (let k = 0, t = d.querySelectorAll('input[type="radio"]').length; k < t; k++) { const r = d.querySelectorAll('input[type="radio"]')[k]; r.checked = true; r.dispatch('change'); ok(`라디오 ${k}`); }
  for (let k = 0, t = d.querySelectorAll('input[type="checkbox"]').length; k < t; k++) { const r = d.querySelectorAll('input[type="checkbox"]')[k]; r.checked = false; r.dispatch('change'); ok(`체크 ${k}`); }
  for (const id of ['trend', 'curve', 'chart']) { const e = d.getElementById(id); if (e) for (const x of [-50, 0, 200, 5000]) for (const ev of ['pointermove', 'pointerleave']) { e.clientWidth = 480; (e.firstElementChild || e).dispatch(ev, { clientX: x, pointerType: 'mouse' }); ok(`${id} ${ev}`); } }
  for (const g of d.querySelectorAll('svg g')) if (g.attrs.role === 'button') { g.dispatch('keydown', { key: 'Enter' }); ok('키보드'); }
  assert.ok(n > 10);
});
