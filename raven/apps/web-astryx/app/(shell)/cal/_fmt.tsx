'use client'

import {Text} from '@astryxdesign/core/Text'
import {MISSING, signed} from '@/lib/format'

/* 「직전 N회 대비」 한 칸 — **색도 글리프도 없다.**
 *
 * ★★★ **2026-11-23 부터 CALENDAR 는 이 자를 안 쓴다.** [OWNER 2026-11-23] 가 캘린더의
 *   좋/나쁨 축을 「포지션」에서 **「금리에 주는 압력」**으로 바꿨고(등록: `docs/RULE_CHANGES.md`
 *   2026-11-23), 캘린더 세 탭은 `Delta`(색) 와 `cal/_DivergingBar`(띠)를 쓴다.
 *   ⇒ 지금 이 조각을 부르는 자는 **FIX › 대사**의 표 둘(`admin/data-status/_CalTables.tsx`)
 *     뿐이다. 거기서는 「두 수가 같은가」를 묻고 좋/나쁨을 묻지 않으므로 **색이 없는 것이 맞다.**
 *   ⚠ 아래 머리말은 **그 화면에 대해 여전히 참**이다 — 캘린더에서만 덮였다.
 *
 * ★★★ 캐논은 「변화분에 색」이지만 그 앞에 「**우리에게** 좋은가」가 있다. 응찰이 셌다는
 *   것은 **발행자에게** 좋은 일이고, 데스크가 사는 쪽이면 가격이 비싸진 것이다 — 어느
 *   쪽인지는 **포지션이 정하고 이 화면은 포지션을 모른다.** 색을 입히면 화면이 없는
 *   판단을 지어낸다(옛 `cal/_parts::PrevDelta` 머리말 그대로).
 *
 * ⚠ 부호와 수를 **한 글자열**로 만든다. JSX 로 둘로 나누면 사이에 빈칸이 들어가 `+ 0.24`
 *   로 찍힌다(옛 판 실측 2026-11-12 — 렌더를 봐야 나오는 결함이다).
 * ⚠ 0 은 `+0` 이 아니라 그냥 `0` 이다(옛 판과 같은 분기 — `value > 0` 일 때만 `+`).
 */
export function PrevDelta({value, digits = 1}: {value: number | null; digits?: number}) {
  if (value == null) {
    return (
      <Text color="secondary" hasTabularNumbers>
        {MISSING}
      </Text>
    )
  }
  return (
    <Text hasTabularNumbers>{`${value > 0 ? '+' : ''}${signed(value, digits)}`}</Text>
  )
}
