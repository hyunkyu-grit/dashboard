'use client'

import {
  Cell,
  ErrorBar,
  LabelList,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {TipBox, TipNote, TipRow} from './ChartTip'
import {type Good, toneInk} from '../finance/semantics'

/* **52주 범위 플롯(풋볼 필드)** — 점 그림의 한 문법 [OWNER 2026-12-02 2.1].
 *
 * > 「Dot Plot becomes a 52-week range plot (football-field style) … One row per
 * >  holder/series: light gray bar = 52-week min to max; darker gray band = 25th to
 * >  75th percentile; small gray tick = median. Filled dot = current, green when
 * >  favorable for a long-bond view, red when unfavorable, gray between the 40th and
 * >  60th percentile. 대차 reversed. Hollow dot = one month ago. Right-end label:
 * >  current value and "1년 자리 xx%" … Rows sorted by 1년 자리 descending; each row
 * >  normalized to its own range; axis 0-100%.」
 *
 * ── 왜 공유 부품인가 ────────────────────────────────────────────────────────
 * 같은 꼴을 **세 판**이 쓴다(수급 `Position` · 보유 `Share of Listed Amount` · 대차 점
 * 플롯). 판마다 지으면 「한 종」이 **세 종**이 된다 — `_overnight/2026-12-03/dotplot_spec.md`
 * §3 이 적은 「한 종은 한 **문법**이고 한 구현이 아니다」의 **패널 쪽 구현**이 이 파일이다.
 * ★ 칸 안(in-cell) 자리는 여전히 inline SVG 다(`flow/_viz.tsx`) — 표 한 장에 recharts
 *   인스턴스를 열 개 세우지 않는다(`rules/frontend.md`).
 *
 * ── 축이 **0~100%** 인 까닭 ─────────────────────────────────────────────────
 * 줄마다 단위가 다르다(포지션은 무단위 ±10 · 비중과 대차는 %). 같은 축에 세우려면
 * **제 범위로 정규화**해야 하고, 그래서 가로축이 「1년 자리」다
 * (`lib/format.ts::RANGE_POS_WORD` — **랭크 백분위가 아니다**, DEFS-LOCK D1).
 * ⚠ 그 대가: **두 줄의 띠 길이를 서로 견줄 수 없다.** 원래 단위의 최저·최고는 말풍선이
 *   적고, 오른쪽 이름표가 **지금 값 그대로**(단위 포함)를 적는다.
 *
 * ── 회색 규칙 (§2.3) ────────────────────────────────────────────────────────
 * 띠 둘과 중앙값 눈금과 빈 동그라미는 **전부 회색**이다 — 「기준선과 띠는 회색 ·
 * 자료 선만 색을 가진다」. 색을 가진 것은 **찬 동그라미 하나**뿐이다.
 */

/** 가운데(40~60%)는 **회색**이다 — [OWNER 2.1] 「gray between the 40th and 60th」. */
export const NEUTRAL_LO = 40
export const NEUTRAL_HI = 60

/** 찬 점(지금) · 빈 점(한 달 전)의 반지름 — 한 문법의 치수(`dotplot_spec.md` §4 ⒊). */
const R_NOW = 6
const R_PREV = 5

export type RangePlotRow = {
  id: string
  /** 세로 축의 범주 이름. */
  label: string
  /** 52주 최저·최고 — 옅은 띠의 두 끝. */
  lo: number
  hi: number
  /** 사분위 — 짙은 띠. */
  q1: number
  q3: number
  /** 중앙값 — 작은 회색 눈금. */
  med: number
  /** 지금 — 찬 동그라미. */
  now: number
  /** 한 달 전 — 빈 동그라미. 없으면 안 그린다(지어내지 않는다). */
  prevM: number | null
  /**
   * 어느 쪽이 **원화 채권 롱에 유리**한가. `'none'` 이면 회색 하나다.
   * ⚠ **대차는 뒤집혀 있다** — 잔량이 늘면 숏이 쌓인 것이라 불리하다. 뒤집는 일은
   *   **부르는 쪽**이 `good` 으로 말한다(이 부품이 줄 이름을 보고 추측하지 않는다).
   */
  good: Good
  /** 오른쪽 이름표의 값 글자 — **원래 단위 그대로**. */
  nowText: string
  /** 한 달 전 값 글자 — 말풍선. */
  prevText: string
  /** 최저·최고 글자 — 말풍선. */
  loText: string
  hiText: string
  medText: string
  /** 랭크 백분위(%) — 말풍선. 범위 위치와 **다른 수**다. */
  rank: number | null
  obs: number
  full: boolean
  asof: string
  /** 한 줄 더 — 그 판만 아는 사실. */
  note?: string
}

type Plotted = RangePlotRow & {
  /** 0~100 으로 옮긴 자리들.
   *  ⚠ `x` 는 **가로축의 열쇠**다(`XAxis dataKey="x"`) — 계열마다 이 이름이 없으면
   *    recharts 가 그 계열을 **조용히 안 그린다**(실측 2026-12-02: 띠 둘과 찬 점이
   *    통째로 빠지고 중앙값 눈금과 빈 점만 섰다). `pos` 와 같은 수이고 이름만 다르다. */
  x: number
  pos: number
  pQ1: number
  pQ3: number
  pMed: number
  pPrev: number | null
  /** 띠를 `ErrorBar` 가 먹는 꼴(중심에서의 치우침 둘). */
  errFull: [number, number]
  errIqr: [number, number]
}

/** 제 범위를 0~100 으로. 폭이 0 이면 자리를 말할 수 없다 ⇒ 그 줄은 안 그린다. */
function place(r: RangePlotRow): Plotted | null {
  const span = r.hi - r.lo
  if (!Number.isFinite(span) || span <= 0) return null
  const at = (v: number) => ((v - r.lo) / span) * 100
  const pos = at(r.now)
  const pQ1 = at(r.q1)
  const pQ3 = at(r.q3)
  return {
    ...r,
    x: pos,
    pos,
    pQ1,
    pQ3,
    pMed: at(r.med),
    pPrev: r.prevM == null ? null : at(r.prevM),
    //   옅은 띠는 **0~100 전체**다. 중심을 지금 점에 두고 좌우로 뻗는다.
    errFull: [Math.max(0, pos - 0), Math.max(0, 100 - pos)],
    errIqr: [Math.max(0, pos - pQ1), Math.max(0, pQ3 - pos)],
  }
}

/** 찬 점의 색 — 가운데 띠(40~60%)는 **회색**, 밖은 좋/나쁨. */
function nowInk(p: Plotted): string {
  if (p.good === 'none') return 'var(--color-text-secondary)'
  if (p.pos >= NEUTRAL_LO && p.pos <= NEUTRAL_HI) return 'var(--color-text-secondary)'
  /*  ★ `toneInk` 는 **부호**로 좋/나쁨을 고른다 — 여기서 묻는 것은 「범위의 위쪽인가」다.
      50% 를 0 으로 옮겨 넘긴다: 위쪽이면 양수, 아래쪽이면 음수. */
  return toneInk(p.pos - 50, p.good)
}

export function RangePlot({
  rows,
  valueName,
  posWord = '1년 자리',
}: {
  rows: readonly RangePlotRow[]
  /** 말풍선의 값 이름. */
  valueName: string
  /** 오른쪽 이름표의 낱말 — 기본은 오너가 쓴 글자다. */
  posWord?: string
}) {
  /*  ★ **자리 큰 순으로 내려 읽는다** [OWNER 2.1 「sorted by 1년 자리 descending」].
      recharts 의 범주 축은 **첫 줄을 맨 아래**에 두므로 **뒤집어** 넘긴다 —
      `cal/_ReactDots.tsx` 가 같은 자리에서 같은 일을 한다(그 머리말의 ★★★). */
  const plotted = rows
    .map(place)
    .filter((p): p is Plotted => p != null)
    .sort((a, b) => a.pos - b.pos)
  if (plotted.length === 0) return null

  const byLabel = new Map(plotted.map((p) => [p.label, p]))
  //   빈 동그라미(한 달 전) — 없는 줄은 빠진다.
  const priors = plotted
    .filter((p) => p.pPrev != null)
    .map((p) => ({id: p.id, label: p.label, x: p.pPrev as number}))
  //   중앙값 눈금 — 같은 범주 축의 제 계열이다.
  const meds = plotted.map((p) => ({id: p.id, label: p.label, x: p.pMed}))
  //   오른쪽 이름표를 거는 **보이지 않는 점**(축의 오른쪽 끝) — 점에 매달면 겹친다.
  const labels = plotted.map((p) => ({
    id: p.id,
    label: p.label,
    x: 100,
    text: `${p.nowText} · ${posWord} ${Math.round(p.pos)}%`,
  }))

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{top: 8, right: 168, bottom: 18, left: 2}}>
        <XAxis
          type="number"
          dataKey="x"
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tickFormatter={(v: number) => `${v}%`}
          name={posWord}
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          stroke="var(--color-border-emphasized)"
        />
        <YAxis
          type="category"
          dataKey="label"
          width={96}
          tick={{fontSize: 11, fill: 'var(--color-text-primary)'}}
          stroke="var(--color-border-emphasized)"
        />
        <Tooltip
          cursor={false}
          isAnimationActive={false}
          content={<RangeTip byLabel={byLabel} valueName={valueName} posWord={posWord} />}
        />
        {/*  ① **옅은 띠 — 52주 최저~최고.** 줄마다 0~100 을 다 채운다(제 범위로 정규화한
             축이므로 그것이 정의다). 회색이다(§2.3). */}
        <Scatter data={plotted} isAnimationActive={false} shape={() => null} legendType="none">
          <ErrorBar
            dataKey="errFull"
            direction="x"
            width={8}
            strokeWidth={6}
            stroke="var(--color-border)"
          />
        </Scatter>
        {/*  ② **짙은 띠 — 25~75분위.** 같은 회색 갈래의 한 단 짙은 토큰이다. */}
        <Scatter data={plotted} isAnimationActive={false} shape={() => null} legendType="none">
          <ErrorBar
            dataKey="errIqr"
            direction="x"
            width={0}
            strokeWidth={10}
            stroke="var(--color-border-emphasized)"
          />
        </Scatter>
        {/*  ③ **중앙값 눈금** — 작은 회색 세로 막대. */}
        <Scatter data={meds} isAnimationActive={false} shape={<MedTick />} legendType="none" />
        {/*  ④ **빈 동그라미 — 한 달 전.** 제 모양을 그린다(기성 `Symbols` 는 제 채움을
             먹여 «찬» 점이 된다 — `cal/_ReactDots.tsx` 가 사진으로 잡은 그 결함). */}
        <Scatter data={priors} isAnimationActive={false} shape={<PrevRing />} legendType="none" />
        {/*  ⑤ **찬 동그라미 — 지금.** 색을 가진 **유일한** 마크다. */}
        <Scatter data={plotted} isAnimationActive={false} shape="circle">
          {plotted.map((p) => (
            <Cell key={p.id} fill={nowInk(p)} r={R_NOW} />
          ))}
        </Scatter>
        {/*  ⑥ **오른쪽 이름표** — 지금 값 + 자리 %. 축 끝에 걸어 세로로 세운다. */}
        <Scatter data={labels} isAnimationActive={false} shape={() => null} legendType="none">
          <LabelList
            dataKey="text"
            position="right"
            offset={8}
            fontSize={11}
            fill="var(--color-text-secondary)"
          />
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  )
}

