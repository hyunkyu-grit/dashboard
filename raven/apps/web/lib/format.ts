/* 좋/나쁨과 서식을 «짓는» 단 한 곳.
 *
 * 왜 한 곳인가: 색 클래스를 쓰는 자리마다 `'sr-good'` 을 손으로 적으면, 코드가
 * **무엇의** 변화분인지 말하지 않는다. 여기를 거치면 인자 이름이 그걸 말하고,
 * `guards/direction-color` 가 그 이름으로 「캐리에 색을 걸었다」를 잡을 수 있다.
 *
 * ★ [OWNER 2026-11-02] **「우리한테 좋은 건 초록색, 나쁜 건 빨간색」** — 이 한 줄이
 *   축을 하나에서 둘로 쪼갰다:
 *
 *     수의 움직임 (`Direction`)  — 올랐나 내렸나.        → **글리프** ↗↘
 *     우리에게 좋은가 (`Tone`)   — 좋은가 나쁜가.        → **색과 틴트**
 *
 *   둘이 어긋나는 것이 정상이다. 금리가 3bp 내리면 **↘ 가 초록**이다 — 수는 내렸고(↘)
 *   채권은 강세라 우리에게 좋다(초록). 글리프까지 같이 뒤집으면 화살표가 거짓말을 하고,
 *   그러면 수를 읽을 수가 없다.
 *
 * 캐논:
 *  · 색은 **변화분에만.** 수준(레벨)은 잉크다.
 *  · 변화 셀은 **네 부품 한 벌** — 틴트 + 색 + 글리프 + 무부호.
 *  · 부호를 글자로 또 적지 않는다. 글리프와 색이 이미 말한다.
 *  · 「0」과 「아직 못 잰다」를 섞지 않는다 — `null` 은 flat 이 아니다.
 */

/** 수가 어디로 갔나. **글리프**가 이걸 따른다. */
/* 못 잰 칸 — **한 글자, 한 자리.**
 *
 * [OWNER 2026-11-03 「코이핀 복제」] 코이핀은 `ecal` 의 `Actual: -` 과 `gyld` 행렬의 빈 칸을
 * 모두 **`-`** 로 둔다. 우리는 가운뎃점을 37개 파일에 흩어 적었고, 두 레인이 각자 고치다
 * **같은 행 안에 글리프가 둘**이 된 일이 났다(잉크 칸 `-`, 변화 칸 `·`).
 *
 * ★ 이건 **「0」이 아니다.** 「아직 못 잼」이다. 둘을 섞지 않는 것이 이 리포의 규약이고,
 *   글자가 갈리면 그 규약이 화면에서 안 보인다.
 * ⚠ 구분자로 쓰는 ` · `(앞뒤 공백)는 다른 물건이다 — 그건 그대로 둔다.
 */
export const MISSING = '-'

export type Direction = 'up' | 'down' | 'flat'

/** 우리에게 어떤가. **색과 틴트**가 이걸 따른다. */
export type Tone = 'good' | 'bad' | 'flat'

/**
 * 이 수가 **어느 쪽으로 가면 우리에게 좋은가.** 칸마다 다르므로 부르는 쪽이 말한다.
 *
 *   `'down'` — 금리 · 수익률. 내리면 채권 강세라 좋다. **이 데스크의 기본값.**
 *   `'up'`   — 가격(국채선물·현물) · 순매수. 오르면 좋다.
 *   `'none'` — **좋지도 나쁘지도 않다.** 색을 아예 안 입힌다.
 *
 * `'none'` 이 있어야 하는 까닭: 저평가·z·스코어·커브 기울기는 「싸냐 비싸냐」이고
 * 「좋냐 나쁘냐」가 아니다 — 그게 좋은지는 **포지션을 알아야** 말할 수 있는데 우리는
 * 포지션을 모른다. 캐논이 「z 의 부호는 방향이 아니다」라고 적은 양이 정확히 이것이다.
 * 기본값에 맡기면 「저평가가 줄었다 = 나쁘다」라는 **근거 없는 말**을 화면이 하게 된다.
 *
 * 기본이 `'down'` 인 까닭: 이 데스크 화면의 변화 칸은 대부분 금리(bp)다. 다만 **기본값에
 * 기대는 것은 조용히 틀리는 길**이므로, 가격·수량 칸에서는 반드시 `'up'` 을 적어라.
 */
export type Good = 'up' | 'down' | 'none'

