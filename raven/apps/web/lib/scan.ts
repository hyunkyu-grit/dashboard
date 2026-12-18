/* 탐색 탭(RV · 기술지표 · 스크리너)의 셈과 거울 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. `lib/macro.ts` 가 매크로 탭에 하는 일을 이 파일이
 * 탐색 탭에 한다. 다만 **`node:fs` 를 두지 않는다** — 칩 실험실이 클라이언트 컴포넌트라
 * 같은 함수를 브라우저에서도 불러야 하고, `node:fs` 가 든 모듈을 클라이언트가 import 하면
 * 번들이 터진다. 그래서 파일 읽기는 `app/(shell)/scan/_data.ts` 가 맡는다
 * (`lib/kbond.ts` 가 서버·브라우저 한 벌로 서 있는 것과 같은 배치다).
 *
 * ── 이 탭에서 좋/나쁨 색을 거의 안 쓰는 까닭 ───────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」를 뜻한다. 그런데 이 탭의 수는 대부분
 * **「싸냐 비싸냐」(z·%B·백분위·저평가) 아니면 「성적이 어땠나」(적중률·Calmar·샤프·t)** 다.
 * 둘 다 좋/나쁨이 아니다 — 그게 좋은지는 **포지션을 알아야** 말할 수 있고 우리는 포지션을
 * 모른다. ⇒ 이 탭의 기본은 `'none'` 이고, 색이 서는 칸은 둘뿐이다:
 *   · 선물 내재수익률의 변화 → `'down'` (금리가 내리면 채권 강세라 좋다)
 *   · 선물 가격의 변화       → `'up'`
 *
 * ── 칩 실험실이 「판정」이 아닌 까닭 ────────────────────────────────────────────
 * 트레이더가 칩을 쌓아 즉시 보는 수는 **전표본 탐색**이다. 사전등록 레인의 판정이 아니다.
 * 그래서 이 파일은 셋을 강제한다:
 *   ① **겹치지 않는 창** — h 일마다 한 번만 표본을 뽑는다(`ta_classic.evaluate` 의 `[::h]`).
 *      매일 뽑으면 h=60 에서 독립관측 3개가 「거래 9건·적중 100%」로 보인다.
 *   ② **독립관측 20 미만은 수를 내지 않는다**(`ta_classic.MIN_INDEP`) — `null` 로 둔다.
 *   ③ **부호를 자료에서 고르지 않는다** — 방향은 부르는 쪽(트레이더)이 넘긴다.
 *      자료에서 고르면 그 순간 표본 안을 들여다본 것이고, 화면이 그걸 성과처럼 보인다.
 *
 * ── 비용·Calmar [OWNER] ────────────────────────────────────────────────────────
 * 비용은 **거래 한 번 0.5bp · 왕복 1bp**, 다리가 아니라 거래 단위. 두 판이 각자 제 규약을
 * 쓴다 — 보유 판은 `0.5 × |Δpos|`(`backtest.py`), 거래당 판은 왕복 1bp 한 번(`ta_classic`).
 * Calmar = 연환산bp ÷ MDD bp, MDD 하한 1bp(`refine.py:131`).
 * ★ `refine.py` §② 가 못 박아 둔 것: **Calmar 는 평가에 쓰고 선택에는 쓰지 않는다.**
 *   MDD 가 분모라 낙폭이 운 좋게 작았던 후보가 1등이 된다. 그래서 이 파일은 Calmar 로
 *   **정렬하는 함수를 두지 않는다** — 성적표 칸으로만 넘긴다.
 */

import type { Good } from '@/lib/format'
import type { ScreenStatus } from '@/lib/ia'
import { DIRECTION, asGood } from '@/lib/registry'

/* ══ 좋/나쁨 지도 ════════════════════════════════════════════════════════════
 * 화면마다 고르면 같은 양이 화면마다 다른 색이 된다. 여기 한 곳에 둔다.
 */
