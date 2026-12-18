import { WIN_1Y, meanSd, observed, percentileOf, rank1d, windowZ } from '@/lib/stats'

/* FLOW **모니터 한 줄** 의 셈 — 은행 monitor one-pager 의 어법([OWNER 2026-11-23]).
 *
 * 왜 `lib/flowpanel.ts` 옆에 또 두나: 저쪽은 **옛 Panel A**(지문 · 누적 · 5D · 백분위)의
 * 셈이고 지금도 그 화면이 쓴다. 이쪽은 **다른 질문**이다 — 「얼마나 샀나」가 아니라
 * 「**평소와 견줘** 얼마나 샀나」. 두 정의를 한 파일에 섞으면 다음 사람이 한쪽 머리말을
 * 믿고 다른 쪽 셈을 고친다(이 리포가 겪은 그 모양).
 *
 * ★★★ **셈은 `lib/stats.ts` 를 부른다.** 백분위·순위·z·평균/표준편차를 여기서 다시
 *   짓지 않는다. 이 파일이 더하는 것은 **모니터 어휘**(판정어 · 자 · 칸 · 짧은 이름)뿐이다.
 * ★★★ **`null` 은 0 이 아니라 `n/a` 다.** 창이 안 차거나 σ 가 바닥이면 `null` 을 주고
 *   화면이 `n/a` 를 적는다. 0 으로 접으면 「안 샀다」가 되고 그것은 거짓말이다.
 */

/* ── 상수 ─────────────────────────────────────────────────────────────────── */

/** 모니터의 창 셋 — 「흐름 1주 / 1개월 / 3개월」. */
export const MON_WINDOWS = [
  { id: 'w1', label: '1주', days: 5 },
  { id: 'm1', label: '1개월', days: 20 },
  { id: 'm3', label: '3개월', days: 60 },
] as const
export type MonWindow = (typeof MON_WINDOWS)[number]['id']

/** 룩백은 **어디서나 250일**([OWNER 2026-11-23] 결정 ②) — 3년을 못 채우는 다리가 있다. */
export const MON_LOOKBACK = WIN_1Y
/** 막대 끝 = 3σ. 실측에서 |z|>3 이 주체마다 1년에 0~5일이다. */
export const BAR_SIGMA = 3
/** 판정 문턱 셋 — 강한 / 보통 / 약한. 그 밑은 중립. */
export const VERDICT_STEPS = [1.5, 0.7, 0.2] as const
/** σ 를 재려면 관측이 이만큼 필요하다. 모자라면 `n/a`. */
export const SIGMA_MIN_OBS = 125
/** 1년 범위 띠·백분위는 창이 **다 차야** 선다. */
export const RANGE_MIN_OBS = 250
/** σ 바닥 — 그 판 σ 중앙값의 5% 미만이면 그 줄의 점수를 안 적는다. */
export const SIGMA_FLOOR_SHARE = 0.05
/** 포지션 자의 양 끝. */
export const POS_SCALE = 10
/** 포지션 = 뒤 60일 누적. */
export const POS_WIN = 60
/** 「일주일 전」 — 빈 동그라미가 서는 자리. */
export const PREV_BACK = 5
/** 대차 비율 자의 오른쪽 끝 — 실측 최대 46.8% 라 25 로는 잘린다([OWNER 2026-11-23]). */
export const LEND_RULER_MAX = 50

/** 못 잰 칸의 글자. 화면 전체가 이 한 자를 쓴다. */
export const NA = 'n/a'

/**
 * 선물 투자자 **여섯**([OWNER 2026-11-23] 결정 ①).
 *
 * ⚠ 일곱이 아니다 — 원천(`check_fut_investor_daily`)이 **보험과 연금을 한 열로** 주고
 *   개인 열을 따로 주지 않는다. 가르는 원천은 **찾지 않기로** 했다. 이름은 원천 그대로다.
 */
export const FUT_INVESTORS = ['외국인', '금융투자', '은행', '투신', '보험+연금', '기타'] as const

/** 잔존만기 칸 다섯 — 국고·통안 현물([OWNER 2026-11-23] 결정 ③). */
export const MATURITY_BUCKETS = ['1Y 미만', '1-3Y', '3-5Y', '5-10Y', '10Y 초과'] as const
export type MaturityBucket = (typeof MATURITY_BUCKETS)[number]

/* ── 판정어 ───────────────────────────────────────────────────────────────── */

export type Verdict =
  | '강한매수' | '보통매수' | '약한매수'
  | '중립'
  | '약한매도' | '보통매도' | '강한매도'
  | typeof NA

/**
 * 고정 어휘 — 1주 점수 하나가 정한다. 문장을 만들지 않는다(칸 하나에 낱말 하나).
 * `|z| ≥ 1.5` 강한 · `≥ 0.7` 보통 · `≥ 0.2` 약한 · 그 밑 중립.
 */
