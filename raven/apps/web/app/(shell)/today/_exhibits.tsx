import { FitChart, type FitBar, type FitMark, type FitSeries } from '@/components/charts/FitChart'
import { curveBarTitle, freshness, windowText } from './_data'
import {
  type BriefIntraday,
  type DailyBlock,
  type DailySeries,
  type ScoreRow,
} from './_data'
import { MISSING } from '@/lib/format'

/* 브리핑 두 판의 **전시물 여섯** — 자료를 그림 부품에 붙이는 자리.
 *
 * 부품(`FitChart`)은 생김새만 알고, 여기서 **무엇을 그릴지**를 고른다. 두 일을 한 파일에
 * 두면 그림 여섯이 저마다 다른 축·다른 단위로 서게 된다(이 리포가 `grid.left` 로 겪은 병).
 *
 * ── 그림 여섯과 자료 (실측 2026-11-04) ───────────────────────────────────────
 *   장마감 ① 국채선물 3Y·10Y 장중 bp  ← `brief_intraday.tenors`  **살아 있다**
 *   장마감 ② 국고 1/3/5/10Y 변화 막대 ← 점수판의 국고 네 줄
 *   장마감 ③ 달러원·KOSPI 20영업일 %  ← `brief_intraday.daily`   [OWNER 갈아탐]
 *   장전  ① UST 2Y·10Y·30Y + 나스닥   ← `brief_intraday.daily`
 *   장전  ② UST 2s10s + 나스닥         ← 같은 블록에서 **파생**   [OWNER 갈아탐]
 *   장전  ③ 테너별 UST 변화 막대       ← 같은 블록의 전일 대비
 *
 * ★ **원천이 죽은 둘을 오너가 갈아탔다.** [OWNER 2026-11-04] 「살아 있는 일별로 갈아탄다」 —
 *   장중 달러원(`krw_intra` 2026-04-03 멈춤) · KOSPI 장중(창고에 없음) · 장중 UST
 *   (`ust_intra` 2026-02-13 멈춤) · 나스닥 장중(창고에 없음). 넷 다 **일별은 살아 있다.**
 */

/* ── 눈금 고르기 ─────────────────────────────────────────────────────────── */

/** x 눈금을 **고르게** 넷 — 처음·끝은 늘 넣는다. 자리순 축이라 칸이 고르다. */
function pickTicks(labels: readonly string[], want = 4): { i: number; text: string }[] {
  const n = labels.length
  if (n === 0) return []
  if (n <= want) return labels.map((text, i) => ({ i, text }))
  const out: { i: number; text: string }[] = []
  for (let k = 0; k < want; k++) {
    const i = Math.round((k * (n - 1)) / (want - 1))
    const text = labels[i]
    if (text !== undefined && !out.some((o) => o.i === i)) out.push({ i, text })
  }
  return out
}

/** `2026-11-03` → `11-03`. 하루 격자에서는 연도가 네 번 반복될 뿐이다. */
function mmdd(d: string): string {
  return d.slice(5)
}

function sid(block: DailyBlock | null, id: string): DailySeries | null {
  return block?.series.find((s) => s.id === id) ?? null
}

/* ── 장마감 ① 국채선물 장중 ───────────────────────────────────────────────── */

/**
 * 시각 눈금 — 장중 1분 격자에서 **정시**를 집는다.
 *
 * ⚠ 자리순 축이라 「09:00 이 몇 번째 점인가」를 자료에서 찾아야 한다. 격자가 고르다고
 *   `i = 분 차` 로 셈하면 격자가 한 번이라도 어긋난 날 눈금이 밀린다.
 */
function clockTicks(times: readonly string[], want: readonly string[]): { i: number; text: string }[] {
  const out: { i: number; text: string }[] = []
  for (const w of want) {
    const i = times.indexOf(w)
    if (i >= 0) out.push({ i, text: w })
  }
  return out
}

/** A~D 는 **셈한 구간**이다 — 서술이 아니다. 아래 `closeFlowSegments` 와 같은 자를 쓴다. */
const CLOSE_MARKS = ['09:00', '11:00', '13:00', '15:00'] as const

