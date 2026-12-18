import {DENSE_LABEL_CAP, PICK_W, TABLE_BORDER, denseNumW} from '@/src/ui/data/cols'
import type {NumKind} from '@/src/ui/data/cols'

/* FLOW 한 쌍(`flow/recap` · `flow/holdings`)의 **열 정의 한 벌** [lane-c · 2026-12-02].
 *
 * ★★★ 왜 조각에서 빼냈나: 두 화면의 왼쪽 레일은 **같은 폭**(`_fit.RAIL_W`)으로 선다.
 *   그 폭이 어느 표보다 좁아지면 그 표가 **가로로 구른다**(금지). 그것을 **세려면** 자가
 *   열 폭을 알아야 하는데, 열이 조각 «안»에 있으면 가드가 **소스 글자를 정규식으로 긁는
 *   수밖에** 없다 — 그러면 다음 사람이 열을 한 줄 고칠 때 자가 조용히 못 본다.
 *   ⇒ 열은 **자료**다. 자료를 순수 모듈에 두고 조각과 가드가 **같은 것을 읽는다.**
 * ★ 이 파일은 `'use client'` 가 아니고 React 를 안 들인다 — 가드가 노드에서 그냥 들인다.
 * ⚠ 폭을 고치면 `apps/web/guards/flow-pair.test.ts` 가 **먼저** 말한다(레일보다 넓어지면).
 */

export type FlowColumn = {label: string; width?: number; kind?: NumKind; help?: string}

/** 수급 `Investor Monitor` — 목업의 일곱 열(이름 + 여섯). */
export const MONITOR_COLUMNS: readonly FlowColumn[] = [
  {label: '흐름 1주', width: 104, help: '1주 창 합 ÷ (1년 일별 표준편차 × √n). 막대 끝 3σ'},
  {label: '흐름 1개월', width: 104, help: '1개월(20거래일) 창의 같은 점수'},
  {label: '흐름 3개월', width: 104, help: '3개월(60거래일) 창의 같은 점수'},
  {
    //   ⚠ 자(`_viz.RULER_W` 108) + 고랑 4 + **「+10.0」이 한 줄에 드는 칸** + 여백 20.
    //     156 이었고 그 날의 가장 큰 값이 `+9.x` 라 통과했다 — 2026-12-02 덤프에서
    //     외국인이 **정확히 +10.0** 이 되자 그 칸만 두 줄로 접혔다(실측 1920×911 ·
    //     글자 자리 31.4px 에 33px 짜리 글자). 자리 수가 **하나 늘 수 있다**는 것을
    //     156 은 안 셌다 ⇒ 정의역의 가장 넓은 값(±10.0)으로 잡는다 (`OWNER_RULES` §1).
    label: '포지션 −10 ~ +10',
    width: 168,
    help: '60일 누적 ÷ 1년 최대 |누적| × 10. 찬 점 = 오늘 · 빈 점 = 일주일 전',
  },
  {label: '당일 강도', width: 124, help: '오늘 |흐름| 의 1년 백분위'},
  {label: '판정 (1주)', width: 88, help: '1주 점수 · 1.5 강한 · 0.7 보통 · 0.2 약한'},
]

/** 보유·대차 `Holdings by Holder` 의 **보유자 보기**.
 *
 * ★ **변화가 열 둘이다**(변화 · %) — 한 칸 두 줄이던 것을 가른 자리다. 그래야 줄 키가
 *   수급과 같은 30 이 된다.
 * ★ `1년 자리` 는 **자 + 수**(`RangeRuler`)라 **188** 이다 — 자(`_viz.RULER_W` 108) +
 *   고랑 4 + 「`100.0%`」가 드는 칸(52 + 여백 20 = 72). 164 로 뒀더니 **그 끝값에서만**
 *   「100.0 %」가 두 줄로 접혀 그 줄만 키가 30 → 49 가 됐다(실측 1920×911, 「개인」 줄).
 *   ⇒ 「오늘 값」이 아니라 **그 열이 담을 수 있는 가장 넓은 값**이 폭을 정한다
 *     (`OWNER_RULES` §1 — 2026-11-30 에 백분위 46px 이 `100.0` 에서만 접힌 그 자리와 같다).
 */