/** 부호 → 수의 움직임. `null`·`NaN` 은 **방향이 없다**(못 잰 것이지 0 이 아니다). */
export function directionOf(delta: number | null | undefined): Direction | null {
  if (delta == null || Number.isNaN(delta)) return null
  if (delta > 0) return 'up'
  if (delta < 0) return 'down'
  return 'flat'
}

/** 부호 + 「어느 쪽이 좋은가」 → 좋/나쁨. 색은 이것만 본다.
 *
 *  `null` 을 두 가지 경우에 돌려준다. 둘 다 **색이 없다**가 맞는 답이다:
 *    · 못 잰 값(`delta` 가 `null`) — 모르는 것에 색을 입히면 거짓말이다.
 *    · 좋/나쁨이 없는 양(`good === 'none'`) — 색을 입히면 없는 판단을 지어내는 것이다. */
export function toneOf(delta: number | null | undefined, good: Good = 'down'): Tone | null {
  if (good === 'none') return null
  const d = directionOf(delta)
  if (d === null) return null
  if (d === 'flat') return 'flat'
  return d === good ? 'good' : 'bad'
}

/* ★ 클래스 이름을 «통째로» 적는다. `` `sr-${t}` `` 로 조립하면 짧지만, 그러면 소스 어디에도
 * 「sr-good」 이라는 글자가 없어서 **grep 으로 출처를 찾을 수 없다.** 가드도 못 찾는다.
 * 이 파일이 색 클래스의 유일한 정의처라는 사실 자체가 검사 대상이므로 글자로 남긴다. */
const TEXT: Record<Tone, string> = {
  good: 'sr-good',
  bad: 'sr-bad',
  flat: 'sr-flat',
}
const TINT: Record<Tone, string> = {
  good: 'sr-good-tint',
  bad: 'sr-bad-tint',
  flat: 'sr-flat-tint',
}

/** 글자색 클래스. 못 잰 것은 색이 없다. */
export function toneClass(delta: number | null | undefined, good: Good = 'down'): string {
  const t = toneOf(delta, good)
  return t ? TEXT[t] : ''
}

/** 바탕 틴트 클래스. 글자색과 짝이다 — 둘 중 하나만 쓰면 네 부품이 깨진다. */
export function tintClass(delta: number | null | undefined, good: Good = 'down'): string {
  const t = toneOf(delta, good)
  return t ? TINT[t] : ''
}

/** 글리프. **수의 움직임**을 따른다 — 좋/나쁨이 아니다.
 *  0 에는 글리프가 없다 — 「안 움직였다」에 화살표를 그리면 거짓말이다. */
export function directionGlyph(delta: number | null | undefined): string {
  const d = directionOf(delta)
  if (d === 'up') return '↗'
  if (d === 'down') return '↘'
  return ''
}

/** 부호를 **지운** 수. 방향은 색과 글리프가 말하므로 숫자에 또 적지 않는다.
 *  못 잰 것은 빈 문자열이 아니라 호출한 쪽이 빈 상태로 그린다(여기서 '—' 를 지어내지 않는다).
 *
 *  ★ `toFixed` 가 아니라 `toLocaleString` 이다. 앞 판은 `toFixed` 였고, bp 처럼 작은 수만
 *  쓰는 동안은 같아 보였다. 수급 칸(억원)이 생기자 **248만억이 `2487060.0` 으로** 찍혔다 —
 *  바로 아래 `signed()`(옛 이름 `accounting()`)는 처음부터 천단위를 넣고 있었으니
 *  **같은 일을 두 자리에서 다르게 하고 있었던 것**이다. 쉼표를 넣는 규칙은 한 가지여야 한다. */
