import { cvPct, level } from '@/lib/format'
import { curveAxis } from '../charts/curveAxis'
import { seriesColor } from '../charts/series'
import { HoverLayer, type HoverSeries } from '@/components/charts/HoverLayer'
import { axisTicks } from '../charts/theme'

/* range-dot — 커브 탭의 그림(감사 2026-11-12 D2 · FIX_SPEC §4.1).
 *
 *   테너마다  1Y 최소~최대 **세로 막대**(헤어라인 · 4px)
 *             오늘 **찬 점**(계열색 · 6px) · 1주 전 **빈 점** · 1개월 전 **가로 눈금**(2px)
 *             오늘 점을 잇는 흐린 선(계열색 30%)
 *   라벨 밑   「1Y 자리」= 오늘이 1년 범위 안 어디인가(%). 덤프가 센 수를 그대로 적는다.
 *
 * ★ `FitChart` 의 기법 그대로다 — SVG 는 `preserveAspectRatio="none"` 로 상자를 채우고, 늘어나면
 *   찌그러지는 것(글자·원·가로 눈금)은 **HTML span** 으로 % 자리에 얹는다. 선은 전부
 *   `non-scaling-stroke`. 그래서 막대 폭 4px 과 선 2px 이 어느 창에서도 그 굵기다.
 * ★ x 는 **로그 자리**(`curveAxis` · [OWNER 2026-11-09]) — 등간격으로 되돌리지 않는다.
 * ⚠ 색은 계열 토큰(`series.ts`)이고 좋/나쁨이 아니다 — 커브는 오른 것도 내린 것도 아니다.
 */

export type RangeDotsProps = {
  tenors: readonly string[]
  /** 오늘 · 1주 전 · 1개월 전 — 테너 순서대로의 수준(%). `null` 은 못 잰 것. */
  today: readonly (number | null)[]
  w1: readonly (number | null)[]
  m1: readonly (number | null)[]
  /** 테너마다 1년 최소~최대 와 오늘의 자리(%). */
  ranges: readonly ({ min: number; max: number; pct: number | null } | null)[]
  /** 계열색 열쇠 셋 — 표의 색 막대와 **같은 자**여야 범례가 된다. */
  ids: { today: string; w1: string; m1: string }
  digits?: number
}

const INSET = {
  top: 'var(--chart-inset-top)',
  end: 'var(--chart-inset-end)',
  /* 아래는 글자 **두 줄**(테너 · 1Y 자리)이 선다 — 한 줄 높이를 더 비운다. */
  bottom: 'calc(var(--chart-inset-bottom) + var(--text-legal--line-height))',
  start: 'var(--chart-inset-start)',
}

/* shortcut: `FitChart.ticks` 와 같은 {1,2,5}×10ᵏ 고르기를 여기 한 번 더 적었다 — 그 함수가 내보내지지
   않고 그 파일은 다른 묶음(래퍼 패스)의 것이다. 래퍼가 그걸 내보내면 이 여섯 줄을 지우고 가져온다. */
function ticks(lo: number, hi: number): number[] {
  const span = hi - lo
  if (!(span > 0)) return []
  const pow = 10 ** Math.floor(Math.log10(span / 4))
  for (const m of [10, 5, 2, 1, 0.5, 0.2, 0.1]) {
    const v = axisTicks({ min: lo, max: hi, interval: m * pow })
    if (v.length >= 3) return v
  }
  return []
}

