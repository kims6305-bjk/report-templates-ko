// 화면의 식 하나를 일부러 틀리게 바꾸고 그 화면의 테스트가 실패하는지 본다. 사용법: node tests/mutate.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const M = [
  ['csv-cleanup-preview', "var useMd = md && (!dm || order!=='dmy');", "var useMd = md && (!dm || order==='dmy');"],
  ['csv-cleanup-preview', "if (seen[k]){ removed.push(ri); return; }", "if (seen[k]){ removed.push(ri); }"],
  ['csv-cleanup-preview', `if (risky(v)) v = "'"+v;`, ''],
  ['meeting-action-items', 'if(m<b.getMonth()+1-6)y++;', ''],
  ['meeting-action-items', "/^다다음/.test(w)?14:", "/^다다음/.test(w)?7:"],
  ['excel-mixed-format-cleanup', 'f.charAt(n)>="5"', 'f.charAt(n)>"5"'],
  ['excel-mixed-format-cleanup', 'if(/^-?0\\d/.test(s)) return mk("text","code",s);', ''],
  ['excel-formula-error-helper', "n.name==='SUMIFS'&&n.argc%2===0", "n.name==='SUMIFS'&&n.argc%2===1"],
  ['excel-formula-error-helper', "t:',FALSE',why", "t:',TRUE',why"],
  ['table-join-duplicate-preview', 'if(a&&b)inner+=a*b;', 'if(a&&b)inner+=Math.max(a,b);'],
  ['table-join-duplicate-preview', "if(k===''){blank.push(i);return}", ''],
  ['document-version-diff', 'if(x.h&&x.h===y.h)return .99;', 'if(x.h)return 0;'],
  ['document-version-diff', 'an:ops[k].a+1,bn:ops[k].b+1,text:b[ops[k].b]});k++;continue;', 'an:ops[k].a+1,bn:ops[k].b+1,text:b[ops[k].b]});k+=2;continue;'],
  ['personal-info-masking-preview', "f.kind==='rrn'?i=>i>=6", "f.kind==='rrn'?i=>i>=7"],
  ['personal-info-masking-preview', "if(n>=0xFF01&&n<=0xFF5E)c=String.fromCharCode(n-0xFEE0);", 'if(0);'],
  ['excel-prompt-step-splitter', 'k:a.k+b.k})}', 'k:a.k})}'],
  ['excel-prompt-step-splitter', 'n:Math.round((b.t-a.t)/864e5)', 'n:Math.round((b.t-a.t)/864e5)+1'],
  ['csv-cleanup-preview', '  loadSample();\n})();', '  render();\n})();'],
  ['meeting-action-items', '  loadSample();\n})();}', '  render();\n})();}'],
  ['meeting-action-items', 'if(state.sample&&!state.edited)', 'if(state.sample)'],
  ['excel-prompt-step-splitter', "'<li><i>'+k.l+'</i>", "'<li><i>'+k.n+'</i>"],
];
const root = fileURLToPath(new URL('..', import.meta.url));
const run = (slug, env = {}) => {
  const clean = { ...process.env };
  delete clean.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', `tests/${slug}.test.mjs`], { cwd: root, encoding: 'utf8', env: { ...clean, ...env } });
  return { code: r.status, out: r.stdout + r.stderr };
};
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
let bad = 0;
for (const s of slugs) {
  if (!M.some((m) => m[0] === s)) { console.log(`없음  ${s}: 바꿔 볼 식이 없다`); bad++; }
  if (run(s).code !== 0) { console.log(`오류  ${s}: 바꾸기 전에도 실패한다`); bad++; }
}
for (const [slug, from, to] of M) {
  const r = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  const applied = !r.out.includes('바꿀 식이 정확히 한 번') && !r.out.includes('SyntaxError');
  const caught = r.code !== 0 && applied && r.out.includes('AssertionError');
  if (!caught) bad++;
  console.log(`${caught ? '검출' : applied ? '놓침' : '오류'}  ${slug}: ${from.slice(0, 60)}`);
}
console.log(`${M.length}건 중 문제 ${bad}건`);
process.exit(bad || !M.length ? 1 : 0);
