// 화면의 계산을 한 곳씩 틀리게 바꿔 테스트가 실패하는지 본다. node tests/mutate.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';
const M = [
  ['debt-maturity-ladder-repricing', 'd>=0 && m<=addMonths(base,12)', 'd>=0 && m<addMonths(base,12)'],
  ['debt-maturity-ladder-repricing', 'sens: fl*0.01', 'sens: tot*0.01'],
  ['npv-irr-payback-compare', 's += cf[t] / Math.pow(1 + r, t);', 's += cf[t] / Math.pow(1 + r, t + 1);'],
  ['npv-irr-payback-compare', 'at = t - 1 + (-cum) / v', 'at = t + (-cum) / v'],
  ['deposit-maturity-liquidity-coverage', 'if(bal<min.v) min={v:bal,d:d};', 'if(i>4&&bal<min.v) min={v:bal,d:d};'],
  ['deposit-maturity-liquidity-coverage', 'return it.days+90', 'return it.days+9'],
  ['fx-deposit-withdrawal-order', '(2n*BigInt(left)-1n)', '(2n*BigInt(left))'],
  ['fx-deposit-withdrawal-order', 'r.rate=(r.now-r.acq)/r.acq', 'r.rate=(r.value-r.cost)/r.cost'],
  ['fx-monetary-translation-simulator', 'q=Number((2n*a+d)/(2n*d))', 'q=Number(a/d)'],
  ['fx-monetary-translation-simulator', 'liab:(p-a)||0', 'liab:(a-p)||0'],
  ['dividend-buyback-cancellation-effect', 'eps=x.ni/out', 'eps=x.ni/x.float'],
  ['dividend-buyback-cancellation-effect', '(d+b)/x.ni*100', 'd/x.ni*100'],
  ['contract-notice-deadline-planner', 'return w===0||w===6||isHol(d)', 'return w===0||w===6'],
  ['contract-notice-deadline-planner', "r.raw=r.end-r.days-(", "r.raw=r.end-r.days+1-("],
  ['wacc-terminal-value-sensitivity', 'r.kdt=o.kd*(1-o.tax/100)', 'r.kdt=o.kd'],
  ['wacc-terminal-value-sensitivity', 'fcf/((w-g)/100)', 'fcf/(w/100)'],
  ['contract-notice-deadline-planner', "mode:'full'", "mode:'plain'"],
  ['deposit-maturity-liquidity-coverage', '(X(rows.length-1)+bw2+6)', '(X(rows.length-1)+8)'],
  ['fx-monetary-translation-simulator', "if(t.type!=='range') fitLen(t);", ''],
];
// 이 변수가 있으면(빈 값이라도) node --test가 파일을 건너뛴다
const { NODE_TEST_CONTEXT: _skip, ...base } = process.env;
const run = (slug, env = {}) => spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))],
  { env: { ...base, ...env }, encoding: 'utf8' });
const pass = (r) => +(/^(?:ℹ|#) pass (\d+)/m.exec(r.stdout)?.[1] ?? 0);
let miss = 0;
const slugs = readdirSync(new URL('../curated/', import.meta.url)).map((f) => f.replace(/\.html$/, ''));
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { console.log('변이 없음', s); miss++; }
  const r = run(s);
  if (r.status !== 0 || !pass(r)) { console.log('원본이 통과하지 않음', s); miss++; }
}
for (const [slug, from, to] of M) {
  const once = readFileSync(curated(slug), 'utf8').split(from).length === 2; // 못 찾은 변이를 검출로 세지 않는다
  const r = once ? run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }) : null;
  const caught = once && r.status !== 0 && /AssertionError/.test(r.stdout);
  console.log(caught ? '검출' : once ? '놓침' : '바꿀 식 없음', slug, '|', from);
  if (!caught) miss++;
}
console.log(`변이 ${M.length}개 중 문제 ${miss}개`);
process.exit(miss ? 1 : 0);
