'use strict';
// 화면마다 계산 한 곳을 틀리게 바꾼 사본을 만들고, 그 화면의 테스트가 실패하는지 본다. curated/는 건드리지 않는다.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const MUT = {
  'carbon-cost-calculator': ['e.v - allocV : ZERO', 'e.v + allocV : ZERO'],
  'health-insurance-reserve-forecast': ['bal += a - b;', 'bal += b - a;'],
  'national-tax-budget-progress': ['Math.round(total/budget*1000)/10', 'Math.round(budget/total*1000)/10'],
  'quarterly-earnings-compare': ['(cur - prev) / prev * 100', '(cur - prev) / cur * 100'],
  'power-mix-reserve-margin': ['(r.supply-r.peak)/r.peak*100', '(r.supply-r.peak)/r.supply*100'],
  'tourism-receipts-breakdown': ['row.rec * 1000 / row.total', 'row.rec * 100 / row.total'],
  'semiconductor-export-trend': ['a.map(x=>x*DATA[p][i])', 'a'],
  'regional-population-jobs-compare': ['r.pop/r.biz:null', 'r.pop/r.emp:null'],
  'health-insurance-reserve-forecast#요율': ['9182, 9182, 9448', '9182, 9182, 9182'],
  'carbon-cost-calculator#최소단위': ['need % BigInt(1000) !== ZERO', 'need % BigInt(1) !== ZERO'],
  'quarterly-earnings-compare#공시일': ["'-08-14'", "'-08-15'"],
};
const run = (slug, dir) => {
  const env = { ...process.env, CURATED_DIR: dir }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(ROOT, 'tests', slug + '.test.js')], { encoding: 'utf8', env });
  const n = k => Number((r.stdout.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] || 0);
  return { status: r.status, pass: n('pass'), fail: n('fail') };
};
let ok = 0;
for (const [key, [a, b]] of Object.entries(MUT)) {
  const slug = key.split('#')[0]; // '#' 뒤는 같은 화면의 다른 변조 이름
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mut-'));
  const h = fs.readFileSync(path.join(ROOT, 'curated', slug + '.html'), 'utf8');
  if (h.split(a).length !== 2) throw new Error(slug + ': 바꿀 곳이 정확히 1곳이 아님');
  const clean = run(slug, path.join(ROOT, 'curated'));
  fs.writeFileSync(path.join(dir, slug + '.html'), h.replace(a, () => b));
  const r = run(slug, dir);
  // 문법 오류로 전부 죽은 것은 인정하지 않는다: 원본 전부 통과 + 사본은 실패와 통과가 섞여야 한다
  const good = clean.fail === 0 && clean.pass > 0 && r.fail > 0 && r.pass > 0;
  if (good) ok++;
  console.log(`${good ? 'OK  ' : 'FAIL'} ${key}: "${a}" → "${b}" | 원본 통과 ${clean.pass} | 변조 실패 ${r.fail}, 통과 ${r.pass}`);
}
console.log(`${ok}/${Object.keys(MUT).length} 검출`);
process.exit(ok === Object.keys(MUT).length ? 0 : 1);
