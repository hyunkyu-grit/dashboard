'use client'

/* 크레딧 탭 — 섹터 **여섯** × 테너 **여덟**.
 *
 * ★★★ **이 화면의 정본은 `/curve/spreads` 다** [OWNER 2026-12-01 15:15] 「`CURVE_Credit.dc.html`
 *   … **superseded** … the reference screen is `/curve/spreads`」 ⇒ 틀·폭·부품·알약을 거기서
 *   가져온다. **부품을 새로 짓지 않는다.**
 *
 * ── 2026-12-01 15:15 로 바뀐 것 ──────────────────────────────────────────────
 *  ⒜ **줄이 섹터·테너 하나다**(「은행채 3Y」) — 앞 판은 줄 이름이 테너뿐(`3Y`)이고 고르는
 *     단위가 **묶음**이었다(`pickId`). 이제 **줄마다 체크칸이 선다** [OWNER 15:15].
 *  ⒝ 열이 **셋**이다 — `수준 bp · Δ<기간> bp · 1Y 자리 %`. 앞 판의 `벌어짐·수준 %·평소` 는
 *     줄 말풍선으로 내렸다(스프레드 탭에 없는 열이다).
 *     ⛔ **3M C+R 열은 아예 없다** [OWNER 15:15] 「only if computable from data already
 *        loaded — otherwise **omit the column entirely, no placeholder**」. 이 화면이 읽는
 *        것은 `credit_curve` · 레거시 DTS · `curve_src` 셋이고 **CD 91D 가 그 안에 없다**
 *        (조달 다리가 `risk.json` 이다) ⇒ 못 센다 ⇒ **빈 열을 세우지 않았다.**
 *  ⒞ 걷힌 손잡이 **넷** — 「Sector Change 1W」 토네이도(2026-12-01 conform 이 지은 것) ·
 *     「캐피탈채 AA- Curve」 판 · `테너 3Y/전체` 알약 · `열 6/6` 단추 · `단면/시계열` 알약 ·
 *     `국고 대비 bp / 수준 %` 알약. 스프레드에 없는 것은 안 둔다.
 *  ⒟ 오른쪽 아래가 **행렬**이다(스프레드와 같은 `HeatTable` · 색 알약 셋은 부품이 든다) —
 *     줄 여섯 × 열 여덟 [OWNER 15:15].
 *
 * ★★★ **오른쪽 위는 날짜축 그림이 아니다 — 자료에 날짜축이 없다.**
 *   실측 2026-12-01: `credit_curve.json` 에 `dates` 도 계열 배열도 **없다**(단면 하루 + d1·
 *   d5·d21·mtd 변화 + 1년 범위뿐) ⇒ 48줄 가운데 일별 이력이 있는 줄이 **0** 이다.
 *   스프레드 탭의 `SeriesChart` 를 그 자리에 놓으면 **영영 빈 판**이고, 창 알약(MTD…5Y)은
 *   누를 데가 없는 손잡이가 된다. ⇒ **자료가 받치는 그림**을 둔다 — 만기축 **단면 커브**
 *   (`CurveSectionChart`)이고, 고른 줄의 **섹터**가 선으로 선다. 범례·지우기 ×·계열색은
 *   스프레드와 **같은 부품**이다. 이 어긋남은 보고서에 적었다.
 *
 * ★★★ **줄은 «국고 대비» 하나뿐이다** [OWNER 2026-12-02 · 레인 A]. 「등급·섹터 간」 묶음
 *   (카드AA+ − 은행채 · 캐피탈AA- − 카드AA+ · 회사채AAA − 공사채)은 **자료를 짓는 자리**
 *   (`page.tsx`)에서 걷혔고 이 부품에도 그 배선이 없다 — 숨기면 다음 사람이 도로 꺼낸다.
 *   ⇒ 줄마다 둘째 다리는 **같은 테너의 국고채**다. 지키는 자: `guards/curve-credit-ktb.test.ts`.
 *
 * ★★ 섹터는 **코드로 잇고** 글자는 `lib/sectors.ts` 에서만 나온다(`page.tsx` 가 푼다).
 *   덤프 이름(「산금채 AAA」)을 화면에 쓰면 `guards/curve-section.test.ts` 가 빨개진다.
 *
 * ⚠ **벌어짐(DTS)의 기준일이 다르다.** 표·그림은 `credit_curve`(한 날), 벌어짐·평소는
 *   레거시 DTS(다른 날)다. 그래서 **bp 를 두 번 안 찍는다** — DTS 의 `nowBp` 는 안 쓰고
 *   비율(`z`)과 평소만 쓰며, 날짜는 그 말풍선이 적는다.
 */

