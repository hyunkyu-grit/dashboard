/* 트레일링 창 통계 — **Flow 와 커브 섹션이 같이 쓰는 셈 한 벌.** (2026-11-12)
 *
 * ══ 왜 이 파일이 생겼나 ══════════════════════════════════════════════════════
 * 명세 둘(`Flow 재건축` · `커브 섹션`)을 겹쳐 읽으니 **같은 정의를 서로 다른 이름으로**
 * 요구하고 있었다:
 *   · Flow 「position percentile … trailing 250/750, fewer than 750 → "-"」
 *   · 커브 「1Y·3Y 백분위 … rank within trailing 250 and 750, fewer → "-"」  ← **같은 것**
 *   · Flow 「% = change / |previous position|, "-" when |prev| < 1Y max 의 5%」
 *   · 커브 「% = change / |previous level|, "-" when |prev| < 5bp」          ← **가드만 다름**
 *
 * 그리고 이 리포는 이미 같은 셈을 **세 번째로** 지으려던 참이었다 — 2026-11-12 홈 레인이
 * `lib/home.ts` 에 `pctOfRate`·`pctOfBp` 를, `FactorGrid` 에 `columnScale` 을 따로 지었다.
 * ⇒ **먼저 한 자리에 모은다.** 안 모으면 화면마다 같은 수가 조금씩 다르게 나온다 —
 *   이 리포가 `Unit` 두 벌 · 히트맵 셋으로 이미 겪은 병이다.
 *
 * ══ 규율 ════════════════════════════════════════════════════════════════════
 * · **못 잰 것은 `null` 이다.** 0 으로 메우지 않는다 — 화면이 `-` 를 둔다.
 * · 창이 안 차면 `null`. 「750일이 필요한데 400일뿐」이면 **그 칸은 못 재는 칸**이다.
 * · 이 파일은 **수만** 다룬다. 색·서식·토큰은 여기 없다(표현층의 일).
 * · `node:fs` 를 안 쓴다 — 그래서 시험이 수를 직접 건다.
 */

/* ── 창 길이 ──────────────────────────────────────────────────────────────── */

/** 1년 = 250영업일. 두 명세가 같은 수를 쓴다. */
export const WIN_1Y = 250
/** 3년 = 750영업일. 이력이 모자라면 그 칸은 `-` 다. */
export const WIN_3Y = 750

/**
 * 분기 환산 계수 — `σ₃ᴍ = sd(일간 변화) × √63`.
 * 63 = 250 ÷ 4(영업일 기준 한 분기). 커브 명세의 `C+R/σ` 분모가 이것이다.
 */
export const QUARTER_DAYS = 63

/* ── 바닥: 못 잰 값 걷어내기 ──────────────────────────────────────────────── */

/**
 * `null`·`NaN`·`Infinity` 를 걷어낸 **관측만**의 배열.
 *
 * ★ 걷어낸 **뒤에** 창을 센다. 「최근 250칸」이 아니라 **「최근 관측 250개」**다 —
 *   휴일·결측이 섞인 계열에서 앞쪽을 자르면 창이 조용히 짧아지고, 짧아진 창의 백분위는
 *   더 극단으로 나온다(없는 날이 분모에서 빠지므로).
 */
export function observed(xs: readonly (number | null | undefined)[]): number[] {
  const out: number[] = []
  for (const x of xs) if (x != null && Number.isFinite(x)) out.push(x)
  return out
}

/** 끝에서 `n` 개의 관측. 모자라면 `null` — **채우지 않는다.** */
export function tail(xs: readonly (number | null | undefined)[], n: number): number[] | null {
  const v = observed(xs)
  return v.length < n ? null : v.slice(v.length - n)
}

/* ── 백분위 ───────────────────────────────────────────────────────────────── */

/**
 * `x` 가 `sample` 안에서 몇 % 자리인가 — **이하인 관측의 비율 × 100**.
 *
 * 정의를 한 줄로 못박는 까닭: 백분위는 관례가 여럿이고(이하/미만/보간) 화면 둘이 다른
 * 관례를 쓰면 **같은 수가 다른 자리로 찍힌다.** 여기 한 줄이 이 리포의 관례다.
 *   · 가장 작은 값 → 양수(0 이 아니다). 표본에 저보다 작은 것이 없다는 뜻이지 「0%」가 아니다.
 *   · 가장 큰 값 → 100.
 */
