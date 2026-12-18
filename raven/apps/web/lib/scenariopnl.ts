/* Scenario 결과를 **그릴 모양으로** 옮기는 자리 — 순수 함수다.
 *
 * ★★★ **여기서 수를 만들지 않는다.** 하는 일은 셋뿐이다:
 *   ① 엔진이 준 수를 그림/표의 모양으로 **옮긴다**
 *   ② 엔진이 준 **일별 증분을 누적한다**(running sum)
 *   ③ 엔진이 준 성분을 **더한다**(워터폴의 누적 경계 · 테너별 합)
 *
 * ── 어느 블록에서 읽나 (2026-11-23 감사의 핵심 수정) ─────────────────────────
 * 엔진은 같은 줄을 **두 블록**으로 낸다:
 *   `positions[]`  원본이다. `funding`·`pullToPar` 가 **제 칸**에 있고 없는 성분은
 *                  **`null`** 이다(선물의 캐리는 0 이 아니라 **없다**).
 *   `lines[]`      `backtest.py::_p1_from_legpart` 가 옮겨 적은 판이다. 거기서
 *                  `_p1_num(None) → 0.0` 으로 **null 이 0 이 되고**,
 *                  `carry += funding` · `rolldown += pullToPar` 로 **조달과 풀투파가
 *                  접힌다**(실측: 채권 줄의 조달 −28,093 만원이 캐리 안으로 사라졌다).
 * ⇒ **돈은 `positions[]` 에서 읽는다.** `lines[]` 에서 가져오는 것은 저쪽에만 있는
 *   셋뿐이다: `rate_parallel` · `rate_slope` · `dd_contribution`.
 * ⇒ 다만 **스왑의 다리별 돈은 `lines[].legs[]` 에만 있다**(`positions[].legParts` 는
 *   스왑에서 "IRS" 한 줄이다). 스왑 다리에는 조달도 풀투파도 **애초에 없으므로**
 *   접힘이 무해하다 — 그 자리만 저쪽을 읽는다.
 * ⇒ 두 배열은 `p1_lines(records)` 가 레코드 순서대로 만든다 ⇒ **첨자가 1:1** 이다.
 *   id 로 맞추면 같은 상품을 두 줄 담았을 때 갈린다.
 */

export type Point = { t: string; v: number | null }

export type BtPoint = { t: string; pnl: number | null; d: number | null }

export type BtReconRow = {
  t: string
  valuation: number | null
  carry: number | null
  rolldown: number | null
  startup: number | null
  residual?: number | null
  estTotal?: number | null
  krd?: Record<string, number | null>
  dbp?: Record<string, number | null>
  est?: Record<string, number | null>
  carryover?: boolean
  /**
   * **다리별 대사** — 자산스왑·퓨처스왑만 싣는다(`backtest.py` 가 그때만 보낸다).
   * 실측 2026-11-25 `ASW:KTB:3Y`: `recon.bond` 의 줄마다 `legs` 둘(국고·IRS)이고
   * 다리마다 제 `krd`·`dbp`·`est`·`estTotal`·`valuation`·`residual` 을 진다.
   * ⇒ 그 날은 화면에 **일곱 줄**이 선다(다리 둘 × 셋 + 합계 하나) — v2 와 같다
   *   [OWNER 2026-09-04 「국고매수랑 IRS Pay가 별개로 뜨게 해줘」].
   */
  legs?: {
    name: string
    krd?: Record<string, number | null>
    dbp?: Record<string, number | null>
    est?: Record<string, number | null>
    estTotal?: number | null
    valuation?: number | null
    residual?: number | null
  }[]
}

export type BtLineLeg = {
  id: string
  name: string
  kind: string
  rate: number
  rate_parallel: number | null
  rate_slope: number | null
  carry: number
  rolldown: number
  residual: number
  total: number
}

export type BtLine = BtLineLeg & {
  legs: BtLineLeg[]
  dd_contribution: number | null
}

/** 엔진 `positions[].legs[]` — 체결된 다리. `dv01` 은 명목 1 단위당 연금계수다. */
export type EngineLeg = {
  tenor: string
  side: 'pay' | 'receive'
  notional: number
  entryRate: number | null
  dv01: number
}

/** 엔진 `positions[].legParts[]` — 자산 갈래가 둘인 줄(자산스왑·퓨처스왑)의 다리별 돈. */
export type EngineLegPart = {
  name: string
  valuation: number | null
  rolldown: number | null
  pullToPar: number | null
  carry: number | null
  startup: number | null
  funding: number | null
  pnl: number | null
}

/** 엔진 `positions[]` — **원본 블록**. 없는 성분은 `null` 이다. */
export type EnginePosition = {
  kind: string
  label: string
  id: string
  direction: number
  notional: number
  entry: string
  exit: string
  closed?: boolean
  matured?: boolean
  clippedTo?: string | null
  entryValue: number | null
  exitValue: number | null
  legs?: EngineLeg[]
  legParts?: EngineLegPart[]
  pnl: number | null
  valuation: number | null
  rolldown: number | null
  carry: number | null
  startup: number | null
  cash: number | null
  pullToPar: number | null
  funding: number | null
}

export type DrawdownPoint = { t: string; v: number | null }

export type DrawdownPeriod = {
  peak_date: string | null
  trough_date: string | null
  recovery_date: string | null
  depth: number
  length_days: number
}

export type BacktestResult = {
  positions: EnginePosition[]
  lines: BtLine[]
  from: string
  to: string
  complete: boolean
  points: BtPoint[]
  pnl: number | null
  maxProfit: number | null
  maxLoss: number | null
  drawdown: DrawdownPoint[]
  max_drawdown: number
  max_drawdown_from: string | null
  max_drawdown_to: string | null
  drawdown_periods: DrawdownPeriod[]
  min_depth_krw: number
  calendar?: { basis?: string; dropped?: number; clippedFrom?: string | null } | null
  funding?: { label?: string; basisLabel?: string; spreadBp?: number; latest?: number } | null
  recon?: {
    swap?: {
      tenors?: string[]
      rows?: BtReconRow[]
      truncated?: boolean
      /** P1-B — 엔진이 누적해 준 성분 경로. 누적을 화면이 하지 않는다. */
      componentDaily?: { t: string; rate: number; theta: number }[]
    } | null
    bond?: { tenors?: string[]; rows?: BtReconRow[]; truncated?: boolean } | null
    futures?: { tenors?: string[]; rows?: BtReconRow[]; truncated?: boolean } | null
  } | null
}

/** 합계 선 — 엔진의 `points[].pnl` 그대로. */
export function totalPath(res: BacktestResult): Point[] {
  return res.points.map((p) => ({ t: p.t, v: p.pnl }))
}

