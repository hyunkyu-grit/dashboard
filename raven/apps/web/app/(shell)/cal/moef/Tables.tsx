'use client'

import { DataTable, type DataColumn } from '@/components/DataTable'
import type { AuctionRow, BucketRow, SwapRound } from '@/lib/calendar'
import { PREV_ROUNDS } from '@/lib/rounds'
import { PrevDelta } from '../_parts'

/* 기재부 탭의 표 넷 — **클라이언트 쪽**이다.
 *
 * ★★★ **왜 쪼갰나 (실측 2026-11-12).** 첫 판은 `page.tsx`(서버 부품) 안에 열 정의를 두고
 *   `DataTable` 에 바로 넘겼다. `tsc` 가 초록이고 vitest 도 초록인데 **화면이 500** 이었다:
 *     Functions cannot be passed directly to Client Components …
 *   `DataTable` 이 `'use client'` 라 `accessor`·`cell`·`rowId` **함수**가 RSC 경계를 못
 *   넘는다. 기존 소비자 셋(`curve/CurveRows` · `macro/dash/EconTable` · `scan/rv/RvTables`)이
 *   전부 클라이언트 부품인 까닭이 이것이고, 나만 몰랐다.
 *   ⇒ **열 정의는 함수를 들고 있으므로 클라이언트 쪽에 산다.** 서버는 **평범한 자료**만 넘긴다.
 *
 * ★ 내 시험이 **초록인데 화면은 500 이었다** — 시험이 서버 부품을 «부르기»만 하고 경계를
 *   건너지 않았다. 「초록은 아무것도 증명하지 않는다」가 바로 이 자리다.
 *
 * ⚠ 여기서는 `@/lib/calendar` 를 **직접** import 한다(`../_data` 창구가 아니다). 창구는
 *   `node:fs` 를 들어서 클라이언트 번들을 터뜨린다 — `_data.ts` 머리의 ⚠ 가 그 경계다.
 *   들여오는 것은 **타입과 상수**뿐이고 셈은 없다.
 */

const VS = `vs 직전 ${PREV_ROUNDS}회`

const AUCTION_COLS: DataColumn<AuctionRowX>[] = [
  { id: 'date', header: '입찰일', accessor: (r) => r.date, align: 'text', hideable: false, width: 11 },
  { id: 'tenor', header: '테너', accessor: (r) => r.tenor, align: 'text', hideable: false, width: 7 },
  { id: 'code', header: '종목', accessor: (r) => r.code, align: 'text', cellClass: 'sr-mono', width: 15 },
  { id: 'offer', header: '입찰 억원', accessor: (r) => r.offerEok, align: 'num', digits: 0 },
  { id: 'cover', header: '응찰배수 x', accessor: (r) => r.bidToCover, align: 'num', digits: 2, format: 'level' },
  {
    id: 'coverVs',
    header: VS,
    accessor: (r) => r.prevCover.delta,
    align: 'num',
    /* 색도 글리프도 없다 — 까닭은 `_parts::PrevDelta` 머리에. 여섯이 안 차면 `delta` 가
       `null` 이고 `MISSING` 한 글자가 선다(0 이 아니다). */
    cell: (r) => <PrevDelta value={r.prevCover.delta} digits={2} />,
  },
  { id: 'partial', header: '부분낙찰 %', accessor: (r) => r.partialPct, align: 'num', digits: 1, format: 'level' },
  {
    id: 'partialVs',
    header: VS,
    accessor: (r) => r.prevPartial.delta,
    align: 'num',
    cell: (r) => <PrevDelta value={r.prevPartial.delta} digits={1} />,
  },
  { id: 'yield', header: '낙찰금리 %', accessor: (r) => r.avgYieldPct, align: 'num', digits: 3, format: 'level' },
  /* 목업 11 「테일 bp」 — 민평이 무료 원천에 없어 **전일 국고 민평(curve_hist)** 대비로 센다. 양수 = 민평보다 높게 낙찰(약한 입찰). */
  { id: 'tail', header: '테일 bp', accessor: (r) => r.tailBp ?? null, align: 'num', digits: 1, format: 'level' },
  /* ★ 낙찰금리의 「직전 6회 대비」는 그 사이 **시장이 움직인 것**이 거의 전부라 입찰에
     대해 말하는 바가 없다 ⇒ 셈은 해 두고 기본에서 숨긴다(지운 게 아니다). */
  {
    id: 'yieldVs',
    header: `${VS} %p`,
    accessor: (r) => r.prevYield.delta,
    align: 'num',
    hidden: true,
    cell: (r) => <PrevDelta value={r.prevYield.delta} digits={3} />,
  },
  /* ★ **낙찰폭은 95%가 0 이다** — 실측 2026-11-12: 경쟁입찰 444회 중 **422회가 단일가**
     (최저=최고=가중평균)이고 폭이 선 것은 **22회(5%)**다. 0 은 못 잰 것이 아니라 「그
     가격에 다 떨어졌다」는 사실이라 `-` 로 두지 않는다. 다만 스무 줄 중 한 줄만 0 이
     아닌 열은 민무늬 표에서 소음이라 **기본에서 숨긴다.** */
  { id: 'spread', header: '낙찰폭 bp', accessor: (r) => r.spreadBp, align: 'num', digits: 1, hidden: true, format: 'level' },
  { id: 'bid', header: '응찰 억원', accessor: (r) => r.bidEok, align: 'num', digits: 0, hidden: true },
  { id: 'award', header: '낙찰 억원', accessor: (r) => r.awardEok, align: 'num', digits: 0, hidden: true },
]

