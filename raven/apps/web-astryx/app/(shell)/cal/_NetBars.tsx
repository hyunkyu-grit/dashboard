'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Bar, BarChart, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis} from 'recharts'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {level} from '@/lib/format'
import {cellText} from '@/lib/calfmt'
import type {NetMonth} from './_supply'

/* **월간 순발행** — 승인 목업 `CAL_Mof` 「Net KTB Issuance」.
 *
 * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「**묶은 막대 + 순발행 표식**」 ·
 *   목업 머리 「조원, 월간」 · 범례 셋(`발행` · `상환, 바이백` · `순발행`).
 *
 * ── 꼴 — **영선을 두고 거울처럼** ───────────────────────────────────────────
 * 목업은 두 막대를 **나란히** 세우지 않는다(실측: 둘이 같은 x 에 있고 하나는 위, 하나는
 * 아래다). 나란히 세우면 「발행이 상환보다 컸나」를 **두 키를 재서** 알아야 하는데,
 * 거울로 세우면 **검은 표식이 영선의 어느 쪽인가**로 바로 읽힌다 — 그것이 순발행이다.
 * ⇒ recharts 의 같은 `stackId` 에 **부호가 다른 두 계열**을 넣고,
 *   **`stackOffset="sign"` 을 같이 건다.**
 *   ⛔⛔ **그 올이 없으면 부호가 안 갈린다** — 기본값 `"none"` 은 **차례로 누적**하므로
 *     상환(여기서는 음수)이 발행 막대를 **덮는다**. 아래 `BarChart` 의 ⛔⛔ 에 실증이 있다.
 *   ⚠ 누적 워터폴에서는 그 갈림이 **결함**이다(`_Waterfall.tsx` 의 ⛔⛔) — 여기서는
 *     **원하는 것**이다. 같은 동작이 한 자리에서는 병이고 다른 자리에서는 약이다.
 *
 * ★ 색은 **부호가 아니라 뜻**이다: 발행은 공급이 늘어 금리에 **불리**(빨강), 상환·바이백은
 *   **유리**(초록) — `OWNER_RULES` §2.4 「금리·스프레드는 오르면 나쁨」. 달마다 부호가
 *   바뀌지 않으므로 두 색이 **범주색**으로 고정된다.
 * ★ 순발행 표식은 **검정**이다(자료 마크이고 기준선이 아니다) — 목업의 그 자리.
 * ★ 영선은 **회색**이고 1.5px(§2.3 · 목업도 `#C8C8C3` 로 다른 격자보다 진하게 그렸다).
 *
 * ⚠ 뜻이 색에만 안 기댄다 [`OWNER_RULES` §1] — 범례가 세 낱말을 적고, 달마다 **순발행
 *   값이 수로** 선다. 말풍선은 세 수를 다 적는다.
 */

const s = stylex.create({
  /*  범례 색점 — 값이 **런타임이 아니라 고정**이라 정적 규칙이다(`check_dyn_style` 의
      줄임-속성 덫은 동적 StyleX 에만 걸린다. 그래도 낱개 속성으로 적는다). */
  dot: {width: 8, height: 8, flexShrink: 0, borderRadius: 'var(--radius-element)'},
  iss: {backgroundColor: 'var(--color-text-error)'},
  mat: {backgroundColor: 'var(--color-text-success)'},
  net: {backgroundColor: 'var(--color-text-primary)'},
})

/** 범례 한 줄 — 목업의 세 낱말. */
const LEGEND = [
  {key: 'iss', label: '발행'},
  {key: 'mat', label: '상환, 바이백'},
  {key: 'net', label: '순발행'},
] as const

