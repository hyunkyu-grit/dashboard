/* 창 칸을 **고르는** 자 — 「이 자료로 못 그리는 창은 **안 내건다**」 [OWNER 2026-11-20].
 *
 * ★★★ 끄지 않고 **지운다.** 흐려 둔 칸은 「눌러도 되나」를 사람이 매번 다시 묻게 하고,
 *   한 화면에 줄마다 다른 칸이 꺼져 있으면 그 물음이 줄 수만큼 생긴다. 못 그리면 없다.
 * ★ 판정은 **`sliceRange`·`rangeFits` 한 자리**다(`./range`) — 「관측 몇 개면 되나」를
 *   화면에서 다시 세지 않는다. 자리가 둘이면 한 자리는 갈린다.
 * ⚠ **YTD 는 `rangeFits` 가 늘 참을 준다** — 그 함수가 `span === 'ytd'` 에서 덮는 비율을
 *   안 보고 빠져나간다(실측 2026-11-20: 29일짜리 크레딧 줄이 YTD 를 통과했다. 1월부터
 *   10월까지 빈 그림이 된다). 그 함수는 지금 **아무도 안 부르던 죽은 코드**라 고치는 대신
 *   **여기서 같은 8할 규칙을 YTD 에만 덧댄다** — 날짜 셈은 `./range` 의 것을 그대로 쓴다.
 */
import {type Point, type RangeKey, daySpan, normalizeTime, rangeFits, rangeStart} from './range'

/** YTD 창을 자료가 **8할 이상 덮나**. `rangeFits` 의 같은 규칙을 그 칸에만 적용한다. */
function ytdFits(points: readonly Point[]): boolean {
  const from = rangeStart(points, 'YTD')
  const first = normalizeTime(points[0]?.t ?? '')
  const last = normalizeTime(points[points.length - 1]?.t ?? '')
  if (from == null || first == null || last == null) return false
  //   자료가 1월 1일 **앞에서** 시작하면 창이 통째로 덮인다.
  if (first <= from) return true
  return daySpan(first, last) >= daySpan(from, last) * 0.8
}

/** 이 계열들이 **다 채울 수 있는** 창들 — 여럿이면 **교집합**이다(한 그림에 한 가로축). */
export function fittingRanges(
  keys: readonly RangeKey[],
  series: readonly (readonly Point[])[],
): RangeKey[] {
  if (series.length === 0) return []
  return keys.filter((k) =>
    series.every((pts) => rangeFits(pts, k) && (k !== 'YTD' || ytdFits(pts))),
  )
}

/**
 * 고른 창이 목록에서 **사라졌을 때** 설 자리 — 남은 것 중 **가장 긴** 것.
 *
 * ★ 그림을 비우지 않는다. 고른 칸이 없어졌다고 빈 상자를 보이면 「자료가 없다」로 읽힌다.
 * ⚠ 「가장 긴」은 `keys` 의 **차례**로 센다(램프가 짧은 것 → 긴 것 순이다).
 */
export function keepRange<K extends string>(want: K, fits: readonly K[], all: readonly K[]): K | null {
  if (fits.length === 0) return null
  if (fits.includes(want)) return want
  const order = (k: K) => all.indexOf(k)
  return [...fits].sort((a, b) => order(b) - order(a))[0] ?? null
}
