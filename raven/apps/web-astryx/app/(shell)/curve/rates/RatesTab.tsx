'use client'

/* 금리 탭 — 국고 · IRS · 국채선물 · OIS.
 *
 * ★★★ **이 화면의 정본은 `/curve/spreads` 다** [OWNER 2026-12-01 15:15] 「`CURVE_Rates.dc.html`
 *   and `CURVE_Credit.dc.html` are **superseded** … the reference screen is `/curve/spreads`」.
 *   ⇒ 틀·폭·부품·알약·출처 줄을 그 화면에서 가져온다. **부품을 새로 짓지 않는다.**
 *
 * ── 2026-12-01 15:15 로 바뀐 것 ──────────────────────────────────────────────
 *  ⒜ **보기 알약 셋(`변화 / 분해 / 100억 위험`)이 없다** — 스프레드에 없는 손잡이다.
 *     분해(레벨·스팁·커브)와 100억 위험 열은 같이 걷혔다.
 *  ⒝ **오른쪽 판 알약(`History / 적정가 대비`)도 없다** — 그것은 2026-12-01 conform 이
 *     더한 것이고 되돌림이 가져갔다. **적정가(리치/칩)는 이 화면을 떠난다**
 *     ([OWNER 15:15] 「fair value now lives on the 커브 sub-tab via pca-1」) ⇒ 점 플롯도 뺐다.
 *  ⒞ 오른쪽 아래가 **행렬**이다(스프레드와 같은 `HeatTable` · 색 알약 셋은 부품이 든다).
 *  ⒟ 기간 알약이 스프레드와 **같은 다섯**이다 — `1D 1W 1M YTD 1Y`(앞 판은 `MTD` 가 둘째였다).
 *  ⒠ 왼쪽 상자가 **476** 이다(스프레드와 같은 폭). 앞 판은 540 이었다.
 *
 * ★ **줄마다 체크칸이 선다** [OWNER 15:15] 「never a missing checkbox」. 일별 이력이 없는 줄
 *   (선물 · `curve_src` 에서 온 테너 · OIS)은 **꺼진 채로** 서고 말풍선이 「일별 이력 없음」을
 *   적는다 — 앞 판은 그 칸을 아예 안 세웠고, 빈 자리는 까닭을 말하지 못한다.
 *   ⇒ 그래서 **「그림에 못 서는 것 N」 꼬리말도 없다**(같은 사실을 두 자리에서 말하지 않는다).
 */

import { HStack } from '@astryxdesign/core/Layout'
import { VStack, StackItem } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { CURVE_RANGES as RANGES, type CurveRangeId as RangeId } from '@/src/ui/chart/range'
import {
  MISSING,
  RANGE_POS_DEF,
  RANGE_POS_HEAD,
  RANGE_POS_WORD,
  cvBp,
  cvCheap,
  cvPct,
  cvPrice,
  cvRate,
  cvRatio,
} from '@/src/ui/finance/formatters'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { ChgCell } from '@/src/ui/data/ChgCell'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { type HeatCell, HeatTable } from '@/src/ui/data/HeatTable'
import { Panel } from '@/src/ui/shell/Panel'
import { NUM_W } from '../credit/_colw'
import { FIT } from '@/src/ui/data/fit'
import { deltaText } from '../../home/now/_fmt'

export type RateRow = {
  id: string
  tenor: string
  level: number | null
  /** 기간 다섯의 변화(bp). 고르개가 **이 열을 실제로 바꾼다.** */
  chgs: { d1: number | null; d5: number | null; m1: number | null; ytd: number | null; y1: number | null }
  pct: number | null
  cr: number | null
  crSigma: number | null
  /** 일별 이력. 없으면 체크칸이 **꺼진 채로** 서고 그림에서 빠진다. */
  history: (number | null)[] | null
  /** `curve_src` 에서 온 줄의 기준일 — 묶음 덧말이 한 번 적는다. */
  srcAsof?: string
}

export type FuturesRow = {
  id: string
  label: string
  price: number | null
  implied: number | null
  cheap: number | null
}

