'use client'

import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { useMemo, useState } from 'react'
import { RangeDots } from '@/components/curve/RangeDots'
import { curveDelta } from '@/components/curve/delta'
import { Delta } from '@/components/prim/Delta'
import { Num } from '@/components/prim/Num'
import { seriesVar } from '@/src/ui/finance/semantics'
import { Panel } from '@/src/ui/shell/Panel'
import type { CurveLine, TenorRange } from './_read'

/* 커브 탭 — 한 패널 안에 **range-dot 그림**과 커브 표가 선다(감사 2026-11-12 D2 · FIX_SPEC §4.1).
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   구성 그대로 — 한 패널 · 왼쪽 표 · 오른쪽 range-dot.
 *   ⛔ `RangeDots` 는 **그대로 둔다**: 범위 막대 + 오늘/1주 전 점 + 1개월 눈금이라
 *     Astryx 에도 LWC 에도 대응물이 없고 Recharts 의 기본 차트도 아니다. 그림은
 *     「Astryx 가 안 주는 층」이고(`docs/rebuild/GAPS.md` G1) 손수 SVG 가 정본이다.
 *
 *   그림  테너마다 1Y 최소~최대 막대 · 오늘 찬 점 · 1주 전 빈 점 · 1개월 전 가로 눈금 ·
 *         오늘 점을 잇는 흐린 선 · 라벨 밑 「1Y 자리」. **1년 전 선과 Δ 막대 판은 뺐다.**
 *   표    오늘 · 1주 전 · 1개월 전 · 3개월 전 네 줄 + 마지막 줄 `Δ 오늘 − 선택`.
 *
 * ★ **x 는 로그 자리**([OWNER 2026-11-09]) — `RangeDots` 가 `curveAxis` 로 센다.
 * ★ 읽은 것(`Reading`)을 받는다 — 소수·상태는 레지스트리의 것이고 화면이 못 고른다.
 * ⚠ 「오늘」이 오늘이 아닐 수 있다 — 덤프의 `used` 가 실제 영업일이고 표에 날짜를 적는다.
 */

/* 계열색 자리 — 표의 색 막대와 그림의 점이 **같은 자**를 쓴다.
   shortcut: 넷째 칸(`curve-1y`)을 「3개월 전」 줄이 쓴다 — 지도에 그 이름의 칸이 없고 색은 색일 뿐이다.
   지도에 `curve-3m` 칸이 생기면 여기만 바꾼다. */
const LINE_IDS = ['curve-today', 'curve-1w', 'curve-1m', 'curve-1y'] as const

/** 표 한 줄 — 커브 넷과 마지막 Δ 줄이 **같은 모양**으로 선다. */
type Row = Record<string, unknown> & {
  key: string
  label: string
  /** 색 막대의 자리(없으면 안 찍는다 — Δ 줄). */
  tone: number | null
  date: string
  cells: readonly React.ReactNode[]
}

