/* 그림의 **공유 상수** — 높이·여백·축 폭을 한 자리에.
 *
 * [브리프] 「shared chart height/margin/y-axis-width constants as in dashboard-alert-rail;
 * linear lines, no animation.」
 *
 * ★ 왜 한 자리인가. 그림마다 높이를 적으면 한 화면에 선 그림 셋의 플롯 바닥이 어긋나고,
 *   그러면 두 그림을 **가로로 비교할 수 없다**. 옛 층은 `height = 220` 이 부품 기본값이고
 *   부르는 쪽이 제각기 덮고 있었다.
 */

/** 분석 화면의 기본 그림 높이(px). 패널이 높이를 주면 `'fill'` 이 이긴다. */
export const CHART_H = 260

/** 작은 다중·스파크의 높이. `macro/ind`·`fx/*` 의 타일 격자가 쓴다. */
export const SPARK_H = 72

/** 값축의 숨구멍. **0 이다** — 두 군데서 주면 눈금이 배수에서 어긋난다(옛 판 실측). */
export const AXIS_MARGINS = { top: 0, bottom: 0 } as const

/** 마지막 점과 오른쪽 테두리 사이에 비우는 **칸 수**. 끝 값이 앉을 자리다. */
export const RIGHT_OFFSET = 3

/** 값축 글자 칸의 폭(px) — 그림 여럿의 플롯 왼쪽을 **같은 선**에 세운다. */
export const Y_AXIS_W = 56

/** 축 글자 크기. Astryx 의 `--font-size-sm` 과 같은 자리를 노린다. */
export const AXIS_FONT = 11

/** ⛔ **애니메이션 없음 · 직선** — 브리프. LWC 는 `lineType: 0`(Simple)이 직선이다. */
export const LINE_TYPE_SIMPLE = 0