/** 낙폭 선 — 엔진의 `drawdown[]` 그대로(**항상 ≤ 0**). */
export function drawdownPath(res: BacktestResult): Point[] {
  return (res.drawdown ?? []).map((p) => ({ t: p.t, v: p.v }))
}

/**
 * **최대 낙폭 구간만 남긴 합계 선** — 그림 위의 띠를 대신한다.
 *
 * ⬜ 옛 판은 그림 위에 음영 띠를 그렸는데 공용 그림 부품(`SeriesChart`)에 띠가 없고
 *   **공용 키트는 이 레인이 못 고친다.** 같은 사실을 **계열 하나**로 말한다 — 구간
 *   안에서만 값이 있고 밖은 `null` 이라 합계 선 위에 덧그려진다. 범례·말풍선이
 *   저절로 따라오는 것이 띠보다 나은 점이다(띠는 둘 다 없었다).
 */
export function drawdownWindowPath(res: BacktestResult): Point[] | null {
  const a = res.max_drawdown_from
  const b = res.max_drawdown_to
  if (!a || !b) return null
  return res.points.map((p) => ({ t: p.t, v: p.t >= a && p.t <= b ? p.pnl : null }))
}

/**
 * 성분 두 선 — **엔진이 누적해서 준다**(`recon.swap.componentDaily`, P1-B).
 * 창이 북을 다 덮지 못하면 `null` 이다.
 *
 * 「금리 이동」 = 평가(백워드 마켓무브) · 「캐리+롤다운」 = 캐리 + 롤다운 + 개시.
 */
export function componentPaths(
  res: BacktestResult,
): { rate: Point[]; theta: Point[] } | null {
  const daily = res.recon?.swap?.componentDaily
  if (!daily || daily.length === 0) return null
  const head = daily[0]
  if (!head || head.t > res.from) return null
  return {
    rate: daily.map((d) => ({ t: d.t, v: d.rate })),
    theta: daily.map((d) => ({ t: d.t, v: d.theta })),
  }
}

/* ── 줄별 분해 — `positions[]` 에서 읽는다 ─────────────────────────────────── */

/** 표 한 줄. `null` 은 **없다**는 뜻이고 화면이 `n/a` 로 적는다. */
export type PnlParts = {
  id: string
  name: string
  /** 다리 줄인가 — 들여쓰고 흐리게 적는다. */
  leg: boolean
  carry: number | null
  funding: number | null
  rolldown: number | null
  pullToPar: number | null
  rate: number | null
  rateParallel: number | null
  rateSlope: number | null
  startup: number | null
  total: number | null
  dd: number | null
}

const add = (...xs: (number | null | undefined)[]): number | null => {
  let s = 0
  let any = false
  for (const x of xs) {
    if (x == null) continue
    s += x
    any = true
  }
  return any ? s : null
}

/**
 * 줄·다리 표의 자료.
 *
 * 돈은 `positions[]`(원본), 평행·기울기·낙폭 기여는 `lines[]`(거기에만 있다).
 * 스왑의 다리는 `lines[].legs[]` — 그 갈래엔 조달·풀투파가 없어 접힘이 무해하다.
 * 그 밖의 갈래는 `positions[].legParts[]` 를 읽어 **조달을 안 잃는다**.
 */
export function pnlParts(res: BacktestResult): PnlParts[] {
  const out: PnlParts[] = []
  res.positions.forEach((p, i) => {
    const ln = res.lines[i]
    out.push({
      id: p.id || p.label || `#${i}`,
      name: p.label || p.id,
      leg: false,
      carry: p.carry,
      funding: p.funding,
      rolldown: p.rolldown,
      pullToPar: p.pullToPar,
      rate: p.valuation,
      rateParallel: ln?.rate_parallel ?? null,
      rateSlope: ln?.rate_slope ?? null,
      startup: p.startup,
      total: p.pnl,
      dd: ln?.dd_contribution ?? null,
    })
    //   스왑 — 진짜 다리별 수는 저쪽에만 있다. 다리가 하나면 안 펼친다(합계와 같은 줄).
    const swapLegs = p.kind === 'swap' ? (ln?.legs ?? []) : []
    if (swapLegs.length > 1) {
      for (const lg of swapLegs) {
        out.push({
          id: `${p.id}-${lg.id}`,
          name: lg.name,
          leg: true,
          carry: lg.carry,
          funding: null,
          rolldown: lg.rolldown,
          pullToPar: null,
          rate: lg.rate,
          rateParallel: lg.rate_parallel,
          rateSlope: lg.rate_slope,
          startup: lg.residual,
          total: lg.total,
          dd: null,
        })
      }
    }
    //   채권·선물·자산스왑 — 원본의 다리가 둘 이상일 때만 펼친다.
    const parts = p.kind === 'swap' ? [] : (p.legParts ?? [])
    if (parts.length > 1) {
      for (const lp of parts) {
        out.push({
          id: `${p.id}-${lp.name}`,
          name: lp.name,
          leg: true,
          carry: lp.carry,
          funding: lp.funding,
          rolldown: lp.rolldown,
          pullToPar: lp.pullToPar,
          rate: lp.valuation,
          rateParallel: null,
          rateSlope: null,
          startup: lp.startup,
          total: lp.pnl,
          dd: null,
        })
      }
    }
  })
  const body = out.filter((r) => !r.leg)
  /*  ⛔⛔ **반쪽 합을 합계 칸에 적지 않는다 — 2026-11-23, 패리티 시험이 잡았다.**
   *  엔진은 평행·기울기를 **대사 창이 줄의 일생을 덮는 줄에만** 준다(열두 줄 북에서
   *  2/12). 있는 것만 더하면 그 칸은 「북의 평행 몫」이 아니라 「두 줄의 평행 몫」인데
   *  옆 칸의 「금리 이동」은 열두 줄 전부라, 같은 줄에서 **평행+기울기 ≠ 금리 이동** 이
   *  된다(실측 차 34,835.63 만원). 한 줄이라도 비면 합계는 **없다**(`n/a`) 가 정직하다.
   *  열 자체는 선다 — 갈린 줄의 수는 보여야 하므로(`hasColumn`). */
  const every = (f: (r: PnlParts) => number | null) =>
    body.length > 0 && body.every((r) => f(r) != null) ? add(...body.map(f)) : null
  out.push({
    id: '__total',
    name: '북 합계',
    leg: false,
    carry: add(...body.map((r) => r.carry)),
    funding: add(...body.map((r) => r.funding)),
    rolldown: add(...body.map((r) => r.rolldown)),
    pullToPar: add(...body.map((r) => r.pullToPar)),
    rate: add(...body.map((r) => r.rate)),
    rateParallel: every((r) => r.rateParallel),
    rateSlope: every((r) => r.rateSlope),
    startup: add(...body.map((r) => r.startup)),
    total: add(...body.map((r) => r.total)),
    dd: add(...body.map((r) => r.dd)),
  })
  return out
}

