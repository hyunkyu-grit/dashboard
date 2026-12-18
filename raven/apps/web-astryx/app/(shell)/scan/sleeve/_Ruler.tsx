'use client'

import {HStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, signed} from '@/lib/format'
import {Tooltip} from '@astryxdesign/core/Tooltip'

/* **주문 자**(ruler) — 한 다리의 어제 자리 · 오늘 목표 · 안 치는 밴드 · 0 선.
 *
 * ★ 「오늘 칠 것」은 **목표가 아니라 어제와의 차이**다(`_Sleeve` 의 그 규율). 그래서 자가
 *   그리는 것은 두 점과 그 사이이고, 주문 금액은 글자로 옆에 선다.
 * ★ 밴드(안 치는 폭)는 **어제 자리 둘레**다 — 차이가 그 안이면 주문이 0 이다.
 * ★ 색을 안 입힌다 — 「리시브/페이」는 수취냐 지급이냐이고 좋/나쁨이 아니다(캐논).
 */

const W = 220
const H = 26

export function OrderRuler({
  prev,
  target,
  band,
  unit,
}: {
  /** 어제 부호 있는 명목. */
  prev: number | null
  /** 오늘 목표 명목. */
  target: number | null
  /** 안 치는 폭(±). */
  band: number | null
  unit: string
}) {
  if (prev == null || target == null) {
    return (
      <Text type="supporting" color="secondary">
        {MISSING}
      </Text>
    )
  }
  const b = band ?? 0
  const all = [prev, target, prev - b, prev + b, 0]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = (hi - lo) * 0.12 || 1
  const a = lo - pad
  const z = hi + pad
  const px = (v: number) => ((v - a) / (z - a)) * W
  const mid = H / 2

  /*  ★ **말풍선** [2.3] — 그림만 있는 칸은 수를 말할 자리가 없다. 자가 보여 주는 것을
      한 줄로: **어제 자리 → 오늘 목표**, 그리고 안 치는 밴드의 폭. */
  const tip =
    `어제 ${prev.toFixed(1)}${unit} → 목표 ${target.toFixed(1)}${unit}` +
    (b > 0 ? ` · 안 치는 밴드 ±${b.toFixed(1)}${unit}` : ' · 밴드 없음')

  return (
    <Tooltip content={tip}>
    <HStack gap={2} vAlign="center">
      {/*  astryx-ok: 두 점 + 밴드 + 0 선을 한 축에 — `PosBar` 는 막대 하나에 점 하나라
          이 넷을 못 얹는다(`../mr/_Strip.tsx` 와 같은 까닭). 색은 테마 토큰이다. */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        {/* 안 치는 밴드 — 어제 자리 둘레 */}
        {b > 0 && (
          <rect
            x={px(prev - b)}
            y={mid - 5}
            width={px(prev + b) - px(prev - b)}
            height={10}
            fill="var(--color-background-muted)"
          />
        )}
        {/* 0 선 */}
        <line x1={px(0)} y1={2} x2={px(0)} y2={H - 2} stroke="var(--color-border)" strokeWidth={1} />
        {/* 어제 → 오늘 */}
        <line
          x1={px(prev)}
          y1={mid}
          x2={px(target)}
          y2={mid}
          stroke="var(--color-text-secondary)"
          strokeWidth={1.5}
        />
        {/* 어제 — 속 빈 점 */}
        <circle
          cx={px(prev)}
          cy={mid}
          r={3.5}
                    /*  ⚠ **`--color-background-wash` 는 이 테마에 없다**(실측 2026-12-01: 어느 CSS 에도
              정의가 없다). 없는 var 를 `fill` 로 쓰면 그 선언이 **버려지고** SVG 기본값인
              **검정**이 칠해진다 — 「빈 동그라미」가 꽉 찬 검정 점으로 섰다(실측 `rgb(0,0,0)`,
              scan-bands 일꾼이 산 화면에서 쟀다). `--color-background-muted` 는 정의가 있고
              같은 자리에서 `rgb(241,241,241)` 로 뜬다(그 일꾼이 `flow/_viz` 에서 실측). */
          fill="var(--color-background-muted)"
          stroke="var(--color-text-secondary)"
          strokeWidth={1}
        />
        {/* 오늘 목표 — 찬 점 */}
        <circle cx={px(target)} cy={mid} r={4} fill="var(--color-text-primary)" />
      </svg>
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {`어제 ${signed(prev, 2)} → 목표 ${signed(target, 2)} ${unit}`}
      </Text>
    </HStack>
    </Tooltip>
  )
}
