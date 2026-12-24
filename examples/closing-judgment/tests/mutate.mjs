// 화면마다 계산 한 곳을 틀리게 바꾸고 그 화면의 테스트가 실패하는지 본다.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['ecl-aging-allowance', 'var diff = ok && !p.e ? total - p.v : null;', 'var diff = ok && !p.e ? total + p.v : null;'],
  ['consolidation-package-tracker', 'return diff(base,r.d)>3;', 'return diff(base,r.d)>=3;'],
  ['intercompany-elimination-preview', 'nciNI:niN - upN', 'nciNI:niN + upN'],
  ['equity-rollforward-oci', 'var calc=sumOr([open,move]);', 'var calc=sumOr([open]);'],
  ['provision-contingency-check', 'r.amt=(a.v+b.v)/2;', 'r.amt=b.v;'],
  ['provision-contingency-check', 'r.amt=d.v;r.adj=true;', 'r.adj=true;'],
  ['current-noncurrent-classification', 'if(e>=x.lim){', 'if(e>x.lim){'],
  ['cash-equivalents-restricted-deposits', 'j.okM=M<=j.L;', 'j.okM=M<j.L;'],
  ['noncash-transactions-disclosure', "r.net=(x.dir==='in'?r.cf:-r.cf)+r.got;", "r.net=(x.dir==='in'?r.cf:-r.cf);"],
];
const dir = fileURLToPath(new URL('.', import.meta.url));
const run = (slug, env = {}) => {
  const e = { ...process.env, ...env }; delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', `${dir}${slug}.test.mjs`], { env: e, encoding: 'utf8' });
  const n = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? 0);
  return { code: r.status, pass: n('pass'), fail: n('fail'), out: r.stdout };
};
let bad = 0;
for (const [slug, from, to] of M) {
  const a = run(slug), b = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 바꿀 식을 못 찾아 전부 깨진 것은 검출이 아니다
  const ok = a.code === 0 && a.pass > 0 && b.fail > 0 && !b.out.includes('바꿀 식이');
  if (!ok) bad++;
  console.log(`${ok ? '검출' : '놓침'} ${slug} (원본 통과 ${a.pass}, 변이 실패 ${b.fail}/${b.pass + b.fail})`);
}
const missing = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => !M.some(([s]) => f === s + '.html'));
if (missing.length) { bad++; console.log('변이가 없는 화면: ' + missing.join(', ')); }
console.log(`${M.length}건 중 문제 ${bad}건`);
process.exit(bad ? 1 : 0);
