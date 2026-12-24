// 화면마다 계산 한 곳(이상)을 일부러 틀리게 바꾸고 그 화면의 테스트가 실패하는지 본다.
// 파일은 고치지 않는다. dom.mjs의 open()이 읽은 HTML에만 적용한다.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const M = [
  ['lease-liability-yearly-split', "var cnt = timing === 'begin' ? n - 1 : n;", 'var cnt = n;'],
  ['lease-liability-yearly-split', 'var interest = payR - principal;', 'var interest = payR - principal + 1;'],
  ['lease-liability-yearly-split', 'render(readInputs());   // 첫 화면부터 샘플 결과를 보여 준다', ''],
  ['depreciation-disposal-gain', "y=\"'+ly.toFixed(1)", "y=\"'+(y(hitDep) - 7).toFixed(1)"],
  ['depreciation-disposal-gain', 'if (hi < base - UP - PAD || lo > base + DOWN + PAD) return base;', ''],
  ['impairment-indicator-review', '(c>m?', '(c<m?'],
  ['revaluation-model-simulator', 'S=won(a.surplus),r=', 'S=won(A.reduce((q,b)=>q+b.surplus,0)),r='],
  ['value-in-use-dcf', 'var tv=last*(1+g)/(r-g)', 'var tv=last/(r-g)*1.01'],
  ['value-in-use-dcf', 'impaired:gap<0}', 'impaired:gap<=0}'],
  ['borrowing-cost-capitalization', 'const specCap=r1(specInt*activeCount/12);', 'const specCap=r1(specInt);'],
  ['borrowing-cost-capitalization', 'start>=0&&i>=start&&', ''],
  ['fair-value-input-sensitivity', 'return (100+g)/(100+v.g)*((v.r-v.g)/(r-g));', 'return (v.r-v.g)/(r-g);'],
  ['fair-value-input-sensitivity', 'hit=a>t+EPS;', 'hit=a>t;'],
  ['depreciation-disposal-gain', 'gain:a.proceeds - book}', 'gain:a.proceeds - book - 1}'],
  ['depreciation-disposal-gain', 'if (b < addMonths(a, m)) m -= 1;', ''],
  ['fixed-asset-depreciation-ledger', 'raw.push((1 - a) * D[j - 1] + a * D[j]);', 'raw.push(D[j]);'],
  ['fixed-asset-depreciation-ledger', 'var m1 = ((cm - am + 12) % 12) + 1;', 'var m1 = ((cm - am + 11) % 12) + 1;'],
  ['impairment-indicator-review', 'function needTest(asset){ return isAnnual(asset)||material(asset).length>0; }', 'function needTest(asset){ return material(asset).length>0; }'],
  ['impairment-indicator-review', 'return tot?Math.round(got/tot*100):0;', 'return tot?Math.floor(got/tot*100):0;'],
  ['revaluation-model-simulator', 'r.plGain=Math.min(d,L);', 'r.plGain=0;'],
  ['revaluation-model-simulator', 'r.ociDown=Math.min(-d,S);', 'r.ociDown=-d;'],
];

const run = (slug, env = {}) => {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(new URL(`${slug}.test.mjs`, import.meta.url))],
    { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined, ...env } });
  const num = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? -1);
  return { pass: num('pass'), fail: num('fail'), asserted: /ERR_ASSERTION/.test(r.stdout), once: !/정확히 한 번/.test(r.stdout) };
};

let bad = 0;
for (const slug of new Set(M.map((m) => m[0]))) {
  const r = run(slug);
  if (!(r.pass > 0 && r.fail === 0)) { bad++; console.log(`원본이 통과하지 않음: ${slug}`, r); }
}
for (const [slug, from, to] of M) {
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const ok = r.fail > 0 && r.asserted && r.once;
  if (!ok) bad++;
  console.log(`${ok ? '검출' : '놓침'}  ${slug}  ${from.slice(0, 60)}  (실패 ${r.fail}건)`);
}
console.log(`변이 ${M.length}개 중 ${bad ? bad + '개 문제' : '전부 검출'}`);
process.exit(bad || !M.length ? 1 : 0);