export function unsignedDelta(delta: number | null | undefined, digits = BP_DIGITS): string {
  if (delta == null || Number.isNaN(delta)) return ''
  return Math.abs(delta).toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** 레벨(수준). **색을 입히지 않는다** — 색은 변화의 것이다.
 *
 *  ⚠ **고정 자리**다(`3.74 → 3.740`). 2026-11-03 오너 규칙은 금리에서 뒤따르는 0 을
 *  버리라고 했으므로 금리·수준에는 아래 `rate()` 를 쓴다. 이 함수를 그대로 두는 까닭은
 *  가격·지수처럼 **자리를 고정해야 열이 안 떠는 수**가 아직 많고, 그 화면들은 다른 레인의
 *  것이라 한꺼번에 못 옮기기 때문이다. 옮길 자리 목록은 이 레인의 보고에 있다. */
export function level(value: number | null | undefined, digits = 3): string {
  if (value == null || Number.isNaN(value)) return ''
  return value.toFixed(digits)
}

/* ── 수 표기 [OWNER 2026-11-03] ─────────────────────────────────────────────────
 * 「소수는 금리 같은 거는 **필요없으면 안 띄우고, 띄워야 하면 3자리까지**.
 *  bp는 **필요없어도 1자리까지** 띄우기」
 *
 * ★ 이 둘은 **서로 반대**다. 금리는 자리가 «가변»(뒤따르는 0 을 버린다)이고 bp 는
 *   «고정»(없는 자리도 세운다)이다. 그래서 `digits` 를 받는 한 함수로 두지 않고 **함수를
 *   둘로** 둔다 — 부르는 쪽이 자리를 고르게 하면, 고르는 자리가 많아진 만큼 한 자리는
 *   반드시 다르게 고른다(그게 `level(x, 3)`·`signed(x, 1)` 이 섞여 있던 까닭이다).
 *
 * ⚠ **부호 표기는 바꾸지 않았다**(2026-11-03 당시). [OWNER 2026-11-02] 「음수는 괄호」가
 *   그대로 섰다 — 오너의 2026-11-03 지시는 자리 수에 대한 것이고 부호에 대한 것이
 *   아니었다. [대체 2026-11-06, job5] **그 괄호 자체가 지금은 없다** — 아래 「음수 표기」
 *   절 참조. 지금 갈림:
 *     · % 수준 → 마이너스 기호 (`rate`, `level` 과 같다)
 *     · bp 수준 → 마이너스 기호 (`bp`, `signed` 와 같다)
 *     · 변화분 → 무부호 + 글리프 + 색 (`DeltaCell`)
 */

/** 금리·수준(%)의 **최대** 소수 자리. */
export const RATE_MAX_DIGITS = 3
/** bp 의 **정확한** 소수 자리. 필요 없어도 세운다. */
export const BP_DIGITS = 1

/** 못 잴 수인가. `null`·`undefined`·`NaN`·`±Infinity` 는 **수가 아니다** —
 *  화면에 「∞」나 「NaN」이 서면 그건 자료가 아니라 사고다. */
function unmeasured(value: number | null | undefined): boolean {
  return value == null || !Number.isFinite(value)
}

/** 반올림해서 0 이 된 음수의 `-` 를 지운다. `-0` 은 수가 아니다 —
 *  「0.0」에 마이너스가 붙으면 읽는 사람이 방향을 읽어 버린다. */
function dropNegativeZero(s: string): string {
  return /^-[0.,]+$/.test(s) ? s.slice(1) : s
}

/**
 * 금리·수준(%). **뒤따르는 0 을 버리고 최대 3자리.** `3.740 → 3.74` · `4.000 → 4` ·
 * `3.7405 → 3.741`.
 *
 * 자리를 인자로 받지 않는다 — 받으면 그 순간 규칙이 호출부의 것이 된다.
 * 가격·지수처럼 자리를 **고정해야** 하는 수는 `level()` 이 맡는다(단위가 다른 물건이다).
 */
export function rate(value: number | null | undefined): string {
  if (unmeasured(value)) return ''
  return dropNegativeZero(
    (value as number).toLocaleString('ko-KR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: RATE_MAX_DIGITS,
    }),
  )
}

/**
 * bp **수준**. 필요 없어도 소수 **정확히 한 자리**. `3 → 3.0` · `3.46 → 3.5` · `0 → 0.0`.
 * 음수는 빼기표(`-12.5 → -12.5`) — [job5 2026-11-06] `signed(x, 1)` 과 같은 글자다.
 *
 * ⚠ **변화분에 쓰지 않는다.** 변화분은 `DeltaCell`(무부호 + 글리프 + 색)이고, 거기에
 *   부호를 또 붙이면 같은 말을 세 번 한다.
 */
export function bp(value: number | null | undefined): string {
  if (unmeasured(value)) return ''
  const v = value as number
  /* ★ **크기를 반올림하고 부호를 다시 붙인다.** `Math.round(-34.5)` 는 `-34` 라
     (0.5 가 +∞ 쪽으로 간다) 음수에서만 한 자리가 달라진다 — `Intl` 의 기본은 0 에서
     멀어지는 쪽이므로 그쪽에 맞춘다. 맞추지 않으면 −3.45 와 +3.45 가 다르게 찍힌다. */
  const p = 10 ** BP_DIGITS
  const mag = Math.round(Math.abs(v) * p) / p
  /* 반올림해서 0 이 되면 **음수가 아니다** — 부호를 안 붙인다. */
  return signed(mag === 0 ? 0 : v < 0 ? -mag : mag, BP_DIGITS)
}