import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden'
import { HStack } from '@astryxdesign/core/Layout'
import { VStack, StackItem } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { CURVE_RANGES as RANGES, type CurveRangeId as RangeId } from '@/src/ui/chart/range'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { type HeatCell, HeatTable } from '@/src/ui/data/HeatTable'
import {
  RANGE_POS_DEF,
  RANGE_POS_HEAD,
  RANGE_POS_WORD,
  cvBp,
  cvPct,
  cvRate,
  cvWiden,
} from '@/src/ui/finance/formatters'
import { ChgCell } from '@/src/ui/data/ChgCell'
import { deltaText } from '../../home/now/_fmt'
import { Panel } from '@/src/ui/shell/Panel'
import { FIT } from '@/src/ui/data/fit'
import { NUM_W } from './_colw'

export type CreditCell = {
  tenor: string
  /** **수준 = 국고 대비 bp** [OWNER 2026-12-01 15:15]. 벌어지면 나쁘다(`good='down'`). */
  spread: number | null
  chgs: Record<string, number | null>
  /** 벌어짐 — DTS 의 `z`. **z 가 아니다**(비율이라 σ 가 아니다). */
  widen: number | null
  /** 평소 bp — DTS 의 `meanBp`. */
  mean: number | null
  /** 올인 수준 % — 말풍선으로 내려갔다(열이 아니다). */
  yield: number | null
  /** **스프레드**의 1년 범위 자리 % — 수준이 스프레드라 백분위도 스프레드 것이다. */
  spreadPct: number | null
  /** 스프레드의 1년 범위 **전체** — 이력 그림의 말풍선이 「지금이 어디쯤인가」를 적는다
   *  [OWNER 2026-12-02 항목 4 「1-year context … if it already exists in the dump」].
   *  ⚠ 덤프의 `spreadRange1y` 를 **그대로** 건넨 것이다 — 새로 셈한 수가 하나도 없다. */
  spreadRange?: { min: number; max: number; avg: number; pct: number | null } | null
  /** 올인 수준의 1년 범위 자리 % — 말풍선. */
  yieldPct: number | null
  /** **국고 대비 bp 의 일별 이력** — `credit_curve.hist.dates` 와 자리를 맞춘 배열
   *  [OWNER 2026-12-02 항목 4 (b)].
   *
   *  ★ `null` 은 **그 날 못 쟀다**다(0 이 아니다). 원천이 그 테너를 아예 안 주는 줄은
   *    배열이 **전부 `null`** 이고, 그 줄은 선을 못 세운다(`pickNote` 가 까닭을 적는다).
   *  ⚠ **없을 수 있다** — 이 블록이 생기기 전에 뜬 덤프를 읽는 경우다. */
  history?: readonly (number | null)[]
}

export type CreditSector = {
  code: string
  label: string
  /** 테너 여덟 — **줄이 여덟이다**(앞 판은 둘이었다). */
  rows: readonly CreditCell[]
  /** 단면 커브가 그리는 국고 대비 bp — 테너 여덟. */
  section: readonly (number | null)[]
}

/*  기간 알약 — **덤프가 싣는 창만** 내건다.
    ⚠ [OWNER 2026-12-01 15:15] 의 글자는 `1D 1W 1M YTD 1Y` 인데 `credit_curve` 의 변화 칸은
      **d1 · d5 · d21 · mtd 넷**이다(실측: `pts` 열쇠에 `ytd` 도 250일 변화도 **없다**).
      누르면 온 줄이 `-` 가 되는 칸은 화면이 하는 거짓말이라 **안 세운다** — 「가진 것만
      내건다」. 덤프에 그 둘이 생기면 이 배열 두 줄이다. 보고서에 적었다. */
