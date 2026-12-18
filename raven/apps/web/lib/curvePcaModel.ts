import { eigSym } from './curvePca'

/* 커브 트레이드 PCA 모형 — **한 자리에서 셈하고 두 상자가 같은 수를 본다**
 * [OWNER 2026-12-01 13:30] CURVE PCA 재설계 · 목업 `_overnight/mockups/CURVE_IRS_PCA.dc.html`.
 *
 * ★★★ **적합은 «변화»에, 사영은 «수준»에.** 로딩은 일간 변화(bp)의 공분산에서 나오고
 *   적정가는 그 로딩에 **중심화한 수준**을 사영해 다시 만든다. 까닭: 변화의 공분산이
 *   요인의 모양(레벨·커브·플라이)을 제대로 주고, 수준을 다시 만들어야 **잔차**가 나온다.
 *   ⚠ 이것이 `lib/curvePca.ts`(수준을 적합)와 **다른 셈**이다 — 두 수를 섞어 읽지 않는다.
 *
 * ★★★ **주 1회 재추정.** 로딩과 평균은 `refitDate` 에 얼려 두고 점수·잔차만 오늘까지 굴린다.
 *   날마다 다시 적합하면 어제의 z 가 오늘 조용히 바뀐다(아무도 모른다).
 *
 * ★★★ **부호를 고정한다.** 고유벡터의 ±는 임의다. PC1 + = 전부 상승 · PC2 + = 스티프닝
 *   (장기 로딩 > 단기 로딩) · PC3 + = 벨리(5Y)가 양끝 대비 상승. **로딩과 점수를 같이 뒤집는다.**
 *
 * ⚠ **잔차 z 는 평균을 «안» 빼는 명세다** [OWNER 2026-12-01 13:30] 「residual ÷ std of that
 *   residual series over the trailing 1 year」. `lib/curvePca.ts` 는 **빼고**(그 파일 머리에
 *   까닭이 적혀 있다) 이쪽은 **안 뺀다** ⇒ 두 수는 같을 수 없다. 진단용으로 `muBp` 를 같이
 *   내보내 그 쏠림이 얼마인지 말풍선·보고가 적을 수 있게 했다. 명세를 바꾸려면 오너 결정이다.
 */

/** 적합 창 — 영업일. 2년치. */
export const PCA_WINDOW_BD = 500
/** z 와 반감기의 꼬리 창 — 영업일. 1년치. */
export const PCA_Z_WINDOW_BD = 261
/** 1주 = 영업일 다섯. 변화 열과 요인 움직임이 같은 수를 쓴다. */
export const PCA_WEEK_BD = 5
export const PCA_FACTORS_N = 3
/** 신호 문턱 — 이 값 밖이면 Cheap/Rich. */
export const PCA_SIGNAL_Z = 1.5

/* ★★★ **자의 바닥(bp)** — σ 가 이보다 작으면 **못 잰 것**으로 둔다.
 *
 * 까닭(실측 2026-12-01). 잔차가 0 에 붙은 커브(요인 셋이 완벽히 설명하는 자리)에서는
 * σ 도 같이 0 에 붙어 `z = 잔차 ÷ σ` 가 **0÷0** 이 된다. 그 비는 1e-7 ÷ 1e-7 처럼
 * **O(1)** 로 나오고, 1.5 를 넘으면 화면이 **부동소수 잡음을 「Cheap」으로 읽는다.**
 * `sd()` 가 **정확히 0** 일 때만 `null` 을 주므로 그 문이 안 막았다.
 * ⇒ 0.01bp 는 참 IRS 잔차 σ(1~10bp)보다 세 자리 아래라 참 자료를 **한 줄도** 안 가린다.
 *   「0」과 「아직 못 잰다」를 섞지 않는다(`CLAUDE.md`).
 */
export const PCA_SIGMA_FLOOR_BP = 0.01