/* ══ 좋/나쁨 지도 — **레지스트리로 옮겼다** (2026-11-05) ══════════════════════
 *
 * ★★★ 이 상수가 **두 파일에 글자까지 같게** 있었다(`lib/macro.ts` · `lib/scan.ts`).
 *   한쪽만 고치면 매크로 탭과 탐색 탭이 갈리고 **화면은 그래도 멀쩡해 보인다**.
 *   `REGISTRY_INVENTORY.md` §4 가 그걸 세었고, 재작업 헌법 A1③(「값 하나의 정의는
 *   레지스트리 한 곳」)이 가리키는 첫 자리다.
 * ⇒ 정의는 `lib/registry.ts` 의 `DIRECTION` 이고, 여기는 **옛 이름으로 다시 내보낸다**.
 *   호출자(화면 여섯 + 이 파일들)는 한 줄도 안 바뀐다 — 화면 이사는 뒤 세션이다.
 * ⚠ **여기에 값을 다시 적지 않는다.** 적으면 이 주석이 거짓이 되고 `guards/registry.test.ts`
 *   가 빨개진다(방향 글자를 레지스트리 밖에서 찾는다).
 */
export const GOOD = {
  rate: asGood(DIRECTION.rate),
  price: asGood(DIRECTION.price),
  unknown: asGood(DIRECTION.unknown),
} as const satisfies Record<string, Good>

/* ══ 기술지표 덤프의 거울 — `public/data/scan_ta.json` ═══════════════════════ */

export type Cadence = 'daily' | 'weekly' | 'monthly' | 'quarterly'
export type FreshLevel = 'current' | 'behind' | 'stale'

export type ScanSource = {
  id: string
  file: string
  rows: number
  min: string
  max: string
  cadence: Cadence
  /** **달력일**이다 — 영업일 나이와 섞지 않으려고 이름이 다르다. */
  ageDays: number | null
  level: FreshLevel
  note: string
}

export type Gap = { id: string; label: string; reason: string }

export type Range1y = { min: number; max: number; avg: number; pct: number | null } | null

/** 원천이 **자기 자신과 모순인** 자리. 수를 고치지 않고 이름을 붙여 들고 온다. */
export type DataDefect = {
  id: string
  instrument: string
  table: string
  label: string
  rows: number
  dates: string[]
  worst: number | null
  reason: string
}

export type FamilyMember = {
  key: string
  label: string
  value: number | null
  unit: string
  digits: number
  obs: number
}

/** 지표 한 「종」. `members` 가 그 종이 내는 수들이고 `headline` 이 표에 서는 수다. */
export type Family = {
  id: string
  group: string
  label: string
  formula: string
  /** **어느 파일의 어느 함수**인가. 적을 수 없으면 그 종은 아직 못 짓는다. */
  origin: string
  lookback: number
  headline: string
  bounded: [number, number] | null
  note: string
  /** 종가 말고 무엇을 더 읽나 — `close`·`highlow`·`volume`·`flow`·`oi` 중 **여럿**.
   *  `['close']` 가 아니면 구성 계열(스프레드·플라이)에서는 못 선다. 글자는
   *  `ScanTa.needs` 가 들고 있다.
   *
   *  ★★★ **2026-11-09 에 글자 하나에서 목록으로 벌어졌다.** 고저를 읽는 종 18개를
   *  되살리면서 MFI·Chaikin·VWAP 가 **고저와 거래량을 둘 다** 읽는 것이 드러났다.
   *  글자 하나로는 적을 수 없고, 「국채선물엔 둘 다 있으니 `highlow` 로 충분」으로
   *  적으면 **두 축을 한 필드에 지는 것**이라 코드가 「어느 축으로 막혔나」를 못 말한다. */
  needs: string[]
  /** 계열의 **모양**에 걸는 요구 — `any` · `positive`. `needs` 와 **다른 축**이다.
   *
   *  `positive` 는 「0 을 지나지 않아야 한다」다. ROC·엔벨로프·TRIX 가 그렇다 — 배수로
   *  읽으므로 bp 스프레드가 0 을 지나면 부호가 뒤집힌다(−5 → −4 가 「상승」이 된다).
   *  글자는 `ScanTa.levels` 가 들고 있다. */
  level: string
  members: FamilyMember[]
  range: Range1y
}

export type CatalogEntry = {
  id: string
  group: string
  label: string
  formula: string
  origin: string
  lookback: number
  note: string
  /** `Family.needs` 와 같다 — **목록**이다. */
  needs: string[]
  /** `Family.level` 과 같다. */
  level: string
}