/**
 * 평행·기울기를 **못 받은 줄**의 이름들. 합계 칸이 `n/a` 인 까닭을 화면이 적는다.
 *
 * 엔진이 그 둘을 안 주는 자리는 셋이다:
 *   · 다리 줄 전부 — `backtest.py:1269 _p1_from_legpart` 가 `None` 으로 박는다
 *   · 채권·선물·자산스왑·퓨처스왑 줄 — `backtest.py:1295 _p1_line_from_record` 같은 자리
 *   · 스왑 줄 중 **대사 창이 그 줄의 생애를 못 덮은 것** —
 *     `backtest.py:1148` `line_covered = bool(with_krd) and info["entry_i"] >= start`
 */
export function linesWithoutSplit(rows: readonly PnlParts[]): string[] {
  return rows.filter((r) => !r.leg && r.id !== '__total' && r.rateParallel == null).map((r) => r.name)
}

/**
 * 다리 줄을 **접는다** — 줄과 합계만 남긴다.
 *
 * ⛔ 왜 기본이 접힘인가: 열두 줄 북은 다리까지 펴면 **23줄**이고, 1920×911 의 걸음
 *   몸통 576px 에 안 든다(실측 2026-11-24, 185px 넘침). 오너 규칙은 「세로 스크롤은
 *   대사표에서만」이라 표가 구르면 안 된다 ⇒ **줄만 먼저 보이고 다리는 켜서 본다.**
 *   다리를 버리는 것이 아니다 — 한 번 더 누르면 그대로 선다.
 */
export function collapseLegs(rows: readonly PnlParts[]): PnlParts[] {
  return rows.filter((r) => !r.leg)
}

/** 그 열을 세우나 — **한 줄이라도 수가 있으면** 세운다(없는 칸은 `n/a`). */
export function hasColumn(rows: readonly PnlParts[], key: keyof PnlParts): boolean {
  return rows.some((r) => typeof r[key] === 'number')
}

/* ⛔ 아래 둘은 **옛 앱(`:3177`)이 쓰는 입구**라 남겨 둔다 — 새 앱은 `hasColumn` 을 쓴다.
 *   옛 판의 「전부 있어야 센다」가 열두 줄 북에서 평행·기울기 열을 통째로 지웠고
 *   (실측 2026-11-23: 2/12 만 갈려 있는데 **0 열**이 섰다), 그 결함은 `hasColumn`
 *   쪽에서 고쳤다. 옛 앱의 뜻을 조용히 바꾸지 않으려고 여기 규칙은 그대로 둔다. */
/** 줄별 분해가 **평행/기울기까지** 갈려 있나 (옛 앱 전용). */
export function hasRateSplit(lines: readonly BtLine[]): boolean {
  return lines.length > 0 && lines.every((l) => l.rate_parallel !== null)
}

/** 낙폭 기여를 **잰** 줄이 있나 (옛 앱 전용). */
export function hasDdContribution(lines: readonly BtLine[]): boolean {
  return lines.some((l) => l.dd_contribution !== null)
}

/** 캐리+롤다운(+개시) 합계 — KPI 칸. 조달·풀투파까지 **시간의 몫 전부**다. */
export function thetaTotal(res: BacktestResult): number {
  return res.positions.reduce(
    (s, p) => s + (p.carry ?? 0) + (p.rolldown ?? 0) + (p.startup ?? 0) +
      (p.funding ?? 0) + (p.pullToPar ?? 0),
    0,
  )
}

/** 금리 이동 합계 — KPI 칸. */
export function rateTotal(res: BacktestResult): number {
  return res.positions.reduce((s, p) => s + (p.valuation ?? 0), 0)
}

/* ── DV01 — 실행 **후**의 정본 ─────────────────────────────────────────────── */

/**
 * 엔진이 **체결한** 그 줄의 총/순 DV01(원/bp). `positions[].legs[]` 는 진입일
 * 커브의 안 깎인 가중이라 이것이 정본이다 — 북 패널의 실행 전 추정을 이 수로
 * 갈아 끼운다(한 이름에 두 수가 서지 않게).
 *
 * 부호: `side === 'pay'` 가 **금리 롱**이다(`backtest.py:418,566`).
 */
export function engineDv01Won(p: EnginePosition): { gross: number; net: number } | null {
  const legs = (p.legs ?? []).filter((l) => typeof l.dv01 === 'number')
  if (legs.length === 0) return null
  let gross = 0
  let net = 0
  for (const l of legs) {
    const v = l.dv01 * l.notional * 1e-4
    gross += Math.abs(v)
    net += (l.side === 'pay' ? 1 : -1) * v
  }
  return { gross, net }
}

/** 줄별 엔진 DV01 — 상품 id 로 찾는다(같은 상품이 둘이면 첫 줄). */
export function engineDv01ById(res: BacktestResult | null): Map<string, { gross: number; net: number }> {
  const m = new Map<string, { gross: number; net: number }>()
  for (const p of res?.positions ?? []) {
    const v = engineDv01Won(p)
    if (v && !m.has(p.id)) m.set(p.id, v)
  }
  return m
}

/** 줄 하나당 평균 **총 DV01**(원/bp) — 북 표와 **같은 수**의 평균이다. */
export function avgGrossDv01Won(res: BacktestResult): number | null {
  const per = res.positions
    .map((p) => engineDv01Won(p)?.gross ?? 0)
    .filter((v) => v > 0)
  return per.length === 0 ? null : per.reduce((a, b) => a + b, 0) / per.length
}

/* ── 대사(recon) — 손으로 재볼 수 있게 ────────────────────────────────────── */

export type ReconBlock = NonNullable<NonNullable<BacktestResult['recon']>['swap']>

export function reconBlock(res: BacktestResult | null): ReconBlock | null {
  return res?.recon?.swap ?? res?.recon?.bond ?? null
}

/** 대사표의 날들 — 이월 닻(`carryover`)은 돈이 전부 `null` 이라 뺀다. */
export function reconDates(b: ReconBlock | null): string[] {
  return (b?.rows ?? []).filter((r) => !r.carryover).map((r) => r.t)
}

