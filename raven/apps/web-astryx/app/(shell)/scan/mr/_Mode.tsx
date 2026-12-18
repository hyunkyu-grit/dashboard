'use client'

import {useRouter} from 'next/navigation'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'

/* MR 화면의 **판 고르개**.
 *
 * 「고정 20일」과 「계열별 격자」는 **다른 자료**다(보드 응답 ↔ 계획 덤프). 같은 계열이
 * 두 판에서 다른 z 를 내므로(실측 `IRC-2Y-3Y` −2.10 ↔ −2.98) 섞지 않고 **골라서** 본다.
 * 주소가 상태다 — 고른 계열(`?s=`)과 같은 자리.
 *
 * ⛔ 여기 **창 크기로 표 두 벌을 고르던 자(`WideSwitch`)가 있었고 지웠다** — [OWNER D3]
 *   의 「1920 에서 가족 머리줄」이 줄 30px 에서는 1920 에서도 84px 넘쳐
 *   (`../_density.ts` 머리) 두 가지가 **같은 것을 그리게** 됐다. 같은 것을 그리는
 *   갈림길은 틀이 아니라 죽은 배선이다. 밀도가 내려오는 날 다시 들인다. */

export function ModeTabs({
  mode,
  selected,
}: {
  mode: 'fixed' | 'plan'
  selected: string | null
}) {
  const router = useRouter()
  const go = (next: string) => {
    const q = new URLSearchParams()
    if (selected) q.set('s', selected)
    if (next === 'plan') q.set('m', 'plan')
    const qs = q.toString()
    router.push(`/scan/mr${qs ? `?${qs}` : ''}`)
  }
  return (
    <SegmentedControl label="판" value={mode} onChange={go} size="sm">
      <SegmentedControlItem value="fixed" label="고정 20일" />
      <SegmentedControlItem value="plan" label="계열별 최적" />
    </SegmentedControl>
  )
}