/* ★★★ **테너 열넷** [OWNER 2026-12-02 4.2] 「Tenors 3M to 50Y: every KRW IRS tenor …
 *   that **has daily history in MySQL** … list tenors not in MySQL; never synthesize」.
 *
 *   앞 판은 **여덟**(1Y 2Y 3Y 5Y 7Y 10Y 15Y 20Y)을 적어 두고 `risk.json::swap` 에서 받으려
 *   했는데 그 덤프는 레거시 `:8200` 을 지나 **여덟 중 다섯만** 줬다(7Y·15Y·20Y 가 없었다).
 *   ⇒ 창고를 전수로 보고(`dump_curve_src.py::IRS_HIST_TENORS` 머리말에 표가 있다) 일별
 *     이력이 **2,317일**인 한 원천(`swap_hist` `PB@KRWIRSA5Q03C*`)에서 받는다.
 *
 *   ⛔ **3M·50Y 는 창고에 없다** — 어느 표에도 그 열이 없다. 덤프가 `absentTenors` 로
 *     적고 화면이 글자로 말한다. **지어내지 않는다.**
 *   ⬜ 6Y·8Y·9Y·11Y·25Y 는 창고에 **있으나 명세에 없다** — 더하려면 오너 결정이다.
 *   ⚠ 명세의 「18M」을 이 리포의 글자 **`1.5Y`** 로 적는다(`risk.json::swap`·OIS·금투협이
 *     전부 그 글자다). 한 화면에 두 글자가 서면 **다른 테너로 읽힌다.**
 */
export const MODEL_TENORS = [
  '6M', '9M', '1Y', '1.5Y', '2Y', '3Y', '4Y', '5Y', '7Y', '10Y', '12Y', '15Y', '20Y', '30Y',
] as const

/* ── 트레이드 우주 — **손으로 적지 않고 테너에서 «짓는다»** [OWNER 2026-12-02 4.3] ──────
 *   「Universe: **every** 2-leg spread and 3-leg fly from the full tenor set」
 *
 * ★★★ **왜 생성인가.** 앞 판은 스프레드 다섯·플라이 넷을 **손으로** 적어 뒀다. 테너가
 *   여덟에서 열넷으로 늘면 그 아홉 줄은 **낡은 쪽에 선다** — 이 리포가 「손으로 적은 수는
 *   늘 낡는다」라 적는 바로 그 모양이다. 테너 목록 한 곳을 고치면 우주가 따라온다.
 * ★ 수: 스프레드 C(14,2)=**91** · 플라이 C(14,3)=**364** ⇒ 후보 **455**.
 *   화면은 묶음마다 **셋**만 보이지만 **등수(「3 / 91」)가 전체를 세야** 뜻이 있다.
 *
 * ⚠ **이름 짜임이 바뀐다.** 옛 `2s10s`·`2s5s10s` 관용구는 **6M·9M·1.5Y 다리를 못 적는다**
 *   (「6Ms2s」는 글자가 아니다). ⇒ 한 짜임으로 통일한다: `2Y/10Y` · `2Y/5Y/10Y`.
 *   테너가 늘어난 **결과**이고 취향이 아니다 — 보고에 올렸다.
 */
const TEN = MODEL_TENORS

/** 스프레드 = 장기 − 단기(bp). 만기 순서가 `MODEL_TENORS` 의 선언 순서다. */
export const SPREAD_DEFS: readonly { name: string; short: string; long: string }[] =
  TEN.flatMap((short, i) =>
    TEN.slice(i + 1).map((long) => ({ name: `${short}/${long}`, short, long })),
  )

/** 플라이 = 2×벨리 − 양끝(bp). 날개·벨리·날개가 **만기 순서**다. */
export const FLY_DEFS: readonly { name: string; w1: string; belly: string; w2: string }[] =
  TEN.flatMap((w1, i) =>
    TEN.slice(i + 1, -1).flatMap((belly, j) =>
      TEN.slice(i + j + 2).map((w2) => ({ name: `${w1}/${belly}/${w2}`, w1, belly, w2 })),
    ),
  )

export const PC_NAMES = ['레벨 PC1', '커브 PC2', '플라이 PC3'] as const
/** PC 색 [OWNER 2026-12-01 13:30]. 기준 표시는 회색뿐이라 여기에 회색이 없다. */
export const PC_COLORS = ['#474747', '#3E6496', '#C08A3E'] as const

export type TradeKind = 'spread' | 'fly'