export function verdictOf(z: number | null | undefined): Verdict {
  if (z == null || !Number.isFinite(z)) return NA
  const a = Math.abs(z)
  const [strong, mid, weak] = VERDICT_STEPS
  if (a < weak) return '중립'
  const side = z > 0 ? '매수' : '매도'
  const grade = a >= strong ? '강한' : a >= mid ? '보통' : '약한'
  return `${grade}${side}` as Verdict
}

/** 대차·보유의 판정어 — 같은 문턱, 낱말만 증가/감소다. */
export function verdictOfChange(z: number | null | undefined): string {
  if (z == null || !Number.isFinite(z)) return NA
  const a = Math.abs(z)
  const [strong, mid, weak] = VERDICT_STEPS
  if (a < weak) return '중립'
  return `${a >= strong ? '강한' : a >= mid ? '보통' : '약한'}${z > 0 ? '증가' : '감소'}`
}

/* ── 흐름 점수 ────────────────────────────────────────────────────────────── */

/** 창 셋의 점수와 그 줄의 σ. `z` 가 `null` 이면 화면이 `n/a`. */
export type MonScores = {
  z: Record<MonWindow, number | null>
  sum: Record<MonWindow, number | null>
  /** 룩백에서 잰 일별 표준편차. σ 바닥 판정이 이걸 본다. */
  sd: number | null
  /** 룩백 안의 관측 수. */
  obs: number
}

/** 줄 하나의 창 셋 점수. σ·관측 부족은 `null`. */
export function monScores(flows: readonly (number | null | undefined)[]): MonScores {
  const z = {} as Record<MonWindow, number | null>
  const sum = {} as Record<MonWindow, number | null>
  let sd: number | null = null
  let obs = 0
  for (const w of MON_WINDOWS) {
    const r = windowZ(flows, w.days, MON_LOOKBACK, SIGMA_MIN_OBS)
    z[w.id] = r.z
    sum[w.id] = r.sum
    sd = r.sd
    obs = r.obs
  }
  return { z, sum, sd, obs }
}

/**
 * **σ 바닥** — 그 판 σ 중앙값의 5% 미만인 줄은 점수를 지운다.
 *
 * 까닭(실측 2026-11-20): `기타` 의 σ₁ᵧ 가 3선 358계약·10선 235계약으로 외국인(10,899)의
 * 1/30 이다. 지우지 않으면 **100계약 산 날이 신호로 읽힌다** — 수가 틀린 것이 아니라
 * 그 줄에서는 z 가 말할 것이 없다는 뜻이다.
 */
export function sigmaFloor(sds: readonly (number | null)[]): number | null {
  const v = observed(sds).filter((x) => x > 0).sort((a, b) => a - b)
  if (v.length === 0) return null
  const mid =
    v.length % 2 === 1
      ? (v[(v.length - 1) / 2] as number)
      : ((v[v.length / 2 - 1] as number) + (v[v.length / 2] as number)) / 2
  return mid * SIGMA_FLOOR_SHARE
}

/** 바닥에 걸린 줄의 점수를 전부 `null` 로. 원본을 안 고친다. */
export function applySigmaFloor(s: MonScores, floor: number | null): MonScores {
  if (floor == null || s.sd == null || s.sd >= floor) return s
  const z = {} as Record<MonWindow, number | null>
  for (const w of MON_WINDOWS) z[w.id] = null
  return { ...s, z }
}

/* ── 포지션 자 ────────────────────────────────────────────────────────────── */

/** `-10 … +10` 자 위의 두 점. 창이 안 차면 `null`. */
export type PositionRuler = {
  /** 오늘 — 찬 동그라미. */
  now: number | null
  /** 일주일 전 — 빈 동그라미. */
  prev: number | null
  /** 뒤 60일 누적(계약·억원 그대로). 말풍선이 적는다. */
  raw: number | null
  /** 1년 안 최대 |누적| — 자의 스케일. */
  scale: number | null
  /**
   * **52주 분포** — 풋볼 필드 한 줄 [OWNER 2026-12-02 2.1].
   *
   * ★ 정규화한 자(±10)의 창 안 다섯 수 + 한 달 전. 여기서 내는 까닭은 **`scale` 이
   *   여기서만 안다**는 것이다 — 화면이 다시 나누면 같은 띠가 두 꼴로 선다.
   * ⚠ 관측이 창에 못 미쳐도 **돌려준다**(`full: false`) — 「짧은 창으로 쟀다」를
   *   말풍선과 판 머리가 적는다([OWNER 2.1] 의 그 줄).
   */
  band: RangeBand | null
}

/** 뒤 `win` 날 누적의 계열. 못 잰 날은 0 으로 본다(누적은 끊기면 안 된다). */
export function rollingSum(flows: readonly (number | null | undefined)[], win: number): number[] {
  const v = flows.map((x) => (x != null && Number.isFinite(x) ? x : 0))
  const out: number[] = []
  let acc = 0
  for (let i = 0; i < v.length; i++) {
    acc += v[i] as number
    if (i >= win) acc -= v[i - win] as number
    out.push(acc)
  }
  return out
}

