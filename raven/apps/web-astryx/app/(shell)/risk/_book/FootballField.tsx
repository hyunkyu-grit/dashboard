/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`sim/_Sim.tsx`)이 진다
 *   (`_book/BookPanel.tsx` 머리에 같은 글이 있다). */
import {useEffect, useRef, useState} from 'react'
import {VStack} from '@astryxdesign/core/Layout'
import {Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {signed} from '@/lib/format'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {toneInk} from '@/src/ui/finance/semantics'

/* **풋볼필드** — 네 시나리오를 한 그림에 [OWNER 2026-12-01 10:28 B8].
 *
 * > 「머리 그림을 **네 시나리오의 풋볼필드**로(Base·Bull·Bear·Crisis) — 시나리오마다
 * >  한 줄, 경로의 **최악~최선** 막대, **만기 손익에 점**, 영선, 만기 손익으로
 * >  초록/빨강, 말풍선에 성분(평가·캐리·롤다운)과 금리 경로 요약 · **누르면 그
 * >  시나리오의 워터폴**이 아래에 · 기본 Base.」
 *
 * ── 왜 이 그림인가 ─────────────────────────────────────────────────────────
 * 옛 머리 그림은 **고른 케이스 하나의 워터폴**이었다. 그래서 「네 경로 중 어디가
 * 제일 아픈가」를 보려면 케이스를 네 번 갈아 끼워야 했고, 그 비교가 이 화면의 목적이다.
 * 풋볼필드는 **범위(최악~최선)와 착지점(만기)** 을 한 줄에 겹쳐 그 물음에 바로 답한다.
 *
 * ── 점은 **한 종류뿐이다** [`OWNER_RULES` §4 · 아침 브리프] ──────────────────
 * ★★★ 「점 그림은 한 가지뿐 — 점 플롯(공유 `DotPlot`)」. 그래서 만기 점은 **그 문법
 *   그대로**다: 같은 마크(원), 같은 색 함수(`toneInk`), 같은 이름표 자리(점 오른쪽
 *   11px 글자). **두 번째 점 종족을 만들지 않는다** — 마름모·십자·눈금 전부 아니다.
 * ⚠ 그런데 `DotPlot` **부품 자체는 못 쓴다**: 저것은 제 `ScatterChart` 와 제 축을
 *   통째로 들고 오므로 막대 위에 겹칠 수가 없다. ⇒ **문법을 가져오고 부품은 안 가져온다**
 *   (그래서 `toneInk` 와 `dotTicks` 를 **그 파일에서** import 한다 — 두 번째 판본 금지).
 *
 * ── 색과 기준선 ────────────────────────────────────────────────────────────
 * · 막대·점은 **만기 손익**의 좋/나쁨으로 칠한다(`toneInk(maturity, 'up')`).
 *   ⚠ 최악값이 아니라 **만기값**이다 — 오너가 그렇게 적었고, 「그래서 결국 얼마인가」가
 *     이 그림이 답하는 물음이다.
 * · ★★★ **영선은 회색** [`OWNER_RULES` §2.3]. 기준선·띠는 색을 안 가지고 **자료
 *   마크만** 가진다. 다른 레인이 이 규칙에 가드를 붙이고 있다.
 * · 뜻이 색에만 안 기댄다 — 값 이름표와 말풍선이 같은 말을 한다(§1).
 */

export type FieldRow = {
  id: string
  label: string
  /** 경로에서 가장 낮았던 누적 손익(만원). */
  worst: number
  /** 가장 높았던 누적 손익(만원). */
  best: number
  /** 만기 손익(만원) — 점이 여기 선다. 색도 이 수가 정한다. */
  maturity: number
  /** 말풍선의 성분 줄(평가·캐리·롤다운 …). */
  parts: {name: string; v: number | null}[]
  /** 말풍선의 **금리 경로 요약** — 「+50bp · 1Y −10 · 10Y +5 · 240일 선형」 꼴. */
  path: string
}

/** 점의 반지름 — `DotPlot` 의 recharts 기본 산점과 같은 크기감. */
const DOT_R = 5
/** 세로축(이름) 폭 — 가장 긴 이름이 정한다. 글자를 안 자른다(말줄임 금지). */
const NAME_W = 76
const MARGIN = {top: 10, right: 64, left: 0, bottom: 20} as const
const ROW_H = 34
const BAR_H = 16

export function FootballField({
  rows,
  selected,
  onPick,
  height,
}: {
  rows: readonly FieldRow[]
  selected?: string
  /** 줄을 누르면 그 시나리오가 골라진다 — 아래 워터폴이 따라 바뀐다. */
  onPick?: (id: string) => void
  height?: number
}) {
  const [box, h] = useBoxHeight(height, rows.length)
  if (rows.length === 0) return null
  const data = rows.map((r) => ({
    ...r,
    /* 막대의 두 끝. recharts 는 배열 값을 **떠 있는 막대**로 그린다. */
    span: [r.worst, r.best] as [number, number],
  }))
  const lo = Math.min(0, ...data.map((d) => d.worst))
  const hi = Math.max(0, ...data.map((d) => d.best))
  //  눈금을 **반올림해서** 축의 두 끝을 정한다(공유 `dotTicks` · B7 과 같은 자).
  const {ticks, digits} = dotTicks(lo, hi)
  const byLabel = new Map(rows.map((r) => [r.label, r.id]))

  return (
    <VStack ref={box} height="100%">
      <ResponsiveContainer width="100%" height={h}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{...MARGIN}}
          barSize={BAR_H}
          onClick={(s: {activeLabel?: string | number}) => {
            const id = byLabel.get(String(s?.activeLabel ?? ''))
            if (id && onPick) onPick(id)
          }}
        >
          <XAxis
            type="number"
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={(v: number) => signed(v, digits)}
            tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={NAME_W}
            tick={{fontSize: 11, fill: 'var(--color-text-primary)'}}
            axisLine={false}
            tickLine={false}
          />
          {/*  영선 — **회색**이다(§2.3). 부호가 있는 축에서 0 이 어디인지가 그림의 절반. */}
          <ReferenceLine x={0} stroke="var(--color-border-emphasized)" strokeWidth={1.5} />
          <Tooltip content={<FieldTip digits={digits} />} cursor={false} />
          <Bar
            dataKey="span"
            isAnimationActive={false}
            shape={<FieldBar digits={digits} selected={selected} />}
          />
        </BarChart>
      </ResponsiveContainer>
    </VStack>
  )
}