/** 억/조. 한국 데스크는 K/M/B 를 안 읽는다.
 *  단위를 숫자에 붙이지 않고 **열 머리에** 두는 것이 기본이라, 여기서는 수만 만든다. */
export function eokman(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return ''
  return signed(Math.round(value), 0)
}

/* ── 음수 표기 ──────────────────────────────────────────────────────────────
 * [대체 2026-11-06, job5] **음수는 빼기표.** `-1,234` 이지 `(1,234)` 가 아니다.
 *
 * ⚠ **이 규칙은 뒤집힌 것이다.** [OWNER 2026-11-02] 는 「음수는 괄호」였다 — 데스크
 * 주간 리포트가 회계 관례(괄호)로 나가서였다. [OWNER 2026-11-04 커브 명세] 가 커브
 * 섹션에서 먼저 빼기표를 요구했고(`cv*` 서식기, `fixed()`), [OWNER 2026-11-05] 가
 * 「어디서나 마이너스 표기」로 **전역으로 일반화했다** — 괄호 쪽이 예외가 아니라
 * **없어지는 쪽**이다. 옛 이름 `accounting()`(= 회계 관례 = 괄호)은 그 자체로 낡은
 * 규칙의 이름이라 **지우고** `signed()` 로 바꿨다 — 29개 파일의 164개 호출부를 한
 * 판에 옮겼다(`docs/DECISIONS.md` 의 「38개 호출부」 추정은 재서 보니 틀렸다 — 실제
 * 164개다. `grep -c '\baccounting('` 로 다시 셀 수 있다).
 *
 * ⚠ **변화 셀(`DeltaCell`)은 여기 해당하지 않는다.** 거기는 무부호 + 글리프(↗↘) + 색
 * 네 부품이 말한다. 부호를 또 붙이면 같은 말을 세 번 하게 되고, 글리프와 부호가
 * 서로 다른 방향을 가리키는 날이 온다. 둘을 섞지 않는다:
 *   · 변화분 → `DeltaCell` (무부호·글리프·색)
 *   · 그 밖의 수 → `signed` (음수는 빼기표)
 */
export function signed(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return ''
  const body = Math.abs(value).toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return value < 0 ? `-${body}` : body
}

/* ── 커브 섹션의 서식기 한 벌 — **글자로 가는 유일한 길**(툴팁 포함) ──────────────
 *
 * [OWNER 2026-11-04 명세] 「Yields 3 dp; spreads and bp changes 1 dp; futures price 2 dp;
 *  cheapness 3 dp; σ 1 dp; σ change 2 dp; percentiles 1 dp %. Negatives "-", never
 *  parentheses. Signed changes always carry + or -. No arrows. Units in column headers,
 *  not in every cell. No raw floats.」
 *
 * ⚠ [대체 2026-11-06, job5] **더는 두 규약이 아니다.** 이 문단은 원래 이 파일 위쪽의
 *   `bp()`·`accounting()` 이 괄호(2026-11-02 규약)를 쓰고 커브 명세는 빼기표를 요구해서
 *   **둘이 갈렸다**고 적고 있었다. [OWNER 2026-11-05] 가 「어디서나 마이너스」로
 *   일반화하며 그 갈림이 없어졌다 — 위쪽 `signed()`·`bp()` 도 지금은 빼기표다.
 *   이름을 **그래도 갈라 둔 까닭**은 바로 위 문단의 것(고정 자리 대 가변 자리)이지,
 *   더는 괄호 대 빼기표가 아니다.
 *   ⇒ 커브 섹션은 아래 `cv*` 를 쓰고, 다른 화면은 위쪽 `signed()`/`bp()` 를 쓴다.
 *   ⇒ **같은 규약을 두 벌로 짠 것을 하나로 합칠지는 오너 결정**(`CURVE_SECTION_DIAG.md`).
 *
 * ★ 자리 수를 호출부가 고르지 못하게 한다. 「이 칸만 두 자리」가 한 번 생기면 같은 수가
 *   화면마다 다르게 찍히고, 그때부터 트레이더가 두 칸을 비교하지 못한다.
 */