export type TradeRow = {
  name: string
  kind: TradeKind
  /** 오늘 값(bp) — 스프레드는 장기−단기, 플라이는 2×벨리−양끝. */
  nowBp: number | null
  chg1dBp: number | null
  chg1wBp: number | null
  /** 적정가(bp) — 적합한 수준을 같은 조합으로 묶은 것. */
  fairBp: number | null
  /** 적정가 대비(bp) = `nowBp − fairBp` = 그 조합의 잔차. */
  gapBp: number | null
  /** `gapBp ÷ σ(꼬리 1년)`. **평균을 빼지 않는다**(머리말의 명세). */
  z: number | null
  /** 그 꼬리의 σ(bp) — 말풍선이 자를 적는다. */
  sigmaBp: number | null
  /** 그 꼬리의 평균(bp) — **z 에 안 쓴다**. 쏠림을 보이기 위한 진단값. */
  muBp: number | null
  /** AR(1) 반감기(영업일). `phi<=0` 또는 `phi>=1` 이면 `null`. */
  halfLifeBd: number | null
  /** 「1 : x」(스프레드) 또는 「a : 1 : b」(플라이). 못 풀면 `null`. */
  hedge: string | null
  /* ★ **Cheap 하나다** [OWNER 2026-12-02 4.3] 「신호 = "Cheap" only when z >= +1.5;
   *   otherwise blank」 ⇒ 옛 `'Rich'` 를 **뺐다**. Rich 쪽 판정은 이 표의 일이 아니다
   *   (테너 점 그림이 빨강으로 적는다 — 거기는 ±1.5 양쪽을 다 쓴다). */
  signal: 'Cheap' | null
  /** 제 묶음 **전체 후보** 안에서 z 내림차순 등수(1 이 가장 싸다). 말풍선이 「3 / 91」로 적는다. */
  rank: number
  /** 그 묶음의 후보 수 — 등수의 분모다. */
  nCandidates: number
}

export type TenorRow = {
  tenor: string
  nowBp: number | null
  fairBp: number | null
  gapBp: number | null
  z: number | null
  sigmaBp: number | null
  muBp: number | null
}

export type FactorMove = {
  name: string
  color: string
  /** 1주 점수 변화(bp 등가). */
  chg1wBp: number | null
  /** 그 변화 ÷ 1년 1주변화의 σ. */
  z: number | null
}

export type LoadingPoint = { tenor: string; now: number | null; prior: number | null }

export type CurvePcaModel = {
  /** 실제로 적합에 든 테너 — 명세의 여덟에서 덤프에 있는 것만. */
  tenors: readonly string[]
  /** 명세에 있으나 **이력이 없는** 테너. 화면이 없는 idiom 으로 적는다. */
  missingTenors: readonly string[]
  /** 테너가 없어 **못 지은** 트레이드 이름. */
  skippedTrades: readonly string[]
  asof: string
  /** 로딩·평균을 얼린 날 — 화면이 글자로 적는다. */
  refitDate: string
  /** 적합에 든 날 수. */
  obs: number
  windowBd: number
  zWindowBd: number
  /** PC1·PC2·PC3 설명력(%). */
  explained: readonly (number | null)[]
  /** |cos| — 지금 로딩 vs 1년 전 로딩. 자료가 모자라면 `null`. */
  similarity: readonly (number | null)[]
  loadings: readonly { name: string; color: string; points: readonly LoadingPoint[] }[]
  trades: readonly TradeRow[]
  tenorRows: readonly TenorRow[]
  factors: readonly FactorMove[]
}

function mean(xs: readonly number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length
}

/** 표본 표준편차(ddof=1). 두 점 미만이거나 0 이면 `null` — 0 으로 나눈 큰 수를 안 짓는다. */
function sd(xs: readonly number[]): number | null {
  if (xs.length < 2) return null
  const mu = mean(xs)
  const v = xs.reduce((a, b) => a + (b - mu) ** 2, 0) / (xs.length - 1)
  const s = Math.sqrt(v)
  return s > 0 ? s : null
}

/** 테너 전부가 있는 날만 — 한 칸이 빈 날을 0 으로 메우면 그 날이 가짜 요인이 된다. */
function completeRows(
  levels: readonly (readonly (number | null)[])[],
  dates: readonly string[],
  pick: readonly number[],
): { rows: number[][]; days: string[] } {
  const span = Math.max(0, ...levels.map((r) => r.length))
  const rows: number[][] = []
  const days: string[] = []
  for (let d = 0; d < span; d++) {
    const r: number[] = []
    for (const i of pick) {
      const x = levels[i]?.[d]
      if (x == null || !Number.isFinite(x)) break
      r.push(x)
    }
    if (r.length === pick.length) {
      rows.push(r)
      days.push(dates[d] ?? '')
    }
  }
  return { rows, days }
}

