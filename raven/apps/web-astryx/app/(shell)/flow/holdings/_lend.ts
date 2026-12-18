/* 대차 그림이 **무엇을 그리나** — 순수 함수라 시험이 잰다 (2026-11-20).
 *
 * ━━ 왜 막대가 「순증」이 아니라 「Δ잔량」인가 (오너 결정 2026-11-20) ━━━━━━━━━━
 * 덤프는 둘을 다 싣고 **둘은 같지 않다**(실측 2026-11-20):
 *   · `순증 = 신규 − 상환` 은 **40/40 정확히** 성립한다(회계가 닫힌다).
 *   · 그런데 그 순증이 Δ잔량과 **최근 40거래일에서 13/40**, **750일 전체에서 426/746**
 *     만 맞는다(어긋난 날 320). 중앙 벌어짐 7.9억 · 40일 최악 1,390.0억(2026-11-16) ·
 *     750일 최악 **17,489.9억**(2026-09-10). 같은 날 덤프가 `chg −8,769.3` 과
 *     `net −5,207.8` 을 **나란히** 싣는다.
 *   · 까닭은 원천 쪽이다(장외 이전·정정 등 거래로 안 잡히는 잔량 변동).
 * ⇒ 위 칸이 **잔량**이면 아래 칸은 **그 잔량의 하루 변화**여야 두 칸이 눈으로 대사된다.
 *   순증을 그리면 「선이 100 올랐는데 막대는 60」인 날이 열에 일곱이고, 보는 사람은
 *   **자기가 잘못 읽은 줄 안다**. ⇒ 막대 = Δ잔량.
 * ★ **내역은 하나도 안 잃는다** — 신규·상환·순증은 말풍선이 그대로 적는다(`tipAt`).
 *
 * ━━ 왜 40일 파일이 아니라 750일 배열에서 자르나 (오너 결정 2026-11-20) ━━━━━━━
 * `flow_lending.json.byDate` 는 **40줄**이고 `flow_holdings.json.lending` 은 **750일**이다.
 * 실측: 40줄의 날짜가 **전부** 750일 배열에 있고 `trade` 는 **같고** `repay` 는 **부호만**
 * 뒤집혀 있다(저쪽은 음수로 싣는다) ⇒ 값이 안 바뀐다. 잃는 것은 `byDate.sourceTotal`
 * 하나이고 그것은 **Δ잔량과 같은 수**다(위에서 그 수를 그린다). **원천 하나 · 자르는 규칙 하나.**
 */
import {signed} from '@/lib/format'
//   ⚠ 별칭이 아니라 **상대 경로**다 — 이 파일은 `apps/web` 의 시험이 끌어오므로
//     그 프로그램에서도 **같은 곳**으로 풀려야 한다(별칭은 앱마다 다른 곳이다).
import {type Point, type RangeKey, sliceRange} from '../../../../src/ui/chart/range'

/** 대차 그림의 창 — 명세 `40D | 3M | 1Y`, 기본 `3M`.
 *
 * ★ `40D` 는 `RangeKey` 에 **없다**(그 램프는 5D·1M·3M·6M·YTD·1Y·3Y 다). 옛 판의
 *   「최근 40거래일」을 그대로 들고 왔으므로 **점 수로** 자른다 — 램프에 칸을 하나 더
 *   끼우면 다른 화면 열일곱 곳의 탭이 조용히 는다(`range.ts` 머리말). */
export const LEND_WINDOWS = [
  {id: '40D', label: '40D', days: 40},
  {id: '3M', label: '3M', days: null},
  {id: '1Y', label: '1Y', days: null},
] as const
export type LendWindow = (typeof LEND_WINDOWS)[number]['id']

export type LendCut = {
  dates: string[]
  balance: (number | null)[]
  /** **그린 막대** — 잔량의 하루 변화. 위 칸의 선과 같은 계열이다. */
  dBalance: (number | null)[]
  /** 말풍선이 더할 내역 — 그리지 않은 셋(신규·상환·순증). */
  tipAt: (at: string) => {name: string; value: string}[]
}

/** 잔량의 **하루 변화**. 첫 칸은 `null`(앞날이 없다 — 0 이 아니다). */
export function dBalance(xs: readonly (number | null)[]): (number | null)[] {
  return xs.map((x, i) => {
    const p = i > 0 ? xs[i - 1] : null
    return x == null || p == null || !Number.isFinite(x) || !Number.isFinite(p) ? null : x - p
  })
}

/** 「순증」 = 신규 − 상환. **그리지는 않는다** — 말풍선이 적는다(머리말). */
export function netFlow(trade: number | null, repay: number | null): number | null {
  if (trade == null || repay == null) return null
  return trade - repay
}

/** 이 자가 읽는 것 — **네 배열**뿐이다(`LendingChart` 도 `HoldingsLending` 도 이것을 품는다). */
export type LendSource = {
  dates: readonly string[]
  balance: readonly (number | null)[]
  trade: readonly (number | null)[]
  repay: readonly (number | null)[]
}

export function lendSeries(d: LendSource, win: LendWindow, unit: string): LendCut {
  const dAll = dBalance(d.balance)
  //   창을 **잔량의 점으로** 센다 — 날짜축이 하나라 계열마다 자르면 어긋난다.
  const pts: Point[] = d.dates.map((t, i) => ({t, v: d.balance[i] ?? null}))
  const keep =
    win === '40D'
      ? new Set(d.dates.slice(-40))
      : new Set(sliceRange(pts, win as RangeKey).map((p) => p.t))
  const idx = d.dates.flatMap((t, i) => (keep.has(t) ? [i] : []))
  const at = (xs: readonly (number | null)[]) => idx.map((i) => xs[i] ?? null)

  const byDate = new Map(
    idx.map((i) => [
      d.dates[i] as string,
      {
        trade: d.trade[i] ?? null,
        //   ⚠ 이 덤프는 상환을 **양수로** 싣는다(`flow_lending.byDate` 는 음수다).
        repay: d.repay[i] ?? null,
      },
    ]),
  )

  return {
    dates: idx.map((i) => d.dates[i] as string),
    balance: at(d.balance),
    dBalance: at(dAll),
    tipAt: (key) => {
      const r = byDate.get(key)
      if (!r) return []
      return [
        {name: '신규 (대차거래)', value: `${signed(r.trade, 1)}${unit}`},
        {name: '상환 (대차상환)', value: `${signed(r.repay, 1)}${unit}`},
        {
          name: '순증 (신규−상환)',
          value: `${signed(netFlow(r.trade, r.repay), 1)}${unit}`,
        },
      ]
    },
  }
}