/** 고정 자리로 찍고 **음수는 빼기표**. 못 잰 수는 `MISSING`. */
function fixed(value: number | null | undefined, digits: number, sign = false): string {
  if (unmeasured(value)) return MISSING
  const v = value as number
  const p = 10 ** digits
  //  크기를 반올림하고 부호를 다시 붙인다 — 음수에서 한 자리가 달라지지 않게(위 `bp()` 와 같은 까닭).
  const mag = Math.round(Math.abs(v) * p) / p
  const zero = mag === 0
  const body = mag.toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  if (zero) return sign ? `+${body}` : body
  if (v < 0) return `-${body}`
  return sign ? `+${body}` : body
}

/** 금리·수준 % — **세 자리 고정**. `3.74 → 3.740` */
export const cvRate = (v: number | null | undefined) => fixed(v, 3)
/** 스프레드 수준 bp — 한 자리. 부호는 값이 음수일 때만. */
export const cvBp = (v: number | null | undefined) => fixed(v, 1)
/** 변화분 bp — 한 자리이고 **늘 부호를 단다**. `+3.0` · `-3.0` · `+0.0` */
export const cvChg = (v: number | null | undefined) => fixed(v, 1, true)
/** 국채선물 가격 — 두 자리. */
export const cvPrice = (v: number | null | undefined) => fixed(v, 2)
/** 저평가(cheapness) — 세 자리, 부호를 단다. */
export const cvCheap = (v: number | null | undefined) => fixed(v, 3, true)
/** σ — 한 자리. */
export const cvSigma = (v: number | null | undefined) => fixed(v, 1)
/** σ 변화 — 두 자리, 부호를 단다. */
export const cvSigmaChg = (v: number | null | undefined) => fixed(v, 2, true)
/** 백분위 — 한 자리. 단위(%)는 **열 머리**에 둔다. */
export const cvPct = (v: number | null | undefined) => fixed(v, 1)
/** 비율(C+R/σ 같은 무단위 수) — 2자리 · 부호 있음. 커브 명세 「C+R/σ」. */
export const cvRatio = (v: number | null | undefined) => fixed(v, 2, true)
/** 벌어짐(DTS) — 세 자리, 부호를 단다. z 가 아니므로 σ 라 부르지 않는다. */
export const cvWiden = (v: number | null | undefined) => fixed(v, 3, true)
/** 꼬리 배수 — 두 자리 + `x`. 단위가 한 글자라 **여기서는** 수에 붙인다(열 머리가 「꼬리」다). */
export function cvTail(v: number | null | undefined): string {
  return unmeasured(v) ? MISSING : `${fixed(v, 2)}x`
}
/** 만원 — 반올림 정수, 음수는 빼기표. */
export const cvManwon = (v: number | null | undefined) =>
  unmeasured(v) ? MISSING : fixed(Math.round(v as number), 0)

/* ── 주체 표기 지도 ───────────────────────────────────────────────────────────
 *
 * [OWNER 2026-11-10] 「**증권사 = 금융투자**」. 원천 표의 **열 이름**은 `증권사` 이고
 * 시장이 쓰는 말은 **금융투자**다. 크레딧의 `sectorLabel()` 과 같은 문제이고 같은 답이다:
 * **짝짓는 열쇠는 원천 이름으로 두고, 보이는 글자는 한 지도에서만** 나온다.
 *
 * ★ 왜 `lib/flow.ts` 가 아니라 여기인가 — 2026-11-10 실측.
 *   처음에 `lib/flow.ts` 에 두고 수급 탭의 자료 창구(`flow/_data.ts`)로 내보냈더니
 *   `'use client'` 부품(`flow/series/Picker.tsx`)이 그것을 **런타임 import** 하면서
 *   창구가 끌고 있는 `node:fs` 가 클라이언트 꾸러미에 딸려 들어갔다.
 *   ⇒ 터보팩이 **`TurbopackInternalError: Failed to write app endpoint`** 로 죽고
 *     그 화면만 **500**, 게이트는 「`<main>` 이 없다 — 못 쟀다」로 울렸다.
 *     ⚠ 오류 글자가 `fs` 를 한 마디도 안 한다 — **원인과 증상이 멀다.**
 *   ⇒ **규칙**: 서버 자료 창구(`_data.ts`·`lib/flow.ts`…)에서 «타입 아닌 것»을
 *     클라이언트 부품으로 가져오지 마라. 순수한 글자·서식은 **이 파일**이 집이다.
 *     타입만 가져오는 것은 지워지므로 안전하다.
 */
