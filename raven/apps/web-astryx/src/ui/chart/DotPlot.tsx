'use client'

import {
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {TipBox, TipRow} from './ChartTip'
import {signed} from '../finance/formatters'
import {type Good, toneInk} from '../finance/semantics'

/* **점 플롯** — 한 축이 **범주**인 산점 [OWNER 2026-11-25 · 대기줄 #4].
 *
 * > 「Scatter and dot plot become one idiom: the chart library's native scatter series
 * >  (a dot plot is a scatter with one categorical axis). No hand-drawn SVG charts for
 * >  either.」
 *
 * ── 무엇이 없어서 생겼나 ───────────────────────────────────────────────────
 * 수×수 산점은 이미 라이브러리로 돈다(`flow/_Quadrant.tsx` 가 recharts `ScatterChart` 다).
 * 없는 것은 **범주 축 판**이다 — 「주체별 보유」·「주체별 대차」처럼 한 축이 **이름**이고
 * 다른 축이 수인 그림. 그 자리가 비어 있어서 화면마다 제 SVG 를 그렸고, 목업이 요구한
 * 점 플롯은 **제품에 하나도 없었다**(실측 2026-11-25).
 *
 * ── 규약 ───────────────────────────────────────────────────────────────────
 * · **가로가 수, 세로가 범주**다(이름이 길다 — 세로로 세우면 글자가 안 접힌다).
 * · 점 색은 **좋/나쁨**이고 `good='none'` 이면 중립색 하나다. 글자에는 색을 안 입힌다.
 * · **말풍선이 꼭 있다** [OWNER 2026-11-30 「Every chart and table has a hover tooltip」].
 * · 영선(0)은 수 축에 **늘 선다** — 부호가 있는 수에서 0 이 어디인지가 그림의 절반이다.
 * · **값 이름표는 점 오른쪽에** 선다. 겹치면 안 그린다(겹친 글자는 둘 다 못 읽는다).
 * · 선·면을 안 그린다 — 점 플롯은 **점**이다. 막대로 바꾸면 「합」으로 읽힌다.
 *
 * ⚠ 범주가 **여덟을 넘으면** 세로 눈금 글자가 11px 에서 붙는다. 넘는 쪽은 부르는 쪽이
 *   상자 높이를 늘리거나(`height`) 줄을 줄인다 — 이 부품이 글자를 작게 만들지 않는다
 *   (한글 최소 11px · `DESIGN_SPEC` §3 고정 결정).
 */

export type DotRow = {
  /** 줄의 신원 — 열쇠다. 이름표와 **다를 수 있다**. */
  id: string
  /** 세로 축에 서는 **범주 이름**. */
  label: string
  /** 가로 축의 수. `null` 이면 **그 줄을 안 그린다**(0 으로 그리면 거짓이 된다). */
  value: number | null
  /** 말풍선의 둘째 줄 — 단위가 붙은 글자. 없으면 수를 그대로 적는다. */
  valueText?: string
  /** 말풍선에 한 줄 더. 「무엇과 견준 수인가」를 적는 자리. */
  note?: string
}

/*  **가로 축의 눈금** — 자료의 범위에서 「사람이 읽는 수」를 뽑는다.
 *
 *  ★★★ 왜 있나: recharts 는 명시한 `domain` 의 **두 끝을 눈금으로 찍는다**. 그 끝이
 *    `lo - span*0.08` 이라 축에 **`0.5930659947417974`** 가 섰다(실측 2026-11-30,
 *    FLOW 보유 점 플롯 — 그 탭 일꾼이 잡아서 내게 돌려보냈다). 자리 수만 반올림해도
 *    눈금 **간격**이 제멋대로여서(0.59 · 0.71 · 0.83) 읽는 수가 안 된다 ⇒ **간격을
 *    먼저 1·2·5×10^k 로 고르고**, 축의 두 끝을 그 간격의 배수로 늘린다.
 *
 *  ★ 0 이 **반드시** 눈금에 든다 — 두 끝이 간격의 배수이고 0 도 배수이기 때문이다.
 *    `ReferenceLine x={0}` 이 격자선과 겹쳐 서야 「영선」이 격자의 한 줄로 읽힌다.
 *
 *  ⚠ `toFixed` 로 떨어뜨린 뒤 `Number()` 로 되돌린다 — `Math.ceil(x/s)*s` 는 부동소수에서
 *    `0.30000000000000004` 를 낸다(그러면 **다시 그 수가 축에 선다**).
 */
export function dotTicks(lo: number, hi: number): {ticks: number[]; digits: number} {
  //   범위가 0 이면(모든 점이 같은 값) 간격을 지어낼 근거가 없다 ⇒ 그 값의 크기에서 뽑는다.
  const span = hi - lo || Math.abs(hi) || 1
  //   눈금 **넷**을 노린다 — 축이 좁아 더 세우면 11px 글자가 서로 붙는다.
  const raw = span / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  //   ⚠ 정규화한 간격을 **올려서** 고른다. 내려서 고르면(`>= 5 ? 5 : >= 2 ? 2 : 1`)
  //     0.593 범위가 norm 1.48 → 간격 0.1 → 눈금 **일곱**이 되어 「넷을 노린다」는
  //     위 머리말과 어긋났다(내 첫 판이 그랬고 시험이 잡았다). 올리면 0.2 → 넷이다.
  const step = (norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1) * mag
  //   간격이 1 보다 작을 때만 소수가 필요하고, 그 자리 수는 **간격**이 정한다.
  const digits = Math.max(0, -Math.floor(Math.log10(step)))
  const snap = (v: number) => Number(v.toFixed(digits + 1))
  const first = snap(Math.floor(lo / step) * step)
  const last = snap(Math.ceil(hi / step) * step)
  //   ⚠ `for (v = first; v <= last; v += step)` 는 누적 오차로 마지막 눈금을 흘린다
  //     ⇒ **몇 칸인지 세고** 칸 번호로 짓는다.
  const n = Math.round((last - first) / step)
  const ticks: number[] = []
  for (let k = 0; k <= n; k++) ticks.push(snap(first + k * step))
  return {ticks, digits}
}

export function DotPlot({
  rows,
  valueName,
  good = 'up',
  unit,
  showLabels = true,
}: {
  rows: readonly DotRow[]
  /** 가로 축의 이름 — 말풍선이 이 글자를 쓴다. */
  valueName: string
  /** 좋/나쁨 짝. 보유·대차잔량은 좋/나쁨이 **아니므로** `'none'` 을 준다. */
  good?: Good
  /** 수 꼬리(`억원`·`%`). 축 눈금과 말풍선이 같이 쓴다. */
  unit?: string
  /** 점 오른쪽의 값 이름표. 범주가 많으면 끄는 쪽이 읽힌다. */
  showLabels?: boolean
}) {
  //   ⚠ `null` 은 **버린다** — 0 으로 그리면 「0 이다」가 되고 그것은 거짓이다.
  const data = rows
    .filter((r) => r.value != null && Number.isFinite(r.value))
    .map((r) => ({...r, value: r.value as number}))
  if (data.length === 0) return null
  //   영선을 가운데 두지 않는다 — 한쪽 부호만 있으면 반쪽이 빈다. 범위는 자료가 정한다.
  const lo = Math.min(0, ...data.map((d) => d.value))
  const hi = Math.max(0, ...data.map((d) => d.value))
  //   ★ **눈금이 축의 두 끝을 정한다** — 그 반대가 아니다(위 `dotTicks` 의 까닭).
  //     옛 코드: `pad = (hi - lo || max || 1) * 0.08` 를 양끝에 더하고 **그 수를 찍었다**.
  const {ticks, digits: tickDigits} = dotTicks(lo, hi)
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{top: 8, right: 56, bottom: 18, left: 2}}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 3" horizontal={false} />
        <XAxis
          type="number"
          dataKey="value"
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          //   `signed` 를 부른다 — 서식이 사는 자리는 `lib/format.ts` **한 곳**이고
          //   (`formatters.ts` 머리말: 「여기에 새 함수를 더하지 마라」) 축은 **천 단위
          //   쉼표**가 있어야 한다 [OWNER 아침 브리프 「including chart axes」].
          //   `level` 은 `toFixed` 라 쉼표가 없다 — `SeriesChart::axisNum` 과 같은 고침이다.
          tickFormatter={(v: number) => signed(v, tickDigits)}
          name={valueName}
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          stroke="var(--color-border-emphasized)"
        />
        <YAxis
          type="category"
          dataKey="label"
          //   ★ 이름 열의 폭은 **가장 긴 이름**이 요구하는 만큼이다. 글자를 안 자른다
          //     (이 리포는 말줄임이 금지다) ⇒ 부르는 쪽이 긴 이름을 줄이거나 상자를 넓힌다.
          width={Math.min(168, 12 + Math.max(...data.map((d) => d.label.length)) * 12)}
          tick={{fontSize: 11, fill: 'var(--color-text-primary)'}}
          stroke="var(--color-border-emphasized)"
        />
        <ReferenceLine x={0} stroke="var(--color-border-emphasized)" />
        <Tooltip
          cursor={false}
          isAnimationActive={false}
          content={<DotTip valueName={valueName} unit={unit} />}
        />
        <Scatter data={data} isAnimationActive={false} shape="circle">
          {data.map((d) => (
            <Cell key={d.id} fill={toneInk(d.value, good)} />
          ))}
          {/*  ⚠ 글자 모양은 `style={{…}}` 가 아니라 **프롭**으로 준다 — `astryx-check` 의
               `inline-style` 이 막고, recharts 는 `fill`·`fontSize` 를 프롭으로 받는다. */}
          {showLabels ? (
            <LabelList
              dataKey="valueText"
              position="right"
              offset={8}
              fontSize={11}
              fill="var(--color-text-secondary)"
            />
          ) : null}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  )
}

function DotTip({
  active,
  payload,
  valueName,
  unit,
}: {
  active?: boolean
  payload?: {payload: DotRow & {value: number}}[]
  valueName: string
  unit?: string
}) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <TipBox>
      <TipRow name={d.label} value={null} />
      <TipRow name={valueName} value={d.valueText ?? `${d.value}${unit ? ` ${unit}` : ''}`} />
      {d.note ? <TipRow name={d.note} value={null} /> : null}
    </TipBox>
  )
}
