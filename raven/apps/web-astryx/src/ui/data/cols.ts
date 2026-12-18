/* 표의 **폭 규칙 한 벌** [OWNER 2026-11-20].
 *
 * 「Label column: width = widest label (+ checkbox + color chip) with a cap; never takes slack.
 *  Numeric columns: fixed widths by type … from one table of constants.
 *  Table width = sum of columns, not 100%.」
 *
 * ── 왜 한 곳인가 (실측 2026-11-20 · 1920) ───────────────────────────────────
 * Astryx `Table` 은 **제 그릇을 채우고**, 이 앱의 표는 이름 열만 `proportional` 이라
 * **남는 폭이 전부 그 열로 갔다**:
 *   · `home/now` Global Yields — 이름 열 **570px** 에 글자 잉크는 **81px**(빈 폭 489)
 *   · `scan/rv` 섹터×테너 — 260 ↔ 84 (176) · `macro/global` 나라×테너 — 163 ↔ 42 (121)
 * 그래서 이름과 첫 수가 **반 화면만큼** 떨어져 「이 수가 저 줄의 것인가」를 눈이 못 잇는다.
 * ⇒ 이름 열은 **글자가 요구하는 만큼만** 갖고, 남는 폭은 **카드 오른쪽에 비워 두거나**
 *   (`fit`) **수 열들이 고르게 나눠 갖는다**(`spread`). 이름 열로는 **다시 안 간다.**
 *
 * ── 글자 폭을 어떻게 아나 ───────────────────────────────────────────────────
 * 서버에서 짜는 폭이라 DOM 을 못 잰다 ⇒ **글자 종류별 한 글자 폭**으로 어림한다.
 * 수는 추측이 아니라 **브라우저에서 캔버스로 잰 값**이다(Figtree 14px, 이 앱의 표 서체):
 *   한글/CJK **14.0** · 숫자 7.9 · 라틴 대문자 8.6 · 소문자 6.7 · 빈칸 3.5
 * 거기에 **안전율 5%** 를 곱하고 4px 로 올림한다 — 어림이 **모자라면 머리가 잘리고**
 * (Astryx 는 「Header cells always truncate」) 이 리포는 말줄임이 금지라 모자라면 안 된다.
 * 실측 대사(잉크 ↔ 이 자): 「1년 범위 위치 %」 97.2 ↔ 100 · 「FSW IRS−선물」 91.5 ↔ 96 ·
 * 「캐피탈채 AA-」 84.7 ↔ 88 · 「유로존 11-18」 77.2 ↔ 88 — **한 번도 안 모자란다.**
 */

/** 한 글자 폭(px) — 위 실측. 모르는 글자는 **넉넉한 쪽**으로 센다(모자라면 잘린다). */
const PER = {cjk: 14, digit: 8, upper: 8.7, lower: 6.9, space: 3.5, other: 8}

/** 어림에 곱하는 안전율. 서체가 바뀌면 이 수가 아니라 위 표를 **다시 재라.** */
const SAFETY = 1.05

/** 칸의 좌우 여백 — 실측 `padding-left 12 · right 8`(Astryx compact). */
export const CELL_PAD = 20

/** 계열색 점 + 그 뒤 간격(이름 칸 안에 선다). */
export const CHIP_W = 16

/** 이름 열의 **천장** — 이보다 길면 줄바꿈으로 흐른다(말줄임은 금지라 안 자른다). */
export const LABEL_CAP = 220

/** 조밀한 표(`DenseTable`)의 천장. 넓은 카드에서도 **160 에서 멈춘다**.
 *
 * ⚠ 실측 2026-11-20: 천장 없이 두니 `flow/recap` 의 「외국인 10선−3선 격차 롤」이 **216px**
 *   를 먹어 안 넘치던 표가 **+86px** 넘쳤다. 이름은 줄의 신원이라 되도록 안 접지만,
 *   한 줄의 이름 때문에 **열 둘이 카드 밖으로 나가는 것**이 더 나쁘다. 136 = 「10년 국채선물」(88)
 *   + 색점(24) + 여백(20) — 이 앱의 조밀한 표에서 **가장 긴 이름이 안 접히는** 폭이고,
 *   그보다 긴 둘(수급의 긴 이름들)은 접힌다. 천장을 160 으로 뒀을 때 `flow/recap` 이
 *   아직 +30 넘쳐서 한 단 더 내렸다. */
export const DENSE_LABEL_CAP = 136

/** `<table>` 의 좌우 테두리 — 열 합과 바깥 치수의 차. 실측 2개(1px씩). */
export const TABLE_BORDER = 2

const ceil4 = (n: number) => Math.ceil(n / 4) * 4

/** 글자의 **잉크 폭**(px) — 칸 여백은 안 든다. */
export function textW(s: string): number {
  let w = 0
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0
    if (ch === ' ') w += PER.space
    else if (c >= 0x1100 && c <= 0xd7af) w += PER.cjk
    else if (c >= 0xf900 && c <= 0xfaff) w += PER.cjk
    else if (ch >= '0' && ch <= '9') w += PER.digit
    else if (ch >= 'A' && ch <= 'Z') w += PER.upper
    else if (ch >= 'a' && ch <= 'z') w += PER.lower
    else w += PER.other
  }
  return ceil4(w * SAFETY)
}

/** 그 글자가 **열 하나**로 서려면 몇 px 인가(여백 포함). */
export function colW(s: string): number {
  return textW(s) + CELL_PAD
}

