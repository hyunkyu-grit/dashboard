/* Scenario 섹션의 **북 하나** — 백테스트와 시뮬레이션이 **같은 줄**을 쓴다.
 *
 * [OWNER] 「백테스트와 시뮬레이션만 남기고 북 입력을 공유」.
 *
 * ── 왜 한 자리인가 ──────────────────────────────────────────────────────────
 * v2 는 두 벌을 들고 있다 — `src/lib/api.ts::PositionInput`(진입일·청산일 있음)과
 * `src/sim/scenario.ts::SimRow`(없음, 대신 다리별 금리 덮어쓰기 있음). 그래서 같은
 * 북을 두 탭에서 두 번 적어야 했다. 두 엔진이 **같은 상품 id 와 같은 다리 기계**
 * (`backtest._build_legs`)를 쓰는데 입력만 둘인 것이 그 중복의 전부였다
 * (`SCENARIO_SPEC.md` Q8 의 그 표).
 *
 * ⇒ 줄은 하나이고, **탭마다 쓰는 칸이 다르다**:
 *     공통      상품 · 방향 · 명목(억)
 *     백테스트  진입일 · 청산일(비우면 끝까지)
 *     시뮬      헤지 후보 · 다리별 금리 덮어쓰기
 *   안 쓰는 칸은 **지우지 않는다** — 탭을 옮겨도 적어 둔 것이 남아야 북 하나다.
 *
 * 이 파일은 순수하다(fetch·DOM 없음).
 */

import { BOOKABLE_KINDS, encodePositions } from '@/lib/booktest'

/** 한 북에 담을 수 있는 줄 수 — v2 `MAX_POSITIONS` 와 같은 수·같은 근거. */
export const MAX_LINES = 12

/** 억원 → 원. */
export const EOK = 100_000_000

export type ScenarioRow = {
  key: number
  /** 상품 id — 카탈로그가 주는 엔진 어휘 그대로(`3Y` · `3Y-10Y` · `CB:KTB:3Y` · `FUT:3Y`). */
  id: string
  /** `+1` 은 **그 상품의 호가값을 롱**(스왑 아웃라이트에서는 페이) — `lib/simbody`. */
  direction: 1 | -1
  /** 억원. 전선에는 **원**으로 나간다. */
  eok: number
  /** 백테스트 전용 — 진입일 `YYYY-MM-DD`. */
  entry: string
  /** 백테스트 전용 — 청산일. 비우면 끝까지 들고 간다. */
  exit: string
  /** 시뮬 전용 — **헤지 후보**. 결과 행렬이 「헤지 후 합계」를 이 꼬리로 가른다. */
  hedge: boolean
  /** 시뮬 전용 — 다리별 고정금리 덮어쓰기(%). 열쇠는 다리 id(`3Y-10Y#0`). */
  rateOverrides: Record<string, number>
}

let seq = 0
export function newRow(id: string, entry: string): ScenarioRow {
  seq += 1
  return {
    key: seq,
    id,
    direction: 1,
    eok: 100,
    entry,
    exit: '',
    hedge: false,
    rateOverrides: {},
  }
}

/* ── 진입일 기본값 ───────────────────────────────────────────────────────────
 *
 * ★ **갈래마다 다르다** — v2 `book.ts::defaultEntry` 의 규칙이다: 채권 줄은 **1년 전**,
 *   나머지는 **당일**. 채권은 캐리가 쌓여야 읽히는 화면이라 며칠짜리 창은 늘 「거의 0」을
 *   보이고(v1 `CashBondWindow` 의 같은 규칙), 스왑은 당일에 치는 것이 기본이다.
 * ⛔ 2026-11-16 까지 Argus 는 **전 갈래에 1년 전**을 넣고 있었다 — 스왑 줄의 기본 창이
 *   저쪽과 1년 달랐고, 그래서 같은 상품이 두 제품에서 다른 수로 떴다.
 */
export type EntryDefaults = { bond: string; other: string }

export function entryFor(kind: string, d: EntryDefaults): string {
  return kind === 'cashbond' || kind === 'assetswap' ? d.bond : d.other
}

/** 백테스트가 돌릴 수 있는 줄 — 진입일이 **있어야** 한다.
 *  (채권의 매수만·양수만 규칙은 `lib/booktest::runnable` 이 지고 있다.) */
