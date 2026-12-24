// 화면마다 계산 한 곳을 일부러 틀리게 바꿔, 그 화면의 테스트가 실패하는지 본다.  node tests/mutate.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['stock-market-turnover-cap', 'return (cur-prev)/prev*100;', 'return (cur-prev)/cur*100;', '증감률 분모'],
  ['stock-market-turnover-cap', 'fl[order[k].i]+=1;', 'fl[order[k].i]+=0;', '비중 끝자리 맞춤'],
  ['investor-net-buying', 's+=x.buy[k][i]-x.sell[k][i];', 's+=x.sell[k][i]-x.buy[k][i];', '순매수 부호'],
  ['investor-net-buying', "if(dayNet(\"all\",i,k)>0)days++;", "if(dayNet(\"all\",i,k)>=0)days++;", '순매수일의 0 처리'],
  ['etf-aum-fund-flow', 'from=N-1-k;', 'from=N-k;', '비교 월'],
  ['etf-aum-fund-flow', 'turn:e.aum>0?e.tv/e.aum*100:null', 'turn:e.aum>0?e.aum/e.tv*100:null', '회전율'],
  ['etf-aum-fund-flow', 'pt=o.unitL||o.unitR?30:18', 'pt=18', '단위와 눈금 간격'],
  ['derivatives-open-interest', 'move(o[e]-o[e-1])', 'move(o[e]-o[e+1])', '만기일 증감'],
  ['derivatives-open-interest', 'q.v/p.oi*100>v', 'q.v/p.oi*100>=v', '집중 기준 경계'],
  ['margin-loan-deposit-ratio', 'return r>=S.c2?2', 'return r>S.c2?2', '경고 경계'],
  ['margin-loan-deposit-ratio', 'if(i>a)c[k]++;', 'c[k]++;', '개월 수'],
  ['foreign-bond-maturity-ladder', 'f(bal-net+red)', 'f(bal-net-red)', '기간 초 잔액'],
  ['fund-flow-balance', 'bal=t.flow.map(f=>b+=f)', 'bal=t.flow.map(f=>b-=f)', '설정액 누적'],
  ['fund-flow-balance', "if(s==='')return{e:'빈칸입니다. 0이면 0을 적어 주세요.'};", "if(s==='')return{v:0};", '빈칸을 0으로'],
  ['venture-investment-trend', 'return d.y === last.y && d.q <= last.q;', 'return d.y === last.y;', '누적에 뒤 분기가 섞임'],
  ['venture-investment-trend', '(cur - prev) / prev * 100', '(cur - prev) / cur * 100', '증감률 분모'],
  ['foreign-direct-investment', 'Math.round((cur-prev)*1000/prev)', 'Math.round((cur-prev)*1000/cur)', '전년 대비 분모'],
  ['foreign-direct-investment', 'p=cum?q-q%4:q', 'p=cum?q-3:q', '누적 시작 분기'],
];
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
let missed = 0;
const slugs = readdirSync(here('../curated')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
for (const s of slugs) if (!M.some((m) => m[0] === s)) { missed++; console.log(`없음  ${s}: 바꿔 볼 계산이 없다`); }
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
const run = (slug, extra) => spawnSync(process.execPath, ['--test', here(`./${slug}.test.mjs`)], { env: { ...env, ...extra }, encoding: 'utf8' });
for (const s of slugs) if (run(s, {}).status !== 0) { missed++; console.log(`실패  ${s}: 바꾸기 전부터 테스트가 실패한다`); }
for (const [slug, from, to, what] of M) {
  const n = readFileSync(here(`../curated/${slug}.html`), 'utf8').split(from).length - 1;
  if (n !== 1) { missed++; console.log(`오류  ${slug} (${what}): 바꿀 식이 ${n}번 나온다`); continue; }
  const r = run(slug, { MUTATE_FROM: from, MUTATE_TO: to, MUTATE_SLUG: slug });
  // 계산이 틀려서 난 실패만 검출로 친다(문법 오류로 전부 죽는 것은 제외)
  const caught = r.status !== 0 && /ERR_ASSERTION/.test(r.stdout);
  if (!caught) missed++;
  console.log(`${caught ? '검출' : '놓침'}  ${slug} (${what})`);
}
console.log(`변이 ${M.length}건, 놓침·오류 ${missed}건`);
process.exit(missed ? 1 : 0);