export function NetBars({months, unit = '조원'}: {months: readonly NetMonth[]; unit?: string}) {
  if (months.length === 0) return null
  const lo = Math.min(0, ...months.map((m) => m.matJo), ...months.map((m) => m.netJo))
  const hi = Math.max(0, ...months.map((m) => m.issJo), ...months.map((m) => m.netJo))
  //  ★ 눈금이 정의역을 정한다 — 그 반대가 아니다(`dotTicks` 머리말).
  const {ticks, digits} = dotTicks(lo, hi)
  return (
    <VStack gap={1} height="100%">
      <HStack gap={3}>
        {LEGEND.map((l) => (
          <HStack key={l.key} gap={1} vAlign="center">
            {/*  astryx-ok(no-astryx-part): 방향색 색점 — Astryx 에 임의 토큰 색의 점 부품이 없다 (GAPS G2b) */}
            <div aria-hidden {...stylex.props(s.dot, s[l.key])} />
            <Text type="supporting" color="secondary">
              {l.label}
            </Text>
          </HStack>
        ))}
      </HStack>
      <StackItem size="fill">
        <ResponsiveContainer width="100%" height="100%">
          {/*  ⛔⛔ **`stackOffset="sign"` 이 없으면 부호가 안 갈린다 — 2026-12-01 검토가 잡았다.**
               이 파일 머리말의 「recharts 가 양수와 음수를 두 더미로 갈라 쌓는다」는 **틀렸다**:
               기본값 `"none"` 은 **차례로 누적**하므로 음수인 상환이 발행 막대의 위에서
               아래로 그려져 **발행 막대를 덮는다**. 실측: 9월(발행 17.4 · 상환 18.6)이
               **온통 초록 한 덩이**로 서고 17.4조짜리 발행 막대가 **안 보였다** — 판 제 ⓘ 는
               「발행을 영선 위로」라 적는데 화면이 그 반대였다.
               ★ **칠한 점 수로는 안 잡힌다**(막대는 여전히 그려진다) — 수와 눈으로만 잡힌다. */}
          <BarChart
            data={months as NetMonth[]}
            stackOffset="sign"
            margin={{top: 14, right: 8, left: 0, bottom: 4}}
          >
            <XAxis
              dataKey="label"
              interval={0}
              tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[ticks[0], ticks[ticks.length - 1]]}
              ticks={ticks}
              tickFormatter={(v: number) => level(v, digits)}
              tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
              axisLine={false}
              tickLine={false}
              width={46}
            />
            {/*  영선 — **회색** 1.5px(§2.3). 이 그림의 뜻이 전부 「0 의 어느 쪽이냐」다. */}
            <ReferenceLine y={0} stroke="var(--color-border-emphasized)" strokeWidth={1.5} />
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              content={<NetTip digits={digits} unit={unit} />}
            />
            {/*  같은 `stackId` — 양수(발행)는 위로, 음수(상환)는 아래로 갈라 쌓인다(머리말). */}
            <Bar
              dataKey="issJo"
              stackId="a"
              isAnimationActive={false}
              fill="var(--color-text-error)"
              fillOpacity={0.75}
              maxBarSize={64}
            />
            <Bar
              dataKey="matJo"
              stackId="a"
              isAnimationActive={false}
              fill="var(--color-text-success)"
              fillOpacity={0.75}
              maxBarSize={64}
            />
            {/*  순발행 — 납작한 검은 표식 + 값 이름표. */}
            <Scatter dataKey="netJo" isAnimationActive={false} shape={<NetMark digits={digits} />} legendType="none" />
          </BarChart>
        </ResponsiveContainer>
      </StackItem>
    </VStack>
  )
}

/** 순발행 표식 하나 — 막대보다 조금 넓은 납작한 사각 + 그 위(아래)의 값. */
function NetMark(props: {cx?: number; cy?: number; digits?: number; payload?: NetMonth}) {
  const {cx, cy, digits = 1} = props
  const p = props.payload
  if (cx == null || cy == null || p == null) return null
  const w = 36
  //   값 이름표는 표식 **바깥**에 — 양수는 위, 음수는 아래(막대와 안 겹친다).
  const ty = p.netJo >= 0 ? cy - 7 : cy + 15
  return (
    <g>
      <rect x={cx - w / 2} y={cy - 1.5} width={w} height={3} fill="var(--color-text-primary)" />
      <text x={cx} y={ty} textAnchor="middle" fontSize={11} fill="var(--color-text-primary)">
        {/*  ⚠ **소수 한 자리를 꼭 세운다** — `dotTicks` 가 눈금에서 낸 `digits` 는 조원
             범위에서 **0** 이고, 그러면 −1.2조가 `-1` 로 찍혀 **0.2조가 사라진다**
             (2026-12-01 검토가 잡았다). 눈금의 자리 수와 **값의 자리 수는 다른 물건**이다.
             ★ `cellText(…, true)` 를 쓴다 — `signed()` 는 양수에 `+` 를 안 붙여서 같은
               화면의 표(`+3.0`)와 꼴이 갈렸다(검토 8번). */}
        {cellText(p.netJo, Math.max(1, digits), true)}
      </text>
    </g>
  )
}

function NetTip({
  active,
  payload,
  digits = 1,
  unit,
}: {
  active?: boolean
  payload?: {payload?: NetMonth}[]
  digits?: number
  unit?: string
}) {
  const p = payload?.[0]?.payload
  if (!active || p == null) return null
  const u = unit ? ` ${unit}` : ''
  const d1 = Math.max(1, digits)
  return (
    <TipBox head={p.label}>
      {/*  ⚠ 자리 수는 **눈금의 것이 아니라 값의 것**이다 — 조원 범위에서 `digits` 가 0 이라
           그대로 쓰면 17.4 가 `17` 로 찍힌다(위 `NetMark` 의 ⚠ 와 같은 뿌리). */}
      <TipRow name="발행" value={`${level(p.issJo, d1)}${u}`} />
      {/*  아래로 그리느라 음수로 담았다 — 말풍선은 **크기**를 적는다(부호는 뜻이 아니다). */}
      <TipRow name="상환, 바이백" value={`${level(Math.abs(p.matJo), d1)}${u}`} />
      <TipRow name="순발행" value={`${cellText(p.netJo, d1, true)}${u}`} />
      <TipNote>{`영업일 ${p.days}일치 - 검은 표식이 순발행이다`}</TipNote>
    </TipBox>
  )
}