export const HOLD_COLUMNS: readonly FlowColumn[] = [
  {label: '수준', width: 108, kind: 'money', help: '누적 순매수(억원) 또는 보유 비중(%)'},
  {label: '변화', width: 96, help: '고른 창의 절대 변화'},
  {label: '%', width: 84, help: '같은 창의 변화율. 수준이 금액일 때만 표시된다'},
  {
    label: '1년 자리',
    width: 188,
    help: '1년 범위 안의 백분위 · 회색 띠 0~100 · 찬 점이 오늘의 자리. 1년 최저·최고는 툴팁. 관측이 안 차면 n/a',
  },
]

/** 보유·대차의 **대차 보기**. */
export const LEND_COLUMNS: readonly FlowColumn[] = [
  {
    //   ⚠ 자(108) + 수(40) + 사이가 **한 줄에** 들어가야 한다 — 156 이면 접혀서 줄 키가
    //     30 → 40 이 되고 그 차가 그대로 넘침이다(실측 2026-11-23).
    label: '발행잔액 대비',
    width: 176,
    help: '대차잔량 ÷ 발행액. 자 0-50% · 회색 띠 = 1년 최저~최고 · 찬 점 오늘 · 빈 점 일주일 전',
  },
  //   ★ 보유자 보기의 `1년 자리` 와 **같은 폭 · 같은 꼴**이다(자 + 수).
  {
    label: '1년 자리',
    width: 188,
    help: '오늘 비율의 1년 범위 안 백분위 · 회색 띠 0~100 · 찬 점이 오늘의 자리. 1년 최저·최고는 툴팁',
  },
  {label: '변화 1주', width: 88, help: '비율의 창 변화 ÷ 그 변화의 1년 표준편차. 막대 끝 3σ'},
  {label: '판정 (1주)', width: 88, help: '1.5 강한 · 0.7 보통 · 0.2 약한'},
]

/** 보유·대차의 **잔고 · 순매수 보기**. 초점 주체의 **이름이 열 머리**라 글자는 그때 짓고
 *  폭은 여기서 고정한다(머리 글자가 폭을 넘지 않는 수다 — `denseNumW` 가 둘 중 큰 쪽을
 *  고르므로 긴 이름이 오면 자동으로 넓어지고 그것도 가드가 센다). */
export function srcColumns(ax: 'hold' | 'net', focus: string): readonly FlowColumn[] {
  return ax === 'hold'
    ? [
        {label: '발행액', width: 104, kind: 'money', help: '상장 발행액(억원)'},
        {label: focus, width: 116, kind: 'money', help: '그 주체의 잔고(억원)'},
        {label: '비중', width: 72, help: '잔고 ÷ 발행액'},
      ]
    : [
        {label: focus, width: 116, kind: 'money', help: '그 주체의 순매수(억원)'},
        {label: '전체', width: 104, kind: 'money', help: '원천의 \'전체\' 칸 · 주체가 아니라 합이다'},
        {
          label: '표 없는 묶음',
          width: 120,
          kind: 'money',
          help: '\'전체\' 에서 여덟 주체를 뺀 나머지. 누구인지는 모른다. 그 이름의 표가 원천에 없다(순매수 표는 아홉이 끝이다). \'기타\'라 적지 않는다',
        },
      ]
}

/**
 * 그 열들로 선 `DenseTable` 이 **가장 넓어질 수 있는 폭**.
 *
 * ★★★ `denseWidth` 와 **같은 식**이되 이름 열을 **천장**(`DENSE_LABEL_CAP`)으로 잡는다 —
 *   실제 이름은 날마다 바뀌고(종목이 는다) 폭은 **정의역의 가장 넓은 값**이 정한다
 *   (`OWNER_RULES` §1). 오늘 이름이 짧다고 통과하는 자는 내일 빨개진다.
 */
export function maxTableW(columns: readonly FlowColumn[]): number {
  return (
    PICK_W +
    DENSE_LABEL_CAP +
    columns.reduce((s, c) => s + denseNumW(c), 0) +
    TABLE_BORDER
  )
}
