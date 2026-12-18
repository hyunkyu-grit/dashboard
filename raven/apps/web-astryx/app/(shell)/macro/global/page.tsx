/*  ⚠ 분위는 **곁열 `pct`** 다 — `range1y` 안이 아니다. 홈의 `Global Yields` 가
    같은 칸을 읽는다(`lib/home.ts::Range1yCell`). 까닭·실측은
    `apps/web/scripts/dump_macro_bbg.py::r1y`. */
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, bp as bpText, level} from '@/lib/format'
import {GOOD, MACRO_BBG_SOURCE, badge, pickSources, readMacroBbg, stalest} from '@/app/(shell)/macro/_data'
import type {GlobalBbg} from '../_dump'
import {type CurveCountry, type RateRowView, RatesTab} from './RatesTab'

/* GLOBAL › **Rates** — 한 화면에 「세계 금리가 어디에 있고 어디서 왔나」.
 *
 * ★★★ 이 화면은 **덤프의 열을 글자로 바꾸는 일만** 한다. 창 넷(1D·1W·1M·YTD) · 1년 범위
 *   자리 · 스프레드 · 3년 이력은 전부 `dump_macro_bbg.py` 가 센다(2단계). 화면이 세면
 *   같은 물음의 수가 두 자리에서 갈린다 — 이 리포가 되풀이해 앓은 병이다.
 *
 * ★★ **열여덟 줄 · 묶음 여섯** [OWNER]. 옛 `macro/global`(나라 고르개 + 커브 + 단면 +
 *   전일 행렬 + 스왑 기간구조 다섯 판)과 `macro/moves` 를 대신한다. 뺀 판과 그 까닭은
 *   `docs/RULE_CHANGES.md` 2026-11-23 항목에 적었다.
 *
 * ⚠ **기준일이 줄마다 다르다.** 미국·한국은 bbg(11-20) · 일본은 재무성 · 영국은 영란은행 ·
 *   유로존은 ECB 로 **하루 늦다**(11-19). 줄마다 뒤처진 날짜를 꼬리로 적고, 스프레드는
 *   **두 다리가 같이 가진 날**에서만 센다(덤프가 그렇게 센다).
 * ⚠ 유로존은 **ECB 유로지역 AAA** 다 — 분트가 아니다 [OWNER D1]. 이름을 `EZ` 로 적는다.
 * ⚠ 영국은 **영란은행 제로쿠폰 현물**이다 [OWNER D2]. `GUKG*` 와 10Y 에서 6.5bp 다르다.
 */

export const dynamic = 'force-dynamic'

/** 표의 줄 차례와 묶음 — **글자까지** 오너 명세 그대로. */
/*  `wide` — **넓은 창에서만 서는 줄** [OWNER 2026-11-24]. 1920 에서 남던 빈자리를 메우려고
    더한 둘이고, 좁은 창에서는 자리가 없어 안 세운다. 자료는 둘 다 `CURVES` 축에 원래
    있었다 — 덤프가 안 싣고 있었을 뿐이다. */
const ROWS: {id: string; group: string; wide?: true}[] = [
  {id: 'us-2y', group: 'United States'},
  {id: 'us-3y', group: 'United States', wide: true},
  {id: 'us-5y', group: 'United States'},
  {id: 'us-10y', group: 'United States'},
  {id: 'us-30y', group: 'United States'},
  {id: 'us-10y-2y', group: 'United States'},
  {id: 'ez-2y', group: 'Eurozone'},
  {id: 'ez-10y', group: 'Eurozone'},
  {id: 'jp-2y', group: 'Japan'},
  {id: 'jp-10y', group: 'Japan'},
  {id: 'uk-2y', group: 'United Kingdom'},
  {id: 'uk-10y', group: 'United Kingdom'},
  {id: 'kr-2y', group: 'Korea'},
  {id: 'kr-3y', group: 'Korea'},
  {id: 'kr-5y', group: 'Korea', wide: true},
  {id: 'kr-10y', group: 'Korea'},
  {id: 'kr-10y-3y', group: 'Korea'},
  {id: 'us-kr-2y', group: 'vs Korea'},
  {id: 'us-kr-10y', group: 'vs Korea'},
  {id: 'jp-kr-10y', group: 'vs Korea'},
]
const GROUP_ORDER = ['United States', 'Eurozone', 'Japan', 'United Kingdom', 'Korea', 'vs Korea']

/** 「Yield Curve」 가 고르는 나라 — 덤프의 줄 자 → 보이는 이름. 유로존은 `EZ` 다. */
const CURVE_PICK: {id: string; label: string}[] = [
  {id: 'us', label: 'US'},
  {id: 'de', label: 'EZ'},
  {id: 'jp', label: 'JP'},
  {id: 'gb', label: 'UK'},
  {id: 'kr', label: 'KR'},
]

