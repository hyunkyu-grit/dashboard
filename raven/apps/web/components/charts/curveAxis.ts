/* 커브 가로축의 **자리**를 정하는 셈 — 그림과 떼어 둔다(시험이 직접 먹인다).
 *
 * [OWNER 2026-11-09] 「커브 간격 적당히 열어주는게 맞지 않을까 **6m, 1Y, 2Y, 3Y까지는
 * 동간격**으로 하고 **5Y 10Y 20Y 30Y까지는 이제 1.5배씩 늘리거나 로그스케일** 사용하는
 * 방향성으로」.
 *
 * ── 왜 고르는 일이 생겼나 ────────────────────────────────────────────────────
 * 자리를 정하는 길이 셋이고 **셋 다 무언가를 왜곡한다**:
 *   ① **범주축**(칸마다 같은 폭) — 2Y→3Y 와 30Y→50Y 가 같은 거리다. 장기 구간의
 *      기울기를 **거짓으로 가파르게** 만든다. 2026-11-09 아침까지 이것이었다.
 *   ② **만기 선형**(개월 수 그대로) — 참이지만 **단기가 뭉친다**. 1M~3Y 가 전체 폭의
 *      6%(1M~50Y 기준)라 커브에서 제일 많이 보는 구간이 왼쪽 끝에 눌린다.
 *   ③ **로그** — 「두 배가 같은 간격」. 1M~3Y 가 **56%** 를 쓴다.
 * ⇒ 오너가 ③ 방향을 열어 줬고 그걸 쓴다. **①로 되돌아가지 마라** — 그건 거짓말이다.
 *
 * ★ 로그에서 **두 배 = 같은 간격**이다. 6M→1Y 와 1Y→2Y 는 **정확히 같다**(둘 다 두 배).
 *   2Y→3Y 는 두 배가 아니라서(1.5배) 그보다 좁다 — 오너 말의 「동간격」과 한 칸 다르다.
 *   그 한 칸이 거슬리면 `STEP_GROW` 쪽(아래)으로 바꾼다. **한 줄이다.**
 */

/* ★★★ **축에 서는 글자는 두 가족이다 — 2026-11-09.**
 *
 * ① **테너** (`3M` · `1Y` · `1년`) — 「지금부터 얼마나 먼 만기」. 로그 자리다(위 머리).
 * ② **달력 월** (`2026-11`) — 「어느 달의 계약」. `macro/mpc` 의 FF 선물 계약월이 그것이다.
 *
 * 둘을 **섞으면 안 되는 까닭**: 달력 월은 보통 **연속**이라 뭉칠 단기가 없다. 연속한
 * 다섯 달에 로그를 씌우면 11월→12월이 2월→3월보다 **세 배 넓어진다** — 거짓말이다.
 * ⇒ ②는 **선형(실제 시간)** 이다. 오너의 로그 결정은 1M~30Y 를 한 축에 세울 때의 것이고
 *   (「단기가 폭의 6%」), 그 문제가 없는 축에 같은 약을 쓰지 않는다.
 *
 * ⚠ 가르는 열쇠는 **자료의 모양**이다(글자가 `YYYY-MM` 인가) — 부르는 자리가 아니다.
 *   화면이 「나는 월이야」라고 말하게 하면 두 화면이 같은 자료에 다른 축을 줄 수 있다.
 *
 * ⚠ **이 자리가 조용히 비어 있었다.** ECharts 시절엔 범주축이라 월이 고르게 섰고, LWC 로
 *   옮기면서 만기축이 되어 `2026-11` 이 안 읽혔다 — 축만 남은 빈 그림이었고 아무 검사도
 *   안 울렸다. 같은 날 넣은 `throw`(「아무것도 못 읽으면 던진다」)가 그것을 **화면 crash**
 *   로 바꿔 드러냈다. 조용한 결함을 시끄럽게 만드는 쪽이 맞다.
 */

/** `YYYY-MM` 인가. `2026-11` · `2026-1` 둘 다 받는다. */
function calMonth(t: string): { y: number; m: number } | null {
  const x = /^(\d{4})-(\d{1,2})$/.exec(t.trim())
  if (!x) return null
  const y = Number(x[1])
  const m = Number(x[2])
  return m >= 1 && m <= 12 ? { y, m } : null
}

