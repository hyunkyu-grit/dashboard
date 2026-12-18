import * as stylex from '@stylexjs/stylex'
import {Text} from '@astryxdesign/core/Text'
import {NA} from '@/lib/calfmt'
import type {Good} from '@/lib/format'
import {toneColor, toneOf} from '@/src/ui/finance/semantics'

/* 색이 붙은 **수 한 칸** — 화살표도 알약도 없다.
 *
 * [OWNER 2026-11-23] 「Use colour (red/green) only for direction … "-" is the only
 * separator … no arrows」.
 *
 * ★★★ **색은 «글자»에 입힌다** [OWNER 2026-12-01 09:27 · `docs/OWNER_RULES.md` §2.1 ·
 *   2026-12-02 1.1 에서 다시 못 박음]. 「change values are coloured — favourable green,
 *   unfavourable red … this replaces the 2026-11-05 "no coloured text" rule」.
 *
 * ⚠ **이 파일은 2026-11-30 에 반대로 갔다가 돌아왔다.** 그 판은 [OWNER 2026-11-30]
 *   「no coloured text — colour lives in the cell tint」를 따라 색을 **바탕 틴트**로
 *   옮겼다. 그 지시는 **하루 뒤 09:27 에 뒤집혔고**(§2.1) CALENDAR 만 옛 규칙에 남아
 *   있었다 — 실측 2026-12-02: 세 탭의 **물든 글자 0** · 물든 칸 17·15·19.
 *   ⇒ **§2.1 이 더 늦다.** 바탕 틴트는 **행렬(열지도)에만** 남는다
 *     (`fx/_MonthlyChange.tsx` 의 `mode === 'heat'` 한 자리 · `TONE_TINT`).
 *
 * ★★★ **글자색이 «먹는다»는 것을 재서 확인했다.** 2026-11-24 에 「`Text` 에 `xstyle` 로
 *   색을 주면 `.astryx-text` 에 밀려 rgb(71,71,71) 이 된다」는 실측이 있었고 그것이
 *   바탕으로 옮긴 두 까닭 중 하나였다. 지금은 **안 밀린다** — 같은 손(`ChgCell.tsx` 의
 *   동적 StyleX `ink.v(toneColor(...))`)을 쓰는 `curve/rates` 에서 **물든 글자 14**를
 *   브라우저로 셌다(2026-12-02). ⇒ 두 번째 길을 내지 않고 **그 손을 그대로 쓴다.**
 * ★ 판정은 `lib/format.ts::toneOf` 하나다(두 번째 판본을 짓지 않는다).
 * ★ 글자는 **부르는 쪽이 짓는다** — `lib/calendar.ts::cellText` 가 `n/a` 와 `0` 을 정한다.
 *
 * ⚠ 대비: `#2f7d33` 초록이 흰 카드에서 **5.12** · 바탕에서 **4.53**(`tools/contrast_grid.py`
 *   게이트 4칸). 2026-11-30 에 이 색을 걷게 만든 「고른 줄 3.45:1」은 **그 표가 없어져**
 *   사라졌다(`docs/SHARED_QUEUE.md` #24 · 2026-12-02 A.2).
 */

/*  ★★★ **날 `style={{…}}` 이 아니라 «동적 StyleX»다** — `astryx-check` 가 `style={{` 를
 *    막고, 줄임 속성은 StyleX 가 조용히 버린다. 낱개 속성 `color` 로 적는다.
 *  ★★★ **`null` 이고 `undefined` 가 아니다** — styleq 는 동적 값이 `undefined` 면 던진다
 *    (`ChgCell.tsx` 와 같은 손 · `docs/SHARED_QUEUE.md` #25 가 그 사고다). */
const ink = stylex.create({
  v: (c: string | null) => ({color: c}),
})

export function ToneNum({
  value,
  good,
  text,
  isMuted,
}: {
  /** 색을 정하는 수. 못 잰 것은 `null` — 0 이 아니다. */
  value: number | null | undefined
  /** 어느 쪽이 **원화 채권 롱에 좋은가**. 안 주면 색이 없다. */
  good?: Good
  /** 찍을 글자. `cellText()` 가 짓는다. */
  text: string
  /** 가정값·꼬리 줄 — 좋/나쁨 색을 **쓰지 않는다**(모르는 것에 색을 입히면 거짓말이다). */
  isMuted?: boolean
}) {
  const tone = isMuted || good == null ? null : toneOf(value, good)
  //   못 잰 값 · `flat` · 가정값은 **안 칠한다**. 「모르는 것에 색을 입히면 거짓말이다」.
  const lit = text !== NA && tone != null && tone !== 'flat'
  return (
    <Text
      type="supporting"
      color={isMuted || text === NA ? 'secondary' : undefined}
      hasTabularNumbers
      textWrap="nowrap"
      xstyle={lit ? ink.v(toneColor(value, good) ?? null) : null}
    >
      {text}
    </Text>
  )
}