export function percentileOf(sample: readonly number[], x: number): number | null {
  if (sample.length === 0 || !Number.isFinite(x)) return null
  let le = 0
  for (const v of sample) if (v <= x) le++
  return (le / sample.length) * 100
}

/**
 * 계열의 **마지막 값**이 트레일링 `win` 창에서 몇 % 자리인가.
 * 창이 안 차면 `null`(화면은 `-`) — 커브·Flow 명세의 「fewer than … → "-"」가 이 줄이다.
 *
 * ⚠ 창에는 **오늘을 포함**한다. 오늘을 빼면 「100%」가 영원히 안 나온다.
 */
export function windowPercentile(
  xs: readonly (number | null | undefined)[],
  win: number,
): number | null {
  const t = tail(xs, win)
  if (t === null) return null
  return percentileOf(t, t[t.length - 1] as number)
}

/**
 * 트레일링 `win` 창의 **최저~최고**. 창이 안 차면 `null` — `windowPercentile` 과 **같은
 * 조건**이다(둘이 갈리면 「자리는 60% 인데 범위는 모른다」가 나온다).
 *
 * ★ 왜 생겼나 [lane-c · 2026-12-02]: 백분위를 **띠 위의 점**으로 그리면서 말풍선이
 *   「1년 최저 ~ 최고」를 적어야 했는데, 그 수를 아는 것은 창고가 아니라 **이 창**이다.
 *   `windowPercentile` 이 이미 같은 꼬리를 뽑으므로 자를 둘로 두지 않고 옆에 세운다.
 */
export function windowRange(
  xs: readonly (number | null | undefined)[],
  win: number,
): { lo: number; hi: number } | null {
  const t = tail(xs, win)
  if (t === null) return null
  let lo = t[0] as number
  let hi = t[0] as number
  //   ⚠ `Math.min(...t)` 로 안 센다 — 창이 커지면 인자 수 한계에 걸린다.
  for (const v of t) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return { lo, hi }
}

/* ── 연속 · 하루 순위 ─────────────────────────────────────────────────────── */

/**
 * **연속**(streak) — 오늘부터 거슬러 **같은 부호**가 몇 날 이어졌나. 부호를 달고 돌려준다.
 *
 * 명세: 「A zero day ends the streak. Signed (+5, -3).」
 * ⇒ **0 은 흐름을 끊는다.** 0 을 「부호 없음」으로 보고 건너뛰면 쉬는 날을 사이에 둔 두
 *   구간이 한 구간으로 붙어, 「닷새 연속 샀다」가 거짓이 된다.
 * ⚠ 못 잰 날(`null`)도 **끊는다** — 샀는지 안 샀는지 모르는 날을 「이어졌다」로 셀 수 없다.
 */
export function streak(flows: readonly (number | null | undefined)[]): number {
  let n = 0
  let sign = 0
  for (let i = flows.length - 1; i >= 0; i--) {
    const f = flows[i]
    if (f == null || !Number.isFinite(f) || f === 0) break
    const s = f > 0 ? 1 : -1
    if (sign === 0) sign = s
    else if (s !== sign) break
    n++
  }
  return n * sign
}

/**
 * **하루 순위**(1D rank) — 오늘 흐름의 **크기**가 트레일링 창의 `|f|` 안에서 몇 % 자리인가.
 *
 * 명세: 「percentile of |f(today)| within the trailing 250 trading days of |f|」.
 * ★ 크기만 본다(절댓값) — 방향은 `streak` 과 부호가 따로 말한다. 그래서 큰 매도도
 *   큰 매수와 **같은 순위**를 받는다. 그게 이 수의 뜻이다(「평소와 달리 컸나」).
 */