export function CurveTab({
  tenors,
  lines: curves,
  ranges,
  asof,
  info,
}: {
  tenors: readonly string[]
  /** 오늘 · 1주 전 · 1개월 전 · 3개월 전. 순서가 곧 색 자리다. */
  lines: readonly CurveLine[]
  ranges: readonly (TenorRange | null)[]
  asof: string
  info: string
}) {
  /** 표 마지막 줄이 무엇과 비교하나. 기본은 1주 전. */
  const [compare, setCompare] = useState(curves[1]?.id ?? curves[0]?.id ?? '')

  /*  그림은 **수**를 받는다 — `Reading.value` 를 꺼내는 자리는 **여기 한 곳**이다. */
  const points = useMemo(() => curves.map((c) => c.readings.map((r) => r.value)), [curves])

  const delta = useMemo(() => {
    const k = curves.findIndex((c) => c.id === compare)
    return curveDelta(tenors, points[0] ?? [], (k >= 0 ? points[k] : []) ?? [])
  }, [points, curves, compare, tenors])

  const compareLabel = curves.find((c) => c.id === compare)?.label ?? ''
  const options = curves.slice(1).map((c) => ({ id: c.id, label: c.label }))

  const rows: Row[] = [
    ...curves.map((c, k) => ({
      key: c.id,
      label: c.label,
      tone: k,
      date: c.used,
      //   수준은 `Num` 이 그린다 — 소수는 레지스트리(세 자리). 단위 꼬리는 머리가 들었다.
      cells: c.readings.map((r) => <Num key={r.id ?? ''} r={r} unit={false} />),
    })),
    {
      key: 'delta',
      label: `Δ 오늘 − ${compareLabel}`,
      tone: null,
      date: 'bp',
      //   변화 칸 = 부호 + 좋/나쁨 색(`Delta`). 방향은 레지스트리(국고 = down-good).
      cells: delta.map((d, i) => {
        const r = curves[0]?.readings[i]
        return r ? <Delta key={d.label} r={r} delta={d.value} unit="" /> : '-'
      }),
    },
  ]

  const columns: TableColumn<Row>[] = [
    {
      key: 'label',
      header: '커브',
      width: pixel(104),
      renderCell: (r) => (
        <HStack gap={1} vAlign="center">
          {r.tone != null && (
            <StackItem
              aria-hidden
              style={{ width: 8, height: 2, background: seriesVar(r.tone) }}
            />
          )}
          <Text type="label">{r.label}</Text>
        </HStack>
      ),
    },
    {
      key: 'date',
      header: '날짜',
      width: pixel(80),
      renderCell: (r) => (
        <Text type="supporting" color="secondary">
          {r.date}
        </Text>
      ),
    },
    ...tenors.map((t, i) => ({
      key: `t${i}`,
      header: t,
      //   테너 열은 **늘어난다** — 옛 판의 `colgroup` 퍼센트(74%/n)와 같은 뜻이다.
      //   하한 48 은 금리 세 자리(`3.639`)가 12px 에서 요구하는 폭이다.
      width: proportional(1, { minWidth: 48 }),
      align: 'end' as const,
      renderCell: (r: Row) => <Text type="label" hasTabularNumbers>{r.cells[i] ?? '-'}</Text>,
    })),
  ]

  /** 범례 — 그림의 네 표시가 무엇인지. 글자는 본문색, 표시는 계열색. */
  const legend = (
    <HStack gap={2} vAlign="center">
      <HStack gap={1} vAlign="center">
        <StackItem
          aria-hidden
          style={{ width: 6, height: 6, borderRadius: '50%', background: seriesVar(0) }}
        />
        <Text type="supporting" color="secondary">
          오늘
        </Text>
      </HStack>
      <HStack gap={1} vAlign="center">
        <StackItem
          aria-hidden
          style={{ width: 6, height: 6, borderRadius: '50%', border: `1px solid ${seriesVar(1)}` }}
        />
        <Text type="supporting" color="secondary">
          1주 전
        </Text>
      </HStack>
      <HStack gap={1} vAlign="center">
        <StackItem aria-hidden style={{ width: 8, height: 2, background: seriesVar(2) }} />
        <Text type="supporting" color="secondary">
          1개월 전
        </Text>
      </HStack>
      <HStack gap={1} vAlign="center">
        <StackItem
          aria-hidden
          style={{ width: 2, height: 12, background: 'var(--color-border)' }}
        />
        <Text type="supporting" color="secondary">
          1Y 범위
        </Text>
      </HStack>
    </HStack>
  )

  return (
    <Panel
      title="국고 커브"
      source={`기준 ${asof} · %`}
      info={info}
      fill
      actions={legend}
    >
      {/* 목업 03: 왼쪽 표 · 오른쪽 range-dot. */}
      {/*  ★ 반반으로 **못 박는다**(`flexBasis: '50%'` + `minWidth: 0`). `size="fill"` 만
           주면 표의 natural width(테너 여덟 × 칸)가 왼쪽을 다 먹고 오른쪽이 0 이 된다 —
           실측 2026-11-16: range-dot 이 통째로 안 보이고 표가 1,200px 로 벌어졌다. */}
      <HStack gap={3} vAlign="stretch" height="100%">
        <StackItem size="fill" style={{ flexBasis: '50%', minWidth: 0 }}>
          <VStack gap={1} height="100%">
            {/* 표 머리 — 비교 선택기는 **여기 오른쪽**이다(Δ 막대 판을 뺐다). */}
            <HStack gap={2} vAlign="center">
              <Text type="supporting" color="secondary">
                커브 표 · 수준 %
              </Text>
              <StackItem size="fill" />
              <Text type="supporting" color="secondary">
                Δ 기준
              </Text>
              <SegmentedControl label="비교 커브" value={compare} onChange={setCompare}>
                {options.map((o) => (
                  <SegmentedControlItem key={o.id} value={o.id} label={o.label} />
                ))}
              </SegmentedControl>
            </HStack>
            <StackItem size="fill" isScrollable>
              <Table data={rows} columns={columns} idKey="key" density="compact" dividers="rows" />
            </StackItem>
          </VStack>
        </StackItem>
        {/*  `RangeDots` 는 **flex 자식으로 자란다**(`flex-1` + 절대 위치 SVG) ⇒ 부모가
             flex column 이고 높이가 있어야 한다. 아니면 높이 0 으로 **아무것도 안 보인다**. */}
        <StackItem size="fill" style={{ flexBasis: '50%', minWidth: 0, minHeight: 320 }}>
          <VStack height="100%">
          <RangeDots
            tenors={tenors}
            today={points[0] ?? []}
            w1={points[1] ?? []}
            m1={points[2] ?? []}
            ranges={ranges}
            ids={{ today: LINE_IDS[0], w1: LINE_IDS[1], m1: LINE_IDS[2] }}
          />
          </VStack>
        </StackItem>
      </HStack>
    </Panel>
  )
}
