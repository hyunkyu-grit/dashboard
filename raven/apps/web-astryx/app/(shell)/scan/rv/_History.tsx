'use client'

import {useMemo, useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import {type RangeKey, sliceRange} from '@/src/ui/chart/range'
import {level} from '@/lib/format'
import {SeriesChart} from '@/src/ui/chart/SeriesChart'

/* 고른 칸의 **스프레드 이력** — 52주 평균과 ±1σ · ±2σ.
 *
 * ★ 자료는 `:8200 /api/rv/history` 다. **`curve_hist.json` 이 아니다** — 거기 본드스왑 칸은
 *   테너 일곱뿐이라 3M·1.5Y·2.5Y 가 없고 56칸 중 21칸이 영영 빈다(`scan/_data.ts::rvHistory`).
 * ★ 평균과 σ 를 **저쪽이 같이 준다**(`spread: {now, mean, sd}`) — 화면이 다시 세지 않는다.
 *
 * ★★★ **σ 는 회색 음영 구역이다** [OWNER LANE 2 R-2 / 2.5b · `docs/OWNER_RULES.md` §2.3].
 *   ±1σ·±2σ 가 **회색 두 틴트**, 평균이 **얇은 회색 선**, **자료 선만 색을 가진다.**
 *   ⇒ `fill`(±2σ) 을 깔고 그 위에 `band`(±1σ + 평균선)를 포갠다. 둘 다 `--color-border`
 *     반투명이라 **겹친 안쪽이 저절로 한 틴트 더 진하다** — 틴트를 손으로 두 개 짓지 않는다.
 *
 * ⚠ **앞 판은 상수 계열 다섯이었다** (보라·청록·주황·초록·빨강). 머리말이 「LWC 5.2.1 에
 *   두 계열 사이를 칠하는 계열이 없다」라 적고 선으로 대신했는데 — **그 결론이 낡았다.**
 *   `addCustomSeries` 가 있고 이 리포는 이미 `src/ui/chart/bandSeries.ts` 로 쓰고 있었다.
 *   상수 계열로 그으면 ① 계열색이 붙어 자료와 **같은 급**으로 보이고 ② 범례를 차지하고
 *   ③ 색 차례를 밀어 **진짜 자료의 색이 바뀐다**. 선 여섯 중 다섯이 기준선인데 색이
 *   여섯이라 눈이 **어느 것이 값인지 못 골랐다**(실측 2026-12-01 · before 스샷).
 *
 * ★ 「위 = Cheap」/「아래 = Rich」 **글자는 유지한다** — 오너 결정이다(§2.3). 띠가 생겨도
 *   어느 쪽이 싼 쪽인지는 **색도 모양도 말해 주지 않는다.**
 */
export function RvHistoryChart({
  label,
  baseLabel,
  points,
  mean,
  sd,
  now,
  pct,
  short,
}: {
  label: string
  baseLabel: string
  points: readonly {t: string; v: number | null}[]
  mean: number
  sd: number
  now: number
  pct: number | null
  short: string | null
}) {
  const [range, setRange] = useState<RangeKey>('1Y')
  const cut = useMemo(() => sliceRange([...points], range), [points, range])
  const dates = cut.map((p) => p.t)
  const vals = cut.map((p) => p.v)
  const z = sd > 0 ? (now - mean) / sd : null

  /*  회색 두 틴트 + 평균선의 재료. **`sd > 0` 일 때만** 짓는다 — σ 가 0 이면 띠가 폭 0 이라
      「여기 구역이 있다」가 거짓이 된다(이 리포의 「0 과 모름을 섞지 않는다」). */
  const zones =
    sd > 0
      ? {
          lo2: dates.map(() => mean - 2 * sd),
          hi2: dates.map(() => mean + 2 * sd),
          lo1: dates.map(() => mean - sd),
          hi1: dates.map(() => mean + sd),
          mean: dates.map(() => mean),
        }
      : null

  /*  기준 다섯 — 평균과 ±1σ · ±2σ. **계열로 긋지 않는다**(머리말 ⚠).
      남겨 둔 까닭은 **`aria-label` 이 이 수들을 적기 때문**이다 — 띠는 캔버스라
      읽어 주는 자에게 보이지 않고, 값 명세(`measure/numbers.py`)도 이 글자를 센다. */
  const lines: {id: string; label: string; v: number}[] = [
    {id: 'mean', label: `52주 평균 ${level(mean, 1)}`, v: mean},
    {id: 'p1', label: `+1σ ${level(mean + sd, 1)}`, v: mean + sd},
    {id: 'p2', label: `+2σ ${level(mean + 2 * sd, 1)}`, v: mean + 2 * sd},
    {id: 'm1', label: `−1σ ${level(mean - sd, 1)}`, v: mean - sd},
    {id: 'm2', label: `−2σ ${level(mean - 2 * sd, 1)}`, v: mean - 2 * sd},
  ]

  return (
    <VStack gap={2} height="100%">
      <HStack gap={3} wrap="wrap" vAlign="center">
        <SegmentedControl label="창" value={range} onChange={(v) => setRange(v as RangeKey)} size="sm">
          <SegmentedControlItem value="1Y" label="1Y" />
          <SegmentedControlItem value="3Y" label="3Y" />
        </SegmentedControl>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {`vs ${baseLabel} · 오늘 ${level(now, 1)}bp${
            z == null ? '' : ` · z ${level(z, 2)}`
          } · 52주 백분위 ${pct == null ? '-' : `${level(pct, 1)}%`} · 숏 수단 ${short ?? '없음'}`}
        </Text>
      </HStack>

      {/*  위가 Cheap · 아래가 Rich — 띠를 못 칠하므로 **글자**가 그 말을 한다 [OWNER D5]. */}
      <HStack gap={2} hAlign="between">
        <Text type="supporting" color="secondary">
          위 = Cheap (평균보다 넓다)
        </Text>
        <Text type="supporting" color="secondary">
          아래 = Rich
        </Text>
      </HStack>

      <StackItem size="fill">
        <SeriesChart
          dates={dates}
          digits={1}
          /*  ★ `CHART_H`(260) 을 **안 쓴다** — 1440x810 에서 패널에 담길 자리가 228px 뿐이라
              고정 키가 칸 안을 96px 구르게 했다(실측 2026-11-24). `'fill'` 은 상수가 아니라
              **잰 상자**를 따른다 [OWNER 2026-11-24 「fit rules from the measured
              container height」]. 공유 상수는 그대로 둔다(`src/ui` 는 이 레인 밖). */
          height="fill"
          label={`시계열 1계열 · 기준 ${lines.length}(회색 지대 ±1σ·±2σ + 평균선) · ${
            dates[0] ?? '-'
          } ~ ${dates.at(-1) ?? '-'} · ${label} 스프레드 ${level(now, 1)}bp${lines
            .map((l) => ` · ${l.label}`)
            .join('')}`}
          /*  바깥 틴트 — ±2σ. 안쪽 `band` 와 **같은 중립 잉크**라 겹친 자리가 더 진하다. */
          fill={zones == null ? null : {lo: zones.lo2, hi: zones.hi2}}
          /*  안쪽 틴트 — ±1σ. `mid` 가 **얇은 회색 평균선**이다(`SeriesChart` 가 긋는다). */
          band={zones == null ? null : {lo: zones.lo1, mid: zones.mean, hi: zones.hi1}}
          series={[{id: 'v', label: `${label} 스프레드`, values: vals}]}
        />
      </StackItem>
    </VStack>
  )
}
