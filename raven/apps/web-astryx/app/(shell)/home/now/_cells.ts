/* 홈의 **표 한 틀** — 열 폭과 자리수(그리는 것은 `./_cellsUI`).
 *
 * 「One table template for every HOME table」의 수 쪽이다. 홈의 표 넷
 * (`_FiccTable` · `_GlobalYields` · `_FactorHeat`)이 **여기서만** 폭과 자리수를 받는다 —
 * 패널마다 적으면 `수준` 이 한 표에서 84, 다른 표에서 72 가 된다(실측 2026-11-23).
 *
 * ★★★ **이 파일에는 StyleX 가 없다 — 일부러다.** `guards/astryx-kit.test.ts` 가
 *   `_FactorHeat` 를 직접 수입하는데 그 시험 환경에는 StyleX 컴파일러가 없어서,
 *   모듈 꼭대기의 `stylex.create` 하나가 **스위트를 통째로 죽인다**(실측 2026-11-23).
 *   색이 필요한 칸만 `./_cellsUI` 로 간다.
 *
 * ── 왜 `src/ui/data/cols.ts` 를 안 쓰나 ─────────────────────────────────────
 * 저기는 **공유 파일**이고 다른 탭 스무 곳이 그 수를 쓴다. 홈의 규칙(단위를 머리로 ·
 * 화살표 없음 · 자리수 고정)은 지금 홈만의 것이라 폭도 홈 것이 달라진다 ⇒ **여기서 쥔다.**
 * 공유 단계에서 둘을 합치는 것이 제자리 수리다(`docs/RULE_CHANGES.md`).
 */

/** 못 잰 칸 — **`n/a`** 다(`-` 가 아니다) [OWNER 2026-11-23]. 흐린 글자로 적는다. */
export const NA = 'n/a'

/** 열 폭 한 벌 — 같은 종류는 **모든 패널에서 같은 수**다.
 *
 *  머리에 단위가 들어가 머리가 길어졌으므로(`수준 (%)` · `Chg (bp)`) 폭은 **머리 글자**가
 *  정한다. 잰 값(Figtree 14px · 칸 여백 20): `수준 (%)` 60 · `Chg (bp)` 60 · `%` 12 ·
 *  `10Y` 28 — 값 쪽 최대는 `1341.85` 56 · `-170.1` 48 · `-96.36` 48 · `3.653` 40.
 *  둘 중 **큰 쪽 + 20** 을 4px 로 올림했다. */
export const W = {
  /** 체크 칸 — **36** 이다.
   *
   *  실측 2026-11-23: 칸의 좌우 여백이 `8 + 8` 이라 **칸 폭 − 16** 만 네모에 남는다.
   *  `size="sm"` 네모가 20 이므로 20 + 16 = 36. 28 로 뒀을 때 안쪽이 12 라 네모가
   *  **8px 잘렸다**(`clientWidth 12 ← scrollWidth 20`). 기본 `md`(24)였을 때도 같은
   *  까닭으로 공유 상수 36 이 모자랐다(16 ← 24) — 그래서 그 수를 그냥 못 쓴다. */
  pick: 36,
  /** 줄 이름. 남는 폭은 **이 열로 안 간다** — 카드 여백으로 남긴다(`cols.ts` 머리말의 까닭). */
  label: 120,
  /** 수준 — `수준 (%)` · `수준 (bp)`. */
  level: 80,
  /** 변화 — `Chg (bp)` · `Chg`. */
  chg: 80,
  /** 백분율 — 머리는 `%` 한 글자지만 **값이 세 자리까지** 간다.
   *
   *  ⚠ 68 이었고 `-96.36`(잉크 48)으로 쟀다. 2026-11-26 자료가 `-116.00`(잉크 53)을 내서
   *    칸 안쪽(68 − 16 = 52)을 넘겨 **두 줄로 접혔다**(`1s10s` 의 % 변화 — 기울기가 분모라
   *    쉽게 100을 넘는다). 76 이면 안쪽 60 이라 든다.
   *  ★ 표는 **안 넓어진다** — 이름 열이 `proportional` 이라 그 8px 을 내놓는다. 그래서
   *    카드 넷의 오른쪽 끝 정렬([OWNER 2026-11-24])이 그대로다. */
  pct: 76,
  /** 테너 한 칸 — 머리가 `2Y`·`10Y` 로 짧고(48) 값이 `3.653`(60) 이라 값이 정한다. */
  tenor: 64,
  /** 단위를 단 테너 칸 — `1Y (bp)` 머리가 56 이라 머리가 정한다(Credit 의 덧열). */
  tenorBp: 76,
  /** 팩터 한 칸 — **96**. 머리 `Momentum` 의 **잉크가 73px**(실측 2026-11-23)이라
   *  칸 안쪽(폭 − 여백 20)이 73 보다 커야 한다. 84 였을 때 안쪽이 69 라 `Momentu…` 로
   *  **말줄임**이 났다 — 이 리포는 말줄임이 금지다.
   *  ⚠ 어림(`cols.ts::textW`)은 64 라고 했다. 대문자 섞인 라틴에서 그 자가 **모자란다** —
   *    머리 글자는 재서 박는다. */
  factor: 96,
  /** 열지도의 줄 이름 칸 — `Long` + `KTB 10Y` 두 줄(잉크 60). 96 + 96×3 = 384 로
   *  카드 안쪽(396)에 들어간다. 다른 표의 `label`(120)과 다른 까닭: 체크 칸이 없고
   *  글자가 두 줄이라 **다른 종류의 열**이다. */
  factorLabel: 96,
  /** 1년 범위 띠 — 양 끝 글자(`3.250`·`4.600` 각 40) + 선 96 + 간격 · 여백 20. */
  range: 212,
  /** 나라 열 — 머리가 **`나라 (%)`** 다(60). 테너 넷이 다 같은 단위라 단위를 **한 번만**
   *  적는다: 네 머리에 `(%)` 를 넣으면 76×4 라 1440 가운데 카드(504)를 넘긴다(실측). */
  country: 80,
} as const

