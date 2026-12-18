import fs from 'node:fs'
import path from 'node:path'

/* 크레딧 탭 세 화면의 셈과 읽기 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. 사다리 격자·싼 것 줄 세우기·등급 커브 보드·DTS 가 전부
 * 여기 있고, 화면은 받은 행을 그리기만 한다. `lib/calendar.ts` 가 캘린더 탭에 대해 같은
 * 자리인 것과 짝이다.
 *
 * ⚠ 아래 `readCreditCurve` 는 **서버에서만** 돈다(`node:fs`). 클라이언트 컴포넌트에서
 *   import 하면 번들이 깨진다. 격자·싼 것 줄 세우기는 순수 함수라 어디서든 돈다.
 *
 * ── 열 이름을 추측하지 않았다 — 질의해서 셌다 (2026-11-02) ──────────────────────
 * 이 리포의 되풀이되는 결함이 「열 이름을 추측해서 틀렸다」라 셋 다 먼저 쳐 봤다.
 *
 *  ① kbond `/api/view?lane=cr` — 48.6초 · 401KB · `ver` 19
 *     최상위 16키: now · T · ttl_mode · age_steps · counts · heat · classes · curve_move ·
 *     buckets · curve · mtx_group · grade_curve · offers · needs · alarms · alarm_n_bp
 *     `offers` **698행 × 35열**(전부 `s:"S"` — 이 시장은 반쪽이다) ·
 *     `needs` 52 · `classes` 10 · `buckets` 28 · `heat.cells` 110 · `alarms` 0 ·
 *     `mtx_group`·`grade_curve` 는 **null**(고른 종별·등급이 없을 때 안 실린다) ·
 *     `counts` = {main 29069, dyn 786, cr 698, ktb 29, msb 2, nhb 1}
 *     분포: `atmp` 참 **419/698(60%)** · `unit` bp 491 · 원 207 · `rt` 미상 137 ·
 *           `lvl` null 511 · quoted 136 · conv 42 · est 9 · `pr`·`pmed` 있는 것 **244**
 *     정본 모델은 `02_apps/kbond/kbond_schema.py` 의 `CreditQuote`·`CreditBucket`·`Heat` 다.
 *
 *  ② `sim_portfolio.credit_matrix` — 15열 · **20,100행** · 2020-01-02~2026-10-30
 *     (날짜 1,675 × bond_type 12). 덤프가 세어서 적는다 → `scripts/dump_credit_curve.py`.
 *
 *  ③ 레거시 `/api/lab/creditdts` — 0.44초 · 21KB · `items` **120행**(섹터 10 × 테너 12) ·
 *     `excluded` 0 · asof 2026-10-30 · days 1675 · window 252 · floorBp 5.0
 *
 * ── ★★★ 이 파일이 있는 가장 큰 까닭: 서버 `heat.cells.med` 를 못 쓴다 ───────────
 * 엔진의 `heat_cells` 는 `cr_alive` **전부**를 중앙값에 넣는다. 그런데 책의 **60%가
 * 「민평에」**(`atmp`) 오퍼이고 그 행의 `bpe` 는 **0** 이다. 그래서 중앙값이 거의 모든 칸에서
 * 0 에 내려앉는다 — 실측: 견줄 수 있는 **56칸 중 54칸**이 「민평에」를 뺀 중앙값과 다르고,
 * 「무위험 AAA ~1년」은 서버 0.00 대 값 부른 것만 **3.27**, 「무위험 AA+ ~1년」은 0.00 대
 * **14.12** 다. 격자에 그 0 을 그리면 **「스프레드가 민평 그대로다」라는 그럴듯한 틀린 말**이
 * 화면에 선다.
 *
 * 엔진 자신이 다른 자리에서는 그걸 뺀다 — `CreditBucket.nat` 이 「그중 «민평에» 오퍼 수 —
 * 중앙값에서는 뺀다 [OWNER 2026-09-07]」 이고 `peer_rank` 도 「민평에」를 순위에서 뺀다
 * (「섞으면 무리의 3분의 2가 0 에서 동률이 되어 순위가 잡음이 된다」). 즉 규약은 이미
 * 「빼라」이고, 잔존 축이 붙은 `heat.cells` 한 자리만 안 빼고 있다. ⇒ **여기서 다시 센다.**
 *
 * ── 그러면 잔존 칸 경계를 어디서 얻나 — 베끼지 않고 «대사한다» ─────────────────
 * 응답은 칸 **라벨**만 준다(`heat.buckets`). 경계 수는 안 준다. 그래서 `TTM_EDGES` 를
 * 선언하되 **엔진이 센 칸 수와 맞대 본다**(`ladderRecon`). 실측 2026-11-02: 76칸 전부
 * `n` 이 한 건도 안 틀렸다. 경계가 엔진과 갈리는 날 그 수가 어긋나고 **화면이 그 말을 한다** —
 * 베낀 상수는 조용히 낡지만, 대사하는 상수는 낡으면 빨개진다.
 */

/* ══════════════════════════════════════════════════════════════════════════════
 * kbond `lane=cr` 응답의 거울 — **쓰는 것만**
 * `lib/kbond.ts` 가 ktb·msb 쪽에 대해 같은 자리다. 그쪽은 손대지 않는다(남의 레인).
 * 크레딧 전용 필드(`bpe`·`bpc`·`pr`·`pmed`·`heat`·`buckets`)가 그 파일에 없어 여기 둔다.
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 크레딧 매도 호가 한 줄. 정본 = `kbond_schema.CreditQuote`. */
export type CrOffer = {
  /** 도착 장중 초. 나이는 `T − t`. */
  t: number
  /** 전부 `'S'` 다 — 종목을 찍은 레벨 호가의 99.9%가 매도다. */
  s?: string | null
  /** 종목·발행체 표시명. */
  n?: string | null
  /** 문면에 값이 없어 「민평 그 자리」로 읽은 오퍼. **중앙값·순위에서 뺀다.** */
  atmp?: boolean | null
  /** 하류가 하나로 쓰는 민평 대비 bp. ★「민평에」 행은 이 값이 0 이다. */
  bpe?: number | null
  /** 커브 반영 민평대비 = `bpe` − 같은 잔존 국고 커브의 오늘 이동. 닻이 둘 미만이면 null. */
  bpc?: number | null
  /** 그 잔존에서 **뺀 양**(bp) — 손으로 되짚으라고 싣는다. */
  cmv?: number | null
  /** 같은 무리 안 순위. **1 = 가장 싸다**(금리가 가장 높다). */
  pr?: number | null
  /** 그 무리에서 값을 부른 오퍼 수. 넷 미만이면 순위를 안 낸다. */
  pn?: number | null
  /** 무리 이름 — 「계열 등급 잔존칸」, 넷이 안 되면 등급을 품어 「계열 잔존칸」. */
  pk?: string | null
  /** 그 무리를 커브 반영값으로 줄 세웠나(전원이 가졌을 때만). */
  padj?: boolean | null
  /** 그 무리의 중앙값 — `padj` 가 참이면 커브반영값의, 아니면 민평대비의. */
  pmed?: number | null
  ytm?: number | null
  /** 문면에 적힌 전일 민평. 레벨이다. */
  mp?: number | null
  /** 잔존(년). */
  ttm?: number | null
  matd?: string | null
  cls?: string | null
  /** `cls` 와 같다 — 위험순 계열이 이미 카드·캐피탈을 가른다. `heat` 키가 이걸 쓴다. */
  cls2?: string | null
  rt?: string | null
  rt_src?: string | null
  /** 이 오퍼에 맞는 매수 니즈 수. */
  mb?: number | null
  /** quoted=문면 금리 · conv=끝전 환산 · est=0.5 가정. */
  lvl?: string | null
  /** 대사값(우리 환산 − 문면 금리, bp). 못 재면 null. */
  chk?: number | null
  /** 수량(억). */
  a?: number | null
  asrc?: string | null
  /** 딜러 표시명. */
  d?: string | null
  k?: string | null
  /** 문면 표기 단위 — bp 또는 원. */
  unit?: string | null
}

