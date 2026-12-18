/* 아카이브 표의 **순수 셈** — 커브 이름표와 빠진 날 메우기.
 *
 * ★ 왜 여기인가: `app/(shell)/today/_brief.ts` 는 `node:fs` 와 `@/` 별칭에 묶여 있어
 *   시험이 못 부른다. 이 파일은 **수와 날짜 글자만** 받으므로 `apps/web/guards/` 의
 *   vitest 가 상대경로로 그대로 부른다(`brief-table.test.ts`) — `legacyHeadline.ts` 와
 *   같은 가름이다.
 */

/** 커브가 그날 어떻게 움직였나. `null` 은 **못 잰 것**이지 「보합」이 아니다. */
export type CurveTag = '보합' | '불 스팁' | '불 플랫' | '베어 스팁' | '베어 플랫' | '트위스트'

/** 둘 다 이 폭 안이면 **보합**이다. [OWNER] 1.0bp. */
export const FLAT_EPS = 1.0

/**
 * 2Y·10Y 전일 대비(bp) → 커브 이름표.
 *
 * 규칙 셋, 이 차례로 [OWNER 2026-11-23]:
 *   ① 둘 다 `|Δ| < flatEps` 면 **보합** — 0.0/+0.2 같은 날에 「베어 스팁」을 적지 않는다
 *      (실측 2026-11-12 가 그 날이다).
 *   ② 2Y 와 10Y 의 **부호가 맞서면** 트위스트 — 한 이름으로 못 부르는 날이다
 *      (실측 2026-11-16: 2Y −4.0 · 10Y +0.8).
 *   ③ 나머지는 **10Y 부호**가 황소/곰을, `bp10 − bp2` 가 스팁/플랫을 정한다.
 *
 * ⚠ `bp10 === 0` 은 부호가 없다 — 그때만 2Y 부호로 황소/곰을 가른다. 0 을 곰으로 떨구면
 *   「앞단만 −5bp 인 날」이 베어가 된다.
 */
export function curveTag(
  bp2: number | null | undefined,
  bp10: number | null | undefined,
  flatEps: number = FLAT_EPS,
): CurveTag | null {
  if (bp2 == null || bp10 == null) return null
  if (!Number.isFinite(bp2) || !Number.isFinite(bp10)) return null
  if (Math.abs(bp2) < flatEps && Math.abs(bp10) < flatEps) return '보합'
  if ((bp2 > 0 && bp10 < 0) || (bp2 < 0 && bp10 > 0)) return '트위스트'
  const bull = bp10 < 0 || (bp10 === 0 && bp2 < 0)
  const steep = bp10 - bp2 > 0
  if (bull) return steep ? '불 스팁' : '불 플랫'
  return steep ? '베어 스팁' : '베어 플랫'
}

/** `YYYY-MM-DD` 가 주말인가 — 장이 쉬는 날을 「미발행」으로 세지 않는다. */
export function isWeekend(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return d === 0 || d === 6
}

/**
 * 글이 있는 날 사이에서 **빠진 평일**.
 *
 * ⚠ 공휴일 달력이 이 층에 아직 안 꿰여 있다 ⇒ 여기서 말할 수 있는 것은 「평일인데 글이
 *   없다」까지다. 그래서 이름표가 **「휴장」이 아니라 「미발행」**이다 — 쉰 날인지
 *   안 보낸 날인지 우리는 아직 모르고, 모르는 것을 아는 척 적지 않는다.
 * ⚠ 바깥(가장 이른 날 앞 · 가장 늦은 날 뒤)은 **안 센다** — 끝이 없는 목록이 된다.
 */
export function missingWeekdays(days: readonly string[]): string[] {
  if (days.length < 2) return []
  const have = new Set(days)
  const sorted = [...days].sort()
  const first = sorted[0] as string
  const last = sorted[sorted.length - 1] as string
  const out: string[] = []
  for (
    let t = new Date(`${first}T00:00:00Z`).getTime();
    t <= new Date(`${last}T00:00:00Z`).getTime();
    t += 86_400_000
  ) {
    const iso = new Date(t).toISOString().slice(0, 10)
    if (have.has(iso) || isWeekend(iso)) continue
    out.push(iso)
  }
  return out
}

/**
 * 한 화면의 **공통 눈금** — 보이는 줄 전부의 `max|v|`.
 *
 * ★★★ 이것이 아카이브의 고장을 닫는 자리다: 카드마다 제 눈금으로 그리면 **−2.6bp 짜리
 *   날과 −17.6bp 짜리 날의 막대가 같은 길이**로 선다. 눈금을 바깥에서 한 번 재서 모든
 *   줄에 같이 넘긴다. 비었거나 전부 0 이면 `0` 이고, 부르는 쪽은 그때 막대를 안 그린다.
 */
export function sharedDomain(values: readonly (number | null | undefined)[]): number {
  let m = 0
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) continue
    m = Math.max(m, Math.abs(v))
  }
  return m
}
