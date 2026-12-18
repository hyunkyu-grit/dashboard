'use client'

/* ★ **틀만 옮겼다 (2026-11-16 · `apps/web` → `apps/web-astryx`).** 패널 안쪽은 건드리지
 *   않았다 — 옛 `.cv-body/.cv-list/.cv-right`(`globals.css` 의 flex 세 줄)를 Astryx
 *   `HStack`/`VStack`/`StackItem` 으로 바꾼 것이 전부다. 이 앱엔 Tailwind·globals.css 가
 *   없어서 그 클래스가 빈 글자가 되고 세 열이 통째로 무너진다.
 *   비율은 옛 값 그대로 — 왼쪽 목록 **540px**(옛 `flex: 3 1 520px` 의 1440 실측 539px) ·
 *   오른쪽은 남는 자리 전부. 1280 아래에서 접히는 것도 같다(`wrap`). */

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
} from '@/src/ui/finance/formatters'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {deltaText} from '../../home/now/_fmt'
import { Panel } from '@/src/ui/shell/Panel'

/* 스프레드 탭 — 커브 · 플라이 · 본드스왑 BSS · 퓨처스왑 FSW.
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   구성은 그대로 — 왼쪽 목록 · 오른쪽 위 그림 · 오른쪽 아래 행렬 셋.
 *
 * ★★ **부호를 뒤집지 않는다.** `bondswap` = IRS − 현물 · `futureswap` = IRS − 선물내재.
 *   덤프가 그 부호로 셈했고 레거시도 그렇다. 화면에서 뒤집으면 **같은 스프레드가 두 자리에서
 *   반대 부호**가 되고, 그 차이를 발견하는 날은 보통 포지션을 잡은 다음이다.
 *
 * ⚠ **행렬 열 이름은 `lib/sectors.ts` 에서 온다.** 명세 본문의 「산금 AAA」는 덤프 이름이고
 *   Visual spec 이 「Do not show dump names」로 덮는다 — 같은 문서 안에서 뒤가 이긴다.
 */

export type SpreadRow = {
  id: string
  /** 목록에 서는 짧은 이름(`3s10s`). */
  name: string
  /** 덧말(`10Y vs 3Y`). */
  note: string
  level: number | null
  chgs: Record<string, number | null>
  pct: number | null
  /** 3M C+R(bp) — 다리별 C+R 을 **수준과 같은 가중치**로 합친 것. 못 재면 `null`. */
  cr: number | null
  history: (number | null)[] | null
}