export type Instrument = {
  id: string
  label: string
  table: string
  asof: string
  from: string
  obs: number
  nullClose: number
  nullVolume: number
  nullForeign: number
  close: number | null
  /** 선물내재수익률(%). 벤더가 직접 주는 열이다. */
  y: number | null
  md: number | null
  oi: number | null
  /** 롱 선물 1단위가 그날 번 bp = −Δ내재수익률(bp). */
  retBpD1: number | null
  families: Family[]
  /** 일봉 캔들. 2026-11-09 에 열 금지가 풀려서 생겼다 — 구성 계열(MR)에는 **없다**. */
  ohlc: Ohlc
}

/** 일봉 캔들 한 종목.
 *
 * ⚠ `bars` 는 **「시 · 고 · 저 · 종」 자연순**이다. ECharts 의 `candlestick` 은
 *   **「열림 · 닫힘 · 저 · 고」**로 받으므로 **부품이 바꿔 넣는다**(`charts/Candles.tsx`).
 *   `order` 가 그 순서를 글자로 들고 있고 부품의 시험이 그것을 단언한다 — 덤프와 부품
 *   한쪽만 고치면 몸통과 심지가 **조용히** 뒤집히기 때문에 글자로 묶었다.
 */
export type Ohlc = {
  /** 실제로 담긴 거래일 수. 손으로 적은 수가 아니라 덤프가 센 것이다. */
  window: number
  /** `'시 · 고 · 저 · 종'`. 부품이 이 글자를 단언한다. */
  order: string
  from: string | null
  asof: string | null
  dates: string[]
  /** `[시, 고, 저, 종]` — 못 잰 칸은 `null` 이고 0 이 아니다. */
  bars: (number | null)[][]
  /** 거래량. **0 은 「값이 안 바뀐 날」이고 결측이 아니다** — `null` 과 섞지 않는다. */
  volume: (number | null)[]
}

/* ⛔ **칩 실험실 · 스크리너 · MR 줄 칩을 전부 뺐다 — 2026-11-09.**
 * [OWNER] 「블록 쌓아서 테크니컬 테스트해보는 것 폐기」.
 *
 * 지운 것: `stackMask` · `runChips` · `chipOnToday` · `chipFrequency` · `chipsOnToday` ·
 * `mrChipScreen` · `mrChipBadge` · `mrChipsOn` · `screen` · `screenerRows` · `byFamily`
 * 과 그 타입들(`Lab` · `LabSeries` · `MrLab` · `ChipResult` · `HoldStat` · `ScreenerRow`).
 * 화면 둘(`scan/screener` · `scan/backtest`)과 부품 둘(`_ChipPicker` · `ChipLab`)도 같이.
 *
 * ★ **지표 자체는 남았다** — `catalog` · `instruments` · 지표표는 그대로다. 지운 것은
 *   «낱말을 쌓아 조건을 짓고 그걸 과거에 올리는» 문법이다. 그 자리의 판정은 레거시
 *   `/api/mr/strategy` 와 `side/fia_gate` 가 정본이고, 두 번째 판본을 만들지 않는다.
 */

export type ScanTa = {
  generated: string
  today: string
  sources: ScanSource[]
  absent: Gap[]
  dataDefects: DataDefect[]
  /** **기계가 센 수**다. 종 수를 손으로 적지 않는다(2026-11-03 에 30 → 12 로 줄었다). */
  families: number
  catalog: CatalogEntry[]
  instruments: Instrument[]
  guards: { name: string; expect: string; got: string; passed: boolean }[]
  counted: {
    ourCode: number
    library: number
    here: number
    /** **종가만 읽나** 하나만 본 수. **기계가 센 수**다 — 「10/12」를 손으로 안 적는다. */
    closeOnlyFamilies: number
    /** 구성 계열에 **실제로** 서는 수 — 자료(`needs`)와 계열 모양(`level`)을 **둘 다** 본다.
     *  위 `closeOnly*` 보다 작다: 종가만 읽어도 **비율로** 읽으면 0 을 지나는 계열에서 못 선다. */
    spreadFamilies: number
  }
  /** `needs` 값 → 사람이 읽는 글자. 화면이 번역하지 않게 덤프가 들고 온다. */
  needs: Record<string, string>
  /** `level` 값 → 사람이 읽는 글자. 같은 까닭으로 덤프가 들고 온다. */
  levels?: Record<string, string>
}