/**
 * 포지션 자 — `뒤 60일 누적 ÷ 1년 최대 |누적| × 10`.
 *
 * ⚠ **줄마다 제 분모로 정규화한다** ⇒ 두 줄의 +4.5 와 +3.4 는 계약 수로 견줄 수 없다.
 *   화면의 ⓘ 가 그 말을 적어야 한다.
 */
export function positionRuler(
  flows: readonly (number | null | undefined)[],
  win: number = POS_WIN,
  lookback: number = MON_LOOKBACK,
  back: number = PREV_BACK,
): PositionRuler {
  const p = rollingSum(flows, win)
  if (p.length === 0) return { now: null, prev: null, raw: null, scale: null, band: null }
  const w = p.slice(Math.max(0, p.length - lookback))
  if (w.length < win) return { now: null, prev: null, raw: null, scale: null, band: null }
  let scale = 0
  for (const v of w) scale = Math.max(scale, Math.abs(v))
  const at = (i: number) =>
    i < 0 || i >= p.length || scale === 0 ? null : ((p[i] as number) / scale) * POS_SCALE
  return {
    now: at(p.length - 1),
    prev: at(p.length - 1 - back),
    raw: p[p.length - 1] ?? null,
    scale: scale === 0 ? null : scale,
    //   ★ 띠는 **정규화한 뒤** 잰다 — 화면의 축이 그 수이고, 원래 단위로 재서 나중에
    //     나누면 반올림이 두 번 들어간다(띠 끝이 점과 1px 어긋난다).
    //   ★ 바닥을 **20** 으로 내려 부른다 [OWNER 2.1 「use the available window」] —
    //     `full: false` 가 짧은 창임을 들고 나가고 화면이 그 말을 적는다.
    band:
      scale === 0
        ? null
        : rangeBand(w.map((x) => (x / scale) * POS_SCALE), lookback, MONTH_BACK),
  }
}

/* ── 당일 강도 · 칸 비율 ──────────────────────────────────────────────────── */

/** 오늘 |흐름| 의 1년 백분위(0~100). `lib/stats.ts::rank1d` 그대로. */
export function intensity(flows: readonly (number | null | undefined)[]): number | null {
  return rank1d(flows, MON_LOOKBACK)
}

/** `상위 4%` 처럼 읽는 글자. 매수·매도 쪽은 부호가 말한다. */
export function intensityText(pct: number | null, last: number | null | undefined): string {
  if (pct == null) return NA
  const side = last == null || last === 0 ? '거래' : last > 0 ? '매수' : '매도'
  return `${side} 상위 ${Math.max(0, Math.round(100 - pct))}%`
}

/** 3년 : 10년 구성비 — 둘 다 10년등가로 바꾼 뒤의 |합| 비중. */
export function mixOf(near: number | null, far: number | null): { near: number; far: number } | null {
  const a = Math.abs(near ?? 0)
  const b = Math.abs(far ?? 0)
  if (a + b === 0) return null
  return { near: Math.round((100 * a) / (a + b)), far: Math.round((100 * b) / (a + b)) }
}

/* ── 창별 «변화» 의 z — 수준 계열용 ───────────────────────────────────────── */

/**
 * **수준 계열**(대차 비율 · 보유 비중)의 창별 변화 점수.
 * `d(t) = x(t) − x(t−n)` 을 만들고 **그 d 의 1년 표준편차**로 나눈다.
 *
 * ⚠ 흐름의 `windowZ` 와 **다른 식**이다. 흐름은 날마다 더해지는 양이라 창 합의 σ 가
 *   √n 으로 커지지만, 수준의 창 변화는 그렇지 않다 — 제 분포에서 바로 잰다.
 */
export function changeZ(
  levels: readonly (number | null | undefined)[],
  win: number,
  lookback: number = MON_LOOKBACK,
  minObs = SIGMA_MIN_OBS,
): { z: number | null; chg: number | null; sd: number | null; obs: number } {
  const v = observed(levels)
  const obs = v.length
  if (v.length <= win) return { z: null, chg: null, sd: null, obs }
  const d: number[] = []
  for (let i = win; i < v.length; i++) d.push((v[i] as number) - (v[i - win] as number))
  const chg = d[d.length - 1] as number
  if (d.length < minObs) return { z: null, chg, sd: null, obs }
  const m = meanSd(d.slice(Math.max(0, d.length - lookback)))
  const sd = m === null ? null : m.sd
  if (sd == null || sd === 0) return { z: null, chg, sd, obs }
  return { z: chg / sd, chg, sd, obs }
}

/** 수준 계열의 창 셋 점수. */
export function changeScores(levels: readonly (number | null | undefined)[]): MonScores {
  const z = {} as Record<MonWindow, number | null>
  const sum = {} as Record<MonWindow, number | null>
  let sd: number | null = null
  let obs = 0
  for (const w of MON_WINDOWS) {
    const r = changeZ(levels, w.days)
    z[w.id] = r.z
    sum[w.id] = r.chg
    sd = r.sd
    obs = r.obs
  }
  return { z, sum, sd, obs }
}

