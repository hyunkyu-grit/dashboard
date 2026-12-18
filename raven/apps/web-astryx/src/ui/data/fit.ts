import * as stylex from '@stylexjs/stylex'

/* 표가 **제 폭만 쓰게** 한다 — 카드가 넓다고 열을 늘이지 않는다.
 *
 * ★★★ 까닭(실측 2026-11-18 · `tools/check_density.py`): Astryx `Table` 은 **제 그릇을 채운다**
 *   (열 기본값이 `proportional`). 그래서 4열짜리 표를 1,872px 카드에 두면 이웃 칸 사이가
 *   **1,483px** 벌어졌다. 「좁은 표를 전폭 카드에 늘여 놓은 것」이 화면이 성겨 보이는
 *   까닭이라고 [OWNER 2026-11-18] 가 짚은 바로 그 자리다.
 *
 * ★ 쓰는 길은 **공식 프롭 `xstyle`** 하나다 — 그 프롭의 문서가 「layout customization
 *   (margins, positioning, sizing)」라 적고, 오너도 「`xstyle`(layout sizing only)」을 허용했다.
 *   부품 속을 덮지 않고 테마 토큰도 안 만든다.
 * ⚠ **열이 전부 `pixel()` 일 때만** 뜻이 있다. `proportional` 이 섞이면 그 열이 최소폭으로
 *   쪼그라든다 — 그때는 이 자를 쓰지 말고 **카드를 좁혀라**(`Grid`/`GridSpan`).
 * ⚠ `maxWidth: '100%'` 는 **상자 안 스크롤**을 지키려는 것이다(오너 결정 2026-11-03
 *   「상자 안 스크롤 유지」) — 내용이 카드보다 넓으면 카드 안에서 구른다.
 */
export const FIT = stylex.create({
  table: {width: 'fit-content', maxWidth: '100%'},
  /*  ★★★ **표가 제 키를 지킨다 — 줄어들며 «자르지» 않는다.** [OWNER 2026-11-23]
   *
   *  까닭(실측 2026-11-23 `flow/recap` @1440×900): Astryx `Table` 의 스크롤 칸은
   *  `overflow-y: hidden` 이고 **플렉스 자식**이다. `overflow: hidden` 은 `min-height: auto`
   *  를 **0 으로 풀어 주므로** 그 칸이 제 내용보다 작게 줄어들며 **아래 71px 을 잘랐다**
   *  (내용 693 ← 상자 622). 가로로만 구르는 칸이라 세로로는 **스크롤바도 안 선다** ⇒
   *  그 71px 은 **닿을 길이 없었다.** 조상도 모른다 — 칸이 스스로 줄어 「넘쳤다」가 위로
   *  올라가지 않는다(그래서 창 자·`INNER_JS`·`CUT_JS` 셋 다 0 을 줬다).
   *
   *  `flexShrink: 0` 이면 칸이 제 키(693)를 지키고, 넘침이 **바로 위 칸**으로 올라간다 —
   *  그 칸은 이미 `overflow-y: auto` 라 **굴러서 닿는다**([OWNER 2026-11-03] 「상자 안
   *  스크롤 유지 · 창만 금지」). 실측으로 확인: 칸 ch693=sh693 · 위 칸 ch610 ← sh693.
   *  ⇒ `useTableRowsVirtualization` 은 **안 쓴다.** 그 자는 구조 플러그인(묶음 머리)과
   *    `renderCell` 이 있으면 **창을 안 내고 전부 그린다**(`astryx component Table`) —
   *    이 표는 둘 다 쓴다. 쓰더라도 세로 스크롤이 안 생긴다.
   *
   *  ⚠ **부르는 쪽이 켠다**(`DenseTable noClip`). 저절로 켜면 `curve/rates`(43px) ·
   *    `curve/credit`(25px) 의 잘림도 같이 풀려 **이 레인 밖 화면이 바뀐다** —
   *    [OWNER 2026-11-23] 「남의 화면은 한 자도 안 바뀌게」. 그 둘은 backlog 다. */
  noShrink: {flexShrink: 0},
})