/** ③ 중앙값 — **작은 회색 눈금**(§2.3: 기준 표시는 회색). */
function MedTick(props: {cx?: number; cy?: number}) {
  const {cx, cy} = props
  if (cx == null || cy == null) return null
  return (
    <line
      x1={cx}
      x2={cx}
      y1={cy - 7}
      y2={cy + 7}
      stroke="var(--color-text-secondary)"
      strokeWidth={1.5}
    />
  )
}

/** ④ 한 달 전 — **빈 동그라미**. 흰 채움 + 회색 테두리. */
function PrevRing(props: {cx?: number; cy?: number}) {
  const {cx, cy} = props
  if (cx == null || cy == null) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={R_PREV}
      /*  ⚠ `--color-background` 는 **없는 토큰**이다 — SVG `fill` 에서는 초기값인
          **검정**이 되어 빈 동그라미가 찬 검은 점으로 선다(2026-12-01 실측). 흰 카드의
          진짜 이름은 `--color-background-card` 다. */
      fill="var(--color-background-card)"
      stroke="var(--color-border-emphasized)"
      strokeWidth={1.5}
    />
  )
}

/** ⑦ 말풍선 — 지금 · 한 달 전 · 52주 최저/최고 · 중앙값 · 백분위 · 기준일. */
function RangeTip({
  active,
  payload,
  byLabel,
  valueName,
  posWord,
}: {
  active?: boolean
  payload?: readonly {payload?: {label?: string} & Record<string, unknown>}[]
  byLabel: Map<string, Plotted>
  valueName: string
  posWord: string
}) {
  /*  ⚠ 계열이 여섯이고 말풍선은 하나다 — `payload[0]` 은 **커서가 걸린 계열**의 레코드라
      띠나 이름표 닻이 올 수 있다. 이름(범주)으로 **그린 줄**을 찾는다
      (`cal/_ReactDots.tsx` 에서 같은 결함을 고쳤다: 「undefined회 · 중앙값 0」). */
  let r: Plotted | null = null
  for (const p of payload ?? []) {
    const hit = p?.payload?.label == null ? null : byLabel.get(p.payload.label as string)
    if (hit != null) {
      r = hit
      break
    }
  }
  if (!active || r == null) return null
  return (
    <TipBox head={r.label}>
      <TipRow name={valueName} value={r.nowText} />
      <TipRow name={posWord} value={`${Math.round(r.pos)}%`} />
      <TipRow name="한 달 전" value={r.prevM == null ? null : r.prevText} />
      <TipRow name="52주 최저 · 최고" value={`${r.loText} ~ ${r.hiText}`} />
      <TipRow name="중앙값" value={r.medText} />
      <TipRow
        name="52주 순위%"
        value={r.rank == null ? null : `${Math.round(r.rank)}%`}
      />
      <TipRow name="기준일" value={r.asof} />
      {r.note ? <TipNote>{r.note}</TipNote> : null}
      {r.full ? null : (
        <TipNote>{`관측 ${r.obs}일 · 52주(250일)에 못 미쳐 있는 창으로 구했다`}</TipNote>
      )}
    </TipBox>
  )
}
