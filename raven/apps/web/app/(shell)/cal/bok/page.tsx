import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, todayStamp } from '@/lib/format'
import { type AbsorbRow, type OmoRow, PREV_ROUNDS, auctionView, dLabel } from '../_data'
import { AbsorbTable, OmoTable, SeriesTable, type SeriesRow } from './Tables'

/* 캘린더 › **한국은행** — 「한은이 돈을 얼마나 빨아들이고 있나」.
 *
 * ── 왜 기재부와 갈랐나 ───────────────────────────────────────────────────────
 * 기재부는 **찍는다**(순공급이 늘어난다), 한은은 **조절한다**(잔액이 오르내린다). 묻는
 * 물음이 달라서 같은 화면에 두면 열 스물여섯 개짜리 표 둘이 된다 — 앞 판(`cal/auction`)이
 * 정확히 그 모양이었다.
 *
 * ── 2×2 — 위는 **발행**(통안증권), 아래는 **운영**(RP·통안계정) ──────────────
 *   발행   통안증권 경쟁입찰 직전 6회 대비  │ 계열별 최근 회차
 *   운영   RP 매각·매입 · 통안계정          │ 유동성 흡수 잔액
 *
 * ── ★★★ 계열 이름을 **정규화해서** 묶는다 ────────────────────────────────────
 * 원천(`omo.csv`)이 같은 2년 통안을 `통안 2년` · `통안 2년물` · `통안 정례 2년물` 셋으로
 * 적는다(실측 12·7·5). 그대로 묶으면 회차가 셋으로 쪼개져 **「직전 6회」가 어느 쪽에서도
 * 안 찬다** — 그러면 화면이 전부 `-` 가 되고, 그 `-` 는 「원천이 짧다」로 읽힌다.
 * 정규화는 `lib/calendar.ts::omoSeriesKey` 한 곳이고 `series` 열이 그 결과다.
 *
 * ── ★ 흡수 잔액은 **재구성한 수**다 ─────────────────────────────────────────
 * 한은은 일별 공개시장운영 잔액을 안 낸다(ECOS 에 월말 잔액만). 회차마다 「`일자` 부터
 * `일자 + N일`」로 깔아 더한 것이고 **결제 T+0 가정**이다. 패널 출처 줄이 그렇게 적는다 —
 * 공표된 계열과 같은 자리에 두면 다음 사람이 한은이 낸 수로 읽는다.
 *
 * ── ⛔ 단순매매가 **없다** ───────────────────────────────────────────────────
 * 수집기(`rawdata/src/omo.py::kind_of`)의 분기가 다섯뿐(RP매입·RP매각·중도환매·통안계정·
 * 통안증권)이고 그 밖의 공고는 `None` 으로 **조용히 버려진다.** 한은 RSS 에는 올라온다.
 * ⇒ 「국고채 단순매매」 칸을 **세우지 않는다** — 빈 칸을 세우면 「요즘 안 했다」로 읽힌다.
 *   없는 것은 `docs/GAPS.md` 가 적는다(이 리포는 할 일을 화면에 안 둔다).
 */

export const dynamic = 'force-dynamic'

/** 발행 쪽 — 통안증권과 그 중도환매. 나머지는 운영 패널로 간다. */
const ISSUE_KINDS = new Set(['통안증권', '통안 중도환매'])

/** `omo` 의 결과 행에서 계열 요약을 만든다. 집계라 **서버 쪽**이고, 늘면
 *  `lib/calendar.ts` 로 옮긴다(지금은 한 화면만 쓴다). */
function seriesRows(omo: readonly OmoRow[], kinds: Set<string>): SeriesRow[] {
  const by = new Map<string, OmoRow[]>()
  for (const o of omo) {
    if (o.stage !== '결과' || !kinds.has(o.kind)) continue
    const got = by.get(o.series)
    if (got) got.push(o)
    else by.set(o.series, [o])
  }
  const out: SeriesRow[] = []
  for (const [series, list] of by) {
    /* 부르는 쪽의 정렬에 기대지 않고 **다시 고른다** — 정렬이 바뀌면 조용히 틀린 줄을 집는다. */
    const last = list.reduce((a, b) => (b.date > a.date ? b : a))
    out.push({
      series,
      rounds: list.length,
      lastDate: last.date,
      lastAwardEok: last.awardEok,
      lastCoverPct: last.coverPct,
      prevCoverMean: last.prevCover.mean,
    })
  }
  return out.sort((a, b) => b.rounds - a.rounds)
}

