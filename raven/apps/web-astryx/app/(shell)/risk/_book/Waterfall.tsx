/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`backtest/_Book.tsx` · `sim/_Sim.tsx`)이 진다.
 *   여기 적으면 Next 가 이 파일을 진입점으로 보고 함수 prop 을 「직렬화 가능해야 한다」며 경고한다
 *   (`_book/BookPanel.tsx` 머리에 같은 글이 있다). */
import {useEffect, useRef, useState} from 'react'
import {VStack} from '@astryxdesign/core/Layout'
import {Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {signed} from '@/lib/format'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {TONE_TEXT} from '@/src/ui/finance/semantics'
import type {WaterfallBar} from '@/lib/scenariopnl'

/* **워터폴** — 성분들이 토탈로 합쳐지는 그림.
 *
 * ⛔⛔ **`stackId` 로 쌓지 않는다.** Recharts 의 스택은 양수와 음수를 **두 더미**로 갈라
 *   쌓아서, 부호가 섞인 북에서는 막대가 합계 선에 **안 닿는다** — CURVE 레인이 같은
 *   결함을 이름 붙여 뒀다(`curve/curve/_Waterfall.tsx:120`).
 *   ⇒ 누적은 `lib/scenariopnl::waterfallBars` 가 **직접** 센다(`from = acc; acc += u; to = acc`).
 *     여기서는 그 `[from, to]` 를 **범위 막대**로 넘길 뿐이다.
 *
 * ── 다듬기 일곱 [OWNER 2026-12-01 10:28 B7] ─────────────────────────────────
 * 「성분 워터폴은 **유지하고 다듬는다**(얇은 막대+틈 · 연결선 · 합계 막대를 구분 ·
 *  값 이름표 일관 · **눈금 반올림** · 영선 강조 · 유리=초록/불리=빨강).」
 *
 *  ① **얇은 막대 + 틈** — `BAR_W` 로 못 박고 남는 자리가 틈이다(옛 판은 막대가 칸을
 *     거의 다 먹어 성분 경계가 안 보였다).
 *  ② **연결선** — 앞 막대의 `to` 에서 다음 막대의 시작으로 **회색 실선**. 워터폴을
 *     워터폴로 읽게 하는 것이 이 선이다(없으면 그냥 뜬 막대 더미다).
 *  ③ **합계 막대는 다르게 생겼다** — 성분은 **채운 막대**, 토탈은 **테두리 막대**
 *     (같은 색조 · 옅은 채움 + 2px 테두리). 색은 그대로 좋/나쁨이라 **뜻이 색에만
 *     기대지 않는다**(모양으로도 갈린다 · `OWNER_RULES` §1).
 *  ④ **값 이름표가 한 자리에** — 늘 막대의 **`to` 쪽 바깥 6px**. 옛 판은 recharts 의
 *     `position="top"` 이라 음수 막대에서 이름표가 **막대 아래끝이 아니라 위**에 붙어
 *     이웃과 높이가 들쭉날쭉했다.
 *  ⑤ **눈금을 반올림한다** — 공유 `dotTicks` 를 쓴다(1·2·5×10ᵏ). 오너가 본
 *     **195 / −382** 같은 날 수는 recharts 가 `domain` 의 두 끝을 그대로 찍어서 난 것이고,
 *     그 병은 점 플롯에서 이미 고쳐 **같은 함수**가 리포에 있다(두 번째 판본 금지).
 *  ⑥ **영선 강조** — 1.5px. ★★★ **회색이다** [`OWNER_RULES` §2.3 · LANE 2 R-2]:
 *     기준선·띠는 회색이고 **자료 마크만 색을 가진다.** 여기서 색을 가진 것은 막대뿐이다.
 *  ⑦ 유리=초록 · 불리=빨강 — `TONE_TEXT` 한 지도에서 온다.
 */

/** 막대의 폭 — 칸을 다 먹지 않는다(남는 자리가 ①의 틈이고 ②의 연결선이 지난다). */
const BAR_W = 26
/** 막대가 칸을 넘지 않게 하는 상한 — 칸이 좁으면 막대도 좁아진다. */
const BAR_MAX_FRACTION = 0.55
/** 세로축이 쓰는 폭 — 눈금 글자 자리(`YAxis width`). */
const AXIS_W = 76
const MARGIN = {top: 20, right: 8, left: 0, bottom: 4} as const

export function Waterfall({
  bars,
  height,
}: {
  bars: readonly WaterfallBar[]
  /*  ⛔ 쓰지 마라 — 키는 **잰다**(아래 `useBox`). 남겨 둔 것은 시험이 고정 키로
      찍어 볼 수 있게 하려는 것뿐이다. */
  height?: number
}) {
  /*  ★★★ **키를 상수로 박지 않는다** [OWNER 2026-11-24 — "derived from the measured
   *  container height, not from a constant tuned for 1080"]. 오너의 실제 창은
   *  **1920×911** 이고 거기서 걸음 몸통은 **576px** 다(1080 에서는 745px 였다).
   *  ⛔ `ResponsiveContainer height="100%"` 도 안 된다 — 부모가 flex 이고 명시 키가
   *    없으면 Recharts 가 0 으로 읽고 작게 그린다.
   *  ★ **폭도 같이 잰다** — ②의 연결선 길이가 「칸 폭 − 막대 폭」이고, 칸 폭은
   *    `(그림 폭 − 축 − 여백) / 막대 수` 다. 이것을 모르면 연결선을 못 그린다. */
  const [box, h, w] = useBox(height)
  if (bars.length === 0) return null
  const data = bars.map((b) => ({
    ...b,
    /* 만원. 막대의 두 끝을 **그대로** 넘긴다 — 높이를 여기서 다시 세지 않는다. */
    span: [b.from / 10_000, b.to / 10_000] as [number, number],
    v: b.u / 10_000,
  }))
  const lo = Math.min(0, ...data.map((d) => Math.min(d.span[0], d.span[1])))
  const hi = Math.max(0, ...data.map((d) => Math.max(d.span[0], d.span[1])))
  //  ⑤ 눈금이 **축의 두 끝을 정한다** — 그 반대가 아니다(`dotTicks` 머리말).
  const {ticks, digits} = dotTicks(lo, hi)

  //  ② 연결선 길이 — 칸 폭에서 막대 폭을 뺀 것. 폭을 아직 못 쟀으면 0(첫 렌더).
  const plotW = Math.max(0, w - AXIS_W - MARGIN.left - MARGIN.right)
  const bandW = plotW > 0 ? plotW / data.length : 0
  const barW = Math.max(6, Math.min(BAR_W, bandW * BAR_MAX_FRACTION))
  const linkW = Math.max(0, bandW - barW)

  return (
    <VStack ref={box} height="100%">
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={data} margin={{...MARGIN}}>
          <XAxis
            dataKey="label"
            interval={0}
            tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={(v: number) => signed(v, digits)}
            tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
            axisLine={false}
            tickLine={false}
            width={AXIS_W}
          />
          {/*  ⑥ 0 선 — 부호가 있는 축에는 **반드시** 0 이 보여야 한다. **회색**이고
              1.5px 로 다른 격자보다 굵다(§2.3: 기준선은 색을 안 가진다). */}
          <ReferenceLine y={0} stroke="var(--color-border-emphasized)" strokeWidth={1.5} />
          <Tooltip content={<WfTip digits={digits} />} cursor={false} />
          <Bar
            dataKey="span"
            isAnimationActive={false}
            barSize={barW}
            shape={<WfBar linkW={linkW} digits={digits} last={data.length - 1} />}
          />
        </BarChart>
      </ResponsiveContainer>
    </VStack>
  )
}

/**
 * 막대 하나 — **몸통 + 연결선 + 값 이름표**를 한 번에 그린다.
 *
 * ★ 왜 `Cell` + `LabelList` 가 아니라 제 모양인가: ②연결선과 ④일관된 이름표 자리가
 *   recharts 의 기성 부품으로는 안 나온다(`LabelList position="top"` 은 음수 막대에서
 *   «값이 있는 끝»이 아니라 «위»에 붙는다). 셋을 한 자리에서 그리면 기하가 한 번만
 *   계산되고, 그래서 서로 어긋날 수가 없다.
 *
 * ⚠ recharts 가 넘기는 `x·y·width·height` 는 **그린 사각형**이다 — `y` 가 위, `height`
 *   가 아래로 자란다. 그 사각형의 어느 변이 `to` 인지는 **부호가** 정한다.
 */
function WfBar(props: {
  linkW?: number
  digits?: number
  last?: number
  x?: number
  y?: number
  width?: number
  height?: number
  index?: number
  payload?: WaterfallBar & {v: number}
}) {
  const {x = 0, y = 0, width = 0, height: rawH = 0, linkW = 0, digits = 0, last = 0, index = 0} = props
  const p = props.payload
  if (!p) return null
  const tone = p.v >= 0 ? TONE_TEXT.good : TONE_TEXT.bad

  /*  ⛔⛔ **범위 막대의 `height` 는 «음수로» 온다 — 2026-12-01, 첫 판이 여기서 깨졌다.**
   *  recharts 는 `dataKey` 가 `[from, to]` 인 막대에서 `y` 를 **`from` 쪽 변**에 두고
   *  `height` 에 **부호 있는 차**를 담는다. 기성 `Rectangle` 은 제 안에서 그것을
   *  정규화하는데(음수면 `y += height; height = -height`), 제 모양을 그리면 그 일을
   *  **내가** 해야 한다. 안 하면 `Math.max(1, 음수)` 가 **1** 이 되어 막대마다
   *  **1px 짜리 실오라기**가 선다 — 실측 스크린샷에서 캐리 −755 짜리 막대가 그렇게 섰다.
   *  ⇒ 상자를 먼저 **정규화**하고, 그 다음에야 어느 변이 `to` 인지 묻는다. */
  const top = rawH < 0 ? y + rawH : y
  const h = Math.abs(rawH)
  //  `to` 쪽 변 — 양수 막대는 위, 음수 막대는 아래(정규화한 상자에서).
  const toY = p.v >= 0 ? top : top + h
  //  ④ 이름표는 늘 **`to` 쪽 바깥 6px**. 위로 나가면 위에, 아래로 나가면 아래에.
  const labelY = p.v >= 0 ? toY - 6 : toY + 16
  return (
    <g>
      {/*  ② 연결선 — 이 막대의 `to` 에서 다음 막대의 시작까지. 마지막(토탈) 뒤에는 없다.
          **회색**이다(자료가 아니라 눈이 따라가는 실이다 · §2.3). */}
      {index < last ? (
        <line
          x1={x + width}
          y1={toY}
          x2={x + width + linkW}
          y2={toY}
          stroke="var(--color-border-emphasized)"
          strokeWidth={1}
        />
      ) : null}
      {/*  ③ 토탈은 **테두리 막대**, 성분은 **채운 막대** — 색조는 같다. */}
      <rect
        x={x}
        y={top}
        width={width}
        height={Math.max(1, h)}
        fill={tone}
        fillOpacity={p.total ? 0.18 : 1}
        stroke={p.total ? tone : 'none'}
        strokeWidth={p.total ? 2 : 0}
      />
      <text
        x={x + width / 2}
        y={labelY}
        textAnchor="middle"
        fontSize="var(--font-size-sm)"
        fill="var(--color-text-secondary)"
      >
        {signed(p.v, digits)}
      </text>
    </g>
  )
}

/**
 * 막대가 읽히는 **최소** 키.
 *
 * ⚠ 60 이다(처음엔 160 이었다). 분해 걸음은 **표(가변) + 워터폴(채움)** 을 한 패널에
 *   쌓는데, 열두 줄 북에서 표가 460px 이면 1920×911 의 몸통 576px 에서 워터폴에
 *   남는 것이 100px 남짓이다. 160 을 고집하면 그 패널이 구르고, 탭으로 가르면 표 탭에
 *   **446px 짜리 빈 자리**가 생긴다(실측, 한 줄 북).
 */
const MIN_H = 60

/**
 * 제 상자의 **잰 키와 폭**(px).
 *
 * ⚠ **이 수를 쓸 수 있는 자리는 상자 키가 «먼저» 정해지는 곳뿐이다.** 워터폴은
 *   `StackItem size="fill"` 안이라 flex 가 키를 먼저 주고, 그래서 안에 `px` 를
 *   꽂아도 안 흔들린다. 반대로 패널 몸통(`astryx-stack`)은 **내용이 키를 정하므로**
 *   같은 짓을 하면 「잰 키 = 내용 키」 고리에 걸려 `MIN_H` 에서 안 자란다
 *   (실측 2026-11-24: 시뮬 「경로」 250px 몸통에서 60px 에 멈춰 149px 이 빔).
 * `ResizeObserver` 라 창 크기·걸음 전환을 따라간다.
 *
 * ⚠ 첫 렌더에는 상자가 아직 없어 `MIN_H`·0 으로 그리고, 잰 뒤 다시 그린다 — 0 으로
 *   그리면 Recharts 가 축을 안 세운다. 폭이 0 인 동안 연결선은 **안 그려진다**(0 길이).
 */
function useBox(fixed?: number): [React.RefObject<HTMLDivElement | null>, number, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [h, setH] = useState(fixed ?? MIN_H)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (!fixed) {
        const next = Math.max(MIN_H, Math.round(r.height))
        setH((prev) => (Math.abs(prev - next) > 1 ? next : prev))
      }
      const nw = Math.round(r.width)
      setW((prev) => (Math.abs(prev - nw) > 1 ? nw : prev))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fixed])
  return [ref, h, w]
}

function WfTip({
  active,
  payload,
  digits = 0,
}: {
  active?: boolean
  payload?: {payload?: WaterfallBar & {v: number}}[]
  digits?: number
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  return (
    <TipBox head={p.label}>
      <TipRow name="성분" value={`${signed(p.v, digits)} 만원`} />
      <TipRow name="누적" value={`${signed(p.to / 10_000, digits)} 만원`} />
      <TipNote>
        {p.total ? '막대들이 이 칸에서 끝난다. 테두리 막대가 합계다' : p.v >= 0 ? '이익(초록)' : '손실(빨강)'}
      </TipNote>
    </TipBox>
  )
}