/**
 * **대사 구간이 북을 얼마나 덮나.**
 *
 * ⛔ 엔진은 대사를 `RECON_MAX_DAYS = 250` 영업일과 `RECON_VALUATION_BUDGET = 12,000`
 *   벌점으로 자른다(`backtest.py:721,726`). 열두 줄짜리 북은 **245일 중 84일**만
 *   돌아온다(실측). 그 사실을 안 적으면 「분해 표의 평가」와 「대사표로 더한 평가」가
 *   말없이 갈린다 — 실측으로 **1,064.72 만원**이 창 밖에 있었다.
 */
export function reconCoverage(res: BacktestResult | null): {
  from: string
  to: string
  /** 대사가 덮은 **영업일 수**. */
  covered: number
  /** 북의 영업일 수 — `points[]` 가 영업일마다 한 점이다(`complete` 일 때). */
  total: number
  pct: number
  full: boolean
  outsideValuation: number
} | null {
  const b = reconBlock(res)
  const dates = reconDates(b)
  if (!res || dates.length === 0) return null
  const from = dates[0] as string
  const to = dates[dates.length - 1] as string
  const inWin = (b?.rows ?? [])
    .filter((r) => !r.carryover)
    .reduce((s, r) => s + (r.valuation ?? 0), 0)
  const all = rateTotal(res)
  const covered = dates.length
  /*  ⚠ 선이 솎였으면(`complete === false`, `MAX_POINTS = 400`) 점 수가 영업일 수가
      아니다 — 그때는 **덮은 날보다 작을 수 없다**는 것만 말한다(지어내지 않는다). */
  const total = res.complete ? Math.max(res.points.length, covered) : covered
  const pct = total > 0 ? Math.max(0, Math.min(100, (covered / total) * 100)) : 0
  return { from, to, covered, total, pct, full: from <= res.from, outsideValuation: all - inWin }
}

/* ── 대사표는 **하루가 세 줄**이다 — v2 의 꼴 ─────────────────────────────── */

/**
 * ⛔⛔⛔ **한 창을 대표하는 KRD 는 없다 — 2026-11-25 에 이 표를 다시 지었다.**
 *
 *  앞 판 둘이 같은 벽에 부딪혔다:
 *   ① `krd` = 마지막 날 · `dbp`·`est` = 구간 합 ⇒ **옆자리 곱이 안 맞았다**(북 e 3Y:
 *      −(−700.87)×(−37.3) = −26,142 인데 표는 −27,178). 만기 지난 줄은 KRD 0.00 에
 *      손익이 0 이 아닌 꼴로 섰다.
 *   ② `krd` = 「유효 KRD」(`est / −Δ`) ⇒ 곱은 닫히지만 **어느 날의 위험도 아닌 수**다.
 *  셋째 안(시간가중평균 + 잔차)도 실측으로 떨어졌다 — 창 안에서 다리가 테너 칸을
 *  **건너가기 때문**이다(북 c 2Y 223.58 → 0.91 · 1Y −0.04 → 98.58: 2년물이 늙어
 *  1.5Y·1Y 칸으로 옮겨 간 것). 그래서 「선형 몫」이 부호까지 틀린다:
 *      북 e 2Y  Σ추정 −2,859 ↔ −(평균 KRD × ΣΔ) **+10,606** (잔차가 추정의 471%)
 *      북 c 4Y  Σ추정    +89 ↔ −(평균 KRD × ΣΔ) **+12,988** (14,456%)
 *  ⇒ [OWNER 2026-11-25] 「B1 … is withdrawn … Build the v2 form instead.」
 *
 *  **v2 의 꼴**: 하루가 가로줄 **셋**(KRD · Δbp · 추정), 테너가 열, 날짜가 묶음.
 *  세 줄이 **같은 묶음 안에서** 곱으로 닫히므로 눈이 다른 날로 오갈 일이 없다
 *  [v1 OWNER 2026-08-11 「80일치면 240개의 가로줄」]. 자리: v2
 *  `src/ui/window/ReconStack.tsx`(표) · `src/backtest/recon.ts::backtestDays`(줄).
 *
 *  ★★★ **여기서 셈하는 것은 없다** — 칸은 서버 값 **그대로**다
 *  (`backend/app/backtest.py:1096-1102`: `krd` 는 **전일(그날 아침) KRD** 로
 *  「est 가 곱한 바로 그 값」이고 `residual = round(day_val) − total_est`).
 *  그래서 묶음이 제 안에서 닫힌다: **Σest + 잔차 = 평가.**
 */
export type ReconMetric = 'krd' | 'dbp' | 'est' | 'total'

export type ReconDayRow = {
  id: string
  /** 묶음의 **첫 줄에만** 적는다 — 나머지는 빈칸(v2 의 `rowSpan` 자리). */
  date: string | null
  /** 그 줄이 속한 날 — 모든 줄이 안다(툴팁이 쓴다). */
  day: string
  /** 다리 이름 — 다리별 대사(ASW·FSW)에서만. 그 밖은 `null`. */
  leg: string | null
  metric: ReconMetric
  /** 테너 → 서버 값. 합계 줄은 **비운다**(두 커브의 KRD 를 한 칸에 못 더한다). */
  cells: Record<string, number | null>
  /** `est`·`total` 줄에만 — 서버의 `estTotal`·`residual`·`valuation`. */
  estTotal: number | null
  residual: number | null
  valuation: number | null
  /** 이월 닻 — **종가 KRD 하나뿐**이고 Δ·손익·잔차는 빈칸이다(v2 와 같다). */
  anchor: boolean
}

const inRange = (
  t: string,
  range: { from: string | null; to: string | null } | null,
): boolean => (!range?.from || t >= range.from) && (!range?.to || t <= range.to)

/**
 * 서버 줄 → 화면 줄. **하루가 셋**(다리별이면 일곱).
 *
 * ⚠ `valuation` 은 서버의 **그 줄 값 그대로**다 — v2 는 개시(`startup`)를 평가에
 *   접지만(`recon.ts:63`) 그러면 **진입일 묶음이 제 안에서 안 닫힌다**(서버 잔차는
 *   접지 않은 평가로 센다: `residual = round(day_val) − total_est`). 오너가 검증
 *   항목으로 「Σest + 잔차 = 그날 평가」를 걸었으므로 **닫히는 쪽**을 골랐다.
 *   개시는 진입일 한 밤이고 총손익의 0.005% 다(v2 주석의 실측).
 */
