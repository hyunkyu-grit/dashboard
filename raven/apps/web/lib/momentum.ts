import fs from 'node:fs'
import path from 'node:path'

/* 매크로 모멘텀 슬리브의 자료 모양 — **읽기만 한다.**
 *
 * 왜 파일인가: 이 화면은 **사용자 노브가 0 개**다(v2 `src/momentum/MomentumPage.tsx`
 * 「숫자는 전부 서버가 끝낸다」). 파라미터 공간이 닫혀 있으므로 덤프 시각에 한 번 받아
 * 두면 되고, 라이브 프록시가 필요 없다 — 그게 필요한 것은 노브가 열린 화면(MR 전략실)과
 * 입력을 보내는 화면(시뮬레이션)뿐이다.
 *
 * ★ 여기서 **셈하지 않는다.** 주문·밴드·증거금·신호·성과는 전부 v2 백엔드
 *   (`backend/app/sleeve.py`)가 내고, 원 → 억원 환산은 **덤프가** 한다.
 *
 * ★★★ **부호 규약** — v2 의 계열은 **−bp** 로 저장돼 `signal: +1` 이 **리시브**다.
 *   그래서 「금리가 오르나 내리나」로 읽을 때는 **`rate`(= −signal)** 를 본다. 저쪽이
 *   두 수를 **둘 다** 실어 보내므로 **우리가 뒤집지 않는다** — 뒤집는 셈을 화면에 넣으면
 *   저쪽 규약이 바뀌는 날 두 자리가 갈린다.
 */

/** 주문 한 줄 — 만기물 하나. **액면은 억원 · DV01/PV01 은 원/bp.** */
export type SleeveLeg = {
  tenor: string
  /** 원/bp. 억원으로 바꾸면 0.0004 가 되어 못 읽는다 — 데스크가 「DV01 4만원」으로 읽는다. */
  dv01: number | null
  pv01: number | null
  /** +1 리시브 · −1 페이. */
  side: number | null
  face: number | null
  faceAfter: number | null
  signedFace: number | null
  /** 어제 들고 있던 부호 있는 액면. */
  prevSigned: number | null
  /** 오늘 목표 − 어제 = **칠 양**. 「목표」가 아니라 **차이**다. */
  delta: number | null
  band: number | null
  /** 밴드를 지난 뒤 실제로 낼 주문. */
  order: number | null
  heldAfter: number | null
  /** 1억 미만이면 호가 단위·수수료를 못 이겨 **안 친다**(v2 규칙). */
  trade: boolean
}

/** 추세 신호 한 칸 — 테너 × 룩백. */
export type SleeveCell = {
  lookback: number
  /** 북 규약(+1 = 리시브). */
  signal: number | null
  /** **금리 방향**(= −signal). 화면은 이것을 읽는다. */
  rate: number | null
  tstat: number | null
}

export type SleeveSignalRow = {
  tenor: string
  asof: string
  /** 그날 par 금리(bp). */
  rate: number | null
  composite: number | null
  compositeRate: number | null
  /**
   * 추세 다리와 거시 다리의 **50/50** — **엔진이 센 수다** [OWNER 2026-12-02 1.2].
   *
   * ★★★ 화면이 셈하던 자리를 닫았다. 공간은 **이름이** 적는다: `blend` 는 신호 공간
   *   (양수 = 리시브) · `blendRate` 는 금리 공간(음수 = 리시브). 둘이 서로 부호가
   *   반대이고, 이름에 공간이 없는 수를 낱말로 바꾸면 리시브와 페이가 뒤집힌다.
   * ⚠ **`?` 인 까닭**: 덤프는 git 이 무시하는 산출물이라 **코드보다 늦다**. 새
   *   워크트리는 본 체크아웃의 사본을 받으므로 그 사본에는 이 칸이 없을 수 있다 —
   *   없으면 화면이 「아직 안 돌았다」를 적어야 하고, 0 으로 메우면 거짓이 된다.
   */
  blend?: number | null
  blendRate?: number | null
  /** 합성과 **같은 부호**인 룩백 수. */
  agree: number | null
  of: number | null
  /** 부호가 안 바뀌고 이어진 일수. */
  holdDays: number | null
  cells: SleeveCell[]
}

export type SleeveTheme = {
  theme: string
  sign: number | null
  holdDays: number | null
  asof: string
}

/** 혼합 이력 한 날 — **엔진이 종가에서 센다**(`sleeve.py::build_signals`).
 *
 *  [OWNER 2026-12-02 5.1] 「last 60 trading days」 · [5.3] 「yesterday's value, Chg」.
 *  받는 쪽이 어제 값을 다시 셈하지 않게 엔진이 실어 보낸다 — 두 자리에 두면 한 자리가 낡는다.
 *  ⚠ `blendRate` 는 **테너 → 금리 공간**의 지도다. 못 셈한 날은 `null` 이고 0 이 아니다.
 */