const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'd5', label: '1W' },
  { id: 'd21', label: '1M' },
  { id: 'ytd', label: 'YTD' },
  { id: 'd250', label: '1Y' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

/*  ⚠⚠ **커브·플라이가 아직 국고 다리다 — 오너 결정과 어긋나고, 화면이 그 사실을 적는다.**
    [OWNER 2026-11-30] 「커브와 플라이 거래는 **IRS 만**이다.」
    실측 2026-11-30: `curve_hist.json::matrix.lanes` 는 **여덟**(KTB · MSB · 섹터 여섯)이고
    **IRS 레인이 없다**(칸 168 = 21쌍 × 8레인). 화면이 IRS 다리를 지어 쓰는 길은 두 번 막힌다:
      ⑴ 「화면은 셈하지 않는다」(CLAUDE.md)
      ⑵ `risk.json` 은 09:25 바퀴이고 `curve_hist.json` 은 16:10 바퀴다 — **기준일이 다른
         두 파일을 빼는 것**이고 그것이 이 리포가 못박은 금지다.
    ⇒ 고칠 자리는 **덤프**다(`dump_curve_hist.py` 가 이미 `matrix.irsTable`·`irsRows` 를
      들고 있다 — 레인 한 줄을 더 내면 화면은 `lane` 열쇠 한 글자다). `docs/SHARED_QUEUE.md`.
    ⇒ 그때까지 **묶음 머리가 「국고 다리」라고 적는다** — 조용히 IRS 라 부르지 않는다. */
const GROUPS = [
  { id: 'curve', label: '커브', note: '긴 테너 − 짧은 테너 · 국고 다리(IRS 열 대기)' },
  { id: 'fly', label: '플라이', note: '2 × 가운데 − 양끝 · 국고 다리(IRS 열 대기)' },
  { id: 'bondswap', label: '본드스왑 BSS', note: 'IRS − 현물' },
  { id: 'futureswap', label: '퓨처스왑 FSW', note: 'IRS − 선물내재' },
] as const

/** 묶음 ⓘ — 왜 국고 다리인가. 묶음 머리 글자는 짧게 두고 까닭은 여기 둔다. */
const LEG_GAP =
  '커브·플라이는 [OWNER 2026-11-30] \'IRS 만\'인데 `curve_hist.matrix` 에 IRS 열이 없다 ' +
  '(열 여덟: 국고·통안·섹터 여섯). 화면이 risk.json 에서 다리를 빼면 기준일이 다른 두 ' +
  '파일을 빼는 것이라 안 한다. 덤프가 IRS 열을 낼 때 이 줄이 바뀐다. ' +
  'IRS 로 가면 30Y 다리가 없어 10s30s·5s10s30s 둘은 그때도 표시되지 못한다.'

/** 줄 이름 앞에 붙는 약어 — 커브·플라이는 이름(`3s10s`)이 이미 제 뜻을 든다. */
const PREFIX: Record<string, string> = {
  bondswap: 'BSS ',
  futureswap: 'FSW ',
}

/*  ⛔ **`PCA_Z_DEF`·`zCell`·`Z_BOLD`·`SpreadRow.pcaZ` 를 지웠다** [OWNER 2026-11-26 B6].
    그 넷은 `IRS z` 열 **하나만** 섬기던 것들이고, 열이 없으면 「쓰이지 않는 정의」로 남아
    다음 사람이 그 열이 어딘가에 선다고 믿는다. 뺀 까닭과 되살릴 길은
    `docs/DECISIONS.md` 2026-11-26 항목에 적혀 있다. */
const MATRIX_INFO =
  '칸을 누르면 그 줄의 국고 계열이 그림에 표시된다 · 못 구한 칸은 회색 빼기표 · 농도 범례는 안 단다(코이핀 행렬 둘 다 없다)'

/*  ★ 열 머리를 **줄였다** [OWNER 2026-11-20 3단계] — 그때 「1년 범위 위치 %」가 이 표에서
    가장 긴 머리(100px)였고 일곱 열이 540 칸을 넘겼다. 뜻은 ⓘ 가 그대로 적는다
    (`RANGE_POS_DEF`). 등록: `docs/RULE_CHANGES.md`. */
const RANGE_HEAD = RANGE_POS_HEAD

export function SpreadsTab({
  rows,
  dates,
  matrix,
  asof,
  source,
  info,
}: {
  rows: Record<string, readonly SpreadRow[]>
  dates: readonly string[]
  matrix: {
    rows: readonly { id: string; label: string }[]
    cols: readonly string[]
    /** 칸 — 수준(bp)·1D 변화(bp)·1Y 자리(%). 행렬의 색 토글이 뒤 둘을 읽는다. */
    cells: readonly (readonly { value: number | null; d1: number | null; pct: number | null }[])[]
  }
  asof: string
  source: string
  /** 화면에 안 적는 원천·셈 설명 — ⓘ 로 간다. */
  info: string
}) {
  const [checked, setChecked] = useState<string[]>(['sp-3s10s', 'sp-2s10s'])
  const [period, setPeriod] = useState<PeriodId>('d1')
  const [range, setRange] = useState<RangeId>('1y')

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const all = useMemo(() => GROUPS.flatMap((g) => rows[g.id] ?? []), [rows])

  const cut = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? dates.length
    return Math.max(0, dates.length - days)
  }, [range, dates.length])

  /** 고른 **차례**가 색을 정한다 — `checked` 순서로 모은다. */
  const lines = useMemo(
    () =>
      checked
        .map((id) => all.find((r) => r.id === id))
        .filter((r): r is SpreadRow => !!r?.history)
        .map((r) => ({
          id: r.id,
          label: r.name,
          values: (r.history as (number | null)[]).slice(cut),
        })),
    [all, checked, cut],
  )
  const shownDates = useMemo(() => dates.slice(cut), [dates, cut])
  /*  끝 값은 **범례가 글자로** 적는다 — LWC 는 캔버스에 그려 DOM 에 안 남는다
      (`PATTERNS.md` §4). 단위는 bp 라 `cvBp`. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return { id: l.id, label: l.label, last: live.length ? cvBp(live.at(-1)) : undefined }
      }),
    [lines],
  )

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''

  const groups: DenseGroup[] = GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    note: g.note,
    //   커브·플라이만 「왜 국고 다리인가」를 묶음 ⓘ 로 든다(위 ⚠⚠).
    ...(g.id === 'curve' || g.id === 'fly' ? { tip: LEG_GAP } : {}),
    rows: (rows[g.id] ?? []).map((r) => ({
      id: r.id,
      /*  [OWNER 2026-11-16] 「`10Y vs 3Y` 이런 vs 표기는 빼도 됨 — `3s10s`만 해도 알아듣고,
          `현물 6M vs IRS 6M` 도 그냥 `BSS 6M`, `FSW 3Y` 하면 알아듣는다」
          ⇒ 덧말(덤프의 `label`)을 안 내건다. 본드스왑·퓨처스왑은 줄 이름이 테너 하나뿐이라
            **약어를 앞에 붙인다** — 묶음 머리가 스크롤로 사라져도 줄 혼자 읽힌다. */
      label: `${PREFIX[g.id] ?? ''}${r.name}`,
      cells: [
        cvBp(r.level),
        /*  스프레드가 내리면(좁아지면) 데스크에 좋다 — `good='down'`.
            ⛔ **`%` 열을 뺐다** [OWNER 2026-11-30 · `ChgCell`]: 수준이 bp 스프레드라
               퍼센트의 퍼센트이고, 분모가 0 을 지나면 부호까지 뒤집힌다(`PCT_FLOOR_BP 5`
               가드가 그 흉터였다). `ofRate` 기본값이 그 줄을 안 세운다. */
        <ChgCell
          key="chg"
          abs={r.chgs[period] ?? null}
          absText={deltaText(r.chgs[period] ?? null, 1)}
          good="down"
          split="abs"
        />,
        cvPct(r.pct),
        cvBp(r.cr),
      ],
    })),
  }))

  const heatCells: HeatCell[][] = matrix.rows.map((row, ri) =>
    matrix.cols.map((_, ci) => {
      const c = matrix.cells[ri]?.[ci]
      //   국고 열(첫 칸)만 그 줄의 계열과 이어진다 — 나머지 레인은 목록에 없다.
      return {
        value: c?.value ?? null,
        text: cvBp(c?.value),
        d1: c?.d1 ?? null,
        pct: c?.pct ?? null,
        seriesId: ci === 0 && row.id ? row.id : undefined,
      }
    }),
  )

  const first = all.find((r) => r.id === checked[0])

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      {/*  ★ 540 → **476**(2026-11-26) — `IRS z` 열 64px 이 빠져 표가 538 → **474** 다.
             상자는 **표 폭 + 물받이 2**(실측: 표 538 ↔ 상자 538 ↔ VStack 540) 이므로 같이
             내린다. 남은 열은 하나도 안 늘렸고, 빈 자리는 오른쪽 그림·행렬이 받는다. */}
      <VStack gap={2} width={476}>
        <DenseTable
          title="Spreads"
          columns={[
            /*  폭은 **재서** 적는다(`PATTERNS.md` §열 폭) — Astryx 머리 칸은 안 접힌다. */
            { label: '수준 bp', width: 56 },
            /*  ★ **64 — `ChgCell` 의 글리프 몫**(실측 2026-11-30 `check_wrap`: 60 에서
                열두 칸이 접혔다). 이 탭의 변화 칸은 전부 64 이상이다(`../credit/_colw`). */
            { label: `Δ ${periodLabel} bp`, width: 64 },
            //   수 열 폭 — 2026-11-20 1920 실측에서 `+0.75`·`103.55`·`+0.052`·`100.0%` 가 56/52/64px 에서 **두 줄로 접혔다**(Panel 이 Card+Layout 로 서며 표가 패널 폭에 맞아 들어와 보이게 된 것). 수는 한 줄이어야 한다.
            { label: `${RANGE_HEAD} %`, width: 80, help: RANGE_POS_DEF },
            { label: '3M C+R bp', width: 78 },
          ]}
          groups={groups}
          checked={checked}
          onToggle={toggle}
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
          title="Spreads history"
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
          {first && (
            <Text type="supporting" color="secondary">
              {/*  ★ 누구의 수인지 적는다 [OWNER 2026-11-26 2.5c]. */}
              {`${lines.find((l) => l.id === checked[0])?.label ?? ''} ${RANGE_POS_WORD} ${cvPct(first.pct)}%`}
            </Text>
          )}
          <SeriesChart
            dates={shownDates}
            series={lines}
            digits={1}
            height="fill"
            label={`스프레드 이력 ${lines.length}계열 · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`}
          />
          {/*  부연설명 한 줄을 걷었다 [OWNER 2026-11-12 「부연설명 필요없어」 · 2026-11-20 승인] — docs/RULE_CHANGES.md */}
        </Panel>

        <HeatTable
          title="Spread matrix · IRS · col − row"
          source={`기준 ${asof} · 커브 일곱 × 열 ${matrix.cols.length}`}
          info={MATRIX_INFO}
          good="down"
          rowHead="행"
          rowLabels={matrix.rows.map((r) => r.label)}
          colLabels={matrix.cols}
          cells={heatCells}
          unit="bp"
          onPick={toggle}
        />
        </VStack>
      </StackItem>
    </HStack>
  )
}
