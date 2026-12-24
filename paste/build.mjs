// paste.js를 통계 화면마다 넣는다. 화면 안의 PASTE(표 정의)는 그 화면에서 고친다. 사용: node paste/build.mjs [html 파일...]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const at = (p) => new URL(p, import.meta.url);
const START = '/* 붙여넣기 시작. paste/paste.js에서 넣은 부분이라 여기서 고치지 않는다 */\n', END = '/* 붙여넣기 끝 */';
export function engine() {
  const core = readFileSync(at('../templates/src/core.js'), 'utf8');
  const cut = (a, b) => { const i = core.indexOf(a), j = core.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`core.js에서 "${a}"를 찾지 못했습니다`); return core.slice(i, j); };
  // 공용 템플릿과 같은 숫자·표 해석 코드를 쓴다.
  const shared = cut('const MAX =', '/** 0.1+0.2') + cut('const normalizeText', 'function errorText');
  const js = readFileSync(at('paste.js'), 'utf8').replace('/*CORE*/', () => shared.trim());
  if (/<\/script|<!--/i.test(js)) throw new Error('스크립트 안에 </script 또는 <!-- 가 있습니다');
  return js;
}
export function inject(html, js = engine()) {
  // 저장본은 이 스크립트가 도는 순간의 문서로 만든다. 뒤에 스크립트가 더 있으면 저장본에서 빠진다.
  if (html.slice(html.indexOf('/* PASTE 끝 */')).split('</script>').slice(1).join('').replace(/<\/(body|html)>|\s/g, '')) throw new Error('DATA가 든 스크립트 뒤에 다른 요소가 있습니다. 스크립트를 하나로 합치세요');
  const s = html.indexOf(START), e = html.indexOf(END);
  if (s < 0 && e < 0) {
    if (html.split('/* PASTE 끝 */').length !== 2) throw new Error('/* PASTE 끝 */ 표시가 하나 있어야 합니다');
    return html.replace('/* PASTE 끝 */', () => '/* PASTE 끝 */\n' + START + js + END);
  }
  if (s < 0 || e < s) throw new Error('붙여넣기 표시가 깨졌습니다');
  const mine = /\}\)\(DATA, PASTE, (.*)\);\n$/.exec(html.slice(s, e));
  if (!mine || mine[1] !== 'null') throw new Error('자료를 담아 저장한 화면에는 쓰지 않습니다');
  return html.slice(0, s) + START + js + html.slice(e);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(at('../examples')).flatMap((g) => readdirSync(at(`../examples/${g}/curated`)).filter((f) => f.endsWith('.html')).map((f) => at(`../examples/${g}/curated/${f}`)))
    .filter((f) => readFileSync(f, 'utf8').includes('/* PASTE 끝 */'));
  const js = engine();
  for (const f of files) writeFileSync(f, inject(readFileSync(f, 'utf8'), js));
  console.log(`붙여넣기 부품: 화면 ${files.length}개, ${(js.length / 1024).toFixed(0)}K`);
}
