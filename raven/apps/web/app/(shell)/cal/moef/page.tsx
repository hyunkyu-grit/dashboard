import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, todayStamp } from '@/lib/format'
import {
  type AuctionRow,
  type BucketRow,
  PREV_ROUNDS,
  type SwapRound,
  auctionView,
  readCurveHist,
} from '../_data'
import { AuctionTable, type AuctionRowX, BucketTable, type BucketRowX, SwapTable, TbillTable } from './Tables'

/* 캘린더 › **기재부** — 「국고채가 얼마나 나오고, 그 입찰이 또래보다 셌나」.
 *
 * ── 왜 이 화면이 생겼나 ───────────────────────────────────────────────────────
 * 앞까지 이 자리는 `cal/auction` 한 화면이었고 **14열·12열 평면 표 둘**이었다. 그건
 * 자료 덤프이지 화면이 아니다 — 기재부가 찍는 것과 한은이 조절하는 것이 한 화면에
 * 눌려 있어서, 「오늘 공급이 어땠나」를 묻는 사람이 통안·RP 열 열둘을 지나야 했다.
 * ⇒ **발행 주체로 가른다**(기재부 · 한국은행). [OWNER 2026-11-09] 「양이 너무 많다 >
 *   그러면 상단탭이나 좌측탭에 양을 늘리면 그만임」이 이 가름의 근거다.
 *
 * ── 2×2 — 위는 **발행**, 아래는 **운영** ──────────────────────────────────────
 *   발행   경쟁입찰 직전 6회 대비        │ 만기 버킷별 이 달 발행
 *   운영   교환 · 매입 회차              │ 재정증권
 * 왼쪽이 넓다(`span={2}`) — 회차 표는 열이 여럿이고, 오른쪽은 묶음이 여섯·한 줄짜리다.
 *
 * ── 색을 **안 입힌 자리**와 그 까닭 ──────────────────────────────────────────
 * ★★★ 응찰배수·부분낙찰률의 「직전 6회 대비」에 **좋/나쁨 색을 주지 않는다**(`good='none'`).
 *   캐논은 「변화분에 색」이지만 그 앞에 「**우리에게** 좋은가」가 있다. 응찰이 셌다는 것은
 *   **발행자에게** 좋은 일이고, 데스크가 사는 쪽이면 가격이 비싸진 것이다 — 어느 쪽인지는
 *   **포지션이 정하고 이 화면은 포지션을 모른다.** 색을 입히면 화면이 없는 판단을 지어낸다.
 * ★ **낙찰금리는 수준만 세우고 「직전 6회 대비」를 기본으로 안 보인다.** 그 차이는 거의
 *   전부 **그 사이 시장이 움직인 것**이고 입찰에 대해 말하는 바가 없다. 셈은 해 뒀으니
 *   (`prevYield`) 열 고르개에서 켤 수 있다 — 지운 게 아니라 기본에서 뺐다.
 */

export const dynamic = 'force-dynamic'

