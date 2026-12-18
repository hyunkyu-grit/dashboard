'use client'

import { Group, Panel as Pane, Separator } from 'react-resizable-panels'

/* 고르는 틀 — **왼쪽 고르는 표 · 오른쪽 그림과 상세 · 가운데 끌어서 폭 바꾸는 손잡이.**
 *
 * Koyfin 실측(2026-11-03): 홈을 뺀 화면들이 전부 이 한 틀이다. 왼쪽에서 종목을 고르면 오른쪽
 * 위 차트와 아래 행렬이 그 종목의 것으로 바뀌고, 가운데 손잡이로 폭을 끈다. 우리 화면에서
 * 「고를 것이 있는」 것 — 테너·나라·주체·섹터 — 이 이 틀에 든다(프런트 규약의 원시형 ①
 * 「열 고르는 표」가 서는 자리다).
 *
 * 이 부품은 **틀만** 안다. 무엇을 고르고 오른쪽에 무엇이 서는지는 화면의 `_parts.tsx` 가
 * 정한다(`app/(shell)/curve/_parts.tsx` 의 테너 · `app/(shell)/macro/_parts.tsx` 의 나라).
 *
 * · 손잡이는 `react-resizable-panels` 의 `Separator` 다 — `role="separator"` 에 화살표 키가
 *   붙어 있어 **키보드로도 끈다**(프런트 규약 「마우스로 되는 것은 키보드로도」).
 * · 손잡이의 폭은 격자의 틈과 같은 `--spacing-3` 이다. 틈 자체가 손잡이라 선이 하나 더 안 생긴다.
 *   가운데 헤어라인(`--mark-hair`)은 「여기가 끌리는 자리」를 말하는 표시다.
 * · 두 쪽의 하한은 **퍼센트**다. 표는 `Panel` 안에서 가로 스크롤이 되므로 좁아져도 잘리지
 *   않는다(말줄임 금지) — 하한은 「쓸모없이 좁아지는 것」만 막는다.
 * · 위아래 손잡이는 없다. Koyfin 의 손잡이도 가운데 하나이고, 세로 분할은 틀에 고정 높이를
 *   요구해 표의 길이를 자른다.
 */
export function SplitFrame({
  left,
  right,
  /** 왼쪽(고르는 표)이 처음에 차지하는 폭, %. */
  leftPct = 38,
}: {
  left: React.ReactNode
  right: React.ReactNode
  leftPct?: number
}) {
  return (
    <Group orientation="horizontal" className="col-span-full flex min-w-0">
      <Pane defaultSize={`${leftPct}`} minSize="24" className="flex min-w-0 flex-col">
        {left}
      </Pane>
      <Separator
        aria-label="왼쪽 표의 폭"
        className="group relative w-3 shrink-0 cursor-col-resize"
      >
        {/* 선은 끌리는 자리의 표시다. 호버에 강조색을 입힌다 — 구조에만 쓰는 색이고 이건 구조다. */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-1/2 bg-[var(--color-hairline)] group-hover:bg-[var(--color-accent)]"
          style={{ width: 'var(--mark-hair)' }}
        />
      </Separator>
      <Pane minSize="36" className="flex min-w-0 flex-col gap-3">
        {right}
      </Pane>
    </Group>
  )
}
