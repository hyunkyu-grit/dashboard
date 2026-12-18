/* 백테스트 북의 규칙 — 순수 함수다(DB·네트워크를 모른다).
 *
 * [OWNER 2026-11-10] 「아르거스에서 **v2 백테스트창이 있어야하고**」.
 *
 * ★ v2 `src/backtest/book.ts` + `src/lib/api.ts::encodePositions` 의 규칙을 옮겼다.
 *   ⛔ **두 번째 판본 금지** — 여기서 한 줄 고치면 같은 북이 두 자리에서 다르게 돌아간다.
 *
 * ★★★ **서버가 거부하는 것을 화면이 제안하지 않는다.** v2 가 이름 붙여 둔
 *   claim-vs-behaviour 결함이 정확히 그것이다 — 목록에 넣어 두면 누를 때마다 422 가 난다.
 */

/** 한 북에 담을 수 있는 줄 수 (v2 `MAX_POSITIONS`). */
export const MAX_POSITIONS = 12

/**
 * 북에 담을 수 있는 **갈래**.
 *
 * ⛔ **`forward` 가 빠진다** — 엔진의 `_legs_for` 가 `-` 로 다리를 쪼개고 `_validate` 가
 *   `x` 가 든 id 를 전부 거부한다. 카탈로그의 포워드 id 가 `6Mx6M` 꼴이라 **전부 422** 다
 *   (실측 2026-11-10: 카탈로그 `forward` 9개가 모두 `x` 를 갖는다).
 * ★ 카탈로그가 **이미 엔진 어휘**를 준다(`FUT:3Y`·`FSW:3Y`·`ASW:KTB:3M`·`CB:KTB:3M`) —
 *   v2 가 두 어휘를 잇느라 두던 `MAIN_TO_BOOK_ID` 사전이 여기서는 필요 없다.
 */
export const BOOKABLE_KINDS = new Set([
  'outright',
  'spread',
  'fly',
  'cashbond',
  'assetswap',
  'futures',
  'futuresswap',
])

export type BookRow = {
  key: number
  id: string
  /** `+1` 은 **페이**다(스왑) · 선물은 매수 · 채권은 매수만. `lib/simbody::directionLabel`. */
  direction: 1 | -1
  /** 억원. 전선에는 **원**으로 나간다. */
  eok: number
  /** 진입일 `YYYY-MM-DD`. */
  entry: string
  /** 청산일 — 비우면 끝까지 들고 간다. */
  exit: string
}

/** 억원 → 원. */
const EOK = 100_000_000

/**
 * `id,방향,명목원,진입일[,청산일]` 을 `;` 로 잇는다 — v2 `encodePositions` 그대로.
 *
 * ★ 북이 **URL 하나**가 되는 것이 이 꼴의 쓸모다 — 남에게 붙여넣어 보낼 수 있다.
 * ⚠ 청산일이 비면 **아예 안 싣는다**(빈 칸을 보내면 엔진이 날짜로 읽는다).
 */
export function encodePositions(rows: readonly BookRow[]): string {
  return rows
    .map((r) =>
      [r.id, r.direction, r.eok * EOK, r.entry, r.exit].filter(
        (v, i) => i < 4 || (typeof v === 'string' && v !== ''),
      ).join(','),
    )
    .join(';')
}

/**
 * 돌릴 수 있는 줄만 — **반쯤 채운 줄을 서버에 보내면 라벨 없는 422 를 받는다**(v2 `runnable`).
 *
 * ⚠ 채권은 **매수만이고 규모도 양수**다 [OWNER 2026-08-14 「국고채는 매도는 없는거고」].
 *   서버가 거절하는 것을 화면이 보내지 않는다.
 */
export function runnable(rows: readonly BookRow[], kindOf: (id: string) => string): BookRow[] {
  return rows.filter((r) => {
    /*  ⛔ **명목은 양수다 — 엔진이 그렇게 말한다**(실측 2026-11-16:
        `GET /api/backtest?positions=3Y,1,-3000000000,…` → **422 `notional must be positive`**).
        v2 `book.ts::runnable` 은 `eok !== 0` 만 보고 음수를 싣는데, 그쪽 입력 칸에 하한이
        없어 `-30` 을 치면 **라벨 없는 422** 를 받는다 — v2 가 제 주석에 적어 둔
        「서버가 거부하는 것을 화면이 제안하지 않는다」를 저쪽이 스스로 깨고 있다.
        ⇒ 「배치되는 부분은 v2가 정답」이 **안 닿는 한 자리**다. 저쪽이 내는 것은 수가
          아니라 오류이고, 같은 오류를 두 제품에서 내는 것은 패리티가 아니다. */
    if (!r.id || !r.entry || !(r.eok > 0)) return false
    const k = kindOf(r.id)
    if (!BOOKABLE_KINDS.has(k)) return false
    if ((k === 'cashbond' || k === 'assetswap') && r.direction !== 1) return false
    return true
  })
}

/**
 * 기본 진입일 — 기준일의 **1년 전**. v2 가 그 창으로 연다.
 *
 * ⛔ **시간대에 하루를 잃지 마라 — 2026-11-10 에 실제로 잃었다.**
 *   첫 판은 `new Date('2026-11-09T00:00:00')` 로 읽고 `toISOString()` 으로 썼다.
 *   앞은 **로컬**(KST)로 읽히고 뒤는 **UTC**로 쓰므로 아홉 시간이 빠져 **2025-11-08** 이
 *   됐다. 화면에도 그 날짜가 떠 있었는데 눈으로는 안 걸렸다 — 하루는 그럴듯하다.
 *   ⇒ 날짜 글자를 다룰 때는 **글자로** 다룬다(`Date` 를 지나지 않는다). 윤년의 2/29 만
 *     2/28 로 내린다.
 */
export function yearBefore(asof: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asof)
  if (!m) return asof
  const y = Number(m[1]) - 1
  const mm = m[2] as string
  let dd = m[3] as string
  //   2/29 는 그 전 해에 없을 수 있다 — 없는 날을 지어내지 않고 28 로 내린다.
  if (mm === '02' && dd === '29') {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
    if (!leap) dd = '28'
  }
  return `${y}-${mm}-${dd}`
}

/* ── 조달 ────────────────────────────────────────────────────────────────────
 *
 * 백엔드는 채권 줄이 있을 때만 이 값을 읽지만 **늘 싣는다** — 북에 채권이 섞였는지는
 * 문자열을 파싱해야 알고, 그 판정을 화면과 서버 두 군데 두면 갈린다(v2 `backtestUrl`).
 * 싣지 않으면 서버 기본값에 매달리므로 **저쪽 기본값이 바뀌는 날 우리 수가 조용히 움직인다.**
 *
 * 값의 정본은 v2 `src/state/funding.ts::FUNDING_DEFAULT`
 * [OWNER 2026-08-20 「조달 기본값은 한은 기준금리」] = 기준금리 +10bp.
 * shortcut: Argus 에는 그 값을 바꾸는 Setting 칸이 없다 — 손잡이를 들일 때 상태로 올린다.
 */
export const FUNDING_DEFAULT = { basis: 'base', spreadBp: 10 } as const