export function runnableForBacktest(
  rows: readonly ScenarioRow[],
  kindOf: (id: string) => string,
): ScenarioRow[] {
  return rows.filter((r) => {
    if (!r.id || !r.entry || !(r.eok > 0)) return false
    const k = kindOf(r.id)
    if (!BOOKABLE_KINDS.has(k)) return false
    if ((k === 'cashbond' || k === 'assetswap') && r.direction !== 1) return false
    return true
  })
}

/** 시뮬이 담을 수 있는 갈래 — 백테스트보다 **하나 많다**.
 *
 * ★ 포워드를 거부하는 것은 **백테스트 엔진뿐**이다(실측 2026-11-16:
 *   `GET /api/backtest?positions=1Yx1Y,…` → 422 `unknown instrument`,
 *   `POST /api/instruments/expand` + `/api/simulate` → 200). v2 의 시뮬 고르개도
 *   여덟 갈래를 다 보인다(`KIND_ORDER`). 북을 한 자리로 모을 때 백테스트의 거르개를
 *   같이 물려 **포워드 9개가 시뮬에서 사라져 있었다.** */
export const SIM_KINDS = new Set([...BOOKABLE_KINDS, 'forward'])

/** 시뮬이 돌릴 수 있는 줄 — **진입일을 안 본다**(시뮬은 기준일에 새로 치는 북이다). */
export function runnableForSim(
  rows: readonly ScenarioRow[],
  kindOf: (id: string) => string,
): ScenarioRow[] {
  return rows.filter((r) => {
    if (!r.id || !(r.eok > 0)) return false
    const k = kindOf(r.id)
    if (!SIM_KINDS.has(k)) return false
    if ((k === 'cashbond' || k === 'assetswap') && r.direction !== 1) return false
    return true
  })
}

/** 백테스트 전선 문자열 — 인코딩은 `lib/booktest` 하나다(두 번째 판본 금지). */
export function encodeBook(rows: readonly ScenarioRow[]): string {
  return encodePositions(
    rows.map((r) => ({
      key: r.key,
      id: r.id,
      direction: r.direction,
      eok: r.eok,
      entry: r.entry,
      exit: r.exit,
    })),
  )
}

/**
 * **URL 의 북을 줄들로** — `encodeBook` 의 역이다.
 *
 * ★ v2 가 북을 질의 문자열로 둔 까닭이 「붙여넣어 남에게 보낼 수 있다」였다
 *   (`main.py:612-615`). Argus 는 그 글자를 **받기만** 하고 있었는데, 받아서 **열 수**
 *   있으면 같은 성질이 화면에도 생긴다 — 열두 줄 북을 고르개로 열두 번 찍지 않고
 *   주소 한 줄로 연다(스크린샷·재현·동료에게 보내기가 전부 이 하나로 해결된다).
 *
 * 글자는 엔진의 그 꼴이다: `id,방향,명목원,진입일[,청산일]` 을 `;` 로 이은 것.
 * ⚠ **못 읽는 줄은 버린다**(지어내지 않는다). 전부 못 읽으면 빈 배열이고 화면은
 *   제 기본 북을 세운다.
 */
export function decodeBook(wire: string): ScenarioRow[] {
  const out: ScenarioRow[] = []
  for (const raw of wire.split(';')) {
    const part = raw.trim()
    if (!part) continue
    const f = part.split(',')
    if (f.length < 4 || f.length > 5) continue
    const [id, dir, won, entry, exit] = f
    const eok = Number(won) / EOK
    if (!id || !Number.isFinite(eok) || !(eok > 0)) continue
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry ?? '')) continue
    out.push({
      ...newRow(id, entry as string),
      direction: Number(dir) === -1 ? -1 : 1,
      eok,
      exit: exit && /^\d{4}-\d{2}-\d{2}$/.test(exit) ? exit : '',
    })
    if (out.length >= MAX_LINES) break
  }
  return out
}

