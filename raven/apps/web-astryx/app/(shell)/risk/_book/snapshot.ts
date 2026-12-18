import {fetchCatalog, v2, yearBefore} from '@/lib/data'

/* **머리줄의 수는 «한 스냅샷»에서 나온다.**
 *
 * ⛔⛔ **머리가 제 안에서 어긋나 있었다 — 2026-11-23 실측.**
 *   화면에 `기준일 2026-11-20 · 상품 106` 이 떴다. 두 수가 서로 다른 자료에서 왔다:
 *   `lastObservation()` 과 `fetchCatalog()` 는 **따로 도는 두 요청**(둘 다 `no-store`)이고,
 *   그 사이에 엔진이 MySQL 을 잃고 엑셀 대체본으로 내려앉았다(상품 281 → 106 ·
 *   기준일 11-20 → 08-19). 각 수는 제 시점에 옳았는데 **같이 적으니 거짓**이었다.
 *
 * ⇒ 여기서 하는 일 셋:
 *   ① 기준일을 `/api/health` 의 `asof` 에서 받는다 — 엔진이 **지금 들고 있는 데이터셋**의
 *     날이다(`market-data/range` 의 `max_date` 와 같은 수이지만 출처가 하나다).
 *   ② 목록을 받은 **뒤에 health 를 한 번 더** 읽어 데이터셋이 그대로인지 본다. 바뀌었으면
 *     **한 번만** 다시 받는다 — 두 번 어긋나면 그건 엔진이 흔들리는 것이고 그 사실을 적는다.
 *   ③ 대체본(`source !== 'sql'`)이면 머리에 **글자로** 적는다 [v2 OWNER 2026-08-11
 *     「엑셀데이터에 연결되어있다고 말은 해줘야 해」]. 숨기면 사람이 어제 수를 오늘로 읽는다.
 *
 * ⚠ 날짜를 **지어내지 않는다** — 못 받으면 `asof: null` 이고 화면이 그 사실을 적는다.
 */

/** `/api/health` 에서 우리가 쓰는 칸만. */
type Health = {
  asof?: string
  source?: string
  rows?: number
  freshness?: {level?: string; ageBusinessDays?: number}
}

export type ScenarioSnapshot = {
  /** 엔진이 들고 있는 데이터셋의 마지막 관측일. 못 받으면 `null`. */
  asof: string | null
  /** `sql` · `sql+xlsx-1d` · `sql+xlsx-day` · `xlsx`. 못 받으면 `null`. */
  source: string | null
  items: Awaited<ReturnType<typeof fetchCatalog>>
  /** 사람 말로 된 실패 하나. 지어내지 않는다. */
  error: string | null
  /** 엔진이 흔들려 두 번 어긋났나 — 그러면 머리의 두 수를 같이 믿으면 안 된다. */
  unstable: boolean
}

async function health(): Promise<Health | null> {
  try {
    return await v2<Health>('health')
  } catch {
    return null
  }
}

/** 기준일 · 상품 목록 · 데이터셋을 **한 번에** 뜬다. */
export async function scenarioSnapshot(): Promise<ScenarioSnapshot> {
  const a = await health()
  let items: ScenarioSnapshot['items'] = []
  let error: string | null = null
  try {
    items = await fetchCatalog()
  } catch {
    error = '엔진에 닿지 못했다 - 그 서버가 떠 있어야 이 화면이 실행된다.'
  }
  const b = await health()
  let unstable = false
  if (a && b && (a.asof !== b.asof || a.source !== b.source)) {
    //   데이터셋이 목록을 받는 사이에 바뀌었다 — **한 번만** 다시 받는다.
    unstable = true
    try {
      items = await fetchCatalog()
    } catch {
      error ??= '엔진에 닿지 못했다 - 그 서버가 떠 있어야 이 화면이 실행된다.'
    }
  }
  const now = b ?? a
  if (!error && items.length === 0) error = '상품 목록이 비어 있어요.'
  if (!error && !now?.asof) {
    error = '시세의 마지막 관측일을 못 받았어요 - 날짜가 오늘이 되면 엔진이 거절해요.'
  }
  return {asof: now?.asof ?? null, source: now?.source ?? null, items, error, unstable}
}

/** 머리줄의 데이터셋 한 칸. `sql` 이면 **아무 말도 안 한다**(정상이 기본이다). */
export function datasetLine(s: ScenarioSnapshot): string | null {
  if (!s.source || s.source === 'sql') return null
  const day = s.asof ? s.asof.slice(5) : '?'
  return `데이터: 대체본 - 기준일 ${day}`
}

/* ── 진입일 기본값 ───────────────────────────────────────────────────────────
 *
 * ⛔ **갈래를 가르지 않는다 — 2026-11-23.** 앞 판은 채권만 1년 전이고 스왑은 기준일
 *   당일이었다(v2 `book.ts::defaultEntry` 의 규칙 그대로). 그러면 화면을 열고 처음
 *   누르는 「돌린다」가 **`2026-11-20 ~ 2026-11-20`** 한 점짜리 백테스트를 내고 분해
 *   표의 모든 칸이 0 이 된다(실측). 첫 화면이 0 이면 사람은 제품이 고장난 줄 안다.
 * ⇒ **전 갈래 1년 전**이다. 과거를 보는 화면의 기본은 과거여야 한다.
 */
export function entryDefaults(asof: string): {bond: string; other: string} {
  const y = yearBefore(asof)
  return {bond: y, other: y}
}