export function rank1d(
  flows: readonly (number | null | undefined)[],
  win: number = WIN_1Y,
): number | null {
  const t = tail(flows, win)
  if (t === null) return null
  const abs = t.map((v) => Math.abs(v))
  return percentileOf(abs, abs[abs.length - 1] as number)
}

/* ── 분포 ─────────────────────────────────────────────────────────────────── */

/** 평균과 **표본표준편차**(n−1). 관측 둘 미만이면 `null`. */
export function meanSd(sample: readonly number[]): { mean: number; sd: number } | null {
  if (sample.length < 2) return null
  const mean = sample.reduce((a, b) => a + b, 0) / sample.length
  const v = sample.reduce((a, b) => a + (b - mean) ** 2, 0) / (sample.length - 1)
  return { mean, sd: Math.sqrt(v) }
}

/**
 * **±1σ 밴드** — 트레일링 창의 평균과 표준편차(Flow 명세 Panel B).
 * 창이 안 차면 `null` — 반쯤 찬 창으로 그린 밴드는 그림에서 사실처럼 보인다.
 */
export function sigmaBand(
  xs: readonly (number | null | undefined)[],
  win: number = WIN_1Y,
): { mean: number; sd: number; lo: number; hi: number } | null {
  const t = tail(xs, win)
  if (t === null) return null
  const m = meanSd(t)
  if (m === null) return null
  return { ...m, lo: m.mean - m.sd, hi: m.mean + m.sd }
}

/**
 * **σ₃ᴍ** — 일간 **변화**의 표준편차를 분기로 늘린 것(커브 명세의 `C+R/σ` 분모).
 *
 * ⚠ **수준이 아니라 «변화»의 표준편차다.** 수준으로 재면 추세가 분산으로 둔갑해
 *   추세장에서 σ 가 터진다. 명세가 「standard deviation of daily changes」라 적은 그 까닭이다.
 * 변화를 `win` 개 모으려면 수준이 `win + 1` 개 필요하다.
 */
export function sigma3M(
  levels: readonly (number | null | undefined)[],
  win: number = WIN_1Y,
): number | null {
  const v = observed(levels)
  if (v.length < win + 1) return null
  const last = v.slice(v.length - (win + 1))
  const d: number[] = []
  for (let i = 1; i < last.length; i++) d.push((last[i] as number) - (last[i - 1] as number))
  const m = meanSd(d)
  return m === null ? null : m.sd * Math.sqrt(QUARTER_DAYS)
}

/**
 * **창 «합»의 z** — `Σ_창 f ÷ (σ_일별 × √n)`. FLOW 모니터의 흐름 점수
 * ([OWNER 2026-11-23] 결정 ②).
 *
 * ★★★ **창 «평균» ÷ 일별 σ 가 아니다.** 그 식은 n 개의 평균을 한 날의 σ 로 나누므로
 *   창이 길어질수록 √n 만큼 0 쪽으로 눌린다. 실측 2026-11-20(선물 10년등가 · 6주체):
 *   그 식의 1주 점수가 **여섯 모두 |s| < 0.7** 이라 판정이 영영 「약한·중립」이고,
 *   막대 끝을 3σ 에 두면 막대가 길이의 22% 를 못 넘는다. √n 을 넣으면 같은 날이
 *   외국인 +1.21 · 금융투자 −1.49 로 갈리고, 1년 250일에서 |z|>3 이 주체마다 **0~5일**
 *   (최대 4.47)이라 3σ 막대 끝이 비로소 눈금 구실을 한다.
 *
 * ⚠ σ 는 **창이 아니라 `lookback` 에서** 잰다 — 창 안에서 재면 분자와 분모가 같은
 *   자료라 「평소보다 큰가」를 못 묻는다.
 * ⚠ 관측이 `minObs` 보다 적으면 `null`(화면은 `n/a`). 0 이 아니다.
 * ⚠ σ 가 0 이면 `null` — 나누면 ±∞ 다.
 */