export function reconDayRows(
  b: ReconBlock | null,
  range: { from: string | null; to: string | null } | null,
): ReconDayRow[] {
  const out: ReconDayRow[] = []
  for (const r of b?.rows ?? []) {
    if (!inRange(r.t, range)) continue
    if (r.carryover) {
      //  이월 닻 — 종가 KRD 한 줄. 「다음 영업일로 들고 가는 리스크」다.
      out.push({
        id: `${r.t}|anchor`, date: r.t, day: r.t, leg: null, metric: 'krd',
        cells: r.krd ?? {}, estTotal: null, residual: null, valuation: null, anchor: true,
      })
      continue
    }
    const legs = r.legs ?? []
    if (legs.length > 0) {
      legs.forEach((lg, i) => {
        const head = i === 0
        out.push(
          { id: `${r.t}|${lg.name}|krd`, date: head ? r.t : null, day: r.t, leg: lg.name,
            metric: 'krd', cells: lg.krd ?? {}, estTotal: null, residual: null,
            valuation: null, anchor: false },
          { id: `${r.t}|${lg.name}|dbp`, date: null, day: r.t, leg: lg.name,
            metric: 'dbp', cells: lg.dbp ?? {}, estTotal: null, residual: null,
            valuation: null, anchor: false },
          { id: `${r.t}|${lg.name}|est`, date: null, day: r.t, leg: lg.name,
            metric: 'est', cells: lg.est ?? {}, estTotal: lg.estTotal ?? null,
            residual: lg.residual ?? null, valuation: lg.valuation ?? null, anchor: false },
        )
      })
      //  합계 줄 — 테너 칸을 **비운다**(혼합 북 격자를 가른 것과 같은 까닭).
      out.push({
        id: `${r.t}|total`, date: null, day: r.t, leg: '합계', metric: 'total',
        cells: {}, estTotal: r.estTotal ?? null, residual: r.residual ?? null,
        valuation: r.valuation ?? null, anchor: false,
      })
      continue
    }
    out.push(
      { id: `${r.t}|krd`, date: r.t, day: r.t, leg: null, metric: 'krd',
        cells: r.krd ?? {}, estTotal: null, residual: null, valuation: null, anchor: false },
      { id: `${r.t}|dbp`, date: null, day: r.t, leg: null, metric: 'dbp',
        cells: r.dbp ?? {}, estTotal: null, residual: null, valuation: null, anchor: false },
      { id: `${r.t}|est`, date: null, day: r.t, leg: null, metric: 'est',
        cells: r.est ?? {}, estTotal: r.estTotal ?? null, residual: r.residual ?? null,
        valuation: r.valuation ?? null, anchor: false },
    )
  }
  return out
}

/**
 * 묶음들 **위에 고정으로 서는 한 줄** — [OWNER 2026-11-25] 「additive numbers only」.
 *
 * ★★★ **KRD 는 여기 없다.** 더해지는 수만 싣는다: 테너별 Σ추정 · 총 추정 · 총 평가 ·
 *   총 잔차. KRD 는 **감도**라 날을 가로질러 더하면 뜻이 없어진다 — 이 머리 위쪽
 *   `ReconDayRow` 주석의 실측이 그 까닭이고, `scenariofit` 의 가드가 이 반환값에
 *   KRD 칸이 없다는 것을 못 박는다.
 */
export function reconWindowSummary(
  b: ReconBlock | null,
  range: { from: string | null; to: string | null } | null,
): { perTenor: Record<string, number | null>; est: number | null;
     valuation: number | null; residual: number | null; days: number } {
  const rows = (b?.rows ?? []).filter((r) => !r.carryover && inRange(r.t, range))
  const perTenor: Record<string, number | null> = {}
  for (const t of b?.tenors ?? []) {
    let v: number | null = null
    for (const r of rows) {
      const x = r.est?.[t]
      if (x != null) v = (v ?? 0) + x
    }
    perTenor[t] = v
  }
  if (rows.length === 0)
    return { perTenor, est: null, valuation: null, residual: null, days: 0 }
  return {
    perTenor,
    est: rows.reduce((a, r) => a + (r.estTotal ?? 0), 0),
    valuation: rows.reduce((a, r) => a + (r.valuation ?? 0), 0),
    residual: rows.reduce((a, r) => a + (r.residual ?? 0), 0),
    days: rows.length,
  }
}

/* ── 커브 — 손 검산의 첫 입력 ─────────────────────────────────────────────── */

/** `GET /api/v2/market-data/{date}` 의 모양. 금리는 **소수**다(0.0317 = 3.17%). */
export type MarketData = {
  valuation_date: string
  cd_rate: number | null
  on_rate: number | null
  swap_quotes: { tenor_years: number; tenor_months: number | null; rate: number }[]
}

export type CurveRow = { id: string; tenor: string; entry: number | null; exit: number | null; dbp: number | null }

/** 테너 이름 — 엔진이 쓰는 그 글자(`6M`·`1.5Y`·`10Y`)로 되돌린다. */
function quoteTenor(q: MarketData['swap_quotes'][number]): string {
  if (q.tenor_months != null && q.tenor_months % 12 !== 0) {
    return q.tenor_months < 12 ? `${q.tenor_months}M` : `${q.tenor_months / 12}Y`
  }
  return `${q.tenor_years}Y`
}

/** 진입일·청산일 커브를 한 표로. 금리는 **%**, 변화는 **bp**. */
export function curveRows(entry: MarketData | null, exit: MarketData | null): CurveRow[] {
  const map = new Map<string, CurveRow>()
  const put = (t: string, v: number, which: 'entry' | 'exit') => {
    const r = map.get(t) ?? { id: t, tenor: t, entry: null, exit: null, dbp: null }
    r[which] = v * 100
    map.set(t, r)
  }
  if (entry?.on_rate != null) put('1D', entry.on_rate, 'entry')
  if (exit?.on_rate != null) put('1D', exit.on_rate, 'exit')
  if (entry?.cd_rate != null) put('3M', entry.cd_rate, 'entry')
  if (exit?.cd_rate != null) put('3M', exit.cd_rate, 'exit')
  for (const q of entry?.swap_quotes ?? []) put(quoteTenor(q), q.rate, 'entry')
  for (const q of exit?.swap_quotes ?? []) put(quoteTenor(q), q.rate, 'exit')
  const rows = [...map.values()]
  for (const r of rows) r.dbp = r.entry != null && r.exit != null ? (r.exit - r.entry) * 100 : null
  const years = (t: string) =>
    t === '1D' ? 1 / 365 : t.endsWith('M') ? Number(t.slice(0, -1)) / 12 : Number(t.slice(0, -1))
  return rows.sort((a, b) => years(a.tenor) - years(b.tenor))
}

/* ── 시뮬 ─────────────────────────────────────────────────────────────────── */

export type SimLine = BtLineLeg & { legs: BtLineLeg[] }