/* ── DV01 과 다리 명목 ──────────────────────────────────────────────────────
 *
 * ⛔⛔⛔ **실행 전에는 총 DV01 을 적지 않는다 — 2026-11-23, 둘째 판.**
 *
 *   첫 판은 `/api/dv01/{id}` 로 **기준일 커브** 추정을 적고 「실행 전 추정」이라 이름표를
 *   달았다. 그래도 한 칸에 두 수가 선다: 실행 전 1,669.67, 실행 후 1,728.68(2Y-10Y 100억).
 *   [OWNER] 「총 DV01 pre-run must equal post-run … no as-of-curve estimate anywhere」.
 *
 *   ★ 그래서 **엔진에 진입일 커브의 DV01 이 있나**를 먼저 쟀다:
 *     · `GET /api/dv01/{id}` — 질의 인자가 **없다**(`main.py:592`). `_curves["now"]`
 *       로 미리 구운 표를 되읽을 뿐이라 날짜를 못 준다.
 *     · `POST /api/instruments/expand` — `baseDate` 를 **받는다**. 다리의 `notional` 은
 *       엔진의 `_build_legs` 가 **진입일 커브에서 안 깎고** 푼 그 수다(실측 2026-11-23:
 *       2Y-10Y 100억 @2025-11-11 → 2Y 44,516,767,204.04 = 체결 명목과 **같다**).
 *       그때는 `pvbp` 와 `duration` 이 **둘 다 `0.0` 플레이스홀더**였다
 *       (`instruments.py:559-560` · 머리 주석 「여기서 계산하면 진실이 둘이 된다」).
 *       ★ **`pvbp` 는 2026-11-24 에 채워졌다**(v2 `e18a0617`) — `_build_legs` 의
 *         `leg.dv01` 을 **그대로** 싣는 것이라 새 셈이 아니다. 그래서 아래 결론
 *         (「총 DV01 은 실행 뒤에만」)은 **뒤집혔고** 실행 전 칸이 체결과 같은 수를
 *         적는다. `duration` 은 **여전히 0.0** 이고, 이 리포는 그 칸을 **아무
 *         화면에도 안 쓴다**(실측 2026-11-24: `ExpandLeg` 에 그 필드 자체가 없다).
 *     · 다른 입구 없음. 연금계수를 진입일 커브에서 얻으려면 화면이 부트스트랩을 다시
 *       해야 하고, 그건 「화면은 셈하지 않는다」를 깬다.
 *   ⇒ **총 DV01 은 실행 뒤에만 적는다.** 실행 전 칸은 「실행 후 확정」이고 수가 없다.
 *     없는 수를 비슷한 수로 메우지 않는다 — 그게 두 수가 생긴 까닭이었다.
 *
 * ★ **다리 명목은 실행 전에도 적는다**(1h) — 그건 `expand` 가 **진입일 커브에서** 주는
 *   정확한 수이지 추정이 아니다. 오히려 첫 판(기준일 커브)보다 맞다.
 */

/** `POST /api/v2/instruments/expand` 가 돌려주는 다리 한 줄 — 쓰는 칸만. */
export type ExpandLeg = {
  id: string
  tenor: string
  notional: number
  /** `+1` 이 고정 수취다(`instruments.py::_leg_row`). */
  direction: number
  /**
   * 그 다리의 **DV01(원/bp)**, `baseDate` 커브에서 잰 것.
   *
   * ★ 2026-11-24 에 v2 가 채우기 시작했다(`instruments.py::_leg_row`) — 전에는
   *   `0.0` 플레이스홀더였고, 그래서 화면이 실행 전 칸을 비워 두고 있었다. 지금은
   *   **백테스트가 체결하는 그 수**다(둘 다 `_build_legs` 의 `leg.dv01`에서 나온다).
   *   실측 2026-11-24 · 진입일 2025-11-11 · 북 a~e 열넷: 최대 차 **0.0002 만원/bp**.
   * ⚠ 옛 백엔드는 여전히 `0` 을 준다 — 0 이면 **안 적는다**(틀린 수보다 없는 수).
   */
  pvbp?: number
}

/** 다리 하나의 명목(원). 중립 가중을 **푼 뒤**의 수다. */
export type LegSize = { tenor: string; notionalWon: number }

/**
 * `expand` 의 다리들 → 북 표가 적을 명목. 명목은 **선형**이라 한 번 받아 두고 비율로
 * 늘린다(같은 상품·같은 진입일이면 요청이 하나다).
 *
 * @param atWon `expand` 를 부를 때 쓴 기준 명목(원)
 * @param wantWon 사용자가 친 명목(원)
 */
export function legNotionals(
  legs: readonly ExpandLeg[] | null,
  atWon: number,
  wantWon: number,
): LegSize[] {
  if (!legs || legs.length < 2 || !(atWon > 0)) return []
  const k = wantWon / atWon
  return legs.map((l) => ({ tenor: l.tenor, notionalWon: l.notional * k }))
}

/**
 * 그 줄의 **총 DV01**(원/bp) — `expand` 가 준 다리 DV01 의 절댓값 합.
 *
 * 엔진이 안 채웠으면(옛 백엔드) `null` 이다 — 0 은 「DV01 이 없다」가 아니다.
 */
