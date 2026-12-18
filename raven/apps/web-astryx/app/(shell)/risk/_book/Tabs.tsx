/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭이 진다(`_book/BookPanel.tsx` 머리).
 *
 * 패널 **안쪽** 보기 전환. 셸의 `src/ui/shell/InnerTabs` 는 `href` 로 움직여 주소에 상태를
 * 두는데, 마법사 걸음 안에서는 북이 **상태**라 주소를 갈면 입력이 날아간다 ⇒ 같은 부품
 * (`TabList`)을 쓰되 값은 부모의 state 가 든다. 같은 일을 하는 두 줄이 다르게 생기지 않게
 * 부품은 하나다. */
import {Tab, TabList} from '@astryxdesign/core/TabList'

export function PanelTabs<T extends string>({
  views,
  current,
  onPick,
}: {
  views: readonly {id: T; label: string}[]
  current: T
  onPick: (id: T) => void
}) {
  return (
    <TabList value={current} onChange={(v) => onPick(v as T)} size="sm">
      {views.map((v) => (
        <Tab key={v.id} value={v.id} label={v.label} />
      ))}
    </TabList>
  )
}