const INVESTOR_LABEL: Record<string, string> = { 증권사: '금융투자' }

/**
 * 덤프 열쇠 → 화면 글자. 지도에 없으면 **그대로** 쓴다(모르는 이름을 지어내지 않는다).
 *
 * ⚠ 이름만의 문제가 아니다(실측 2026-11-10): 일별 표의 `증권사` 열은 **정말 비어 있고**
 *   (최근 1년 0/29,890) 그 주체의 일별 수급은 **다른 표에 있다** —
 *   `DB_FI(by ky).ktb_investor.financial_investment`(781,487행 · 2015-01-02~).
 *   같은 날 대사(2026-11-09 국고채권): 외국인 −1,729 ↔ −1,731 · 개인 269 ↔ 269
 *   (저쪽 단위 **백만원**) ⇒ 같은 물건이다. 그래서 화면은 「미수집」이 아니라
 *   **「이 표에 없음」**이라 적는다 — 「원천에 없다」는 거짓이기 때문이다.
 */
export function investorLabel(key: string): string {
  return INVESTOR_LABEL[key] ?? key
}

/**
 * KST 기준 오늘. 서버가 이 PC 라 로컬이 KST 다 — 그래도 자리를 한 곳으로 모은다.
 *
 * ★★★ 2026-11-11 — **`lib/today.ts` 에서 여기로 옮겼다.** 이 함수는 날짜를 **글자로
 *   옮길 뿐 아무것도 셈하지 않는다.** 그런데 셈 모듈(`lib/today`) 안에 있어서, 날짜
 *   하나가 필요한 화면 열하나가 **셈 모듈을 직접 import 해야 했다** — 그 열하나가
 *   `guards/calc-import-allowance.json` 의 빚으로 기록돼 있었다(`@/lib/today` 값 import
 *   12건 중 **11건이 이 함수 하나**였다).
 *   ⇒ 이미 적혀 있던 규칙대로 옮겼다 — `_입구_판단_규칙`: 「셈하지 않고 글자로 옮기는
 *     것은 **입구에 더한다**. 허용량을 올리면 «없앨 수 없는 것을 빚으로 기록하는» 거짓이
 *     생긴다.」 `koNum` 이 들어온 그 까닭과 같은 모양이다.
 *   ⚠ `lib/today.ts` 에 **재수출을 두지 않는다**(두 번째 판본 금지) — 부르는 자리 열다섯을
 *     전부 옮겼다.
 */
export function todayStamp(now = new Date()): { iso: string; stamp: string } {
  const y = now.getFullYear()
  const m = `${now.getMonth() + 1}`.padStart(2, '0')
  const d = `${now.getDate()}`.padStart(2, '0')
  return { iso: `${y}-${m}-${d}`, stamp: `${y}${m}${d}` }
}

/* ══ 「어느 백분위인가」 — **낱말을 한 곳에서 짓는다** (DEFS-LOCK D1, 2026-11-12) ═══
 *
 * ★★★ **같은 낱말이 두 통계를 가리키고 있었다.** `EXPLORE_SPEC.md` Step 3 §B 가 센 자리:
 *
 *     「52주 자리」 (`scan/rv`)              = **랭크 백분위** — 창 안에서 지금값 이하 관측의 비율
 *                                             `v2:backend/app/rv.py::rank_pct:714-720`
 *     「1년 자리」   (`scan/ta`·일봉·커브·매크로) = **min-max 위치** — (지금−최저)/(최고−최저)
 *                                             `scripts/dump_macro_common.py::range_pos:104-120`
 *
 *   분포가 치우치면 두 수가 크게 갈린다. `rank_pct` 의 독스트링이 「기존 `pct`(52주 min-max
 *   위치)와 **다른 통계라 다른 이름**을 쓴다」라고 이미 적어 뒀는데, **화면의 낱말이 둘을
 *   같은 꼴로 불러서** 그 구분이 UI 에서 사라져 있었다.
 *
 * ⇒ 셈은 **둘 다 남긴다**(지우는 결정이 아니다). 낱말만 가른다:
 *      랭크 백분위  → 「52주 순위%」
 *      min-max 위치 → 「1년 자리」   ⟵ 2026-12-02 에 이 낱말로 **합쳤다**(아래 ★★★)
 *
 * ⚠ **여기 말고 어디에도 이 낱말을 적지 않는다.** 화면마다 적으면 다음에 또 갈린다 —
 *   그게 애초에 이 결함이 생긴 꼴이다(`investorLabel` 을 여기 둔 것과 같은 까닭).
 * ⚠ 파이썬 브리프(`02_apps/imx-brief`)가 이 두 수를 글자로 적게 되면 **같은 낱말을
 *   써야 한다** — 그쪽은 TS 를 import 못 하므로 `lib/registry.json` 으로 내릴 자리다.
 *   지금 브리프는 이 둘을 안 적어서 미루었다(`DEFS_LOCK_REPORT.md` §잔여 위험).
 */

