/*  ⚠ 분위는 **곁열 `pct`** 다 — `range1y` 안이 아니다. 홈의 `Global Yields` 가
    같은 칸을 읽는다(`lib/home.ts::Range1yCell`). 까닭·실측은
    `apps/web/scripts/dump_macro_bbg.py::r1y`. */
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, level} from '@/lib/format'
import {
  MACRO_BBG_SOURCE,
  badge,
  pickSources,
  readMacroBbg,
  readMacroCore,
  readMacroEcon,
  stalest,
} from '@/app/(shell)/macro/_data'
import type {GlobalBbg, GlobalCore} from '../_dump'
import {
  type BankRowView,
  type PricingRowView,
  PolicyTab,
  type SnapCellView,
  type SnapRowView,
} from './PolicyTab'
import {D1W_SOURCE, fedMeetingRows, fedPathSelfCheck, noMeetingChecks} from './_fedPath'

/* GLOBAL › **Policy & Macro** — 「정책이 어디로 가고 거시가 어디쯤인가」.
 *
 * ★★★ [OWNER D6] 2026-11-20 의 「정책금리를 보여줄 필요가 없다」를 **이 탭에 한해**
 *   되돌린 것이다 — 「Policy Path」(실현 계단)와 「Policy Rates」(수준·마지막 변경·연초)가
 *   돌아온다. 등재: `docs/RULE_CHANGES.md` 2026-11-23.
 * ★★★ [OWNER 2026-11-26 B1] **회의별 표를 짓는다 — D5 가 뒤집혔다.** 뒤집은 것은
 *   「짓지 말라」는 뜻이 아니라 **없던 달력이 생겼다**는 사실이다: 연준 2026-11-12
 *   보도자료의 2027년 일정이 결정일 여덟을 준다(2026-12-09 ~ 2027-11-17). 창고
 *   (`fed_calendar`)는 아직 2026-12-09 에서 끝나므로 그 목록은 `_fedPath.ts` 의
 *   `FOMC_DECISIONS` 에 **글자로** 서 있고, 창고가 따라오면 지운다.
 *   ⇒ Fed 는 「회의마다 한 줄」이고 **`FF +nM` 테너 줄과 `fed-next` 줄은 뺐다** —
 *     같은 수를 두 모양으로 적지 않는다.
 *   ⛔ **금통위 확률은 영원히 안 보인다** — 한국에 월평균 정책금리 선물이 없고 CD 스왑
 *   스프레드를 25bp 로 나누면 CD 베이시스만큼 틀린다(덤프의 `absent`).
 * ★ [OWNER D8] **Macro Snapshot 에 GDP 줄이 없다** — 다섯 나라 중 둘만 있고 그 둘이
 *   정의가 다르다(미국 전기연율 · 한국 전년동기). 섞어 한 줄에 세우면 거짓이다.
 */

export const dynamic = 'force-dynamic'

/** Macro Snapshot — 줄 다섯(GDP 없음) × 열 다섯. 덤프의 지역 자 → 보이는 이름. */
const SNAP_ROWS = [
  {id: 'cpi', label: '소비자물가 전년비', unit: '%', digits: 2, tone: 'up-bad' as const},
  {id: 'core', label: '근원물가 전년비', unit: '%', digits: 2, tone: 'up-bad' as const},
  {id: 'unemp', label: '실업률', unit: '%', digits: 2, tone: 'up-good' as const},
  {id: 'pmim', label: '제조업 PMI', unit: '', digits: 1, tone: 'up-bad' as const},
  {id: 'pmis', label: '서비스 PMI', unit: '', digits: 1, tone: 'up-bad' as const},
]
/** 열 — `(보이는 이름, 덤프의 지역 자, macro_econ 의 줄 자)`. 유로존은 `em` ↔ `ez` 다. */
const SNAP_COLS = [
  {label: 'US', region: 'us', econ: 'us'},
  {label: 'EZ', region: 'em', econ: 'ez'},
  {label: 'JP', region: 'jp', econ: 'jp'},
  {label: 'UK', region: 'gb', econ: 'gb'},
  {label: 'KR', region: 'kr', econ: 'kr'},
]

