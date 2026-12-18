'use client'

import { Button } from '@astryxdesign/core/Button'
import { HStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { CurveSectionChart } from '@/src/ui/chart/CurveSectionChart'
import { ChartLegend } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { type PillColumn, RankPills } from '@/src/ui/data/RankPills'
import {
  RANGE_POS_DEF,
  RANGE_POS_WORD,
  cvBp,
  cvChg,
  cvPct,
  cvRate,
  cvWiden,
} from '@/src/ui/finance/formatters'
import { Panel } from '@/src/ui/shell/Panel'

/* 크레딧 탭 — **상단 「크레딧」 섹션 셋이 여기로 들어왔다.**
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   구성 그대로 — 왼쪽 목록 · 오른쪽 위 등급 커브 · 오른쪽 아래 변화 순위 셋.
 *
 * [OWNER 2026-11-04 명세] 「크레딧 tab merges both 스프레드 사다리 and 등급 커브·DTS into
 *  one list + one chart + rankings; 발행사 hidden, 호가 두께 moves to 호가.」
 *
 * ★★★ **섹터는 코드로 잇고 글자는 `lib/sectors.ts` 에서만 나온다.** 이 화면에 들어오는
 *   이름이 셋이다 — 덤프 「산금채 AAA」 · 레거시 universe 「산금」 · 레거시 DTS 「산금채 AAA」.
 *   셋 다 안 쓰고 `KDB → 특은채` 하나를 쓴다. 이름으로 이었으면 이 줄이 조용히 빠졌다.
 *
 * ★★ **「좋은가」 글자와 그 설명 문단을 지웠다**(명세). 색이 이미 그 말을 하고, 글로 또 적으면
 *   판단이 두 자리에 살게 된다 — 그리고 둘이 갈리는 날이 온다.
 *
 * ⚠ **벌어짐(DTS)의 기준일이 다르다.** 목록·그림은 `credit_curve`(한 날), 벌어짐·평소는
 *   레거시 DTS(다른 날)다. 그래서 **bp 를 두 번 안 찍는다** — DTS 의 `nowBp` 는 안 쓰고
 *   비율(`z`)과 평소만 쓴다. 날짜는 그 열 머리에 적는다. 명세의 「the tab must use one date」는
 *   **같은 수가 두 날짜로 두 번 서지 않게** 하라는 것이고, 그 조건은 지킨다.
 */

export type CreditCell = {
  tenor: string
  /** 국고 대비 bp. */
  spread: number | null
  chgs: Record<string, number | null>
  /** 벌어짐 — DTS 의 `z`. **z 가 아니다**(비율이라 σ 가 아니다). */
  widen: number | null
  /** 평소 bp — DTS 의 `meanBp`. */
  mean: number | null
  /** 수준 %. */
  yield: number | null
  /** 국고 대비 스프레드의 1년·3년 자리(%). 명세의 「1Y·3Y」. */
  pct: number | null
  pct3y: number | null
  /** **수준**(금리)의 3년 자리(%). 명세의 「금리 3Y」 — 스프레드 자리와 다른 수다. */
  yield3y: number | null
}

export type CreditSector = {
  code: string
  label: string
  rows: readonly CreditCell[]
  /** 단면 그림에 쓸 국고 대비 bp — 테너 열하나. */
  section: readonly (number | null)[]
  /** 수준 % — 단면의 다른 보기. */
  levels: readonly (number | null)[]
}

const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'd5', label: '5D' },
  { id: 'd21', label: '21D' },
  { id: 'mtd', label: 'MTD' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

const TILE_GROUPS = [
  { id: 'public', label: '공공', codes: ['MSB', 'SPB', 'KDB'] },
  { id: 'fin', label: '금융', codes: ['BD', 'CARD', 'OFB'] },
  { id: 'corp', label: '회사채', codes: ['CB1'] },
] as const

export function CreditTab({
  sectors,
  sectionTenors,
  pairs = [],
  asof,
  dtsAsof,
  info,
  sectionNote,
  mtdFrom,
}: {
  sectors: readonly CreditSector[]
  sectionTenors: readonly string[]
  /** 등급·섹터 간 쌍 — 목록 **맨 아래 묶음**으로만 선다(명세). 단면·순위에는 안 선다. */
  pairs?: readonly CreditSector[]
  asof: string
  dtsAsof: string | null
  info: string
  /** MTD 가 **무엇 대비**인가(전월 마지막 영업일). 못 세면 `null` 이고 그 칸을 끈다. */
  mtdFrom: string | null
  /** 단면에서 뺀 섹터를 적는 한 줄. */
  sectionNote: string
}) {
  /** 기본은 **전부 켜짐** — 단면은 일곱 선을 같이 보는 그림이다(색이 일곱 다 다르다). */
  const [checked, setChecked] = useState<string[]>(() => sectors.map((s) => `sec-${s.code}`))
  /*  [OWNER 2026-11-04] 「default the toggle to 21D, disable MTD with a tooltip giving
      the reason」 — **셀 수 있으면 MTD 가 기본**이고, 못 세면 21D 로 떨어뜨리고 MTD 를 끈다.
      ⚠ 0 으로 채우지 않는다. 「안 움직였다」와 「못 쟀다」는 다른 말이다(CLAUDE.md). */
  const [period, setPeriod] = useState<PeriodId>(mtdFrom ? 'mtd' : 'd21')
  /*  기본 **6/6**(FIX_SPEC §4.4) — 1Y·3Y·금리 3Y 가 첫 화면에 서야 한다. 토글은 남는다. */
  const [wide, setWide] = useState(true)
  /* 목업 06 — 섹터당 3Y 한 줄이 기본. 「전체」가 테너 넷을 편다. */
  const [tenorView, setTenorView] = useState<'3Y' | 'all'>('3Y')
  const [view, setView] = useState<'단면' | '시계열'>('단면')
  const [metric, setMetric] = useState<'국고 대비 bp' | '수준 %'>('국고 대비 bp')

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''
  /*  MTD 는 **무엇 대비인지**가 날짜다 — 적지 않으면 「이번 달 들어」가 어디부터인지 모른다. */
  const chgHead =
    period === 'mtd' && mtdFrom ? `Δ MTD bp ${mtdFrom.slice(5)}` : `Δ ${periodLabel} bp`
  /*  기준일이 다른 열에는 **그 날짜를 머리에 적는다** — 적지 않으면 옆 칸과 같은 날로 읽힌다. */
  const widenHead = dtsAsof && dtsAsof !== asof ? `벌어짐 ${dtsAsof.slice(5)}` : '벌어짐'
  const meanHead = dtsAsof && dtsAsof !== asof ? `평소 bp ${dtsAsof.slice(5)}` : '평소 bp'

  /*  폭은 **재서** 적는다(`PATTERNS.md` §열 폭) — Astryx 머리 칸은 안 접힌다. */
  const columns = wide
    ? [
        { label: '스프레드 bp', width: 84 },
        { label: chgHead, width: 104 },
        { label: widenHead, width: 96 },
        { label: '수준 %', width: 60 },
        //   D1(defs-lock): 「1년 자리」는 min-max 자리이고 낱말·정의는 `lib/format.ts`
        //   한 곳이다. 열 머리는 짧게, 정의는 `help`(툴팁)로 — 스프레드·금리 셋 다 같은 통계다.
        { label: '스프레드 1Y %', width: 96, help: `스프레드의 ${RANGE_POS_WORD}(1년) — ${RANGE_POS_DEF}` },
        { label: '스프레드 3Y %', width: 96, help: `스프레드의 ${RANGE_POS_WORD}(3년) — ${RANGE_POS_DEF}` },
        { label: '금리 3Y %', width: 76, help: `수준(금리)의 ${RANGE_POS_WORD}(3년) — ${RANGE_POS_DEF}` },
        { label: meanHead, width: 104 },
      ]
    : [
        { label: '스프레드 bp', width: 84 },
        { label: chgHead, width: 104 },
        { label: widenHead, width: 96 },
      ]

  const groups: DenseGroup[] = [...sectors, ...pairs].map((s) => ({
    id: s.code,
    label: s.label,
    //   쌍은 섹터색도 체크칸도 없다 — 그림에 안 서므로 고를 것이 없다. 덧말로 묶음을 말한다.
    //   계열색 점은 `DenseTable` 이 **고른 차례**로 찍는다 — 목록과 그림이 늘 같다.
    ...(pairs.includes(s) ? { note: '등급·섹터 간' } : { note: s.code, pickId: `sec-${s.code}` }),
    rows: s.rows.filter((r) => tenorView === 'all' || pairs.includes(s) || r.tenor === '3Y').map((r) => ({
      id: `cr-${s.code}-${r.tenor}`,
      label: r.tenor,
      cells: wide
        ? [
            cvBp(r.spread),
            cvChg(r.chgs[period] ?? null),
            cvWiden(r.widen),
            cvRate(r.yield),
            cvPct(r.pct),
            cvPct(r.pct3y),
            cvPct(r.yield3y),
            cvBp(r.mean),
          ]
        : [cvBp(r.spread), cvChg(r.chgs[period] ?? null), cvWiden(r.widen)],
      //   줄 자신은 계열색 지도에 없다 — 섹터색을 쓴다. 목록은 고르기만 하고
      //   그림은 **섹터 단위**로 선다(명세의 단면이 섹터마다 한 선이다).
      pickable: false,
    })),
  }))

  /** 단면 — 섹터마다 한 선. 테너를 **다 못 채운 섹터는 아예 뺀다**(명세: 통안).
   *
   * ⚠ 「값이 하나라도 있으면 그린다」로 두면 **주석이 거짓말을 한다** — 「뺐다」고 적어 놓고
   *   반쪽 선을 긋고 빈 구간 음영까지 깔려 「자료가 이상하다」로 읽힌다(실측 2026-11-04). */
  const lines = useMemo(() => {
    const src = metric === '국고 대비 bp' ? 'section' : 'levels'
    return sectors
      .filter((s) => checked.includes(`sec-${s.code}`))
      .filter((s) => (s[src] as readonly (number | null)[]).every((v) => v != null))
      .map((s) => ({
        id: `sec-${s.code}`,
        label: s.label,
        values: s[src] as readonly (number | null)[],
      }))
  }, [sectors, metric, checked])

  /*  끝 값은 **범례가 글자로** 적는다 — LWC 는 캔버스에 그려 DOM 에 안 남는다
      (`PATTERNS.md` §4). 단면은 bp 또는 % 라 보기에 따라 서식이 갈린다. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        const last = live.at(-1)
        return {
          id: l.id,
          label: l.label,
          last: last == null ? undefined : metric === '국고 대비 bp' ? cvBp(last) : cvRate(last),
        }
      }),
    [lines, metric],
  )

  /* 목업 06: 열 셋(공공·금융·회사채). 알약 = 「섹터 테너」, 0선 위 좁힘(초록)·아래 벌어짐(빨강). */
  const tiles: PillColumn[] = TILE_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    pills: sectors
      .filter((s) => (g.codes as readonly string[]).includes(s.code))
      .flatMap((s) =>
        s.rows.map((r) => ({
          id: `tile-${s.code}-${r.tenor}`,
          label: `${s.label} ${r.tenor}`,
          value: r.chgs[period] ?? null,
          text: cvChg(r.chgs[period] ?? null),
          seriesId: `sec-${s.code}`,
        })),
      ),
  }))

  const tenorViews = [
    { id: '3Y' as const, label: '3Y' },
    { id: 'all' as const, label: '전체' },
  ]
  const MTD_OFF = '전월 영업일이 덤프에 없다 — MTD 를 못 센다(0 으로 채우지 않는다)'
  /*  ⚠ Astryx `SegmentedControl` 의 `disabledMessage` 는 **묶음 전체**에만 붙는다 —
      한 칸만 끄고 까닭을 다는 자리가 없다(`GAPS.md` G6). 까닭은 패널 ⓘ 에 붙인다. */
  const listInfo = mtdFrom ? info : `${info}\n${MTD_OFF}`

  return (
    <div className="cv-body">
      <div className="cv-list">
        <DenseTable
          title="크레딧"
          columns={columns}
          groups={groups}
          checked={checked}
          onToggle={toggle}
          actions={
            <HStack gap={2} vAlign="center">
              <SegmentedControl
                label="테너"
                value={tenorView}
                onChange={(v) => setTenorView(v as '3Y' | 'all')}
              >
                {tenorViews.map((t) => (
                  <SegmentedControlItem key={t.id} value={t.id} label={t.label} />
                ))}
              </SegmentedControl>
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
              {/*  글자가 **토글된다**(`열 6/6` ↔ `열 3/6`) — 두 칸짜리 고르개로 바꾸면
                   두 글자가 늘 같이 서서 이름표가 달라진다(축 A). */}
              <Button
                label={`열 ${wide ? '6/6' : '3/6'}`}
                variant="secondary"
                size="sm"
                aria-pressed={wide}
                onClick={() => setWide((w) => !w)}
              />
              <Tooltip content={listInfo}>
                <Text type="supporting" color="secondary" aria-label={listInfo}>
                  i
                </Text>
              </Tooltip>
            </HStack>
          }
        />
      </div>

      <div className="cv-right">
        <Panel
          title="등급 커브"
          source={`기준 ${asof}`}
          fill
          actions={
            <HStack gap={2} vAlign="center">
              <SegmentedControl
                label="보기"
                value={view}
                onChange={(v) => setView(v as '단면' | '시계열')}
              >
                <SegmentedControlItem value="단면" label="단면 (만기별)" />
                <SegmentedControlItem value="시계열" label="시계열" />
              </SegmentedControl>
              <SegmentedControl
                label="무엇을"
                value={metric}
                onChange={(v) => setMetric(v as '국고 대비 bp' | '수준 %')}
              >
                <SegmentedControlItem value="국고 대비 bp" label="국고 대비 bp" />
                <SegmentedControlItem value="수준 %" label="수준 %" />
              </SegmentedControl>
            </HStack>
          }
        >
          <ChartLegend series={view === '단면' ? legend : []} onRemove={toggle} />
          {/*  ⚠ 가로축이 **만기**다(시간이 아니다) — 자리는 `curveAxis` 의 **로그**이고
               축 글자는 테너로 되돌린다([OWNER 2026-11-09] 「로그스케일」). */}
          <CurveSectionChart
            tenors={sectionTenors}
            series={view === '단면' ? lines : []}
            digits={metric === '국고 대비 bp' ? 1 : 3}
            height="fill"
            label={`등급 커브 ${view} · ${metric} · ${view === '단면' ? lines.length : 0}계열`}
          />
          <Text type="supporting" color="secondary">
            {view === '단면'
              ? sectionNote
              : '시계열 — 섹터×만기의 일별 이력이 덤프에 없다(credit_curve 는 단면만 든다). 자료가 생기면 여기 선다.'}
          </Text>
        </Panel>

        <RankPills
          title={`변화 순위 — Δ ${periodLabel}`}
          source={`기준 ${asof} · 좁혀진 것이 위`}
          info={info}
          columns={tiles}
          good="down"
          onPick={toggle}
        />
      </div>

      {dtsAsof && dtsAsof !== asof && (
        <span className="sr-only">
          벌어짐·평소의 기준일은 {dtsAsof} 로 목록의 {asof} 와 다르다
        </span>
      )}
    </div>
  )
}