export function expandGrossDv01Won(
  legs: readonly ExpandLeg[] | null,
  atWon: number,
  wantWon: number,
): number | null {
  if (!legs || legs.length === 0 || !(atWon > 0)) return null
  const have = legs.some((l) => (l.pvbp ?? 0) !== 0)
  if (!have) return null
  const k = wantWon / atWon
  return legs.reduce((s, l) => s + Math.abs((l.pvbp ?? 0) * k), 0)
}

/**
 * 그 줄의 **순 DV01**(원/bp, 부호 있음).
 *
 * ⚠ 부호가 뒤집힌다 — `expand` 의 `direction: +1` 은 **고정 수취**(금리 숏)이고
 *   백테스트의 `side: 'pay'`(금리 롱)가 양수다(`instruments.py` 머리의 `_LEG_TO_SWAP`).
 */
export function expandNetDv01Won(
  legs: readonly ExpandLeg[] | null,
  atWon: number,
  wantWon: number,
): number | null {
  if (!legs || legs.length === 0 || !(atWon > 0)) return null
  const have = legs.some((l) => (l.pvbp ?? 0) !== 0)
  if (!have) return null
  const k = wantWon / atWon
  return legs.reduce((s, l) => s + (l.direction < 0 ? 1 : -1) * (l.pvbp ?? 0) * k, 0)
}

/** 「중립」이라 불러도 되나 — 순 DV01 이 **0.01 만원/bp 안**일 때만. */
export const NEUTRAL_EPS_WON = 100
export function isNeutral(netWon: number | null): boolean {
  return netWon != null && Math.abs(netWon) <= NEUTRAL_EPS_WON
}

/* ── 표가 패널을 넘지 않는가 ─────────────────────────────────────────────────
 *
 * ⛔⛔ **「최소폭을 다 더하면 된다」가 틀렸다 — 2026-11-23, 맞춤 자가 잡았다.**
 *   Astryx `Table` 은 비례 열을 **가장 쪼들리는 열에 맞춰** 늘린다
 *   (`columnUtils.ts::planColumnSpace`):
 *
 *       표 최소폭 = Σ고정 + max_k( 최소폭_k × Σ비중 / 비중_k )
 *
 *   실측: 상품 `proportional(1, {minWidth:180})` · 방향 `proportional(0.4, {minWidth:120})`
 *   에서 방향이 `120 × 1.4 / 0.4 = 420` 을 요구해 상품이 **300px** 로 섰다
 *   (내가 센 180 이 아니다). 그래서 표가 1,184 가 되고 패널 1,122 를 **62px 넘었다**.
 *   ⇒ ★ **비중이 작은 열에 큰 최소폭을 주면 표 전체가 커진다.** 돈 열은 비중을 **같게**
 *     두는 것이 안전하다.
 *
 * ★ 이 수를 두 자리에 적지 않으려고 폭을 **여기서** 들고, 화면은 읽기만 한다. 시험이
 *   같은 상수를 재므로 열을 늘리다 넘기면 **브라우저 없이도** 빨개진다.
 */
export type ColSpec = {key: string; px?: number; p?: number; min?: number}

/**
 * **대사표의 열 틀** — 날짜 · (다리) · 구분 · 테너 N · Σ추정 · 잔차 · 평가.
 *
 * ⚠ 스무 칸이고 **전부 고정 px** 이다. 비례(`proportional`) 열로 두니 표가 제 그릇
 *   대신 **그 위 상자**를 재서 `width: 1602px` 로 깔렸고(자리는 1,578px — 몸통
 *   1,602 − 물받이 12+12) 12px 이 가로로 굴렀다. 열 최소를 깎아도 안 움직였다 —
 *   표의 최소는 1,292px 라 **구속이 아니었다**. `max-width:100%` 도 안 먹었다.
 *   ⇒ px 로 못 박으면 표가 **늘어날 수 없다**. 합이 곧 표 폭이고 시험이 그걸 잰다
 *   (`lib/scenariofit.test.ts`). 15테너 = 96+72+15×72+3×90 = **1,518px**.
 * ⬜ 1440×810 의 1,122px 에는 **안 든다**(테너 열다섯을 다 세우는 v2 꼴의 대가다 —
 *   v2 자신도 그 자리에 가로 스크롤바를 둔다: `ReconStack.tsx` 「넘치는 폭은 보이는
 *   스크롤바가 받는다」[v1 OWNER 2026-08-12]). 1440 은 보조 창이고, 그 창의 넘침은
 *   공유 단계 목록에 적혀 있다.
 */
