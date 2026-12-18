'use client'

import {Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {TONE_TEXT} from '@/src/ui/finance/semantics'
import {level, signed} from '@/lib/format'

/* **가로 워터폴** — 승인 목업 `CAL_Bok` 「This Week - Liquidity Change」.
 *
 * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「`CAL_Bok` 「This Week - Liquidity
 *   Change」 → **워터폴**, 단 **risk B7 의 다듬은 꼴**로(얇은 막대+틈 · 연결선 ·
 *   합계 구분 · 눈금 반올림 · 영선 강조)」
 *
 * ── 왜 가로인가 · 왜 워터폴인가 (두 원천이 부딪친 자리) ─────────────────────
 * ★ **꼴은 오너가 정했다 — 워터폴이다.** 목업이 그린 것은 **토네이도**였다(막대 다섯이
 *   전부 영선에서 출발한다 — 실측: `정부예금` x149~407, `통안증권` x407~540). 토네이도는
 *   「각 항목이 얼마냐」를 말하고 워터폴은 **「합이 어떻게 만들어지나」**를 말한다.
 *   §7.1 이 뒤쪽을 댔고 `OWNER_RULES` 가 목업을 이긴다(§0 ②) ⇒ **누적**으로 그린다.
 * ★ **방향은 목업이 정했다 — 가로다**(§0 ② 「목업이 배치를 정한다」). 세로로 세우면
 *   범주 이름(`통안 중도환매`)이 x 축에서 접히고 이 리포는 **접힘·말줄임이 금지**다
 *   (`OWNER_RULES` §1) ⇒ B7 의 다듬기 일곱을 **가로축으로 옮겨** 적용했다.
 *
 * ── B7 다듬기 일곱, 가로판 ──────────────────────────────────────────────────
 *  ① 얇은 막대 + 틈 — `min(26, 칸×0.55)` 바닥 6(칸은 이제 **높이**다).
 *  ② 연결선 — 앞 막대의 `to` 쪽 변에서 다음 막대의 시작까지. **회색** 1px. 합계 뒤엔 없다.
 *  ③ 합계는 **모양으로** 구분 — 옅은 채움(0.18) + 2px 테두리. 색이 아니라 모양이다.
 *  ④ 값 이름표가 늘 **`to` 쪽 바깥 6px** — 양수는 오른쪽, 음수는 왼쪽.
 *  ⑤ 눈금 반올림 — 공유 `dotTicks`(1·2·5×10ᵏ). **눈금이 정의역을 정한다.**
 *  ⑥ 영선 강조 — 1.5px **회색**(`OWNER_RULES` §2.3: 기준선은 색을 안 가진다).
 *  ⑦ 유리=초록 · 불리=빨강 — `TONE_TEXT` 한 지도. **막대만** 색을 가진다.
 *
 * ⚠⚠ **범위 막대의 폭은 «부호 있는 수»로 온다.** recharts 는 `dataKey` 가 `[from, to]` 인
 *   막대에서 `x` 를 `from` 쪽 변에 두고 `width` 에 **부호 있는 차**를 담는다. 기성
 *   `Rectangle` 은 제 안에서 정규화하지만 **제 모양을 그리면 내가 해야 한다** — 안 하면
 *   `Math.max(1, 음수)` 가 1 이 되어 막대마다 **1px 실오라기**가 선다(risk 레인이 그
 *   덫을 밟고 적어 뒀다 · 세로판에서는 `height` 가 그 자리였다).
 *   ⇒ 상자를 **먼저 정규화**하고, 그 다음에 어느 변이 `to` 인지 묻는다.
 *
 * ★ 이 부품은 `app/(shell)/risk/_book/Waterfall.tsx` 를 **그대로 못 들여왔다**: 그 자는
 *   ① 세로이고 ② `b.from / 10_000` 으로 **만원을 박아** 나누며 ③ 말풍선이 「만원」이라
 *   적는다. 이 판의 단위는 **조원**이다 ⇒ 단위·방향 꼭지를 그 자에 올리는 일을
 *   **통합자에게 큐에 넣었다**(그 파일은 이 일꾼의 것이 아니다).
 */

/** 막대 하나 — 누적은 **부르는 쪽이** 센다(`from`·`to`). 화면은 그 두 끝만 그린다. */
export type WfRow = {
  id: string
  label: string
  /** 이 항목의 기여(부호 있는 수). 이름표가 이 수다. */
  u: number
  from: number
  to: number
  /** 합계 막대인가 — ③ 모양이 달라진다. */
  total?: boolean
  /** 말풍선 한 줄 더. 없으면 안 적는다. */
  note?: string
}

/** ① 막대의 두께 상한(px) — 남는 자리가 틈이고 ②의 연결선이 지난다. */
const BAR_W = 26
const BAR_MAX_FRACTION = 0.55
/** 범주 이름이 서는 폭 — `통안 중도환매` 가 **안 접히는** 최소폭이다(말줄임 금지).
 *
 * ★★★ **96 에서 접혔다 — 2026-12-01 `measure/text_guard` 가 잡았다**(`overlap` got=2,
 *   글자 `통안`). recharts 의 축 글자는 **빈칸에서 줄을 바꾼다** ⇒ `통안 중도환매` 가
 *   `통안` / `중도환매` 두 줄이 되어 **겹쳤다**. 이 리포는 접힘·말줄임이 금지다(§1).
 * ⇒ 가장 긴 이름(7자 + 빈칸)이 11px 에서 한 줄로 서는 폭으로 올렸다.
 *   ⚠ 이름이 더 길어지면 **또 접힌다** — 그때는 이 수를 올리거나 이름을 줄인다.
 *     「접히지 않는다」를 지켜 주는 자는 `text_guard` 의 `overlap` 조항이다. */
const AXIS_W = 128
const MARGIN = {top: 8, right: 56, left: 0, bottom: 18} as const

export function Waterfall({
  rows,
  unit,
  good = 'up',
}: {
  rows: readonly WfRow[]
  /** 수 꼬리(`조원`). 눈금과 말풍선이 같이 쓴다. */
  unit?: string
  /** 양수가 좋은가 — 유동성 **공급**이 초록이다(목업 머리글 「초록 = 공급」). */
  good?: 'up' | 'down'
}) {
  if (rows.length === 0) return null
  const lo = Math.min(0, ...rows.flatMap((r) => [r.from, r.to]))
  const hi = Math.max(0, ...rows.flatMap((r) => [r.from, r.to]))
  //  ⑤ 눈금이 축의 두 끝을 정한다 — 그 반대가 아니다.
  const {ticks, digits} = dotTicks(lo, hi)
  const data = rows.map((r) => ({...r, span: [r.from, r.to] as [number, number]}))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{...MARGIN}}>
        <XAxis
          type="number"
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={(v: number) => level(v, digits)}
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={AXIS_W}
          interval={0}
          tick={{fontSize: 11, fill: 'var(--color-text-primary)'}}
          axisLine={false}
          tickLine={false}
        />
        {/*  ⑥ 영선 — **회색**이고 1.5px 로 다른 선보다 굵다(§2.3). */}
        <ReferenceLine x={0} stroke="var(--color-border-emphasized)" strokeWidth={1.5} />
        <Tooltip
          cursor={false}
          isAnimationActive={false}
          content={<WfTip digits={digits} unit={unit} />}
        />
        <Bar
          dataKey="span"
          isAnimationActive={false}
          shape={<WfBar digits={digits} unit={unit} good={good} last={data.length - 1} />}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/**
 * 막대 하나 — **몸통 + 연결선 + 값 이름표**를 한 번에 그린다.
 *
 * ★ 왜 제 모양인가: ②연결선과 ④일관된 이름표 자리가 recharts 기성 부품으로는 안 나온다
 *   (`LabelList position="right"` 는 음수 막대에서 **값이 있는 끝**이 아니라 늘 오른쪽에
 *   붙는다). 셋을 한 자리에서 그리면 기하가 한 번만 셈되어 서로 어긋날 수가 없다.
 */
function WfBar(props: {
  digits?: number
  unit?: string
  good?: 'up' | 'down'
  last?: number
  x?: number
  y?: number
  width?: number
  height?: number
  index?: number
  payload?: WfRow
}) {
  const {
    x = 0,
    y = 0,
    width: rawW = 0,
    height = 0,
    digits = 0,
    good = 'up',
    last = 0,
    index = 0,
  } = props
  const p = props.payload
  if (!p) return null
  const up = good === 'up' ? p.u >= 0 : p.u <= 0
  const tone = up ? TONE_TEXT.good : TONE_TEXT.bad

  /*  ⚠⚠ **정규화를 먼저.** `rawW` 가 음수로 올 수 있다(머리말 ⚠⚠) — 그대로
      `Math.max(1, rawW)` 를 쓰면 1px 실오라기가 된다. */
  const left = rawW < 0 ? x + rawW : x
  const w = Math.abs(rawW)

  //  ① 막대 두께 — 칸(= 띠 높이)에서 깎는다. 남는 자리가 틈이다.
  const thick = Math.max(6, Math.min(BAR_W, height * BAR_MAX_FRACTION))
  const top = y + (height - thick) / 2

  //  `to` 쪽 변 — 양수 막대는 오른쪽, 음수 막대는 왼쪽(정규화한 상자에서).
  const toX = p.to >= p.from ? left + w : left
  const rightward = p.to >= p.from
  /*  ④ 이름표는 늘 `to` 쪽 **바깥 6px**.
   *
   *  ⛔ **왼쪽으로 뻗은 막대에서는 그 자리가 축 이름표 위다** — 2026-12-01 검토가
   *    스크린샷에서 잡았다: 첫 줄이 `통안증권` 과 `-0.6` 이 **같은 픽셀에 겹쳐** 찍혔다.
   *    워터폴은 첫 막대가 0 에서 출발하므로 **음수면 거의 늘 왼쪽 끝까지** 간다 ⇒
   *    「바깥 6px」이 원리상 축 글자와 부딪친다.
   *  ⇒ 그 자리가 **그림 왼쪽 경계보다 왼쪽이면 막대 «안»으로** 접어 넣는다. 자리는
   *    바뀌지만 **값이 어느 막대의 것인지는 안 바뀐다** — 글자가 그 막대 위에 있다.
   *  ★ 경계는 `AXIS_W + MARGIN.left` 다(이 파일이 그 둘을 다 안다). */
  const plotLeft = AXIS_W + MARGIN.left
  const outside = rightward ? toX + 6 : toX - 6
  const flipped = !rightward && outside < plotLeft + 4
  const labelX = flipped ? toX + 6 : outside
  const anchor = rightward || flipped ? 'start' : 'end'
  return (
    <g>
      {/*  ② 연결선 — 이 막대의 `to` 에서 다음 막대의 띠로. 마지막(합계) 뒤에는 없다.
          **회색**이다(자료가 아니라 눈이 따라가는 실이다 · §2.3). */}
      {index < last ? (
        /*  ⚠ **다음 막대의 몸통까지** 잇는다 — 띠 경계(`y + height`)까지만 그으면
            남는 `(띠 − 막대)/2` 만큼이 끊긴다(2026-12-01 검토 16번). 다음 막대의 위
            끝은 그 경계에서 다시 반 틈만큼 아래다. */
        <line
          x1={toX}
          y1={top + thick}
          x2={toX}
          y2={y + height + (height - thick) / 2}
          stroke="var(--color-border-emphasized)"
          strokeWidth={1}
        />
      ) : null}
      {/*  ③ 합계는 **테두리 막대**, 성분은 **채운 막대** — 색조는 같다(뜻이 색에만 안 기댄다). */}
      <rect
        x={left}
        y={top}
        width={Math.max(1, w)}
        height={thick}
        rx={2}
        fill={tone}
        fillOpacity={p.total ? 0.18 : 0.85}
        stroke={p.total ? tone : 'none'}
        strokeWidth={p.total ? 2 : 0}
      />
      <text
        x={labelX}
        y={top + thick / 2 + 4}
        textAnchor={anchor}
        fontSize={11}
        fill="var(--color-text-secondary)"
      >
        {signed(p.u, digits)}
      </text>
    </g>
  )
}

function WfTip({
  active,
  payload,
  digits = 0,
  unit,
}: {
  active?: boolean
  payload?: {payload?: WfRow}[]
  digits?: number
  unit?: string
}) {
  const p = payload?.[0]?.payload
  if (!active || p == null) return null
  const u = unit ? ` ${unit}` : ''
  return (
    <TipBox head={p.label}>
      <TipRow name="기여" value={`${signed(p.u, digits)}${u}`} />
      <TipRow name="누적" value={`${signed(p.to, digits)}${u}`} />
      {p.note ? <TipNote>{p.note}</TipNote> : null}
      <TipNote>
        {p.total ? '막대들이 이 칸에서 끝난다 - 테두리 막대가 합계다' : '양수가 유동성 공급이다'}
      </TipNote>
    </TipBox>
  )
}