/* ══ 분봉 — `public/data/scan_intraday.json` ══════════════════════════════════
 * [OWNER 2026-11-09] OHLC 박자는 「**일봉 + 1분봉까지**」다. 일봉은 위 `Ohlc` 이고
 * 이것이 둘째 박자다(`scripts/dump_scan_intraday.py` · 화면 `scan/intraday`).
 *
 * ★ **일봉과 다른 수가 나오는 자리가 자료에 있다** — 분봉의 고·저는 일봉표와 0.0 차인데
 *   **거래량 합은 다르다**(분봉에 안 들어간 체결이 일봉에 있다). 고치지 않고 **센다**:
 *   `volumeGap` 이고 화면이 그 수를 적는다. 분봉을 일봉으로 접어 쓰지 않는다.
 */

/** 그림이 읽는 1분봉 블록. `times` 가 x축을 쥔다 — `dates` 는 사람이 읽는 글자다. */
export type IntradayBlock = {
  /** 실제로 담긴 **분** 수. 덤프가 센 것이다. */
  window: number
  /** 담긴 **세션**(영업일) 수. 창을 분 수로 자르지 않는 까닭은 덤프 머리 ①에 있다. */
  sessions: number
  /** `'시 · 고 · 저 · 종'`. 일봉과 **같은 글자**다 — 부품이 하나다. */
  order: string
  /** `times` 가 어떤 초인지 **글자로**. 환산을 화면이 짐작하지 않게. */
  tz: string
  from: string | null
  asof: string | null
  /** epoch 초. LWC 의 `UTCTimestamp` 축 규약에 맞춘 수다(`tz` 가 그 말을 한다). */
  times: number[]
  /** `YYYY-MM-DD HH:MM:SS`. */
  dates: string[]
  bars: (number | null)[][]
  /** 거래량. **0 은 「그 분에 거래가 없었다」는 사실**이고 결측이 아니다. */
  volume: (number | null)[]
}

/** 세션 한 줄 — 네 수와 거래량. **화면이 셈하지 않도록** 덤프가 센다. */
export type IntradaySession = {
  d: string
  mins: number
  from: string
  to: string
  o: number | null
  h: number | null
  l: number | null
  c: number | null
  range: number | null
  volume: number
  /** 거래 없는 분. 0 이지 결측이 아니다. */
  zeroVolMins: number
  oi: number | null
  /** 일봉표의 그날 거래량. 없으면 `null`(일봉이 아직 안 찬 날). */
  dailyVolume?: number | null
  /** 분봉 합 − 일봉. **0 이 아닌 것이 사실이다**(위 ★). */
  volumeGap?: number | null
}

export type IntradayDefect = {
  id: string
  instrument: string
  table: string
  label: string
  rows: number
  reason: string
  identical?: number
  auction?: number
  worst?: number | null
}

export type IntradayInstrument = {
  id: string
  label: string
  table: string
  dailyTable: string
  /** 원천 **전체**의 분 수(창이 아니다). 화면이 「14년 중 N세션」을 말할 수 있게. */
  rows: number
  days: number
  from: string
  asof: string
  zeroVolRows: number
  dupPairs: number
  dupConflicts: number
  sessions: IntradaySession[]
  intraday: IntradayBlock
}

export type ScanIntraday = {
  generated: string
  today: string
  sources: ScanSource[]
  absent: Gap[]
  dataDefects: IntradayDefect[]
  guards: { name: string; expect: string; got: string; passed: boolean }[]
  sessionsShipped: number
  order: string
  instruments: IntradayInstrument[]
  counted: { instruments: number; barsShipped: number; rowsTotal: number }
}

/* ══ 레거시(sauron-v2 :8200) 응답의 거울 ════════════════════════════════════
 * ⚠ 손으로 적은 거울이다 — `lib/api.ts` 머리말과 같은 규율을 지킨다. **쓰는 것만** 적는다.
 * 레거시 라우트가 `-> dict` 라 OpenAPI 스키마가 없다.
 */