/** 스프레드 탭과 **같은 다섯**이다 — 한 섹션에서 기간 축이 두 가지면 눈이 다시 센다. */
const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'd5', label: '1W' },
  { id: 'm1', label: '1M' },
  { id: 'ytd', label: 'YTD' },
  { id: 'y1', label: '1Y' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

/** 못 고르는 줄의 까닭 — 글자는 [OWNER 2026-12-01 15:15] 의 것을 그대로 쓴다. */
const NO_HIST = '일별 이력 없음'

/*  ★ 열 머리를 **줄였다** [OWNER 2026-11-20 3단계] — 그때 「1년 범위 위치 %」가 이 표에서
    가장 긴 머리(100px)였다. 뜻은 ⓘ 가 그대로 적는다.
    ⚠ **2026-12-02 에 낱말이 하나로 합쳐졌다** [OWNER 2026-12-02 2] — 이제 머리도
      본문도 「1년 자리」이고, 긴 이름은 **기록으로만** 남는다. */
const RANGE_HEAD = RANGE_POS_HEAD

/** 선물 줄의 **내재금리** — `%` 를 붙여 적는다(B6 Step 3). 못 재면 `-` 다. */
const futImplied = (v: number | null) => (v == null ? MISSING : `${cvRate(v)}%`)

export function RatesTab({
  govt,
  govtSrcAsof,
  irs,
  irsSrcAsof,
  ois,
  oisNote,
  futures,
  dates,
  matrix,
  matrixAsof,
  asof,
  source,
  info,
}: {
  govt: readonly RateRow[]
  /*  `curve_src` 에서 섞여 온 줄의 기준일 — 묶음 덧말이 한 번 적는다.
      ★ **테너 목록은 글자로 안 적는다** — 앞 판이 「3M·4Y·15Y·50Y」를 박아 뒀고 20Y·30Y 를
        더한 순간 그 줄이 **낡았다**(실측 2026-12-01). 세는 자가 적는다. */
  govtSrcAsof: string | null
  irs: readonly RateRow[]
  irsSrcAsof: string | null
  ois: readonly RateRow[]
  oisNote: string | null
  futures: readonly FuturesRow[]
  dates: readonly string[]
  /*  행렬 — **줄이 묶음**(국고·IRS·OIS)이고 **열이 그 셋에 다 있는 테너**다
      [OWNER 2026-12-01 15:15]. 칸은 **수준 %** 이고 `d1` 은 bp 다(색 알약이 뒤 둘을 읽는다).
      ★ `seriesId` 는 **서버가 적는다** — 목록 줄의 id 가 원천마다 다른 꼴이라
        (`ktb-3y` ↔ `ktbsrc-3m`) 화면에서 지어 맞추면 조용히 안 눌리는 칸이 생긴다. */
  matrix: {
    rows: readonly { id: string; label: string }[]
    cols: readonly string[]
    cells: readonly (readonly {
      value: number | null
      d1: number | null
      pct: number | null
      seriesId?: string
    }[])[]
  }
  matrixAsof: string
  asof: string
  source: string
  /** 화면에 안 적는 원천·셈 설명 — ⓘ 로 간다. */
  info: string
}) {
  const [checked, setChecked] = useState<string[]>(['ktb-3y', 'ktb-10y'])
  const [period, setPeriod] = useState<PeriodId>('d1')
  const [range, setRange] = useState<RangeId>('1y')

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const all = useMemo(() => [...govt, ...irs, ...ois], [govt, irs, ois])

  /** 그린 구간 — 창 알약이 자른다. 그림은 **잘린 자료만** 받는다. */
  const cut = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? dates.length
    return Math.max(0, dates.length - days)
  }, [dates.length, range])

  /** 그림에 설 계열 — 고른 것 중 **이력이 있는 것만**. 차례가 색을 정한다. */
  const lines = useMemo(
    () =>
      checked
        .map((id) => all.find((r) => r.id === id))
        .filter((r): r is RateRow => !!r?.history)
        .map((r) => ({
          id: r.id,
          label: `${r.id.startsWith('irs') ? 'IRS' : r.id.startsWith('ois') ? 'OIS' : '국고'} ${r.tenor}`,
          values: (r.history as (number | null)[]).slice(cut),
        })),
    [all, checked, cut],
  )
  /*  끝 값 — LWC 는 캔버스에 그리므로 DOM 에 글자가 안 남는다 ⇒ **범례가 글자로 적는다**. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return { id: l.id, label: l.label, last: live.length ? cvRate(live.at(-1)) : undefined }
      }),
    [lines],
  )
  const shownDates = useMemo(() => dates.slice(cut), [dates, cut])

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''

  /*  금리라 내리면 채권 강세다 — `good='down'`. 금리·bp 라 `ofRate` 기본값으로 % 줄 없음. */
  const chg = (v: number | null) => <ChgCell abs={v} absText={deltaText(v, 1)} good="down" />

  /** 줄 하나 — 꼴이 **하나다**. 못 잰 칸은 `-` 이고 0 으로 메우지 않는다. */
  const row = (r: RateRow, prefix: string) => ({
    id: r.id,
    label: `${prefix}${r.tenor}`,
    cells: [cvRate(r.level), chg(r.chgs[period]), cvPct(r.pct), cvBp(r.cr)],
    pickable: !!r.history,
    //   체크칸이 **꺼진 채로** 서고 까닭을 든다(머리말 ★).
    ...(r.history ? {} : { pickNote: NO_HIST }),
    tip: [
      r.crSigma == null ? null : `C+R/σ ${cvRatio(r.crSigma)}`,
      r.srcAsof ? `기준 ${r.srcAsof}` : null,
      r.history ? null : '일별 이력이 DB 에 없어 그림·백분위·C+R 칸이 빈다',
    ]
      .filter((x): x is string => x != null)
      .join(' · '),
  })

  /*  섞여 온 테너를 **세어서** 적는다 — 글자로 박으면 줄을 더한 날 낡는다(실측
      2026-12-01: 「3M·4Y·15Y·50Y」가 20Y·30Y 를 더한 순간 틀렸다).
      ⚠ **머리에는 수만**, 목록은 말풍선이다 — IRS 는 섞여 온 테너가 **열하나**라 이름을
        다 적으면 묶음 머리가 476 칸에서 두 줄이 되고 그러면 표가 판을 넘는다
        (`DenseGroup.tip` 머리말의 바로 그 까닭). */
  const srcNote = (rows: readonly RateRow[], base: string, asofOf: string | null) => {
    const tn = rows.filter((r) => r.srcAsof).map((r) => r.tenor)
    if (!tn.length || !asofOf) return { note: base }
    return {
      note: `${base} · 테너 ${tn.length}개는 기준 ${asofOf}`,
      tip: `${base} 묶음 · 테너 ${tn.length}개가 curve_src(기준 ${asofOf})에서 왔다: ${tn.join(' · ')}. 그 줄은 수준과 전일 대비만 있고, 일별 이력이 DB 에 있는 테너만 그림에 표시된다.`,
    }
  }

  /*  ★★★ **고를 줄이 하나도 없는 묶음은 머리 체크칸을 안 세운다.**
      실측 2026-12-01 `check_wrap@1920x911`: **접힌 칸 1 — `전부 켜기` 가 두 줄**. 까닭은
      그 글자가 **36px 짜리 체크 열**에 서는데(`cols.ts::PICK_W`) 국채선물·OIS 는 줄이 전부
      `pickable: false` 라 묶음 머리에 긴 덧말까지 붙어 자리가 없다.
      ⇒ 세워도 **눌러서 일어날 일이 0** 이다(거짓 손잡이) ⇒ `hideHeaderPick`.
      ⚠ 이 자리를 **되돌리기에서 떨어뜨렸다** — 앞 판(`854f2ff4^`)의 OIS 묶음에 그 프롭과
        같은 까닭이 적혀 있었는데, 내가 묶음을 다시 지으면서 안 가져왔다. 그래서 **세는 자가
        세게** 한다(글자로 박으면 묶음을 더하는 날 또 낡는다 — 오늘 테너 목록에서 한 번 밟았다). */
  const noPicks = (rows: readonly { pickable?: boolean }[]) =>
    rows.length > 0 && rows.every((r) => r.pickable === false)

  const groups: DenseGroup[] = [
    {
      id: 'govt',
      label: '국고',
      ...srcNote(govt, '민평', govtSrcAsof),
      rows: govt.map((r) => row(r, '국고 ')),
    },
    {
      id: 'irs',
      label: 'IRS',
      ...srcNote(irs, '스왑 종가', irsSrcAsof),
      rows: irs.map((r) => row(r, 'IRS ')),
    },
    {
      id: 'fut',
      label: '국채선물',
      note: '가격 · 내재금리 · 저평가',
      //   줄이 전부 못 고르는 묶음이라 머리 체크칸을 안 세운다(위 `noPicks` 머리말).
      hideHeaderPick: true,
      rows: futures.map((f) => ({
        id: f.id,
        label: f.label,
        /*  ★★★ **선물 줄은 네 열의 머리와 뜻이 다르다 — 일부러 그렇다** [OWNER 2026-11-26
            B6 Step 3]. 묶음 머리가 「가격 · 내재금리 · 저평가」로 적고, 저평가는 소수 셋이라
            53px 짜리 `1Y 자리` 칸에 원리상 안 들어 **마지막 칸**에 선다(실측 2026-11-30). */
        sub: '가격 · 내재 · 저평가',
        cells: [cvPrice(f.price), futImplied(f.implied), MISSING, cvCheap(f.cheap)],
        pickable: false,
        pickNote: NO_HIST,
        tip: `${f.label} · 가격 ${cvPrice(f.price)} · 내재금리 ${cvRate(f.implied)}% · 저평가 ${cvCheap(f.cheap)}. 열 제목은 국고·IRS 줄의 것이고 이 줄의 세 수는 둘째 줄의 차례다 · '1Y 자리' 칸은 선물에 그 수가 없어 비운다`,
      })),
    },
    /*  ★ OIS 는 **테너 축이 1W 부터**라 위 셋과 섞으면 줄 순서가 뜻을 잃는다 ⇒ 제 묶음이고
        **맨 아래**다. 기본으로 접혀 선다(`initialCollapsed`). */
    ...(ois.length
      ? [
          {
            id: 'ois',
            label: 'OIS',
            note: oisNote ?? '',
            //   OIS 는 `curve_src` 뿐이라 일별 이력이 0 이다 ⇒ 고를 줄이 없다.
            hideHeaderPick: noPicks(ois.map((r) => ({pickable: !!r.history}))),
            rows: ois.map((r) => row(r, '')),
          },
        ]
      : []),
  ]

  const first = all.find((r) => r.id === checked[0])
  //   ★ **누구의 수인지 적는다** [OWNER 2026-11-26 2.5c]. 이름은 **범례와 같은 자리**에서.
  const firstName = lines.find((l) => l.id === checked[0])?.label ?? ''
  const helper = first ? `${firstName} ${RANGE_POS_WORD} ${cvPct(first.pct)}%` : ''

  const heatCells: HeatCell[][] = matrix.rows.map((_r, ri) =>
    matrix.cols.map((_c, ci) => {
      const c = matrix.cells[ri]?.[ci]
      return {
        value: c?.value ?? null,
        text: cvRate(c?.value),
        d1: c?.d1 ?? null,
        pct: c?.pct ?? null,
        //   누르면 그 묶음의 **그 테너 줄**이 그림에 선다 — 이력이 있는 줄만 서버가 적는다.
        seriesId: c?.seriesId,
      }
    }),
  )

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      {/*  ★★★ **476 — 스프레드와 같은 폭** [OWNER 2026-12-01 15:15 「Same left panel width
             as spreads」]. 재 봤다: 체크 36 + 이름 129 + 수 열 263(72·69·53·69) = **428**
             이고 상자의 쓸 폭 464 에 **36px 여유**로 든다.
           ⚠ 폭·높이는 **리터럴로 적는다** — Astryx `VStack` 의 `width` 에 변수를 주면
             폭이 안 먹는다(실측 2026-11-30: 777 을 줘도 494 그대로였다). */}
      <VStack gap={2} width={476} xstyle={FIT.noShrink}>
        <DenseTable
          /*  ★ 1440×900 에서 이 표가 **아래 43px 을 잘라 먹고 있었다**(실측 2026-11-23).
              까닭과 기계장치는 `src/ui/data/fit.ts::noShrink` 머리말. */
          noClip
          title="Rates"
          source={`기준 ${asof} · 수준·범위 자리 % · Δ·3M C+R bp`}
          columns={[
            /*  ★★★ **단위가 머리에 붙은 열은 폭도 스프레드의 수를 쓴다.**
                [OWNER_RULES §3] 「표의 **단위는 열 머리에** 둔다」라 머리가 `1Y 자리 %` ·
                `3M C+R bp` 로 길어졌는데, `_colw::NUM_W` 의 53·69 는 **단위 없는 머리**
                (`1Y 자리` · `3M C+R`)에서 잰 수다 ⇒ 그대로 쓰면 머리가 칸을 넘는다.
                실측 2026-12-01 `check_hscroll@1920x911`: `th.1Y 자리 %` **53 ← 65(+12)** ·
                `th.3M C+R bp` **69 ← 76(+7)** — 패널 안 가로 넘침은 금지다(아침 브리프).
                ⇒ **`/curve/spreads` 가 같은 머리를 이미 재 뒀다** — `1Y 자리 %` **72** ·
                  `3M C+R bp` **78**. 그 수를 그대로 쓴다(정본이 스프레드다).
                ⛔ `NUM_W` 의 값을 올려 풀지 않았다 — `curve/vol` 과 `curve/spreads` 가 같은
                  표를 쓰고 그 둘의 머리에는 단위가 없어서, 올리면 **남의 화면이 넓어진다.**
                합 36 + 129 + 72 + 69 + 72 + 78 = **456** ≤ 쓸 폭 464. */
            { label: '수준 %', width: NUM_W.pct },
            { label: `Δ ${periodLabel} bp`, width: NUM_W.cr },
            { label: `${RANGE_HEAD} %`, width: 80, help: RANGE_POS_DEF },
            { label: '3M C+R bp', width: 78 },
          ]}
          /*  ★★★ **이름 열의 천장을 129 로 내려 백분위 열에 7px 을 줬다** [OWNER 2026-11-30]. */
          labelCap={129}
          groups={groups}
          checked={checked}
          onToggle={toggle}
          //   ★ 「국고 expanded, others collapsed」 [OWNER 2026-12-01 15:15].
          initialCollapsed={['IRS', '국채선물', 'OIS']}
          actions={
            <HStack gap={2} vAlign="center">
              <SegmentedControl
                label="기간"
                value={period}
                onChange={(v) => setPeriod(v as PeriodId)}
              >
                {PERIODS.map((p) => (
                  <SegmentedControlItem key={p.id} value={p.id} label={p.label} />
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
          <Panel
            id="rates.history"
            title="Rates history"
            source={source}
            fill
            actions={
              <SegmentedControl label="창" value={range} onChange={(v) => setRange(v as RangeId)}>
                {RANGES.map((r) => (
                  <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
                ))}
              </SegmentedControl>
            }
          >
            <ChartLegend series={legend} onRemove={toggle} />
            {helper && (
              <Text type="supporting" color="secondary">
                {helper}
              </Text>
            )}
            <SeriesChart
              dates={shownDates}
              series={lines}
              digits={3}
              height="fill"
              label={`금리 이력 ${lines.length}계열 · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`}
            />
          </Panel>

          <HeatTable
            title="Rates matrix · 묶음 × 테너"
            source={`기준 ${matrixAsof} · 수준 % · 테너 ${matrix.cols.length}`}
            info={`칸은 그 묶음·테너의 수준(%)이고 색 칩이 1D 변화(bp)와 1년 범위 자리(%)를 읽는다 · 열은 ${matrix.rows
              .map((r) => r.label)
              .join('·')} 모두가 가진 테너만 표시된다 · 칸을 누르면 그 줄이 그림에 표시된다 · 못 구한 칸은 회색 빼기표`}
            good="down"
            rowHead="묶음"
            rowLabels={matrix.rows.map((r) => r.label)}
            colLabels={matrix.cols}
            cells={heatCells}
            unit="%"
            onPick={toggle}
          />
        </VStack>
      </StackItem>
    </HStack>
  )
}