/** 자리수 — **열 종류가 정한다** [OWNER 2026-11-23]. 값마다 다르게 찍히지 않는다.
 *
 *  ⚠ 이것은 [OWNER 2026-11-03] 「금리는 필요 없으면 소수를 안 띄운다」를 **덮는다**
 *    (`docs/RULE_CHANGES.md` 에 등록). `lib/format.ts::rate()` 는 **안 건드렸다** —
 *    그 함수는 홈 밖 화면이 다 쓴다. 홈은 여기서 제 자리수를 짓는다. */
export const DIGITS = {rate: 3, bp: 1, pct: 2, px: 2} as const
export type NumKind = keyof typeof DIGITS

/**
 * 가격·환율은 **종목마다 자리수가 다르다** [OWNER 2026-11-23 — 앞의 「일괄 2자리」를 덮는다].
 *
 * 앞 판은 `px` 를 전부 2자리로 찍었고 그래서 **`EURUSD 1.0969` 가 `1.10` 이 됐다** —
 * 메이저는 네 번째 자리가 **1핍**이라 그 자리를 지우면 하루 움직임이 안 보인다.
 * 시장이 호가하는 자리를 그대로 쓴다:
 *
 *   · 메이저(`EURUSD`·`GBPUSD`·`AUDUSD`·`NZDUSD`·`USDCHF`·`USDCAD`·`USDCNH`) **4**
 *   · 엔 짝(`USDJPY`·`EURJPY`·`CHFJPY`) **2** — 엔의 1핍이 0.01 이다
 *   · 원화 짝(`USDKRW`·`JPYKRW`(100엔당)·`CNYKRW`·`EURKRW`) **2**
 *   · 지수(`DXY`) **2**
 *   · 원유(`WTI`·`Brent`) **2** · 금 **2** · 천연가스 **3**(헨리허브는 0.001 호가) ·
 *     구리 **4**(USD/lb, 0.0005 호가)
 *
 * ⚠ **덤프에 `digits` 가 없다** — 실측 2026-11-23: `fx_bbg.json` 의 어느 계열에도 그 열이
 *   없어서 `lib/home.ts::priceRow` 의 `r.digits ?? 2` 가 **늘 2** 로 떨어진다. 그래서
 *   「원천이 주는 대로」가 지금은 불가능하고, 이 표가 그 자리를 대신한다. 덤프가 그 열을
 *   싣는 날 `pxDigitsOf` 의 기본값이 그것을 쓴다(이미 그렇게 받는다).
 * ⚠ 변화 칸도 **같은 자리수**다(명세) — `%` 열만 늘 2 다.
 */
const PX_DIGITS: Readonly<Record<string, number>> = {
  EURUSD: 4, GBPUSD: 4, AUDUSD: 4, NZDUSD: 4, USDCHF: 4, USDCAD: 4, USDCNH: 4,
  USDJPY: 2, EURJPY: 2, CHFJPY: 2,
  USDKRW: 2, JPYKRW: 2, CNYKRW: 2, EURKRW: 2,
  DXY: 2,
  WTI: 2, Brent: 2, 금: 2, 천연가스: 3, 구리: 4,
}

/** 그 종목의 자리수. 모르는 줄이면 **덤프가 말한 자리수**(없으면 2). */
export function pxDigitsOf(label: string, fallback: number = DIGITS.px): number {
  return PX_DIGITS[label] ?? fallback
}

/** 수 하나를 그 열의 자리수로 찍는다. `digits` 를 주면 **그것이 이긴다**(종목별 환율).
 *  못 잰 값은 `null` 을 돌려준다(부르는 쪽이 `n/a` 를 적는다). */
export function fixed(
  value: number | null | undefined,
  kind: NumKind,
  digits?: number,
): string | null {
  if (value == null || !Number.isFinite(value)) return null
  const d = digits ?? DIGITS[kind]
  //   `-0.00` 을 안 만든다 — 반올림해서 0 이면 그냥 0 이다.
  const v = Number(value.toFixed(d))
  return (v === 0 ? 0 : v).toFixed(d)
}

/** 부호 붙은 수 — **`0` 에는 부호를 안 붙인다**(`+0`·`-0` 금지) [OWNER 2026-11-23]. */
export function signedFixed(
  value: number | null | undefined,
  kind: NumKind,
  digits?: number,
): string | null {
  const s = fixed(value, kind, digits)
  if (s === null) return null
  const v = Number(s)
  return v > 0 ? `+${s}` : s
}