export default async function CalBokPage() {
  const { iso } = todayStamp()
  const v = auctionView(iso)
  /*  ★ **`omoAll`(안 자른 것)** 을 본다 — `v.omo` 는 옛 화면용으로 16줄로 잘려 있고,
      그걸로 세면 계열별 회차가 「1회」로 찍힌다(타입의 ★★★). 자르는 일은 아래에서 한다. */
  const results = v.omoAll.filter((o) => o.stage === '결과')
  const issue = results.filter((o) => ISSUE_KINDS.has(o.kind))
  const ops = results.filter((o) => !ISSUE_KINDS.has(o.kind))
  /*  패널마다 **제 창**이다. 날짜로 끊지 않는다 — 원천이 멈춘 주엔 0 줄이 되고 0 줄은
      화면에서 「자료가 없다」와 구별되지 않는다(`RECENT_*` 들과 같은 규율).          */
  const WINDOW = 18
  const notice = v.omoAll.filter((o) => o.stage === '공고')
  /* 오늘 치가 아직 없으면 **가장 최근 날**을 쓴다 — 「오늘 0」으로 적으면 거짓이다. */
  const today = v.absorb[0]
  const upcoming = notice.filter((o) => o.date >= iso).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <PanelGrid rows={2}>
      <Panel
        title="통안증권 입찰"
        source={`omo.csv 결과 · 계열은 원천 글자 셋(통안 2년 · 2년물 · 정례 2년물)을 하나로 접은 것 · 공고 ${notice.length}건`}
        span={2}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <HeadlineStrip
            items={[
              {
                key: 'absorb',
                eyebrow: `흡수 잔액 · ${today?.date ?? MISSING}`,
                level: today?.totalEok ?? null,
                unit: '억원',
                digits: 0,
                d1: null,
                good: 'none',
              },
              {
                key: 'rp',
                eyebrow: 'RP매각 잔액',
                level: today?.rpSellEok ?? null,
                unit: '억원',
                digits: 0,
                d1: null,
                good: 'none',
              },
              {
                key: 'acct',
                eyebrow: '통안계정 잔액',
                level: today?.msbAccountEok ?? null,
                unit: '억원',
                digits: 0,
                d1: null,
                good: 'none',
              },
              {
                key: 'rounds',
                eyebrow: '결과 회차',
                level: results.length,
                unit: '건',
                digits: 0,
                d1: null,
                good: 'none',
              },
            ]}
          />
          {issue.length === 0 ? (
            <EmptyState kind="source-down" what="통안증권 입찰" source="02_apps/rawdata/data/omo.csv" />
          ) : (
            <OmoTable rows={issue.slice(0, WINDOW)} label="통안증권 입찰 회차" />
          )}
        </div>
      </Panel>

      {/* 목업 12 — 「한은 예정」: 오늘 이후의 공고. 공고가 없으면 「계열별 최근」이 그 자리에 선다. */}
      {upcoming.length > 0 ? (
        <Panel title="한은 예정" source={`omo.csv 공고 · ${upcoming.length}건 · KST`} span={1}>
          <table className="sr-table">
            <thead>
              <tr>
                <th className="sr-num">D-n</th>
                <th>날짜</th>
                <th>항목</th>
                <th className="sr-num">규모 억원</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.map((o) => (
                <tr key={o.id}>
                  <td className="sr-num">{dLabel(Math.round((Date.parse(o.date) - Date.parse(iso)) / 864e5))}</td>
                  <td className="sr-tnum">{o.date}</td>
                  <td>{o.series}</td>
                  <td className="sr-num">{o.planEok == null ? MISSING : o.planEok.toLocaleString('ko-KR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <Panel title="계열별 최근" source="omo.csv 결과 · 회차가 많은 계열 순" span={1}>
          <SeriesTable rows={seriesRows(v.omoAll, new Set([...ISSUE_KINDS, 'RP매각', 'RP매입', '통안계정']))} />
        </Panel>
      )}

      <Panel
        title="RP · 통안계정"
        /* ★ RP매입은 테너가 공고마다 달라(14·12·9·16·7일) **묶어서** 한 계열로 센다 —
           테너별로는 어느 것도 여섯을 못 채운다. 계열 열이 그 사실을 보여 준다. */
        source="omo.csv 결과 · RP매입은 테너를 묶은 한 계열 · RP매각 7일과 통안계정 28일은 제 계열"
        span={2}
      >
        {ops.length === 0 ? (
          <EmptyState kind="source-down" what="RP · 통안계정" source="02_apps/rawdata/data/omo.csv" />
        ) : (
          <OmoTable rows={ops.slice(0, WINDOW)} label="RP · 통안계정 회차" />
        )}
      </Panel>

      <Panel
        title="유동성 흡수 잔액"
        /* ★ 재구성한 수임을 **출처 줄에서** 말한다 — 머리글 ★ 참조. */
        source={`omo.csv 로 재구성(RP매각 + 통안계정 · 결제 T+0 가정) · 한은 공표 계열 아님 · ${
          v.absorb.length
        }일`}
        status="partial"
        span={1}
      >
        {v.absorb.length === 0 ? (
          <EmptyState kind="source-down" what="흡수 잔액" source="02_apps/rawdata/data/omo.csv" />
        ) : (
          <AbsorbTable rows={v.absorb} />
        )}
      </Panel>
    </PanelGrid>
  )
}