/** 엔진의 성분 합계 — `totalReturnDecomposition`. 없는 갈래는 0 으로 온다. */
export type SimDecomposition = {
  swapMtm?: number | null
  swapCarry?: number | null
  swapRolldown?: number | null
  bondMtm?: number | null
  bondCarry?: number | null
  bondRolldown?: number | null
  fundingCost?: number | null
  futMtm?: number | null
  total?: number | null
}

export type SimResult = {
  summary: { finalTotal: number; breakEvenDay: number }
  totalReturnDecomposition: SimDecomposition
  lines: SimLine[]
  chartData: { day: number; totalPnL?: number }[]
  decompositionDaily?: ({ day: number; total: number } & SimDecomposition)[]
  /**
   * 일별 대사 — **서버가 이미 하루 단위로 다 준다**(실측 2026-11-25: 16칸).
   * ⚠ 앞 판은 `pvbp` 와 **누적** `cumulativeBp` 만 쓰고 `est` 를 화면에서 곱해
   *   지었다. 엔진은 `dailyDbp`(그날 변화)와 `pnl`(그날 테너별 추정)을 따로 주고
   *   v2 도 그 둘을 쓴다(`src/sim/ResultsWindow.tsx::simDays` — 「여기서 계산하는
   *   것은 없다」). ⇒ 누적을 하루 손익에 곱하면 **틀린 수**다.
   */
  irsDailyReconciliation?: {
    date: string
    day: number
    pvbp: Record<string, number | null>
    cumulativeBp: Record<string, number | null>
    dailyDbp?: Record<string, number | null>
    pnl?: Record<string, number | null>
    totalEstPnl?: number | null
    valuationPnl?: number | null
    residual?: number | null
    carryover?: boolean
  }[]
  exclusions?: { assetClass?: string; reason?: string; asOf?: string }[]
}

/** 시뮬의 손익 경로 — `day` 를 **날짜로 바꾸지 않는다**(엔진의 축이 영업일 수다). */
export function simPath(res: SimResult): { day: number; v: number }[] {
  return (res.chartData ?? []).map((p) => ({ day: p.day, v: p.totalPnL ?? 0 }))
}

/** 그 케이스의 한 줄 합계 — 헤지 후보를 뺀 합계도 같이. */
export function caseTotals(
  res: SimResult,
  hedgeIds: ReadonlySet<string>,
): { byId: Map<string, number>; total: number; hedge: number; exHedge: number } {
  const byId = new Map<string, number>()
  let total = 0
  let hedge = 0
  for (const l of res.lines) {
    byId.set(l.id, (byId.get(l.id) ?? 0) + l.total)
    total += l.total
    if (hedgeIds.has(l.id)) hedge += l.total
  }
  return { byId, total, hedge, exHedge: total - hedge }
}

/** 북에 **같은 상품이 두 줄 이상** 있나 — 엔진이 묶는 id 들. */
export function collapsedIds(rows: readonly { id: string }[]): string[] {
  const n = new Map<string, number>()
  for (const r of rows) n.set(r.id, (n.get(r.id) ?? 0) + 1)
  return [...n.entries()].filter(([, c]) => c > 1).map(([id]) => id)
}

/* ── 워터폴 — v2 `ResultsWindow.tsx:762-768` 의 누적기 ─────────────────────── */

export type WaterfallBar = {
  key: string
  label: string
  /** 그 성분의 크기(원). */
  u: number
  /** 막대의 아래·위 경계 — **누적 위에서** 시작한다. */
  from: number
  to: number
  /** 마지막 토탈 막대인가 — 0 에서 선다. */
  total?: boolean
}

/** 성분 하나. `u` 가 `null` 이면 **값매겨지지 않았다** — 막대를 안 세운다(0 이 아니다). */
export type WaterfallPart = { key: string; label: string; u: number | null }

/**
 * 성분들 → 떠 있는 막대 + 토탈.
 *
 * ⛔ **Recharts `stackId` 로 쌓지 않는다.** 그것은 양수와 음수를 **두 더미**로 나눠
 *   쌓아서(CURVE 레인이 그 결함을 이름 붙여 뒀다) 부호가 섞인 북에서는 막대가
 *   합계 선에 **안 닿는다**. 여기서 하는 것은 v2 가 하던 그대로 — `acc` 를 들고
 *   `from = acc; acc += u; to = acc` 로 경계를 **직접** 센다.
 */
export function waterfallBars(parts: readonly WaterfallPart[]): { bars: WaterfallBar[]; total: number } {
  let acc = 0
  const bars: WaterfallBar[] = []
  for (const p of parts) {
    if (p.u == null) continue
    const from = acc
    acc += p.u
    bars.push({ key: p.key, label: p.label, u: p.u, from, to: acc })
  }
  bars.push({ key: '__total', label: '토탈', u: acc, from: 0, to: acc, total: true })
  return { bars, total: acc }
}

/**
 * 걸음의 합이 **원천이 적어 둔 합계**와 어긋났다고 볼 문턱 — **반올림에서 «유도한» 수**다.
 *
 * ★★★ **왜 0 이 아닌가.** `waterfallBars` 가 낸 합은 걸음의 정확한 합이지만, 원천이 걸음과
 *   합계를 **따로 반올림해서 보내면** 둘이 끝자리에서 갈린다. 실측 2026-11-30
 *   (`risk_factor.json` 2Y): 걸음의 합 **3.99** ↔ 덤프 `total` **4.00**. 분해는 맞고
 *   **잔차가 그 끝자리를 못 먹은 것**이다.
 *
 * ★★★ **유도** — 원천이 소수 `dp` 자리로 **독립해서** 반올림한다면 수마다 최대 ±½·10⁻ᵈᵖ 다.
 *   어긋남에 드는 수는 **걸음 `n` 개 + 합계 하나** = `n + 1` 개 ⇒ 한계는
 *   `(n + 1) × ½·10⁻ᵈᵖ`. 소수 둘이면 `(n + 1) × 0.005` 이고, 걸음 넷이면 **0.025** 다.
 *
 * ⚠⚠ **그래서 이 수는 «덤프의 소수 자리»에 매여 있다.** `dump_risk_factor.py` 가
 *   `bp`·`residual`·`total` 을 `round(x, 2)` 로 보내는 한 `dp = 2` 이고, 그 자리수가 바뀌면
 *   **이 함수가 같이 움직여야 한다.** 그 의존을 적어 두지 않으면 다음 사람은 식만 보고
 *   「왜 0.005 인가」를 못 푼다.
 * ⚠ 박은 수(0.01)로 두면 **반올림이 자를 울린다** — 고칠 것이 없는 빨강이고, 그런 빨강은
 *   곧 안 읽힌다(이 리포가 되풀이한 자리).
 *
 * ★ **여기 사는 까닭**: 쓰는 쪽이 둘인데 하나는 `'use client'` 그림이고 하나는 node 가드다.
 *   그림에 두면 가드가 **recharts 를 vitest 로 끌고 온다** ⇒ 그래서 두 자리에 같은 식을
 *   적을 뻔했다. 이 모듈은 **import 가 하나도 없는 순수 모듈**이고 둘 다 이미 여기서
 *   `waterfallBars` 를 가져간다 — 짝을 **사람의 기억이 아니라 import 가** 지킨다.
 */
