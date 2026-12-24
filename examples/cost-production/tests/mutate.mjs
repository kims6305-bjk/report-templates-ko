// 화면마다 계산을 일부러 틀리게 바꿔 그 화면의 테스트가 실패하는지 본다. 화면 파일은 건드리지 않는다.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const M = [
  ['activity-based-costing', 'for(var k=0;left>0;k++,left--) out[ord[k%ord.length]]++;', ''],
  ['activity-based-costing', 'tradRate = dlhTotal>0 ? totalCost/dlhTotal', 'tradRate = dlhTotal>=0 ? totalCost/dlhTotal'],
  ['contract-clause-review', 'if (!old || (head && !old.head))', 'if (!old)'],
  ['contract-clause-review', '(?=$|\\s|[(（\\[【〔])/.exec(line)', '/.exec(line)'],
  ['critical-path-planner', 'o.es=Math.max(o.es,by[p].ef)', 'o.es=by[p].ef'],
  ['critical-path-planner', 'x=X(o.ef)-w', 'x=X(o.es)'],
  ['residential-electricity-bill', 'u<=e[0]?1:', 'u<e[0]?1:'],
  ['residential-electricity-bill', 'Math.floor(fix(sub*a.fund/1000))*10', 'Math.round(fix(sub*a.fund/1000))*10'],
  ['residential-electricity-bill', 'r2:174,', 'r2:174.6,'],
  ['critical-path-planner', ' 12-27', ''],
  ['make-or-buy-breakeven', 'n:r?q+1:q', 'n:q'],
  ['make-or-buy-breakeven', "+(o.cap!==null&&o.vol>o.cap?'. 다만", "+(o.cap!==null&&o.vol>=o.cap?'. 다만"],
  ['process-yield-loss', 'Math.round(n*Math.round(cost*100)/100)', 'Math.round(n*cost)'],
  ['process-yield-loss', '(x.in*T.t+999)/1000', '(x.in*T.t)/1000'],
  ['milestone-buffer-monitor', "r.left<0?'over'", "r.left<=0?'over'"],
  ['milestone-buffer-monitor', "||r.warnAt>=r.dangerAt)", ')'],
  ['inventory-turnover-safety-stock', 'v.lt*v.sd*v.sd', 'v.sd*v.sd'],
  ['inventory-turnover-safety-stock', 'v*1e-15', 'v*1e-12'],
];
const files = readdirSync(new URL('../curated/', import.meta.url)).map((f) => f.replace('.html', ''));
const uncovered = files.filter((s) => !M.some((m) => m[0] === s));
let caught = 0;
for (const [slug, from, to] of M) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`${slug}.test.mjs`, import.meta.url))],
    { env: { ...process.env, MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }, encoding: 'utf8' });
  // 바꿀 식을 못 찾은 것은 검출이 아니다
  const missing = r.stdout.includes('바꿀 식이');
  const ok = r.status !== 0 && !missing && /AssertionError|ERR_ASSERTION/.test(r.stdout);
  if (ok) caught++;
  console.log(`${ok ? '검출' : missing ? '식 없음' : '놓침'}  ${slug}: ${from.slice(0, 50)}`);
}
console.log(`${caught}/${M.length} 검출, 변이가 없는 화면 ${uncovered.length}개 ${uncovered.join(', ')}`);
process.exit(caught === M.length && M.length > 0 && !uncovered.length ? 0 : 1);