export function reconCols(tenors: number, hasLeg: boolean): ColSpec[] {
  return [
    {key: 'date', px: 96},
    ...(hasLeg ? [{key: 'leg', px: 72}] : []),
    {key: 'metric', px: 72},
    ...Array.from({length: tenors}, (_, i) => ({key: `t${i}`, px: 72})),
    {key: 'estTotal', px: 90},
    {key: 'residual', px: 90},
    {key: 'valuation', px: 90},
  ]
}

/** 조밀 표 한 칸의 좌우 여백 — `tableMinWidth` 의 `pad`. 실측 2026-11-25. */
export const CELL_PAD = 12

/** 패널 몸통의 좌우 물받이 — 표가 실제로 쓸 수 있는 폭은 그만큼 좁다(실측 12+12). */
export const PANEL_PAD = 24

/**
 * 그 열 묶음이 서는 **최소 표 너비**(px) — Astryx 의 규칙 그대로.
 *
 * ⚠ `pad` 는 **칸의 좌우 여백**이다. Astryx 는 `minWidth` 에 그것을 **더해서** 자리를
 *   잡는다 — 실측 2026-11-25(대사표 20칸): 내가 센 1,362 과 브라우저의 1,590 이
 *   어긋났고, 두 개의 서로 다른 구속 열에서 역산한 값이 **둘 다 12.1~12.4** 였다.
 *   조밀(`density="compact"`) 표의 값이고, 안 주면 0 이라 기존 자들은 그대로다.
 */
export function tableMinWidth(cols: readonly ColSpec[], pad = 0): number {
  let px = 0
  let sumP = 0
  const flex: {p: number; min: number}[] = []
  for (const c of cols) {
    if (c.px != null) {
      px += c.px
      continue
    }
    const p = c.p ?? 1
    sumP += p
    flex.push({p, min: (c.min ?? 60) + pad})
  }
  let space = 0
  for (const f of flex) space = Math.max(space, (f.min * sumP) / f.p)
  return px + space
}

/** 1440 과 1920 에서 본문이 내주는 **패널 안쪽 너비**(실측 2026-11-23). */
export const PANEL_INNER = {
  /** 걸음 본문을 통째로 쓰는 패널. */
  full1440: 1122,
  full1920: 1602,
  /** 오른쪽 곁칸(420) · 시나리오 곁칸(468) 안쪽. */
  side420: 396,
  side468: 466,
} as const

/** 북 표의 열 — `_book/BookPanel.tsx` 가 이 수를 쓴다. */
export const BOOK_COLS: readonly ColSpec[] = [
  {key: 'id', p: 1, min: 250},
  {key: 'direction', p: 0.5, min: 125},
  {key: 'eok', px: 104},
  {key: 'dv01', px: 144},
  {key: 'entry', px: 196},
  {key: 'exit', px: 196},
  {key: 'drop', px: 72},
]

/** 시나리오 표의 열 — `sim/_Tables.tsx`. 곁칸(466) 안에 서야 한다. */
export const CASE_COLS: readonly ColSpec[] = [
  {key: 'on', px: 48},
  {key: 'label', p: 1, min: 84},
  {key: 'shockBp', p: 0.8, min: 68},
  {key: 'spread1y', p: 0.6, min: 50},
  {key: 'spread10y', p: 0.6, min: 50},
  {key: 'events', p: 0.6, min: 50},
  //  ★ 88 이다 — 「편집 중」(네 글자)이 72px 에서 **「편...」으로 잘렸다**(실측 2026-11-23,
  //    시나리오 첫 줄). 이 리포는 말줄임을 금지하므로 칸을 넓힌다.
  {key: 'edit', px: 88},
]

/** 낙폭 구간 표 — 곁칸(396) 안. 날짜는 `MM-DD` 다(해는 패널 머리가 적는다). */
export const DD_COLS: readonly ColSpec[] = [
  {key: 'peak', p: 1, min: 64},
  {key: 'trough', p: 1, min: 64},
  {key: 'recovery', p: 1, min: 64},
  {key: 'depth', p: 1.2, min: 88},
  {key: 'days', p: 0.8, min: 56},
]

/** 줄별 분해 표 — 돈 열이 **같은 비중**이라야 가장 쪼들리는 열이 표를 안 밀어낸다. */
export const PNL_NAME_COL: ColSpec = {key: 'name', p: 1.8, min: 150}
export const PNL_MONEY_COL = {p: 1, min: 86} as const
/** 가장 많이 설 때 — 캐리·조달·롤다운·풀투파·금리·평행·기울기·개시·합계·낙폭 **열**. */
export const PNL_MAX_MONEY_COLS = 10