/* ── 1년 범위 띠 ──────────────────────────────────────────────────────────── */

/**
 * 1년 최저~최고와 오늘의 자리. 관측이 `minObs` 미만이면 **전부 `null`** → `n/a`.
 *
 * ★★★ **2026-12-02 에 다섯 수로 넓혔다** [OWNER 2.1 — 풋볼 필드]. 늘린 것만 적는다:
 *   사분위 둘(`q1`·`q3`) · 중앙값(`med`) · 지금(`now`) · **한 달 전**(`prevM`) ·
 *   범위 위치(`pos`) · 관측 수(`obs`) · 창이 찼나(`full`).
 *   ⚠ `lo`·`hi`·`pct` 는 **그대로**다 — 기존 소비자(대차 표의 `bandText`·사분면의 x)가
 *     그 셋을 읽는다. 더하는 것은 안전하고 **고치는 것은 안 안전하다.**
 * ★★★ **`pct` 와 `pos` 는 다른 수다** (DEFS-LOCK D1 · `lib/format.ts`):
 *     `pct` = **랭크 백분위**(창에서 지금 이하인 관측의 비율) ← 옛 이름 그대로 둔다.
 *     `pos` = **1년 자리** = (지금 − 최저) ÷ (최고 − 최저) × 100.
 *   둘을 섞으면 치우친 분포에서 크게 갈린다. 풋볼 필드의 **가로축은 `pos`** 다.
 * ⚠ **`minObs` 를 부르는 쪽이 내린다.** 기본은 그대로 250(창이 다 차야 띠가 선다)이고,
 *   [OWNER 2.1] 「Under 52 weeks of history: use the available window and state it」인
 *   자리만 낮춰 부른다 — 그러면 `full: false` 가 그 사실을 들고 나간다.
 *   ⇒ 기본값을 낮추지 않은 까닭: 지금 그 띠를 읽는 자리(대차 표·사분면)의 뜻이
 *     조용히 바뀐다. 바꾸는 것은 그 화면의 결정이지 이 함수의 결정이 아니다.
 */
export type RangeBand = {
  lo: number
  hi: number
  /** **랭크 백분위**(%) — 창에서 지금 이하인 관측의 비율. `pos` 와 다른 수다. */
  pct: number | null
  q1: number
  med: number
  q3: number
  now: number
  /** 한 달 전(20관측 뒤). 창에 안 들면 `null` — 첫 값으로 밀지 않는다. */
  prevM: number | null
  /** **1년 자리**(%). 폭이 0 이면 `null`(0% 가 아니다). */
  pos: number | null
  obs: number
  /** 창이 `lookback` 만큼 **다 찼나**. */
  full: boolean
} | null

/** 「한 달 전」이 몇 관측 뒤인가 — 20영업일. */
export const MONTH_BACK = 20

/** 정렬된 표본의 `q` 분위(0~1) — **선형 보간**. 관례를 한 줄로 못박는다. */
function quantileSorted(sorted: readonly number[], q: number): number {
  if (sorted.length === 1) return sorted[0] as number
  const i = (sorted.length - 1) * q
  const lo = Math.floor(i)
  const hi = Math.ceil(i)
  const a = sorted[lo] as number
  const b = sorted[hi] as number
  return lo === hi ? a : a + (b - a) * (i - lo)
}

export function rangeBand(
  levels: readonly (number | null | undefined)[],
  lookback: number = MON_LOOKBACK,
  minObs: number = RANGE_MIN_OBS,
): RangeBand {
  const v = observed(levels)
  if (v.length < minObs || v.length < 2) return null
  const w = v.slice(Math.max(0, v.length - lookback))
  const now = w[w.length - 1] as number
  const sorted = [...w].sort((a, b) => a - b)
  const lo = sorted[0] as number
  const hi = sorted[sorted.length - 1] as number
  return {
    lo,
    hi,
    pct: percentileOf(w, now),
    q1: quantileSorted(sorted, 0.25),
    med: quantileSorted(sorted, 0.5),
    q3: quantileSorted(sorted, 0.75),
    now,
    prevM: w.length > MONTH_BACK ? (w[w.length - 1 - MONTH_BACK] as number) : null,
    pos: hi === lo ? null : ((now - lo) / (hi - lo)) * 100,
    obs: w.length,
    full: w.length >= lookback,
  }
}

/* ── 순위 — 원천을 섞지 않는다 ────────────────────────────────────────────── */

/** 「주체 / 칸」 한 짝. `source` 는 **원천 이름**이고 한 순위에 하나뿐이어야 한다. */
export type RankPair = { source: string; investor: string; bucket: string; value: number }

export type RankLists = { source: string; top: RankPair[]; bottom: RankPair[] }