/** 종별×등급 버킷. 값은 중앙값이고 **「민평에」를 뺀 것**이다. 정본 = `CreditBucket`. */
export type CrBucket = {
  k: string
  cls: string
  rt: string
  /** 등급이 문면이 아니라 집계에서 온 것. */
  est?: boolean
  gov?: boolean
  stale?: boolean
  n: number
  /** 그중 「민평에」 오퍼 수 — 중앙값에서는 뺀다 [OWNER 2026-09-07]. */
  nat?: number
  mb?: number
  bp_med?: number | null
  /** 뺄 수 있었던 오퍼가 절반이 안 되면 null. */
  bpc_med?: number | null
  ytm_med?: number | null
  ttm_lo?: number | null
  ttm_hi?: number | null
}

/** 히트맵 한 칸. ⚠`med`·`lo`·`hi` 는 「민평에」를 **안 뺀** 수다(머리말 ★★★). */
export type CrHeatCell = {
  med?: number | null
  n?: number
  lo?: number | null
  hi?: number | null
  /** 그 칸에 든 「추정」(끝전 0.5 가정) 건수. */
  est?: number
}

export type CrHeat = {
  /** 열쇠 = 「종별|등급|잔존칸」. 등급 자리 `*` 는 등급을 무시하고 합친 칸이다. */
  cells: Record<string, CrHeatCell>
  /** 통안 민평이 그날 것이 아니다. */
  stale?: boolean
  /** 격자 행 — `[종별, 등급|null]`. 국고채·통안채는 등급이 없어 null 로 온다. */
  rows: (string | null)[][]
  buckets: string[]
}

export type CrClass = { cls: string; n?: number; gov?: boolean }

/** 오늘 국고 커브가 잔존별로 얼마나 움직였나. `bpc` 가 이것을 뺀 값이다. */
export type CrCurveMove = {
  pts?: { ttm: number; bp: number; n: number; age?: number | null; cs?: string[] }[]
  n?: number
  /** 닻이 둘 이상인가. **false 면 `bpc` 가 전부 null 이다.** */
  ok?: boolean
  lo?: number | null
  hi?: number | null
  med?: number | null
  age_max?: number | null
}

/** 「방금 온 싼 오퍼」 한 건. ★**상태가 없다** — 빈 목록은 「없다」가 아니라 「창 안에 안 왔다」. */
export type CrAlarm = {
  key: string
  n?: string | null
  d?: string | null
  cls?: string | null
  rt?: string | null
  ttm?: number | null
  a?: number | null
  age?: number | null
  val?: number | null
  med?: number | null
  /** 무리 중앙 대비 편차(bp). 싸다 = 양수. 이것이 문턱을 넘었다. */
  dev?: number | null
  /** 그 편차가 단가 몇 「원」인가(액면 1만원). 못 쟀으면 null. */
  won?: number | null
  adj?: boolean | null
  pk?: string | null
  est?: boolean | null
}

/** 범주 콜 = 크레딧의 **매수면**. 종목을 안 찍고 (잔존, 섹터, 등급)으로 온다. */
export type CrNeed = {
  t: number
  lo?: number | null
  hi?: number | null
  sec?: string | null
  rt?: string | null
  a?: number | null
  d?: string | null
  /** 이 니즈에 맞는 오퍼 수. */
  ms?: number | null
  /** 그중 가장 싼 것. */
  bo?: { n?: string | null; bp?: number | null; y?: number | null } | null
}

