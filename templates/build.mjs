// src/ → dist/*.html, samples/*.tsv. 외부 패키지 없음.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const read = (f) => readFileSync(new URL(`src/${f}`, import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const C = require('./src/core.js');
const shell = require('./src/shell.js');

export const IDS = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist'];

export function build(id) {
  const T = require(`./src/${id}.js`);
  const js = `\n${read('core.js')}${read(`${id}.js`)}${read('ui.js')}`;
  const css = `\n${read('base.css')}${read(`${id}.css`)}`;
  if (/<\/script|<!--/i.test(js)) throw new Error(`${id}: 스크립트 안에 </script 또는 <!-- 가 있습니다`);
  if (/<\/style/i.test(css)) throw new Error(`${id}: 스타일 안에 </style 이 있습니다`);
  const hash = createHash('sha256').update(js).digest('base64');
  const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  return { html: C.buildPage({ title: T.name, css, js, shell: shell(T), csp, state: null }), tsv: T.sample.text + '\n' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const d of ['dist', 'samples']) mkdirSync(new URL(d, import.meta.url), { recursive: true });
  for (const id of IDS) {
    const { html, tsv } = build(id);
    writeFileSync(new URL(`dist/${id}.html`, import.meta.url), html);
    writeFileSync(new URL(`samples/${id}.tsv`, import.meta.url), tsv);
    console.log(`dist/${id}.html ${(html.length / 1024).toFixed(0)}K, samples/${id}.tsv`);
  }
}