export default function MacroRatesPage() {
  /*  ★ 타입을 **읽는 자리 한 곳**에서 좁힌다 — 까닭은 `../_dump.ts` 머리말.
      정본 타입(`apps/web/lib/macro.ts`)은 이 레인이 못 고치는 파일이다. */
  const b = readMacroBbg() as unknown as GlobalBbg | null

  if (!b?.chart?.rows?.length) {
    return (
      <Panel id="macro.rates" title="GLOBAL › Rates" status="empty">
        <Absent
          kind="source-down"
          what="금리 · 그림 · 수익률곡선"
          source={MACRO_BBG_SOURCE}
        />
      </Panel>
    )
  }

  const byId = new Map(b.chart.rows.map((r) => [r.id, r]))
  /*  가장 새 기준일 — 이보다 뒤처진 줄은 꼬리에 제 날짜를 적는다. */
  const newest = b.chart.rows.reduce<string>((m, r) => (r.asof && r.asof > m ? r.asof : m), '')

  const origins = b.curves.origins
  const rows: RateRowView[] = []
  for (const spec of ROWS) {
    const r = byId.get(spec.id)
    if (!r) continue
    const spread = r.unit === 'bp'
    rows.push({
      id: r.id,
      label: r.label,
      group: spec.group,
      wide: spec.wide ?? false,
      unit: r.unit,
      //   수준 글자 — 금리는 `rate()`(3자리) · 스프레드는 `bp()`(1자리). 서식기는 한 벌이다.
      lastText: r.now == null ? MISSING : spread ? bpText(r.now) : level(r.now, 3),
      d1: r.d1,
      d1w: r.d1w,
      d1m: r.d1m,
      ytd: r.ytd,
      pct: r.pct ?? null,
      asof: r.asof,
      staleAt: r.asof && r.asof !== newest ? r.asof : null,
      tip:
        `1D ${r.from.d1 ?? MISSING} · 1W ${r.from.d1w ?? MISSING} · ` +
        `1M ${r.from.d1m ?? MISSING} · YTD ${r.from.ytd ?? MISSING} — ` +
        (spread
        ? `Spread, computed on the last date both legs share (${r.asof ?? MISSING}, ` +
          /*  ⚠ **못 잰 겹친 날 수는 0 이 아니다.** `0 shared days` 는 「두 다리가 하루도
              겹치지 않았다」라는 **참인 사실**로 읽히고, 그건 그 스프레드를 아예 믿지
              말라는 말이다. 안 잰 것은 빈칸으로 둔다 [OWNER 2026-12-08]. */
          `${r.sharedDays ?? MISSING} shared days). Legs: ${r.legA?.id ?? MISSING} ` +
          `(${r.legA?.src ?? MISSING}, ${r.legA?.asof ?? MISSING}) minus ` +
          `${r.legB?.id ?? MISSING} (${r.legB?.src ?? MISSING}, ${r.legB?.asof ?? MISSING}).`
        : `${r.ticker ?? MISSING} · ${origins[r.src ?? '']?.label ?? r.src ?? MISSING} — ` +
          `${origins[r.src ?? '']?.what ?? ''} As of ${r.asof ?? MISSING}.`),
      //   ★ 금리는 내리면 좋다(`GOOD.rate`) · **스프레드와 그 변화는 색이 없다** [OWNER].
      good: spread ? 'none' : GOOD.rate,
    })
  }

  /*  그림의 계열 — 범례 글자를 **서버가** 짓는다(`changeBp` 는 덤프의 수다). */
  const series = b.chart.rows.map((r) => ({
    id: r.id,
    label: r.label,
    unit: r.unit,
    axis: r.axis,
    values: r.values,
    base: r.base,
    lastText: r.now == null ? MISSING : r.unit === 'bp' ? bpText(r.now) : level(r.now, 3),
    changeText: Object.fromEntries(
      Object.entries(r.changeBp).map(([k, v]) => [k, v == null ? MISSING : bpText(v)]),
    ),
  }))

  /*  「Yield Curve」 — Today · Prior day · 1M ago 는 **덤프의 수준**이다(`prior`·`m1`).
      화면이 `level − d1/100` 으로 되짚지 않는다. 못 받은 테너는 `null` 이고 건너뛴다. */
  const axis = b.curves.axis
  const countries: CurveCountry[] = []
  for (const p of CURVE_PICK) {
    const row = b.curves.matrix.find((m) => m.id === p.id)
    if (!row) continue
    const at = (t: string) => row.cells.find((c) => c.tenor === t) ?? null
    countries.push({
      id: p.id,
      label: p.label,
      asof: row.asof,
      today: axis.map((t) => at(t)?.level ?? null),
      prior: axis.map((t) => at(t)?.prior ?? null),
      m1: axis.map((t) => at(t)?.m1 ?? null),
      priorFrom: at('10Y')?.d1From ?? null,
      m1From: at('10Y')?.m1From ?? null,
    })
  }

  const src = pickSources(b.sources, ['bbg_curves', 'xc_mof_jgb', 'xc_boe_glc', 'xc_ecb'])
  const stale = stalest(src)

  return (
    <RatesTab
      rows={rows}
      chart={{dates: b.chart.dates, cuts: b.chart.cuts, series}}
      curve={{axis, countries}}
      groupOrder={GROUP_ORDER}
      source={badge(stale, `계열 ${rows.length} · 한 줄에 한 원천`)}
      chartSource={badge(stale, `관측 ${b.chart.dates.length} · 날짜 합집합 축`)}
      curveSource={badge(stale, `테너 ${axis.length} · 못 받은 테너는 건너뛴다`)}
      crossNote={b.curves.crossNote}
      spreadNote={b.spreads.note}
    />
  )
}