export function windowZ(
  flows: readonly (number | null | undefined)[],
  win: number,
  lookback: number = WIN_1Y,
  minObs = 125,
): { z: number | null; sum: number | null; sd: number | null; obs: number } {
  const v = observed(flows)
  const obs = Math.min(v.length, lookback)
  if (v.length < win) return { z: null, sum: null, sd: null, obs }
  const sum = v.slice(v.length - win).reduce((a, b) => a + b, 0)
  if (v.length < minObs) return { z: null, sum, sd: null, obs }
  const m = meanSd(v.slice(Math.max(0, v.length - lookback)))
  const sd = m === null ? null : m.sd
  if (sd == null || sd === 0) return { z: null, sum, sd, obs }
  return { z: sum / (sd * Math.sqrt(win)), sum, sd, obs }
}

/* ── 포지션 ───────────────────────────────────────────────────────────────── */

/**
 * **누적 포지션** `P(t)` — 고정 기준일부터의 흐름 누적(Flow 명세).
 *
 * ⚠ 못 잰 날은 **0 으로 더한다**(= 그날 포지션이 안 변한다). 여기서만 `null` 을 0 으로
 *   보는 까닭: 누적은 **이어진 선**이라 한 날을 비우면 그 뒤가 전부 `null` 이 된다.
 *   「그날 거래를 모른다」와 「그날 거래가 없었다」가 다르다는 것은 **흐름** 칸이 말하고,
 *   포지션 선은 끊기지 않는 것이 더 정직하다. 이 선택을 여기 적어 둔다.
 */
export function cumulative(flows: readonly (number | null | undefined)[]): number[] {
  const out: number[] = []
  let acc = 0
  for (const f of flows) {
    if (f != null && Number.isFinite(f)) acc += f
    out.push(acc)
  }
  return out
}

/**
 * **포지션의 기준점** — Flow 명세: 「cumulative sum of f from a fixed anchor of
 * **2023-01-02**, or the earliest date if later」.
 *
 * ★★★ **고정이라는 것이 요점이다.** 창이 움직이면 포지션의 «수준»이 날마다 달라져
 *   「얼마나 쌓였나」를 말할 수 없다. 그림의 출처 줄이 이 날짜를 적어야 한다(명세).
 */
export const POSITION_ANCHOR = '2023-01-02'

/**
 * 기준점부터의 **누적 포지션**. 기준점 앞은 `null` — 0 이 아니다.
 *
 * ⚠ 0 으로 채우면 그림이 기준점 앞에서 **평평한 선**을 긋고, 그건 「그때 포지션이 0
 *   이었다」는 거짓이 된다. 우리는 그때를 **안 그린다.**
 * ⚠ 기준점이 자료보다 이르면 **자료의 첫날**이 기준점이다(명세 「or the earliest date
 *   if later」의 뒤집힌 쪽) — 그 경우에도 전 구간이 그려진다.
 */
export function positionFrom(
  dates: readonly string[],
  flows: readonly (number | null | undefined)[],
  anchor: string = POSITION_ANCHOR,
): (number | null)[] {
  const out: (number | null)[] = []
  let acc: number | null = null
  for (let i = 0; i < dates.length; i++) {
    const d = dates[i] as string
    if (acc === null && d >= anchor) acc = 0
    if (acc === null) {
      out.push(null)
      continue
    }
    const f = flows[i]
    //   못 잰 날은 **0 으로 더한다**(= 그날 포지션이 안 변한다) — `cumulative` 와 같은
    //   까닭이고 그 머리말에 적혀 있다. 누적은 이어진 선이라 한 날을 비우면 그 뒤가 전부
    //   사라진다.
    if (f != null && Number.isFinite(f)) acc += f
    out.push(acc)
  }
  return out
}

/**
 * 두 포지션의 **격차** — Flow 명세의 「10선 − 3선」 줄.
 * 한쪽이라도 없는 날은 `null`(0 이 아니다 — 격차가 0 인 것과 모르는 것은 다르다).
 */
export function gap(
  long: readonly (number | null | undefined)[],
  short: readonly (number | null | undefined)[],
): (number | null)[] {
  const n = Math.max(long.length, short.length)
  const out: (number | null)[] = []
  for (let i = 0; i < n; i++) {
    const a = long[i]
    const b = short[i]
    out.push(a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) ? null : a - b)
  }
  return out
}

