// 계산식을 메모리에서만 바꿔 테스트가 실패하는지 본다. curated 파일은 건드리지 않는다.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const M = [
  ['defined-benefit-sensitivity', '/((1+r2/100)/(1+r/100)),d)', '*((1+r2/100)/(1+r/100)),d)'],
  ['bad-debt-vat-credit', 'else if(c.bad>r.lim.p.due)', 'else if(c.bad>=r.lim.p.due)'],
  ['bad-debt-vat-credit', 'net:ded-pay,cnt', 'net:ded+pay,cnt'],
  ['parental-leave-benefit', 'h1=Math.min(d,10)', 'h1=Math.min(d,5)'],
  ['night-holiday-premium', 'before+c.work-480)', 'before+c.work-420)'],
  ['annual-leave-balance', 'exp: dn(addMonths(hire, 12 * (n + 1))) - 1', 'exp: dn(addMonths(ad, 12)) - 1'],
  ['corporate-tax-interim', 'prev<500000', 'prev<=500000'],
  ['local-tax-schedule', 'rate+=660*r.m', 'rate+=750*r.m'],
  ['withholding-tax-deadline', 'Math.floor(tax * 3 / 100);', 'Math.floor(tax * 2 / 100);'],
  ['withholding-tax-deadline', '["2027-07-19","대체공휴일(제헌절)"],', ''],
  ['withholding-tax-deadline', 'limit>=LAW27 ? 0 : 1', '0'],
  ['withholding-tax-deadline', 'BigInt(67*months)', 'BigInt(75*months)'],
  ['local-tax-schedule', "'2027-05-03',", ''],
  ['bad-debt-vat-credit', "bad<'2020-01-01'?5:10,", "bad<'2020-01-01'?10:10,"],
  ['bad-debt-vat-credit', "'2027-10-11',", ''],
  ['corporate-tax-interim', "'2027-07-19',", ''],
];
let missed = 0;
for (const [slug, from, to] of M) {
  const file = fileURLToPath(new URL(`${slug}.test.mjs`, import.meta.url));
  const go = (env) => spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { encoding: 'utf8', env: { ...process.env, ...env } });
  const n = (r, k) => +(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? -1);
  const before = go({}), after = go({ MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 바꿀 식을 못 찾아 난 실패는 검출로 치지 않는다
  const caught = n(before, 'fail') === 0 && n(after, 'fail') > 0 && !after.stdout.includes('바꿀 식이 정확히');
  if (!caught) missed++;
  console.log(`${caught ? '검출' : '놓침'} ${slug}: ${from} → ${to} (통과 ${n(before, 'pass')}/${n(before, 'tests')} → 실패 ${n(after, 'fail')})`);
}
process.exit(missed ? 1 : 0);
