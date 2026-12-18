'use client'

import {useMemo, useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {type RangeKey, sliceRange} from '@/src/ui/chart/range'
import {level} from '@/lib/format'
import {ChartLegend, SeriesChart} from '@/src/ui/chart/SeriesChart'

/* 고른 계열의 **이력** — 수준(bp)이 기본이고 z 로 바꿔 볼 수 있다.
 *
 * ★★★ **제목에 「잔차」가 없다.** 옛 이름은 「잔차 z 와 밴드」였는데 이 길 어디에도
 *   회귀도 PCA 도 없다 — `lib/mrz.ts::rollingZ` 가 **그 계열 자신의 창 평균**을 뺀 것이고
 *   (`(v − MA_w)/σ_w`), 「잔차」는 **다른 무엇으로 설명하고 남은 것**을 뜻한다. 셈이 그
 *   말을 지지하지 않으므로 글자를 뺐다(Phase 0 §C2 — 그 길의 `grep` 결과 0).
 *
 * ★ 진입·청산·손절은 **엔진이 낸 수**를 상수 계열로 긋는다 — 화면이 z 에서 되짚지 않는다
 *   (`mrplan.py:35-39` 의 「밴드를 여기서 다시 재지 않는다」).
 * ⚠ z 보기에서는 그 셋이 **안 선다** — 수준의 수라 z 축에 얹으면 자리가 거짓이 된다.
 *   대신 ±진입σ 두 선이 선다.
 */
export type MrChartPoint = {t: string; v: number; z: number | null}

export function MrChart({
  label,
  unit,
  points,
  entry,
  exit,
  stop,
  entryZ,
}: {
  label: string
  unit: string
  points: readonly MrChartPoint[]
  /** 엔진이 낸 수준 — 없으면 선을 **안 긋는다**(0 으로 긋지 않는다). */
  entry: number | null
  exit: number | null
  stop: number | null
  entryZ: number | null
}) {
  const [mode, setMode] = useState<'level' | 'z'>('level')
  const [range, setRange] = useState<RangeKey>('1Y')

  const cut = useMemo(
    () => sliceRange(points.map((p) => ({t: p.t, v: mode === 'z' ? p.z : p.v})), range),
    [points, range, mode],
  )
  const dates = cut.map((p) => p.t)
  const vals = cut.map((p) => p.v)
  const last = [...vals].reverse().find((v) => v != null) ?? null
  const digits = mode === 'z' ? 2 : 2
  const tail = mode === 'z' ? 'σ' : unit

  /*  수준 보기에만 선이 선다 — 셋 다 **수준의 수**다. z 보기에서는 ±진입σ 로 바꾼다. */
  const lines: {id: string; label: string; value: number}[] =
    mode === 'level'
      ? [
          ...(entry == null ? [] : [{id: 'entry', label: `진입 ${level(entry, 2)}`, value: entry}]),
          ...(exit == null ? [] : [{id: 'exit', label: `청산 ${level(exit, 2)}`, value: exit}]),
          ...(stop == null ? [] : [{id: 'stop', label: `손절 ${level(stop, 2)}`, value: stop}]),
        ]
      : entryZ == null
        ? []
        : [
            {id: 'up', label: `+${level(entryZ, 2)}σ 진입`, value: entryZ},
            {id: 'dn', label: `−${level(entryZ, 2)}σ 진입`, value: -entryZ},
          ]

  const span = `${dates[0] ?? '-'} ~ ${dates.at(-1) ?? '-'}`

  /*  ★★★ **들고 있는 구간을 «면»으로 칠한다** [OWNER 2026-11-25 #6 「Entry to Target
      and Stop shading」 · 대기줄 #5 닫음]. 진입에서 청산까지가 쥐고 있는 자리다.
      ⇒ 두 테두리는 **엔진이 낸 상수 둘**이고 화면이 z 에서 되짚지 않는다 — 선 셋과
        **같은 수**를 쓴다(`entry`·`exit`). 같은 수를 두 번 짓지 않는다.
      ⚠ z 보기에는 면이 **없다** — 저쪽은 ±진입σ 둘뿐이라 「구간」이라는 것이 없고,
        없는 것을 지어내면 「여기까지 들고 있다」로 읽힌다.
      ⚠ 어느 쪽이 위인지는 **자료가 정한다**(진입 > 청산인 쪽도 있다) ⇒ min/max 로 세운다. */
  const hold =
    mode === 'level' && entry != null && exit != null
      ? {
          lo: dates.map(() => Math.min(entry, exit)),
          hi: dates.map(() => Math.max(entry, exit)),
        }
      : null

  /*  ⚠ **구간을 글자로 다시 적던 줄을 걷었다** [2026-12-01].
      앞 글은 「면은 「어디까지」를 한눈에 주고, 글자는 **그 수**를 준다 · 손절은 면 밖이라
      면이 말할 수 없다」였다. 그 수는 **이미 두 번** 서 있다 — ① 이 그림의 점선 세 줄이
      각자 제 값을 **이름표로** 달고(`rules` 의 on-line label) ② 오른쪽 **주문표**의
      「진입 · 청산 · 손절」 칸이 셋을 그대로 적는다. 세 번째로 적은 **문장**이 걸린 규칙은
      둘이다: [OWNER] 「NO conclusion sentences inside panels」 와 「MECE — 같은 자료가
      한 화면의 두 판에 안 선다」. ⇒ 지운 것은 **문장**이고 **수는 안 없어졌다.** */

  return (
    <VStack gap={2} height="100%">
      <HStack gap={2} wrap="wrap" vAlign="center">
        <SegmentedControl label="보기" value={mode} onChange={(v) => setMode(v as 'level' | 'z')} size="sm">
          <SegmentedControlItem value="level" label={`수준 (${unit})`} />
          <SegmentedControlItem value="z" label="z" />
        </SegmentedControl>
        <SegmentedControl label="창" value={range} onChange={(v) => setRange(v as RangeKey)} size="sm">
          <SegmentedControlItem value="1Y" label="1Y" />
          <SegmentedControlItem value="3Y" label="3Y" />
        </SegmentedControl>
      </HStack>

      <StackItem size="fill">
        <SeriesChart
          dates={dates}
          digits={digits}
          fill={hold}
          /*  ★★★ **상수를 안 쓴다** [OWNER 2026-11-24 — 맞춤은 «잰 상자»에서].
              `CHART_H`(260)는 **911 에서 고른 수**라 1080 에서 패널이 558px 인데 그림이
              260 에 멈춰 그림과 범례 사이가 **228px** 빈다(실측 2026-12-01).
              `'fill'` 은 패널이 주는 키를 그대로 받으므로 창이 바뀌어도 안 빈다 —
              `scan/sleeve` 의 그림과 `curve` 탭이 이미 그렇게 서 있다. */
          height="fill"
          label={`시계열 1계열 · 기준선 ${lines.length} · ${span} · ${label} ${
            last == null ? '-' : level(last, digits)
          }${tail}${lines.map((l) => ` · ${l.label}`).join('')}${
            hold == null ? '' : ' · 들고 있는 구간을 면으로 칠함'
          }`}
          /*  ★★★ **기준선은 계열이 아니다** (2026-11-30 · R-2). 앞 판은 상수 계열로
              그었고 — 계열색이 붙어 **자료와 같은 급**으로 보였다(선 넷 중 셋이 규칙인데
              색이 넷이라 어느 것이 값인지 눈이 못 골랐다). 이제 `rules` 로 넘겨
              **중립 잉크 점선 + 이름표를 선 위에** 붙인다. 색 차례도 안 민다. */
          rules={lines}
          series={[{id: 'v', label: `${label} ${mode === 'z' ? 'z' : '수준'}`, values: vals}]}
        />
      </StackItem>

      {/*  ★★★ **범례에는 «자료»만 선다** [OWNER 2026-11-25 「… with a legend」 · R-2].
           계열이 하나뿐이라 범례도 한 칸이다 — 진입·청산·손절은 **규칙**이고 이름표가
           **선 위에** 붙으므로 범례가 그것을 또 적으면 같은 말이 두 번 선다.
           ✅ **면이 섰다** (2026-11-30 · 대기줄 #5). 「LWC 에 사이를 채우는 계열이 없다」는
             앞 판의 결론이 **낡았다** — 5.2.1 의 `addCustomSeries` 로 제 렌더러를 끼웠다
             (`src/ui/chart/bandSeries.ts`). 면은 **범례에 안 선다** — 자료가 아니라
             배경이고 중립 잉크다. 글자 줄은 **남긴다**(면은 「어디까지」를, 글자는 **그 수**와
             면 밖의 **손절**을 준다). */}
      <ChartLegend series={[{id: 'v', label: `${label} ${mode === 'z' ? 'z' : '수준'}`}]} />
    </VStack>
  )
}