export type CrView = {
  now?: string | null
  T: number
  ttl_mode?: string
  /** 바램 문턱(초) [신선, 익음]. **화면이 고르지 않는다.** */
  age_steps?: number[] | null
  ver?: number | null
  counts?: Record<string, number> | null
  heat?: CrHeat | null
  classes?: CrClass[] | null
  buckets?: CrBucket[] | null
  curve_move?: CrCurveMove | null
  offers?: CrOffer[] | null
  needs?: CrNeed[] | null
  alarms?: CrAlarm[] | null
  /** 지금 걸린 문턱(bp). **화면이 적고 스스로 정하지 않는다.** */
  alarm_n_bp?: number | null
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 잔존 칸 — 선언하고 **대사한다**
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 잔존 칸 경계 `[lo, hi, 라벨]`, 판정은 `lo <= ttm < hi`.
 *
 * 정본은 `kbond_view.BUCKETS` 이고 응답은 **라벨만** 준다. 그래서 여기 적되
 * `ladderRecon` 이 엔진이 센 칸 수와 맞대 본다 — 실측 2026-11-02 에 76칸 전부 일치.
 * ⚠ `hi` 가 99 인 까닭: 엔진이 그렇게 적었다. 「무한」이 아니라 **99년**이다.
 */
export const TTM_EDGES: readonly (readonly [number, number, string])[] = [
  [0, 1, '~1년'],
  [1, 2, '1~2'],
  [2, 3, '2~3'],
  [3, 5, '3~5'],
  [5, 10, '5~10'],
  [10, 99, '10년+'],
] as const

export function ttmBucket(ttm: number | null | undefined): string | null {
  if (typeof ttm !== 'number' || !Number.isFinite(ttm)) return null
  for (const [lo, hi, nm] of TTM_EDGES) if (ttm >= lo && ttm < hi) return nm
  return null
}

/** 엔진의 `med()` 와 **같은 자**. 「정렬 후 s[len//2] — 짝수에서 위쪽을 고른다」.
 *  평균으로 바꾸면 같은 수가 두 뜻이 되고 대사가 영영 안 맞는다. */
export function medianHigh(values: readonly number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? null
}

/** 「민평에」를 뺀 뒤 그 오퍼를 **어느 자로 재나.** 무리 규약과 같다 — 커브반영이 있으면 그걸로. */
export function offerValue(o: CrOffer): number | null {
  if (typeof o.bpc === 'number') return o.bpc
  return typeof o.bpe === 'number' ? o.bpe : null
}

/**
 * 무리 중앙 대비 **저평가**(bp). 양수 = 무리보다 싸다.
 *
 * 엔진 `alarm_hits` 와 **한 글자 같게**: `val = padj ? bpc : bpe` · `dev = val − pmed`.
 * 여기서 자를 다시 고르면 알람과 화면이 다른 수를 말한다.
 *
 * ★**좋/나쁨이 없는 양이다.** 「싸다」가 우리에게 좋은지는 포지션을 알아야 하고 이 화면은
 *   포지션을 모른다 ⇒ `DeltaCell` 에 `good="none"`.
 */
export function devOf(o: CrOffer): number | null {
  const val = o.padj ? o.bpc : o.bpe
  if (typeof val !== 'number' || typeof o.pmed !== 'number') return null
  return Number((val - o.pmed).toFixed(2))
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 격자 — 등급 × 만기
 * ══════════════════════════════════════════════════════════════════════════════ */

export type LadderCell = {
  bucket: string
  /** 그 칸의 오퍼 수(「민평에」 포함) — 엔진 `heat.cells.n` 과 대사하는 수다. */
  n: number
  /** 값을 부른 오퍼 수(「민평에」 제외). **중앙값의 모집단.** */
  nQuoted: number
  /** 그중 레벨이 가정(`lvl === 'est'`)인 건수. */
  nEst: number
  /** 값 부른 것의 중앙값(bp). 값 부른 것이 0 이면 **null**(0 이 아니다). */
  medBp: number | null
  /** 값 부른 것 중 가장 싼 것(bp). 싸다 = 금리가 높다 = 양수 쪽. */
  bestBp: number | null
  /** 엔진이 같은 칸에 적은 중앙값. **머리말 ★★★ — 「민평에」가 안 빠져 있다.** */
  serverMedBp: number | null
}

export type LadderRow = {
  key: string
  cls: string
  rt: string
  /** 「무위험 AAA」. 격자 왼쪽에 서는 글자. */
  label: string
  /** `credit` = 크레딧 버킷 · `base` = 국고채·통안채 기준 행(등급 축이 없다). */
  kind: 'credit' | 'base'
  /** 살아 있는 오퍼 수. `base` 행은 **단위가 「종」**이다(엔진 `CreditBucket.gov`). */
  n: number | null
  nQuoted: number | null
  /** 등급이 문면이 아니라 집계에서 온 것. */
  gradeGuessed: boolean
  /** 그 칸에 「민평이 그날 것이 아닌」 종목이 있다. */
  stale: boolean
  /** 맞는 매수 니즈 수. */
  needs: number | null
  ttmLo: number | null
  ttmHi: number | null
  /** 엔진이 낸 종별×등급 중앙값 — **「민평에」를 뺀** 수다(쓸 수 있다). */
  bucketMedBp: number | null
  bucketAdjMedBp: number | null
  cells: (LadderCell | null)[]
  /** 그 행에서 가장 싼 칸의 라벨. 격자가 **굵기로** 집는 자리 — 색을 쓰지 않는다
   *  (「싸다」는 좋/나쁨이 아니다). 값 부른 칸이 없으면 null. */
  cheapestBucket: string | null
}

export type LadderRecon = {
  /** 맞대 본 칸 수. */
  checked: number
  /** 칸 수가 어긋난 자리. **비어 있지 않으면 `TTM_EDGES` 가 엔진과 갈렸다는 뜻이다.** */
  mismatch: { key: string; mine: number; server: number }[]
  /** 엔진 중앙값과 우리 중앙값이 갈린 칸 수 — 「민평에」를 뺀 효과. 0 이면 뺄 게 없었다. */
  medDiffers: number
  /** 견줄 수 있었던 칸(양쪽 다 수가 있는 칸). */
  medComparable: number
}

export type LadderGrid = {
  cols: string[]
  rows: LadderRow[]
  recon: LadderRecon
}

/** 「민평에」가 아닌 오퍼. 중앙값·순위의 모집단은 늘 이것이다. */
function quoted(list: readonly CrOffer[]): CrOffer[] {
  return list.filter((o) => !o.atmp)
}

/**
 * 등급 × 만기 격자.
 *
 * 행 집합·순서·라벨을 **서버에서 받는다** — `buckets`(종별×등급 28행, 엔진의 위험순)와
 * `heat.rows` 의 앞 두 줄(국고채·통안채 기준 행). 실측으로 그 둘이 `heat.cells` 의 110칸을
 * **한 칸도 안 남기고** 덮는다(`|*|` 등급무시 칸 27개 제외). 위험순 계열 상수를 여기 베끼면
 * 엔진이 순서를 바꾸는 날 조용히 갈린다.
 *
 * 칸 값은 **`offers` 에서 다시 센다**(머리말 ★★★). 국고채·통안채 두 기준 행만 엔진 값을
 * 쓴다 — 그 행은 `cr_alive` 가 아니라 `bond_rows(ktb|msb)` 에서 오고 `offers` 에 없다.
 * 그래서 그 행의 중앙값은 엔진의 `(mid − 민평)` 이고 **「민평에」 문제가 없다**(국고 호가는
 * 레벨을 부른다).
 */
export function ladderGrid(v: CrView): LadderGrid {
  const heat = v.heat
  const cols = heat?.buckets?.length ? heat.buckets : TTM_EDGES.map((e) => e[2])
  const cells = heat?.cells ?? {}

  /* 오퍼를 「종별|등급|잔존칸」으로 모은다. 엔진 `heat_cells` 와 같은 문을 쓴다 —
     `cls2 ?? cls ?? '회사채'` · `rt ?? '미상'` · `ttm`·`bpe` 둘 다 있어야. */
  const mine = new Map<string, CrOffer[]>()
  for (const o of v.offers ?? []) {
    if (typeof o.ttm !== 'number' || typeof o.bpe !== 'number') continue
    const b = ttmBucket(o.ttm)
    if (!b) continue
    const cls = o.cls2 ?? o.cls ?? '회사채'
    const key = `${cls}|${o.rt ?? '미상'}|${b}`
    const got = mine.get(key)
    if (got) got.push(o)
    else mine.set(key, [o])
  }

  const rows: LadderRow[] = []

  /** 그 행에서 가장 싼 칸(= `medBp` 최대). 값 부른 칸이 없으면 null. */
  const cheapest = (cs: readonly (LadderCell | null)[]): string | null => {
    let best: LadderCell | null = null
    for (const c of cs) {
      if (!c || c.medBp === null) continue
      if (best === null || (best.medBp ?? 0) < c.medBp) best = c
    }
    return best?.bucket ?? null
  }

  /* ① 기준 두 줄 — 국고채·통안채. 등급 축이 없어 서버가 `미상` 으로 끼워 넣는다. */
  for (const r of (heat?.rows ?? []).slice(0, 2)) {
    const cls = String(r[0] ?? '')
    if (!cls) continue
    const rt = r[1] ?? '미상'
    const baseCells = cols.map((b): LadderCell | null => {
      const c = cells[`${cls}|${rt}|${b}`]
      if (!c || !c.n) return null
      return {
        bucket: b,
        n: c.n ?? 0,
        nQuoted: c.n ?? 0,
        nEst: c.est ?? 0,
        /* 국고 호가는 레벨을 부른다 — 「민평에」가 없으므로 엔진 값이 그대로 맞다. */
        medBp: c.med ?? null,
        bestBp: c.hi ?? null,
        serverMedBp: c.med ?? null,
      }
    })
    rows.push({
      key: `${cls}|${rt}`,
      cls,
      rt,
      label: cls,
      kind: 'base',
      n: v.classes?.find((c) => c.gov && cls.startsWith(c.cls))?.n ?? null,
      nQuoted: null,
      gradeGuessed: false,
      stale: Boolean(heat?.stale),
      needs: null,
      ttmLo: null,
      ttmHi: null,
      bucketMedBp: null,
      bucketAdjMedBp: null,
      cells: baseCells,
      cheapestBucket: cheapest(baseCells),
    })
  }

  /* ② 크레딧 28행 — 순서는 엔진의 위험순 그대로. */
  for (const b of v.buckets ?? []) {
    if (b.gov) continue /* 국고·통안을 고른 응답에서는 등급 자리가 만기 칸이 된다 */
    const crCells = cols.map((bk): LadderCell | null => {
      const key = `${b.cls}|${b.rt}|${bk}`
      const all = mine.get(key) ?? []
      if (!all.length) return null
      const q = quoted(all)
      const vals = q.map(offerValue).filter((x): x is number => x !== null)
      return {
        bucket: bk,
        n: all.length,
        nQuoted: q.length,
        nEst: q.filter((o) => o.lvl === 'est').length,
        medBp: medianHigh(vals),
        bestBp: vals.length ? Math.max(...vals) : null,
        serverMedBp: cells[key]?.med ?? null,
      }
    })
    rows.push({
      key: b.k,
      cls: b.cls,
      rt: b.rt,
      label: `${b.cls} ${b.rt}`,
      kind: 'credit',
      n: b.n,
      nQuoted: b.n - (b.nat ?? 0),
      gradeGuessed: Boolean(b.est),
      stale: Boolean(b.stale),
      needs: b.mb ?? null,
      ttmLo: b.ttm_lo ?? null,
      ttmHi: b.ttm_hi ?? null,
      bucketMedBp: b.bp_med ?? null,
      bucketAdjMedBp: b.bpc_med ?? null,
      cells: crCells,
      cheapestBucket: cheapest(crCells),
    })
  }

  return { cols, rows, recon: ladderRecon(rows, cells) }
}

/**
 * 대사 — 내가 센 칸 수가 엔진이 센 칸 수와 같나.
 *
 * ★이것이 `TTM_EDGES` 를 「베낀 상수」가 아니라 「검사받는 상수」로 만든다. 경계가 갈리면
 *  `mismatch` 가 차고 **화면이 그 말을 한다.** 기준 두 행은 엔진 값을 그대로 쓰므로 뺀다.
 */
export function ladderRecon(
  rows: readonly LadderRow[],
  cells: Record<string, CrHeatCell>,
): LadderRecon {
  const mismatch: { key: string; mine: number; server: number }[] = []
  let checked = 0
  let medDiffers = 0
  let medComparable = 0
  for (const r of rows) {
    if (r.kind !== 'credit') continue
    for (const c of r.cells) {
      if (!c) continue
      checked++
      const server = cells[`${r.cls}|${r.rt}|${c.bucket}`]?.n ?? 0
      if (c.n !== server) mismatch.push({ key: `${r.key}|${c.bucket}`, mine: c.n, server })
      if (c.medBp !== null && c.serverMedBp !== null) {
        medComparable++
        if (Math.abs(c.medBp - c.serverMedBp) > 0.05) medDiffers++
      }
    }
  }
  return { checked, mismatch, medDiffers, medComparable }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 싼 것부터
 * ══════════════════════════════════════════════════════════════════════════════ */

export type CheapRow = {
  id: string
  /** 같은 무리 안 순위 — 1 = 가장 싸다. */
  rank: number | null
  peerN: number | null
  /** 무리 이름. 「계열 잔존칸」이면 **등급을 품은 넓은 무리**다(좁은 쪽이 넷 미만이었다). */
  peerKey: string | null
  /** 그 무리를 커브반영값으로 줄 세웠나. false 면 민평대비로 줄 세웠다. */
  peerAdj: boolean
  /** 무리 중앙값(bp). 레벨이라 색을 입히지 않는다. */
  peerMedBp: number | null
  /** 무리 중앙 대비 저평가(bp). 양수 = 싸다. **좋/나쁨 없음.** */
  devBp: number | null
  name: string
  dealer: string | null
  cls: string | null
  rt: string | null
  /** 등급을 문면에서 읽었나 집계에서 가져왔나. */
  rtSrc: string | null
  ttm: number | null
  maturity: string | null
  bucket: string | null
  /** 민평 대비(bp) — **하루 금리 변화**다. `lib/kbond.ts::dbpOf` 와 같은 양 ⇒ `good='down'`. */
  mmpBp: number | null
  /**
   * 커브 반영 민평대비(bp). 닻이 둘 미만이면 null.
   *
   * ★★**단위가 같아도 `mmpBp` 와 다른 양이다** ⇒ `good='none'`. 엔진이 이 뺄셈을 두고
   * 「빼면 «시장이 움직인 만큼» 이 아니라 «이 종목이 싸졌다» 만 남는다」고 적어 뒀다
   * (`kbond_schema.CurveMove`). 즉 금리 변화가 아니라 **저평가**이고, `dbpOf` 머리말이
   * 「싸다와 섞지 말 것」이라 경고한 바로 그 양이다. 색을 입히면 「싸졌다 = 좋다」라는
   * 없는 판단을 지어낸다.
   */
  adjBp: number | null
  /** 그 잔존에서 뺀 양(bp) — 손으로 되짚는 수. */
  curveMoveBp: number | null
  /** 수량(억). */
  amount: number | null
  amountSrc: string | null
  /** quoted · conv · est. `est` 는 끝전 0.5 **가정** 위에 선 레벨이다. */
  level: string | null
  /** 대사값(우리 환산 − 문면 금리, bp). */
  checkBp: number | null
  /** 맞는 매수 니즈 수. */
  needs: number | null
  /** 나이(초) = 책의 `T` − 도착. */
  ageSec: number | null
}

/**
 * 값 부른 오퍼를 **싼 것부터** 줄 세운다.
 *
 * 자는 `devOf`(무리 중앙 대비)다 — 원값(`bpe`)으로 세우면 **무리가 다른 것끼리 견주게**
 * 된다(캐피탈 A0 의 −12.9 와 특은채 AAA 의 +4.7 은 비교할 수가 없다). 엔진의 알람도
 * 같은 자를 쓴다.
 *
 * ★순위가 없는 오퍼(`pr == null`)는 **뺀다.** 무리가 넷 미만이어서 엔진이 아무 말도 안 한
 *   것이고, 그걸 섞으면 「싸다」의 근거가 행마다 달라진다. 몇 건을 뺐는지는 `ladderFacts`
 *   가 수로 말한다 — 조용히 줄이지 않는다.
 */
export function cheapOffers(v: CrView): CheapRow[] {
  const T = v.T
  const out: CheapRow[] = []
  for (const o of v.offers ?? []) {
    if (typeof o.pr !== 'number') continue
    out.push({
      id: `${o.d ?? ''}|${o.n ?? ''}|${o.t}`,
      rank: o.pr,
      peerN: o.pn ?? null,
      peerKey: o.pk ?? null,
      peerAdj: Boolean(o.padj),
      peerMedBp: o.pmed ?? null,
      devBp: devOf(o),
      name: o.n ?? '',
      dealer: o.d ?? null,
      cls: o.cls ?? null,
      rt: o.rt ?? null,
      rtSrc: o.rt_src ?? null,
      ttm: o.ttm ?? null,
      maturity: o.matd ?? null,
      bucket: ttmBucket(o.ttm),
      mmpBp: o.bpe ?? null,
      adjBp: o.bpc ?? null,
      curveMoveBp: o.cmv ?? null,
      amount: o.a ?? null,
      amountSrc: o.asrc ?? null,
      level: o.lvl ?? null,
      checkBp: o.chk ?? null,
      needs: o.mb ?? null,
      ageSec: typeof o.t === 'number' ? Math.max(0, T - o.t) : null,
    })
  }
  /* 싼 것부터 — 못 잰 것(`null`)은 **뒤로**. 0 으로 보고 섞으면 못 잰 것이 중간에 선다. */
  out.sort((a, b) => {
    if (a.devBp === null && b.devBp === null) return (a.rank ?? 0) - (b.rank ?? 0)
    if (a.devBp === null) return 1
    if (b.devBp === null) return -1
    return b.devBp - a.devBp
  })
  return out
}

export type LadderFacts = {
  /** 살아 있는 크레딧 오퍼 — 책 전부. */
  offers: number
  /** 그중 「민평에」 — 값을 안 부른 것. */
  atMmp: number
  /** 값을 부른 것. */
  quoted: number
  /** 엔진이 순위를 매긴 것 = 싼 것 줄에 서는 행 수. */
  ranked: number
  /** 값은 불렀는데 무리가 넷 미만이어서 순위가 없는 것. */
  noPeer: number
  /** 레벨이 가정(끝전 0.5)인 것. */
  estimated: number
  /** 커브반영값을 가진 것. */
  curveAdjusted: number
  /** 매수 니즈 건수. */
  needs: number
  /** 격자 칸 수(값이 있는 칸). */
  gridCells: number
}

export function ladderFacts(v: CrView, grid: LadderGrid, cheap: readonly CheapRow[]): LadderFacts {
  const offers = v.offers ?? []
  const q = quoted(offers)
  return {
    offers: offers.length,
    atMmp: offers.length - q.length,
    quoted: q.length,
    ranked: cheap.length,
    noPeer: q.filter((o) => typeof o.pr !== 'number').length,
    estimated: offers.filter((o) => o.lvl === 'est').length,
    curveAdjusted: offers.filter((o) => typeof o.bpc === 'number').length,
    needs: (v.needs ?? []).length,
    gridCells: grid.rows.reduce((s, r) => s + r.cells.filter((c) => c !== null).length, 0),
  }
}

/* ★ 이 화면에 `HeadlineStrip`(24px 큰 수 + 방향색 한 칸)을 **안 쓴다.**
 *
 * 그 띠는 「수준 하나 + 그 수준의 변화 하나」가 짝으로 있을 때 서는 것이고, 사다리의 수는
 * 전부 **좋/나쁨이 없는 양**(저평가·건수·순위)이다. 억지로 올리면 세 칸의 변화 자리가 다
 * 가운뎃점이 되어 「자료가 깨졌다」로 읽히고, 색을 채우려면 없는 판단을 지어내야 한다.
 * `cal/auction` 이 같은 까닭으로 `Facts` 띠만 쓴다 — 그 선례를 따른다.
 */

/* ══════════════════════════════════════════════════════════════════════════════
 * 등급 커브 — `public/data/credit_curve.json`
 * ══════════════════════════════════════════════════════════════════════════════ */

export const CURVE_DUMP = 'public/data/credit_curve.json'
export const CURVE_DUMP_SCRIPT = 'scripts/dump_credit_curve.py'

export type CurvePoint = {
  tenor: string
  years: number
  /** 수준(%). ★원천의 `0.000` 은 **「없다」**라 덤프가 `null` 로 바꿔 넘긴다. */
  level: number | null
  /** 국고 대비(bp). 기준(KTB) 행은 null. */
  vsBaseBp: number | null
  d1Bp: number | null
  d5Bp: number | null
  d21Bp: number | null
  vsBaseD1Bp: number | null
  vsBaseD5Bp: number | null
  vsBaseD21Bp: number | null
  /** 전월 마지막 영업일 대비. **행 수가 아니라 달력**이 정한다 — 못 세면 `null`. */
  mtdBp: number | null
  vsBaseMTDBp: number | null
  range1y: { min: number; max: number; avg: number; pct: number | null } | null
  range1yN: number
  /** 3년 창(756행)의 같은 셈. 창이 안 차면 `null` — 0 이 아니다. */
  range3y: { min: number; max: number; avg: number; pct: number | null } | null
  range3yN: number
  /** 국고 대비 **스프레드**의 1년·3년 자리(bp 이력). 기준 줄(국고)은 `null`. */
  spreadRange1y: { min: number; max: number; avg: number; pct: number | null } | null
  spreadRange1yN: number
  spreadRange3y: { min: number; max: number; avg: number; pct: number | null } | null
  spreadRange3yN: number
}

export type CurveType = {
  code: string
  label: string
  /** `creditdts` = 레거시가 쓰는 라벨을 옮겨 적었다 · `ours` = 우리가 적었다. */
  labelSource: string
  isBase: boolean
  pts: CurvePoint[]
  /** 그 종별이 못 재는 테너 — 원천이 0 으로 둔 칸. */
  missingTenors: string[]
}

export type CreditCurveDump = {
  generated: string
  today: string
  asof: string
  base: string
  baseLabel: string
  tenors: { tenor: string; years: number }[]
  /** 지연 넷. `rows` 는 **행 수 지연**에만 뜻이 있고 MTD 는 `null` 이다 —
   *  MTD 는 달력이 정하므로 `from`(무엇 대비인가)이 그 자리를 대신한다. */
  lags: { id: string; rows: number | null; from: string | null }[]
  rangeRows: number
  /** 날짜 축 이력 — **국고 대비 bp**, `series[종별][테너][i]` 가 `dates[i]` 의 값이다
   *  [OWNER 2026-12-02 항목 4 (b)].
   *
   *  ★ **`null` 은 「그 날 못 쟀다」다 — 0 이 아니다.** 원천이 그 테너를 아예 안 주는 줄이
   *    있다(통안 5Y~30Y · 여섯 종의 30Y) ⇒ 선이 **끊기거나 아예 안 선다**. 0 으로 메우면
   *    「스프레드 0bp」라는 그럴듯한 거짓이 된다.
   *  ⚠ **없을 수 있다**(`?`) — 이 블록이 생기기 **전에 뜬 덤프**를 읽는 경우다. 그때는
   *    화면이 그 판 하나만 빈 상태로 접고, 나머지 판은 그대로 산다. */
  hist?: {
    rows: number
    window: number
    unit: string
    base: string
    dates: string[]
    series: Record<string, Record<string, (number | null)[]>>
  }
  types: CurveType[]
  counts: {
    rows: number
    dates: number
    /** **덤프가 싣는** 종별 수 — 오너의 여덟이다. */
    bondTypes: number
    /** **원천에 있는** 종별 수(12). 둘 다 적는 까닭은 「원천도 여덟」로 읽히지 않게. */
    bondTypesInSource: number
    /** 덤프가 **뺀** 종별 코드. 화면이 「무엇을 왜 안 보나」를 이름으로 말한다. */
    droppedTypes: string[]
    tenorCols: number
    zeroCells: number
    totalCells: number
  }
  sources: { id: string; file: string; rows: number | null; range: string | null; note: string }[]
  absent: { id: string; label: string; reason: string }[]
}

export function readCreditCurve(): CreditCurveDump | null {
  const file = path.join(process.env.ARGUS_WEB_DIR ?? process.cwd(), CURVE_DUMP)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as CreditCurveDump
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

/**
 * 그림에 올릴 종별 — **여덟**.
 *
 * ★★ [OWNER 2026-11-03] 「우리가 보는 크레딧은 **국고채 · 통안채 · 공사채 AAA · 산금채 AAA ·
 *   은행채 AAA · 카드채 AA+ · 캐피탈채 AA- · 회사채 AAA** 의 각 테너들만 확인하고 나머지는
 *   별로 관심 없음」(`CLAUDE.md` 「우리가 보는 크레딧 — 여덟」).
 *
 * ⛔ **전 판과 여덟 중 둘이 다르다.** 전 판은 `KTB SPB KDB BD CARD OFB CB1 CB5` 였다 —
 *   **통안채(MSB)가 없고** 대신 **회사채 A(CB5)** 가 있었다. 수(여덟)는 같은데 「등급
 *   사다리 양끝을 보여 주려고」 내가 고른 여덟이었고, 데스크가 보는 여덟이 아니었다.
 *   ⇒ 「수가 맞으면 맞은 것」이 아니다. **무엇을 고르는지는 자료가 아니라 오너가 정한다.**
 * ⇒ 회사채 AA+·AA·AA-·A(CB2~CB5)는 **덤프에서부터 빠진다**(`scripts/dump_credit_curve.py`
 *   의 `KEEP`). 고르개 뒤에 숨기는 것이 아니라 없다 — 오너가 「지워」로 정정했다.
 *   `counts.droppedTypes` 가 **뺀 것을 이름으로** 말하고 화면이 그걸 읽는다.
 *
 * ★ 섹터가 아니라 **섹터+등급이 한 칸**이다 — 「은행채」가 아니라 「은행채 AAA」다.
 * ★ 순서는 **위험 사다리**다(국고 → 통안 → 공사 → 산금 → 은행 → 카드 → 캐피탈 → 회사).
 *   알파벳순이면 BD·CARD·CB1 이 앞에 와 사다리가 안 보인다.
 * ★ 계열색은 `1..8` 순서로 주지 않는다 — `theme.ts::seriesPalette` 가 열하나 중 여덟을
 *   **ΔE 가 가장 먼 조합**으로 골라 배정한다([OWNER] 「이웃이 붙어 선다」).
 */
export const CURVE_CHART_TYPES: readonly string[] = [
  'KTB', 'MSB', 'SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1',
] as const

/** 보드의 기준 테너. 데스크의 크레딧 대화가 3년에서 돈다 — 고른 값이라 적어 둔다. */
export const BOARD_TENOR = '3Y'

export type CurveBoardRow = {
  code: string
  label: string
  labelSource: string
  isBase: boolean
  tenor: string
  level: number | null
  d1Bp: number | null
  d5Bp: number | null
  d21Bp: number | null
  vsBaseBp: number | null
  vsBaseD1Bp: number | null
  vsBaseD21Bp: number | null
  range1y: { min: number; max: number; avg: number; pct: number | null } | null
  range1yN: number
  /** 3년 창(756행)의 같은 셈. 창이 안 차면 `null` — 0 이 아니다. */
  range3y: { min: number; max: number; avg: number; pct: number | null } | null
  range3yN: number
  /** 국고 대비 **스프레드**의 1년·3년 자리(bp 이력). 기준 줄(국고)은 `null`. */
  spreadRange1y: { min: number; max: number; avg: number; pct: number | null } | null
  spreadRange1yN: number
  spreadRange3y: { min: number; max: number; avg: number; pct: number | null } | null
  spreadRange3yN: number
  missingTenors: string[]
}

/** 기준 테너 한 줄씩. 순서는 덤프(= SQL `ORDER BY bond_type`)를 안 쓰고 **위험순**으로 세운다. */
export function curveBoard(d: CreditCurveDump, tenor: string = BOARD_TENOR): CurveBoardRow[] {
  const rank = new Map(CURVE_RISK_ORDER.map((c, i) => [c, i]))
  const rows: CurveBoardRow[] = []
  for (const t of d.types) {
    const p = t.pts.find((x) => x.tenor === tenor)
    if (!p) continue
    rows.push({
      code: t.code,
      label: t.label,
      labelSource: t.labelSource,
      isBase: t.isBase,
      tenor,
      level: p.level,
      d1Bp: p.d1Bp,
      d5Bp: p.d5Bp,
      d21Bp: p.d21Bp,
      vsBaseBp: p.vsBaseBp,
      vsBaseD1Bp: p.vsBaseD1Bp,
      vsBaseD21Bp: p.vsBaseD21Bp,
      range1y: p.range1y,
      range1yN: p.range1yN,
      range3y: p.range3y,
      range3yN: p.range3yN,
      spreadRange1y: p.spreadRange1y,
      spreadRange1yN: p.spreadRange1yN,
      spreadRange3y: p.spreadRange3y,
      spreadRange3yN: p.spreadRange3yN,
      missingTenors: t.missingTenors,
    })
  }
  rows.sort((a, b) => (rank.get(a.code) ?? 99) - (rank.get(b.code) ?? 99))
  return rows
}

/**
 * 위험순. 엔진의 `CLSORD`(무위험 → 특은 → 은행 → 카드 → 캐피탈 → 회사채)와 **같은 뜻**을
 * `bond_type` 코드로 적은 것이다. 국고·통안이 앞에 서고 회사채가 등급순으로 내려간다.
 * ⚠ SQL 의 `ORDER BY bond_type` 은 알파벳순이라 BD·CARD·CB1 이 먼저 와 사다리가 안 보인다.
 */
export const CURVE_RISK_ORDER: readonly string[] = [
  /* [OWNER 2026-11-03] 「지워」 ⇒ `CB2`~`CB5`(회사채 AA+·AA·AA-·A) 넷을 뺐다. 덤프가 애초에
     안 싣기 때문에 이 줄에 남겨 둬도 아무 행에 안 걸리지만, 남겨 두면 다음 사람이 「표에는
     있는데 왜 안 보이나」를 여기서 찾는다 — 두 자리에 적힌 결정은 한 자리가 반드시 낡는다. */
  'KTB', 'MSB', 'SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1',
] as const

/* ⛔ [job3 2026-11-06] 호가 두께(ThicknessRow·thicknessRows·thicknessTreemap·
 * thicknessScatter)를 뺐다 — 유일한 소비자 `quotes/bonds/_Thickness.tsx` 가 kbond
 * 은퇴와 함께 나갔다(`docs/DECISIONS.md` 「은퇴 여덟」). `thicknessScatter` 는 그
 * 전에도 어느 화면에도 안 걸려 있었다(R² 0.024 — `CURVE_SECTION_DIAG.md` §6.4) —
 * 혼자 남겨 두면 `ThicknessRow` 없이는 타입도 안 선다. 글은 git 이력에 있다
 * (이 커밋 직전 — `lib/kbond.ts::BondRow.fa/fb` 를 읽어 비드−오퍼로 두께를 재던 자리). */

export type CurveSeriesOut = { name: string; points: (number | null)[] }

/** 그림 계열. `field` 가 `'level'`(%) 또는 `'vsBaseBp'`(bp) — **섞어서 한 축에 올리지 않는다.** */
export function curveSeries(
  d: CreditCurveDump,
  field: 'level' | 'vsBaseBp',
  tenors: readonly string[],
): CurveSeriesOut[] {
  const out: CurveSeriesOut[] = []
  for (const code of CURVE_CHART_TYPES) {
    const t = d.types.find((x) => x.code === code)
    if (!t) continue
    if (field === 'vsBaseBp' && t.isBase) continue /* 기준은 자기 대비가 0 이라 선이 뜻이 없다 */
    out.push({
      name: field === 'level' ? `${t.label} (%)` : `${t.label} (bp)`,
      points: tenors.map((tn) => t.pts.find((p) => p.tenor === tn)?.[field] ?? null),
    })
  }
  return out
}

/* ══════════════════════════════════════════════════════════════════════════════
 * DTS — 레거시 `/api/lab/creditdts`
 * ══════════════════════════════════════════════════════════════════════════════ */

export type DtsItem = {
  sector: string
  sectorLabel: string
  tenor: string
  years: number
  /** 지금 국고 대비 스프레드(bp). 레벨이다. */
  nowBp: number
  /** 그 계열의 평소(창 안 평균, bp). */
  meanBp: number
  /** 분모로 쓴 스프레드(bp). 바닥(`floorBp`)에 걸리면 `nowBp` 와 달라진다. */
  denomBp: number
  /** 분모가 바닥에 걸렸나. 걸리면 z 가 과장되지 않게 눌린 것이다. */
  floored: boolean
  /** 「평소보다 얼마나 벌어졌나 ÷ 지금 스프레드」. **좋/나쁨 없음** — 싸냐 비싸냐다. */
  z: number
  seriesId: string
  rank: number
}

export type DtsResponse = {
  asof: string
  days: number
  window: number
  floorBp: number
  items: DtsItem[]
  excluded: { sector?: string; tenor?: string; reason?: string }[]
  /** 이 수가 **무엇인지**를 레거시가 글자로 말해 준다. 화면이 그 글자를 그대로 적는다. */
  basis: string
}

/** 순위대로(1 = 가장 벌어진 쪽). 레거시가 이미 `rank` 를 매겨 보내므로 **다시 안 센다.** */
export function dtsByRank(d: DtsResponse): DtsItem[] {
  return [...(d.items ?? [])].sort((a, b) => a.rank - b.rank)
}

/** 섹터 × 테너 격자. 행 집합·순서는 응답에 나온 순서를 그대로 쓴다. */
export function dtsGrid(d: DtsResponse): {
  tenors: string[]
  rows: { sector: string; label: string; cells: (DtsItem | null)[] }[]
} {
  const tenors: string[] = []
  for (const it of d.items ?? []) if (!tenors.includes(it.tenor)) tenors.push(it.tenor)
  const order: string[] = []
  const bySector = new Map<string, DtsItem[]>()
  for (const it of d.items ?? []) {
    if (!bySector.has(it.sector)) {
      bySector.set(it.sector, [])
      order.push(it.sector)
    }
    bySector.get(it.sector)?.push(it)
  }
  return {
    tenors,
    rows: order.map((s) => {
      const list = bySector.get(s) ?? []
      return {
        sector: s,
        label: list[0]?.sectorLabel ?? s,
        cells: tenors.map((tn) => list.find((x) => x.tenor === tn) ?? null),
      }
    }),
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 발행사 — **아직 안 지었다.** 쳐 본 사실만 적는다
 *
 * 화면이 「자료가 어디 있는지는 안다」를 말할 수 있어야 하므로, 추측이 아니라 **실제 응답**을
 * 적는다. 아래 전부 2026-11-02 에 `02_apps/rawdata/.env` 의 `DART_API_KEY`(utf-8-sig 로
 * 읽어야 한다 — BOM 이 있다)로 직접 쳐서 받은 것이다.
 * ══════════════════════════════════════════════════════════════════════════════ */

export type ProbeNote = {
  id: string
  endpoint: string
  /** 필수 인자 — **쳐 보고 알았다.** 응답이 빠진 이름을 글자로 말해 준다. */
  params: string
  /** 그래서 어떻게 됐나. 수까지 적는다. */
  result: string
  /** 열 이름. 못 받았으면 빈 배열(「없다」가 아니라 「못 받았다」). */
  columns: string[]
}

export const ISSUER_PROBES: readonly ProbeNote[] = [
  {
    id: 'bdRs',
    endpoint: 'opendart.fss.or.kr/api/bdRs.json',
    params: 'crtfc_key · corp_code · bgn_de · end_de',
    /* ⚠ **「성공처럼 보이는 실패」가 섞여 있다** — status 만 보면 통과로 읽힌다.
       둘은 000(정상)에 list 0건, 셋은 013(조회된 데이타가 없습니다). */
    result:
      '발행사 5 × 2020-01-01~2026-11-02 — 0행. ' +
      'status 000 에 0건 2(삼성카드·현대캐피탈) · 013 이 3. 발행계획 불가.',
    columns: [],
  },
  {
    id: 'cprndNrdmpBlce',
    endpoint: 'opendart.fss.or.kr/api/cprndNrdmpBlce.json',
    params: 'crtfc_key · corp_code · bsns_year · reprt_code (bgn_de·end_de 가 아니다)',
    /* ★ 금액이 **숫자가 아니라 쉼표가 든 글자**이고 빈 칸은 0 이 아니라 「-」다.
       둘을 섞으면 만기벽에 없는 막대가 선다. */
    result:
      '만기벽 있음. (발행사, 연도, 보고서)마다 3행 — 공모·사모·합계. ' +
      '삼성전자·삼성카드·현대캐피탈·한국전력 2024·2025 × 11011·11014 전부 status 000 · 3행 · ' +
      '신한카드 넷 다 013. 금액은 쉼표 든 글자 · 빈 칸 「-」.',
    columns: [
      'rcept_no', 'corp_cls', 'corp_code', 'corp_name', 'sm', 'remndr_exprtn1',
      'remndr_exprtn2', 'yy1_below', 'yy1_excess_yy2_below', 'yy2_excess_yy3_below',
      'yy3_excess_yy4_below', 'yy4_excess_yy5_below', 'yy5_excess_yy10_below',
      'yy10_excess', 'stlm_dt',
    ],
  },
  {
    id: 'detScritsIsuAcmslt',
    endpoint: 'opendart.fss.or.kr/api/detScritsIsuAcmslt.json',
    params: 'crtfc_key · corp_code · bsns_year · reprt_code',
    /* ⚠ 마지막 행이 총계라 **세면 한 건이 두 번** 들어간다. */
    result:
      '채무증권 발행실적. 삼성전자 2025·11011 — 2행. ' +
      '마지막 행 isu_cmpny = 「합 계」(총계). evl_grad_instt·mngt_cmpny 안에 줄바꿈.',
    columns: [
      'rcept_no', 'corp_cls', 'corp_code', 'corp_name', 'isu_cmpny', 'scrits_knd_nm',
      'isu_mth_nm', 'isu_de', 'facvalu_totamt', 'intrt', 'evl_grad_instt', 'mtd',
      'repy_at', 'mngt_cmpny', 'stlm_dt',
    ],
  },
  {
    id: 'corpCode',
    endpoint: 'opendart.fss.or.kr/api/corpCode.xml',
    params: 'crtfc_key (zip 으로 온다)',
    /* 세 끝점이 전부 `corp_code` 를 요구하므로 **이 사전이 먼저**다. 호가 책의 종목명
       (「엔에이치농협캐피탈223-3」)에서 법인명을 뽑아 붙이는 일이 이 화면의 첫 일이다. */
    result:
      'zip 3,632,941B · CORPCODE.xml 1 · 28,867,377글자 · 법인 119,879건. ' +
      '종목명 → corp_code 사전 미작성.',
    columns: ['corp_code', 'corp_name', 'stock_code', 'modify_date'],
  },
] as const

/** 발행사 화면이 못 그리는 것. 「0」이 아니라 「아직」이라고 말하는 목록이다. */
export const ISSUER_GAPS: readonly { id: string; label: string; reason: string }[] = [
  {
    id: 'corp-code-map',
    label: '종목명 → corp_code 사전',
    reason:
      'OpenDART 세 끝점이 전부 corp_code 를 요구하는데 호가 책은 종목 표시명만 들고 있어요. ' +
      'corpCode.xml 에 법인이 119,879건 있고 그중 어느 것이 이 책의 발행사인지를 붙이는 ' +
      '작업이 먼저예요. kbond 쪽에 kbond_issuer_dict.json 이 있지만 corp_code 가 들어 ' +
      '있는지 아직 안 열어 봤어요.',
  },
  {
    id: 'issuance-plan',
    label: '발행계획',
    reason:
      'bdRs 가 쳐 본 발행사 다섯 전부에서 0행이에요. 둘은 status 000(정상)에 0행이라 ' +
      '배관 문제가 아니라 그 창에 자료가 없는 거예요. 다른 끝점을 찾아야 하고, 찾기 전에 ' +
      '그리면 빈 표가 「발행계획이 없다」로 읽혀요.',
  },
  {
    id: 'rating-change',
    label: '등급 변동',
    reason:
      '세 끝점 어디에도 등급 변동 이력이 없어요. detScritsIsuAcmslt 의 evl_grad_instt 는 ' +
      '발행 당시 등급 한 줄이라 변동을 못 세워요.',
  },
] as const
