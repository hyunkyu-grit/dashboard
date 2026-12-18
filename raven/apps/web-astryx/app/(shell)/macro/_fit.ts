/* 자리 셈 — **잰 수에서만** 나온다 [OWNER 2026-11-24].
 *
 * ★★★ **1080 은 틀린 상수였다.** 오너의 실제 창은 **1920×911**(innerHeight 911)이고
 *   1080 으로 맞춘 자리는 그 화면에서 **169px 넘친다**. 그래서 이 파일에는 「1920 이면
 *   스무 줄」 같은 수가 **없다** — 창 높이에서 자리를 셈하고 드는 만큼 세운다.
 *
 * 실측 세 창에서 **같은 선형식**이 나왔다(2026-11-24 · `check_global_layout.py`):
 *     열 높이 = innerHeight − 157      (911→754 · 810→653 · 1080→923)
 *     판 몸통 = 열 높이 − 54           (= innerHeight − 211 · 911→700 · 810→599)
 *   157 = 상단 내비 + 탭 줄 + 페이지 물받이 · 54 = 패널 머리.
 *
 * 표의 키 = 머리 30 + 묶음 머리 37×n + 줄 30×m.  (묶음 머리는 `DenseTable` 의 것이고
 * 보통 줄보다 7px 높다. 평범한 `Table` 로 지은 묶음 줄은 30 이다.)
 */
/** 창 높이에서 **한 열**이 받는 키. */
export const colH = (vh: number) => Math.max(0, vh - 157)
/** 창 높이에서 **전 높이 패널의 몸통**이 받는 키. */
export const fullBodyH = (vh: number) => Math.max(0, vh - 211)
/** 표 머리 · 묶음 머리 · 줄 — 실측(Astryx `density="compact"`). */
export const HEAD_H = 30
export const GROUP_H = 37
export const ROW_H = 30