/** **셋째 원천** — ECOS 스냅샷이 메우는 칸. 지금은 한국 소비자물가 한 칸이다.
 *  [OWNER 2026-11-26 B2] 「fill KR CPI from ECOS 901Y009 with the reference month」.
 *  ★★★ **엠바고 예외다.** 까닭·경계는 `scripts/dump_macro_core.py::cpi_snapshot_block` 머리
 *    한 곳에 있다(여기 베껴 적지 않는다 — 두 자리에 적은 까닭은 한 자리가 낡는다).
 *    되감는 소비자(백테스트·신호)는 **여전히 못 쓴다**: `lib/registry.json` 의
 *    `ecos-901Y009` 가 `used: false` 다.
 *  ⚠ 둘째 원천(OECD 빈티지)보다 **먼저** 본다 — ECOS 가 한 달 빠르다(실측 2026-11-26:
 *    ECOS 2026-10 2.82% ↔ OECD 2026-09 2.88%). 비면 OECD 로 떨어진다. */
const SNAP_ECOS = new Set(['cpi:kr'])

/** 둘째 원천으로 메우는 칸 — `(줄, 열, macro_econ 의 열 자)`. 그 칸은 as-of 를 보인다. */
const SNAP_ALT: Record<string, string> = {
  'cpi:kr': 'cpi',
  'unemp:gb': 'unemp',
}

/** 박자별 「한 공표 주기」 — 이보다 낡으면 칸이 제 as-of 를 보인다(월간 지표는 45일). */
const CYCLE_DAYS = 45

