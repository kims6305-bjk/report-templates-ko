// 화면마다 계산을 일부러 틀리게 바꿔 그 화면의 테스트가 실패하는지 본다. 파일은 고치지 않는다(환경변수로 읽을 때만 바꾼다).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';
const M = [
  ['bill-default-rate-trend', 'return ex > 0 ? bad / ex : null;', 'return ex > 0 ? ex / bad : null;'],
  ['bill-default-rate-trend', 'if (total(m.ind) !== total(m.reg.map(r => r[0])))', 'if (false)'],
  ['household-debt-loan-rates', 'signed(cd / cPrev * 100, 2)', 'signed(cd / cNow * 100, 2)'],
  ['household-debt-loan-rates', "(d > 0 ? ' 높습니다' : ' 낮습니다')", "' 높습니다'"],
  ['household-debt-loan-rates', 'Y = v => 32 + (y1 - v) / (y1 - y0) * (H - 76)', 'Y = v => 16 + (y1 - v) / (y1 - y0) * (H - 60)'],
  ['small-business-outlook', 'Math.max(300, $(id).clientWidth || 560)', '560'],
  ['payment-method-mix', 'const j = i - span(); return', 'const j = Math.max(0, i - span()); return'],
  ['payment-method-mix', '1 / span()) - 1) * 100', '1) - 1) * 100'],
  ['loan-to-deposit-ratio', 'at(LK, i) / D.deposit[i] * 100', 'D.deposit[i] / at(LK, i) * 100'],
  ['loan-to-deposit-ratio', 'if (!/^(\\d+|\\d{1,3}(,\\d{3})+)(\\.\\d+)?$/.test(t))', 'if (!/^\\d/.test(t))'],
  ['small-business-outlook', 'd.weight * d.index[i]', 'd.index[i] / IND.length'],
  ['small-business-outlook', 'net = stY - clY', 'net = clY - stY'],
  ['bank-delinquency-npl', '/ l / 100 : null', '/ l / 10 : null'],
  ['bank-delinquency-npl', 'return q >= 0 && q < QT.length ? q : -1;', 'return Math.max(0, Math.min(q, QT.length - 1));'],
  ['corporate-funding-spread', 'Math.round((a - b) * 100)', 'Math.round((b - a) * 100)'],
  ['corporate-funding-spread', 'new Date(d.y, d.m, 0)', 'new Date(d.y - 1, d.m, 0)'],
  ['fx-deposit-loan-position', 'net=sub(dep,loan)', 'net=add(dep,loan)'],
  ['fx-deposit-loan-position', 'Math.sign(net[i-1])===Math.sign(n)', '(net[i-1]<0)===(n<0)'],
];
let missed = 0;
for (const [slug, from, to] of M) {
  const file = fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url));
  if (readFileSync(curated(slug), 'utf8').split(from).length !== 2) { missed++; console.log('바꿀 식 없음 ', slug, from); continue; }
  const env = { ...process.env, MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { env, encoding: 'utf8' });
  const n = +(/^# fail (\d+)/m.exec(r.stdout) || [])[1], ran = +(/^# tests (\d+)/m.exec(r.stdout) || [])[1];
  const ok = ran > 0 && n > 0; if (!ok) missed++;
  console.log(ok ? '검출' : '놓침', slug, `(${n}/${ran} 실패)`, from);
}
console.log(`변이 ${M.length}건, 놓침 ${missed}건`);
process.exit(missed ? 1 : 0);