/**
 * 한 줄 — **범위 막대 + 만기 점 + 값 이름표**를 한 번에 그린다.
 *
 * ⚠ 점의 x 는 **막대의 기하에서** 뽑는다: 막대가 `worst..best` 를 `x..x+width` 로
 *   덮으므로 `maturity` 의 자리는 그 안의 선형 보간이다. 축 scale 을 따로 끌어오지
 *   않으므로 **막대와 점이 어긋날 수가 없다**(한 수에서 둘 다 나온다).
 * ⚠ 경로가 평평하면(`best === worst`) 너비가 0 이다 — 그때 점은 막대 자리에 선다.
 */
function FieldBar(props: {
  digits?: number
  selected?: string
  x?: number
  y?: number
  width?: number
  height?: number
  payload?: FieldRow
}) {
  const {x = 0, y = 0, width: rawW = 0, height = 0, digits = 0, selected} = props
  const p = props.payload
  if (!p) return null
  const ink = toneInk(p.maturity, 'up')
  /*  ⛔ **범위 막대의 `width` 도 부호가 있다** — 세로 워터폴의 `height` 와 같은 함정이고
      같은 날 같은 자리에서 물었다(`Waterfall.tsx::WfBar` 의 ⛔). 먼저 정규화한다. */
  const left = rawW < 0 ? x + rawW : x
  const w = Math.max(1, Math.abs(rawW))
  const span = p.best - p.worst
  const dotX = span > 0 ? left + ((p.maturity - p.worst) / span) * w : left + w / 2
  const midY = y + height / 2
  const on = selected === p.id
  return (
    <g>
      {/*  고른 줄은 **테두리**로 표시한다 — 색이 아니라 모양이다(색은 좋/나쁨이 쓴다). */}
      {on ? (
        <rect
          x={left - 3}
          y={y - 4}
          width={w + 6}
          height={height + 8}
          fill="none"
          stroke="var(--color-border-emphasized)"
          strokeWidth={1}
          rx={3}
        />
      ) : null}
      {/*  최악~최선 범위. 옅게 둬서 **점이 주인공**이 되게 한다. */}
      <rect x={left} y={y} width={w} height={height} fill={ink} fillOpacity={0.28} />
      {/*  만기 점 — 공유 `DotPlot` 과 **같은 종족**(원 · `toneInk`). */}
      <circle cx={dotX} cy={midY} r={DOT_R} fill={ink} />
      {/*  값 이름표 — 점 플롯 규약대로 **점의 오른쪽 8px** 이다.
          ⛔ 막대의 오른쪽 끝에 두지 않는다 — 거기는 **최선값**의 자리이고, 만기값을
            거기 적으면 「오른쪽 끝 = 이 수」로 읽힌다(첫 판이 그랬다). */}
      <text
        x={dotX + DOT_R + 6}
        y={midY + 4}
        textAnchor="start"
        fontSize={11}
        fill="var(--color-text-secondary)"
      >
        {signed(p.maturity, digits)}
      </text>
    </g>
  )
}

/** 줄 수에 맞춰 키를 정하되, 상자가 더 크면 상자를 쓴다(빈 자리를 안 남긴다). */
function useBoxHeight(fixed: number | undefined, n: number): [React.RefObject<HTMLDivElement | null>, number] {
  const min = Math.max(120, n * ROW_H + MARGIN.top + MARGIN.bottom)
  const ref = useRef<HTMLDivElement | null>(null)
  const [h, setH] = useState(fixed ?? min)
  useEffect(() => {
    if (fixed) return
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const next = Math.max(min, Math.round(el.getBoundingClientRect().height))
      setH((prev) => (Math.abs(prev - next) > 1 ? next : prev))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fixed, min])
  return [ref, h]
}

function FieldTip({
  active,
  payload,
  digits = 0,
}: {
  active?: boolean
  payload?: {payload?: FieldRow}[]
  digits?: number
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  return (
    <TipBox head={p.label}>
      <TipRow name="만기 손익" value={`${signed(p.maturity, digits)} 만원`} />
      <TipRow name="경로 최악" value={`${signed(p.worst, digits)} 만원`} />
      <TipRow name="경로 최선" value={`${signed(p.best, digits)} 만원`} />
      {p.parts.map((c) => (
        <TipRow
          key={c.name}
          name={c.name}
          value={c.v == null ? 'n/a' : `${signed(c.v, digits)} 만원`}
        />
      ))}
      <TipNote>{`금리 경로 ${p.path} · 누르면 아래에 이 시나리오의 워터폴이 표시된다`}</TipNote>
    </TipBox>
  )
}