/** `/api/rv/analysis` 의 `credit.items` — 크레딧 RV 한 칸. 「싼 것/비싼 것」이 이 표다. */
export type RvItem = {
  sector: string
  sectorLabel: string
  base: string
  baseLabel: string
  tenor: string
  years: number
  /** 기준 섹터 대비 스프레드(bp). **수준**이라 색을 안 입힌다. */
  nowBp: number | null
  carryBp: number | null
  rollBp: number | null
  /** 캐리 + 롤 — 스프레드가 얼마나 벌어져도 버티나(bp). */
  bufferBp: number | null
  trMonthBp: number | null
  /** 52주 백분위. */
  pct: number | null
  /** 적합선 대비 싼 정도(bp). 「싸냐 비싸냐」이고 좋/나쁨이 아니다. */
  cheapBp: number | null
  zAbs: number | null
  zSector: number | null
  zCurve: number | null
  relRv: number | null
  spreadVolPct: number | null
  shortable: boolean
  shortVia: string | null
  seriesId: string
  score: number | null
  rank: number | null
  rankDelta: number | null
}

export type RvHeatCell = {
  tenor: string
  nowBp: number | null
  pct52: number | null
  pctAll: number | null
  z52: number | null
  zAll: number | null
  obs: number
}

export type RvCandidate = {
  tenor: string
  years: number
  dur: number | null
  carryBp: number | null
  rollBp: number | null
  trBp: number | null
  bepBp: number | null
  maturityHold: boolean
  inHull: boolean
}

export type RvAnalysis = {
  asof: Record<string, string>
  funding: { label: string; latest: number | null; from: string; to: string }
  hMonths: number
  window: string
  candidates: number
  sectors: {
    id: string
    label: string
    candidates: RvCandidate[]
    swapPoints: { from: string; to: string; dyBp: number | null }[]
    filtered: number
  }[]
  pool: {
    hull: { sector: string; tenor: string }[]
    swapPoints: {
      from: { sector: string; tenor: string }
      to: { sector: string; tenor: string }
      dyBp: number | null
      dyLinearBp: number | null
    }[]
  }
  heat: {
    tenors: string[]
    sectors: { id: string; label: string; base: string; baseLabel: string; cells: RvHeatCell[] }[]
  }
  credit: {
    hMonths: number
    weights: Record<string, number>
    items: RvItem[]
  }
}

/** `/api/mr/board` 한 행 — BSS·퓨처스왑·IRS 커브·플라이의 볼린저 상태. */
export type MrRow = {
  id: string
  label: string
  kind: string
  defn: string
  unit: string
  /** 수준. 색을 안 입힌다. */
  v: number | null
  /** 전일 변화. 스프레드의 변화라 「싸냐 비싸냐」다 ⇒ 색 없음. */
  d1: number | null
  dUnit: string
  ma: number | null
  upper: number | null
  lower: number | null
  z: number | null
  /** 볼린저 %B × 100. 0~100 밖으로 나가는 것이 정상이다(밴드 밖). */
  pctB: number | null
  width: number | null
  asof: string
  state: { kind: string; days: number }
  triggers: {
    dir: number
    side: string
    level: number | null
    short: string
    legs: string
    gap: number | null
    reached: boolean
  }[]
  triggerBlocked: string | null
  legs: { name: string; v: number | null }[]
  rank: number
}

export type MrBoard = {
  asof: Record<string, string>
  params: { window: number; k: number; recentN: number }
  rows: MrRow[]
  watch: {
    id: string
    label: string
    defn: string
    n: number
    outLow: number
    outHigh: number
    reentry: number
    inside: number
    meanAbsZ: number | null
    meanPctB: number | null
    peak: { id: string; label: string; z: number | null }
    asof: string
    stale: number
  }
}

/* ══ 신선도 → 패널 상태 ══════════════════════════════════════════════════════ */

export function stalest(sources: ScanSource[]): ScanSource | null {
  const order: Record<FreshLevel, number> = { current: 0, behind: 1, stale: 2 }
  let worst: ScanSource | null = null
  for (const s of sources) {
    if (!worst || order[s.level] > order[worst.level]) worst = s
  }
  return worst
}

export function statusOf(level: FreshLevel | undefined): ScreenStatus {
  return level === 'current' ? 'live' : 'partial'
}

/** 패널 머리의 출처 글자. 「어디서 왔나 · 언제까지인가」를 한 줄로. */
export function badge(s: ScanSource | null | undefined, extra?: string): string {
  if (!s) return extra ?? ''
  const age = s.ageDays == null ? '' : ` · ${s.ageDays}일 전`
  return [`${s.file} ${s.max}${age}`, extra].filter(Boolean).join(' · ')
}

