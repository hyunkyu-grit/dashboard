import fs from 'node:fs'
import path from 'node:path'
import { UpstreamDown } from '@/lib/api'
import { v2cached } from '@/lib/v2cache'
import {
  MOMENTUM_SLEEVE_FILE,
  MOMENTUM_SLEEVE_HOWTO,
  type MomentumSleeve,
  readMomentumSleeve,
  type SleeveBlendDay,
  type SleeveCell,
  type SleeveLeg,
  type SleevePerfRow,
  type SleeveSignalRow,
  type SleeveTheme,
  sleeveAgeDays,
} from '@/lib/data'
import {
  asofText,
  MR_PLAN_FILE,
  MR_PLAN_HOWTO,
  type MrPlan,
  type MrPlanRow,
  readMrPlan,
} from '@/lib/data'
import {
  bandStatHelpPerRow,
  bandStatLabel,
  bandStatLabelPerRow,
  ENGINE_SIGMA_NOTE,
  sigmaGapPct,
  GOOD,
  type MrBoard,
  type RvAnalysis,
  type ScanIntraday,
  type ScanTa,
  badge,
  byAbsZ,
  byGroup,
  countOrigins,
  heatRow,
  member,
  mrRowToSampleSigma,
  rvEnds,
  rvScatter,
  stalest,
  statusOf,
} from '@/lib/scan'
import {
  FACTOR_HOWTO,
  FACTOR_SOURCE,
  decompFit,
  decompRows,
  dumpStatus,
  readRiskFactor,
  seoulToday,
} from '@/lib/risk'
import {
  MOM_WINDOWS,
  RULE_INDICATORS,
  momentumView,
  mrZSeries,
  readCurveHistMatrix,
  runRule,
  rvExtras,
  trendHistory,
} from '@/lib/data'
import type { Rule, RuleCond, RuleIndicator } from '@/lib/data'

/*  ★ 탭으로 쪼갠 네 화면(`rv`·`carry`·`mr`·`factor`)이 같은 셈을 쓴다 — 그 입구도 여기다.
    (2026-11-09 에 `bars` 가 다섯째로 붙었다 — 캔들과 큰 수 띠가 `ta` 에서 갈라 나왔다.)
    `guards/calc-import.test.ts` 가 「새 파일은 `@/lib/*` 셈을 직접 import 할 수 없다」를
    지키므로, 새 화면은 **이 창구를 지난다**. 여기 적는 것은 `from` 뿐이고 셈은 아니다.
    ⚠ 들여온 이름을 **그대로 다시 내보낸다**(`export { … }` 한 줄). 셈 모듈을 가리키는
      재수출 구문을 따로 쓰면 그 줄이 ratchet 에 한 번 더 세어져 허용량을 넘긴다. */
export {
  GOOD,
  badge,
  bandStatLabel,
  bandStatLabelPerRow,
  bandStatHelpPerRow,
  byAbsZ,
  byGroup,
  countOrigins,
  ENGINE_SIGMA_NOTE,
  heatRow,
  member,
  rvEnds,
  rvScatter,
  sigmaGapPct,
  stalest,
  statusOf,
}

/* 탐색 탭의 **자료 창구** — 서버에서만 돈다.
 *
 * 왜 `lib/scan.ts` 가 아니라 여기인가: 칩 실험실(`ta/ChipLab.tsx`)이 클라이언트 컴포넌트라
 * `lib/scan.ts` 를 브라우저에서도 import 한다. 그 파일에 `node:fs` 가 들어 있으면 번들이
 * 터진다. 그래서 **셈은 `lib/scan.ts`**(순수) · **읽기는 이 파일**(서버)로 갈라 둔다.
 * `lib/macro.ts` 는 한 파일에 둘을 담았는데, 그 탭에는 클라이언트 컴포넌트가 없다.
 *
 * 세 원천이 **서로 다른 방식으로 죽는다.** 그걸 한 모양으로 뭉치지 않는다 —
 * 어디를 고쳐야 하는지가 화면에서 읽혀야 한다:
 *   `scan_ta.json`  덤프를 안 돌렸다 → 돌리는 명령을 화면이 말한다
 *   `:8200`         레거시가 안 선다 → 「원천에 닿지 못했습니다」
 *   `:8301`         kbond 엔진이 안 선다(실측 2026-11-02 연결 0) → 그 패널만 빈다
 */

