// 그래프(svg)의 글자와 선이 겹치는지 좌표로 본다. 글자 폭은 어림값이라 실제 글꼴과 조금 다를 수 있다.
const em = (c) => (/[\u3131-\uD79D]/.test(c) ? 0.92 : /[.,:·' ]/.test(c) ? 0.3 : /[0-9]/.test(c) ? 0.62 : 0.65);
const attr = (e, k) => e.getAttribute(k);
const isGrid = (e) => /grid|rule/.test(attr(e, 'stroke') || attr(e, 'style') || '') || /grid/.test(attr(e, 'class') || '');

/** 글자 상자 {x1,x2,y1,y2,t}. 폭 = 글자마다 em × 크기, 높이 = 기준선 위 0.8 · 아래 0.1 */
export function textBox(e) {
  const t = e.textContent, st = attr(e, 'style') || '';
  const size = +(attr(e, 'font-size') || /font-size:([\d.]+)/.exec(st)?.[1] || 12);
  const w = [...t].reduce((a, c) => a + em(c) * size, 0), x = +attr(e, 'x'), y = +attr(e, 'y');
  const an = attr(e, 'text-anchor') || /text-anchor:(\w+)/.exec(st)?.[1];
  const x1 = an === 'middle' ? x - w / 2 : an === 'end' ? x - w : x;
  return { x1, x2: x1 + w, y1: y - 0.8 * size, y2: y + 0.1 * size, t };
}
/** 꺾은선(polyline, M/L만 쓰는 path)의 점 목록들 */
export function curves(svg) {
  const out = [];
  for (const e of svg.querySelectorAll('polyline,path')) {
    if (isGrid(e) || (attr(e, 'fill') || 'none') !== 'none') continue;
    const raw = e.tagName === 'PATH' ? attr(e, 'd') : 'M' + attr(e, 'points').trim().split(/\s+/).join('L');
    if (/[^MLml\d.,\s-]/.test(raw)) continue;
    for (const part of raw.split('M').filter(Boolean)) {
      const pts = part.split('L').map((p) => p.trim().split(/[ ,]+/).map(Number));
      if (pts.length > 1) out.push(pts);
    }
  }
  return out;
}
const size = (svg) => (attr(svg, 'viewBox') || `0 0 ${attr(svg, 'width')} ${attr(svg, 'height')}`).split(/\s+/).slice(2).map(Number);
/** 가로 눈금선(그림 폭의 40%보다 긴 수평 실선)의 y 중 가장 위 */
export const topGrid = (svg) => Math.min(...svg.querySelectorAll('line').filter((l) => attr(l, 'y1') === attr(l, 'y2') && !attr(l, 'stroke-dasharray') && attr(l, 'x2') - attr(l, 'x1') > 0.4 * size(svg)[0]).map((l) => +attr(l, 'y1')));
/** 꺾은선이 맨 위 눈금선에서 떨어진 거리(px). 선이나 눈금이 없으면 Infinity */
export const topGap = (svg) => { const c = curves(svg).flat().map((p) => p[1]), t = topGrid(svg); return c.length && Number.isFinite(t) ? Math.min(...c) - t : Infinity; };

// 선분이 상자를 지나는가 (Liang–Barsky)
function crosses([ax, ay], [bx, by], b) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - b.x1], [dx, b.x2 - ax], [-dy, ay - b.y1], [dy, b.y2 - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}
/** 겹침 목록: 글자끼리, 글자와 꺾은선, 그림 밖으로 나간 글자 */
export function problems(svg, gap = 0) {
  const T = svg.querySelectorAll('text').filter((e) => e.textContent.trim()).map(textBox), C = curves(svg), out = [];
  const [W, H] = size(svg);
  T.forEach((a, i) => {
    for (const b of T.slice(i + 1)) if (a.x1 < b.x2 + gap && b.x1 < a.x2 + gap && a.y1 < b.y2 && b.y1 < a.y2) out.push(`글자끼리: ${a.t} / ${b.t}`);
    if (C.some((c) => c.slice(1).some((p, k) => crosses(c[k], p, a)))) out.push(`선과 글자: ${a.t}`);
    if (a.x1 < -2 || a.x2 > W + 2 || a.y1 < -2 || a.y2 > H + 2) out.push(`그림 밖: ${a.t}`);
  });
  return out;
}

/** 화면을 여러 상태로 바꿔 가며 fn(상태 이름)을 부른다: 선택지 전부, 체크칸 전부, 버튼 전부 */
export function eachState(s, fn) {
  fn('처음');
  for (const id of s.document.querySelectorAll('select').map((e) => e.id)) {
    const was = s.$(id).value;
    for (const v of s.$(id).querySelectorAll('option').map((o) => o.attrs.value ?? o.textContent)) { s.set(id, v); fn(`${id}=${v}`); }
    s.set(id, was);
  }
  for (const id of s.document.querySelectorAll('input').filter((e) => e.type === 'checkbox').map((e) => e.id)) { s.check(id, !s.$(id).checked); fn('체크 ' + id); s.check(id, !s.$(id).checked); }
  for (let i = 0; i < s.document.querySelectorAll('button').length; i++) {
    const b = s.document.querySelectorAll('button')[i];
    if (!b.disabled) { b.click(); fn('버튼 ' + b.textContent.trim()); }
  }
}
