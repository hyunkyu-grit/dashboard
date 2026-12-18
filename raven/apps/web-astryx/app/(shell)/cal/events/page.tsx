import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, todayStamp} from '@/lib/format'
import {KIND_KO, NA} from '@/lib/calfmt'
import {sourceLabel} from '@/src/lib/sources'
import {
  econWeekRows,
  econShort,
  eventsView,
  holidayRows,
  policyView,
  fitVerdict,
  reactFit,
  shownDays,
  withCalExtras,
} from '@/app/(shell)/cal/_data'
import {gridLines} from '@/lib/calfmt'
import type {CalItem, CalWeek} from '../_WeekCal'
import {md} from '../_weeks'
import {IMPORTANT_MARK} from '../_important'
/*  ⚠ 커브 이력은 **커브 쪽 창구**에서 받는다. 달력 창구가 재수출하는 `readCurveHist` 는
    브리프용 **좀은 형**(`govt` 만)이라 `matrix`(스프레드 168)가 타입에 없다 — 같은 파일을
    읽는 자가 둘이고 형이 다르다. 스프레드가 필요한 쪽은 넓은 자를 쓴다. */
import {readCurveHist} from '@/app/(shell)/curve/curve/_data'
import {nextTradingDelta} from '@/lib/calreact'
import {dedupeReleases, reactBuckets, type ReleaseRow} from '../_buckets'
import {WeekBoard, type DrivenTarget, type FitOption} from './_Week'

/* 캘린더 › **이번 주** — 이번 주에 무슨 일이 있나. 한 주가 한 화면이고 창은 안 구른다.
 *
 * [OWNER 2026-11-04] 「**밑에 내릴 필요도 없어** · 이번 주에 해당하는 것만」
 * [OWNER 2026-11-23] 목업 재건 — **위 띠 셋을 뺐다.** 남은 것은 주 달력(먼저·가장 큼) ·
 *   해외 지표 · 서프라이즈 반응 **셋**이다(뺀 셋의 까닭은 `_Week.tsx` 머리).
 *
 * ── 이 화면이 **처음으로** 보여 주는 것 ──────────────────────────────────────
 * ★★★ 2026-11-23 까지 주 격자는 **이름만** 실었다. 입찰 줄에 물량도 응찰배수도 없었고,
 *   한은 운영은 공고가 있는 날만 섰다(공고는 입찰 당일 아침에 난다 ⇒ 주 중반 이후가
 *   늘 비었다). 이 판은 ① 입찰에 **물량 + 응찰배수 + 6회 평균 대비**를 붙이고
 *   ② 만기일에 굴러가는 흡수 둘을 **「공고 전」 줄로** 세운다 ⇒ 격자가 비는 날이 없다.
 * ⚠ 그 값들은 `withCalExtras(…, facts)` 로 **셈층이** 붙인다 — 화면은 `gridLines()` 가
 *   낸 글자를 그린다(캐논 「화면은 셈하지 않는다」).
 */
/** 컨센서스가 오는 원천의 자 — 레지스트리(`apps/web/lib/sources.json`)의 열쇠다. */
const ECON_SOURCE_ID = 'econ-calendar'

export const dynamic = 'force-dynamic'

/** 반응 판의 **기본** 대상 — 오너가 이름을 댄 그것. `?t=` 가 없으면 이것이다. */
const DEFAULT_T = 'govt:3Y'
/** 회귀가 서려면 대상 계열이 이만큼은 차 있어야 한다. 안 차면 **목록에 안 올린다** —
 *  고를 수 있는데 결과가 없으면 고장과 구별이 안 된다. */
const MIN_OBS = 200

