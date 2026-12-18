/* **낡은 자료** — 계열마다 제 박자로 잰다 [OWNER 2026-11-20 3-6].
 *
 * > 「rule by each series' own publication frequency (daily/weekly/monthly/quarterly/irregular).
 * >  If a series is late by more than 2 of its periods, hide the value and show only
 * >  "기준일 YYYY-MM-DD".」
 *
 * ── 왜 박자마다 다른 자인가 ─────────────────────────────────────────────────
 * 하나의 날수(예 20일)로 재면 **월간 계열이 멀쩡한데 빨개지고**(국제수지는 한 달에 한 번 온다)
 * **일별 계열이 다섯 날 멈춰도 조용하다**. 박자를 모르면 「늦었다」를 말할 수 없다.
 *
 * ── 자 ─────────────────────────────────────────────────────────────────────
 * 늦음 = 기준일부터 오늘까지의 **제 박자 단위** 수. 그것이 **2 를 넘으면** 값을 안 그린다.
 *   · `daily`     — 영업일(주말을 안 센다). 금요일 치를 화요일에 보는 것은 2영업일이라 통과.
 *   · `weekly` 7 · `monthly` 31 · `quarterly` 92 달력일.
 *   · `irregular` — **문턱이 없다.** 다음에 언제 올지 모르는 것을 「늦었다」고 할 수 없다
 *     ⇒ 값을 숨기는 대신 **「최근 발행 YYYY-MM-DD」**로 적는다(오너 지시 · 재정증권).
 *
 * ★ **값을 지우는 것이 아니라 «안 그리는 것»이다.** 덤프도 셈도 그대로다 — 화면이 「이 수가
 *   오늘 것인 양」 서지 못하게 막는 것뿐이고, 기준일은 늘 적는다.
 */

export type Freq = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'irregular'

/** 몇 «박자»까지 봐주나. 오너 규칙 그대로 **2 를 넘으면** 낡은 것이다. */
export const STALE_PERIODS = 2

/** 박자 하나의 길이(달력일). `daily` 는 영업일로 따로 센다. */
const SPAN: Record<Exclude<Freq, 'daily' | 'irregular'>, number> = {
  weekly: 7,
  monthly: 31,
  quarterly: 92,
}

/** 두 날짜 사이 **영업일** 수(토·일 제외). 공휴일은 안 본다 — 문턱이 2라 하루 차는 안 가른다. */
export function businessDaysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 0
  let n = 0
  for (let t = a + 86_400_000; t <= b; t += 86_400_000) {
    const wd = new Date(t).getUTCDay()
    if (wd !== 0 && wd !== 6) n += 1
  }
  return n
}

/** 달력일 차. */
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.max(0, Math.round((b - a) / 86_400_000))
}

export type Staleness = {
  /** 제 박자 몇 개만큼 늦었나. `irregular` 은 늘 0(잴 자가 없다). */
  periods: number
  /** 값을 **안 그릴** 것인가. */
  stale: boolean
  /** 화면에 적을 한 줄. 낡았으면 기준일만, `irregular` 이면 「최근 발행 …」. */
  text: string
}

/**
 * `asof` 가 `today` 기준으로 제 박자에 비해 얼마나 늦었나.
 * `asof` 가 없으면 **낡은 것으로 치지 않는다** — 「못 받았다」는 빈 상태가 따로 말한다.
 */
export function staleness(asof: string | null | undefined, freq: Freq, today: string): Staleness {
  if (!asof) return {periods: 0, stale: false, text: ''}
  if (freq === 'irregular') {
    return {periods: 0, stale: false, text: `최근 발행 ${asof}`}
  }
  const periods =
    freq === 'daily'
      ? businessDaysBetween(asof, today)
      : daysBetween(asof, today) / SPAN[freq]
  const stale = periods > STALE_PERIODS
  return {
    periods: Number(periods.toFixed(2)),
    stale,
    text: stale ? `기준일 ${asof}` : '',
  }
}
