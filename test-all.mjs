import {spawnSync} from 'node:child_process';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
let total=0,bad=0;
const at=p=>new URL(p,import.meta.url),cat=JSON.parse(readFileSync(at('catalog.json'),'utf8')),paths=new Set(cat.map(c=>c.path));
for(const c of cat){const h=existsSync(at(c.path))?readFileSync(at(c.path),'utf8'):'';
  const e=!h?'파일 없음':!existsSync(at(c.preview))?'미리보기 없음':/<(?:script|link|img|iframe)[^>]+(?:src|href)=["']?https?:|@import|\bfetch\(|XMLHttpRequest|sendBeacon/.test(h)?'외부 요청':!h.includes('가상')?'가상 표시 없음':'';
  if(e){bad++;console.log(c.path,e)}}
for(const d of ['templates/dist',...readdirSync(at('examples')).map(g=>`examples/${g}/curated`)])for(const f of readdirSync(at(d)))if(f.endsWith('.html')&&!paths.has(`${d}/${f}`)){bad++;console.log(d,f,'목록에 없음')}
console.log(`화면 ${cat.length}개 구조 검사, 문제 ${bad}`);
for(const d of ['templates','examples/accounting','examples/tax-payroll','examples/finance-ops','examples/dashboards']){
  const r=spawnSync(process.execPath,['--test','--test-reporter=tap'],{cwd:new URL(d+'/',import.meta.url),encoding:'utf8'});
  const g=k=>Number((r.stdout.match(new RegExp('^# '+k+' (\\d+)','m'))||[])[1]||0);
  const n=g('tests'),f=g('fail');total+=n;if(r.status||f||!n)bad++;
  console.log(`${d}: ${n}건, 실패 ${f}`);if(r.status)console.log(r.stdout.split('\n').filter(l=>/^\s*not ok/.test(l)).join('\n'),r.stderr);
}
console.log(`합계 ${total}건`);process.exit(bad?1:0);
