/* 공통 화면 뼈대. 빌드할 때 한 번만 쓰고, 저장 파일은 이 결과를 그대로 재사용한다. */
'use strict';
const { html } = require('./core.js');

module.exports = (T) => String(html`
<header class="topbar">
<p class="kind">${T.name}</p>
<p class="privacy">입력한 자료는 이 파일 안에서만 계산되고 밖으로 나가지 않습니다.</p>
<div class="actions">
<button type="button" id="save-html" data-testid="save-html" class="primary">내용 담아 HTML로 저장</button>
<button type="button" id="export-csv" data-testid="export-csv">CSV 내보내기</button>
<button type="button" id="print" data-testid="print">인쇄</button>
<button type="button" id="reset" data-testid="reset">샘플로 되돌리기</button>
</div>
<p class="live" id="status" role="status" data-testid="status"></p>
</header>
<div class="layout">
<div class="panel">
<details id="paste-box" open>
<summary id="paste-toggle">1. 표 붙여넣기</summary>
<p class="help" id="paste-help">${T.guide}</p>
<label for="paste">엑셀에서 복사한 표</label>
<textarea id="paste" data-testid="paste" rows="7" wrap="off" spellcheck="false" autocomplete="off" aria-describedby="paste-help error" placeholder="여기를 누르고 Ctrl+V (맥은 ⌘V)"></textarea>
<div class="row"><button type="button" id="apply" data-testid="apply" class="primary">표 적용</button>
<label class="file" for="file">CSV 파일 열기</label><input type="file" id="file" data-testid="file" accept=".csv,.tsv,.txt,text/csv"></div>
</details>
<div id="error" data-testid="error" class="error" role="alert" hidden></div>
<section>
<h2>2. 제목과 단위</h2>
<label for="title">제목</label><input id="title" data-testid="title" type="text" autocomplete="off">
<div class="pair"><div><label for="unit">단위</label><input id="unit" data-testid="unit" type="text" autocomplete="off" placeholder="예: 백만원"></div>
<div><label for="asOf">기준일</label><input id="asOf" data-testid="as-of" type="date" max="9999-12-31"></div></div>
${T.inputLabel ? html`<label for="input">${T.inputLabel}</label><input id="input" data-testid="opening" type="text" inputmode="text" autocomplete="off" placeholder="예: 1,200">` : ''}
<label for="source">출처</label><input id="source" data-testid="source" type="text" autocomplete="off">
<label for="desc">설명</label><textarea id="desc" data-testid="desc" rows="3"></textarea>
</section>
</div>
<main class="sheet">
<svg class="defs" width="0" height="0" aria-hidden="true"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="h-bg" width="6" height="6"/><rect class="h-fg" width="4" height="6"/></pattern></defs></svg>
<p class="sample" id="sample-badge" data-testid="sample-badge" hidden><b>가상 데이터</b> 모양을 보여 주는 샘플입니다. 내 표를 적용하면 이 표시가 사라집니다.</p>
<h1 id="out-title" data-testid="out-title"></h1>
<p class="meta" id="out-meta" data-testid="out-meta"></p>
<p class="desc" id="out-desc" data-testid="out-desc"></p>
<div id="summary" data-testid="summary"></div>
${T.view ? html`<p class="view"><label for="view">${T.view}</label> <select id="view" data-testid="view"></select></p>` : ''}
<div id="chart" data-testid="chart" class="chart"></div>
<div id="table" data-testid="table" class="table" role="region" aria-label="표. 좌우로 넘겨 볼 수 있습니다." tabindex="0"></div>
<ul id="notes" data-testid="notes" class="notes"></ul>
</main>
</div>
`);
