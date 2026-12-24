// 화면마다 계산을 한 곳씩 틀리게 바꿔(파일은 그대로 두고 메모리에서) 그 화면의 테스트가 실패하는지 본다.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['services-output-index-by-industry', 'data[k][i] * d.weight)) / W_SUM', 'data[k][i])) / IND.length', '가중평균 → 단순평균'],
  ['services-output-index-by-industry', "if (p.e) return;", "if (p.e) p.v = 0;", '잘못된 입력을 0으로'],
  ['policy-rate-cpi-fx-board', 'const a = V[k][N - 1], b = V[k][N - 1 - back];', 'const a = V[k][N - 1], b = V[k][N - back];', '비교 달 한 칸 밀림'],
  ['policy-rate-cpi-fx-board', "n === 0 ? '오늘'", "n === 0 ? '지남'", '발표 당일을 지남으로'],
  ['fx-turnover-swap-rate-board', 'v * DATA.days[a + i])) / sum(DATA.days.slice(a, b))', 'v)) / (b - a)', '영업일 가중 빠짐'],
  ['fx-turnover-swap-rate-board', '.slice(0, rest)', '.slice(0, 0)', '구성비 끝자리 맞춤 빠짐'],
  ['jobs-prices-household-board', "(d.freq === 'Q' ? 4 : 12)", '(12)', '분기 지표를 12칸 전과 비교'],
  ['jobs-prices-household-board', "d.freq === 'Q' ? st.p / 3 : st.p", 'st.p', '분기 개수 환산 빠짐'],
  ['trade-fx-commodity-board', 'rnd(E[i] - I[i], td)', 'rnd(I[i] - E[i], td)', '수지 부호 뒤집힘'],
  ['trade-fx-commodity-board', '(before > 0 ? rnd(', '(before !== 0 ? rnd(', '음수 분모 증감률 허용'],
  ['balance-of-payments-reserves-board', "k === 'ca' ? sum(ITEMS.map((x) => data[x][i]))", "k === 'ca' ? sum(ITEMS.slice(0, 3).map((x) => data[x][i]))", '이전소득 빠짐'],
  ['balance-of-payments-reserves-board', 'p <= 0 ? ', 'p < 0 ? ', '0에서 흑자로 바뀐 말'],
  ['industrial-output-shipment-inventory-board', 'd.inventory[i] / d.shipment[i]', 'd.shipment[i] / d.inventory[i]', '재고/출하 뒤집힘'],
  ['industrial-output-shipment-inventory-board', "(i < 12 ? NaN : growth(a[i], a[i - 12]))", '(i < 11 ? NaN : growth(a[i], a[i - 11]))', '11개월 전과 비교'],
  ['industrial-output-shipment-inventory-board', 'const GAP = 19;', 'const GAP = 12;', '끝 라벨 간격 좁힘'],
  ['jobs-prices-household-board', 'p.num,b.num,.ind .d.num{white-space:normal}', '', '390px 줄바꿈 규칙 빠짐'],
  ['government-debt-bond-yield-board', 'rnd(d / GDP[i] * 100, 1)', 'rnd(d / GDP[0] * 100, 1)', '첫해 GDP로 나눔'],
  ['government-debt-bond-yield-board', '(RATE[hi][i] - RATE[lo][i]) * 100', '(RATE[lo][i] - RATE[hi][i]) * 100', '금리차 부호 뒤집힘'],
];
const run = (slug, env = {}) => spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: { ...process.env, ...env }, encoding: 'utf8' });
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0, caught = 0;
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { bad++; console.log(`없음  ${s}: 바꿔 볼 계산이 없다`); }
  if (run(s).status !== 0) { bad++; console.log(`실패  ${s}: 바꾸기 전 테스트가 통과하지 않는다`); }
}
for (const [slug, from, to, why] of M) {
  const n = readFileSync(new URL(`../curated/${slug}.html`, import.meta.url), 'utf8').split(from).length - 1;
  if (n !== 1) { bad++; console.log(`오류  ${slug}: 바꿀 식이 ${n}번 나온다 (${why})`); continue; }
  const r = run(slug, { MUTATE_FROM: from, MUTATE_TO: to, MUTATE_SLUG: slug });
  // 문법 오류가 아니라 기대값이 어긋나서 실패해야 검출로 친다
  if (r.status !== 0 && /AssertionError/.test(r.stdout) && !/SyntaxError|ReferenceError/.test(r.stdout)) { caught++; console.log(`검출  ${slug}: ${why}`); } else { bad++; console.log(`놓침  ${slug}: ${why}`); }
}
console.log(`검출 ${caught}/${M.length}, 문제 ${bad}`);
process.exit(bad || !caught ? 1 : 0);