/** ISO 주 열쇠 — 「주 1회」의 뜻을 **날짜**에 맨다(줄 번호에 매면 이력이 늘 때 흔들린다). */
function weekKey(iso: string): string {
  const t = Date.parse(`${iso}T00:00:00Z`)
  if (!Number.isFinite(t)) return iso
  const d = new Date(t)
  //  목요일로 옮겨 ISO 주를 센다 — 연말에 주가 갈리는 자리를 한 줄로 끝낸다.
  const day = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - day + 3)
  const year = d.getUTCFullYear()
  const jan4 = Date.UTC(year, 0, 4)
  const week = 1 + Math.round((d.getTime() - jan4) / 604800000)
  return `${year}-${week}`
}

/** 부호 규약의 잣대 — 양수면 그대로, 음수면 벡터를 뒤집는다. */
function signScore(v: readonly number[], k: number, belly: number): number {
  const n = v.length
  const first = v[0] ?? 0
  const last = v[n - 1] ?? 0
  if (k === 0) return v.reduce((a, b) => a + b, 0)
  if (k === 1) return last - first
  return 2 * (v[belly] ?? 0) - first - last
}

/** 변화 행렬 → 부호를 고정한 단위 고유벡터 셋 + 설명력(%). */
function fitChanges(
  chg: readonly (readonly number[])[],
  belly: number,
): { vec: number[][]; explained: (number | null)[] } | null {
  const m = chg.length
  const n = chg[0]?.length ?? 0
  if (n === 0 || m < n + 1) return null
  const mu = Array.from({ length: n }, (_, i) => mean(chg.map((r) => r[i] ?? 0)))
  const cov: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => 0))
  for (const r of chg)
    for (let i = 0; i < n; i++)
      for (let j = i; j < n; j++)
        (cov[i] as number[])[j] =
          ((cov[i] as number[])[j] ?? 0) + ((r[i] ?? 0) - (mu[i] ?? 0)) * ((r[j] ?? 0) - (mu[j] ?? 0))
  for (let i = 0; i < n; i++)
    for (let j = i; j < n; j++) {
      const v = (cov[i]?.[j] ?? 0) / (m - 1)
      ;(cov[i] as number[])[j] = v
      ;(cov[j] as number[])[i] = v
    }
  const eig = eigSym(cov)
  const k = Math.min(PCA_FACTORS_N, n)
  const total = eig.values.reduce((a, b) => a + b, 0)
  const vec = eig.vectors.slice(0, k).map((v, i) => (signScore(v, i, belly) < 0 ? v.map((q) => -q) : [...v]))
  return {
    vec,
    explained: eig.values.slice(0, k).map((l) => (total > 0 ? (l / total) * 100 : null)),
  }
}

/** AR(1) 반감기(영업일). `phi<=0`(진동) 또는 `phi>=1`(안 돌아옴)이면 `null`. */
export function halfLife(series: readonly number[]): number | null {
  if (series.length < 3) return null
  const mu = mean(series)
  let num = 0
  let den = 0
  for (let t = 1; t < series.length; t++) {
    const x = (series[t - 1] ?? 0) - mu
    num += x * ((series[t] ?? 0) - mu)
    den += x * x
  }
  if (den <= 0) return null
  const phi = num / den
  if (!(phi > 0) || phi >= 1) return null
  return -Math.LN2 / Math.log(phi)
}

/** PC1 중립 스프레드 비율 — 장기 1단위 DV01 당 단기 몇 단위. */
export function spreadHedge(l1Long: number, l1Short: number): number | null {
  if (!Number.isFinite(l1Long) || !Number.isFinite(l1Short) || Math.abs(l1Short) < 1e-12) return null
  return l1Long / l1Short
}

/**
 * PC1·PC2 중립 플라이 비율 `[a, b]` — 날개 a · 벨리 1 · 날개 b.
 * 2×2 를 크라메르로 푼다: `a·L[w1] + b·L[w2] = L[belly]` (PC1·PC2 각각).
 */
