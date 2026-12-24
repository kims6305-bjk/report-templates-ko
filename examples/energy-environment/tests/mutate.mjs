// 화면마다 계산 한 곳을 틀리게 바꿔 그 화면의 테스트가 실패하는지 본다
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['heat-rain-region-compare', 'avgTot=round1(sum(avg))', 'avgTot=round1(mean(annualRain(cur)))'],
  ['heat-rain-region-compare', '{x:cxl+3,', '{x:cxl-1,'],
  ['air-quality-monthly-trend', 'mxY=lb[j].y-15', 'mxY=lb[j].y-5'],
  ['waste-recycling-rate', "indexOf('지정폐기물')>=0", "indexOf('지정폐기물')<0"],
  ['park-visitors-yoy', '(cur-prev)/prev*100', '(cur-prev)/cur*100'],
  ['air-quality-monthly-trend', 'return v>thr;', 'return v>=thr;'],
  ['forest-fire-season-trend', 'fmt(o.area/tot,2)', 'fmt(o.area/sp,2)'],
  ['waste-recycling-rate', ':short>0?', ':gap>0?'],
  ['water-use-leakage-compare', 'd=>d.pop*d.u)', 'd=>d.pop)'],
  ['power-reserve-daily-fuel-price', '/ r.peak * 1000', '/ r.cap * 1000'],
  ['river-bod-algae-season', 'v<=GR[i][1]', 'v<GR[i][1]'],
  ['city-gas-demand-weather-split', 'new Date(ym[j].y,ym[j].m,0)', 'new Date(2023,ym[j].m,0)'],
];
const run = (slug, env) => spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`${slug}.test.mjs`, import.meta.url))], { encoding: 'utf8', env: { ...process.env, ...env } });
let miss = 0;
for (const [slug, from, to] of M) {
  const base = run(slug, {}), r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 바꾸기 전에는 통과하고, 바꾼 뒤에는 "바꿀 식이 없음"이 아닌 기대값 불일치로 실패해야 한다
  const ok = base.status === 0 && r.status !== 0 && !/바꿀 식이/.test(r.stdout) && /ERR_ASSERTION/.test(r.stdout);
  if (!ok) miss++;
  console.log(`${ok ? '검출' : '놓침'}  ${slug}: ${from} → ${to}`);
}
const n = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).length;
console.log(`${M.length - miss}/${M.length} 검출, 화면 ${n}개`);
process.exit(miss || new Set(M.map((m) => m[0])).size !== n ? 1 : 0);
