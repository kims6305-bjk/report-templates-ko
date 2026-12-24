// 화면마다 계산을 일부러 틀리게 바꿔 테스트가 잡는지 본다. 파일은 고치지 않고 dom.mjs가 읽을 때만 바꾼다.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';

const CASES = [
  ['ev-registration-share', 'net:now[EV]-was[EV]', 'net:now[EV]+was[EV]'],
  ['ev-registration-share', 'share:total?now[EV]/total*100', 'share:total?now[EV]/totalPrev*100'],
  ['hospitality-output-jobs', 'r.index[t]*r.weight))/sum(G.map(r=>r.weight))', 'r.index[t]))/G.length'],
  ['hospitality-output-jobs', 'if(k<=QS[t])s=i', 'if(k<QS[t])s=i'],
  ['hospitality-output-jobs', 'ny>y0-12&&ny<y0+4?ny-5:y0', 'y0'],
  ['hospitality-output-jobs', '-[24]$/', '-[1-4]$/'],
  ['fishery-production-by-species', "DATA.virtual!==false&&DATA.status==='해당 없음'", "DATA.status==='해당 없음'"],
  ['fishery-production-by-species', 'total(k,L)/total(-1,L)*100', 'val(k,"catch",L)/total(-1,L)*100'],
  ['fishery-production-by-species', "val(k,'catch',t)+val(k,'farm',t)", "val(k,'catch',t)"],
  ['library-reading-indicators', 'if(v<=y)s=i', 'if(v<y)s=i'],
  ['library-reading-indicators', "per:div(s('hold'),pop)", "per:div(s('loan'),pop)"],
  ['taxi-demand-supply-gap', 'vacant[d][i]*S.rate;', 'vacant[d][i]*2;'],
  ['taxi-demand-supply-gap', '/^\\d+(\\.\\d+)?$/.test(t)?Number(t):NaN', 'parseFloat(t)'],
  ['fire-incident-log', 'leap(S.y)?29:28', 'leap(S.y)?28:28'],
  ['fire-incident-log', '(c-p)/p*100', '(c-p)/c*100'],
  ['traffic-fatality-trend', 'a?tot(r,1,y)/a*100:null', 'tot(r,1,y)/a*100'],
  ['traffic-fatality-trend', 'Math.max(Y0,y-SPAN+1)', 'Math.max(Y0,y-SPAN+2)'],
  ['film-show-attendance', 'Math.round((a-b)*1000/b)', 'Math.round((a-b)*1000/a)'],
  ['film-show-attendance', 'b=sum(months(k,y-1,n))', 'b=sum(months(k,y-1))'],
];

const run = (slug, env = {}) => spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`${slug}.test.mjs`, import.meta.url))], { encoding: 'utf8', env: { ...process.env, ...env } });
let missed = 0;
for (const slug of new Set(CASES.map((c) => c[0]))) {
  const r = run(slug);
  if (r.status !== 0 || !/^# pass [1-9]/m.test(r.stdout)) { missed++; console.log(`원본 실패 ${slug}`); }
}
for (const [slug, from, to] of CASES) {
  const count = readFileSync(curated(slug), 'utf8').split(from).length - 1;
  if (count !== 1) { missed++; console.log(`적용 불가(${count}번 나옴) ${slug}: ${from}`); continue; }
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const caught = r.status !== 0 && /ERR_ASSERTION/.test(r.stdout);
  if (!caught) missed++;
  console.log(`${caught ? '검출' : '놓침'} ${slug}: ${from} → ${to}`);
}
console.log(`변이 ${CASES.length}건, 문제 ${missed}건`);
process.exit(missed || !CASES.length ? 1 : 0);
