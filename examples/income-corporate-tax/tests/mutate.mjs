// 화면마다 계산 한 곳을 일부러 틀리게 바꾸고 그 화면의 테스트가 실패하는지 본다. 하나라도 놓치면 종료 코드 1
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';
const M = [
  ['deferred-tax-temporary-differences', '(tax - book) : (book - tax)', '(book - tax) : (book - tax)'],
  ['deferred-tax-temporary-differences', '+ 500n) / 1000n', '+ 0n) / 1000n'],
  ['bonus-lump-vs-split-net-pay', '[88000000, 24, 5760000]', '[88000000, 24, 5220000]'],
  ['bonus-lump-vs-split-net-pay', 'per(Math.min(salary, m<=6', 'per(Math.min(gross, m<=6'],
  ['bonus-lump-vs-split-net-pay', 'm<=6 ? INS.pensionCapH1', 'm<=7 ? INS.pensionCapH1'],
  ['bonus-lump-vs-split-net-pay', 'EARN_DED_MAX = 20000000', 'EARN_DED_MAX = 30000000'],
  ['semiannual-withholding-eligibility', 'while(off(d))', 'if(off(d))'],
  ['semiannual-withholding-eligibility', 't<=LIMIT*12', 't<LIMIT*12'],
  ['semiannual-withholding-eligibility', "(m===13?'end':'middle')", "'start'"],
  ['inheritance-gift-deduction-preview', 'taxable*3/(3+2*heirs)', 'taxable*1/(3+2*heirs)'],
  ['inheritance-gift-deduction-preview', 'alone?basic:Math.max(basic,lump)', 'Math.max(basic,lump)'],
  ['inheritance-gift-deduction-preview', 't-Math.floor(t*3/100)', 't-Math.floor(t*5/100)'],
  ['year-end-tax-deduction-preview', '(credit-useC)*15', '(credit-useC)*30'],
  ['year-end-tax-deduction-preview', 'Date.UTC(YEAR, 11, 31)', 'Date.UTC(YEAR, 11, 30)'],
  ['monthly-net-pay-preview', 'plain.net*11+r2.net', 'r2.net*12'],
  ['year-end-tax-deduction-preview', '[300,350,400]', '[300,300,400]'],
  ['year-end-tax-deduction-preview', 'pensionCapH2:6590000', 'pensionCapH2:6370000'],
  ['monthly-net-pay-preview', 'child1: 20830', 'child1: 12500'],
  ['monthly-net-pay-preview', 'npsMax: 6590000', 'npsMax: 6370000'],
  ['monthly-net-pay-preview', 'health: 3595', 'health: 3545'],
  ['entertainment-donation-limit', '(tAll.sum - tg.sum) / 10', '(tAll.sum - tg.sum) / 5'],
  ['entertainment-donation-limit', 'sme ? 10 : 8', 'sme ? 10 : 10'],
  ['freelancer-withholding-settlement', 'y>=2027', 'y>2027'],
  ['freelancer-withholding-settlement', "date<'2024-07-01'", "date<='2024-07-01'"],
];
const run = (slug, env) => {
  const e = { ...process.env, ...env }; delete e.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: e, encoding: 'utf8' });
};
let miss = 0;
for (const slug of new Set(M.map((m) => m[0]))) if (run(slug, {}).status !== 0) { miss++; console.log(`원본 테스트가 이미 실패: ${slug}`); }
for (const [slug, from, to] of M) {
  const count = readFileSync(curated(slug), 'utf8').split(from).length - 1;
  if (count !== 1) { miss++; console.log(`바꿀 식이 ${count}번 나옴: ${slug} ${from}`); continue; }
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const caught = r.status !== 0 && /AssertionError/.test(r.stdout);
  if (!caught) miss++;
  console.log(`${caught ? '검출' : '놓침'}  ${slug}: ${from} → ${to}`);
}
console.log(`${M.length}개 중 ${M.length - miss}개 검출`);
process.exit(miss || !M.length ? 1 : 0);