/**
 * 상위·하위 N.
 *
 * ★★★ **원천이 둘이면 터진다.** 실측 2026-11-20 의 20일 합: 크레딧 원천
 *   (`bis_otc_investor_daily`)의 1위가 `운용(공모)/은행채 +176,782억`이고 국고·통안 원천
 *   (`국고통안_주체별순매수`)의 1위가 `보험+기금/국고 30Y +30,611억` 이다 — 한 자리에
 *   세우면 **크레딧이 열 칸을 다 먹는다.** 둘은 유니버스가 다르지 비교 가능한 양이 아니다.
 *   ⇒ 섞는 것을 **막는다**(조용히 거르지 않는다 — 부르는 쪽이 틀린 것이다).
 */
export function topBottom(pairs: readonly RankPair[], n = 5): RankLists {
  const srcs = [...new Set(pairs.map((p) => p.source))]
  if (srcs.length > 1) {
    throw new Error(`한 순위에 원천이 둘 이상이다: ${srcs.join(' · ')}`)
  }
  const sorted = [...pairs].sort((a, b) => b.value - a.value)
  return {
    source: srcs[0] ?? '',
    top: sorted.slice(0, n),
    bottom: sorted.slice(Math.max(0, sorted.length - n)).reverse(),
  }
}

/* ── 종목 짧은 이름 ───────────────────────────────────────────────────────── */

/**
 * `국고01875-5103(21-2)` + `30Y` → **`30Y 21-2`** — 한 줄에 서는 이름
 * ([OWNER 2026-11-23]).
 *
 * 까닭: 긴 이름은 1440 에서 **네 줄**로 접혀 줄 키가 89px 이 됐다(실측 2026-11-23).
 * 종목 일곱 줄이 들어가려면 줄이 32px 이어야 하고 그러려면 이름이 한 줄이어야 한다.
 * ⚠ 괄호가 없는 종목이 **있다**(이름이 빈 종목도 있다) ⇒ 그때는 ISIN 이 이름이다.
 */
export function shortIssue(name: string, sub: string, code: string): string {
  const serial = /\(([^)]+)\)\s*$/.exec(name ?? '')?.[1] ?? ''
  const tenor = (sub ?? '').trim()
  if (serial && tenor) return `${tenor} ${serial}`
  if (serial) return serial
  /*  ★★★ **괄호 일련번호가 없는 종목이 있다 — 통안이 그렇다**(실측 2026-11-24:
      `통안DC027-0105-0910`). 앞 판은 그때 ISIN 열두 자를 통째로 붙여 `2.0Y KR310101GEA8`
      가 됐고, 그 이름이 **두 줄로 접혀** 줄 키가 30 → 76 이 되면서 표가 판을 95px 넘겼다
      (「통안」 고르개 자리가 세 창에서 다 빨갰다).
      ⇒ 자가 없으면 **ISIN 끝 네 자**로 줄인다 — 한 판 안에서 겹치지 않고 한 줄에 선다.
      온전한 이름과 ISIN 은 **말풍선**이 그대로 들고 있다(잃는 것이 없다). */
  const tail = (code ?? '').slice(-4)
  if (tenor) return tail ? `${tenor} ${tail}` : tenor
  return tail || code
}

/* ── 자료 깊이 꼬리표 ─────────────────────────────────────────────────────── */

/**
 * 「자료 N일」 — 창이 안 차는 묶음이 **왜** `n/a` 인지 화면이 말하게 한다.
 * 크레딧은 30일이라 점수·백분위가 원리상 안 선다(「없어서」가 아니라 「얕아서」).
 */
export function coverageNote(days: number, need: number = SIGMA_MIN_OBS): string {
  return days >= need ? `자료 ${days.toLocaleString('ko-KR')}일` : `자료 ${days}일 — 점수 ${NA}`
}

/** 창이 설 만큼 깊은가. */
export function deepEnough(days: number, need: number = SIGMA_MIN_OBS): boolean {
  return days >= need
}

/* ── 줄 하나 ──────────────────────────────────────────────────────────────── */

/** 모니터 표의 **줄 하나**. 수만 담는다 — 색·서식은 표현층이다. */
export type MonitorRow = {
  id: string
  label: string
  unit: string
  scores: MonScores
  ruler: PositionRuler
  intensity: number | null
  /** 오늘 흐름 — 강도 글자의 부호가 이걸 본다. */
  last: number | null
  mix: { near: number; far: number } | null
  verdict: Verdict
  /** 지문 창에 롤이 겹치나 — 이름 뒤 꼬리표. */
  roll: boolean
  /** 보기 환산 밖 — 단위에 「10년등가」를 붙이지 않는다. */
  rawUnit: boolean
}

/** 줄 재료 — 10년등가 합산 계열과 두 다리의 20일 합. */
export type MonitorInput = {
  id: string
  label: string
  unit: string
  flows: readonly (number | null | undefined)[]
  near20?: number | null
  far20?: number | null
  roll?: boolean
  /**
   * **보기 환산 밖**인 줄. 선물 모니터의 기본 보기는 10년등가라 판이 단위에 그 글자를
   * 붙이는데, 두 다리의 **차**(10선−3선)는 환산 대상이 아니라 **그냥 계약**이다.
   * ⚠ 실측 2026-11-24: 이 손잡이가 없던 동안 그 줄 말풍선이 `오늘 -3,189 **10년등가**
   *   계약` 으로 적혔다 — 수는 맞고 **단위가 거짓**이었다. 화면이 거짓말하는 쪽이
   *   틀린 수보다 고치기 어렵다(사람이 안 의심한다).
   */
  rawUnit?: boolean
}

