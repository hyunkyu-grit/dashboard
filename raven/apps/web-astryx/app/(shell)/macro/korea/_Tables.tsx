'use client'

import {VStack} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {headWidth} from '@/src/ui/data/head'
import type {Good} from '@/lib/format'
import {Delta} from '../../home/now/_fmt'

/* GLOBAL › 한국 — 표 여섯. **한 자리에 한 질문**이고 열은 옛 화면 그대로다.
 *
 * ★ 틀은 **`table-collapsible`**(`astryx build "korea macro dashboard"` 가 댄 것) — 패널마다
 *   제 표이고 열이 서로 다르다. 묶음 카드가 접히므로 여섯이 한 화면에 든다.
 *
 * ★★ **글자는 `apps/web/lib/format.ts` 가 낸다**(`level`·`signed`·`deltaText`). 서식기를
 *   두 벌 두면 반올림 경계에서 반드시 갈리고 그 차이는 눈에 안 띈다 ⇒ 수 글자는 **서버가**
 *   지어 넘기고 이 조각은 **세우기만** 한다.
 *
 * ⚠ 띠(`PosBar`)는 **수 옆에서 꾸밈**이다 — 이름을 달면 그 글자가 칸의 `textContent` 에
 *   섞여 값 관문이 수를 못 읽는다(`src/ui/data/PosBar` 머리의 그 까닭).
 */
export type Cell = {text: string; v: number | null}


/* ── ① 거시 지표 — OECD 빈티지 ─────────────────────────────────────────────── */
export type KrRowView = {
  key: string
  group: string
  label: string
  period: string
  nowText: string
  unit: string
  d1m: number | null
  d12m: number | null
  pct: number | null
  sparkD: string | null
  revPct: number | null
  revText: string
}

export type BopRowView = {
  key: string
  label: string
  period: string
  nowText: string
  d1m: number | null
  d12m: number | null
  pct: number | null
  sparkD: string | null
}

export type ReconRowView = {
  key: string
  label: string
  period: string
  krwText: string
  usdText: string
  fxText: string
  impliedText: string
  residual: number | null
  note: string
}

export function ReconTable({rows, good}: {rows: readonly ReconRowView[]; good: Good}) {
  const num = (
    key: string,
    header: string,
    pick: (r: ReconRowView) => string,
  ): TableColumn<ReconRowView & Record<string, unknown>> => ({
    key,
    header,
    //   「환율로 환산한 원화 (%)」가 156px 에서 잘렸다(실측 2026-11-18).
    width: pixel(headWidth(header, 156)),
    align: 'end',
    renderCell: (r) => <Text hasTabularNumbers>{pick(r)}</Text>,
  })
  const columns: TableColumn<ReconRowView & Record<string, unknown>>[] = [
    {key: 'label', header: '항목', width: proportional(1), renderCell: (r) => <Text>{r.label}</Text>},
    {
      key: 'period',
      header: '기간',
      width: pixel(136),
      renderCell: (r) => <Text hasTabularNumbers>{r.period}</Text>,
    },
    num('krw', '원화 전년동월 (%)', (r) => r.krwText),
    num('usd', '달러 전년동월 (%)', (r) => r.usdText),
    num('fx', '환율 전년동월 (%)', (r) => r.fxText),
    num('implied', '환율로 환산한 원화 (%)', (r) => r.impliedText),
    {
      //   잔차는 「대사가 맞나」이고 좋/나쁨이 아니다.
      key: 'residual',
      header: '잔차 (%p)',
      width: pixel(104),
      align: 'end',
      renderCell: (r) => <Delta value={r.residual} good={good} digits={2} />,
    },
  ]
  return (
    <VStack gap={1}>
      <Table<ReconRowView & Record<string, unknown>>
        data={rows as (ReconRowView & Record<string, unknown>)[]}
        columns={columns}
        idKey="key"
        density="compact"
      />
      {/*  계보는 **표 밖의 글**이다 — 옛 화면의 그 줄을 그대로 옮긴다(값 관문이 「잎」으로 센다). */}
      {rows.map((r) => (
        <Text key={`${r.key}-src`} type="supporting" color="secondary">
          {r.note}
        </Text>
      ))}
    </VStack>
  )
}

/* ── ④ 공표 엠바고 ─────────────────────────────────────────────────────────── */
export type EmbargoRowView = {
  key: string
  statCode: string
  statName: string
  proof: string
  lastRelease: string
  used: string
  detail: string
}

export function EmbargoTable({rows}: {rows: readonly EmbargoRowView[]}) {
  const columns: TableColumn<EmbargoRowView & Record<string, unknown>>[] = [
    {
      key: 'statCode',
      header: '통계 코드',
      width: pixel(96),
      renderCell: (r) => <Text hasTabularNumbers>{r.statCode}</Text>,
    },
    {
      key: 'statName',
      header: '통계',
      width: proportional(1),
      renderCell: (r) => <Text>{r.statName}</Text>,
    },
    {key: 'proof', header: '공표 증명', width: pixel(136), renderCell: (r) => <Text>{r.proof}</Text>},
    {
      key: 'lastRelease',
      header: '마지막 공표',
      width: pixel(112),
      renderCell: (r) => <Text hasTabularNumbers>{r.lastRelease}</Text>,
    },
    {
      key: 'used',
      header: '이 화면에서',
      width: pixel(120),
      renderCell: (r) => <Text>{r.used}</Text>,
    },
    {
      key: 'detail',
      header: '이유',
      width: proportional(2),
      renderCell: (r) => (
        <Text type="supporting" color="secondary">
          {r.detail}
        </Text>
      ),
    },
  ]
  return (
    <Table<EmbargoRowView & Record<string, unknown>>
      data={rows as (EmbargoRowView & Record<string, unknown>)[]}
      columns={columns}
      idKey="key"
      density="compact"
    />
  )
}

/* ── ⑤ 원화 시장금리 (일별) ────────────────────────────────────────────────── */
export type RateRowView = {
  key: string
  /** 묶음 이름 — **첫 줄에만** 찍힌다(옛 화면 그대로). */
  group: string
  label: string
  nowText: string
  d1: number | null
  d1m: number | null
  pct: number | null
  sparkD: string | null
}

export type FinRowView = {
  key: string
  label: string
  source: string
  asof: string
  nowText: string
  unit: string
  d1: number | null
  d1m: number | null
  pct: number | null
  sparkD: string | null
}

