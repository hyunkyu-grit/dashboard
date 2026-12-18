import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'

/* 세 **열** — ⭐ 매일 보는 화면의 틀 [OWNER 2026-11-20].
 *
 * ── 왜 띠가 아니라 열인가 (실측 2026-11-20) ─────────────────────────────────
 * 띠(`VStack gap={6}` → 격자 → 격자)로 지은 판은 **창은 안 굴렀지만**(문서 높이 900 =
 * 화면 높이) 본문 상자 안에서 굴렀다: `home/now` 는 아래로 **1,436px**, `fx/fx` 는
 * **1,679px** 이 접혀 있었다. 「창에서 스크롤하는거 싫은데」([OWNER 2026-11-09])는
 * 지켜졌는데 **「한 화면에 다 보인다」는 안 지켜진 것**이다 — 띠는 패널을 위에서
 * 아래로 쌓으므로 패널이 일곱을 넘으면 원리상 접힌다.
 * ⇒ 옛 판의 세 열(`flex-[25] · flex-[50] · flex-[25]`)을 **같은 비율로** 되살린다.
 *
 * ── 어떻게 ──────────────────────────────────────────────────────────────────
 * · `HStack` + 곁열 **고정 폭**(`w`) · 넓은 열은 `StackItem size="fill"`.
 *   ★★★ **격자로는 안 된다 — 실측 2026-11-20.** `Grid` 의 줄 트랙은 `auto` 라 **가장 큰
 *   칸의 «내용»이 줄 높이를 정한다**: 격자는 804px 인데 `GridSpan` 이 **1,293px** 로
 *   자라고 그만큼이 본문 상자 스크롤 뒤로 넘어갔다(패널은 하나도 안 줄었다).
 *   `grid-auto-rows: minmax(0, 1fr)` 에 해당하는 프롭이 없고(있는 것은 `rowHeight` 의
 *   **날 px**) 가로 `flex` 는 그 일을 **프롭만으로** 한다 ⇒ `HStack` 이다.
 * · 열은 `VStack height="100%"` 다. 가로 상자의 칸은 키를 **container 에서** 받으므로
 *   그 안의 패널이 `flex: 1 1 auto · min-height: 0` 으로 **제대로 줄어든다**.
 *   넘치는 것은 **패널 몸통**이 구른다(`Panel` 의 규칙 · [OWNER 2026-11-03] 「상자 안
 *   스크롤 유지」). 열 자체는 안 구른다.
 * · 한 열의 패널이 **열 높이를 나눠 가지려면** 호출부가 `StackItem size="fill"` + `Panel fill`
 *   로 준다. 안 감싸면 패널이 제 내용 높이로 서고, 더한 키가 열보다 크면 **열 밖으로 흘러**
 *   아래 패널이 안 보인다(열은 안 구른다).
 *
 * ⚠ `Board`(main + side 둘)를 넓히지 않고 **따로** 둔다. 저쪽은 「판 하나짜리 화면」의
 *   틀이고 「셋은 안 받는다」가 그 부품의 규칙으로 적혀 있다 — 여기서 그 규칙을 바꾸면
 *   두 꼴이 한 부품에 섞인다.
 */
/** 곁열의 폭 — 표 대여섯 열이 **안 잘리는** 폭. 옛 판의 `flex-[25]`(1440 에서 ~348px)와
 *  같은 자리이고 **수는 한 곳에만** 둔다.
 *  ★ 360 에서 **400** 으로 넓혔다(2026-11-20) — 홈의 표가 열을 못 박은 뒤 `32 + 120 +
 *  88×3 = 416px` 를 쓴다(물받이 26 을 더해 442). 360 이면 「%」 열이 카드 밖이었고
 *  430 이면 묶음 머리(`FSW IRS−선물`)가 **잘렸다**(둘 다 실측 2026-11-20). */
export const COL_W = 450

export type Column = {
  key: string
  /** 열 폭. **안 주면 남는 폭을 나눠 받는다** — 그런 열이 하나 이상이어야 한다. */
  w?: number
  /** 이 열이 **제 안에서 구른다**. 접히는 칸(`GroupCard`)은 `Collapsible` 때문에 몸통만
   *  구를 수가 없고(그 부품에 `height` 프롭이 없다), 표 하나가 화면보다 길면 어딘가는
   *  굴러야 한다([OWNER 2026-11-03] 「상자 안 스크롤 유지」 · 창만 금지).
   *  ⚠ **아무 열에나 켜지 마라** — 켜면 그 열은 「다 보인다」를 포기한 것이다. */
  scroll?: boolean
  body: React.ReactNode
}

export function Columns({cols, gap = 3}: {cols: readonly Column[]; gap?: 2 | 3 | 4}) {
  return (
    /*  ⚠ **`wrap` 을 주면 안 된다 — 실측 2026-11-20.** 접는 자는 칸의 «내용 폭»으로
        줄을 가르는데 넓은 열의 내용이 max-content 라 **첫 줄에서 바로 접혀** 열이 한 줄로
        쌓였다(숨은 높이 465 → 2,219px). 안 접으면 넓은 열이 `min-width: 0` 으로 줄어든다.
        데스크 화면은 1440 이상이다. */
    <HStack gap={gap} height="100%" vAlign="stretch">
      {cols.map((c) =>
        c.w == null ? (
          <StackItem key={c.key} size="fill" isScrollable={c.scroll}>
            <VStack gap={gap} height="100%">
              {c.body}
            </VStack>
          </StackItem>
        ) : (
          <StackItem key={c.key} isScrollable={c.scroll}>
            <VStack gap={gap} height="100%" width={c.w}>
              {c.body}
            </VStack>
          </StackItem>
        ),
      )}
    </HStack>
  )
}