/**
 * 판 하나 = 줄 여럿. **σ 바닥을 판 안에서 정하므로 줄을 따로 만들 수 없다** —
 * 이 함수가 유일한 입구다.
 */
export function monitorRows(inputs: readonly MonitorInput[]): MonitorRow[] {
  const raw = inputs.map((i) => ({ i, s: monScores(i.flows) }))
  const floor = sigmaFloor(raw.map((r) => r.s.sd))
  return raw.map(({ i, s }) => {
    const scores = applySigmaFloor(s, floor)
    const obsArr = observed(i.flows)
    return {
      id: i.id,
      label: i.label,
      unit: i.unit,
      scores,
      ruler: positionRuler(i.flows),
      intensity: intensity(i.flows),
      last: obsArr.length ? (obsArr[obsArr.length - 1] as number) : null,
      mix: mixOf(i.near20 ?? null, i.far20 ?? null),
      verdict: verdictOf(scores.z.w1),
      roll: i.roll ?? false,
      rawUnit: i.rawUnit ?? false,
    }
  })
}

/* ── 10년등가 환산 ────────────────────────────────────────────────────────── */

/**
 * 3년 계약을 10년등가로 바꾸는 배수 = **DV01 비**.
 *
 * 선물 내재금리(`risk.json.hedge.{3Y,10Y}.fut`)로 5% 쿠폰 명목채를 가격 매겨 잰다 —
 * 실측 2026-11-20: KTB3 2,881원/계약/bp · KTB10 8,690 ⇒ **3.0159**.
 * (레거시 IRS PV01 비는 2.9483 으로 2.3% 안에서 같다 — 어느 쪽을 써도 합산이 안 흔들린다.)
 */
export function tenEqv(near: number | null | undefined, far: number | null | undefined, ratio: number): number | null {
  const a = near == null || !Number.isFinite(near) ? null : near
  const b = far == null || !Number.isFinite(far) ? null : far
  if (a == null && b == null) return null
  return (a ?? 0) + (b ?? 0) * ratio
}

/** 두 계열을 날짜축 위에서 10년등가로 합친다. 둘 다 없는 날만 `null`. */
export function tenEqvSeries(
  near: readonly (number | null | undefined)[],
  far: readonly (number | null | undefined)[],
  ratio: number,
): (number | null)[] {
  const n = Math.max(near.length, far.length)
  const out: (number | null)[] = []
  for (let i = 0; i < n; i++) out.push(tenEqv(near[i], far[i], ratio))
  return out
}

/* ── 잔존만기 칸 ──────────────────────────────────────────────────────────── */

/** 잔존연수 → 칸. 음수(이미 만기)는 `1Y 미만` 에 넣는다 — 버리면 합이 안 맞는다. */
export function maturityBucket(years: number | null | undefined): MaturityBucket | null {
  if (years == null || !Number.isFinite(years)) return null
  if (years < 1) return '1Y 미만'
  if (years < 3) return '1-3Y'
  if (years < 5) return '3-5Y'
  if (years < 10) return '5-10Y'
  return '10Y 초과'
}

/** 두 날짜 사이의 잔존연수(365일 기준). 덤프와 화면이 **같은 자**를 쓰게 한다. */
export function yearsBetween(from: string, to: string): number | null {
  const a = Date.parse(from)
  const b = Date.parse(to)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return (b - a) / (365 * 24 * 3600 * 1000)
}

/* ── 서식 ─────────────────────────────────────────────────────────────────── */

/** 점수 글자 — 부호를 달고 소수 한 자리. 못 재면 `n/a`. */
export function scoreText(z: number | null | undefined): string {
  if (z == null || !Number.isFinite(z)) return NA
  //   ★★★ **|z| ≥ 10 은 소수를 떼고 정수로** 적는다. `+11.9` 는 네 자리라 92px 점수 칸에서
  //     **두 줄로 접혔고**(실측 2026-11-24 `개인` 의 3개월 +11.9) 그 줄 하나가 30 → 49px 로
  //     부풀어 표가 판을 넘겼다 — 맞춤 자가 그 값으로 줄 하나를 「외 N」 뒤로 보냈다.
  //     그 크기는 이미 3σ 막대가 포화된 자리라 소수 한 자리가 더 말해 주는 것이 없다.
  //     **글자만 줄인다 — 수는 안 바꾼다**(말풍선이 창 합을 그대로 적는다).
  const a = Math.abs(z)
  const mag = a >= 10 ? Math.round(a) : Math.round(a * 10) / 10
  const body = a >= 10 ? mag.toFixed(0) : mag.toFixed(1)
  return mag !== 0 && z < 0 ? `-${body}` : `+${body}`
}