export function closeEpsBp(nParts: number, dp = 2): number {
  return (nParts + 1) * 0.5 * 10 ** -dp
}

/** 시뮬 성분 → 워터폴 재료. 자산 갈래가 **안 섞인** 북에서는 그 막대가 아예 없다. */
export function simWaterfallParts(d: SimDecomposition | null | undefined): WaterfallPart[] {
  if (!d) return []
  const has = (...xs: (number | null | undefined)[]) => xs.some((x) => x != null && x !== 0)
  const out: WaterfallPart[] = []
  if (has(d.swapMtm, d.swapCarry, d.swapRolldown)) {
    out.push({ key: 'swapMtm', label: '스왑평가', u: d.swapMtm ?? 0 })
    out.push({ key: 'swapCarry', label: '스왑캐리', u: d.swapCarry ?? 0 })
    out.push({ key: 'swapRolldown', label: '스왑롤다운', u: d.swapRolldown ?? 0 })
  }
  if (has(d.bondMtm, d.bondCarry, d.bondRolldown, d.fundingCost)) {
    out.push({ key: 'bondMtm', label: '채권평가', u: d.bondMtm ?? 0 })
    out.push({ key: 'bondCarry', label: '채권캐리', u: d.bondCarry ?? 0 })
    out.push({ key: 'bondRolldown', label: '채권롤다운', u: d.bondRolldown ?? 0 })
    out.push({ key: 'fundingCost', label: '조달비용', u: d.fundingCost ?? 0 })
  }
  if (has(d.futMtm)) out.push({ key: 'futMtm', label: '선물평가', u: d.futMtm ?? 0 })
  return out
}

/** 백테스트 성분 → 워터폴 재료. `positions[]` 를 더하므로 조달·풀투파가 **제 막대**다. */
export function backtestWaterfallParts(res: BacktestResult): WaterfallPart[] {
  const sum = (f: (p: EnginePosition) => number | null) =>
    res.positions.reduce<number | null>((s, p) => {
      const v = f(p)
      return v == null ? s : (s ?? 0) + v
    }, null)
  return [
    { key: 'valuation', label: '평가', u: sum((p) => p.valuation) },
    { key: 'carry', label: '캐리', u: sum((p) => p.carry) },
    { key: 'rolldown', label: '롤다운', u: sum((p) => p.rolldown) },
    { key: 'pullToPar', label: '풀투파', u: sum((p) => p.pullToPar) },
    { key: 'funding', label: '조달', u: sum((p) => p.funding) },
    { key: 'startup', label: '개시', u: sum((p) => p.startup) },
  ].filter((p) => p.u != null)
}

/* ── 케이스 비교 — 성분 × 케이스 (v2 `ResultsWindow.tsx:473`) ──────────────── */

export const SIM_PART_ROWS: readonly { key: keyof SimDecomposition; label: string }[] = [
  { key: 'swapMtm', label: '스왑평가' },
  { key: 'swapCarry', label: '스왑캐리' },
  { key: 'swapRolldown', label: '스왑롤다운' },
  { key: 'bondMtm', label: '채권평가' },
  { key: 'bondCarry', label: '채권캐리' },
  { key: 'bondRolldown', label: '채권롤다운' },
  { key: 'fundingCost', label: '조달비용' },
  { key: 'futMtm', label: '선물평가' },
]

export type CasePartRow = { id: string; part: string; cells: (number | null)[]; total: boolean }

/**
 * 성분 × 케이스. **한 케이스에서도 값이 선 성분만** 행이 된다 — 전부 0 인 갈래에
 * 0 을 줄줄이 적으면 「값매겨졌는데 0 이었다」는 없는 주장이 된다.
 */
export function casePartRows(runs: readonly (SimResult | null)[]): CasePartRow[] {
  const rows: CasePartRow[] = []
  for (const { key, label } of SIM_PART_ROWS) {
    const cells = runs.map((r) => (r ? ((r.totalReturnDecomposition?.[key] ?? null) as number | null) : null))
    if (cells.every((c) => c == null || c === 0)) continue
    rows.push({ id: key, part: label, cells, total: false })
  }
  rows.push({
    id: '__total',
    part: '토탈',
    cells: runs.map((r) => (r ? r.summary.finalTotal : null)),
    total: true,
  })
  return rows
}

/** 성분 누적 경로 — `decompositionDaily` 그대로(엔진이 누적해 준다). */
export function simComponentPaths(res: SimResult | null): {
  days: number[]
  series: { id: string; label: string; values: (number | null)[] }[]
} | null {
  const d = res?.decompositionDaily
  if (!d || d.length === 0) return null
  const days = d.map((x) => x.day)
  const pick = (k: keyof SimDecomposition, label: string) => ({
    id: String(k),
    label,
    values: d.map((x) => (x[k] ?? null) as number | null),
  })
  const series = SIM_PART_ROWS.map(({ key, label }) => pick(key, label)).filter((s) =>
    s.values.some((v) => v != null && v !== 0),
  )
  series.push({ id: 'total', label: '합계', values: d.map((x) => x.total) })
  return { days, series }
}

/**
 * 케이스마다의 **손익 경로** — `chartData[].totalPnL` 그대로.
 *
 * 결과 걸음의 표는 「만기에 얼마」만 말한다. 이 그림은 **언제 갈라지나**를 말하므로
 * 같은 수를 두 번 적는 것이 아니다(표가 줄별 수의 주인, 그림이 경로의 주인).
 * 높이가 케이스 수에 안 달려 있어 **패널 키가 실행마다 안 변한다.**
 */
export function casePaths(
  runs: readonly (SimResult | null)[],
  labels: readonly string[],
): { days: number[]; series: { id: string; label: string; values: (number | null)[] }[] } | null {
  const live = runs.map((r, i) => ({ r, label: labels[i] ?? String(i) })).filter((x) => x.r)
  if (live.length === 0) return null
  const days = [
    ...new Set(live.flatMap((x) => (x.r?.chartData ?? []).map((p) => p.day))),
  ].sort((a, b) => a - b)
  if (days.length === 0) return null
  return {
    days,
    series: live.map((x) => {
      const at = new Map((x.r?.chartData ?? []).map((p) => [p.day, p.totalPnL ?? null]))
      return { id: x.label, label: x.label, values: days.map((d) => at.get(d) ?? null) }
    }),
  }
}

