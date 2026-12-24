# 통계 화면에 "내 자료 넣기" 붙이기

`paste.js`는 모든 통계 화면이 같이 쓰는 부품이다. 화면마다 다른 것은 표와 `DATA`를 서로 바꾸는 `PASTE` 정의뿐이고, 화면 안에서 `DATA` 바로 뒤에 둔다.

```js
const DATA = { ... };
/* DATA 끝 */
const PASTE = {
  tables: [{ id, name, help, head: ['머리글', ...], more: '월' }],
  write: (D) => ({ [id]: [머리글 줄, ...자료 줄] }),
  read(T, H, D) { return 새 DATA; },
};
/* PASTE 끝 */
```

- `head`: 꼭 있어야 하는 열. 열 순서는 상관없다. 개수가 늘고 주는 열(월, 품목)은 `more`에 부르는 이름을 적고 `T.id.more`로 읽는다.
- `T.id.rows[i].get('머리글')`은 칸이다. 칸은 `H.num`, `H.text`, `H.period`, `H.periods`로만 읽는다. 그래야 틀린 칸의 행과 열을 알려 준다.
- 표 전체의 문제는 `T.id.fail('...')`로 알린다.
- `D`는 지금 자료의 사본이다. 표에 없는 설정을 그대로 넘길 때만 쓴다.
- "가상 데이터" 띠처럼 내 자료를 넣으면 사라져야 하는 문구에는 `data-fake`를 붙인다.

`paste.js`나 `templates/src/core.js`를 고치면 `node paste/build.mjs`로 모든 화면에 다시 넣고, `node paste/check.mjs <화면.html>`로 확인한다.