/* ══ 지표표 ══════════════════════════════════════════════════════════════════ */

/** 종을 묶음 머리말로. 순서는 덤프가 정한 순서를 지킨다(데스크가 읽는 순서다). */
export function byGroup<T extends { group: string }>(rows: T[]): { group: string; rows: T[] }[] {
  const out: { group: string; rows: T[] }[] = []
  for (const r of rows) {
    const last = out[out.length - 1]
    if (last && last.group === r.group) last.rows.push(r)
    else out.push({ group: r.group, rows: [r] })
  }
  return out
}

export function member(f: Family, key?: string): FamilyMember | null {
  const k = key ?? f.headline
  return f.members.find((m) => m.key === k) ?? null
}

/** 종의 출처를 셋으로 가른다 — 우리 코드 · 라이브러리 · 여기서 잼.
 *  「종 가운데 몇이 우리 것인가」를 화면이 **세서** 말할 수 있어야 한다. */
export type OriginKind = 'ours' | 'library' | 'here'

export function originKind(origin: string): OriginKind {
  if (origin.includes('여기서 잼')) return 'here'
  if (origin.includes('pandas_ta')) return 'library'
  return 'ours'
}

export function countOrigins(catalog: CatalogEntry[]): Record<OriginKind, number> {
  const out: Record<OriginKind, number> = { ours: 0, library: 0, here: 0 }
  for (const c of catalog) out[originKind(c.origin)] += 1
  return out
}

/* ══ RV ══════════════════════════════════════════════════════════════════════ */

/** 싼 쪽·비싼 쪽 양 끝. 레거시의 `score`·`rank` 를 **그대로** 쓴다 — 우리가 다시
 *  매기면 같은 양이 두 자리에서 다른 순위가 된다(그쪽 가중은 abs .4 / sector .4 / curve .2). */
export function rvEnds(items: RvItem[], k = 10): { cheap: RvItem[]; rich: RvItem[] } {
  const ranked = items.filter((i) => i.rank != null)
  const byRank = [...ranked].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  return { cheap: byRank.slice(0, k), rich: byRank.slice(-k).reverse() }
}

/** 히트표 한 줄 — 섹터 × 테너. 화면은 셀을 테너 순서로 집어야 열이 안 밀린다. */
export function heatRow(
  cells: RvHeatCell[],
  tenors: string[],
): (RvHeatCell | null)[] {
  return tenors.map((t) => cells.find((c) => c.tenor === t) ?? null)
}

/** MR 보드에서 **문턱에 닿은** 행만. 「지금 뭔가 있나」가 이 탭의 질문이다. */
export function mrReached(rows: MrRow[]): MrRow[] {
  return rows.filter((r) => r.triggers.some((t) => t.reached))
}

/** |z| 가 큰 쪽부터. **정렬은 z 로 하고 Calmar 로 하지 않는다**(머리말 §Calmar). */
export function byAbsZ(rows: MrRow[]): MrRow[] {
  return [...rows].sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))
}



/** 스크리너 줄 만들기 — 세 원천을 한 모양으로. **단위를 줄마다 들고 간다**(섞으면 못 읽는다). */

/* ══ 그림용 모양 — 셈이 아니라 자리계산 ═══════════════════════════════════════ */

export type ScatterPoint = {
  x: number
  y: number
  label: string
  group: string
}

/** 크레딧 RV 를 「싼 정도 × 버티는 폭」 평면으로. **자리만 옮긴다** — 수는 레거시 것이다.
 *
 *  왜 이 두 축인가: 데스크의 질문이 「싼가」 하나가 아니라 **「싸고, 틀려도 버티나」** 다.
 *  표로는 두 열을 눈으로 짝지어야 하고 56줄에서는 그게 안 된다. */
export function rvScatter(items: RvItem[]): ScatterPoint[] {
  const out: ScatterPoint[] = []
  for (const it of items) {
    if (it.cheapBp == null || it.bufferBp == null) continue
    out.push({
      x: it.cheapBp,
      y: it.bufferBp,
      label: `${it.sectorLabel} ${it.tenor}`,
      group: it.sectorLabel,
    })
  }
  return out
}

/** 칸 안 막대·점의 자리. 0~100 으로 클램프만 한다 — 셈이 아니다. */
export function clampPct(pct: number | null | undefined): number | null {
  if (pct == null || Number.isNaN(pct)) return null
  return Math.max(0, Math.min(100, pct))
}