export function CloseFuturesChart({ data }: { data: BriefIntraday | null }) {
  const tenors = data?.tenors ?? []
  const times = tenors[0]?.points.map((p) => p.t) ?? []
  const unit = tenors[0]?.unit ?? 'bp'
  const series: FitSeries[] = tenors.map((t) => ({
    id: t.id === '3Y' ? 'ktb-fut-3y' : 'ktb-fut-10y',
    label: t.label,
    values: t.points.map((p) => (unit === 'bp' ? p.bp : p.dPx)),
    focus: t.id === '10Y',
  }))
  const marks: FitMark[] = CLOSE_MARKS.flatMap((m) => {
    const i = times.indexOf(m)
    return i >= 0 ? [{ i, letter: String.fromCharCode(65 + CLOSE_MARKS.indexOf(m)) }] : []
  })
  const win = windowText({
    label: `${data?.anchor ?? '09:00'}~${tenors[0]?.lastT ?? data?.sessionClose ?? '15:45'}`,
    basis: unit === 'bp' ? '09:00 대비 bp' : '09:00 대비 가격점',
  })
  const fresh = data?.asof
    ? freshness('ktbFutures', data.today, `${data.asof} ${tenors[0]?.lastT ?? '15:45'}`)
    : null
  const slope = tenors[0]?.slope
  return (
    <FitChart
      title={`국채선물 장중 · ${win.subtitle}`}
      source={data?.asof ? `infomax 1분 · ${data.asof}` : MISSING}
      series={series}
      left={{ unit, digits: 1 }}
      xTicks={clockTicks(times, ['09:00', '11:00', '13:00', '15:00', tenors[0]?.lastT ?? '15:45'])}
      xLabels={[...times]}
      marks={marks}
      stale={fresh?.stale ? { lastAt: fresh.lastAt, label: fresh.label ?? '' } : null}
      note={
        slope
          ? `${win.note} · 가격→bp 환산 ${Math.abs(1 / slope.bpPerPoint).toFixed(4)}점/bp (R² ${slope.r2.toFixed(4)} · 최악 잔차 ${slope.worstResidBp.toFixed(2)}bp, 매 수행 재측정)`
          : `${win.note} · 내재금리 환산 못 함 — 가격점으로 그린다`
      }
    />
  )
}

/* ── 장마감 ② 국고 변화 막대 ──────────────────────────────────────────────── */

export function CloseCurveBars({ rows }: { rows: readonly ScoreRow[] }) {
  const govt = rows.filter((r) => r.group === '국고')
  const bars: FitBar[] = govt.map((r) => ({
    label: r.label.replace('국고 ', ''),
    value: r.delta,
    good: r.good,
  }))
  //   제목을 **짓는다** — 명세의 「never free text」.
  const title =
    curveBarTitle('국고 전일 대비', bars.map((b) => ({ label: b.label, value: b.value }))) ??
    '국고 전일 대비'
  const asofs = [...new Set(govt.map((r) => r.asof).filter(Boolean))]
  return (
    <FitChart
      title={title}
      source={asofs.length ? `curve_hist · ${asofs.join(' · ')}` : MISSING}
      bars={bars}
      left={{ unit: 'bp', digits: 1 }}
      note="전일 종가 대비 bp · 내리면 강세(초록)"
    />
  )
}

/* ── 장마감 ③ 달러원·KOSPI 20영업일 ──────────────────────────────────────── */

