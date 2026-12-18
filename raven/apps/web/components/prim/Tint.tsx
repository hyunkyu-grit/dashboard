/* ── 부품 ④ 틴트 ──────────────────────────────────────────────────────────────
 *
 * 칸 바탕을 칠한다. **자리가 자격을 정한다** — 늘 칠하는 것이 아니다.
 *
 * 2026-11-04 실측: 틴트를 늘 깔았더니 39화면에 **틴트 알약 1,440개**였다
 * (`quotes/feed` 143 · `curve/curve` 126). 한 화면에 백 개가 서면 틴트가 **아무것도
 * 강조하지 않는다.** 코이핀을 재니 자리를 셋으로 가른다(`.claude/rules/frontend.md`):
 *
 *   목록형 표   **민무늬** — 바탕 없음. 색과 글리프만
 *   행렬        **농도 틴트** — 칸을 가장자리까지
 *   순위 알약   **틴트 알약** (`charts/RankPills` 가 이미 그렇다)
 *
 * ⇒ 이 부품은 **`where` 가 `matrix`·`pill` 일 때만 칠한다.** 기본값은 **안 칠하기**다 —
 *   기본값이 「칠하기」였기 때문에 1,440개가 됐다.
 *
 * 축이 둘이고 **색계단이 다르다** — 그래서 한 화면에 같이 서도 안 섞인다:
 *   · **좋/나쁨 틴트** — 변화분의 것. 방향이 `none`/`magnitude` 면 **안 칠한다**.
 *     포지션을 알아야 말할 수 있는 것을 농도로 지어내지 않는다.
 *   · **크기 램프**(`shade`) — 좋/나쁨이 없는 자리의 **단색 농도**(행렬의 레벨 틴트).
 *
 * ⚠ 램프 색을 **클래스로 받지 않는다.** `sr-ramp-3` 같은 이름을 지어내면 그 클래스가
 *   없어도 **아무 오류 없이 안 칠해진다** — 이 리포에서 가장 비싼 고장 모양이다
 *   (「rc 0 · 200 OK · 빈 자료로 완벽하게 조용했다」). 램프는 칸들의 최대 크기를 알아야
 *   계단이 서므로 **`Matrix.tsx::useRamp`/`shade` 가 정본**이고, 거기서 **푼 색**을
 *   `shade` 로 받는다. 색계단을 두 자리에서 짓지 않는다.
 */
import type { ReactNode } from 'react'
import type { Reading } from '@/lib/data'
import { tintClass } from '@/lib/format'
import { asGood, kindOf } from '@/lib/registry'

export type TintWhere = 'list' | 'matrix' | 'pill'

export function Tint({
  children,
  r,
  delta,
  where = 'list',
  shade,
  className = '',
}: {
  children: ReactNode
  /** 방향(좋/나쁨이 있나)을 여기서 읽는다. 램프만 쓸 때는 안 넘겨도 된다. */
  r?: Reading
  delta?: number | null
  /** 어느 자리인가. **`list` 는 안 칠한다** — 그게 기본값이다. */
  where?: TintWhere
  /** 크기 램프에서 **푼 색**(`Matrix.tsx::shade`). 주면 좋/나쁨 틴트 대신 이걸 칠한다. */
  shade?: string
  className?: string
}) {
  const paint = where === 'matrix' || where === 'pill'
  const ramped = paint && shade !== undefined
  let tint = ''
  if (paint && !ramped && r && delta !== null && delta !== undefined) {
    const good = asGood(kindOf(r.id).direction)
    //  `good === 'none'` 이면 `tintClass` 가 빈 문자열을 준다 — 색을 안 지어낸다.
    tint = good === 'none' ? '' : tintClass(delta, good)
  }
  return (
    <span
      className={`${tint} ${className}`.trim()}
      style={ramped ? { backgroundColor: shade } : undefined}
    >
      {children}
    </span>
  )
}
