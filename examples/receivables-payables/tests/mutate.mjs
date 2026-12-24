// 화면마다 계산 한 곳을 일부러 틀리게 바꾸고 그 화면의 테스트가 실패하는지 본다. 하나라도 놓치면 종료코드 1.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const M = [
  ['credit-limit-breach-alert', 'exp*100>=near*r.lim', 'exp*100>near*r.lim'],
  ['credit-limit-breach-alert', 'Math.ceil(need/(target*unit))', 'Math.round(need/(target*unit))'],
  ['note-discount-proceeds', '(1000000n*365n)', '(1000000n*360n)'],
  ['note-discount-proceeds', 'w===0||w===6||', 'w===0||'],
  ['npl-recovery-scenarios', 's.mon/12', 's.mon/10'],
  ['npl-recovery-scenarios', '(1-s.cost/100)', '(1+s.cost/100)'],
  ['receivables-aging-priority', "label:'1~30일',max:30", "label:'1~30일',max:31"],
  ['receivables-aging-priority', 'if(it.overdue>0)R.late+=p.v', 'if(it.overdue>=0)R.late+=p.v'],
  ['receivables-aging-priority', '.fill{display:block;', '.fill{'],
  ['factoring-recourse-check', 'l-ps+g]', 'l-ps]'],
  ['factoring-recourse-check', 'late=!d.lat,', 'late=d.rec||!d.lat,'],
  ['transfer-fee-split-planner', 'x<=T[i].cap', 'x<T[i].cap'],
  ['transfer-fee-split-planner', 'sum+x>p.daily', 'sum+x>=p.daily'],
  ['card-sales-settlement-calendar', "if(o)skip.push([d,o]);else left--}", 'left--}'],
  ['card-sales-settlement-calendar', '?50000n:0n', '?0n:0n'],
  ['supply-chain-finance-terms', '.f label .n{display:block}', ''],
  ['supply-chain-finance-terms', 'over=tot-60', 'over=tot-61'],
  ['supply-chain-finance-terms', 'net=save-comp-F', 'net=save-comp+F'],
  ['supply-chain-finance-terms', 'A*(d-(1-d)*i*T/365)', 'A*(d-d*i*T/365)'],
];
const run = (slug, env) => spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, ...env }, encoding: 'utf8' });
let miss = 0;
const slugs = readdirSync(new URL('../curated/', import.meta.url)).map((f) => f.replace('.html', ''));
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { miss++; console.log('변형 없음', s); }
  const r = run(s, {});
  if (r.status !== 0 || !/pass [1-9]/.test(r.stdout)) { miss++; console.log('원본이 통과하지 않음', s); }
}
for (const [slug, from, to] of M) {
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 바꿀 식을 못 찾은 것은 검출이 아니다
  const ok = r.status !== 0 && r.stdout.includes('ERR_ASSERTION') && !r.stdout.includes('바꿀 식이');
  if (!ok) miss++;
  console.log(ok ? '검출' : '놓침', slug, '|', from, '→', to);
}
console.log(`변형 ${M.length}건, 실패 ${miss}건`);
process.exit(miss ? 1 : 0);