const BUCKET_COLS: DataColumn<BucketRowX>[] = [
  { id: 'label', header: '만기', accessor: (r) => r.label, align: 'text', hideable: false },
  { id: 'now', header: '이 달 억원', accessor: (r) => r.thisMonthEok, align: 'num', digits: 0 },
  {
    id: 'bar',
    header: '',
    accessor: (r) => r.thisMonthEok,
    align: 'num',
    cell: (r) => (
      <span className="block h-(--spacing-2) w-full rounded-control bg-[var(--color-surface-2)]" aria-hidden>
        <span className="block h-full rounded-control bg-[var(--color-accent)]" style={{ width: `${r.barMax > 0 && r.thisMonthEok != null ? (r.thisMonthEok / r.barMax) * 100 : 0}%` }} />
      </span>
    ),
  },
  { id: 'rounds', header: '회차', accessor: (r) => r.rounds, align: 'num', digits: 0, format: 'level' },
  { id: 'avg', header: `직전 ${PREV_ROUNDS}달 평균`, accessor: (r) => r.prev6MonthAvgEok, align: 'num', digits: 0 },
  {
    id: 'delta',
    header: '차 억원',
    accessor: (r) => r.deltaEok,
    align: 'num',
    /* 공급이 늘면 데스크에 좋은가 나쁜가 — **포지션이 정한다.** 색 없음. */
    cell: (r) => <PrevDelta value={r.deltaEok} digits={0} />,
  },
]

const SWAP_COLS: DataColumn<SwapRound>[] = [
  { id: 'date', header: '입찰일', accessor: (r) => r.date, align: 'text', hideable: false, width: 11 },
  { id: 'kind', header: '구분', accessor: (r) => r.kind, align: 'text', hideable: false, width: 7 },
  { id: 'round', header: '회차', accessor: (r) => r.round, align: 'num', digits: 0, format: 'level' },
  { id: 'legs', header: '대상 종목', accessor: (r) => r.legs, align: 'num', digits: 0, format: 'level' },
  { id: 'plan', header: '예정 억원', accessor: (r) => r.planEok, align: 'num', digits: 0 },
  { id: 'bid', header: '응모 억원', accessor: (r) => r.bidEok, align: 'num', digits: 0 },
  { id: 'award', header: '낙찰 억원', accessor: (r) => r.awardEok, align: 'num', digits: 0 },
  { id: 'cover', header: '응모율 %', accessor: (r) => r.coverPct, align: 'num', digits: 1, format: 'level' },
  {
    id: 'coverVs',
    header: VS,
    accessor: (r) => r.prevCover.delta,
    align: 'num',
    cell: (r) => <PrevDelta value={r.prevCover.delta} digits={1} />,
  },
  /* 교환은 **새로 찍는 종목**이 있고 매입은 없다. 한 열에 두고 매입 줄은 빈 글자다 —
     열을 둘로 가르면 매입 줄에 늘 빈 열이 둘 선다. */
  { id: 'issue', header: '발행 대상', accessor: (r) => r.issueCode, align: 'text', cellClass: 'sr-mono', width: 18 },
  { id: 'issueRate', header: '발행 금리 %', accessor: (r) => r.issueRatePct, align: 'num', digits: 3, format: 'level' },
  { id: 'settle', header: '결제일', accessor: (r) => r.settle, align: 'text', hidden: true, width: 11 },
]

/** 재정증권은 종목코드 접미가 일수다(`재정증권2026-0210-**0063**`). */
function tbillDays(code: string): number | null {
  const m = /-(\d{4})$/.exec(code)
  return m ? Number(m[1]) : null
}

const TBILL_COLS: DataColumn<AuctionRowX>[] = [
  { id: 'date', header: '입찰일', accessor: (r) => r.date, align: 'text', hideable: false, width: 11 },
  { id: 'days', header: '일수', accessor: (r) => tbillDays(r.code), align: 'num', digits: 0, format: 'level' },
  { id: 'offer', header: '입찰 억원', accessor: (r) => r.offerEok, align: 'num', digits: 0 },
  { id: 'cover', header: '응찰배수 x', accessor: (r) => r.bidToCover, align: 'num', digits: 2, format: 'level' },
  {
    id: 'coverVs',
    header: VS,
    accessor: (r) => r.prevCover.delta,
    align: 'num',
    cell: (r) => <PrevDelta value={r.prevCover.delta} digits={2} />,
  },
  { id: 'yield', header: '낙찰금리 %', accessor: (r) => r.avgYieldPct, align: 'num', digits: 2, format: 'level' },
  { id: 'partial', header: '부분낙찰 %', accessor: (r) => r.partialPct, align: 'num', digits: 1, format: 'level' },
  { id: 'code', header: '종목', accessor: (r) => r.code, align: 'text', cellClass: 'sr-mono', hidden: true, width: 20 },
]

export function AuctionTable({ rows }: { rows: AuctionRowX[] }) {
  return <DataTable rows={rows} columns={AUCTION_COLS} rowId={(r) => r.id} label="국고채 경쟁입찰 회차" />
}

export function BucketTable({ rows }: { rows: BucketRowX[] }) {
  return (
    <DataTable rows={rows} columns={BUCKET_COLS} rowId={(r) => r.id} label="만기 버킷별 발행" tools={false} />
  )
}

export function SwapTable({ rows }: { rows: SwapRound[] }) {
  return <DataTable rows={rows} columns={SWAP_COLS} rowId={(r) => r.id} label="국고채 교환 · 매입 회차" />
}

export function TbillTable({ rows }: { rows: AuctionRow[] }) {
  return <DataTable rows={rows} columns={TBILL_COLS} rowId={(r) => r.id} label="재정증권 회차" tools={false} />
}

/** 페이지가 덧붙이는 칸 — 테일(전일 민평 대비 bp)과 막대의 분모. */
export type AuctionRowX = AuctionRow & { tailBp?: number | null }
export type BucketRowX = BucketRow & { barMax: number }