/** 막대가 차는 비율 −1 … +1 (3σ 에서 끝). 못 재면 `null`. */
export function barFill(z: number | null | undefined, cap: number = BAR_SIGMA): number | null {
  if (z == null || !Number.isFinite(z)) return null
  return Math.max(-1, Math.min(1, z / cap))
}

/** 그 창을 **채울 자료가 있나** — 없으면 화면이 칸을 안 세운다. */
export function windowsThatFit(days: number): MonWindow[] {
  return MON_WINDOWS.filter((w) => days >= w.days).map((w) => w.id)
}

/* ── 보유 비중 줄 ─────────────────────────────────────────────────────────── */

/** 외국인 보유 비중 한 줄 — 합계 / 국고 / 통안. */
export type ShareRow = {
  id: string
  label: string
  /** 상장잔액 대비 보유 비중(%). */
  share: number | null
  scores: MonScores
  band: RangeBand
  /** 분모에 든 종목 수 — 커버리지를 화면이 들고 말한다. */
  codes: number | null
  obs: number
}

export function shareRows(
  inputs: readonly { id: string; label: string; shares: readonly (number | null)[]; codes?: number | null }[],
): ShareRow[] {
  return inputs.map((i) => {
    const v = observed(i.shares)
    return {
      id: i.id,
      label: i.label,
      share: v.length ? (v[v.length - 1] as number) : null,
      scores: changeScores(i.shares),
      //   ★ 바닥을 **20** 으로 내려 부른다 [OWNER 2026-12-02 2.1 「Under 52 weeks of
      //     history: use the available window and state it in the panel meta and
      //     tooltip」]. 이 원천은 2026-01-02 부터라 관측이 **221일**(실측)이고 기본
      //     바닥 250 에서는 띠가 통째로 `null` 이었다 — 「범위를 못 잰다」가 아니라
      //     「짧은 창이다」가 사실이다. `full: false` 가 그 사실을 들고 나간다.
      band: rangeBand(i.shares, MON_LOOKBACK, MONTH_BACK),
      codes: i.codes ?? null,
      obs: v.length,
    }
  })
}

/* ── 대차 종목 줄 ─────────────────────────────────────────────────────────── */

export type LendMonitorRow = {
  code: string
  /** 한 줄짜리 짧은 이름 — `30Y 21-2`. */
  short: string
  /** 긴 이름은 말풍선으로 간다. */
  name: string
  scores: MonScores
  /** 발행잔액 대비 대차 비율(%). */
  ratio: number | null
  /** 일주일 전 비율 — 빈 동그라미. */
  ratioPrev: number | null
  band: RangeBand
  intensity: number | null
  verdict: string
  obs: number
}

export function lendMonitorRows(
  inputs: readonly {
    code: string
    name: string
    sub: string
    /** 비율(%)의 일별 계열 — 오래된 것이 왼쪽. */
    ratios: readonly (number | null)[]
  }[],
): LendMonitorRow[] {
  return inputs.map((i) => {
    const v = observed(i.ratios)
    const scores = changeScores(i.ratios)
    //   강도는 **비율의 하루 변화** 위에서 센다 — 수준의 순위는 band 가 이미 말한다.
    const d: (number | null)[] = i.ratios.map((x, k) => {
      const p = k > 0 ? i.ratios[k - 1] : null
      return x == null || p == null ? null : x - p
    })
    return {
      code: i.code,
      short: shortIssue(i.name, i.sub, i.code),
      name: i.name === '' ? i.code : i.name,
      scores,
      ratio: v.length ? (v[v.length - 1] as number) : null,
      ratioPrev: v.length > PREV_BACK ? (v[v.length - 1 - PREV_BACK] as number) : null,
      band: rangeBand(i.ratios),
      intensity: rank1d(d, MON_LOOKBACK),
      verdict: verdictOfChange(scores.z.w1),
      obs: v.length,
    }
  })
}

/** 비율 자 위의 자리(0~1). `LEND_RULER_MAX` 를 넘으면 끝에 붙인다(잘라 그리지 않는다). */
export function rulerFill(pct: number | null | undefined, max: number = LEND_RULER_MAX): number | null {
  if (pct == null || !Number.isFinite(pct)) return null
  return Math.max(0, Math.min(1, pct / max))
}

/* ── 매수/매도 우위 **국면** — 세로 띠의 규칙 [OWNER 2026-12-02 2.2] ──────────── */