/* ══ σ 규약을 하나로 — **표본 σ(ddof=1)** (DEFS-LOCK D2, 2026-11-12) ═════════════
 *
 * ★★★ **같은 이름의 z 가 두 σ 로 셈되고 있었다**(`EXPLORE_SPEC.md` Step 3 §B):
 *
 *     RV 쪽  `zAbs`·`z52`  **표본 σ (ddof=1)**  `v2:backend/app/rv.py::z_score:735-742`
 *     MR 쪽  `z`·`%B`      **모집단 σ (ddof=0)** `v2:backend/app/mr.py::_bands:395-426`
 *
 *   저쪽이 모집단 σ 인 것은 **일부러**다 [OWNER 2026-09-02 「엔진(모집단 σ)으로 통일」] —
 *   전략 엔진(`mrbacktest.rolling_series`)이 PMS 재현 계약으로 잠겨 있고 보드가 그것을
 *   따라간 것이다. 그 결정 자체는 그대로 둔다. 갈린 것은 **화면이 두 z 를 한 자처럼
 *   나란히 적는다**는 것이고, 그 값은 `√(w/(w−1))` 배다(창 20 에서 2.6% · 60 에서 0.84%).
 *   실측 전례: BSS-3Y 에서 **밴드 밖/안 판정이 뒤집힌 봉이 있었다**(`mr.py:400-402`).
 *
 * ── 무엇을 옮기고 무엇을 안 옮기나 ──────────────────────────────────────────────
 *
 *   옮긴다 (보는 통계)     `z` · `%B` · `width` · `upper` · `lower`
 *   안 옮긴다 (치는 문턱)  `triggers[]` · `state` · 계획면의 `levels[]`(진입·청산·손절)
 *
 *   까닭: 뒤엣것은 **엔진이 실제로 체결을 판정한 선**이다. 거기를 조용히 옮기면 화면이
 *   권하는 레벨과 그 계열의 백테스트 진입이 다른 자리를 가리키게 된다(`mrplan.py:35-39`
 *   가 「밴드를 여기서 다시 재지 않는다」라고 적은 그 자리). D4 의 「엔진 입력은 그대로」와
 *   같은 규율이다.
 *   ⇒ 그래서 **한 줄 안에 두 규약이 산다**. 숨기지 않고 **글자로 적는다**(D3 의 라벨과
 *     `상태`·`닿은 문턱` 열의 tooltip). 남는 틈은 `|z| ≥ k` 와 「밴드 밖」이 **1 − c 만큼의
 *     얇은 구간에서 갈릴 수 있다**는 것이고, 그 폭은 창이 정한다(아래 `sigmaGapPct`).
 *
 * ── 왜 백엔드가 아니라 여기인가 ────────────────────────────────────────────────
 * `mr.py::_bands` 를 고치면 **엔진 재현 계약**이 깨지고, 그 응답을 읽는 다른 제품
 * (`sauron-v2/src/mr/MrPage.tsx` · `src/pm/api.ts` · `imx-brief/brief/rv.py` ·
 * `desk/src/lib/windows.ts`)이 전부 같이 움직인다 — 이 패스의 격리 규칙 밖이다.
 * 전수는 `DEFS_LOCK_REPORT.md` §「ddof 변경에 걸리는 소비자」.
 *
 * ★ **환산은 닫힌 식이고 지어낸 수가 없다.** σ 둘은 같은 편차합을 다른 수로 나눈 것뿐이라
 *   `sd_표본 = sd_모집단 × √(w/(w−1))` 이 **정확히** 성립한다. 그래서 원 계열을 다시 읽지
 *   않고 `(z, ma, upper, k, w)` 만으로 옮길 수 있다.
 */

/** 모집단 σ → 표본 σ 로 z 를 옮기는 배수 `c = √((w−1)/w)`. 창이 2 미만이면 `null`. */
export function sampleSigmaZScale(window: number): number | null {
  if (!Number.isFinite(window) || window < 2) return null
  return Math.sqrt((window - 1) / window)
}

/** 「밴드 밖」 판정이 두 규약에서 갈릴 수 있는 띠의 폭(%) — `1/c − 1`. 창 20 ≈ 2.60%. */
export function sigmaGapPct(window: number): number | null {
  const c = sampleSigmaZScale(window)
  return c == null ? null : (1 / c - 1) * 100
}

