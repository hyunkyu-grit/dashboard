'use client'

import {HStack} from '@astryxdesign/core/HStack'
import {ProgressBar} from '@astryxdesign/core/ProgressBar'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING} from '@/lib/format'
import {CellTipBody} from '@/src/ui/chart/ChartTip'

/* 「띠 위 어디쯤」 한 칸 — 옛 `components/RangeBar` 를 받는다.
 *
 * ★ 띠는 **수가 아니라 그림**이다 — 옛 `52주 범위` 칸이 꼭 그랬고, 띠는 DOM 에 수를 안
 *   남긴다. 그래서 대조기가 세는 수가 양쪽에서 같다.
 * ⚠ **수와 띠를 한 칸에 같이 두지 마라.** 읽어 줄 이름이 칸 안 글자로 서기 때문에, 수 옆에
 *   띠를 놓으면 그 칸은 더는 「수 하나」가 아니다(옛 `순위%` 칸을 여기서 못 받는 까닭).
 * ★ 평균 같은 기준점은 `marks` 가 그린다(제 이름이 말풍선으로 뜬다) — 손으로 얹지 않는다.
 * ★ 띠에는 **늘 이름이 붙는다**. 그림만 있는 칸은 읽어 줄 글자가 없으면 빈 칸과 같다.
 */
export function PosBar({
  pct,
  label,
  mark,
  isDecorative,
}: {
  /** 0~100. 못 잰 것은 `null` — 0 이 아니다. */
  pct: number | null | undefined
  /** 띠가 무엇을 말하는지 — 읽어 주는 이름이자 말풍선 글이다. */
  label: string
  mark?: {pct: number; label: string}
  /**
   * **옆에 같은 수가 글자로 서 있을 때** 참. 띠를 `aria-hidden` 으로 돌리고 이름을 안 단다.
   *
   * ★★★ 까닭이 접근성만이 아니다 — `isLabelHidden` 은 이름을 **DOM 에 글자로** 남기고,
   *   값 관문은 칸의 `textContent` 를 읽는다. 그래서 「56.1%」가
   *   「56.1%구리 (COMEX) 1년 범위 안의 자리」가 되어 **수로 안 읽혔다**(실측 2026-11-18 ·
   *   `fx/metal` 대조에서 분포 자리 %가 통째로 「없는 값」이 됐다).
   * ⚠ 옆에 수가 **없는** 칸에서는 쓰면 안 된다 — 그때는 띠가 유일한 전달자라 이름이 있어야 한다.
   */
  isDecorative?: boolean
}) {
  if (pct == null || Number.isNaN(pct)) {
    return (
      <Text color="secondary" hasTabularNumbers>
        {MISSING}
      </Text>
    )
  }
  const v = Math.max(0, Math.min(100, pct))
  /*  ★ **커서 아래에 수가 뜬다** [OWNER 2026-11-25 2.3]. 띠는 칸에 수를 안 남기므로
      (그게 설계다 — 머리말 참조) 말풍선이 **유일하게 수를 말하는 자리**다.
      머리는 그 띠가 무엇인지(`label` — 계열 이름이자 구간), 줄은 **단위 붙은 값**이다.
      ⚠ 말풍선 글자는 칸의 `textContent` 에 **안 든다**(`Tooltip` 은 열렸을 때만 층에
        세운다 · 실측 2026-11-26) — 그래서 값 관문이 여전히 이 칸을 「수 하나」로 읽는다. */
  const tip = {
    head: label,
    rows: [
      {name: '자리', value: `${v.toFixed(1)}%`},
      ...(mark ? [{name: mark.label, value: `${mark.pct.toFixed(1)}%`}] : []),
    ],
  }
  return (
    <HStack gap={1.5} vAlign="center" hAlign="end" aria-hidden={isDecorative || undefined}>
      <Tooltip content={<CellTipBody tip={tip} />}>
        <ProgressBar
          label={isDecorative ? '' : label}
          isLabelHidden
          value={v}
          variant="neutral"
          marks={
            mark ? [{value: Math.max(0, Math.min(100, mark.pct)), label: mark.label}] : undefined
          }
        />
      </Tooltip>
    </HStack>
  )
}

/* 「범위 안 자리」 한 칸 — **수가 먼저, 띠는 꾸밈**이다(옛 `components/PctBar`).
 *
 * ★ 옛 판이 수와 띠를 한 칸에 뒀고 **수가 하나라도 사라지면 값 관문이 떨어진다** ⇒ 꼴을
 *   그대로 받는다. 자리 수는 옛 `PctBar` 의 기본값과 같은 **1**이다.
 * ⚠ 표마다 이 조각을 베끼지 않는다 — 다섯 화면이 같은 칸을 쓴다(한국·정책·커브·FICC).
 */
export function PctCell({pct, label}: {pct: number | null | undefined; label: string}) {
  return (
    <HStack gap={1.5} vAlign="center" hAlign="end">
      <Text hasTabularNumbers>{pct == null ? MISSING : `${pct.toFixed(1)}%`}</Text>
      <PosBar pct={pct} label={label} isDecorative />
    </HStack>
  )
}
