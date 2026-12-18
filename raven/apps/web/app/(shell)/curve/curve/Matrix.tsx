'use client'

import { useMemo } from 'react'
import { parseRgb, rampColor } from '@/components/charts/theme'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { type CurveHist, type PairCell, pairRow } from '@/lib/curve'
import { BP_DIGITS, MISSING } from '@/lib/format'
import './spreads.css'

/* 스프레드 행렬 — **줄 × 우리가 보는 여덟.** 코이핀 `sprd` 의 Yield Spreads Matrix 자리다.
 *
 * 저쪽에서 그대로 옮긴 것(치수는 `spreads.css` 머리에, 여기는 «내용»의 규칙):
 *   ① 줄 이름이 **한 덩이**다 — `30Y vs 10Y`. 앞 판은 `3s10s` 와 `10Y vs 3Y` 를 한 칸에
 *      붙여 놔서 두 이름이 한 줄에 섰다. 짧은 이름(`3s10s`)은 **왼쪽 목록**의 이름 열로 갔다.
 *   ② **단위 꼬리는 첫 행에만** (`36.0bp` 한 번 · 아래 행은 수만).
 *   ③ **못 잰 칸은 `-`.** 칸을 지우면 열이 밀려 다른 레인의 수가 그 자리에 선다.
 *   ④ 칸 농도가 값의 **크기**를 따르고, 한 표를 **다섯 계단**으로 끊는다.
 *   ⑤ **범례가 없다.** 저쪽 행렬 둘(`sprd`·`gyld`) 어디에도 색 눈금이 없다 — 수가 칸마다
 *      적혀 있어서 농도는 비교용이고 읽는 값이 아니다.
 *
 * ── 음수 표기 — 처음엔 **이 표만** 빼기표, 지금은 데스크 전체가 같다 ──────────
 * [OWNER 2026-11-02] 「음수는 괄호」가 당시 리포 정본이었다. 이 표는 **그 예외**로
 * 지어졌다 — 코이핀 행렬이 `-10.4` 로 쓰고(`082709` AU 5Y vs 2Y) 디자인 층에서는
 * 저쪽이 이기며(`rules/frontend.md` 「겹치면 코이핀이 이긴다」), 괄호가 행렬에서
 * 유독 나빴다(칸이 가운데맞춤이라 괄호 두 글자가 수의 중심을 옮겨 **같은 열의 음수
 * 칸만 왼쪽으로 밀려 보였다**).
 * [대체 2026-11-06, job5] **더는 예외가 아니다.** [OWNER 2026-11-05] 가 「어디서나
 * 마이너스」로 일반화해 `lib/format.ts::signed`(옛 `accounting`)도 빼기표를 쓴다 —
 * 이 표의 `bpMinus()` 와 지금은 **같은 글자**를 낸다. 함수를 따로 둔 까닭은 남는다
 * (`BP_DIGITS` 를 직접 쓰는 이 표만의 셈이라서) — **합칠지는 오너 결정**(이 파일
 * 머리의 다른 `signed` 호출부 참조. `fixed()`·`cv*` 와 같은 중복 문제다).
 * ★ 자리 수는 `BP_DIGITS` 를 가져다 쓴다 — 수를 두 자리에 적지 않는다.
 *
 * ⚠ **이 화면 전체가 쓴다**(왼쪽 목록의 수준 열도). 행렬에만 걸면 같은 수가 한 화면에서
 *   두 번 다르게 찍힌다 — 왼쪽 목록의 `국고채` 열과 행렬의 `국고채` 열이 같은 칸이기
 *   때문이다. 그건 표기가 아니라 결함이다. 저쪽도 목록과 행렬이 둘 다 빼기표다
 *   (`082709` 왼쪽 `-0.104%` · 행렬 `-10.4`).
 */
export function bpMinus(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return MISSING
  /* 크기를 반올림하고 부호를 다시 붙인다 — `bp()` 와 같은 셈이다. 그냥 반올림하면
     `-34.5` 만 한 자리 다르게 찍힌다(0.5 가 +∞ 쪽으로 간다). */
  const p = 10 ** BP_DIGITS
  const mag = Math.round(Math.abs(v) * p) / p
  const body = mag.toLocaleString('ko-KR', {
    minimumFractionDigits: BP_DIGITS,
    maximumFractionDigits: BP_DIGITS,
  })
  /* 반올림해서 0 이 되면 음수가 아니다 — 부호를 안 붙인다. */
  return mag === 0 || v > 0 ? body : `-${body}`
}