/** σ 규약을 옮긴 뒤의 «보는 통계» 한 벌. 못 옮기면 `converted: false` 로 원값 그대로. */
export type SampleSigmaBand = {
  z: number | null
  pctB: number | null
  width: number | null
  upper: number | null
  lower: number | null
  converted: boolean
}

/**
 * 한 줄의 밴드 통계를 **표본 σ** 로 옮긴다.
 *
 *   z    `z × c`
 *   %B   `50 + (%B − 50) × c`      (%B = 50 + 50·z/k 이므로 z 와 같은 배수다)
 *   폭   `width / c`
 *   밴드 `ma ± (원 반폭 / c)`      (중심선은 안 움직인다)
 *
 * `k`(밴드 배수)는 %B 를 **다시 셈하지 않으려고** 받지 않는다 — 위 항등식이 k 를 약분한다.
 */
export function toSampleSigma(
  row: { z: number | null; pctB: number | null; width: number | null; ma: number | null; upper: number | null; lower: number | null },
  window: number,
): SampleSigmaBand {
  const c = sampleSigmaZScale(window)
  if (c == null) {
    return { z: row.z, pctB: row.pctB, width: row.width, upper: row.upper, lower: row.lower, converted: false }
  }
  const half = (edge: number | null, sign: number) =>
    edge == null || row.ma == null ? edge : row.ma + (sign * Math.abs(edge - row.ma)) / c
  return {
    z: row.z == null ? null : row.z * c,
    pctB: row.pctB == null ? null : 50 + (row.pctB - 50) * c,
    width: row.width == null ? null : row.width / c,
    upper: half(row.upper, +1),
    lower: half(row.lower, -1),
    converted: true,
  }
}

/** 보드 한 행을 표본 σ 로. **`triggers`·`state` 는 손대지 않는다**(머리 §무엇을 안 옮기나). */
export function mrRowToSampleSigma(row: MrRow, window: number): MrRow {
  const b = toSampleSigma(row, window)
  return { ...row, z: b.z, pctB: b.pctB, width: b.width, upper: b.upper, lower: b.lower }
}

/* ══ z·%B 는 **창과 밴드를 이름에 진다** (DEFS-LOCK D3) ═══════════════════════════
 *
 * 창을 하나로 합치지 **않는다**(보드 20/2.0 고정 · 계획 계열별 격자). 합치면 보드의
 * 「지금 밴드 밖인가」와 계획의 「그 조건에서 밴드 밖인가」가 한 수가 되어 두 질문이
 * 사라진다. 대신 **라벨이 제 창을 진다** — 실측 전례가 그 까닭이다: 같은 `IRC-2Y-3Y` 가
 * 보드에서 `z −1.70 · %B 7.6`, 계획에서 `z −2.93 · %B −47.8` 이었다.
 */

/** `z (20일 · 2.0σ · 표본)` — 보드처럼 창이 **하나**인 화면의 열 머리. */
export function bandStatLabel(stat: 'z' | '%B', window: number, k: number): string {
  return `${stat} (${window}일 · ${k}σ · 표본)`
}

/** 계열마다 창이 다른 화면(계획)의 열 머리. 줄별 창은 칸의 tooltip 이 적는다. */
export function bandStatLabelPerRow(stat: 'z' | '%B'): string {
  return `${stat} (계열별 창·밴드 · 표본)`
}

/** 그 줄의 창·밴드를 한 줄로 — 계획면 칸 tooltip. */
export function bandStatHelpPerRow(window: number, k: number): string {
  return `이 줄의 창 ${window}일 · 밴드 ${k}σ · 표본 σ(ddof=1). 계열마다 다르다 — 격자가 고른 조건이다.`
}

/** 「밴드·상태·문턱은 엔진 규약」이라는 한 줄 — 두 규약이 한 줄에 사는 것을 숨기지 않는다. */
export const ENGINE_SIGMA_NOTE =
  '밴드 밖/안 판정(상태)과 닿은 문턱은 **엔진의 모집단 σ** 그대로다 — 체결을 판정한 선이라 안 옮겼다. 보는 z·%B 는 표본 σ 로 옮겼으니 얇은 구간에서 둘이 갈릴 수 있다.'