/** 랭크 백분위의 이름 — 창 안에서 **지금값 이하 관측의 비율**(%). */
export const RANK_PCT_WORD = '52주 순위%'
/** 그 한 줄 정의 — 열 머리 tooltip 이 그대로 쓴다. */
export const RANK_PCT_DEF =
  '52주 순위% — 최근 252관측 가운데 지금값 이하인 것의 비율(랭크 백분위). 최저~최고 사이 위치가 아니다.'

/**
 * min-max 위치의 이름 — `(지금 − 최저) / (최고 − 최저)`(%).
 *
 * ★★★ **2026-12-02 에 「1년 범위 위치」에서 「1년 자리」로 바꿨다** [OWNER 2026-12-02 2]
 *   「rename it to 「1년 자리」 everywhere (**one name for one meaning**, owner rule
 *   2026-11-26)」.
 *   ⚠ 그 전까지 같은 수에 **이름이 둘**이었다 — 열 머리는 `RANGE_POS_HEAD`(「1년 자리」),
 *     말풍선·본문은 `RANGE_POS_WORD`(「1년 범위 위치」). 한 수에 두 이름이면 트레이더가
 *     **둘을 다른 것으로 읽는다**(이 절이 애초에 생긴 그 병이고, 이번엔 우리가 냈다).
 *   ★ 덤으로 **105px 문제가 사라졌다**: 긴 이름(「1년 범위 위치 %」 88.8px ⇒ 칸 105)은
 *     `curve/spreads`(여유 0)에서 가로 구르기를 만들었다. 짧은 이름은 **80px** 에 든다.
 * ⇒ 아래 `RANGE_POS_HEAD` 는 이제 **이 상수의 별칭**이다 — 두 자리에 적지 않는다.
 */
export const RANGE_POS_WORD = '1년 자리'
/**
 * **열 머리** — 이 리포의 모든 표에서 **같은 글자**다 [OWNER 2026-11-30 · 1.3].
 *
 * ★★★ 전에는 셋이 제각각이었다 — `curve/credit` 「금리」 · `curve/rates` 「1년」 ·
 *   `curve/spreads` 「1년 자리」. **같은 수인데 머리가 셋**이면 트레이더가 셋을 다른
 *   것으로 읽는다(특히 「금리」는 **수준**으로 읽힌다 — 이 칸은 수준이 아니라 **자리**다).
 * ★ 뜻은 머리에 안 적는다. **머리 툴팁**(`RANGE_POS_DEF`)이 적는다.
 *
 * ★★★ **2026-12-02 에 「1Y 자리」에서 되돌렸다** [OWNER A.4] 「keep the **full label**.
 *   Size the column to the measured Hangul width under the real font stack … taking the
 *   width from other columns on the same table; **if any table then needs horizontal
 *   scroll, report it instead of abbreviating**.」
 *   ⚠ 2026-11-20 에 「1년 범위 위치 %」(100px)가 안 들어가서 **글자를 줄였고**, 그 뒤
 *     「1Y」로 한 번 더 줄었다. 오너가 그 방향을 닫았다 — **칸을 늘리고 글자를 지킨다.**
 *   실측 2026-12-02(깔린 서체 `600 14px Figtree…` · 머리 칸 여백 8+8):
 *     `1Y 자리 %` **57.31px** · `1년 자리 %` **60.81px** · `1년 범위 위치 %` 88.8px
 *     ⇒ 72px 칸의 속은 **56px** 이라 **줄이기 전에도 1.3px 모자랐다**(접히지는 않았다).
 *     ⇒ 칸을 **80** 으로 한다(60.81 + 16 = 76.81 올림). 「1년 범위 위치」까지 되살리려면
 *       **105px** 이 필요하고 그것은 `curve/spreads`(여유 0)에서 가로 구르기를 만든다 —
 *       그래서 **오너가 쓴 낱말**(「1년 자리」)까지만 되돌리고 이 사실을 적는다.
 * ⚠ 칸 폭은 부르는 쪽(`RatesTab`·`SpreadsTab`·`CreditTab`)이 **80** 으로 적는다.
 */