/* ── 칸 농도 ────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-03] 「캐논을 믿지 마라 — 그 조항이 **재서 나온 것인지** 먼저 봐라.」
 * 캐논의 「색은 변화분에만」은 가설이었고, 실측에서 코이핀은 **수준에 농도 틴트**를 입힌다.
 *
 * 색계단은 **좋/나쁨과 달라야** 한다. 저쪽은 양수 초록·음수 분홍인데 우리 초록은
 * 「우리에게 좋다」는 뜻이라, 스프레드가 넓다는 사실에 그 색을 주면 없는 판단이 생긴다
 * (벌어지는 게 좋은지는 **포지션을 알아야** 말할 수 있고 이 화면은 포지션을 모른다).
 * ⇒ `theme.ts::rampColor` 의 **단색 파랑**을 크기에만 쓴다. 부호는 빼기표가 말한다.
 *
 * 계단은 **다섯**이고 `[0, 표의 최대 |값|]` 을 **선형 5등분**한다 — 저쪽 실측과 같은 자다
 * (`082709` 의 경계가 53.4·106.8·160.2·213.6 이고 최대가 267.0 이다. 9×9 칸 전부 들어맞는다).
 *
 * ★ 자는 **보이는 표 하나**에 하나다. 종류 넷을 한 자로 재면 116칸 중 **86칸이 1계단**에
 *   몰린다(실측: 커브 max 105 · 플라이 108 · 본드스왑 194 · 퓨처스왑 19) — 저쪽의 분포는
 *   27/24/13/6/3 으로 고르다. 같은 짓이 우리 자료에서는 「전부 하얀 표」가 된다.
 *   ⇒ 한 번에 한 종류를 보인다. 이건 취향이 아니라 산수다.
 */
const STEPS = [0.15, 0.35, 0.55, 0.75, 0.95]

function mix(ground: [number, number, number], deep: [number, number, number], w: number): string {
  const c = ground.map((g, i) => Math.round(g + ((deep[i] as number) - g) * w))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

export type Ramp = { colors: string[]; max: number }

/** 보이는 칸들의 최대 크기로 다섯 계단을 짓는다. 값이 전부 못 잰 것이면 램프가 없다. */
export function useRamp(cells: readonly PairCell[]): Ramp | null {
  const t = useChartTheme()
  return useMemo(() => {
    if (!t) return null
    const ground = parseRgb(t.card)
    const deep = parseRgb(rampColor(t))
    if (!ground || !deep) return null
    let max = 0
    for (const c of cells) if (c.now != null) max = Math.max(max, Math.abs(c.now))
    if (!(max > 0)) return null
    return { colors: STEPS.map((w) => mix(ground, deep, w)), max }
  }, [t, cells])
}

function shade(ramp: Ramp | null, v: number | null): string | undefined {
  if (!ramp || v == null) return undefined
  const k = Math.min(0.999999, Math.abs(v) / ramp.max)
  return ramp.colors[Math.floor(k * ramp.colors.length)]
}

export function Matrix({
  d,
  pairs,
  ramp,
  pair,
  lane,
  onPick,
}: {
  d: CurveHist
  /** 보일 줄 — 고른 종류의 것만. 순서가 그대로 행 순서다. */
  pairs: readonly { id: string; label: string }[]
  ramp: Ramp | null
  pair: string
  lane: string
  /** 칸을 누르면 **줄과 레인을 둘 다** 고른다. 뜨는 창은 부르는 쪽이 연다. */
  onPick: (pair: string, lane: string) => void
}) {
  const lanes = d.matrix.lanes
  return (
    <table className="sr-matrix" aria-label="스프레드 줄 × 레인">
      <thead>
        <tr>
          {/* 모서리 칸 — 글자가 없다. 행 축은 줄, 열 축은 레인이고 둘 다 아래에서 읽힌다. */}
          <th scope="col" />
          {lanes.map((l) => (
            <th key={l.code} scope="col">
              {l.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {pairs.map((p, i) => {
          const row = pairRow(d, p.id)
          return (
            <tr key={p.id}>
              {/* 이름은 **한 덩이**다 — `10Y vs 3Y`. 짧은 이름은 왼쪽 목록이 들고 있다. */}
              <th scope="row">{p.label}</th>
              {row.map((c) => {
                const on = c.pair === pair && c.lane === lane
                const hole = c.now == null
                return (
                  <td
                    key={c.lane}
                    tabIndex={0}
                    aria-current={on ? 'true' : undefined}
                    data-hole={hole ? '' : undefined}
                    style={hole ? undefined : { background: shade(ramp, c.now) }}
                    title={c.why ?? undefined}
                    onClick={() => onPick(c.pair, c.lane)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onPick(c.pair, c.lane)
                      }
                    }}
                  >
                    {hole ? (
                      MISSING
                    ) : (
                      <span className="sr-mx-v sr-tnum">
                        {bpMinus(c.now)}
                        {/* 단위 꼬리는 첫 행에만 — 저쪽 실측. 상자 밖이라 중심을 안 옮긴다. */}
                        {i === 0 && <span className="sr-mx-u">bp</span>}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
