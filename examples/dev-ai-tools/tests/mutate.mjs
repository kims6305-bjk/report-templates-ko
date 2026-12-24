// 계산 한 곳을 일부러 틀리게 바꾸고, 그 화면의 테스트가 실패하는지 본다. 바꾸지 않았을 때는 통과해야 한다.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const M = [
  ['agent-run-log-scorecard', 's.rate=s.success/s.total', 's.rate=(s.success+s.partial)/s.total'],
  ['agent-run-log-scorecard', 's.avgSec=sum/n', 's.avgSec=sum/s.total'],
  ['answer-evidence-overlap', 'return n/A.size;', 'return n/B.size;'],
  ['answer-evidence-overlap', 'missing.length > 0 || flip', 'missing.length > 0'],
  ['json-schema-error-locator', 'Math.floor((r.checks-r.errors.length)*1000/r.checks)/10', 'Math.round((r.checks-r.errors.length)*1000/r.checks)/10'],
  ['json-schema-error-locator', 'pos.set(p,[ks,ke])', 'pos.has(p)||pos.set(p,[0,1])'],
  ['log-error-spike-finder', '+(a.avg*S.mul).toFixed(9)', 'a.avg*S.mul'],
  ['log-error-spike-finder', "r={t:w-q*MIN,flag:''}", "r={t:w+q*MIN,flag:''}"],
  ['uuid-ulid-decoder', 'GREG=122192928000000000n', 'GREG=122192928000010000n'],
  ['uuid-ulid-decoder', 'o.at=u;', 'o.at=m*10000n;'],
  ['llm-token-cost-statement', 'X.ratio),2)', 'X.ratio),3)'],
  ['llm-token-cost-statement', '(a.n+k/2n)/k', 'a.n/k'],
  ['yaml-toml-converter', 'body.length?e+(eof?0:1)', 'body.length?e+1'],
  ['yaml-toml-converter', 'b<=MAXI&&', 'b<=MAXI+1n&&'],
  ['subnet-port-calculator', 'hosts:s-2', 'hosts:s-1'],
  ['subnet-port-calculator', 'net=ip-ip%s', 'net=ip-ip%(s/2)'],
  ['subnet-port-calculator', "['192.0.0.170',31,", "['192.0.0.170',32,"],
  ['yaml-toml-converter', 'u.getUTCDate()!=1||', ''],
  ['yaml-toml-converter', '+m[5]-off+1', '+m[5]+off+1'],
  ['prompt-template-filler', 'depth<2&&!bad', '!bad'],
  ['prompt-template-filler', 'cnt.get(p.name)||0)+1)});\n  names=Array.from(cnt.keys())', 'cnt.get(p.name)||0)+1)});\n  names=Array.from(cnt.keys()).slice(1)'],
  ['log-timestamp-normalizer', 'out.sec=loc-z.off', 'out.sec=loc+z.off'],
  ['log-timestamp-normalizer', 'return y-x', 'return x-y'],
];
const run = (slug, env = {}) => {
  const e = { ...process.env, ...env }; delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', here(`./${slug}.test.mjs`).pathname], { env: e, encoding: 'utf8' });
  const n = (k) => +(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? 0);
  return { tests: n('tests'), fail: n('fail'), code: r.status };
};
let bad = 0;
const slugs = readdirSync(here('../curated/')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
for (const s of slugs) {
  const base = run(s);
  if (!M.some((m) => m[0] === s) || !base.tests || base.fail) { bad++; console.log('기준 실패', s, base); }
}
for (const [slug, from, to] of M) {
  const c = readFileSync(here(`../curated/${slug}.html`), 'utf8').split(from).length - 1;
  if (c !== 1) { bad++; console.log(`바꿀 곳이 ${c}회`, slug, from); continue; }
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const hit = r.tests > 0 && r.fail > 0 && r.fail < r.tests; // 전부 실패하면 화면이 깨진 것일 수 있어 따로 본다
  if (!hit) bad++;
  console.log(hit ? '검출' : r.fail ? '전부 실패(확인)' : '놓침', slug, `${r.fail}/${r.tests}`, from.slice(0, 50).replace(/\n/g, ' '));
}
console.log(`변이 ${M.length}건, 문제 ${bad}건`);
process.exit(bad || !M.length ? 1 : 0);
