import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { auctionView, dLabel, econSeriesOf, eventsView, policyView, reactView, readCurveHist, withCalExtras } from '../_data'
import { Reaction, type ReactOption } from './_React'
import { MISSING, todayStamp } from '@/lib/format'
import { Facts } from '../_parts'
import { WeekBoard } from './WeekBoard'

/* 캘린더 › 이번 주 — **이번 주에 무슨 일이 있나.** 한 주가 한 화면이고 창은 안 구른다.
 *
 * [OWNER 2026-11-04] 「**밑에 내릴 필요도 없어** · 이번 주에 해당하는 것만」
 * [OWNER 2026-11-06] 「cal/{events,auction,policy} merged to one weekly card grid reusing
 * WeekBoard.tsx」 — 주 격자에 econ 카드와 함께 **입찰 예정·정책 회의**를 꽂는다
 * (`withCalExtras` · `EconDay.extra`). 그 셋은 「실제·컨센서스·전기」가 애초에 없는 사건이라
 * `EconCard` 로 밀어 넣으면 세 줄이 `-`(「아직 못 쟀다」)로 보이고 그건 거짓말이다 —
 * 그래서 칩 한 줄로 다르게 그린다(`_parts.tsx::DayColumn`).
 *
 * ── ★★★ 2026-11-09 — 격자 **아래**에 붙어 있던 패널 열하나를 탭으로 내보냈다 ────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」.
 *
 * 2026-11-06 의 합치기는 라우트만 하나로 모았고 **깊은 역사를 이 화면 아래에 쌓았다**.
 * 그 결과 1440×900 에서 본문이 **6,994px** 넘쳤다(25화면 중 최악 · 7스크롤). 「밑에 내릴
 * 필요도 없어」가 주 격자에만 지켜지고 화면 전체에서는 깨져 있었다.
 *
 * ⇒ 자리를 옮긴 것은 **열하나**이고 **지운 것은 0** 이다:
 *     `cal/auction`   국고채 경쟁입찰 결과 · 통안증권·RP·통안계정
 *     `cal/ust`       미 재무부 입찰
 *     `cal/policy`    정책금리 수준 · CME FedWatch · 남은 회의 D-n · FOMC 세부 일정
 *     `cal/decisions` 금통위 결정 이력 · 결정문 요지 · 포워드 가이던스
 * ⇒ 옛 주소 둘(`cal/auction`·`cal/policy`)은 **되보내기에서 제 화면으로 돌아왔다** —
 *   307 스텁이던 자리가 다시 화면이다. 죽은 주소 0.
 *
 * ⚠ 이 화면은 여전히 `auctionView`·`policyView` 를 **읽는다** — 격자의 칩(입찰 예정·정책
 *   회의)이 그 둘에서 나온다. 입찰 탭이 생겼다고 여기서 떼면 주 격자에서 칩이 사라진다.
 *
 * 나머지(이번 주만 그린다 · 계보는 화면에 없다 · 못 잰 칸은 `-`)는 앞판 그대로다.
 */

export const dynamic = 'force-dynamic'

