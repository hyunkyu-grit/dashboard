import * as stylex from '@stylexjs/stylex'

/* SCAN 의 **표 치수** — 한 자리에 적고 이 탭의 표가 전부 이것을 쓴다.
 *
 * ── ⛔ 줄 밀도는 **여기서 못 내린다** — 실측 2026-11-23 ───────────────────────
 * [OWNER] 「Table density target: 20 to 24 px rows, 11 to 12 px text」.
 * 지금 서는 것은 **줄 30px · 글자 14px** 이고, 이 레인에서는 **못 바꾼다.** 세 길을 다 재 봤다:
 *
 *   ① `density` 프롭 — `'compact' | 'balanced' | 'spacious'` 셋뿐이고 이미 바닥인
 *      `compact` 를 쓴다(`@astryxdesign/core/src/Table/Table.tsx:54`).
 *   ② 물려받는 변수 — `compact` 칸이 `paddingBlock: var(--spacing-1)` ·
 *      `fontSize: var(--text-body-size)` 라(`TableCell.tsx:70-76`) 표 그릇에서 그 둘을
 *      다시 정의하면 닿을 것처럼 보인다. **안 된다** — `stylex.create` 에 `--` 로 시작하는
 *      열쇠를 넣으면 이 판(0.19.1)의 변환이 그 묶음을 통째로 **안 컴파일한다**(렌더된
 *      마크업에 `_density__DENSE.table` 이라는 **디버그 이름**이 그대로 섰다).
 *   ③ 자손 고르개 — StyleX 에 없다. `xstyle` 는 `<table>` 한 칸에만 붙는다.
 *
 * ⇒ **공유 단계 1순위**이고 그때까지는 30px 이다. 그 대가는 산수로 적는다:
 *     1440×810 에서 보드 몸통이 575px · 25줄 + 머리줄이 **779px** ⇒ 204px 이 상자 안에서
 *     구른다. 들어가려면 줄이 **21.8px** 이어야 한다. 1920×1080 은 845px 라 **든다**(780px).
 *   [OWNER D3] 의 「1920 에서 가족 머리줄 다섯」도 같은 까닭에 **미룬다** — 30px 이면
 *   머리줄까지 929px 라 1920 에서도 84px 넘친다. 가족 이름은 두 창 다 **첫 줄 첫 칸**에 선다.
 *
 * ⛔ **말줄임으로 줄을 맞추지 않는다.** `textOverflow="truncate"` 는 `guards/no-ellipsis`
 *   가 글자 자체를 막고 캐논도 금지다 ⇒ 접힘은 **잰 `pixel()` 열 폭**으로 막는다.
 */
export const DENSE = stylex.create({
  /*  표가 **제 폭만 쓴다** — 카드가 넓다고 열을 늘이지 않는다(`src/ui/data/fit.ts` 와 같은
      값·같은 까닭). SCAN 이 제 사본을 드는 것은 그 파일이 공유라 이 레인이 못 고쳐서다. */
  table: {width: 'fit-content', maxWidth: '100%'},
  /*  표가 **제 키를 지킨다** — 줄어들며 자르지 않는다. 까닭은 `src/ui/data/fit.ts::noShrink`
      머리에 있다(플렉스 자식이 `overflow:hidden` 이라 제 내용보다 작아지며 **닿을 길 없는**
      아래 토막을 만든다). 실측 2026-11-23 MR 보드가 그 모양이었다. */
  noShrink: {flexShrink: 0},
})