export function flyHedge(
  l1: readonly [number, number, number],
  l2: readonly [number, number, number],
): [number, number] | null {
  const a1 = l1[0]
  const b1 = l1[2]
  const c1 = l1[1]
  const a2 = l2[0]
  const b2 = l2[2]
  const c2 = l2[1]
  const det = a1 * b2 - b1 * a2
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null
  const a = (c1 * b2 - b1 * c2) / det
  const b = (a1 * c2 - c1 * a2) / det
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return [a, b]
}

/** `z >= +1.5` 면 Cheap, 아니면 **빈 칸** [OWNER 2026-12-02 4.3]. */
function signalOf(z: number | null): 'Cheap' | null {
  return z != null && z >= PCA_SIGNAL_Z ? 'Cheap' : null
}

/** 조합 가중치를 잔차/수준 행에 적용한다. */
function combo(row: readonly number[], w: readonly { i: number; k: number }[]): number {
  let s = 0
  for (const { i, k } of w) s += k * (row[i] ?? 0)
  return s
}

/**
 * 수준 행렬 → 두 상자가 쓰는 수 전부.
 *
 * @param levels `risk.json::swap.levels` — `[테너][날짜]` 수준(**%**)
 * @param tenors 그 행들의 테너 이름
 * @param dates 날짜(ISO) — `levels` 의 열과 짝
 */