export const SCAN_TA_SOURCE = 'public/data/scan_ta.json (scripts/dump_scan_ta.py)'
export const SCAN_TA_HOW = 'python scripts/dump_scan_ta.py --write 를 돌리면 생깁니다.'

export function readScanTa(): ScanTa | null {
  const file = path.join(process.cwd(), 'public', 'data', 'scan_ta.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as ScanTa
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

/* ── 실행 기록 — **작업이 돌 때마다 한 바퀴씩 쌓이는 덧쓰기 파일** ──────────────
 *
 * ★★★ 2026-12-02 에 생겼다. 그때까지 「실행 로그 원천이 창고에 하나도 없다」가 Momentum
 *   화면의 `Event Log` 판을 막고 있었다(`docs/rebuild/spec/scan.md` §5 #6 · Q5).
 *   막은 판단은 **옳았다** — 없는 사건을 `generated` 로 흉내 내는 것이 더 나쁘다.
 *   ⇒ 흉내 대신 **원천을 만들었다**: `scripts/dump_scan_ta.py::log_run` 이 한 바퀴 돌
 *     때마다 **그 실행이 아는 사실만** 이 파일에 덧쓴다.
 *
 * ⚠ 이 파일은 `scan_ta.json` 과 **따로** 둔다. 섞으면 작업이 지표 전부를 다시 세는
 *   2~4분짜리 산출물에 **기록이 딸려** 되읽기·대사의 대상이 되고, 기록은 **덧쓰기**라
 *   그 파일의 「같은 바이트면 같은 덤프」 규율과 성질이 다르다.
 */
export const SCAN_TA_RUNS_SOURCE =
  'public/data/scan_ta_runs.json (scripts/dump_scan_ta.py)'
/*  ⚠ **셸 명령을 안 적는다** [OWNER 2026-12-01 15:30] — 「뜨는 법」을 빈 칸에 적는 글이
 *    이 리포에서 한 번 걷혔다(`sleeve/page.tsx` 의 `SCAN_TA_HOW` 가 그렇게 빠졌다).
 *    여기 적는 것은 **사실**(아직 한 줄도 안 적혔다 · 다음에 깨어나는 때)이지 명령이 아니다. */
export const SCAN_TA_RUNS_HOW =
  '작업이 아직 이 기록을 한 줄도 안 적었습니다. 예약은 월~금 08:45 · 16:10 · 22:45 이고 한 바퀴 돌 때마다 한 묶음씩 쌓입니다.'

/** 작업이 적은 한 사건 — 셋 다 작업이 채운다. */
export type RunEvent = { ts: string; tag: string; msg: string }
export type ScanTaRuns = { events: RunEvent[] }

export function readScanTaRuns(): ScanTaRuns | null {
  const file = path.join(process.cwd(), 'public', 'data', 'scan_ta_runs.json')
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8')) as ScanTaRuns
    /* 꼴이 어긋나면 **null** 이다 — 반쪽을 그리면 「기록이 비었다」로 읽힌다. */
    return Array.isArray(d?.events) ? d : null
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

/* 분봉 — 덤프가 **따로** 돈다(`scan_ta` 와 한 파일에 담지 않았다).
 *
 * 까닭 둘: ① 두 덤프의 기준일이 달라질 수 있다(원천 표가 넷이다) — 한 파일에 담으면
 * 화면이 날짜 하나로 묶어 적게 되고 그러면 나머지가 거짓말이 된다(`CLAUDE.md` §덤프는
 * 같은 날이 아니다). ② `scan_ta` 는 지표 30종을 세느라 2~4분을 쓰고 분봉은 안 쓴다 —
 * 섞으면 1분봉 한 줄을 고치려고 지표 전부를 다시 센다. */
export const SCAN_INTRADAY_SOURCE =
  'public/data/scan_intraday.json (scripts/dump_scan_intraday.py)'
export const SCAN_INTRADAY_HOW = 'python scripts/dump_scan_intraday.py --write 를 돌리면 생깁니다.'

export function readScanIntraday(): ScanIntraday | null {
  const file = path.join(process.cwd(), 'public', 'data', 'scan_intraday.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as ScanIntraday
  } catch {
    return null
  }
}

/** 레거시 호출 결과 — **실패를 삼키지 않는다.** 화면이 「모름」을 그려야 하므로. */
export type Upstream<T> = { ok: true; data: T } | { ok: false; down: boolean; detail?: string }

/*  ★★★ **`v2cached` 다 — `v2` 가 아니다** [2026-12-02 레인 SPEED]. 덤프 시각에 떠 둔
 *    응답이 있으면 **파일에서** 읽고, 없으면 그 자리에서 **살아 있는 `:8200`** 으로
 *    떨어진다(`lib/v2cache.ts` 머리말에 까닭과 실측이 있다).
 *  ★ **값이 바뀔 수 없다** — 떠 둔 것은 `:8200` 응답을 글자 그대로 담은 것이고, 없으면
 *    오늘까지의 길 그대로다. 그래서 이 한 글자가 **덤프에 뜬 경로만** 빨라지게 한다
 *    (`mr/strategy`·`momentum/board` 처럼 노브가 붙는 경로는 덤프에 없어 그대로 살아
 *    있는 쪽으로 간다 — 노브 조합마다 떠 두는 것은 캐시가 아니라 **격자**다).
 *  ⚠ 끊기면 **아무것도 빨개지지 않는다**(느려질 뿐). 세는 자리는 `v2_cache/_index.json`
 *    의 `paths` 수와 `_perf/2026-12-02/after.md` 의 TTFB 다. */
async function get<T>(path_: string): Promise<Upstream<T>> {
  try {
    return { ok: true, data: await v2cached<T>(path_) }
  } catch (e) {
    return {
      ok: false,
      down: e instanceof UpstreamDown,
      detail: e instanceof UpstreamDown ? e.message : undefined,
    }
  }
}

/** `/api/rv/analysis` — 크레딧 RV(56칸) · 히트표 · 캐리/롤 후보 · 스왑포인트.
 *  기본 인자(h=6개월 · 52주 창 · 조달 기준금리+10bp)를 **그대로** 쓴다. 우리가 바꾸면
 *  주간 리포트 [RV] 와 다른 수가 되고, 어느 쪽이 맞는지 화면에서는 알 수 없다. */
export function rvAnalysis(): Promise<Upstream<RvAnalysis>> {
  return get<RvAnalysis>('rv/analysis')
}

/** `/api/rv/analysis?h=3` — **같은 라우트를 3개월 보유로 한 번 더** 부른다 [OWNER D1].
 *
 * ★★★ 왜 위의 `rvAnalysis` 를 안 고치나. h 를 바꾸면 `carry`·`roll`·`buffer`·`trMonth` 가
 *   전부 다른 수가 되고, 그 수가 **주간 리포트 [RV]** 에도 실린다(위 함수의 머리말).
 *   화면 하나 때문에 발행된 수를 옮기지 않는다 ⇒ **둘을 따로 부른다.**
 * ★ 바뀌는 것과 안 바뀌는 것: `heat`(z52·스프레드)와 `credit.items` 의 z·pct 는 h 와
 *   **무관**하다. 바뀌는 것은 캐리·롤·버퍼·듀레이션과, 그래서 `maturityHold` 로 빠지는
 *   칸의 수다(실측 h=6 에서 3M·6M 열여섯이 빠지고 **h=3 에서는 3M 여덟**만 빠진다 ⇒
 *   `credit.items` 가 42 → 49).
 * ⚠ 가격 bp 는 `sectors[].candidates[].carryBp + rollBp` 다 — **듀레이션으로 안 나눈 쪽**.
 *   `credit.items.bufferBp` 는 같은 돈을 매도시점 듀레이션으로 나눈 **금리 bp** 라서
 *   짧은 테너에서 네 배로 부푼다(실측 회사채 AAA 9M: 가격 28.2bp ↔ 금리 57.8bp).
 */
export function rvAnalysis3m(): Promise<Upstream<RvAnalysis>> {
  return get<RvAnalysis>(`rv/analysis?h=${RV_CARRY_MONTHS}`)
}

/** 캐리 행렬의 보유 기간(개월) — 화면 글자(`3M 캐리+롤`)와 **같은 수**다. */
export const RV_CARRY_MONTHS = 3

/** `/api/rv/history` 한 칸 — 스프레드 이력과 창 통계(±σ 밴드 재료). */
export type RvHistory = {
  sector: string
  sectorLabel: string
  base: string
  baseLabel: string
  peers: number
  tenor: string
  window: string
  /*  ⚠ 스프레드 열쇠가 **`s`** 다 — `spread` 가 아니다(실측 2026-11-23 페이로드).
      `spread` 는 **창 통계** 쪽의 이름이고(아래) 둘이 다른 것이다. 틀리면 선이
      통째로 안 그려지는데 **그림은 조용히 뜬다**(기준선 다섯만 남는다). */
  points: { t: string; s: number | null; rel: number | null }[]
  spread: { now: number; mean: number; sd: number }
  rel: { now: number; mean: number; sd: number }
}

/** `/api/rv/history?sector=&tenor=&window=` — 고른 칸의 이력.
 *
 * ★★★ **`curve_hist.json` 으로 짓지 않는다.** 거기 본드스왑 칸은 테너 일곱
 *   (6M·9M·1Y·2Y·3Y·5Y·10Y)뿐이라 **3M·1.5Y·2.5Y 가 없다** — 7×8 행렬의 **56칸 중 21칸**이
 *   영영 빈다(`lib/rvextra.ts` 머리말이 그 사실을 적고 있다). 이 라우트는 민평 행렬을
 *   직접 읽어 **여덟 테너 전부**에 1,690점을 준다(실측 2026-11-23 BD × 3M·1.5Y·2.5Y).
 * ★ ±σ 밴드의 재료(`mean`·`sd`)를 **저쪽이 같이 준다** — 화면이 다시 세지 않는다.
 */
export function rvHistory(
  sector: string,
  tenor: string,
  window: '52w' | 'all' = '52w',
): Promise<Upstream<RvHistory>> {
  const q = new URLSearchParams({ sector, tenor, window })
  return get<RvHistory>(`rv/history?${q.toString()}`)
}

/** 테너별 **숏 수단** — `v2 backend/app/rv.py:162 SHORTABLE` 을 옮겨 적은 것.
 *
 * ⚠ 왜 옮겨 적나: 저쪽은 그 표를 `credit.items[].shortVia` 로만 내보내는데 그 목록에는
 *   **듀레이션 0 인 칸이 빠져 있다**(`maturityHold` — h=6 에서 3M·6M, h=3 에서 3M).
 *   행렬은 **56칸 전부**를 그리므로 빠진 칸도 답해야 한다. 값이 갈리면 그 자리가
 *   `scan.test.ts` 에서 빨개진다(저쪽 목록과 대조한다).
 */
const SHORT_VIA: Record<string, string> = {
  '1Y': 'IRS',
  '1.5Y': 'IRS',
  '2Y': 'IRS',
  '3Y': 'IRS·선물',
  '10Y': '선물',
}

/** 그 테너를 숏칠 수단. 없으면 `null` — 「없음」은 화면이 적는다. */
export function shortVia(tenor: string): string | null {
  return SHORT_VIA[tenor] ?? null
}

/* ── MR 한 계열의 이력 ─────────────────────────────────────────────────────── */

/** `/api/mr/history/{id}` 한 점 — 값과 그날의 밴드. */
export type MrHistPoint = { t: string; v: number; ma: number | null; up: number | null; lo: number | null }

export type MrHistory = { id: string; label: string; unit: string; points: MrHistPoint[] }

/** `/api/mr/history/{id}` — 약 1년(260봉)의 값+밴드. 보드와 **같은 창·같은 폭**을 받는다. */
export function mrHistory(id: string, window?: number, k?: number): Promise<Upstream<MrHistory>> {
  const q = new URLSearchParams()
  if (window != null) q.set('window', String(window))
  if (k != null) q.set('k', String(k))
  const qs = q.toString()
  return get<MrHistory>(`mr/history/${id}${qs ? `?${qs}` : ''}`)
}

/** 보드 25줄의 이력을 **한꺼번에** 긷는다 — 줄마다 기다리면 25번 왕복이다.
 *
 * ★ 저쪽은 `(window, k)` 조합마다 페이로드를 **캐시**하므로(`main.py::_mr_payload`)
 *   스물다섯 번이 같은 캐시를 때린다. 실측 2026-11-23: 한 번 160ms.
 * ⚠ 한 줄이 죽어도 나머지는 산다 — 못 받은 줄은 지도에 **안 들어간다**(0 이 아니다).
 */
export async function mrHistories(
  ids: readonly string[],
  window?: number,
  k?: number,
): Promise<Map<string, MrHistory>> {
  const got = await Promise.all(ids.map((id) => mrHistory(id, window, k)))
  const out = new Map<string, MrHistory>()
  got.forEach((r, i) => {
    if (r.ok) out.set(ids[i] as string, r.data)
  })
  return out
}

/** 한 계열의 z 통계 — 어제의 z · 1년 최소·최대 · 반감기. */
export type MrZStats = {
  /** 오늘 z. 보드가 내는 수와 **같은 식**이지만 여기서는 이력으로 다시 센다(대조용). */
  today: number | null
  yesterday: number | null
  min: number | null
  max: number | null
  /** AR(1) 반감기(영업일). 평균회귀가 아닌 창이면 `null`. */
  halfLife: number | null
  n: number
}

/** 밴드에서 z 를 되짚는다 — `σ = (up − ma) / k` 이므로 `z = (v − ma) / σ`.
 *
 * ★ 저쪽이 z 를 봉마다 안 준다(보드는 **오늘** 한 줄만 준다). 밴드는 주므로 되짚을 수
 *   있고, 그 식은 닫혀 있다 — 지어낸 수가 없다.
 * ⚠ 밴드가 없는 봉(룩백 워밍업)은 **건너뛴다**. 0 으로 메우면 최소·최대가 거짓이 된다.
 */
export function mrZStats(points: readonly MrHistPoint[], k: number): MrZStats {
  const zs: number[] = []
  const vs: number[] = []
  for (const p of points) {
    if (p.ma == null || p.up == null) continue
    const sd = (p.up - p.ma) / k
    if (!(sd > 0)) continue
    zs.push((p.v - p.ma) / sd)
    vs.push(p.v)
  }
  const n = zs.length
  return {
    today: n ? (zs[n - 1] as number) : null,
    yesterday: n >= 2 ? (zs[n - 2] as number) : null,
    min: n ? Math.min(...zs) : null,
    max: n ? Math.max(...zs) : null,
    halfLife: halfLifeAr1(vs),
    n,
  }
}

/** AR(1) 반감기 — `v[t] = a + φ·v[t−1]` 의 기울기로 `−ln2 / ln φ`(영업일).
 *
 * ★★★ **창 안을 구르지 않는다.** `lib/mrz.ts::halfLifeRolling` 은 250일 창을 굴리는데
 *   이력이 260봉이라 값이 **열 개**밖에 안 나온다 — 줄마다 한 수를 적는 칸에는 그 꼴이
 *   맞지 않는다. 받은 창 **전체**로 한 번 센다.
 * ⚠ `φ ∉ (0,1)` 이면 `null` 이다 — 그 창은 평균회귀가 아니고, 그때 수를 적으면
 *   「아주 느린 회귀」로 읽힌다(음수 φ 는 진동이고 φ ≥ 1 은 발산이다).
 */
export function halfLifeAr1(v: readonly number[]): number | null {
  if (v.length < 30) return null
  const xs = v.slice(0, -1)
  const ys = v.slice(1)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < xs.length; i++) {
    const dx = (xs[i] as number) - mx
    sxx += dx * dx
    sxy += dx * ((ys[i] as number) - my)
  }
  if (sxx === 0) return null
  const phi = sxy / sxx
  if (!(phi > 0 && phi < 1)) return null
  return -Math.LN2 / Math.log(phi)
}

/** `/api/mr/board` — BSS·퓨처스왑·IRS 커브·플라이 25행의 볼린저 상태.
 *
 *  ★★★ **σ 규약을 여기서 한 번 옮긴다** (DEFS-LOCK D2, 2026-11-12). 저쪽은 모집단
 *  σ(ddof=0)로 z·%B 를 내고 RV 쪽은 표본 σ(ddof=1)라, 같은 글자 `z` 가 두 통계였다
 *  (`EXPLORE_SPEC.md` Step 3 §B). 식과 「안 옮기는 것」 목록은 `lib/scan.ts` §σ 규약 머리에.
 *  ⚠ 창은 응답의 `params.window` 하나다(보드는 전 계열 고정) — 계획면은 줄마다 다르고
 *    그쪽 환산은 `lib/mrplan.ts::readMrPlan` 이 한다.
 *  ⚠ `triggers`·`state` 는 **손대지 않는다** — 엔진이 체결을 판정한 선이다. */
export async function mrBoard(): Promise<Upstream<MrBoard>> {
  const r = await get<MrBoard>('mr/board')
  if (!r.ok) return r
  const w = r.data.params?.window
  if (typeof w !== 'number') return r
  return { ok: true, data: { ...r.data, rows: r.data.rows.map((row) => mrRowToSampleSigma(row, w)) } }
}

/* ── 백테스트 ───────────────────────────────────────────────────────────────── */

/** `/api/mr/strategy` 응답 — 레거시가 **제 손으로 낸** 성적표.
 *
 * ★ `spans[].calmar` 를 **우리가 다시 계산하지 않는다.** 레거시가 이미 내고 있고
 *   (실측: all 구간 0.305 = 연환산 ÷ MDD), 같은 양을 두 자리에서 재면 한 자리는 반드시
 *   낡는다. 캐논 「흡수한 코드의 숫자를 바꾸지 않는다」가 같은 답을 가리킨다. */
export type MrSpan = {
  span: string
  from: string
  to: string
  days: number
  totalPnl: number | null
  maxDrawdown: number | null
  /** 연환산 ÷ MDD. `ktb-macro-ta/refine.py:131` 와 **같은 꼴**이다(그쪽은 bp, 이쪽은 원). */
  calmar: number | null
  sortino: number | null
  martin: number | null
  profitFactor: number | null
  winRate: number | null
  numTrades: number | null
  recoveryDays: number | null
  recovered: boolean
  ddEpisodes: number | null
  /** 손익이 0 이 되는 비용(bp). 지금 규약이 0.5bp 이므로 이 수와 바로 견준다. */
  breakevenCostBp: number | null
  split: Record<string, number> | null
}

export type MrTrade = {
  entryT: string
  exitT: string
  dir: number
  entryZ: number | null
  exitZ: number | null
  entryV: number | null
  exitV: number | null
  dv: number | null
  dvNet: number | null
  pnl: number | null
  why: string
  bars: number | null
}

/** 봉 하나 — 밴드 그림과 누적 손익이 읽는 열만 적는다.
 *
 * ⚠ 응답은 **900KB** 다(실측 2026-11-20 `FUT-KTB3` · 봉 2,667 × 열 24 — 봉마다
 *   `legs[]` 다리별 대사 줄까지 실린다). 이 타입이 그중 **여섯 열만** 적은 것은 읽는
 *   쪽의 계약일 뿐이고, **타입은 런타임에서 아무것도 안 벗긴다** — 그림·표에 객체를
 *   그대로 넘기면 그 24열이 전부 브라우저로 건너간다. ⇒ 부르는 쪽은 **원시 배열로
 *   뽑아서** 넘긴다(`_Rule.tsx` 의 `pts.map((p) => p.v)`). */
export type MrPoint = {
  t: string
  v: number
  /** 롤링 평균과 밴드(배수 = `entryZ`). 룩백 워밍업 구간은 null. */
  ma: number | null
  up: number | null
  lo: number | null
  /** 누적 손익(원) — 표본 끝 미청산 MTM 포함. */
  cum: number
}

export type MrStrategy = {
  id: string
  label: string
  unit: string
  kind: string
  asof: string
  real: boolean
  params: Record<string, number | string | boolean>
  cost: { model: string; bp: number }
  principal: { krw: number | null; pv01: number | null } | null
  gated: { spells: number; days: number }
  dirs: {
    allowed: number[]
    /** 한 방향뿐일 때의 사유. 양방향이면 **null** 이다(실측 `FUT-KTB3`). */
    why: string | null
    blocked: { spells: number; days: number }
    /** 방향의 **이름** — 계열마다 다리가 달라 「롱/숏」으로는 못 적는다(서버가 짓는다). */
    plus: { short: string; legs: string }
    minus: { short: string; legs: string }
  }
  carry: { on: boolean; defn: string; funding: string } | null
  spans: MrSpan[]
  trades: MrTrade[]
  points: MrPoint[]
  /** 손잡이 하나를 옆 칸으로 돌려 본 것. **고르는 표가 아니다**(머리말 ⚠). */
  neighbors: {
    knob: string
    label: string
    suffix: string
    cells: { v: number; totalPnl: number | null; sharpe: number | null; winRate: number | null; numTrades: number | null; current: boolean }[]
  }[]
  diag: {
    exits: { why: string; n: number; wins: number; winRate: number | null; avgBp: number | null; avgBars: number | null }[]
    payoff: Record<string, number | null>
    forward: {
      bars: number
      onSignal: { n: number; meanBp: number | null; hitRate: number | null; medianBp: number | null }
      offSignal: { n: number; meanBp: number | null; hitRate: number | null; medianBp: number | null }
    }
    periods: { from: string; to: string; days: number; totalPnl: number | null; maxDrawdown: number | null; sharpe: number | null }[]
  }
}

/** 비용은 **[OWNER] 규약 그대로** 넘긴다 — 거래 한 번 0.5bp. 레거시 기본값도 0.5 다. */
export const COST_BP = 0.5

/** 규칙 **노브 다섯** — v2 `MrStrategyParams` 의 그 다섯이다 [OWNER 2026-11-20 4단계].
 *
 * ★ 저쪽 계약에는 열하나가 있고(`entryMode`·`timeStop`·`costModel`·`regime`·`countOpen`·
 *   `notional`) **여섯은 안 내보낸다** — 그 다섯 실전 규칙은 v2 가 긴 표본에서 기각해
 *   화면에서 내린 것이고(`src/mr/KnobBar.tsx` 끝 주석: SR 1.60 → 1.01), 기본값이
 *   「전부 꺼짐」이라 **안 보내면 저쪽 기본값이 그대로 선다.** 여기서 다시 세우면
 *   「켜 보면 좋아질까」를 화면이 다시 묻게 된다 — 답은 이미 측정돼 있다.
 * ★ `notional` 은 노브가 아니라 **상수**다(아래). */
export type MrKnobs = {
  lookback: number
  entryZ: number
  exitZ: number
  stopZ: number
  costBp: number
}

/** v2 `MR_STRATEGY_DEFAULTS` 와 **같은 값**이다 — 두 제품이 다른 기본값에서 열리면
 *  같은 계열의 성적이 두 화면에서 갈린다. */
export const MR_KNOBS: MrKnobs = {
  lookback: 60,
  entryZ: 2.0,
  exitZ: 0.5,
  stopZ: 2.5,
  costBp: COST_BP,
}

/** 1bp 움직일 때의 손익(원/bp) — v2 의 「Delta」 칸이고 그 기본값이다.
 *  손익·낙폭이 이 수에 **선형**이라 노브로 열지 않는다(두 화면의 수를 견주려면 같아야 한다). */
export const MR_NOTIONAL = 1_000_000

export function mrStrategy(id: string, k: MrKnobs = MR_KNOBS): Promise<Upstream<MrStrategy>> {
  const q = new URLSearchParams({
    id,
    lookback: String(k.lookback),
    entryZ: String(k.entryZ),
    exitZ: String(k.exitZ),
    stopZ: String(k.stopZ),
    costBp: String(k.costBp),
    notional: String(MR_NOTIONAL),
  })
  return get<MrStrategy>(`mr/strategy?${q.toString()}`)
}

export type MomentumBoard = {
  asof: string
  signal: string
  lookbacks: number[]
  costTicks: number
  tstatCap: number
  trend: {
    tenor: string
    price: number | null
    asof: string
    cells: { lookback: number; signal: number | null; rate: number | null; tstat: number | null }[]
    composite: number | null
    compositeRate: number | null
    holdDays: number | null
    speedAgree: number | null
    speedOf: number | null
    notionalKrw: number | null
  }[]
  macro: {
    asof: string
    themes: { key: string; label: string; sign: number | null; rate: number | null }[]
    sign: number | null
    rate: number | null
    holdDays: number | null
    notionalKrw: Record<string, number> | null
  } | null
}

export function momentumBoard(): Promise<Upstream<MomentumBoard>> {
  return get<MomentumBoard>('momentum/board')
}

/* ⛔ **위 `momentumBoard()` 는 «내려간 북»이다 — 2026-11-10 실측.**
 *
 * `/api/momentum/board` 는 아직 200 을 주고 오늘 날짜도 찍힌다(그래서 죽은 줄 모른다).
 * 그러나 v2 의 화면은 **그걸 안 읽는다** — `src/momentum/api.ts` 가 「2026-09-08 등록용
 * 은퇴한 레거시」라 적어 뒀고, `MomentumPage` 는 `/api/momentum/sleeve` 하나만 읽는다.
 * 두 엔드포인트는 **다른 북**이다:
 *   · `/board`  2026-09-08 등록(선물·합성) — 그 면은 **2026-09-21 에 내려갔다**
 *   · `/sleeve` **IRS 50/50 슬리브** — 2026-09-15 동결 · 09-16부터 채점 · **지금 북**
 * ⇒ 모멘텀 화면은 **아래 슬리브**로 짓는다. `momentumBoard()` 를 쓰면 내려간 북의 수를
 *   오늘 자료처럼 그린다 — 살아 있는 응답이라 아무 검사도 안 울린다.
 *   (지우지 않고 둔다: 판정문이 그 수를 참조하고, 되살릴지는 오너 결정이다.)
 */

/* ── 매크로 모멘텀 슬리브 ──────────────────────────────────────────────────────
 * 노브가 **0 개**라 라이브로 부르지 않고 **덤프**를 읽는다(`dump_momentum_sleeve.py`).
 * 그 판단의 근거는 그 스크립트 머리말에 있다. */
export {
  MOMENTUM_SLEEVE_FILE,
  MOMENTUM_SLEEVE_HOWTO,
  readMomentumSleeve,
  sleeveAgeDays,
}
export type {
  MomentumSleeve,
  SleeveBlendDay,
  SleeveCell,
  SleeveLeg,
  SleevePerfRow,
  SleeveSignalRow,
  SleeveTheme,
}

/* ── MR 계획면 ────────────────────────────────────────────────────────────────
 * 입구는 `lib/data.ts` 다(셈 import ratchet — 새 화면은 셈 모듈을 직접 못 부른다). */
export { asofText, MR_PLAN_FILE, MR_PLAN_HOWTO, readMrPlan }
export type { MrPlan, MrPlanRow }


/*  팩터 분해(PCA) 는 `scan/rv` 의 서버 화면 하나만 쓴다 — 그래도 창구를 지난다.
    [2026-11-06] `risk/loss` 에서 옮겨 온 패널이고, 옮길 때 `@/lib/risk` 직접 import 가
    같이 따라왔다. */
export {
  FACTOR_HOWTO,
  FACTOR_SOURCE,
  decompFit,
  decompRows,
  dumpStatus,
  readRiskFactor,
  mrZSeries,
  readCurveHistMatrix,
  rvExtras,
  momentumView,
  runRule,
  RULE_INDICATORS,
  seoulToday,
  /*  2026-12-02 - 날짜별 추세 판정([OWNER 5.1 · 5.2] 되셈). `momentumView` 와 **같은
      규칙**이고(같은 `sigOf`) 자리만 전 구간이다. 창구를 지나는 까닭은 위와 같다. */
  MOM_WINDOWS,
  trendHistory,
}
export type { Rule, RuleCond, RuleIndicator }