export type SleeveBlendDay = {
  date: string
  macroSign: number | null
  macroRate: number | null
  blendRate: Record<string, number | null>
}

export type SleevePerfRow = {
  leg: string
  annPnl: number | null
  annVol: number | null
  maxDrawdown: number | null
  maxDrawdownVolMatched: number | null
  ulcer: number | null
  martin: number | null
  sharpe: number | null
  days: number | null
}

export type MomentumSleeve = {
  generated: string
  today: string
  asof: string
  /** 액면·증거금의 단위. 숫자에 붙이지 않고 **열 머리**에 둔다. */
  unit: string
  source: { table: string; engine: string; asof: string; today: string }
  registry: { book?: string; instrument?: string; freeze?: string; note?: string }
  legs: SleeveLeg[]
  signals: {
    available: boolean
    signal: string | null
    lookbacks: number[]
    macroSign: number | null
    macroRate: number | null
    rows: SleeveSignalRow[]
    themes: SleeveTheme[]
    /** 종가 기준 **60거래일** 혼합 이력. 묵은 덤프 사본에는 **없다**(위 `blend` 의 그 까닭). */
    history?: SleeveBlendDay[]
    historyDays?: number | null
  }
  perf: {
    available: boolean
    window: { start?: string; end?: string }
    refVol: number | null
    rows: SleevePerfRow[]
  }
  scored: boolean
  linked: boolean
  linkedWhy: string | null
  /** 옛 등록의 동결일. ⚠ **그 등록은 2026-11-30 에 무효가 됐다** — 화면이 이것을
   *  「동결」 로 적으면 **이어지는 등록**으로 읽힌다(`docs/REREG_sleeve_2026-11-30.md`).
   *  백엔드가 아직 같이 내므로 타입에는 남기고, **쓰는 쪽은 `windowStart` 를 먼저** 본다. */
  freeze: string | null
  /** 재등록의 **채점 창 시작**. 재등록 뒤에 뜬 덤프에만 있다(그 전 덤프는 `null`). */
  windowStart?: string | null
  /** 재등록 문서의 경로 — 어느 등록으로 서 있나. */
  registration?: string | null
  mult: number | null
  scale: number | null
  bandFrac: number | null
  bandFrom: string | null
  minTicket: number | null
  faceTotal: number | null
  faceAfter: number | null
  turnover: number | null
  marginNeed: number | null
  mrMargin: number | null
  headroom: number | null
  kMr: number | null
  histDays: number | null
  histHitDays: number | null
  marginSource: Record<string, unknown>
  ledger: { rows?: number; last?: string; lastRun?: string; scoredRows?: number }
  absent: { id: string; label: string; reason: string }[]
}

/** 덤프가 떨어뜨린 자리. */
export const MOMENTUM_SLEEVE_FILE = 'public/data/momentum_sleeve.json'

/** 덤프 뜨는 법 — 화면이 비었을 때 사람에게 보여 줄 한 줄. */
export const MOMENTUM_SLEEVE_HOWTO = 'python scripts/dump_momentum_sleeve.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다.** 덤프를 아직 안 뜬 PC 에서는 정상이고, 그때
 * 화면은 「아직 안 지었다」가 아니라 「원천 파일이 없다」를 말해야 한다. */
export function readMomentumSleeve(): MomentumSleeve | null {
  const file = path.join(process.cwd(), MOMENTUM_SLEEVE_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const d = JSON.parse(text) as MomentumSleeve
  /* 모양만 본다. 수를 고치거나 빈 자리를 메우지 않는다 — 메우면 화면이 거짓말을 한다. */
  if (!Array.isArray(d.legs) || !d.source || !d.signals) return null
  return d
}

/**
 * 기준일이 **며칠 묵었나** — 달력일이다.
 *
 * ⚠ **영업일로 못 센다** — 저쪽이 휴장일 달력을 안 준다. 그래서 달력일로 세고 화면이
 *   그 사실을 적는다. 「영업일 N」이라 적으면 주말이 끼는 날 거짓이 된다.
 */
export function sleeveAgeDays(d: Pick<MomentumSleeve, 'asof' | 'today'>): number | null {
  const a = Date.parse(`${d.asof}T00:00:00`)
  const t = Date.parse(`${d.today}T00:00:00`)
  if (!Number.isFinite(a) || !Number.isFinite(t)) return null
  return Math.round((t - a) / 86_400_000)
}
