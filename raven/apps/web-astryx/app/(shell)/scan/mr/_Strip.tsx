'use client'

import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'
import {Tooltip} from '@astryxdesign/core/Tooltip'

/* **z 자리 띠** — 한 줄에 −3σ ~ +3σ 축 하나. MR 보드의 칸 하나다.
 *
 * 그리는 것 다섯:
 *   · ±2σ 밴드 음영 — 엔진이 진입을 판정하는 그 폭
 *   · 1년 z 의 최소~최대 가는 선 — 「이 계열이 평소 어디까지 가나」
 *   · 어제 z 속 빈 점 · 오늘 z 찬 점 · 둘을 잇는 선 — **하루에 얼마나 움직였나**
 *
 * ★★★ **수를 이 칸에 두지 않는다.** z 는 **제 칸**에 글자로 선다. 까닭은 접근성이 아니라
 *   값 관문이다 — `src/ui/data/PosBar.tsx` 머리의 그 실측: 띠에 이름을 글자로 달면
 *   칸의 `textContent` 가 「56.1%구리 1년 범위 안의 자리」가 되어 **수로 안 읽힌다**
 *   (`fx/metal` 에서 분포 %가 통째로 「없는 값」이 됐다). 그래서 이 띠는 `aria-hidden` 이고
 *   읽어 주는 일은 옆 z 칸이 한다.
 *
 * ★ **색을 안 입힌다.** z 는 「싸냐 비싸냐」이고 좋/나쁨이 아니다 — 포지션을 모르는 화면이
 *   방향에 색을 입히면 판단을 지어낸다(MR 보드의 다른 칸과 같은 규율).
 *   ⚠ RV 의 Cheap/Rich 는 **다른 결정**이다(D5) — 거기는 색이 있고 여기는 없다.
 *
 * ★ `PosBar` 로 못 받는다 — 저쪽은 `ProgressBar` 하나에 점 하나(`mark`)라 **밴드 음영 +
 *   범위 선 + 점 둘 + 잇는 선** 넷을 못 얹는다. 그래서 줄마다 작은 인라인 SVG 다
 *   (표 칸 안 스파크라인을 인라인 `<path>` 로 그리는 `rules/frontend.md` §그림의 그 길).
 */

/** 축의 끝 — ±3σ. 밖으로 나간 z 는 **끝에 붙인다**(잘리지 않게). */
const LIM = 3
const W = 96
const H = 14

/** z → 가로 자리(px). 축 밖은 끝에 붙는다 — 사라지지 않는다. */
function x(z: number): number {
  const c = Math.max(-LIM, Math.min(LIM, z))
  return ((c + LIM) / (2 * LIM)) * W
}

export function ZStrip({
  today,
  yesterday,
  min,
  max,
  k,
}: {
  today: number | null
  yesterday: number | null
  min: number | null
  max: number | null
  /** 밴드 배수 — 엔진이 쓴 수(보드는 2.0). 음영이 그 폭을 그린다. */
  k: number
}) {
  if (today == null) {
    return (
      <Text type="supporting" color="secondary">
        {MISSING}
      </Text>
    )
  }
  const bandL = x(-k)
  const bandR = x(k)
  const lo = min == null ? null : x(min)
  const hi = max == null ? null : x(max)
  const tx = x(today)
  const yx = yesterday == null ? null : x(yesterday)
  const mid = H / 2

  /*  ★ **말풍선** [2.3] — 그림만 있는 칸은 수를 말할 자리가 없다.
      그림이 **무엇을 보여 주는가**를 한 줄로 적는다(수를 되풀이하지 않는다). */
  const tip = `z 자리 · 오늘 ${today.toFixed(2)}σ${yesterday == null ? '' : ` · 어제 ${yesterday.toFixed(2)}σ`}${min == null || max == null ? '' : ` · 1년 ${min.toFixed(2)} ~ ${max.toFixed(2)}σ`} · 음영이 ±${k}σ 밴드(엔진의 진입 폭) · 찬 점이 오늘, 빈 점이 어제`

  return (
    <Tooltip content={tip}>
      {/*  astryx-ok: 줄마다 서는 작은 그림 — Astryx 에 「밴드 + 범위 선 + 점 둘」을 한 칸에
          그리는 부품이 없다(`PosBar` 는 막대 하나 + 점 하나다). `rules/frontend.md` §그림의
          「표 칸 안 스파크라인은 인라인 SVG」가 이 자리다. 색은 전부 테마 토큰이다. */}
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
        focusable="false"
      >
        {/* ±kσ 밴드 — 엔진이 진입을 판정하는 폭 */}
        <rect
          x={bandL}
          y={1}
          width={bandR - bandL}
          height={H - 2}
          fill="var(--color-background-muted)"
        />
        {/* 0 선 */}
        <line
          x1={x(0)}
          y1={1}
          x2={x(0)}
          y2={H - 1}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        {/* 1년 최소~최대 */}
        {lo != null && hi != null && (
          <line
            x1={lo}
            y1={mid}
            x2={hi}
            y2={mid}
            stroke="var(--color-border-emphasized)"
            strokeWidth={1}
          />
        )}
        {/* 어제 → 오늘 */}
        {yx != null && (
          <line
            x1={yx}
            y1={mid}
            x2={tx}
            y2={mid}
            stroke="var(--color-text-secondary)"
            strokeWidth={1.5}
          />
        )}
        {/* 어제 — 속 빈 점 */}
        {yx != null && (
          <circle
            cx={yx}
            cy={mid}
            r={2.5}
                      /*  ⚠ **`--color-background-wash` 는 이 테마에 없다**(실측 2026-12-01: 어느 CSS 에도
              정의가 없다). 없는 var 를 `fill` 로 쓰면 그 선언이 **버려지고** SVG 기본값인
              **검정**이 칠해진다 — 「빈 동그라미」가 꽉 찬 검정 점으로 섰다(실측 `rgb(0,0,0)`,
              scan-bands 일꾼이 산 화면에서 쟀다). `--color-background-muted` 는 정의가 있고
              같은 자리에서 `rgb(241,241,241)` 로 뜬다(그 일꾼이 `flow/_viz` 에서 실측). */
          fill="var(--color-background-muted)"
            stroke="var(--color-text-secondary)"
            strokeWidth={1}
          />
        )}
        {/* 오늘 — 찬 점 */}
        <circle cx={tx} cy={mid} r={3} fill="var(--color-text-primary)" />
      </svg>
    </Tooltip>
  )
}
