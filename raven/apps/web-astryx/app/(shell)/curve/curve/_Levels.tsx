'use client'

import {Table, pixel} from '@astryxdesign/core/Table'
import {FIT} from '@/src/ui/data/fit'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {curveDelta} from '@/components/curve/delta'
import {MISSING, level} from '@/lib/format'
import type {TenorRange} from '@/app/(shell)/curve/curve/_read'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {deltaText} from '../../home/now/_fmt'

/* 국고 커브 표 — 수준 넷 + Δ 한 줄 + **1Y 자리 한 줄**.
 *
 * ★ [OWNER 2026-11-16] 「테너 · 1Y 범위 안의 자리는 필요없음」 — 옛 판의 점그림도, 그 뒤에
 *   세웠던 곁다리 막대 표도 걷었다. 자리(%)는 **이 표의 한 줄**로 남는다: 테너는 이미
 *   열 머리이고, 막대는 같은 수를 두 번 말하던 것이다. **찍히는 수는 하나도 안 잃는다.**
 *
 * Δ 줄은 `components/curve/delta.ts::curveDelta` 가 센다 — 두 번째 판본을 안 만든다.
 */
export type CurveLineView = {
  id: string
  label: string
  used: string
  values: readonly (number | null)[]
  decimals: readonly number[]
}

type Row = Record<string, unknown> & {
  key: string
  label: string
  date: string
  cells: readonly {text: string; delta: number | null}[]
  isDelta: boolean
}

/* 열 폭 — **한 자리**에 둔다. 왼쪽 열의 폭이 이 수들에서 나오므로(`tableWidth`) 여기를
 * 고치면 열이 따라 넓어진다. 손으로 적은 열 폭과 손으로 적은 칸 폭이 **두 자리에 있으면**
 * 언젠가 갈리고, 갈리는 쪽은 늘 잘리는 쪽이다.
 *
 * ★★★ **테너 68 — 64 가 아니다.** 선언은 줄곧 `64` 였는데 Astryx 가 그릇을 채우느라 **68 로
 *   늘려 주고 있었고**, 그래서 아무도 몰랐다. `FIT.table` 로 늘이기를 끄자 Δ 줄의 수가
 *   **두 줄로 접혔다**(`↓ -11.` / `3` — 실측 2026-11-23 스샷). 접힌 수는 말줄임과 같은
 *   등급의 읽기 결함이다. ⇒ **늘어난 폭이 진짜 필요한 폭이었다**: 화살표 + 부호 + 세 자리.
 *   지키는 자: `tools/check_curve_layout.py` 의 「접힌 칸」(칸 키가 한 줄보다 크면 빨강). */
export const COL_W = {label: 118, date: 88, tenor: 68} as const

/** 이 표가 **제 내용으로** 차지하는 폭. 테너가 늘면 이 수가 는다 — 박힌 수가 아니다. */
export function tableWidth(tenorCount: number): number {
  return COL_W.label + COL_W.date + COL_W.tenor * tenorCount
}

export function Levels({
  tenors,
  lines,
  ranges,
  compare,
}: {
  tenors: readonly string[]
  lines: readonly CurveLineView[]
  ranges: readonly (TenorRange | null)[]
  compare: string
}) {
  const today = lines[0]
  const other = lines.find((l) => l.id === compare) ?? lines[1]
  const bars =
    today && other ? curveDelta(tenors, today.values, other.values) : []

  const data: Row[] = [
    ...lines.map((l) => ({
      key: l.id,
      label: l.label,
      date: l.used,
      cells: l.values.map((v, i) => ({
        text: v == null ? MISSING : level(v, l.decimals[i] ?? 3),
        delta: null,
      })),
      isDelta: false,
    })),
    {
      key: 'delta',
      label: `Δ 오늘 − ${other?.label ?? ''}`,
      date: 'bp',
      cells: bars.map((b) => ({text: '', delta: b.value})),
      isDelta: true,
    },
    /* [OWNER 2026-11-16] 「테너 · 1Y 범위 안의 자리는 필요없음」 — 곁다리 표를 걷고
       **자리(%)만 한 줄로** 남긴다. 테너는 이미 이 표의 열 머리이고, 막대는 같은 수를
       두 번 말하던 것이다. 수는 하나도 안 잃는다. */
    {
      key: 'pct1y',
      label: '1Y 자리',
      date: '%',
      cells: ranges.map((r) => ({
        text: r?.pct == null ? MISSING : `${level(r.pct, 1)}%`,
        delta: null,
      })),
      isDelta: false,
    },
  ]

  const columns: TableColumn<Row>[] = [
    {
      key: 'label',
      header: '커브',
      width: pixel(COL_W.label),
      renderCell: (r) => <Text>{r.label}</Text>,
    },
    {
      key: 'date',
      header: '날짜',
      width: pixel(COL_W.date),
      renderCell: (r) => (
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {r.date}
        </Text>
      ),
    },
    ...tenors.map((t, i) => ({
      key: `t${i}`,
      header: t,
      align: 'end' as const,
      width: pixel(COL_W.tenor),
      renderCell: (r: Row) => {
        const c = r.cells[i]
        if (!c) return <Text color="secondary">{MISSING}</Text>
        /* 금리라 내리면 채권 강세다 — 좋/나쁨은 `good='down'`. 금리·bp 라 % 줄은 안 세운다(ofRate 기본값). */
        return r.isDelta ? (
          <ChgCell abs={c.delta} absText={deltaText(c.delta, 1)} good="down" split="abs" />
        ) : (
          <Text hasTabularNumbers>{c.text}</Text>
        )
      },
    })),
  ]

  /*  ★★★ **표가 제 폭만 쓴다** — `FIT.table`(`width: fit-content`).
      ⚠ 안 걸면 Astryx `Table` 이 **그릇을 채운다**: 실측 2026-11-23 에 선언한 718(118+88+
        64×8)이 **758 로 늘어나** 패널 몸통 734 를 **12px 넘겼다**(열마다 118→125 · 88→93 ·
        64→68 로 비례 확대). 넘친 줄은 가로로 구르지도 않아 **닿을 길이 없었다.**
      ★ 이 키트에 이미 있는 통로다(`src/ui/data/fit.ts` · `DenseTable` 이 쓰는 그것) —
        두 번째 판본을 짓지 않는다. */
  return (
    <Table<Row>
      xstyle={FIT.table}
      data={data}
      columns={columns}
      idKey="key"
      density="compact"
      dividers="rows"
      hasHover
    />
  )
}