export function CloseMarketChart({ data }: { data: BriefIntraday | null }) {
  const block = data?.daily ?? null
  const krw = sid(block, 'usdkrw')
  const kospi = sid(block, 'kospi')
  const series: FitSeries[] = []
  if (krw) series.push({ id: 'usdkrw', label: krw.label, values: krw.values })
  if (kospi) series.push({ id: 'kospi', label: kospi.label, axis: 'R', values: kospi.values })
  const win = windowText({
    label: `${block?.sessions ?? 0}영업일`,
    basis: '시작점 대비 %',
  })
  const asof = krw?.asof ?? kospi?.asof ?? null
  const fresh = asof && data ? freshness('ktb', data.today, asof) : null
  return (
    <FitChart
      title={`달러원 · KOSPI — ${win.subtitle}`}
      source={asof ? `bbg_data · ${asof}` : MISSING}
      series={series}
      left={{ unit: '%', digits: 1 }}
      right={{ unit: '%', digits: 1 }}
      xTicks={pickTicks((block?.dates ?? []).map(mmdd))}
      xLabels={block?.dates ?? []}
      stale={fresh?.stale ? { lastAt: fresh.lastAt, label: fresh.label ?? '' } : null}
      note={`${win.note} · 장중 원천이 멈춰(달러원 2026-04-03 · KOSPI 미수집) 일별로 세운다`}
    />
  )
}

/* ── 장전 ① UST 수준 + 나스닥 ─────────────────────────────────────────────── */

export function PreYieldChart({ data }: { data: BriefIntraday | null }) {
  const block = data?.daily ?? null
  const ids = ['ust-2y', 'ust-10y', 'ust-30y'] as const
  const series: FitSeries[] = []
  for (const id of ids) {
    const s = sid(block, id)
    if (s) series.push({ id, label: s.label, values: s.values, focus: id === 'ust-10y' })
  }
  const nq = sid(block, 'nasdaq')
  if (nq) series.push({ id: 'nasdaq', label: nq.label, axis: 'R', values: nq.values })
  const win = windowText({ label: `${block?.sessions ?? 0}영업일`, basis: '시작점 대비' })
  const asof = sid(block, 'ust-10y')?.asof ?? null
  const fresh = asof && data ? freshness('us', data.today, asof) : null
  return (
    <FitChart
      title={`미국 금리 · 나스닥 — ${win.subtitle}`}
      source={asof ? `bbg_data · ${asof}` : MISSING}
      series={series}
      /* 금리는 **bp**(왼쪽) · 나스닥은 **%**(오른쪽). 명세의 두 축이 이 자리다. */
      left={{ unit: 'bp', digits: 0 }}
      right={{ unit: '%', digits: 1 }}
      xTicks={pickTicks((block?.dates ?? []).map(mmdd))}
      xLabels={block?.dates ?? []}
      stale={fresh?.stale ? { lastAt: fresh.lastAt, label: fresh.label ?? '' } : null}
      note={`${win.note} · 금리 bp(왼쪽) · 나스닥 %(오른쪽)`}
    />
  )
}

/* ── 장전 ② UST 2s10s 기울기 + 나스닥 ─────────────────────────────────────── */

/**
 * ★ **명세의 「장중 UST 10Y vs 나스닥」을 갈아탄 자리.**
 *
 * 오너가 「살아 있는 일별로 갈아탄다」고 정했는데, 일별 10Y 는 ①에 이미 서 있다 — 같은 선을
 * 두 번 그리면 그림 하나가 공짜로 버려진다. 그래서 **같은 블록에서 파생되는 다른 자름**을
 * 세운다: **2s10s 기울기**. 금리 트레이더가 수준 다음으로 읽는 수이고, 새 원천이 0개다.
 * ⇒ 명세를 그대로는 못 따랐으므로 보고에 적는다.
 */
