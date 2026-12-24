// 화면마다 계산 한 곳 이상을 일부러 틀리게 바꾸고, 그 화면의 테스트가 실패하는지 본다.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';
const MUTANTS = [
  ['life-expectancy-death-causes', '(cur-base)/base*100', '(cur-base)/cur*100'],
  ['life-expectancy-death-causes', 'x.v>d.v', 'x.v>=d.v'],
  ['tuition-scholarship-trend', '(b-a)/a*100', '(b-a)/b*100'],
  ['tuition-scholarship-trend', 'o.pub[i]*DATA.weight.pub', 'o.pub[i]*DATA.weight.pri'],
  ['hospital-beds-workforce', 'd.beds[i]/d.population[i]*1000', 'd.beds[i]/d.population[i]*1001'],
  ['hospital-beds-workforce', '(b-a)/a*100', '(b-a)/b*100'],
  ['mental-health-counseling-rates', "popOf(r,y,m==='centers'?-1:a)", 'popOf(r,y,a)'],
  ['mental-health-counseling-rates', '(c-b)/b*100', '(c-b)/c*100'],
  ['dental-checkup-visits', 'slice(from,to+1)', 'slice(from,to)'],
  ['dental-checkup-visits', 't-s,rate', 't,rate'],
  ['high-school-credit-electives', 'a.jt/a.t*1000', 'a.jt/a.t*990'],
  ['high-school-credit-electives', '(now-prev)/prev*100', '(now-prev)/now*100'],
];
const run = (slug, env = {}) => spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: { ...process.env, ...env }, encoding: 'utf8' });
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0;
for (const slug of slugs) {
  if (!MUTANTS.some((m) => m[0] === slug)) { bad++; console.log(`없음  ${slug}: 변이가 없다`); }
  if (run(slug).status !== 0) { bad++; console.log(`실패  ${slug}: 바꾸기 전부터 테스트가 실패한다`); }
}
for (const [slug, from, to] of MUTANTS) {
  const n = readFileSync(curated(slug), 'utf8').split(from).length - 1;
  if (n !== 1) { bad++; console.log(`오류  ${slug}: '${from}'이 ${n}번 나온다`); continue; }
  const caught = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }).status !== 0;
  if (!caught) bad++;
  console.log(`${caught ? '검출' : '놓침'}  ${slug}: ${from} → ${to}`);
}
console.log(`변이 ${MUTANTS.length}건, 문제 ${bad}건`);
process.exit(bad || !MUTANTS.length ? 1 : 0);
