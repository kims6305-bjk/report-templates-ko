import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const clean = (e) => e.textContent.replace(/\s+/g, ' ').trim();
export const page = (slug, change) => open(curated(slug), change);
/** 표의 줄마다 칸 글자를 배열로 */
export const rows = (p, sel) => p.document.querySelectorAll(sel).map((tr) => tr.children.map(clean));
export const texts = (p, sel) => p.document.querySelectorAll(sel).map(clean);
export const num = (s) => Number(s.replace(/[^\d.-]/g, ''));
/** DATA가 틀렸을 때: 이유를 보여 주고 결과 영역을 숨긴다 */
export function rejects(slug, change, reason) {
  const p = page(slug, change);
  assert.equal(p.$('app').hidden, true);
  assert.equal(p.$('dataErr').hidden, false);
  assert.match(p.text('dataErr'), reason);
}
/** 이름에 태그를 넣어도 글자로만 나온다 */
export const TAG = '<img src=x onerror=alert(1)>';
export function noTag(p) {
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.ok(p.$('app').textContent.includes(TAG));
}
