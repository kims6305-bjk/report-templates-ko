// 화면마다 계산을 일부러 틀리게 바꿔 그 화면의 테스트가 실패하는지 본다. 하나라도 못 잡으면 종료 코드 1
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['port-air-cargo-trend', '(cur-prev)/prev*1000', '(cur-prev)/cur*1000'],
  ['port-air-cargo-trend', 'return N>12?s[LAST-12]:null', 'return N>12?s[LAST-11]:null'],
  ['freight-index-port-volume', 'sum(v.slice(ML - CUM + 1))', 'sum(v.slice(ML - CUM))'],
  ['freight-index-port-volume', 't + (4 - (d.getUTCDay() || 7)) * DAY', 't + (1 - (d.getUTCDay() || 7)) * DAY'],
  ['transit-ridership-by-mode', 't += m.trend[L]*m[key];', 't += m[key];'],
  ['inland-depot-throughput', 'sum(a.map(function(x){return x.capacity;}))*100', 'sum(a.map(function(x){return x.capacity;}))*50'],
  ['inland-depot-throughput', 'o=v>st.th,n=esc(x.name)', 'o=v>=st.th,n=esc(x.name)'],
  ['air-route-passenger-cargo', 'var d=(a-b)/b*100', 'var d=(a-b)/a*100'],
  ['air-route-passenger-cargo', '/^\\d{1,3}(,\\d{3})+(\\.\\d+)?$/.test(raw)', '/,/.test(raw)'],
  ['transport-revenue-by-industry', 'r*10000/v', 'r*1000/v'],
  ['transport-revenue-by-industry', 'lag=LONG;draw()', 'lag=1;draw()'],
  ['rail-freight-by-commodity', 'ev=T-rows.reduce((s,o)=>s+o.v,0)', 'ev=T'],
  ['rail-freight-by-commodity', 'D.con[i]*1000/D.trn[i]', 'D.con[i]*100/D.trn[i]'],
  ['parcel-mail-volume', 'avg = total / 12', 'avg = total / 11'],
  ['parcel-mail-volume', 'last ? last[11] : null', 'last ? last[0] : null'],
  ['inland-depot-throughput', 'pt=34', 'pt=18'],
  ['parcel-mail-volume', "2025: '1.29 10.6'", "2025: '1.29 10.5'"],
  ['city-bus-headway', 'h:r1((PK*p+OFF*o)/(PK+OFF))', 'h:r1((p+o)/2)'],
  ['city-bus-headway', 'lb=sum(B.slice(from))', 'lb=sum(B.slice(from+1))'],
];
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0;
for (const s of slugs) if (!M.some((m) => m[0] === s)) { console.log('변이 없음', s); bad++; }
const run = (slug, env) => spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: { ...process.env, ...env }, encoding: 'utf8' });
for (const slug of new Set(M.map((m) => m[0]))) {
  const r = run(slug, {});
  if (r.status !== 0 || !/# pass [1-9]/.test(r.stdout)) { console.log('원본 테스트가 통과하지 않음', slug); bad++; }
}
for (const [slug, from, to] of M) {
  const n = readFileSync(new URL(`../curated/${slug}.html`, import.meta.url), 'utf8').split(from).length - 1;
  if (n !== 1) { console.log(`바꿀 식이 ${n}번 나옴`, slug, from); bad++; continue; }
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 계산이 달라져 단언이 깨진 것만 검출로 친다
  const ok = r.status !== 0 && /ERR_ASSERTION/.test(r.stdout);
  console.log(ok ? '검출' : '놓침', slug, from);
  if (!ok) bad++;
}
console.log(`변이 ${M.length}건, 문제 ${bad}건`);
process.exit(bad ? 1 : 0);