export function RangeDots({ tenors, today, w1, m1, ranges, ids, digits = 3 }: RangeDotsProps) {
  //   [OWNER 2026-11-16] 말풍선 — 테너 칸마다 네 수(오늘·1주 전·1개월 전·1Y 범위).
  const axis = curveAxis(tenors)
  const pos = axis.pos.filter((p): p is number => p != null)
  const pLo = Math.min(...pos)
  const pHi = Math.max(...pos)
  const xAt = (i: number) => {
    const p = axis.pos[i]
    return p == null || pHi === pLo ? null : ((p - pLo) / (pHi - pLo)) * 100
  }

  const vals: number[] = []
  for (const r of ranges) if (r) vals.push(r.min, r.max)
  for (const s of [today, w1, m1]) for (const v of s) if (v != null && Number.isFinite(v)) vals.push(v)
  if (vals.length === 0) return null
  const lo0 = Math.min(...vals)
  const hi0 = Math.max(...vals)
  const pad = (hi0 - lo0 || 1) * 0.04
  const lo = lo0 - pad
  const hi = hi0 + pad
  const yAt = (v: number) => ((hi - v) / (hi - lo)) * 100

  const todayPath = tenors
    .map((_, i) => {
      const x = xAt(i)
      const v = today[i]
      return x == null || v == null ? null : `${x} ${yAt(v)}`
    })
    .filter((p): p is string => p != null)
    .map((p, k) => `${k === 0 ? 'M' : 'L'} ${p}`)
    .join(' ')

  const dot = 'calc(var(--chart-dot) * 2)'
  /*  [OWNER 2026-11-16] 말풍선 — 테너 칸마다 오늘·1주 전·1개월 전·1Y 범위. 손수 SVG 라
      LWC 의 십자선이 없어 덮개 한 겹(`HoverLayer`)이 그 일을 한다. */
  const f = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : v.toFixed(digits))
  const hover: HoverSeries[] = [
    { id: ids.today, name: '오늘', color: 'var(--color-series-1)', text: tenors.map((_, i) => f(today[i])), y: tenors.map((_, i) => (today[i] == null ? null : yAt(today[i] as number))) },
    { id: ids.w1, name: '1주 전', color: 'var(--color-series-2)', text: tenors.map((_, i) => f(w1[i])) },
    { id: ids.m1, name: '1개월 전', color: 'var(--color-series-3)', text: tenors.map((_, i) => f(m1[i])) },
    {
      id: 'range',
      name: '1Y 범위',
      color: 'var(--color-hairline)',
      text: tenors.map((_, i) => {
        const r = ranges[i]
        return r ? `${r.min.toFixed(digits)} ~ ${r.max.toFixed(digits)}${r.pct == null ? '' : ` · ${r.pct.toFixed(0)}%`}` : null
      }),
    },
  ]

  return (
    <div
      className="relative min-w-0 flex-1"
      style={{
        minHeight: 'var(--chart-h-tight)',
        marginTop: INSET.top,
        marginRight: INSET.end,
        marginBottom: INSET.bottom,
        marginLeft: INSET.start,
      }}
    >
      <HoverLayer n={tenors.length} series={hover} labels={[...tenors]} />
      <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {ticks(lo, hi).map((t) => (
          <line
            key={`g-${t}`}
            x1={0}
            x2={100}
            y1={yAt(t)}
            y2={yAt(t)}
            stroke="var(--color-hairline)"
            strokeWidth="var(--chart-stroke-thin)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {/* 1Y 범위 막대 — 세로선 하나를 4px 로. `non-scaling-stroke` 라 가로로 늘어나도 4px 이다. */}
        {ranges.map((r, i) => {
          const x = xAt(i)
          if (!r || x == null) return null
          return (
            <line
              key={`r-${tenors[i]}`}
              x1={x}
              x2={x}
              y1={yAt(r.max)}
              y2={yAt(r.min)}
              stroke="var(--color-hairline)"
              strokeWidth="calc(var(--chart-stroke) * 2)"
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
        {todayPath && (
          <path
            d={todayPath}
            fill="none"
            stroke={seriesColor(ids.today)}
            strokeOpacity={0.3}
            strokeWidth="var(--chart-stroke)"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* y 눈금 — 축 왼쪽 밖. 단위는 축 머리에 한 번. */}
      {ticks(lo, hi).map((t) => (
        <span
          key={`y-${t}`}
          className="text-legal sr-tnum absolute -translate-y-1/2 text-[var(--color-fg-muted)]"
          style={{ top: `${yAt(t)}%`, right: '100%', paddingRight: 'var(--spacing-1)' }}
        >
          {level(t, digits)}
        </span>
      ))}
      <span
        data-unit
        className="text-micro absolute text-[var(--color-fg-muted)]"
        style={{ bottom: '100%', right: '100%', paddingRight: 'var(--spacing-1)' }}
      >
        %
      </span>

      {tenors.map((tn, i) => {
        const x = xAt(i)
        if (x == null) return null
        const t = today[i]
        const a = w1[i]
        const b = m1[i]
        const r = ranges[i]
        const edge = x <= 0 ? '' : x >= 100 ? '-translate-x-full' : '-translate-x-1/2'
        return (
          <span key={tn}>
            {/* 1개월 전 — 가로 눈금 2px. SVG 선은 가로로 늘어나므로 HTML 이다. */}
            {b != null && Number.isFinite(b) && (
              <span
                aria-hidden
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${x}%`,
                  top: `${yAt(b)}%`,
                  width: 'var(--spacing-2)',
                  height: 'var(--chart-stroke)',
                  background: seriesColor(ids.m1),
                }}
              />
            )}
            {/* 1주 전 — 빈 점. */}
            {a != null && Number.isFinite(a) && (
              <span
                aria-hidden
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${x}%`,
                  top: `${yAt(a)}%`,
                  width: dot,
                  height: dot,
                  border: `var(--chart-stroke-thin) solid ${seriesColor(ids.w1)}`,
                  background: 'var(--color-card)',
                }}
              />
            )}
            {/* 오늘 — 찬 점 6px. 맨 위에 선다. */}
            {t != null && Number.isFinite(t) && (
              <span
                aria-hidden
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${x}%`,
                  top: `${yAt(t)}%`,
                  width: dot,
                  height: dot,
                  background: seriesColor(ids.today),
                }}
              />
            )}
            {/* 테너 라벨 + 그 밑 「1Y 자리」. */}
            <span
              className={`text-legal absolute flex flex-col items-center whitespace-nowrap ${edge}`}
              style={{ left: `${x}%`, top: '100%', paddingTop: 'var(--spacing-2)' }}
            >
              <span className="text-[var(--color-fg-muted)]">{tn}</span>
              <span className="sr-tnum text-[var(--color-fg-secondary)]">
                {r?.pct == null ? '-' : `${cvPct(r.pct)}%`}
              </span>
            </span>
          </span>
        )
      })}
      {/* 둘째 줄의 이름 — 왼쪽 축 자리에. */}
      <span
        className="text-legal absolute whitespace-nowrap text-[var(--color-fg-muted)]"
        style={{
          right: '100%',
          top: '100%',
          paddingRight: 'var(--spacing-1)',
          marginTop: 'calc(var(--spacing-2) + var(--text-legal--line-height))',
        }}
      >
        1Y 자리
      </span>
    </div>
  )
}
