'use client'

import {Button} from '@astryxdesign/core/Button'
import {Text} from '@astryxdesign/core/Text'

/* **「N more」를 누를 수 있게 한다.**
 *
 * [OWNER 2026-11-24] 「Every "N more" in CALENDAR tables becomes a control that opens
 * the same Sheet the weekly grid already uses … No "N more" may remain as plain text.」
 *
 * ★★★ 왜 글자로 두면 안 되나 — 실측 2026-11-24 에 입찰 이력은 11/51 을 세우고 「40 more」라
 *   적었는데, 그 40 줄 가운데 **18 줄은 어떤 조작으로도 못 봤다**(구분 거르개가 33 줄까지만
 *   닿는다). 「N more」가 글자면 **수를 알려 주고 길은 안 알려 주는** 것이고, 그것은 없는
 *   것보다 나쁘다 — 있다는 것을 알면서 못 보기 때문이다.
 *
 * ★ `label` 은 **보이는 글자가 아니라 접근 이름**이다(스크린 리더·값 명세가 읽는다). 보이는
 *   것은 `children` 의 「N more」이고, 이름은 무엇이 열리는지 말한다. `tooltip` 은 Astryx
 *   `Button` 이 제 `aria-describedby` 로 달아 주므로 **글자 자가 그대로 훑는다**.
 * ⚠ 자판으로도 닿는다 — `Button` 이라 `Tab` 순서에 저절로 들어간다. `div` + `onClick` 으로
 *   지으면 보이기는 같은데 자판에서 사라진다.
 */
export function MoreButton({
  shown,
  total,
  what,
  onOpen,
}: {
  /** 지금 판에 선 줄 수. */
  shown: number
  /** 거르개를 지난 **전체** 줄 수. */
  total: number
  /** 판 이름 — 접근 이름과 말풍선에 들어간다. */
  what: string
  onOpen: () => void
}) {
  const hidden = total - shown
  if (hidden <= 0) return null
  return (
    <Button
      label={`${what} 전체 ${total}줄 열기`}
      tooltip={`판에 표시되지 않은 ${hidden}줄까지 - 전체 ${total}줄을 창으로 연다`}
      variant="ghost"
      size="sm"
      onClick={onOpen}
    >
      <Text type="supporting" color="secondary" textWrap="nowrap">
        {hidden} more
      </Text>
    </Button>
  )
}