/** 테너 글자 → **개월**. `1년`·`10년` 같은 한글도 읽는다(`fx/basis` 가 그렇게 적는다). */
export function tenorMonths(t: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*(년|개월|[MY])$/i.exec(t.trim())
  if (!m) return null
  const n = Number(m[1] ?? '')
  if (!Number.isFinite(n)) return null
  const u = (m[2] ?? '').toUpperCase()
  return u === 'Y' || u === '년' ? Math.round(n * 12) : Math.round(n)
}

/** 개월 → 테너 글자. 축 눈금을 **우리 말**로 되돌릴 때 쓴다. */
export function monthsTenor(mo: number): string {
  return mo % 12 === 0 ? `${mo / 12}Y` : `${mo}M`
}

/**
 * **로그 자리** — 지금 쓰는 규칙. 두 배가 같은 간격이다.
 *
 * ⚠ 개월이 0 이하이면 `null` 이다(로그를 못 씌운다). 「모른다」를 0 으로 메우지 않는다.
 */
export function logPos(months: number): number | null {
  return months > 0 ? Math.log(months) : null
}

/**
 * **대안 — 오너가 같이 말한 「1.5배씩」.** 3Y 까지 동간격, 그 뒤로 간격이 1.5배씩 는다.
 *
 * ⚠ **자리순에 기댄다** — 테너 목록이 화면마다 달라서(`fx/basis` 는 1년~10년 일곱,
 *   `macro` 는 1M~50Y 열둘) 같은 테너가 화면마다 다른 자리에 선다. 로그는 값에만 기대서
 *   그 문제가 없다. 그래서 기본은 로그이고 이쪽은 **골라 쓰는 길**로 둔다.
 */
export function stepGrowPos(monthsSorted: readonly number[]): (number | null)[] {
  const EQUAL_UNTIL = 36 // 3Y 까지는 동간격
  const GROW = 1.5
  let at = 0
  let gap = 1
  return monthsSorted.map((mo, i) => {
    if (i === 0) return 0
    const prev = monthsSorted[i - 1] as number
    gap = prev <= EQUAL_UNTIL && mo <= EQUAL_UNTIL ? 1 : gap * GROW
    at += gap
    return mo > 0 ? at : null
  })
}

/**
 * 테너 목록 → 그릴 **자리**와 그 자리의 **글자**.
 *
 * ★ 자리는 로그, 글자는 테너다. 둘을 같이 내는 까닭: 그림이 자리로 그리고 축은 글자로
 *   적어야 하는데, 두 곳에서 따로 셈하면 **한쪽이 밀려도 안 걸린다.**
 */
export function curveAxis(tenors: readonly string[]): {
  pos: (number | null)[]
  label: (string | null)[]
  /** 어느 가족으로 읽었나 — 시험과 화면이 **무엇으로 읽혔는지** 물을 수 있게 돌려준다. */
  kind: 'tenor' | 'month' | 'none'
} {
  //   ★ 달력 월을 **하나라도** 읽으면 그 축은 월 축이다. 섞인 축은 없다(섞이면 둘 다
  //     거짓이 되므로, 읽히는 쪽을 택하고 나머지는 `null` 로 둔다 — 그림이 그 칸을 건너뛴다).
  const cal = tenors.map(calMonth)
  if (cal.some((c) => c != null)) {
    //   기준은 **읽힌 첫 달**이다. 절대 연월을 쓰면 수가 24,000 대로 커져 날짜 그릇에
    //   담을 때 쓸데없이 멀어진다. 간격만 참이면 된다.
    const base = cal.find((c) => c != null) as { y: number; m: number }
    return {
      pos: cal.map((c) => (c == null ? null : (c.y - base.y) * 12 + (c.m - base.m))),
      //   눈금 글자는 **온 글자 그대로** — `2026-11` 을 `11M` 로 바꿔 적으면 계약월이
      //   「만기 11개월」로 읽힌다. 다른 뜻이다.
      label: tenors.map((t, i) => (cal[i] == null ? null : t)),
      kind: 'month',
    }
  }
  const mo = tenors.map(tenorMonths)
  return {
    pos: mo.map((m) => (m == null ? null : logPos(m))),
    label: mo.map((m) => (m == null ? null : monthsTenor(m))),
    kind: mo.some((m) => m != null) ? 'tenor' : 'none',
  }
}