export default async function CalendarEventsPage() {
  const { iso } = todayStamp()
  const v = eventsView(iso)
  const va = auctionView(iso)
  const vp = policyView(iso)

  const e = v.econ
  const weeks = e == null ? [] : withCalExtras(e.weeks, va.schedule, vp.upcoming)
  const week = weeks.find((w) => w.current) ?? weeks[0] ?? null
  const all = week == null ? [] : week.days.flatMap((d) => d.cards)
  const cards = Object.fromEntries(all.map((c) => [c.id, c]))
  const series = Object.fromEntries(
    all.map((c) => [c.id, econSeriesOf(e, c)]).filter(([, s]) => s != null) as [string, NonNullable<ReturnType<typeof econSeriesOf>>][],
  )
  /* 목업 10 — 이번 주 카드 중 이력(예상·실제)이 있는 지표마다 「서프라이즈 → 다음 날 국고 3Y」. */
  const ch = readCurveHist()
  const ktb3 = ch?.govt.tenors.find((t) => t.id === '3Y')
  const reactOptions: ReactOption[] = ktb3?.values
    ? all
        .map((c) => {
          const sr = series[c.id]
          const view = sr ? reactView(sr.points ?? [], { dates: ch?.govt.dates ?? [], values: ktb3.values ?? [] }) : null
          return view ? { id: c.id, label: c.eventKo ?? c.event, view } : null
        })
        .filter((x): x is ReactOption => x != null)
    : []

  return (
    /* `h-full` — **이 화면이 뷰포트다.** 없으면 두 패널이 내용만큼 자라 본문이 구른다
       (`PanelGrid rows` 가 격자에서 하는 일을 여기서는 이 한 클래스가 한다). */
    <div className="col-span-full flex h-full min-h-0 min-w-0 flex-col gap-2">
      <div className="flex min-h-0 flex-[2] flex-col">
        <Panel
          title="캘린더 — 주 단위 (지표 · 입찰 예정 · 정책 회의)"
          source={
            e
              ? `econ · ${e.rows}건 · ${e.minDate ?? MISSING} ~ ${e.maxDate ?? MISSING} · 창 ±7일`
              : 'public/data/calendar.json (econ)'
          }
          status={week == null ? 'empty' : 'live'}
        >
          {e == null || week == null ? (
            <EmptyState
              kind="source-down"
              what="지표 달력"
              source="public/data/calendar.json (scripts/dump_calendar.py)"
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              <Facts
                items={[
                  { k: '사건', v: week.count },
                  { k: '중요도', v: `${week.filled.importance}/${week.count}` },
                  { k: '이전치', v: `${week.filled.previous}/${week.count}` },
                  { k: '컨센서스', v: `${week.filled.consensus}/${week.count}` },
                  { k: '실제치', v: `${week.filled.actual}/${week.count}` },
                  { k: '입찰 예정', v: week.days.reduce((n, d) => n + d.extra.filter((x) => x.kind === 'auction').length, 0) },
                  { k: '정책 회의', v: week.days.reduce((n, d) => n + d.extra.filter((x) => x.kind === 'policy').length, 0) },
                ]}
              />
              <WeekBoard week={week} window={{ min: e.minDate, max: e.maxDate }} cards={cards} series={series} />
            </div>
          )}
        </Panel>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[3fr_2fr]">
        <Panel
          title="지표 서프라이즈 → 다음 날 국고 3Y"
          source={ktb3 ? `국고 3Y · ${ch?.govt.dates.length ?? 0}영업일` : MISSING}
          info="z = (실제 − 예상) / σ(이력) · 반응 = 발표 뒤 첫 국내 거래일의 국고 3Y 하루 변화 · 상자 = 베타×z ± 잔차 25~75% · 수염 5~95% · 점 = 실제"
          status={reactOptions.length === 0 ? 'empty' : 'live'}
          fill
        >
          {reactOptions.length === 0 ? (
            <EmptyState kind="no-data" what="이번 주 카드 중 예상·실제 이력이 넷 넘는 지표가 없다" />
          ) : (
            <Reaction options={reactOptions} />
          )}
        </Panel>
        <Panel
          title="공식 발표 일정 — Fed · BLS · 한은"
          source={`public/data/calendar.json · ${v.official.length}건 · 시각 ET`}
          status={v.official.length === 0 ? 'empty' : 'live'}
        >
          {v.official.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="공식 발표 일정"
              source="public/data/calendar.json (scripts/dump_calendar.py)"
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th className="sr-num">D-n</th>
                  <th>날짜</th>
                  <th className="sr-num">시각</th>
                  <th>시간대</th>
                  <th>기관</th>
                  <th>구분</th>
                  <th>항목</th>
                </tr>
              </thead>
              <tbody>
                {v.official.map((x) => (
                  <tr key={`${x.date}-${x.who}-${x.title}`}>
                    <td className="sr-num">{dLabel(x.dn)}</td>
                    <td className="sr-tnum">{x.date}</td>
                    <td className="sr-num">{x.time || MISSING}</td>
                    <td>{x.tz}</td>
                    <td>{x.who}</td>
                    <td>{x.kind}</td>
                    <td>{x.title}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </div>
  )
}