/** 수 열의 **종류별 폭** — 「무엇이 찍히나」로 고른다.
 *
 * 수는 실측에서 왔다: `bp` 는 화살표+부호+다섯 자리(`↓ -21.67` 잉크 52 + 글리프 간격)가
 * **72 에서 두 줄로 접혔다**(2026-11-20 `home/now`) ⇒ 88. `date` 는 `2026-11-19`(잉크 77).
 * ⚠ 열 머리가 이보다 길면 **머리가 이긴다**(`numWidth`) — 머리는 접히지도 잘리지도 못한다.
 */
export const NUM = {
  /** 금리·가격 — `3.645` · `1335.45`. */
  rate: 72,
  /** 변화 bp — 글리프 + 부호 + `-21.67`. */
  bp: 88,
  /** 백분율 — 글리프 + `-3.02%`. */
  pct: 80,
  /** 돈(만원·억원) — `-118,527`. */
  money: 96,
  /** 날짜 — `2026-11-19`. */
  date: 104,
  /** 셈·횟수 — `143`. */
  int: 56,
  /** z·배수 — `-0.42`. */
  z: 64,
} as const

export type NumKind = keyof typeof NUM

/** 수 열 하나의 폭 — **종류의 하한**과 **머리 글자** 중 큰 쪽. */
export function numWidth(kind: NumKind, header?: string): number {
  return Math.max(NUM[kind], header ? colW(header) : 0)
}

/**
 * 이름 열의 폭 — **가장 긴 이름**(+ 색점)과 **열 머리** 중 큰 쪽, 천장까지.
 *
 * ⚠ 체크칸은 **제 열**이라 여기 안 든다(`PICK_W`). 한 칸에 넣으면 체크가 없는 표와
 *   이름 시작점이 어긋난다 — 같은 화면의 표 둘이 다른 줄에서 시작하면 눈이 두 번 움직인다.
 */
export function labelWidth(
  labels: readonly string[],
  opts: {header?: string; chip?: boolean; cap?: number} = {},
): number {
  const chip = opts.chip ? CHIP_W + 8 : 0
  const body = labels.reduce((m, s) => Math.max(m, textW(s)), 0) + chip + CELL_PAD
  const head = opts.header ? colW(opts.header) : 0
  return Math.min(Math.max(body, head), opts.cap ?? LABEL_CAP)
}

/** 체크 열 — 체크 16 + 양쪽 여백. 표마다 같아야 이름 시작점이 같다. */
/*  ★ **36 이다 — 32 가 아니다.** 실측 2026-11-23: Astryx `CheckboxInput` 의 네모
 *  (`astryx-checkbox-indicator`)가 **24×24 인데 칸 안에서 12px 밀려** 서므로 오른쪽 끝이
 *  32px 칸을 **4px 넘친다**. 칸은 `overflow: hidden` 이라 그 4px 이 **잘려 있었다** —
 *  `home/now` 에서만 체크칸 **스물**이 그랬다(새 자 「가려서 못 닿음」이 집었다).
 *  글자가 아니라 **누르는 네모가 깎인 것**이고, 글자 자가 못 보던 자리다.
 *  ⚠ 넓히면 체크칸을 쓰는 표가 **다 4px 밀린다** — 생김새가 아니라 **열이 제 폭을 찾는**
 *    것이라 [OWNER 2026-11-23] 가 그러라고 했다. 관문은 값만 보므로 안 빨개진다. */
export const PICK_W = 36

/** 조밀한 표(`DenseTable`)의 **수 열 하나**의 폭 — 부르는 쪽이 준 폭이 이긴다. */
export function denseNumW(c: {width?: number; kind?: NumKind; label: string}): number {
  return c.width ?? Math.max(NUM[c.kind ?? 'bp'], colW(c.label))
}

/** 조밀한 표 **전체**의 폭.
 *
 * ★★★ **그릇을 짜는 부모가 이 수를 알아야 한다** [F3 · 2026-11-30]. `DenseTable` 의 열은
 *   전부 `pixel()` 이라 표는 **제 폭이 고정**인데(`cols.ts` 머리 — 「Table width = sum of
 *   columns, not 100%」), 그 표가 `StackItem size="fill"` 안에 있으면 그 칸은
 *   `min-width: 0` 이라 **내용보다 작아진다**. 실측 2026-11-30 @1280×911 `macro/policy`:
 *   표 **432** 가 상자 **386** 에 들어가 **46px 이 패널 밖으로 나갔다**(1440 에서는 +58
 *   남으므로 **좁은 폭에서만** 난다 — 그래서 1920 만 보던 눈에 안 걸렸다).
 *   ⇒ 부모가 이 수 + 여유를 `minWidth` 로 깔면 **남는 쪽이 줄어든다**(늘어나는 칸은
 *     제 열이 `proportional` 이라 줄어들 줄 안다). 표를 깎는 것이 아니다.
 * ⚠ **열을 고치면 이 수가 같이 움직여야 한다** — 그래서 `DenseTable` 과 **같은 식**
 *   (`denseNumW`)을 쓴다. 숫자를 옮겨 적으면 한 자리는 반드시 낡는다. */
export function denseWidth(
  labels: readonly string[],
  columns: readonly {width?: number; kind?: NumKind; label: string}[],
  opts: {header?: string; cap?: number} = {},
): number {
  const label = labelWidth(labels, {
    chip: true,
    header: opts.header,
    cap: opts.cap ?? DENSE_LABEL_CAP,
  })
  //  ⚠ **+2** — 열의 합이 아니라 `<table>` 의 **바깥 치수**를 돌려줘야 한다(좌우 테두리
  //    1px 씩). 실측 2026-11-30: 열 합 430 인데 표의 `getBoundingClientRect` 는 **432** 다.
  //    이 둘을 섞어서 `macro/*` 여섯 길이 여유 **6px**(기준 8)로 관문에 걸렸다.
  return PICK_W + label + columns.reduce((s, c) => s + denseNumW(c), 0) + TABLE_BORDER
}