export function PreSlopeChart({ data }: { data: BriefIntraday | null }) {
  const block = data?.daily ?? null
  const two = sid(block, 'ust-2y')
  const ten = sid(block, 'ust-10y')
  const nq = sid(block, 'nasdaq')
  //   기울기의 **창 안 변화**는 두 bp 변화의 차다 — 수준 차가 아니다(수준은 창 시작에서 0).
  const slope =
    two && ten
      ? ten.values.map((v, i) => {
          const a = two.values[i]
          return v == null || a == null ? null : Math.round((v - a) * 100) / 100
        })
      : []
  const series: FitSeries[] = []
  if (slope.length) series.push({ id: 'ust-10y', label: 'UST 2s10s', values: slope, focus: true })
  if (nq) series.push({ id: 'nasdaq', label: nq.label, axis: 'R', values: nq.values })
  const win = windowText({ label: `${block?.sessions ?? 0}영업일`, basis: '시작점 대비' })
  const asof = ten?.asof ?? null
  const fresh = asof && data ? freshness('us', data.today, asof) : null
  const lvl =
    ten?.last != null && two?.last != null
      ? `지금 ${((ten.last - two.last) * 100).toFixed(1)}bp`
      : MISSING
  return (
    <FitChart
      title={`UST 2s10s 기울기 — ${win.subtitle}`}
      source={asof ? `bbg_data · ${asof}` : MISSING}
      series={series}
      left={{ unit: 'bp', digits: 0 }}
      right={{ unit: '%', digits: 1 }}
      xTicks={pickTicks((block?.dates ?? []).map(mmdd))}
      xLabels={block?.dates ?? []}
      stale={fresh?.stale ? { lastAt: fresh.lastAt, label: fresh.label ?? '' } : null}
      note={`${win.note} · ${lvl} · 장중 원천이 멈춰(2026-02-13) 일별 기울기로 세운다`}
    />
  )
}

/* ── 장전 ③ 테너별 UST 변화 막대 ──────────────────────────────────────────── */

export function PreTenorBars({ data }: { data: BriefIntraday | null }) {
  const block = data?.daily ?? null
  const bars: FitBar[] = (['ust-2y', 'ust-10y', 'ust-30y'] as const).flatMap((id) => {
    const s = sid(block, id)
    return s ? [{ label: s.label.replace('UST ', ''), value: s.chg1d, good: 'down' as const }] : []
  })
  const title = curveBarTitle('UST 전일 대비', bars) ?? 'UST 전일 대비'
  const asof = sid(block, 'ust-10y')?.asof ?? null
  return (
    <FitChart
      title={title}
      source={asof ? `bbg_data · ${asof}` : MISSING}
      bars={bars}
      left={{ unit: 'bp', digits: 1 }}
      note="전일 종가 대비 bp · 내리면 강세(초록)"
    />
  )
}

/* ── 장마감 시간대별 흐름 — **셈한다**, 서술하지 않는다 ───────────────────── */

/**
 * ★★★ **장마감 판에는 시각이 박힌 서술이 없다.**
 *
 * 명세는 「시간대별 흐름 (A-D)」를 두 판 다 요구한다. 장전 판은 `imx-brief` 의 아침 글에
 * 시각이 있어서 되는데, 장마감 판의 서술(`lib/today.ts::closeLine`·`closeTone`)에는
 * **시각이 없다** — 그건 종가 하나로 짓는 문장이다.
 *
 * 지어내지 않는 길: **선물 장중 경로를 구간으로 잘라 «잰다».** 「09:00~11:00 −1.2bp」는
 * 서술이 아니라 측정이고, 그림의 A~D 자리와 **같은 자**를 쓴다. 그래서 글과 그림이
 * 어긋날 수가 없다.
 * ⇒ 명세가 말한 「흐름」을 글로 못 채우므로 **수로 채운다.** 보고에 적는다.
 */
export function closeFlowSegments(
  data: BriefIntraday | null,
): { letter: string; from: string; to: string; bp: number | null; unit: string }[] {
  const t = data?.tenors.find((x) => x.id === '10Y') ?? data?.tenors[0] ?? null
  if (!t) return []
  const at = new Map(t.points.map((p) => [p.t, p]))
  const edges = [...CLOSE_MARKS, t.lastT]
  const out: { letter: string; from: string; to: string; bp: number | null; unit: string }[] = []
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i]
    const b = edges[i + 1]
    if (a === undefined || b === undefined) continue
    const pa = at.get(a)
    const pb = at.get(b)
    const va = t.unit === 'bp' ? pa?.bp : pa?.dPx
    const vb = t.unit === 'bp' ? pb?.bp : pb?.dPx
    out.push({
      letter: String.fromCharCode(65 + i),
      from: a,
      to: b,
      bp: va == null || vb == null ? null : Math.round((vb - va) * 10) / 10,
      unit: t.unit,
    })
  }
  return out
}