const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'd5', label: '1W' },
  { id: 'd21', label: '1M' },
  { id: 'mtd', label: 'MTD' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

/** 줄이 선으로 못 설 때의 까닭 — 글자는 [OWNER 2026-12-01 15:15] 의 것. */
const NO_HIST = '일별 이력 없음'
const RANGE_HEAD = RANGE_POS_HEAD

export function CreditTab({
  sectors,
  sectionTenors,
  asof,
  dtsAsof,
  info,
  witness,
  mtdFrom,
  defaultChecked,
  defaultCollapsed,
  histDates,
}: {
  sectors: readonly CreditSector[]
  sectionTenors: readonly string[]
  /** 이력의 **날짜 축** — `CreditCell.history` 와 자리가 맞는다. 없으면 그 판을 접는다. */
  histDates?: readonly string[]
  asof: string
  dtsAsof: string | null
  info: string
  /** MTD 가 **무엇 대비**인가(전월 마지막 영업일). 못 세면 `null` 이고 그 칸을 끈다. */
  mtdFrom: string | null
  witness?: Record<string, string>
  /** 처음 켜진 줄 — [OWNER 15:15] 「은행채 3Y and 캐피탈AA- 3Y」. 서버가 코드로 짓는다. */
  defaultChecked: readonly string[]
  /** 처음 접힌 묶음 — 「은행채 and 캐피탈AA- expanded, the rest collapsed」. */
  defaultCollapsed: readonly string[]
}) {
  const [checked, setChecked] = useState<string[]>(() => [...defaultChecked])
  const [period, setPeriod] = useState<PeriodId>('d1')
  /*  이력 그림의 창 — **자매와 같은 알약 묶음**(`CURVE_RANGES`)이고 기본값도 **같은 `'1y'`**
      다(`RatesTab.tsx:144`). 이 화면의 백분위 창이 1년이라(`range1y`) 그림과 열이 같은
      기간을 말한다.
      ⚠ `days: null` 인 알약 셋(MTD·QTD·YTD)은 자매와 **같은 셈**으로 전 구간을 준다 —
        여기서 다르게 고치면 같은 글자가 두 화면에서 다른 기간을 뜻한다. */
  const [range, setRange] = useState<RangeId>('1y')

  /*  ★★★ **한 섹터에 줄 하나라는 제약이 없어졌다** [OWNER 2026-12-02 항목 4 (b)].
      앞 판의 제약은 **단면 커브 때문**이었다: 선이 「섹터 하나의 커브」라 같은 섹터의 줄
      둘을 켜면 색점(`checked.indexOf`)과 선(`seriesToken(i)`)의 자리가 어긋났다.
      ⇒ 이제 선은 **줄 하나당 하나**(섹터 × 테너의 일별 이력)이므로 `checked` 와 선이
        **자연히 1:1** 이고, 자매(`/curve/rates`·`/curve/spreads`)와 **같은 손놀림**이 된다.
        [OWNER 2026-12-01 15:15] 「same series colours as spreads」가 그대로 참이다.
      ★ 그래서 같은 섹터의 3Y·1Y 를 **나란히** 볼 수 있다 — 이력 그림이 하는 일이 그것이다. */
  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  /** 줄 id → 그 줄. 세 자리(선·말풍선·덧말)가 **같은 자**로 줄을 찾게 한다 — 앞 판은
   *  세 곳이 각자 `find` 를 돌려 같은 일을 세 번 적고 있었다. */
  const byId = useMemo(() => {
    const m = new Map<string, { s: CreditSector; r: CreditCell }>()
    for (const s of sectors) {
      for (const r of s.rows) m.set(`cr-${s.code}-${r.tenor}`, { s, r })
    }
    return m
  }, [sectors])

  /** 줄마다 **선을 그을 수 있나** — 이력에 값이 **하나라도** 있어야 선이 선다.
   *  ⚠ 원천이 그 테너를 아예 안 주는 줄(통안 5Y~30Y · 여섯 종의 30Y)은 배열이 전부
   *    `null` 이라 여기서 빠지고, 체크칸은 **꺼진 채로** 서며 `pickNote` 가 까닭을 적는다. */
  const drawableRows = useMemo(() => {
    const ok = new Set<string>()
    for (const s of sectors) {
      for (const r of s.rows) {
        if (r.history?.some((v) => v != null)) ok.add(`cr-${s.code}-${r.tenor}`)
      }
    }
    return ok
  }, [sectors])

  /*  ── 줄 말풍선 — **열에서 내린 수들이 여기 다 든다** ────────────────────────── */
  const tipFor = (s: CreditSector, r: CreditCell): string => {
    const parts: string[] = [`${s.label} ${r.tenor} · 기준 ${asof}`]
    if (r.yield != null) parts.push(`올인 수준 ${cvRate(r.yield)}%`)
    if (r.yieldPct != null) parts.push(`수준의 ${RANGE_POS_WORD} ${cvPct(r.yieldPct)}%`)
    if (r.widen != null) {
      parts.push(`벌어짐 ${cvWiden(r.widen)}${dtsAsof ? ` (기준 ${dtsAsof})` : ''}`)
    }
    if (r.mean != null) parts.push(`평소 ${cvBp(r.mean)}bp`)
    if (mtdFrom && r.chgs.mtd != null) {
      parts.push(`MTD ${deltaText(r.chgs.mtd, 1)}bp (${mtdFrom} 대비)`)
    }
    const w = witness?.[`${s.code}|${r.tenor}`]
    if (w) parts.push(w)
    return parts.join(' · ')
  }

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''

  /** 한 섹터의 줄 여덟. */
  const rowsOf = (s: CreditSector) =>
    s.rows.map((r) => {
      const can = drawableRows.has(`cr-${s.code}-${r.tenor}`)
      return {
        id: `cr-${s.code}-${r.tenor}`,
        //   ★ 줄 이름이 **「섹터 테너」** 다 — 묶음 머리가 굴러 사라져도 줄 혼자 읽힌다.
        label: `${s.label} ${r.tenor}`,
        cells: [
          cvBp(r.spread),
          /*  스프레드가 **벌어지면 나쁘다** — `good='down'` [OWNER 15:15]. bp 라
              `ChgCell` 이 `ofRate` 기본값으로 % 줄을 안 세운다. */
          <ChgCell
            key="chg"
            abs={r.chgs[period] ?? null}
            absText={deltaText(r.chgs[period] ?? null, 1)}
            good="down"
            split="abs"
          />,
          cvPct(r.spreadPct),
        ],
        pickable: can,
        //   못 고르는 줄도 **체크칸이 선다 — 꺼진 채로** [OWNER 15:15].
        ...(can ? {} : { pickNote: NO_HIST }),
        tip: tipFor(s, r),
      }
    })

  const groups: DenseGroup[] = [
    ...sectors.map((s) => ({
      id: s.code,
      label: s.label,
      /*  ⛔ **덧말에 섹터 코드(`SPB`·`KDB`…)를 안 적는다** [OWNER 2026-12-01 16:16]
          「Diagnostic sentences do not belong on screen」. 코드는 **짝짓는 열쇠**이지
          트레이더가 읽을 이름표가 아니다 — 이름표는 `sectorLabel()` 하나뿐이다. */
      rows: rowsOf(s),
    })),
  ]

  /*  ── 오른쪽 위 — 만기축 **단면 커브**. 고른 줄의 **섹터**가 선으로 선다 ───────── */
  /*  차례는 **고른 차례**이고 `checked` 와 **1:1** 이다(`toggle` 머리말) — 그래야 목록의
      색점과 선의 색이 같다. 못 그리는 줄은 **켤 수 없으므로**(`pickable: false`) 여기서
      걸러도 자리가 밀리지 않는다. */
  /** 그린 구간 — 창 알약이 자른다. 그림은 **잘린 자료만** 받는다(자매와 같은 셈). */
  const cut = useMemo(() => {
    const n = histDates?.length ?? 0
    const days = RANGES.find((r) => r.id === range)?.days ?? n
    return Math.max(0, n - days)
  }, [histDates, range])
  const shownDates = useMemo(() => (histDates ?? []).slice(cut), [histDates, cut])

  const lines = useMemo(
    () =>
      checked.flatMap((id) => {
        const hit = byId.get(id)
        if (!hit?.r.history || !drawableRows.has(id)) return []
        //   ★ 줄 이름이 **「섹터 테너」** 다 — 목록의 줄 이름과 같은 글자여야 범례가
        //     그 줄을 가리킨다(선이 섹터 단위였던 앞 판은 섹터 이름만 적었다).
        return [{
          id,
          label: `${hit.s.label} ${hit.r.tenor}`,
          values: hit.r.history.slice(cut),
        }]
      }),
    [checked, byId, drawableRows, cut],
  )

  /*  끝 값은 **범례가 글자로** 적는다 — LWC 는 캔버스에 그려 DOM 에 안 남는다. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return { id: l.id, label: l.label, last: live.length ? cvBp(live.at(-1)) : undefined }
      }),
    [lines],
  )

  /*  ── 말풍선의 **1년 자리** — 그린 줄마다 한 줄 ────────────────────────────────
      [OWNER 2026-12-02 항목 4] 「add the Chg and % columns' 1-year context to the history
      tooltip **if it already exists in the dump, nothing new**」.
      ⇒ 덤프의 `spreadRange1y`(최저·최고·평소·자리)를 **그대로** 적는다. 새로 셈한 수는
        하나도 없고, % 열이 보이는 그 백분위와 **같은 수**다(둘이 갈릴 자리가 없다).
      ★ 날짜(`at`)를 안 쓰는 까닭: 1년 범위는 **창 전체의 성질**이라 어느 날에 서도 같다.
        날짜별 값은 위 계열 줄이 이미 적는다. */
  const tipExtra = useMemo(
    () => (_at: string) =>
      lines.flatMap((l) => {
        const g = byId.get(l.id)?.r.spreadRange
        if (!g) return []
        return [{
          name: `${l.label} 1년`,
          value: `최저 ${cvBp(g.min)} · 최고 ${cvBp(g.max)} · 평소 ${cvBp(g.avg)}`
            + ` · ${RANGE_POS_WORD} ${cvPct(g.pct)}%`,
        }]
      }),
    [lines, byId],
  )

  const firstRow = useMemo(
    () => (checked[0] ? byId.get(checked[0]) ?? null : null),
    [checked, byId],
  )
  //   ★ **누구의 수인지 적는다** [OWNER 2026-11-26 2.5c].
  const helper = firstRow
    ? `${firstRow.s.label} ${firstRow.r.tenor} ${RANGE_POS_WORD} ${cvPct(firstRow.r.spreadPct)}%`
    : ''

  /*  ── 오른쪽 아래 — 행렬: 줄 여섯 × 열 여덟 ──────────────────────────────── */
  const heatCells: HeatCell[][] = sectors.map((s) =>
    sectionTenors.map((tn, i) => {
      const r = s.rows.find((x) => x.tenor === tn) ?? null
      const v = s.section[i] ?? r?.spread ?? null
      return {
        value: v,
        text: cvBp(v),
        d1: r?.chgs.d1 ?? null,
        pct: r?.spreadPct ?? null,
        //   누르면 **그 칸의 줄**(섹터 × 테너)이 켜지고 그 줄의 이력이 그림에 선다.
        //   ⚠ 이력이 없는 칸은 손잡이를 안 준다 — 눌러도 선이 안 서는 칸을 누르게
        //     생기도록 두면 「고장났다」로 읽힌다.
        seriesId: drawableRows.has(`cr-${s.code}-${tn}`) ? `cr-${s.code}-${tn}` : undefined,
      }
    }),
  )

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      {/*  ★★★ **476 — 스프레드와 같은 폭** [OWNER 2026-12-01 15:15 「Same left panel width
             as spreads」]. 재 봤다: 체크 36 + 이름 ≤136 + 수 열 183(66·64·53) = **355** 이고
             상자의 쓸 폭 464 에 든다. 앞 판은 540 이었다(열이 여섯이었다).
           ⚠ 폭은 **리터럴로 적는다** — `VStack` 의 `width` 에 변수를 주면 안 먹는다. */}
      <VStack gap={2} width={476} xstyle={FIT.noShrink}>
        <DenseTable
          /*  ★ 1440×900 에서 이 표가 **아래 25px 을 잘라 먹고 있었다**(실측 2026-11-23).
              까닭과 기계장치는 `src/ui/data/fit.ts::noShrink` 머리말. */
          noClip
          title="Credit"
          source={`기준 ${asof} · 수준·Δ bp · 범위 자리 %`}
          columns={[
            /*  폭은 **종류별 한 벌**(`./_colw`)에서 온다 — `curve/rates` 와 같은 수를 쓴다. */
            { label: '수준 bp', width: NUM_W.wide },
            { label: `Δ ${periodLabel} bp`, width: NUM_W.chg },
            /*  ★★★ **머리에 단위를 붙였으니 폭도 스프레드의 수다.** `_colw::pctPos` 53 은
                **단위 없는 머리**(`1Y 자리`)에서 잰 수이고, `1Y 자리 %` 는 실측
                2026-12-01 `check_hscroll@1920x911` 에서 **53 ← 65(+12)** 로 넘쳤다.
                `/curve/spreads` 가 같은 머리를 **72** 로 재 뒀다 ⇒ 그 수를 쓴다.
                ⛔ `NUM_W.pctPos` 를 올려 풀지 않았다 — `curve/vol`·`curve/spreads` 의
                  머리에는 단위가 없어 올리면 남의 화면이 넓어진다. */
            { label: `${RANGE_HEAD} %`, width: 80, help: `스프레드의 ${RANGE_POS_WORD}(1년) · ${RANGE_POS_DEF}` },
          ]}
          groups={groups}
          checked={checked}
          onToggle={toggle}
          initialCollapsed={defaultCollapsed}
          actions={
            <HStack gap={2} vAlign="center">
              <SegmentedControl
                label="기간"
                value={period}
                onChange={(v) => setPeriod(v as PeriodId)}
              >
                {PERIODS.map((p) => (
                  <SegmentedControlItem
                    key={p.id}
                    value={p.id}
                    label={p.label}
                    isDisabled={p.id === 'mtd' && !mtdFrom}
                  />
                ))}
              </SegmentedControl>
              <Tooltip content={info}>
                <Text type="supporting" color="secondary" aria-label={info}>
                  i
                </Text>
              </Tooltip>
            </HStack>
          }
        />
      </VStack>

      <StackItem size="fill">
        <VStack gap={2} height="100%">
          {/*  ★★★ **단면 커브 → 날짜 축 이력** [OWNER 2026-12-02 항목 4, 옵션 (b)].
                앞 판이 이 자리에 단면을 세운 것은 **자료가 없었기 때문**이고, 제 `info` 가
                「덤프에 계열이 생기면 여기 선다」라 적어 두었다 — 그 계열이 생겼다.
                ⇒ 자매 둘(`Rates history`·`Spreads history`)과 **같은 부품·같은 알약·같은
                  이름 꼴**로 선다. 「같은 종류의 요소는 같은 부품」이 오너의 첫 규칙이다.
                ⚠ **잃은 것**: 테너 축 단면(오늘 하루의 섹터 커브). 섹터 × 테너를 한눈에
                  보는 자리는 아래 `Credit matrix` 판이 그대로 받는다 — 보고에 적었다. */}
          <Panel
            fill
            id="credit.history"
            title="Credit history"
            source={`기준 ${asof} · 국고 대비 bp`}
            info={
              '고른 줄이 선으로 표시된다. 세로축은 같은 테너의 국고채 대비 bp 이고 ' +
              '가로축은 날짜다. 창 칩이 구간을 자른다. ' +
              '원천이 그 테너를 주지 않는 줄은 켤 수 없고, 선이 끊긴 날은 툴팁이 ' +
              '\'자료 없음\'이라 적는다. 0 이 아니다.'
            }
            actions={
              <SegmentedControl label="창" value={range} onChange={(v) => setRange(v as RangeId)}>
                {RANGES.map((r) => (
                  <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
                ))}
              </SegmentedControl>
            }
          >
            {lines.length === 0 ? (
              <Text type="supporting" color="secondary">
                {histDates == null
                  ? '덤프에 일별 이력이 아직 없다. 다음 덤프에서 표시된다'
                  : '고른 줄이 없다. 왼쪽 목록에서 섹터·테너를 켜면 그 줄의 이력이 표시된다'}
              </Text>
            ) : (
              <>
                <ChartLegend series={legend} onRemove={toggle} />
                {helper && (
                  <Text type="supporting" color="secondary">
                    {helper}
                  </Text>
                )}
                <SeriesChart
                  dates={shownDates}
                  series={lines}
                  digits={1}
                  height="fill"
                  gapText="자료 없음"
                  tipExtra={tipExtra}
                  label={`크레딧 이력 ${lines.length}계열 · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`}
                />
              </>
            )}
          </Panel>

          <HeatTable
            title="Credit matrix · 섹터 × 테너"
            source={`기준 ${asof} · 국고 대비 bp · 섹터 ${sectors.length} × 테너 ${sectionTenors.length}`}
            info={
              '칸은 그 섹터·테너의 국고 대비 스프레드(bp)이고 색 칩이 1D 변화(bp)와 ' +
              '스프레드의 1년 범위 자리(%)를 읽는다. 벌어지면 나쁘다 · 좁아지면 좋다. ' +
              '칸을 누르면 그 줄이 켜지고 그 섹터 커브가 위에 표시된다 · 못 구한 칸은 회색 빼기표.'
            }
            good="down"
            rowHead="섹터"
            rowLabels={sectors.map((s) => s.label)}
            colLabels={[...sectionTenors]}
            cells={heatCells}
            unit="bp"
            onPick={toggle}
          />
        </VStack>
      </StackItem>

      {dtsAsof && dtsAsof !== asof && (
        <VisuallyHidden>
          벌어짐·평소의 기준일은 {dtsAsof} 로 목록의 {asof} 와 다르다
        </VisuallyHidden>
      )}
    </HStack>
  )
}