export const RANGE_POS_HEAD = RANGE_POS_WORD
/** 그 한 줄 정의. */
export const RANGE_POS_DEF =
  '1년 자리 — (지금 − 250일 최저) ÷ (최고 − 최저) × 100. 순위 백분위가 아니라 폭 안의 자리다.'

/* ══ 비용 — **단위와 기준을 같이 적는다** (DEFS-LOCK D4) ═════════════════════════
 *
 * ★★★ 숫자 `0.5` 가 리포 안에서 **세 물건**이었다(`EXPLORE_SPEC.md` Q28):
 *
 *     MR(보드·계획·전략)  `COST_BP = 0.5`      bp · **거래 한 번**   `v2:…/mrplan.py:103`
 *     추세 엔진(슬리브)    `COST_TICKS = 0.5`   틱 · **편도**         `v2:…/ctabacktest.py:61-63`
 *     기술지표 평가 레인    `COST = 1.0`         bp · **왕복**         `01_research/ktb-macro-ta/ta_classic.py:38`
 *
 *   셋이 같은 화면에 나란히 설 수 있는데 단위가 안 적혀 있으면 읽는 사람이 더한다.
 *
 * ⇒ **엔진 입력은 한 자도 안 바꾼다.** 보여 줄 때만 「bp 왕복」 한 자로 옮기고, 원래
 *   기준을 괄호로 같이 적는다. 그래서 되짚을 수 있다.
 *
 * ⚠ 틱 → bp 는 **계열을 알아야 한다.** 국채선물의 틱(가격 0.01)이 몇 bp 인가는 그 종목의
 *   «가격/금리 기울기»이고 만기마다 다르다(3년 ≈ 2.77 · 10년 ≈ 7.93 — `scan_ta.json` 의
 *   `md`). 그래서 이 함수는 **기울기를 받아야만** 틱을 bp 로 옮기고, 안 받으면 틱 그대로
 *   적는다 — 지어낸 환산을 숫자처럼 보이게 하지 않는다.
 */

export type CostBasis = 'per-trade-bp' | 'one-way-ticks' | 'round-trip-bp'

/** 비용 한 줄 — 「bp 왕복」으로 옮긴 수와, 원래 적힌 기준. */
export type CostLabel = {
  /** 왕복 bp. 옮길 수 없으면(틱인데 기울기를 안 줬다) `null`. */
  roundTripBp: number | null
  /** 화면에 그대로 적는 글자. */
  text: string
}

/**
 * 셋을 **bp 왕복** 한 자로. 엔진에 넣는 값은 건드리지 않는다.
 *
 * `slopePxPerBp` 는 「1bp 가 가격 몇 포인트인가」(= 수정듀레이션 ÷ 100 꼴). 틱 기준일 때만 쓴다.
 */
export function costLabel(
  value: number,
  basis: CostBasis,
  opts: { slopePxPerBp?: number | null; tickPx?: number } = {},
): CostLabel {
  const { slopePxPerBp = null, tickPx = 0.01 } = opts
  if (basis === 'round-trip-bp') {
    return { roundTripBp: value, text: `${value.toFixed(2)}bp 왕복` }
  }
  if (basis === 'per-trade-bp') {
    return {
      roundTripBp: value * 2,
      text: `${(value * 2).toFixed(2)}bp 왕복 (거래 한 번 ${value.toFixed(2)}bp)`,
    }
  }
  /* 편도 틱 — 왕복은 두 번이고, bp 로는 기울기가 있어야 옮긴다. */
  const ticksRoundTrip = value * 2
  if (slopePxPerBp == null || slopePxPerBp <= 0) {
    return {
      roundTripBp: null,
      text: `${ticksRoundTrip.toFixed(2)}틱 왕복 (편도 ${value.toFixed(2)}틱 · bp 환산은 계열 기울기가 있어야 한다)`,
    }
  }
  const bpRt = (ticksRoundTrip * tickPx) / slopePxPerBp
  return {
    roundTripBp: bpRt,
    text: `${bpRt.toFixed(2)}bp 왕복 (편도 ${value.toFixed(2)}틱)`,
  }
}