export default function MacroPolicyPage() {
  const b = readMacroBbg() as unknown as GlobalBbg | null
  const core = readMacroCore() as unknown as GlobalCore | null
  const econ = readMacroEcon()

  if (!b?.policy?.rows?.length) {
    return (
      <Panel id="macro.policy" title="GLOBAL › Policy & Macro" status="empty">
        <Absent
          kind="source-down"
          what="거시 한눈 · 시장 반영 · 정책 경로 · 정책금리"
          source={MACRO_BBG_SOURCE}
        />
      </Panel>
    )
  }

  const today = b.today
  const ageDays = (d: string | null | undefined): number | null => {
    if (!d || d.length < 10) return null
    const a = Date.parse(`${today}T00:00:00Z`)
    const c = Date.parse(`${d}T00:00:00Z`)
    if (Number.isNaN(a) || Number.isNaN(c)) return null
    return Math.round((a - c) / 86_400_000)
  }
  const absentOf = (id: string) => b.absent.find((x) => x.id === id)?.reason ?? null

  /* ── Macro Snapshot ───────────────────────────────────────────────────── */
  const indById = new Map(b.indicators.common.map((r) => [r.id, r]))
  const econRow = new Map((econ?.rows ?? []).map((r) => [r.id, r]))
  const snapAll: SnapRowView[] = SNAP_ROWS.map((spec) => {
    const src = indById.get(spec.id)
    const cells: SnapCellView[] = SNAP_COLS.map((col) => {
      const c = src?.cells.find((x) => x.region === col.region) ?? null
      if (c?.now != null) {
        const age = ageDays(c.asof)
        return {
          key: `${spec.id}:${col.region}`,
          valueText: level(c.now, spec.digits),
          chg: c.chg,
          //   ★ 둘째 원천도 아니고 한 주기 안이면 as-of 를 **안 적는다** — 칸마다 날짜를
          //     적으면 표가 날짜로 덮인다. 낡거나 원천이 다를 때만 적는다.
          asof: age != null && age > CYCLE_DAYS ? c.asof : null,
          tip:
            `${c.ticker ?? MISSING} · latest ${c.asof ?? MISSING}` +
            (c.prevDate ? ` · prior print ${c.prevDate} ${level(c.prev, spec.digits)}` : ''),
          missing: false,
        }
      }
      //   셋째 원천(ECOS 스냅샷) — **기준월을 반드시 보인다.**
      const snapKey = `${spec.id}:${col.region}`
      const ecosCell = SNAP_ECOS.has(snapKey) ? (core?.dash?.krCpiSnap ?? null) : null
      if (ecosCell?.ok && ecosCell.now != null && ecosCell.period) {
        return {
          key: snapKey,
          valueText: level(ecosCell.now, spec.digits),
          //   직전 공표가 **있다** — 지수의 한 달 전 전년동월비와의 차다(OECD 쪽은 없었다).
          chg: ecosCell.prev == null ? null : Number((ecosCell.now - ecosCell.prev).toFixed(2)),
          asof: ecosCell.period,
          tip:
            `ECOS ${ecosCell.statCode ?? '901Y009'} 총지수(2020=100) · 기준월 ${ecosCell.period} ` +
            `지수 ${level(ecosCell.index, 2)} 대 ${level(ecosCell.indexYearAgo, 2)}` +
            (ecosCell.prevPeriod ? ` · 직전 공표 ${ecosCell.prevPeriod} ${level(ecosCell.prev, spec.digits)}%` : '') +
            ' · 최신값 스냅샷 한 칸에만 쓰는 엠바고 예외다. 백테스트·신호는 이 통계를 안 쓴다.',
          missing: false,
        }
      }
      //   둘째 원천(OECD 빈티지)으로 메울 수 있는 칸 — **as-of 를 반드시 보인다.**
      const altCol = SNAP_ALT[`${spec.id}:${col.region}`]
      const alt = altCol ? econRow.get(col.econ)?.cells[altCol] : undefined
      if (alt?.v != null) {
        return {
          key: `${spec.id}:${col.region}`,
          valueText: level(alt.v, spec.digits),
          //   ⚠ 둘째 원천에는 「직전 공표」 칸이 없다 — 변화를 **지어내지 않는다**.
          chg: null,
          asof: alt.asof,
          tip: `Second source — ${alt.src}. The bbg series for this cell does not exist, so the prior-print change is not available.`,
          missing: false,
        }
      }
      return {
        key: `${spec.id}:${col.region}`,
        valueText: MISSING,
        chg: null,
        asof: null,
        tip:
          absentOf(`${col.econ}.${spec.id}`) ??
          (econ?.absent.find((g) => g.id === `${col.econ}.${spec.id}`)?.reason ??
            'No series for this cell in bbg_data.timeseries or oecd_vintage.'),
        missing: true,
      }
    })
    return {key: spec.id, label: spec.label, unit: spec.unit, tone: spec.tone, cells}
  })

  /*  ★★★ **다섯 나라가 다 찬 줄만 선다** [OWNER 2026-11-25 #8 「keep only indicators
      available for all five countries, no blank cells」].
      ⇒ 줄 이름을 **손으로 지우지 않는다.** 칸이 비었나를 **세어서** 거른다 — 그래야 덤프가
        그 계열을 받는 날 줄이 **저절로** 돌아온다(지운 이름은 아무도 다시 안 적는다).
      ⚠ 사라진 줄을 **조용히** 두지 않는다. 몇 줄이 왜 빠졌는지 머리줄이 적는다 —
        「다섯 줄이 둘이 됐다」를 다음 사람이 고장으로 읽지 않게.
      실측 2026-11-25: 빈 칸 셋 — Core CPI 한국 · Unemployment 일본 · Services PMI 한국.
        둘째 원천(`macro_econ` OECD 빈티지)에도 그 셋이 **없다**(`core` 한국 null ·
        `unemp` 일본 null · PMI 는 열 자체가 없다) ⇒ 메울 길이 없어 줄이 빠진다. */
  const full = snapAll.filter((r) => r.cells.every((c) => !c.missing))
  const dropped = snapAll
    .filter((r) => r.cells.some((c) => c.missing))
    .map((r) => `${r.label} (${r.cells.filter((c) => c.missing).map((c) => c.key.split(':')[1]?.toUpperCase()).join('·')})`)
  const snap: SnapRowView[] = full

  /* ── Market Pricing ───────────────────────────────────────────────────── */
  const fed = b.fed
  const nx = fed.next
  const pricing: PricingRowView[] = []
  /*  ★★★ **Fed 는 회의별 표가 든다** [OWNER 2026-11-26 B1] — 사슬은 `_fedPath.ts`.
      ⛔ **뺀 줄 넷**: `fed-next`(가장 가까운 회의 한 줄) · `Fed FF +3M/+6M/+12M`.
        회의별 표가 같은 수를 **회의마다** 적으므로 테너 줄은 중복이고, 중복은 한쪽이
        반드시 낡는다. 넓은 창에서 FF 달을 더 세우던 `extraFf` 도 같이 갔다.
      ⚠ 그래서 `fed.strip` 의 `outOfStrip`·`rollNote`(롤이 낀 창을 비우는 자)를 읽는 곳이
        이 화면에서 **없어졌다** — 그 열은 덤프에 남아 있고 회의별 표는 **스트립 안인지만**
        본다(`inStrip`). 회의 달 계약이 FF1~FF12 밖이면 날짜만 세우고 수는 안 적는다. */
  const meetings = fedMeetingRows(
    fed.strip.map((s) => ({month: s.month, implied: s.implied, d1w: s.d1w ?? null})),
    fed.effr,
  )
  const check = fedPathSelfCheck(
    fed.strip.map((s) => ({month: s.month, implied: s.implied, d1w: s.d1w ?? null})),
    fed.effr,
    nx ? {meeting: nx.meeting, after: nx.after, deltaBp: nx.deltaBp} : null,
  )
  /*  ★★★ **회의 없는 달의 잔차** — 2026-12-01 까지 이 자가 **죽은 코드**였다(아무도 안
      불렀다). 이 사슬의 가장 큰 위험이 「목록에 없는 회의에서 시장이 움직이는 것」이다.
      ⚠ **이 글의 앞 판은 2026-12-08 이후로 거짓이었다** — 「`solve()` 가 `pre` 를 안 옮기고
        `continue` 하므로 건너뛴 달도 `inStrip: true` 로 평범하게 선다」라 적고 있었는데,
        그 날 `_fedPath.ts:131` 이 **`pre = null` 로 사슬을 끊게** 바뀌었다. 지금은 빈 달
        **뒤의 회의가 `inStrip: false`** 로 서고 수를 하나도 안 적는다 ⇒ 그 구멍은 「조용히」가
        아니라 **눈에 보이게** 빈다. 고친 사람이 이 주석을 안 고쳐서 하루 동안 거짓이었다
        (evaluator 2026-12-09 가 집었다 · 「글이 코드보다 낡으면 다음 사람이 글을 믿는다」).
      ★ 그래도 이 검산은 **여전히 필요하다** — 끊기는 것은 `implied` 가 없을 때뿐이고,
        「계약은 있는데 그 달에 회의가 숨어 있는」 경우는 사슬이 **멀쩡히 선 채로** 틀린다.
        그것을 잡는 자가 이 잔차다.
      검산은 간단하다: 회의가 없는 달은 **그 달 계약 = 사슬 수준**이어야 한다. 실측
      2026-12-01 최악 잔차 **0.00bp**(스트립이 2027-08 뒤로 평평해서다 — 평평하면 어떤
      가설도 통과한다. 그래서 수를 **적어 두고** 다음 사람이 보게 한다).
      ⚠ 2027-10 회의는 **일부러 목록에 없다**(`_fedPath.ts` 머리말 · 정책 결정이 없는
        회의). 그 달 잔차가 커지면 그 전제가 깨진 것이고 **이 줄이 먼저 말한다.** */
  const gaps = noMeetingChecks(
    fed.strip.map((s) => ({month: s.month, implied: s.implied, d1w: s.d1w ?? null})),
    fed.effr,
  )
  const worstGap = gaps.reduce<number>((m, g) => (Math.abs(g.residBp) > Math.abs(m) ? g.residBp : m), 0)

  /*  ★ 덤프와 어긋나면 **줄을 안 준다** — 틀린 수를 내는 것보다 안 내는 쪽이다. */
  const meetingRows = check.ok ? meetings : []
  const meetingNote = check.ok
    ? `FOMC ${meetings.length} meetings from the 2026-11-12 Fed release · chained from EFFR ` +
      `${level(fed.effr, 3)}: each meeting's pre-rate is the previous meeting's post-rate · ` +
      `${D1W_SOURCE} · self-check: ${check.why} · ` +
      `회의 없는 달 ${gaps.length}개의 최악 잔차 ${worstGap >= 0 ? '+' : ''}${level(worstGap, 2)}bp`
    : `회의별 가격을 표시하지 못한다. ${check.why}`

  for (const sw of b.bok.swaps) {
    pricing.push({
      key: `bok-${sw.tenor}`,
      label: `BOK CD swap ${sw.tenor}`,
      group: 'BOK',
      lastText: level(sw.now, 3),
      vsPolicy: sw.spreadBp,
      d1: sw.d1,
      d1m: sw.d1m,
      pct: sw.pct ?? null,
      asof: sw.asof,
      tip: `${sw.id} · spread to the BOK base rate ${level(b.bok.base.now, 2)}% — a spread, not a probability.`,
    })
  }

  const pair = core?.transmission?.pair ?? null
  const acm = new Map((pair?.rows ?? []).map((r) => [r.id, r]))
  const DECOMP: {key: string; id: string; label: string}[] = [
    {key: 'acm-rny', id: 'us10rny', label: '미 10Y 기대경로'},
    {key: 'acm-tp', id: 'us10tp', label: '미 10Y 기간프리미엄'},
  ]
  for (const d of DECOMP) {
    const r = acm.get(d.id)
    if (!r) continue
    pricing.push({
      key: d.key,
      label: d.label,
      group: 'US 10Y decomposition',
      lastText: level(r.now, 3),
      vsPolicy: null,
      d1: r.d1,
      d1m: r.d1m ?? null,
      pct: r.pct ?? null,
      asof: pair?.asof ?? null,
      tip: `NY Fed ACM decomposition. As of ${pair?.asof ?? MISSING} — one business day behind the market curve, structurally (the D observation arrives on D+2 KST).`,
    })
  }
  const be10 = b.bei.rows.find((r) => r.id === 'USGGBE10 Index')
  if (be10) {
    pricing.push({
      key: 'bei-10y',
      label: '미 10Y 기대인플레',
      group: 'US 10Y decomposition',
      lastText: level(be10.now, 3),
      vsPolicy: null,
      d1: be10.d1,
      d1m: be10.d1m,
      pct: be10.pct ?? null,
      asof: be10.asof,
      tip: `${be10.id} · nominal minus inflation-linked. As of ${be10.asof ?? MISSING}.`,
    })
  }

  /* ── Policy Rates ─────────────────────────────────────────────────────── */
  const NAME: Record<string, string> = {US: 'Fed', KR: 'BOK', EU: 'ECB', JP: 'BOJ', GB: 'BOE'}
  const ORDER = ['US', 'KR', 'EU', 'JP', 'GB']
  const banks: BankRowView[] = ORDER.map((cc) => {
    const r = b.policy.rows.find((x) => x.cc === cc)
    if (!r) return null
    return {
      id: r.id,
      cc,
      label: NAME[cc] ?? cc,
      currentText: level(r.now, 2),
      lastMove: r.lastMove,
      lastMoveAt: r.changedAt,
      ytdBp: r.ytdBp,
      tip:
        `${r.id} · as of ${r.asof ?? MISSING}. YTD measured from ${r.ytdFrom ?? MISSING}.` +
        (r.note ? ` ${r.note}` : ''),
    }
  }).filter((x) => !!x)

  /* ── Policy Path ──────────────────────────────────────────────────────── */
  const pp = b.policyPath
  const path = {
    dates: pp.dates,
    banks: pp.banks.map((x) => ({
      id: x.id,
      label: NAME[x.cc ?? ''] ?? x.label,
      values: x.values,
    })),
    implied: pp.implied
      ? {id: pp.implied.id, label: '선물 반영', values: pp.implied.values}
      : null,
    note: pp.note,
    firstFuture: pp.firstFuture,
  }

  const polSrc = pickSources(b.sources, ['bbg_policy', 'bbg_ff', 'bbg_ind'])
  const stale = stalest(polSrc)

  return (
    <PolicyTab
      snap={snap}
      snapCols={SNAP_COLS.map((c) => c.label)}
      pricing={pricing}
      meetings={meetingRows}
      meetingNote={meetingNote}
      banks={banks}
      path={path}
      /*  ★ 머리줄은 **센 것만** 적는다 [OWNER 2026-11-26 B2 「delete the sentence from the
          header into the tooltip」]. 빠진 줄의 목록은 길어서(실측 93자) 머리줄을 두 줄로
          접었다 — 사실을 지우는 것이 아니라 **ⓘ 로 옮긴다**(`snapDropped`). */
      snapSource={badge(stale, `줄 ${snap.length} × 지역 ${SNAP_COLS.length}`)}
      snapDropped={
        dropped.length === 0
          ? ''
          : `줄 ${dropped.length}개를 뺐다. 다섯 나라가 다 차지 않는다: ${dropped.join(', ')}.`
      }
      /*  ★ 원천 이름을 적는다 [OWNER 2026-11-25 #9 「Label the source "FF futures implied"」].
          ⚠ **「FOMC calendar ends 2026-12-09, so only that one meeting is priced」를 지웠다**
            [OWNER 2026-11-26 B1] — 이제 결정일 여덟을 가격한다. 달력이 **창고가 아니라
            보도자료**에서 오는 사실과, 스트립 밖 회의는 수를 안 적는다는 사실을 적는다. */
      pricingSource={badge(
        stale,
        `${fed.asof ?? MISSING} 기준 · Fed: FF 선물이 보는 금리(FF1~FF12)를 회의마다 한 줄로 ` +
          `이어 풀었다 · 회의 날짜는 2026-11-12 연준 보도자료에서 온다(DB 달력은 아직 ` +
          `${fed.calendarUntil ?? MISSING} 에서 끝난다) · FF12 밖 회의는 '-'이고 수를 지어내지 ` +
          '않는다 · 확률은 Raven 의 셈이고 자는 CME FedWatch 다',
      )}
      pathSource={badge(stale, `점 ${pp.dates.length} · 점선 = FF 선물이 보는 Fed 경로`)}
      bankSource={badge(stale, `중앙은행 ${banks.length} · YTD 는 작년 마지막 공표 대비`)}
      fedLimit={fed.limits[0] ?? ''}
      bokAbsent={absentOf('bok-probability') ?? ''}
      pathNote={pp.note}
    />
  )
}