export default async function CalendarEventsPage({
  searchParams,
}: {
  searchParams: Promise<{t?: string | string[]}>
}) {
  const {iso} = todayStamp()
  const v = eventsView(iso)
  const vp = policyView(iso)

  const e = v.econ
  /*  ★★★ **입찰과 한은 운영을 안 꽂는다 — MECE** [OWNER 2026-12-02 「경제지표 shows
   *    indicators only … those live only on 한국은행 and 기재부 respectively. No item
   *    appears on two tabs」]. `withCalExtras` 의 둘째(`schedule`)와 넷째(`notices`)가
   *    바로 그 둘이므로 **빈 배열**을 넘긴다 — 걸러 내는 것보다 **안 꽂는 것**이 낫다
   *    (걸러 내면 꼬리 줄이 주인 없이 남는다). 남는 것은 **정책 회의**와 **휴장**이고
   *    그 둘은 다른 탭에 없다.
   *  ⚠ `auctionView` 를 더 이상 부르지 않는다 — 그 뷰의 유일한 소비자가 이 꽂기였다. */
  const weeks = e == null ? [] : withCalExtras(e.weeks, [], vp.upcoming, [], holidayRows())
  const week = weeks.find((w) => w.current) ?? weeks[0] ?? null

  if (e == null || week == null) {
    return (
      <Panel title="주 달력" status="empty" fill>
        <Text type="supporting" color="secondary">
          지표 달력 - public/data/calendar.json (scripts/dump_calendar.py) 를 못 받았다
        </Text>
      </Panel>
    )
  }

  const days = shownDays(week)
  const econ = econWeekRows(days)

  /*  ══ 한 주 × 닷새 격자 — **세 탭이 쓰는 한 부품**의 자료 ══════════════════════
   *
   * [OWNER 2026-12-02] 「rows 이번 주 / 다음 주, columns 월~금, date top-left, the same
   *   today-highlight on all three … One compact single-line item row everywhere」.
   * ⚠ **줄이 둘에서 하나로 줄었다** [OWNER 2026-12-02 3.1] 「Remove the 다음 주 row on
   *   all three tabs; this week only (월~금)」 — 같은 날 아침의 「rows 이번 주 / 다음 주」
   *   보다 **늦고**, [OWNER 2026-11-04] 「한 주가 한 화면」과 **다시 같아졌다**.
   *
   * ★★★ **표식은 하나다 — 「중요」이거나 빈 글자다** [OWNER 2026-12-02 3.2] 「Importance
   *   shows as one marker, never the text 상」. 운영 두 탭이 2026-12-02 아침에 그리 됐고
   *   (`_important.ts` · `ce40996c`) 이 탭만 **상·중·하 세 글자**로 남아 있었다.
   *   · 지표 — 원천 중요도가 **3(가장 높음)** 이면 표식, 1·2 와 `null` 은 **빈 글자**.
   *   · 정책 회의 — 표식([OWNER 2026-11-23] 「sensitive = a policy meeting」).
   *   · 휴장 — **`휴장`** 그대로다. 그 날 자체의 성질이지 **중요도가 아니다**.
   *   ⛔ 중요도가 원천에 없는 줄에 수를 지어내지 않는다 — 표식이 없을 뿐이다.
   *   ★ 원천의 1~3 은 **말풍선**이 적는다 — 칸에서 뺀 것은 글자이지 사실이 아니다.
   *
   * ★★★ **값 칸은 「나온 값」만 적는다** [OWNER 2026-12-02 3.3] 「Unreleased values: no
   *   "n/a"; empty value, consensus in the tooltip if it exists」. 앞 판은 **컨센서스**를
   *   값 칸에 적고 그것이 없으면 `n/a` 를 적었다 — 「아직 안 나왔다」와 「컨센서스가
   *   없다」가 한 글자로 뭉개졌다. 이제 나온 값(`actual`)이 있으면 그것을 적고,
   *   **안 나왔으면 빈 칸**이며 컨센서스와 전기는 말풍선이 진다.
   * ★ `rank` 는 **넘칠 때 남기는 순서**다. 휴장(5) > 정책(4) > 지표(1~3) — 하루가 쉬는
   *   사실과 금통위는 「+n」 뒤로 숨으면 안 된다.
   * ★ 줄을 짓는 자는 그대로 **셈층**이다: 지표는 `econWeekRows`(중요도를 들고 온다),
   *   정책·휴장은 `gridLines`. 화면은 그 글자를 꽂는다(캐논 「화면은 셈하지 않는다」).
   */
  //   원천 중요도의 낱말 — **말풍선에만** 쓴다(칸은 표식 하나다).
  const IMP_WORD: Record<number, string> = {1: '하', 2: '중', 3: '상'}
  const calWeek = (w: (typeof weeks)[number], rel: string): CalWeek => ({
    rel,
    days: w.days.slice(0, 5).map((d) => {
      const items: CalItem[] = []
      for (const r of econWeekRows([d])) {
        items.push({
          id: r.id,
          time: r.time,
          mark: r.importance === 3 ? IMPORTANT_MARK : '',
          name: r.short,
          //   ★ **나온 값만** 적는다. 안 나왔으면 빈 칸이고 컨센서스는 말풍선에 있다.
          value: r.actual ?? '',
          //   수준(발표치)이라 **색이 없다** — 색은 변화분에만(`CLAUDE.md`).
          delta: null,
          rank: r.importance ?? 0,
          sub: null,
          seriesKey: r.seriesKey,
          isMuted: r.actual == null,
          tip:
            `${r.cc} ${r.short} - 중요도 ${r.importance == null ? '원천에 없다' : IMP_WORD[r.importance]}` +
            (r.importance === 3 ? ` (표식 ${IMPORTANT_MARK})` : '') +
            ` - 실제 ${r.actual ?? '아직'} - 예상 ${r.consensus ?? NA} - 전기 ${r.previous ?? NA}` +
            (r.seriesKey == null ? ' - 과거 회차가 없어 안 눌린다' : ' - 누르면 과거 회차'),
        })
      }
      for (const l of gridLines(d)) {
        if (l.tag !== KIND_KO.policy && l.tag !== KIND_KO.holiday) continue
        const isHoliday = l.tag === KIND_KO.holiday
        items.push({
          id: l.id,
          time: l.time,
          mark: isHoliday ? '휴장' : IMPORTANT_MARK,
          name: l.name,
          value: l.value,
          delta: null,
          rank: isHoliday ? 5 : 4,
          sub: null,
          seriesKey: null,
          isMuted: l.isMuted,
          tip: `${l.tip} - ${isHoliday ? '그 날 전체가 쉰다' : `${IMPORTANT_MARK} - 그 날을 정하는 사건이다`}`,
        })
      }
      return {date: d.date, md: md(d.date), isToday: d.today, items}
    }),
  })
  //   ★ **이번 주 한 줄**이다 [OWNER 2026-12-02 3.1]. 다음 주를 찾던 `weeks.find` 를
  //     뺐다 — 안 그리는 줄의 자료를 짓는 것은 조용히 낡는 코드다.
  const calWeeks: CalWeek[] = [calWeek(week, '이번 주')]

  /*  반응 판 — 이 주에 선 지표만 돌린다(옛 판은 이력 전부를 돌렸다). 회귀가 안 서는 지표는
      **목록에 안 올린다** — 고를 수 있는데 결과가 없으면 고장과 구별이 안 된다. */
  const ch = readCurveHist()

  /*  대상 목록 — 국고 아웃라이트 먼저, 그 뒤 스프레드 묶음 넷(커브·플라이·본드스왑·
      퓨처스왑 × 레인 여덟). 레인에 **크레딧이 들어 있다**(은행채 AAA · 카드채 AA+ …).
      ⚠ 크레딧 스프레드 자체(은행채 − 국고)는 덤프에 날짜축 계열로 **없다** — 본드스왑
        둘을 빼면 나오지만 그건 화면이 셈하는 것이라 안 한다(`docs/GAPS.md` 감). */
  const targets: DrivenTarget[] = []
  for (const g of ch?.govt.tenors ?? []) {
    if (g.values == null) continue
    targets.push({id: `govt:${g.id}`, group: '국고 아웃라이트', label: `국고 ${g.id}`, unit: '%'})
  }
  const famLabel = new Map((ch?.matrix.families ?? []).map((f) => [f.id, f.label]))
  for (const c of ch?.matrix.cells ?? []) {
    if (c.values == null || c.obs < MIN_OBS) continue
    targets.push({
      id: `cell:${c.id}`,
      group: famLabel.get(c.family) ?? c.family,
      label: c.label,
      unit: c.unit,
    })
  }
  const want = (await searchParams).t
  const wanted = Array.isArray(want) ? undefined : want
  const target = targets.some((x) => x.id === wanted) ? (wanted as string) : DEFAULT_T

  /*  고른 대상의 **날짜축 + 값** — 두 자리에서 나오므로 여기서 한 꼴로 모은다. */
  let axis: {dates: readonly string[]; values: readonly (number | null)[]} | null = null
  if (ch) {
    if (target.startsWith('govt:')) {
      const g = ch.govt.tenors.find((x) => `govt:${x.id}` === target)
      if (g?.values) axis = {dates: ch.govt.dates, values: g.values}
    } else {
      const c = ch.matrix.cells.find((x) => `cell:${x.id}` === target)
      if (c?.values) axis = {dates: ch.matrix.dates, values: c.values}
    }
  }
  const keys = [...new Set(econ.map((r) => r.seriesKey).filter((k): k is string => k != null))]
  /*  ★★★ **고정 테너 둘** — 목업 `CAL_Week` 「… - Past Releases」 표의 `3Y bp`·`10Y bp`
      열이다. 고른 **대상**(`?t=`)과 다른 물건이다: 대상은 점 플롯의 축이고 이 둘은
      「어느 테너가 이 지표에 반응하나」를 묻는 **표의 두 열**이다.
      ⚠ 커브 이력에 그 테너가 없으면 `null` 이고 열이 `-` 로 선다 — 0 이 아니다. */
  const tenorAxis = (id: string) => {
    const g = ch?.govt.tenors.find((x) => x.id === id)
    return g?.values ? {dates: ch?.govt.dates ?? [], values: g.values} : null
  }
  const ax3 = tenorAxis('3Y')
  const ax10 = tenorAxis('10Y')
  /*  지표마다 **표본 전부**의 회귀. 판정은 **베타의 95% 구간**이다(앞 판은 R² 문턱 셋 —
      `lib/calreact::fitVerdict` 머리의 ★★★). */
  const options: FitOption[] =
    axis == null || e.history == null
      ? []
      : keys
          .map((k) => {
            const sr = e.history?.series[k]
            if (sr == null) return null
            const fit = reactFit(sr.points ?? [], axis)
            if (fit == null) return null
            /*  목업의 「Past Releases」 줄 — 회차마다 실제·예상·z·테너 둘의 반응.
                ★ `z` 는 회귀가 이미 센 수다(`fit.points`) — 화면이 σ 를 다시 셈하지
                  않는다(캐논 「화면은 셈하지 않는다」). 날짜로 맞댄다. */
            const zBy = new Map(fit.points.map((p) => [p.date, p.z] as const))
            /*  ★★★ **같은 발표 기간은 한 줄이다** [OWNER 2026-12-02] — 꼬리표가
                 `YY-MM` 인데 열쇠가 발표일이라 수정치가 오면 같은 꼬리표로 두 줄이
                 섰다(실측: PMI `26-08` 이 `47.1(예상 57.8)` 과 `57.9` 둘). 묶는 자는
                 `_buckets.ts::dedupeReleases` 하나이고, 앞 vintage 는 버리지 않고
                 **말풍선**으로 간다. */
            const releases: ReleaseRow[] = dedupeReleases(
              (sr.points ?? [])
                .filter((p) => p.actualNum != null)
                .map((p) => ({
                  id: `${k}-${p.date}`,
                  date: p.date,
                  //   `YY-MM` — 목업의 `Release` 열.
                  label: `${p.date.slice(2, 4)}-${p.date.slice(5, 7)}`,
                  actual: p.actual,
                  consensus: p.consensus,
                  actualNum: p.actualNum,
                  consensusNum: p.consensusNum,
                  z: zBy.get(p.date) ?? null,
                  bp3: ax3 == null ? null : nextTradingDelta(ax3.dates, ax3.values, p.date),
                  bp10: ax10 == null ? null : nextTradingDelta(ax10.dates, ax10.values, p.date),
                }))
                .sort((a, b) => a.date.localeCompare(b.date)),
            )
            const row: FitOption = {
              id: k,
              //   서프라이즈 구간 넷 — 셈은 서버에서 끝낸다(`_buckets.ts`).
              buckets: reactBuckets(fit.points),
              releases,
              //   ★ 표가 쓰는 **짧은 이름 지도**를 제목도 쓴다 [OWNER 2026-11-24] —
              //      긴 원문 이름(`S&P글로벌 제조업 PMI (11월)`)이 판 머리를 밀었다.
              //   ⚠ 지도의 열쇠는 **원문 영어 이름**이다 — `eventKo` 를 넣으면 못 찾는다.
              label: `${sr.country} ${econShort(sr.event)}`,
              fit,
              verdict: fitVerdict(fit.beta, fit.seBeta, fit.n),
            }
            return row
          })
          .filter((x): x is FitOption => x != null)

  /*  출처 줄에 **식별자를 안 적는다** [OWNER 2026-11-23 「출처 줄은 ⓘ 뒤로」] ⇒ 셈만
      여기서 하고 글자는 수와 날짜뿐이다. 구분자는 `-` 하나다. */
  /*  ★ 출처 줄이 세는 것이 **바뀌었다** — 입찰·한은 공고는 이 탭의 것이 아니므로
      (위 ★★★) 그 수를 적으면 없는 것을 센다. 세는 것은 **지표와 정책 회의**다. */
  const meets = calWeeks.reduce(
    (n, w) => n + w.days.reduce((m, d) => m + d.items.filter((x) => x.rank === 4).length, 0),
    0,
  )
  const indi = calWeeks.reduce(
    (n, w) => n + w.days.reduce((m, d) => m + d.items.filter((x) => x.rank <= 3).length, 0),
    0,
  )

  return (
    <WeekBoard
      weeks={calWeeks}
      options={options}
      targets={targets}
      picked={target}
      gridSource={`${week.label} - 지표 ${indi} - 정책 회의 ${meets}`}
      econSource={[`${econ.length}건`, `${e.minDate ?? MISSING} ~ ${e.maxDate ?? MISSING}`].join(' - ')}
      /*  ★★★ **컨센서스의 원천 이름을 적는다** [OWNER 2026-11-25 #7 · 레지스트리 D1
          「원천 라벨을 화면에 적는다」]. 글자는 `apps/web/lib/sources.json` 의
          `econ-calendar.sourceLabel` 이고 **여기 베껴 적지 않는다** — 그래야 레지스트리가
          바뀔 때 화면이 따라온다. 실측 2026-11-25: 그 라벨이 레지스트리에 **있는데**
          화면에는 한 번도 안 섰다(웹 쪽 소비자가 0 이었다 · `src/lib/sources.ts` 머리).
          ⚠ **출처 줄이 아니라 ⓘ 다** [OWNER 2026-11-26 B3 「move the consensus source text
            into the header tooltip, header back to one line」]. 앞 판은 이 글자를 출처 줄에
            붙였고 그 줄이 475px 라 제목·단추와 한 줄에 못 서서 머리가 **41 → 77px** 이
            됐다 ⇒ 표가 **열에서 여덟 줄로** 줄었다. 읽는 자(`sourceLabel`)는 그대로다 —
            옮긴 것은 **자리**뿐이다. */
      econConsensus={sourceLabel(ECON_SOURCE_ID) ?? MISSING}
    />
  )
}
