// 화면마다 계산 한두 곳을 일부러 틀리게 바꾸고, 그 화면의 테스트가 실패하는지 본다.
// 바꾸지 않은 상태에서 먼저 통과해야 하고, 바꿀 식이 정확히 한 번 나와야 한다.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
const M = [
  ['school-age-population-pyramid', 'all[1]*4/5', 'all[1]*3/5'],
  ['school-age-population-pyramid', 'old>0?(now-old)/old*100', 'old>0?(now-old)/now*100'],
  ['school-age-population-pyramid', 'half=(W-mid)/2-pad;', 'pad=6;half=(W-mid)/2-pad;'],
  ['home-price-jeonse-ratio', "y:14,'text-anchor'", "y:60,'text-anchor'"],
  ['home-price-jeonse-ratio', 's+p.index[k]*p.weight', 's+p.index[k]'],
  ['home-price-jeonse-ratio', 'r.jr>=DATA.jeonseWarn', 'r.jr>DATA.jeonseWarn'],
  ['birth-marriage-household-trend', 'surveys.filter(k=>k<=y)', 'surveys.filter(k=>k<y)'],
  ['birth-marriage-household-trend', "(v>0?' 늘었다':' 줄었다')", "' 줄었다'"],
  ['construction-progress-employment', '(cur/prev-1)*100', '(cur/prev)*100'],
  ['construction-progress-employment', 'tot>0?Math.round(v/tot*1000)/10:null', 'Math.round(v/tot*1000)/10'],
  ['housing-orders-unsold-trend', '(p[1]-p[0])/p[0]*1000', '(p[1]-p[0])/p[1]*1000'],
  ['housing-orders-unsold-trend', 't.completionsYtd[1]-t.startsYtd[1];', 't.completionsYtd[0]-t.startsYtd[1];'],
  ['population-projection-dependency', 'dep:r(y+o,w)', 'dep:r(y+o,t)'],
  ['population-projection-dependency', '(DATA.motherBands.length*5)*sc.tfr*5', '(DATA.motherBands.length*5)*sc.tfr'],
  ['multicultural-birth-marriage', 'v[1]/v[0]*100', 'v[1]/(v[0]-v[1])*100'],
  ['multicultural-birth-marriage', '!et&&!ex&&x>t', '!et&&!ex&&x>=t'],
  ['local-extinction-risk-index', 'if(v>=s[1])k=i', 'if(v>s[1])k=i'],
  ['local-extinction-risk-index', 'v.iw+v.ie>v.it', 'v.iw>v.it'],
  ['newlywed-youth-housing-support', 'o.hh=o.young+o.newly', 'o.hh=o.young'],
  ['newlywed-youth-housing-support', 'Math.ceil(mx/50)*50||50', 'Math.ceil(mx/50)*50'],
  ['small-home-rent-burden', 'side=!wide||lx+96<dx', 'side=true'],
  ['newlywed-youth-housing-support', "match(/\\d+/g).pop()", "match(/\\d+/g)[0]"],
  ['small-home-rent-burden', 'r1(o.rent+o.fee)', 'r1(o.rent)'],
  ['small-home-rent-burden', 'Math.round(x*10)>Math.round(S.thr*10)', 'Math.round(x*10)>=Math.round(S.thr*10)'],
];
const root = new URL('../', import.meta.url);
const run = (slug, env = {}) => spawnSync(process.execPath, ['--test', `tests/${slug}.test.mjs`], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } });
const slugs = readdirSync(new URL('curated/', root)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0, hit = 0;
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { console.log('변이 없음  ' + s); bad++; }
  if (run(s).status !== 0) { console.log('원본 실패  ' + s); bad++; }
}
for (const [slug, from, to] of M) {
  const n = readFileSync(new URL(`curated/${slug}.html`, root), 'utf8').split(from).length - 1;
  const caught = n === 1 && run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }).status !== 0;
  if (caught) hit++; else bad++;
  console.log(`${caught ? '검출' : n === 1 ? '놓침' : `식 ${n}회`}  ${slug}  ${from}`);
}
console.log(`변이 ${M.length}개 중 ${hit}개 검출`);
process.exit(bad || !M.length ? 1 : 0);
