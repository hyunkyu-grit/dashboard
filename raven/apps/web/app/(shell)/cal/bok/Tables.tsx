'use client'

import { DataTable, type DataColumn } from '@/components/DataTable'
import type { AbsorbRow, OmoRow } from '@/lib/calendar'
import { PREV_ROUNDS } from '@/lib/rounds'
import { PrevDelta } from '../_parts'
import { tintClass } from '@/lib/format'

/* 한국은행 탭의 표 셋 — **클라이언트 쪽**이다. 왜 쪼갰는지는 `../moef/Tables.tsx` 머리의
 * ★★★ 하나에 적어 두고 여기서는 가리킨다(같은 사실을 두 자리에 적으면 한 자리가 낡는다).
 */

const VS = `vs 직전 ${PREV_ROUNDS}회`

const RESULT_COLS: DataColumn<OmoRow>[] = [
  { id: 'date', header: '일자', accessor: (r) => r.date, align: 'text', hideable: false, width: 11 },
  /* 정규화한 이름을 **보여 주는** 열이다. 원천 글자(`종목`)는 숨은 열로 남겨 둔다 —
     어느 글자가 어느 계열로 접혔는지 확인할 길이 없으면 정규화를 못 믿는다. */
  { id: 'series', header: '계열', accessor: (r) => r.series, align: 'text', hideable: false, width: 14 },
  { id: 'plan', header: '예정 억원', accessor: (r) => r.planEok, align: 'num', digits: 0 },
  { id: 'bid', header: '응찰 억원', accessor: (r) => r.bidEok, align: 'num', digits: 0 },
  { id: 'award', header: '낙찰 억원', accessor: (r) => r.awardEok, align: 'num', digits: 0 },
  { id: 'cover', header: '응모율 %', accessor: (r) => r.coverPct, align: 'num', digits: 0, format: 'level' },
  {
    id: 'coverVs',
    header: VS,
    accessor: (r) => r.prevCover.delta,
    align: 'num',
    /* 목업 12 — 「vs 직전 6회」 칸에 틴트(초록 = 수요 강함 · 빨강 = 약함). 변화 칸이라 색 규율 안이고
       이름은 `lib/format::tintClass` 한 곳에서 온다. 좋/나쁨이 아니라 **강약**으로 읽는다. */
    cell: (r) => (
      <span className={`sr-tnum -mx-2 -my-0.5 block px-2 py-0.5 ${tintClass(r.prevCover.delta, 'up')}`}>
        <PrevDelta value={r.prevCover.delta} digits={0} />
      </span>
    ),
  },
  { id: 'rate', header: '금리 %', accessor: (r) => r.ratePct, align: 'num', digits: 3, format: 'level' },
  {
    id: 'rateVs',
    header: `${VS} %p`,
    accessor: (r) => r.prevRate.delta,
    align: 'num',
    /* ★ 이 차이에도 **색을 안 입힌다.** 금리 축이라 「내리면 좋음」을 줄 수 있어 보이지만,
       이 수는 회차 N 과 회차 N-6..N-1 평균의 차라 **그 사이 몇 주의 시장 움직임**이 거의
       전부다 — 입찰에 대해 말하는 바가 없다. 색을 주면 시장 변동을 입찰 평가로 읽힌다.
       그래서 기본에서 **숨긴다**(기재부 쪽 `yieldVs` 와 같은 결정). */
    hidden: true,
    cell: (r) => <PrevDelta value={r.prevRate.delta} digits={3} />,
  },
  { id: 'partial', header: '부분낙찰 %', accessor: (r) => r.partialPct, align: 'num', digits: 1, hidden: true, format: 'level' },
  { id: 'bidders', header: '응찰기관', accessor: (r) => r.bidders, align: 'num', digits: 0, hidden: true, format: 'level' },
  { id: 'item', header: '원천 종목', accessor: (r) => r.item, align: 'text', hidden: true, width: 16 },
  { id: 'kind', header: '원천 구분', accessor: (r) => r.kind, align: 'text', hidden: true, width: 11 },
]

/** 계열 요약 한 줄 — 「이 계열이 몇 번 섰고 마지막이 언제·얼마였나」. */
export type SeriesRow = {
  series: string
  rounds: number
  lastDate: string
  lastAwardEok: number | null
  lastCoverPct: number | null
  prevCoverMean: number | null
}

const SERIES_COLS: DataColumn<SeriesRow>[] = [
  { id: 'series', header: '계열', accessor: (r) => r.series, align: 'text', hideable: false },
  { id: 'rounds', header: '회차', accessor: (r) => r.rounds, align: 'num', digits: 0, format: 'level' },
  { id: 'last', header: '마지막', accessor: (r) => r.lastDate, align: 'text', width: 11 },
  { id: 'award', header: '낙찰 억원', accessor: (r) => r.lastAwardEok, align: 'num', digits: 0 },
  { id: 'cover', header: '응모율 %', accessor: (r) => r.lastCoverPct, align: 'num', digits: 0, format: 'level' },
  {
    id: 'mean',
    header: `직전 ${PREV_ROUNDS}회 평균 %`,
    accessor: (r) => r.prevCoverMean,
    align: 'num',
    digits: 0,
    format: 'level',
  },
]

const ABSORB_COLS: DataColumn<AbsorbRow>[] = [
  { id: 'date', header: '일자', accessor: (r) => r.date, align: 'text', hideable: false, width: 11 },
  { id: 'rp', header: 'RP매각 억원', accessor: (r) => r.rpSellEok, align: 'num', digits: 0 },
  { id: 'acct', header: '통안계정 억원', accessor: (r) => r.msbAccountEok, align: 'num', digits: 0 },
  { id: 'total', header: '흡수 합 억원', accessor: (r) => r.totalEok, align: 'num', digits: 0 },
]

export function OmoTable({ rows, label }: { rows: OmoRow[]; label: string }) {
  return <DataTable rows={rows} columns={RESULT_COLS} rowId={(r) => r.id} label={label} />
}

export function SeriesTable({ rows }: { rows: SeriesRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={SERIES_COLS}
      rowId={(r) => r.series}
      label="공개시장운영 계열별 요약"
      tools={false}
    />
  )
}

export function AbsorbTable({ rows }: { rows: AbsorbRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={ABSORB_COLS}
      rowId={(r) => r.date}
      label="일별 유동성 흡수 잔액"
      tools={false}
    />
  )
}