/* ── 변화율 ───────────────────────────────────────────────────────────────── */

/**
 * **변화율(%)** — `변화 ÷ |전일| × 100`. 두 명세의 「% column」이 이 한 함수다.
 *
 * ★ 분모가 **절댓값**이다. 안 그러면 음수 줄에서 부호가 뒤집혀 화살표와 %가 서로 다른
 *   말을 한다(BSS 1Y `−9.8 → −5.9` 는 **+3.9bp 올랐는데** `3.9/−9.8` 은 −39.8% 다).
 *
 * `floor` — 분모가 이보다 작으면 `null`. **명세가 가드 값을 각자 준다**:
 *   · 커브 「"-" when |previous level| < 5bp」            ⇒ `floor = 5`
 *   · Flow 「"-" when |prev| < 1Y max |position| 의 5%」  ⇒ `floor = 0.05 × max|P|`
 *   ⇒ 가드를 **부르는 쪽이 준다.** 함수 안에 수를 박으면 두 명세 중 하나가 틀린다.
 * ⚠ `floor` 를 안 주면 0 이 아닌 분모는 전부 통과한다 — 작은 분모에서 수가 커지는 것은
 *   **참**이고, 가릴지 말지는 부르는 쪽이 정한다.
 */
export function pctChange(
  now: number | null | undefined,
  delta: number | null | undefined,
  floor = 0,
): number | null {
  if (now == null || delta == null || !Number.isFinite(now) || !Number.isFinite(delta)) return null
  const prev = now - delta
  const abs = Math.abs(prev)
  if (abs === 0 || abs < floor) return null
  return (delta / abs) * 100
}

/**
 * Flow 명세의 가드 값 — **그 줄 1년 치 `|포지션|` 최댓값의 5%**.
 * 창이 안 차면 `0`(= 가드 없음)을 돌려준다 — 이력이 짧다고 % 를 통째로 가리지 않는다.
 */
export const PCT_FLOOR_SHARE = 0.05
export function pctFloorFromPosition(
  positions: readonly (number | null | undefined)[],
  win: number = WIN_1Y,
): number {
  const v = observed(positions)
  if (v.length === 0) return 0
  const last = v.slice(Math.max(0, v.length - win))
  let m = 0
  for (const x of last) m = Math.max(m, Math.abs(x))
  return m * PCT_FLOOR_SHARE
}

/**
 * **금리 줄의 변화율** — 수준이 `%` 이고 변화가 `bp` 인 칸(국고·IRS 수준).
 * 단위를 맞춰야 하므로 bp 를 100 으로 나눠 % 자리로 내린 뒤 위 규칙을 그대로 쓴다.
 * ⚠ `pctChange` 와 **섞지 마라** — 섞으면 100배 틀리고, 둘 다 「그럴듯한 수」라 눈에 안 띈다.
 */
export function pctChangeOfRate(
  nowPct: number | null | undefined,
  deltaBp: number | null | undefined,
): number | null {
  if (nowPct == null || deltaBp == null) return null
  return pctChange(nowPct, deltaBp / 100)
}

/* ── 틴트 계단 ────────────────────────────────────────────────────────────── */

/**
 * 값의 **크기**를 `steps` 단계 중 하나로 — 지문 칸·행렬·랭킹 막대가 같이 쓴다.
 * `scale` 은 그 묶음(열·행렬·패널)의 최대 `|값|`. 0 이면 아무도 안 칠해진다.
 *
 * 돌려주는 것은 **0 ‥ steps−1 의 칸 번호**이고 색이 아니다 — 색은 표현층이 고른다.
 * 값이 0 이거나 못 잰 값이면 `null`(= 안 칠함). **가장 옅은 칸과 「0」을 안 섞는다.**
 */
export function tintStep(
  v: number | null | undefined,
  scale: number,
  steps = 4,
): number | null {
  if (v == null || !Number.isFinite(v) || v === 0 || !(scale > 0) || steps < 1) return null
  const share = Math.min(1, Math.abs(v) / scale)
  return Math.min(steps - 1, Math.floor(share * steps))
}

