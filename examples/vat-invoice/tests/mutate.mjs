// 화면의 식 하나를 틀리게 바꾸면 그 화면 테스트가 실패해야 한다. 원본에서는 통과해야 한다.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const M = [
  ['vat-filing-schedule', 'var a=s.d===0?nextBiz(raw):prevBiz(raw);', 'var a=prevBiz(raw);'],
  ['vat-filing-schedule', 'var LEGAL_OFFSET = 25;', 'var LEGAL_OFFSET = 24;'],
  ['tax-invoice-issue-deadline', 'else if(when<=fd)', 'else if(when<fd)'],
  ['tax-invoice-issue-deadline', 'while(isOff(t))t+=DAY', 'if(isOff(t))t+=DAY'],
  ['input-vat-deduction-check', 'return{out:o,in:taxOk,pay:o-taxOk}', 'return{out:o,in:inputTax(supplyOk),pay:o-inputTax(supplyOk)}'],
  ['input-vat-deduction-check', '<=prev.due?0:1', '<prev.due?0:1'],
  ['vat-supply-price-calculator', 't=n;v=n/11n', 't=n;v=n/10n'],
  ['vat-supply-price-calculator', String.raw`if(!/^\s*-?[\d,]*\s*$/.test(v))return;`, 'if(v.indexOf(".")>=0)return;'],
  ['card-receipt-checklist', "r.evid === '간이영수증' && r.amt > LIMIT", "r.evid === '간이영수증' && r.amt >= LIMIT"],
  ['card-receipt-checklist', String.raw`if(!/^-?(\d+|\d{1,3}(,\d{3})+)$/.test(s)) return null;`, String.raw`s=s.replace(/[^\d-]/g,'');`],
  ['simple-vs-general-vat', 'sInn:Math.round(V*v.c/100)', 'sInn:Math.round(V*v.c/110)'],
  ['simple-vs-general-vat', 'if(hit(m))hi=m;else lo=m}\n  return hi;', 'if(hit(m))hi=m;else lo=m}\n  return hi+1;'],
  ['simplified-payment-statement-deadline', "a.st=done[s.key]?'생략':s.n<0?'대상':'조건부'", "a.st='조건부'"],
  ['simplified-payment-statement-deadline', 'return y<=2026||', 'return y<=2027||'],
  ['business-closure-checklist', 'x.getUTCMonth()+3,0)', 'x.getUTCMonth()+2,0)'],
  ['business-closure-checklist', 'if(!off(n))k--', 'k--'],
  ['business-closure-checklist', 'j.stay?j.raw:roll(j.raw)', 'roll(j.raw)'],
  ['vat-filing-schedule', 'x.top=8+k*ROW;', 'x.top=8+(k%2)*ROW;'],
  ['card-receipt-checklist', 'r.amt > ASSET_LIMIT', 'r.amt >= ASSET_LIMIT'],
  ['card-receipt-checklist', 'r.amt > EVENT_LIMIT', 'r.amt >= EVENT_LIMIT'],
  ['input-vat-deduction-check', '<option value="25">', '<option value="20">'],
];
const run = (slug, env = {}) => {
  const e = { ...process.env, ...env }; delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: e, encoding: 'utf8' });
  const n = (k) => +(r.stdout.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? 0);
  return { pass: n('pass'), fail: n('fail'), out: r.stdout };
};
let bad = 0;
for (const slug of new Set(M.map((m) => m[0]))) {
  const r = run(slug);
  if (r.fail || !r.pass) { bad++; console.log(`원본 실패  ${slug}`); }
}
for (const [slug, from, to] of M) {
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 식을 못 찾아 난 오류나 문법 오류는 검출로 치지 않는다
  const broken = /정확히 한 번|SyntaxError|ReferenceError/.test(r.out), ok = r.fail > 0 && !broken;
  if (!ok) bad++;
  console.log(`${ok ? '검출' : broken ? '변이 오류' : '놓침'}  ${slug}  (실패 ${r.fail}, 통과 ${r.pass})  ${from.slice(0, 50).replace(/\n/g, ' ')}`);
}
console.log(`변이 ${M.length}개, 문제 ${bad}개`);
process.exit(bad ? 1 : 0);