export function curvePcaModel(
  levels: readonly (readonly (number | null)[])[],
  tenors: readonly string[],
  dates: readonly string[],
  opts: { windowBd?: number; zWindowBd?: number; weekBd?: number } = {},
): CurvePcaModel | null {
  const windowBd = opts.windowBd ?? PCA_WINDOW_BD
  const zWindowBd = opts.zWindowBd ?? PCA_Z_WINDOW_BD
  const weekBd = opts.weekBd ?? PCA_WEEK_BD

  /*  명세의 테너만 쓴다 — 덤프가 더 주면(6M·9M·1.5Y) 넣지 않는다. 테너를 늘리면
      로딩이 바뀌고 두 화면의 수가 갈린다. 없는 것은 **적는다**. */
  const pick: number[] = []
  const used: string[] = []
  const missingTenors: string[] = []
  for (const t of MODEL_TENORS) {
    const i = tenors.indexOf(t)
    if (i >= 0) {
      pick.push(i)
      used.push(t)
    } else missingTenors.push(t)
  }
  const n = used.length
  if (n < 4) return null

  const { rows, days } = completeRows(levels, dates, pick)
  //  수준이 % 라 bp 는 ×100 이다 — 이 한 자리에서 돌린다.
  const lv = rows.map((r) => r.map((v) => v * 100))
  const T = lv.length
  if (T < 2) return null

  /*  재추정 자리 — **그 주의 첫 거래일**. 마지막 날이 속한 주의 첫 날을 찾는다. */
  let refitIdx = T - 1
  const lastWeek = weekKey(days[T - 1] ?? '')
  while (refitIdx > 0 && weekKey(days[refitIdx - 1] ?? '') === lastWeek) refitIdx--

  /*  변화 행 t 는 날 t 의 것이다(t−1 → t). 적합은 `refitIdx` 까지만 본다. */
  const chg: number[][] = []
  for (let t = 1; t <= refitIdx; t++) {
    chg.push(Array.from({ length: n }, (_, i) => (lv[t]?.[i] ?? 0) - (lv[t - 1]?.[i] ?? 0)))
  }
  if (chg.length < windowBd) return null

  const belly = used.indexOf('5Y') >= 0 ? used.indexOf('5Y') : n >> 1
  const fit = fitChanges(chg.slice(-windowBd), belly)
  if (!fit) return null
  const vec = fit.vec

  /*  수준의 평균은 **적합 창과 같은 날들**에서 — 자가 갈리면 적정가가 통째로 밀린다. */
  const lvWinStart = Math.max(0, refitIdx - windowBd)
  const lvWin = lv.slice(lvWinStart, refitIdx + 1)
  const muLv = Array.from({ length: n }, (_, i) => mean(lvWin.map((r) => r[i] ?? 0)))

  /*  점수·적정가·잔차는 **오늘까지** 굴린다(로딩은 얼려 둔 채). */
  const scores: number[][] = []
  const resid: number[][] = []
  const fitted: number[][] = []
  for (let t = 0; t < T; t++) {
    const row = lv[t] ?? []
    const c = Array.from({ length: n }, (_, i) => (row[i] ?? 0) - (muLv[i] ?? 0))
    const s = vec.map((v) => {
      let acc = 0
      for (let i = 0; i < n; i++) acc += (c[i] ?? 0) * (v[i] ?? 0)
      return acc
    })
    const fv = Array.from({ length: n }, (_, i) => {
      let acc = muLv[i] ?? 0
      for (let k = 0; k < vec.length; k++) acc += (s[k] ?? 0) * (vec[k]?.[i] ?? 0)
      return acc
    })
    scores.push(s)
    fitted.push(fv)
    resid.push(Array.from({ length: n }, (_, i) => (row[i] ?? 0) - (fv[i] ?? 0)))
  }
  const last = T - 1

  /** 조합 하나의 줄 — 잔차 계열이 선형이라 **잔차를 조합**하면 같은 수다. */
  const lineOf = (w: readonly { i: number; k: number }[]) => {
    const series = resid.map((r) => combo(r, w))
    const tail = series.slice(-zWindowBd)
    const full = tail.length >= zWindowBd
    const raw = full ? sd(tail) : null
    //  자가 바닥보다 얇으면 **수를 안 짓는다** — 위 `PCA_SIGMA_FLOOR_BP` 의 까닭.
    const s = raw != null && raw >= PCA_SIGMA_FLOOR_BP ? raw : null
    const gapBp = series[last] ?? null
    const nowBp = combo(lv[last] ?? [], w)
    const prevD = last - 1 >= 0 ? combo(lv[last - 1] ?? [], w) : null
    const prevW = last - weekBd >= 0 ? combo(lv[last - weekBd] ?? [], w) : null
    const z = s == null || gapBp == null ? null : gapBp / s
    return {
      nowBp,
      fairBp: combo(fitted[last] ?? [], w),
      gapBp,
      z,
      sigmaBp: s,
      muBp: s == null ? null : mean(tail),
      chg1dBp: prevD == null ? null : nowBp - prevD,
      chg1wBp: prevW == null ? null : nowBp - prevW,
      halfLifeBd: s == null ? null : halfLife(tail),
      signal: signalOf(z),
    }
  }

  const skippedTrades: string[] = []
  const trades: TradeRow[] = []

  for (const d of SPREAD_DEFS) {
    const li = used.indexOf(d.long)
    const si = used.indexOf(d.short)
    if (li < 0 || si < 0) {
      skippedTrades.push(d.name)
      continue
    }
    const x = spreadHedge(vec[0]?.[li] ?? Number.NaN, vec[0]?.[si] ?? Number.NaN)
    trades.push({
      name: d.name,
      kind: 'spread',
      //  등수는 **정렬한 뒤** 박는다(아래 `ranked`) — 여기서는 자리만 둔다.
      rank: 0,
      nCandidates: 0,
      hedge: x == null ? null : `1 : ${x.toFixed(2)}`,
      ...lineOf([
        { i: li, k: 1 },
        { i: si, k: -1 },
      ]),
    })
  }

  for (const d of FLY_DEFS) {
    const w1 = used.indexOf(d.w1)
    const bi = used.indexOf(d.belly)
    const w2 = used.indexOf(d.w2)
    if (w1 < 0 || bi < 0 || w2 < 0) {
      skippedTrades.push(d.name)
      continue
    }
    const ab = flyHedge(
      [vec[0]?.[w1] ?? Number.NaN, vec[0]?.[bi] ?? Number.NaN, vec[0]?.[w2] ?? Number.NaN],
      [vec[1]?.[w1] ?? Number.NaN, vec[1]?.[bi] ?? Number.NaN, vec[1]?.[w2] ?? Number.NaN],
    )
    trades.push({
      name: d.name,
      kind: 'fly',
      rank: 0,
      nCandidates: 0,
      hedge: ab == null ? null : `${ab[0].toFixed(2)} : 1 : ${ab[1].toFixed(2)}`,
      ...lineOf([
        { i: bi, k: 2 },
        { i: w1, k: -1 },
        { i: w2, k: -1 },
      ]),
    })
  }

  /* ★★★ **z «내림차순»이다 — |z| 가 아니다** [OWNER 2026-12-02 4.3] 「Show the 3 highest
   *   residual z (**cheapest**) per table, sorted by z descending」.
   *   앞 판은 `|z|` 로 세웠고 그러면 **가장 «비싼» 줄**(z = −2.4)이 머리에 선다 — 상자
   *   제목이 「Cheap Top 3」인데 첫 줄이 Rich 이면 그 표는 거짓말을 한다.
   * ⚠ 못 센 z(`null`)는 **맨 뒤**다. `-Infinity` 로 접어 넣으면 「가장 비싸다」로 줄을 서서
   *   후보 455 중 자가 없는 줄이 꼴찌 자리를 차지하는데, 그건 사실이 아니라 **모름**이다.
   * ★ 등수는 **정렬한 뒤 제 묶음 안에서** 박는다 — 화면이 다시 세지 않는다(「화면은
   *   셈하지 않는다」). 분모가 **후보 전체**라 「3 / 91」이 뜻을 갖는다. */
  const byZDesc = (a: TradeRow, b: TradeRow) => {
    if (a.z == null) return b.z == null ? 0 : 1
    if (b.z == null) return -1
    return b.z - a.z
  }
  const ranked = (kind: TradeKind) => {
    const rows = trades.filter((t) => t.kind === kind).sort(byZDesc)
    return rows.map((t, i) => ({ ...t, rank: i + 1, nCandidates: rows.length }))
  }
  const sorted = [...ranked('spread'), ...ranked('fly')]

  const tenorRows: TenorRow[] = used.map((tenor, i) => {
    const line = lineOf([{ i, k: 1 }])
    return {
      tenor,
      nowBp: line.nowBp,
      fairBp: line.fairBp,
      gapBp: line.gapBp,
      z: line.z,
      sigmaBp: line.sigmaBp,
      muBp: line.muBp,
    }
  })

  /*  요인 움직임 — 1주 점수 변화와 **그 변화의** σ(1년). 수준의 σ 가 아니다(단위가 다르다). */
  const factors: FactorMove[] = PC_NAMES.slice(0, vec.length).map((name, k) => {
    const col = scores.map((r) => r[k] ?? 0)
    const moves: number[] = []
    for (let t = weekBd; t < col.length; t++) moves.push((col[t] ?? 0) - (col[t - weekBd] ?? 0))
    const tail = moves.slice(-zWindowBd)
    const s = tail.length >= zWindowBd ? sd(tail) : null
    const chg1wBp = moves.length > 0 ? (moves[moves.length - 1] ?? null) : null
    return {
      name,
      color: PC_COLORS[k] ?? PC_COLORS[0],
      chg1wBp,
      z: s == null || chg1wBp == null ? null : chg1wBp / s,
    }
  })

  /*  로딩 유사도 — **1년 전에 적합한** 로딩과의 |cos|. 창이 모자라면 `null`(지어내지 않는다). */
  const priorEnd = chg.length - zWindowBd
  const prior = priorEnd >= windowBd ? fitChanges(chg.slice(priorEnd - windowBd, priorEnd), belly) : null
  const similarity = vec.map((v, k) => {
    const p = prior?.vec[k]
    if (!p) return null
    let dot = 0
    let nv = 0
    let np = 0
    for (let i = 0; i < n; i++) {
      dot += (v[i] ?? 0) * (p[i] ?? 0)
      nv += (v[i] ?? 0) ** 2
      np += (p[i] ?? 0) ** 2
    }
    return nv > 0 && np > 0 ? Math.abs(dot) / Math.sqrt(nv * np) : null
  })

  return {
    tenors: used,
    missingTenors,
    skippedTrades,
    asof: days[last] ?? '',
    refitDate: days[refitIdx] ?? '',
    obs: chg.length,
    windowBd,
    zWindowBd,
    explained: fit.explained,
    similarity,
    loadings: vec.map((v, k) => ({
      name: PC_NAMES[k] ?? `PC${k + 1}`,
      color: PC_COLORS[k] ?? PC_COLORS[0],
      points: used.map((tenor, i) => ({
        tenor,
        now: v[i] ?? null,
        prior: prior?.vec[k]?.[i] ?? null,
      })),
    })),
    trades: sorted,
    tenorRows,
    factors,
  }
}
