// 화면마다 계산을 일부러 틀리게 바꾸고, 그 화면의 테스트가 실패하는지 본다. node tests/mutate.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['elderly-pension-recipients', 'return v / D.population[i] * 100;', 'return v / D.youth[i] * 100;'],
  ['elderly-pension-recipients', 'r1(q.share) > r1(r.share)', 'r1(q.share) >= r1(r.share)'],
  ['rd-patent-trend', '(cur - prev) / prev * 100, 1), 1', '(cur - prev) / cur * 100, 1), 1'],
  ['rd-patent-trend', 'v / D.gdp[i] * 100', 'v / D.gdp[0] * 100'],
  ['local-finance-self-reliance', 'own=tax+r.own[L]-sum(r.tax)', 'own=tax+r.own[L]'],
  ['local-finance-self-reliance', 'v*(1+acqPct/100)', 'v*(1-acqPct/100)'],
  ['insurance-loss-ratio', "tot(k, 'c', i) / tot(k, 'e', i)", "tot(k, 'c', i) / tot(k, 'p', i)"],
  ['insurance-loss-ratio', 'cr = r1(lr + er)', 'cr = r1(lr - er)'],
  ['self-employed-industry-age', 'v*f[0]/f[1]', 'v*c.h/c.n'],
  ['self-employed-industry-age', 'return c.ages[a]/c.n*100', 'return c.ages[a]/c.h*100'],
  ['insurer-solvency-asset-mix', 'ratio=o=>o.av/o.rq*100', 'ratio=o=>o.rq/o.av*100'],
  ['insurer-solvency-asset-mix', '?Math.floor(x*10)/10:r1(x)', '?r1(x):r1(x)'],
  ['labor-union-density', "tot=(k,i)=>rate(sum(k,i),sum('e',i))", "tot=(k,i)=>rate(sum(k,i),sum('c',i))"],
  ['labor-union-density', 'v.iE>0&&v.iM>v.iE', 'v.iE>0&&v.iM>=v.iE'],
  ['child-allowance-parent-benefit', '(n-u-s)*rt.add[0]', 'n*rt.add[0]'],
  ['child-allowance-parent-benefit', 'return r.ext?r.ext.age:r.maxAge', 'return r.maxAge'],
  ['child-allowance-parent-benefit', "(cap?0:(n-u-s)*rt.add[0])+u*rt.add[1]", "(cap?0:(n-u-s)*rt.add[0]+u*rt.add[1])"],
  ['insurance-loss-ratio', "/ tot(k, 'e', i) * 100); // (손해액", "/ tot(k, 'p', i) * 100); // (손해액"],
  ['local-finance-self-reliance', 'Math.max(40,Math.ceil(', 'Math.min(40,Math.ceil('],
  ['child-allowance-parent-benefit', 't.won/12/t.n', 't.won/t.n'],
];
const dir = fileURLToPath(new URL('.', import.meta.url));
// 이 변수가 남아 있으면(빈 값이어도) node가 테스트를 0건 돌리고 성공으로 끝낸다
const { NODE_TEST_CONTEXT: _, ...clean } = process.env;
const run = (slug, env) => spawnSync(process.execPath, ['--test', `${dir}${slug}.test.mjs`], { encoding: 'utf8', env: { ...clean, ...env } });
let miss = 0;
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { console.log('변이 없음  ' + s); miss++; }
  const base = run(s, {}), count = +(/^(?:ℹ|#) pass (\d+)/m.exec(base.stdout)?.[1] ?? 0);
  if (base.status !== 0 || !count) { console.log('원본 테스트부터 실패  ' + s); miss++; }
}
for (const [slug, from, to] of M) {
  const n = readFileSync(new URL(`../curated/${slug}.html`, import.meta.url), 'utf8').split(from).length - 1;
  const r = n === 1 ? run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }) : null;
  const ok = !!r && r.status !== 0 && /AssertionError/.test(r.stdout);
  if (!ok) miss++;
  console.log(`${ok ? '검출' : n === 1 ? '놓침' : `바꿀 식 ${n}회`}  ${slug}  ${from} → ${to}`);
}
console.log(`변이 ${M.length}건, 문제 ${miss}건`);
process.exit(miss || !M.length ? 1 : 0);