export default async function CalMoefPage() {
  const { iso } = todayStamp()
  const v = auctionView(iso)
  const last = v.auctions[0]
  const tbill = v.tbills[0]
  /* 다음 입찰 — `ktb_schedule.csv` 가 이 탭에서 미래를 아는 **유일한** 원천이다. */
  const next = v.schedule[0]
  /* 목업 11 — 테일 bp: 낙찰금리 − 입찰 전일 국고 민평(curve_hist.govt). 민평 열이 원천에 없어 이 프록시를 쓴다. */
  const ch = readCurveHist()
  const tailOf = (r: AuctionRow): number | null => {
    const m = /^(\d+)년물$/.exec(r.tenor)
    const t = m ? ch?.govt.tenors.find((x) => x.id === `${m[1]}Y`) : null
    if (!t?.values || r.avgYieldPct == null || !ch) return null
    const i = ch.govt.dates.findIndex((d) => d >= r.date)
    const prev = i > 0 ? t.values[i - 1] : null
    return prev == null ? null : Math.round((r.avgYieldPct - prev) * 1000) / 10
  }
  const auctions: AuctionRowX[] = v.auctions.map((r) => ({ ...r, tailBp: tailOf(r) }))
  const barMax = Math.max(0, ...v.buckets.map((b) => b.thisMonthEok ?? 0))
  const buckets: BucketRowX[] = v.buckets.map((b) => ({ ...b, barMax }))
  /* 목업 11 — 매입·교환 KPI 셋(올해 누적 · 조원). 교환은 매입과 발행이 같은 금액이라 순공급 0. */
  const year = iso.slice(0, 4)
  const sumEok = (kind: string) => v.swaps.filter((x) => x.kind === kind && x.date.startsWith(year)).reduce((p, x) => p + (x.awardEok ?? 0), 0)
  const cnt = (kind: string) => v.swaps.filter((x) => x.kind === kind && x.date.startsWith(year)).length

  return (
    <PanelGrid rows={2}>
      <Panel
        title="국고채 경쟁입찰"
        source={`ktb_auction.csv · ${v.range.min ?? MISSING} ~ ${v.range.max ?? MISSING} · 직전 ${PREV_ROUNDS}회는 같은 테너의 앞 회차만`}
        span={2}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {/* 「답」 층 — 이 화면이 답하는 것은 「마지막 입찰이 또래보다 셌나」다. */}
          <HeadlineStrip
            items={[
              {
                key: 'last',
                eyebrow: `마지막 입찰 · ${last?.tenor ?? MISSING}`,
                level: last?.bidToCover ?? null,
                unit: 'x',
                digits: 2,
                /*  ★ **차이를 여기 안 띄운다.** `HeadlineStrip` 은 옛 `DeltaCell` 을 써서
                    글리프(↗↘)를 그리는데 표 쪽은 부호만 쓴다 — 한 패널에서 두 모양이 서면
                    읽는 사람이 둘을 다른 뜻으로 읽는다. 옆 칸이 직전 평균을 그대로 세우니
                    견주는 일은 그 둘로 된다(그 부품을 고치는 것은 열여섯 화면의 일이다). */
                d1: null,
                good: 'none',
              },
              {
                key: 'prev',
                eyebrow: `직전 ${PREV_ROUNDS}회 평균 응찰배수`,
                level: last?.prevCover.mean ?? null,
                unit: 'x',
                digits: 2,
                d1: null,
                good: 'none',
              },
              {
                key: 'partial',
                eyebrow: '부분낙찰',
                level: last?.partialPct ?? null,
                unit: '%',
                digits: 1,
                d1: null,
                good: 'none',
              },
              {
                key: 'offer',
                eyebrow: `다음 입찰 ${next?.date ?? MISSING} · ${next?.tenor ?? MISSING}`,
                level: last?.offerEok ?? null,
                unit: '억원',
                digits: 0,
                d1: null,
                good: 'none',
              },
            ]}
          />
          {v.auctions.length === 0 ? (
            <EmptyState kind="source-down" what="국고채 경쟁입찰" source="02_apps/rawdata/data/ktb_auction.csv" />
          ) : (
            <AuctionTable rows={auctions} />
          )}
        </div>
      </Panel>

      <Panel
        title="만기별 이 달 발행"
        /* ★ 제목과 출처가 **「발행」**이라 적는다 — 순공급이 아니다. 상환(만기일의 종목별
           상장잔액)이 이 탭의 원천에 없고, 「순」이라 적으면 상환이 0 이었다고 읽힌다. */
        source="ktb_auction.csv 경쟁입찰 · 상환·매입을 빼지 않은 발행 · 비경쟁은 테너를 못 매 제외"
        span={1}
      >
        <BucketTable rows={buckets} />
      </Panel>

      <Panel
        title="국고채 교환 · 매입"
        source={`ktb_swap.csv · 회차 ${v.swaps.length} · 합계는 줄마다 되풀이돼 한 줄에서 읽는다`}
        span={2}
      >
        {v.swaps.length === 0 ? (
          <EmptyState kind="source-down" what="국고채 교환 · 매입" source="02_apps/rawdata/data/ktb_swap.csv" />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <HeadlineStrip
              items={[
                { key: 'bb', eyebrow: `매입(바이백) · ${year} 누적 · ${cnt('바이백')}회`, level: sumEok('바이백') / 10000, unit: '조원', digits: 1, d1: null, good: 'none' },
                { key: 'swb', eyebrow: `교환 매입 · ${year} 누적 · ${cnt('교환')}회`, level: sumEok('교환') / 10000, unit: '조원', digits: 1, d1: null, good: 'none' },
                { key: 'swi', eyebrow: `교환 발행 · ${year} 누적 · 순공급 0`, level: sumEok('교환') / 10000, unit: '조원', digits: 1, d1: null, good: 'none' },
              ]}
            />
            <SwapTable rows={v.swaps} />
          </div>
        )}
      </Panel>

      <Panel
        title="재정증권"
        /* ★ **원천에서 재정증권은 `구분='경쟁입찰'`** 이고 `종목명` 으로만 갈린다. 화면이
           다시 가른 것이라 그 사실을 출처 줄이 적는다 — 안 적으면 다음 사람이 「경쟁입찰
           회차」를 셀 때 재정증권을 두 번 센다. */
        source={`ktb_auction.csv 종목명=재정증권 · 원천 분류는 경쟁입찰${
          tbill ? ` · 마지막 ${tbill.date}` : ''
        }`}
        status={v.tbillStaleSince ? 'partial' : undefined}
        span={1}
      >
        {v.tbills.length === 0 ? (
          <EmptyState kind="source-down" what="재정증권 입찰" source="02_apps/rawdata/data/ktb_auction.csv" />
        ) : (
          <TbillTable rows={v.tbills} />
        )}
      </Panel>
    </PanelGrid>
  )
}