/** 한 묶음의 자 — 그 안에서 가장 큰 `|값|`. 전부 0 이거나 비면 0. */
export function absScale(xs: readonly (number | null | undefined)[]): number {
  let m = 0
  for (const x of xs) if (x != null && Number.isFinite(x)) m = Math.max(m, Math.abs(x))
  return m
}

/* ── 롤 구간 ──────────────────────────────────────────────────────────────── */

/** 만기 **직전 5영업일**(만기 포함)이 롤 구간이다 — Flow 명세. */
export const ROLL_DAYS = 5

/**
 * 날짜축 위에서 **롤 구간인 날**을 표시한다.
 *
 * ⚠ 명세: 「Do not exclude roll days from any calculation.」 — 이 함수는 **표시만** 한다.
 *   셈에서 빼지 않는다. 롤 때문에 수급이 튀는 것은 사실이고, 사실을 지우면 화면이 거짓말한다.
 * ⚠ 만기일이 거래일 배열에 없을 수도 있다(그날 장이 안 섰다면) — 그때는 **그보다 앞선
 *   가장 가까운 거래일**을 만기 자리로 본다.
 */
export function rollFlags(dates: readonly string[], expiries: readonly string[]): boolean[] {
  const flags = dates.map(() => false)
  for (const e of expiries) {
    let idx = dates.indexOf(e)
    if (idx < 0) {
      for (let i = dates.length - 1; i >= 0; i--) {
        if ((dates[i] as string) <= e) {
          idx = i
          break
        }
      }
    }
    if (idx < 0) continue
    for (let i = Math.max(0, idx - (ROLL_DAYS - 1)); i <= idx; i++) flags[i] = true
  }
  return flags
}

/* ── 롤링 σ ───────────────────────────────────────────────────────────────── */

/** Panel B ±1σ 띠의 창 — **60일 롤링**(FIX_SPEC §3.2). */
export const BAND_WIN = 60

/**
 * **롤링 ±1σ 띠** — 날마다 「그날까지의 최근 `win` 관측」의 표본표준편차를 그날 값에 더하고 뺀다.
 * 창이 안 차는 앞쪽과 못 잰 날은 `null`(0 이 아니다 — 띠 폭 0 은 「확실하다」로 읽힌다).
 *
 * ★ 평균이 아니라 **그날 값**을 가운데에 둔다 — 띠는 「이 선이 평소 얼마나 흔들렸나」를
 *   선 위에 얹는 것이고, 평균 주위에 두면 추세장에서 선이 띠 밖으로 나가 「이상」으로 읽힌다.
 */
export function rollingBand(
  xs: readonly (number | null | undefined)[],
  win: number = BAND_WIN,
): ({ lo: number; hi: number } | null)[] {
  const out: ({ lo: number; hi: number } | null)[] = []
  const buf: number[] = []
  for (const x of xs) {
    if (x == null || !Number.isFinite(x)) {
      out.push(null)
      continue
    }
    buf.push(x)
    if (buf.length > win) buf.shift()
    const m = buf.length >= win ? meanSd(buf) : null
    out.push(m ? { lo: x - m.sd, hi: x + m.sd } : null)
  }
  return out
}

/**
 * **창 변화** — `xs[i] − xs[i−k]`. 보유 표의 `1D·20D·60D Chg` 가 이것이다.
 * 어느 한쪽이 없으면 `null`(「못 잰 것」이지 0 이 아니다).
 */
export function changeOver(xs: readonly (number | null | undefined)[], k: number): number | null {
  const i = xs.length - 1
  const a = xs[i]
  const b = xs[i - k]
  if (i - k < 0 || a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) return null
  return a - b
}

/** 하루 변화의 배열 — `xs[i] − xs[i−1]`. 첫 칸은 `null`. 대차 잔량의 「증가/감소」가 이것을 신호에 넘긴다. */
export function diffs(xs: readonly (number | null | undefined)[]): (number | null)[] {
  return xs.map((x, i) => {
    const p = i > 0 ? xs[i - 1] : null
    return x == null || p == null || !Number.isFinite(x) || !Number.isFinite(p) ? null : x - p
  })
}