/* ── 쇼크 미리보기 — v2 `sim/CurvePreview.tsx` 의 두 그림 ───────────────────
 *
 * ★★★ **미리보기는 «전선에 실릴 몸통» 그 자체다.** 손잡이에서 커브를 다시 유도하면
 *   설계한 것과 돌아간 것이 갈린다(v2 가 제 주석에 적어 둔 그 사고) ⇒ 여기 들어오는
 *   것은 `buildSimulateBody` 가 지은 **그 값**이고, 이 함수는 그릴 모양으로 옮기기만 한다.
 */
export type SimBodyShape = {
  shockCurves: {swapCurve: {t: number; val: number}[]}
  customPath: {day: number; bp: number}[]
  simDays: number
  baseShockBp: number
}

/** 테너축 커브 — 마디 열하나, 값은 bp. 가로축은 **시간이 아니라 만기**다. */
export function shockCurvePreview(b: SimBodyShape | null): {
  years: number[]
  labels: string[]
  bp: number[]
} | null {
  const nodes = b?.shockCurves?.swapCurve ?? []
  if (nodes.length === 0) return null
  const label = (t: number) =>
    t < 1 / 12 ? '1D' : t < 1 ? `${Math.round(t * 12)}M` : `${t}Y`
  return {
    years: nodes.map((n) => n.t),
    labels: nodes.map((n) => label(n.t)),
    bp: nodes.map((n) => n.val),
  }
}

/** 날짜축 경로 — D+0 에서 마감일까지. `step` 이면 경로가 비어 **첫날 한 번에** 간다. */
export function shockPathPreview(b: SimBodyShape | null): {
  days: number[]
  bp: number[]
  step: boolean
} | null {
  if (!b) return null
  const p = b.customPath ?? []
  if (p.length === 0) {
    //   `shape: 'step'` — 경로를 안 싣는다. 그 사실을 **계단 둘**로 그린다.
    return {days: [0, b.simDays], bp: [b.baseShockBp, b.baseShockBp], step: true}
  }
  return {days: p.map((x) => x.day), bp: p.map((x) => x.bp), step: false}
}

/** 시뮬의 **다리별** 표 — 엔진 `lines[].legs[]` 그대로. */
export function simLegRows(res: SimResult | null): PnlParts[] {
  const out: PnlParts[] = []
  for (const ln of res?.lines ?? []) {
    out.push({
      id: ln.id, name: ln.id, leg: false,
      carry: ln.carry, funding: null, rolldown: ln.rolldown, pullToPar: null,
      rate: ln.rate, rateParallel: ln.rate_parallel, rateSlope: ln.rate_slope,
      startup: ln.residual, total: ln.total, dd: null,
    })
    if ((ln.legs ?? []).length > 1) {
      for (const lg of ln.legs) {
        out.push({
          id: `${ln.id}-${lg.id}`, name: lg.name, leg: true,
          carry: lg.carry, funding: null, rolldown: lg.rolldown, pullToPar: null,
          rate: lg.rate, rateParallel: lg.rate_parallel, rateSlope: lg.rate_slope,
          startup: lg.residual, total: lg.total, dd: null,
        })
      }
    }
  }
  return out
}

/**
 * 시뮬 대사 — 엔진의 일별 대사를 **백테스트와 같은 묶음 모양**으로.
 *
 * ★ 표를 두 벌 짓지 않는다(v2 도 `ReconStack` 하나를 둘이 쓴다 — 「껍데기가 두 벌이면
 *   «둘 다에 존재한다» 가 곧 거짓」). 여기서 **셈하는 것은 없다**: `pvbp`→KRD ·
 *   `dailyDbp`→Δ · `pnl`→추정 · `totalEstPnl`·`valuationPnl`·`residual` 그대로.
 */
export function simReconBlock(res: SimResult | null): ReconBlock | null {
  const rows = res?.irsDailyReconciliation ?? []
  if (rows.length === 0) return null
  const tenors = Object.keys(rows[0]?.pvbp ?? {})
  return {
    tenors,
    rows: rows.map((r) => ({
      t: r.date,
      valuation: r.valuationPnl ?? null,
      carry: null,
      rolldown: null,
      startup: null,
      residual: r.residual ?? null,
      estTotal: r.totalEstPnl ?? null,
      krd: r.pvbp,
      dbp: r.dailyDbp ?? {},
      est: r.pnl ?? {},
      carryover: r.carryover === true,
    })),
  }
}

/** 시뮬 대사표의 날들. */
export function simReconDays(res: SimResult | null): number[] {
  return (res?.irsDailyReconciliation ?? []).map((r) => r.day)
}

/* ── 단기 다리 주의 (1f) ──────────────────────────────────────────────────── */

/**
 * **1년 이하** 다리 — 이 경고가 붙는 자리.
 *
 * 엔진이 얼리는 것은 τ ≤ 0.25 마디이고, 그러면 **앞 3개월 안의 픽싱**이 안 움직인다.
 * 10Y 스왑에는 그게 한 번뿐이라 티도 안 나지만, **1년 이하 스왑은 그 구간이 제 삶의
 * 큰 몫**이라 목표 금리를 아무리 올려도 답이 거의 안 바뀐다 — 그래서 문턱을 1Y 로 둔다.
 * 실측 2026-11-23: 6M 페이 100억이 +30/−50/+100bp 에서 **비트 단위로 같았다**.
 */
const SHORT_TENORS = new Set(['1D', '1M', '2M', '3M', '6M', '9M', '1Y'])

/**
 * **CD91 은 기준금리 이벤트로만 움직인다.**
 *
 * 엔진의 `_cum_shock_r` 은 τ ≤ 0.25 에서 `fundingEvents` 의 누적 계단만 읽고
 * 터미널 쇼크 노드를 **안 본다**(v2 `scenario.ts:470-482` 가 그 자리에 적어 뒀다).
 * 그래서 이벤트가 없는 케이스에서는 **목표를 아무리 올려도 단기 다리가 안 움직인다** —
 * 실측 2026-11-23: 6M 페이 100억이 +30 / −50 / +100bp 세 케이스에서 **비트 단위로
 * 같은 −317.14 만원**이었다. 화면이 그 사실을 적지 않으면 「손잡이가 고장났다」로 읽힌다.
 */
export function shortEndFrozen(
  tenors: readonly string[],
  eventCount: number,
): boolean {
  return eventCount === 0 && tenors.some((t) => SHORT_TENORS.has(t))
}
