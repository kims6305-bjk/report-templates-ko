// 화면마다 계산 한 곳을 일부러 틀리게 바꾸고, 그 화면의 테스트가 단언 실패로 깨지는지 본다.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';

const M = [
  ['jeonse-wolse-conversion', '(jeonse - deposit) * rate / 100 / 12', '(jeonse - deposit) * rate / 100 / 10'],
  ['ordinary-wage-inclusion-check', "new:['reg','uni']", "new:['reg','uni','fix']"],
  ['stock-option-expense-diluted-eps', '(row.unrecBegin + row.unrecEnd) / 2', 'row.unrecBegin'],
  ['welfare-points-expiry-planner', 'Math.ceil(bal[base]/rem)', 'Math.ceil(bal[base]/12)'],
  ['employer-social-insurance-cost', 'lt=cut(hi,r.ltc)', 'lt=cut(avg,r.ltc)'],
  ['employer-social-insurance-cost', 'cap:6590000', 'cap:6370000'],
  ['stock-option-expense-diluted-eps', 'inc > 0 && cont < 0', 'inc > 0 && ni < 0'],
  ['jeonse-wolse-conversion', 'Math.min(10, base + 2)', 'Math.min(10, base + 3.5)'],
  ['employee-loan-tuition-limit', 'max=Math.max(max,due)', 'max=pay'],
  ['dc-pension-contribution-check', 'x.base=Math.ceil(cw/12)-Math.ceil((cw-w.n)/12)', 'x.base=Math.ceil(w.n/12)'],
  ['minimum-wage-inclusion-check', 'wk.v>=1500?wk.v/5:0', 'wk.v>=1400?wk.v/5:0'],
];
const run = (slug, env = {}) => {
  const e = { ...process.env, ...env };
  delete e.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: e, encoding: 'utf8' });
};
let missed = 0;
for (const [slug, from, to] of M) {
  const once = readFileSync(curated(slug), 'utf8').split(from).length === 2;
  const clean = run(slug).status === 0;
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 문법 오류나 예외가 아니라 기대값과 달라서 실패해야 검출로 센다
  const ok = once && clean && r.status !== 0 && r.stdout.includes('ERR_ASSERTION') && !/SyntaxError|ReferenceError|TypeError/.test(r.stdout);
  if (!ok) missed++;
  console.log(`${ok ? '검출' : '놓침'} ${slug}${once ? '' : ' (바꿀 식이 한 번이 아님)'}${clean ? '' : ' (원본 테스트가 이미 실패)'}`);
}
console.log(`변이 ${M.length}건 중 ${M.length - missed}건 검출`);
process.exit(missed || !M.length ? 1 : 0);