/**
 * > 「Rule on the sum of checked series: **20-day net flow percentile in its trailing
 * >  1-year distribution**, >= 80th 매수 우위, <= 20th 매도 우위; for 대차, **rising
 * >  balance pressure = 매도 우위**. Named constants; rule in the tooltip and FLOW doc.
 * >  Report the share of shaded days; **if above 30%, tighten to 90th/10th** and report.」
 *
 * ★★★ **왜 백분위인가**(합의 부호가 아니라): 20일 순매수의 **크기**는 주체마다 자릿수가
 *   다르고(계약 ↔ 억원) 해마다 다르다. 제 1년 분포 안의 자리로 물으면 **한 규칙**이
 *   모든 줄에 선다. 앞 판의 음영은 「누적 합이 0 위냐 아래냐」였는데 그것은 **창의
 *   시작점**이 정하는 수라 기간 토글을 바꾸면 음영이 통째로 바뀌었다.
 * ⚠ **대차는 뒤집는다** — 잔량이 **늘면** 숏이 쌓인 것이라 **매도 우위**다.
 *   뒤집는 일은 부르는 쪽이 `invert` 로 말한다(이 함수가 줄 이름을 보고 추측하지 않는다).
 * ⚠ 창이 안 차는 날은 **국면이 없다**(흰 바탕) — 「중립」과 「아직 못 잼」을 섞지 않는다.
 */
export const REGIME_WIN = 20
/** 문턱 한 쌍 — 기본. 음영이 너무 잦으면 아래 `REGIME_TIGHT` 로 조인다. */
export const REGIME_HI = 80
export const REGIME_LO = 20
/** 조인 문턱 — [OWNER 2.2] 「if above 30%, tighten to 90th/10th」. */
export const REGIME_TIGHT_HI = 90
export const REGIME_TIGHT_LO = 10
/** 그 문턱을 넘으면 조인다 — 칠한 날의 **비율**(%). */
export const REGIME_MAX_SHARE = 30

export type RegimeKind = 'buy' | 'sell'

export type RegimeBands = {
  /** 날마다의 국면. `null` 이면 안 칠한다. `flows` 와 **같은 길이**다. */
  zones: (RegimeKind | null)[]
  /** 칠한 날의 비율(%) — 화면이 이 수를 적는다. */
  sharePct: number
  /** 실제로 쓴 문턱 — 조였으면 90/10 이다. */
  hi: number
  lo: number
  /** 조였나 — 화면이 그 사실을 말한다. */
  tightened: boolean
  /** 국면을 잴 수 있었던 날 수(창이 찬 날). */
  obs: number
}

/**
 * @param flows  일별 순매수(또는 대차 잔량의 **하루 변화**). 못 잰 날은 `null`.
 * @param invert 참이면 **올라가는 쪽이 매도 우위**다(대차).
 */
export function regimeBands(
  flows: readonly (number | null | undefined)[],
  invert = false,
  win: number = REGIME_WIN,
  lookback: number = MON_LOOKBACK,
): RegimeBands {
  const roll = rollingSum(flows, win)
  //   창이 차기 전의 날은 **못 잰다** — 누적이 짧은 구간의 합이라 분포와 못 견준다.
  const ready = flows.map((_, i) => i >= win - 1)

  const at = (hi: number, lo: number): (RegimeKind | null)[] =>
    roll.map((v, i) => {
      if (!ready[i]) return null
      //   제 **직전 1년**의 분포 — 오늘을 품는다(오늘이 최고면 100 이다).
      const from = Math.max(0, i - lookback + 1)
      const sample: number[] = []
      for (let k = from; k <= i; k++) if (ready[k]) sample.push(roll[k] as number)
      if (sample.length < win) return null
      const pct = percentileOf(sample, v as number)
      if (pct == null) return null
      const up: RegimeKind = invert ? 'sell' : 'buy'
      const down: RegimeKind = invert ? 'buy' : 'sell'
      if (pct >= hi) return up
      if (pct <= lo) return down
      return null
    })

  const obs = ready.filter(Boolean).length
  const share = (z: (RegimeKind | null)[]) =>
    obs === 0 ? 0 : (z.filter((x) => x != null).length / obs) * 100

  let zones = at(REGIME_HI, REGIME_LO)
  let sharePct = share(zones)
  let hi = REGIME_HI
  let lo = REGIME_LO
  let tightened = false
  //   ★ 오너의 자동 조이기 — 너무 자주 칠하면 음영이 아무것도 강조하지 않는다.
  if (sharePct > REGIME_MAX_SHARE) {
    zones = at(REGIME_TIGHT_HI, REGIME_TIGHT_LO)
    sharePct = share(zones)
    hi = REGIME_TIGHT_HI
    lo = REGIME_TIGHT_LO
    tightened = true
  }
  return {zones, sharePct, hi, lo, tightened, obs}
}

/** 말풍선과 문서가 쓰는 **한 줄 규칙**. 글자를 두 자리에 적지 않는다. */
export function regimeRuleText(b: RegimeBands): string {
  return (
    `국면 — 체크한 계열 합의 ${REGIME_WIN}일 순매수가 제 1년 분포에서 ` +
    `${b.hi}분위 이상이면 매수 우위(옅은 초록), ${b.lo}분위 이하면 매도 우위(옅은 빨강), ` +
    `그 사이는 안 칠한다. 대차는 잔량이 늘면 매도 우위로 뒤집는다. ` +
    `칠한 날 ${b.sharePct.toFixed(0)}%` +
    (b.tightened ? ` (기본 ${REGIME_HI}/${REGIME_LO} 에서 ${b.hi}/${b.lo} 로 조였다)` : '')
  )
}
