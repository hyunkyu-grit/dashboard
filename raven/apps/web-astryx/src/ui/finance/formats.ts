/* 수를 **어떻게 찍나** — 한 곳 [OWNER 2026-11-18].
 *
 * 「Add one column-format registry (thousand separators, decimal places per instrument,
 *  e.g. USDJPY 2, GBPUSD 4, DXY 3) and make both the tables and the gate read from it.
 *  **No per-table hardcoding.**」
 *
 * ── 왜 한 곳인가 ─────────────────────────────────────────────────────────────
 * 환율 문을 옮기며 **자릿수와 구분자 때문에 네 번** 값 관문이 빨개졌다:
 *   · 달러엔 2 · 파운드달러 4 — 표에 `4` 를 박아 달러엔이 `159.3600` 이 됐다
 *   · 달러지수 3 — 표 기본값 2 라 `1235.640` 이 `1235.64` 가 됐다
 *   · 거래량은 천 단위 구분이 **붙고**(`140,334`) 종가는 **안 붙는다**(`3037.50`)
 * 전부 「같은 수를 다른 글자로 찍은 것」이다. 자를 표마다 두면 또 갈린다 ⇒ **여기 한 곳**.
 *
 * ── 쓰는 법 ──────────────────────────────────────────────────────────────────
 *   digitsOf(ticker, fallback)   계열별 소수 자리. 줄이 제 `digits` 를 들고 있으면 그게 먼저다.
 *   SEPARATOR[kind]              그 **열 종류**가 천 단위 구분을 쓰나.
 *
 * ⚠ 여기 없는 계열은 **줄이 든 `digits`** 를 쓰고, 그것도 없으면 `fallback` 이다.
 *   「모르면 지어내지 않는다」 — 표마다 다른 기본값을 박지 말고 이 표에 한 줄을 더한다.
 */

/** 계열(티커) → 소수 자리. **옛 화면이 찍던 그대로**이고 바꾸면 값 관문이 잡는다. */
export const DIGITS: Record<string, number> = {
  //  ── 환율 ────────────────────────────────────────────────────────────────
  'USDJPY Curncy': 2,
  'GBPUSD Curncy': 4,
  'EURUSD Curncy': 4,
  'USDKRW Curncy': 2,
  //  ── 달러지수 ────────────────────────────────────────────────────────────
  'DXY Index': 3,
  'BBDXY Index': 3,
}

/** 열 **종류** → 천 단위 구분을 쓰나. 옛 화면의 칸마다 다른 그 규칙이다. */
export const SEPARATOR: Record<ColumnKind, boolean> = {
  //   계약 수 · 금액처럼 **세는 수**는 구분을 쓴다.
  count: true,
  money: true,
  //   가격·지수·금리처럼 **재는 수**는 안 쓴다(옛 `level`).
  price: false,
  rate: false,
  percent: false,
  ratio: false,
}

export type ColumnKind = 'count' | 'money' | 'price' | 'rate' | 'percent' | 'ratio'

/**
 * 그 계열의 소수 자리.
 *
 * 차례: **줄이 든 값** → 이 표 → `fallback`. 줄이 먼저인 까닭은 덤프가 계열마다 적어
 * 보내는 자리가 이미 있고, 그게 제일 가까운 사실이기 때문이다.
 */
export function digitsOf(
  ticker: string | undefined,
  rowDigits: number | undefined,
  fallback: number,
): number {
  if (rowDigits != null) return rowDigits
  if (ticker && DIGITS[ticker] != null) return DIGITS[ticker] as number
  return fallback
}
