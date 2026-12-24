// 계산 한 곳을 틀리게 바꿨을 때 그 화면의 테스트가 실패하는지 본다. 하나라도 통과하면 종료 코드 1.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['farm-wholesale-price-trend', 'ago=it.p[it.p.length-13]', 'ago=it.p[0]'],
  ['farm-wholesale-price-trend', 'return (a/b-1)*100;', 'return (a/b-1)*101;'],
  ['retail-sales-consumer-sentiment', 'R.idx[q - 12]', 'R.idx[q - 11]'],
  ['retail-sales-consumer-sentiment', '(vals[i] - base) * dir > 0', '(vals[i] - base) * dir >= 0'],
  ['living-cost-fresh-food-index', '/(W()*life(i-12))*100', '/(W()*life(i))*100'],
  ['living-cost-fresh-food-index', "S.gap>0?'높습니다':'낮습니다'", "S.gap<9?'높습니다':'낮습니다'"],
  ['producer-price-index-contribution', '(s[t]-s[t-12])/den', '(s[t]-s[t-1])/den'],
  ['producer-price-index-contribution', 'S.d.weights[+g]=p.v', 'S.d.weights[+g]=p.v+1'],
  ['import-price-currency-effect', 'v*FX[t]/100', 'v*FX[t]/101'],
  ['import-price-currency-effect', 'f1=+(w1-c1).toFixed(1)', 'f1=+(w1+c1).toFixed(1)'],
  ['import-price-currency-effect', '.sub,.note{white-space:normal;', '.sub,.note{'],
  ['import-price-currency-effect', 'lb=b[n-1]', 'lb=a[n-1]'],
  ['import-price-currency-effect', 'ya=mid+up*GAP/2', 'ya=mid'],
  ['utility-service-inflation', 'return s>0?W(x)*R(x,t)/s:null', 'return s>0?W(x)*R(x,t)/(s+1):null'],
  ['utility-service-inflation', 'rd(rd(p,1)-rd(s,1),1)', 'rd(rd(s,1)-rd(p,1),1)'],
  ['farm-retail-price-gap', '(c-p)/p*100', '(c-p)/c*100'],
  ['farm-retail-price-gap', 'v<MIN||v>MAX', 'v>MAX'],
  ['livestock-feed-price-trend', 'tenth(a-b,b)', 'tenth(a-b,a)'],
  ['livestock-feed-price-trend', 'Math.round(s/NF+1e-9)', 'Math.round(s/4+1e-9)'],
];
const count = (slug, from) => readFileSync(new URL(`../curated/${slug}.html`, import.meta.url), 'utf8').split(from).length - 1;
const run = (slug, from, to) => new Promise((done) => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  if (from) Object.assign(env, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const p = spawn(process.execPath, ['--test', '--test-timeout=20000', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env, stdio: 'ignore' });
  p.on('close', (code) => done(code));
});
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0;
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { console.log('변이 없음', s); bad++; }
  if (await run(s) !== 0) { console.log('원본이 이미 실패', s); bad++; }  // 원본이 실패하면 검출은 뜻이 없다
}
for (let i = 0; i < M.length; i += 4) {
  await Promise.all(M.slice(i, i + 4).map(async ([s, from, to]) => {
    const n = count(s, from);
    const ok = n === 1 && (await run(s, from, to)) !== 0;
    if (!ok) bad++;
    console.log(ok ? '검출' : n === 1 ? '놓침' : `식이 ${n}번 나옴`, s, '|', from, '→', to);
  }));
}
console.log(`변이 ${M.length}건, 문제 ${bad}건`);
process.exit(bad || !M.length ? 1 : 0);
