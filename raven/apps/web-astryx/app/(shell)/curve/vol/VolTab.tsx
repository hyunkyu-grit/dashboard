'use client'

import { HStack } from '@astryxdesign/core/Layout'
import { VStack, StackItem } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { CurveSectionChart } from '@/src/ui/chart/CurveSectionChart'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { ChgCell } from '@/src/ui/data/ChgCell'
import { cvPct, cvSigma, cvSigmaChg } from '@/src/ui/finance/formatters'
import { Panel } from '@/src/ui/shell/Panel'
import { MISSING, signed } from '@/lib/format'

/* 커브 › 변동성.
 *
 * ★★★ **2026-11-30 · S5 — 「어수선하다」의 까닭은 밀도가 아니라 «중복»이었다**
 *   [OWNER 2026-11-30] 「`curve/vol` 이 지금 어수선하다 — 그걸 고쳐라.」
 *   사진(1920×911)에서 잰 것 다섯과 고친 것:
 *
 *   ① 왼쪽 표가 y=757 에서 끝나는데 카드는 886 까지 ⇒ **빈자리 129px**
 *   ② `σ60` 묶음 여덟 줄의 **열 셋이 전부 `-`**(전일대비·분포 자리·1σ 손익) = 죽은 칸 24개
 *      ⇒ ①②: **묶음 둘을 하나로 합쳤다.** 테너가 줄이고 σ20·σ60·σ250 이 **열**이다.
 *        줄이 열여섯 → 여덟이고 죽은 칸이 0 이다.
 *   ③ 오른쪽 아래 `Distribution rank` 가 y=676 에서 끝나는데 카드는 886 ⇒ **빈자리 210px**
 *   ④ ★★★ **그 알약 여덟이 왼쪽 표의 열과 «같은 수»다** — 「분포 자리」 보기는 `r.pct`,
 *      「1D 변화」 보기는 `r.chg` 이고 **둘 다 표에 열로 서 있다**(3Y 81.0 ↔ 81.0).
 *      한 화면에 같은 수가 두 번 = MECE 위반이고 합격/불합격 규칙이다
 *      ⇒ **그 판을 지웠다. 수는 하나도 안 잃는다** — 두 보기가 둘 다 표의 열이다.
 *   ⑤ 위 그림이 보기 토글 뒤에 숨어 **단면과 시계열 중 하나만** 보였다
 *      ⇒ **둘을 갈라 늘 같이 세운다**(위 줄 = 만기별 단면 · 아래 줄 = 시계열).
 *        「대시보드지 보고서가 아니다」 — 자료가 둘 다 있는데 토글 뒤에 숨길 까닭이 없다.
 *
 * ★ **키 규칙**: 표 카드는 **제 자연 높이**로 서고(위 줄은 `fill` 이 아니다) 남는 키는
 *   **아래 줄의 그림**이 먹는다. 그래서 911 ↔ 1080 의 169px 차가 전부 그림으로 가고
 *   표 아래가 안 빈다 — ① 이 두 창에서 같이 닫힌다.
 *
 * ★★ **σ 는 찾을 자료가 아니라 셈하는 수다.** `lib/risk.ts` 가 `risk.json::swap.levels`
 *   에서 굴린다(`volRows`). 화면은 읽기만 한다.
 */
export type VolRow = {
  tenor: string
  sigma20: number | null
  sigma60: number | null
  sigma250: number | null
  chg: number | null
  p10: number | null
  median: number | null
  p90: number | null
  pct: number | null
}

export type VolTrend = { tenor: string; dates: readonly string[]; values: readonly (number | null)[] }

/** 하루로 바꾸는 자 — 연율 bp ÷ √영업일. 상수는 `lib/risk.ts` 것과 같다. */
const TRADING_DAYS = 252
/** 명목 단위 — `risk.json::notionalEok` 와 같은 100억. 바뀌면 그 값을 받아 와야 한다. */
const NOTIONAL_EOK = 100

/** σ(연율 bp) → **1σ 손익**(만원, 100억 명목). DV01 이 없으면 **셈하지 않는다**. */
export function sigmaPnl(sigmaAnnualBp: number | null, dv01: number | undefined): number | null {
  if (sigmaAnnualBp == null || !Number.isFinite(sigmaAnnualBp) || dv01 == null) return null
  //   DV01 단위가 **백만원/bp**(100억 기준)이라 만원으로 100 을 곱한다.
  return (sigmaAnnualBp / Math.sqrt(TRADING_DAYS)) * dv01 * 100
}

/** 가운데가 빈 자리를 **앞 값으로 잇는다** — 선에 구멍을 내지 않는다(명세). */
function fillForward(values: readonly (number | null)[]): (number | null)[] {
  const out: (number | null)[] = []
  let last: number | null = null
  for (const v of values) {
    if (v != null && Number.isFinite(v)) last = v
    out.push(last)
  }
  return out
}

export function VolTab({
  rows,
  trend,
  trend60,
  dv01,
  asof,
  source,
  rules,
  distLabel,
}: {
  rows: readonly VolRow[]
  trend: readonly VolTrend[]
  trend60: readonly VolTrend[]
  /** 테너 → DV01(100억 명목 · 백만원/bp). `risk.json::dv01` 그대로다. */
  dv01: Record<string, number>
  asof: string
  source: string
  rules: string
  /** 분포를 잰 창을 **글자로** — 그림과 표가 같은 창을 쓴다는 것을 보이는 자리. */
  distLabel: string
}) {
  const [win, setWin] = useState<'σ20' | 'σ60'>('σ20')
  //   기본은 **3Y 하나** — 여덟을 다 켜면 시계열이 실타래가 된다(명세).
  const [checked, setChecked] = useState<string[]>(['3Y'])

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const tenors = rows.map((r) => r.tenor)

  /* ── 왼쪽 목록 — **테너 여덟 한 묶음** ────────────────────────────────────── */
  //   ⚠ **이름 열을 적지 않는다** — `DenseTable` 이 줄 이름과 체크칸을 스스로 세운다.
  /*  폭 예산(실측 규약 · `../credit/_colw` 머리말): 이름 112 + 체크 36 = 148 을 540 에서
      빼면 수 열에 **378** 이 남는다. 아래 여섯이 전부 **64** 라 합이 **384** 인데, 이름
      칸은 **천장이지 고정폭이 아니다**(`DenseTable` 이 글자에서 잰다 — 줄 이름이 테너뿐
      이라 실제로는 112 보다 한참 좁다). 재는 자는 `check_wrap` 의 여유 8px 규칙이다.
      ⚠ 이름 천장을 112 로 내린 까닭: 이 표의 줄 이름은 테너뿐이고 가장 긴 것이 `1.5Y` 다. */
  const columns = [
    { label: 'σ20', width: 64, help: `σ · 종가 표본 표준편차 × √${TRADING_DAYS} · 창 20영업일` },
    { label: 'σ60', width: 64, help: '같은 식, 창 60영업일' },
    { label: 'σ250', width: 64, help: '같은 식, 창 250영업일' },
    /*  ★ **64 — `ChgCell` 이 글리프를 달아 글자보다 넓다**(실측 2026-11-30 `check_wrap`:
        52 에서 여덟 줄이 다 접혔다). 이 탭의 변화 칸은 전부 64 이상이다(`_colw::chg`). */
    { label: 'Δ전일', width: 64, help: 'σ20 자체의 하루 변화(bp)' },
    /*  ★ **64 — 머리 글자가 정한 폭이다.** 「정의역의 가장 넓은 값」은 몸통(`100.0` = 53)
        인데 이 열은 **머리가 몸통보다 넓다**(실측: 53 → 가로 넘침 8px · 61 → 머리가 접힘)
        ⇒ 둘 중 넓은 쪽이 폭이다(`../credit/_colw` 머리말). */
    { label: '분포 자리', width: 64, help: `지난 ${distLabel} 분포에서 오늘 σ20 의 자리(%)` },
    {
      label: '1σ 손익',
      width: 64,
      help: `명목 ${NOTIONAL_EOK}억 · 만원 · σ20 ÷ √${TRADING_DAYS} × DV01(금리 화면과 같은 규약)`,
    },
  ]

  const groups: DenseGroup[] = [
    {
      id: 'sigma',
      label: 'σ',
      note: '연율 bp · 창 20·60·250영업일',
      rows: rows.map((r) => ({
        id: r.tenor,
        label: r.tenor,
        cells: [
          cvSigma(r.sigma20),
          cvSigma(r.sigma60),
          cvSigma(r.sigma250),
          /*  σ 자체의 변화다 — **좋/나쁨이 없다**(포지션을 알아야 말할 수 있고 화면은
              포지션을 모른다) ⇒ `good='none'`. bp 라 % 줄도 안 선다(`ofRate` 기본). */
          <ChgCell key="chg" abs={r.chg} absText={cvSigmaChg(r.chg)} good="none" />,
          cvPct(r.pct),
          pnlCell(sigmaPnl(r.sigma20, dv01[r.tenor])),
        ],
        tip:
          `${r.tenor} — σ20 ${cvSigma(r.sigma20)} · σ60 ${cvSigma(r.sigma60)} · σ250 ${cvSigma(r.sigma250)}bp · ` +
          `지난 ${distLabel} 분포 P10 ${cvSigma(r.p10)} · 중앙 ${cvSigma(r.median)} · P90 ${cvSigma(r.p90)}bp · ` +
          `DV01 ${dv01[r.tenor] == null ? MISSING : dv01[r.tenor].toFixed(2)} 백만원/bp(명목 ${NOTIONAL_EOK}억)`,
      })),
    },
  ]

  /* ── 위 오른쪽 — 만기별 σ 단면 ───────────────────────────────────────────── */
  const sectionLine = useMemo(
    () => [
      {
        id: 'today',
        label: win === 'σ20' ? '오늘 σ20' : '오늘 σ60',
        values: rows.map((r) => (win === 'σ20' ? r.sigma20 : r.sigma60)),
      },
    ],
    [rows, win],
  )

  /*  콘 — 지난 분포의 P10 · 중앙값 · P90.
      ⚠ **σ20 의 분포다.** σ60 을 보고 있을 때는 안 그린다 — 남의 분포를 얹으면 오늘 값이
        엉뚱한 자리에 선 것처럼 읽힌다. */
  const band =
    win === 'σ20'
      ? {
          lo: rows.map((r) => r.p10),
          mid: rows.map((r) => r.median),
          hi: rows.map((r) => r.p90),
        }
      : null

  /* ── 아래 — σ 시계열(전폭) ───────────────────────────────────────────────── */
  const picked = checked.filter((id) => tenors.includes(id))
  const src = win === 'σ20' ? trend : trend60
  const lines = useMemo(
    () =>
      picked.flatMap((t) => {
        const s = src.find((x) => x.tenor === t)
        return s ? [{ id: t, label: `${t} ${win}`, values: fillForward(s.values) }] : []
      }),
    [picked, src, win],
  )
  const dates = src[0]?.dates ?? []
  const legend = lines.map((l, i) => ({ id: l.id, label: l.label, at: i }))

  const winPick = (
    <SegmentedControl label="창" value={win} onChange={(v) => setWin(v as 'σ20' | 'σ60')}>
      <SegmentedControlItem value="σ20" label="σ20" />
      <SegmentedControlItem value="σ60" label="σ60" />
    </SegmentedControl>
  )

  return (
    <VStack gap={2} height="100%">
      {/*  ★ 위 줄은 **`fill` 이 아니다** — 표가 제 자연 높이(≈365)로 서고 그림이 그 키에
           맞춘다. 아래 줄이 남는 키를 다 먹으므로 표 아래가 두 창에서 안 빈다. */}
      <HStack gap={2} vAlign="stretch">
        <VStack gap={2} width={540}>
          <DenseTable
            /*  ★ 1440×900 에서 표가 아래를 잘라 먹던 자리 — `fit.ts::noShrink` 머리말. */
            noClip
            title="Volatility"
            source={source}
            info={rules}
            columns={columns}
            labelCap={112}
            groups={groups}
            checked={checked}
            onToggle={toggle}
            actions={
              <Tooltip content={rules}>
                <Text type="supporting" color="secondary" aria-label={rules}>
                  i
                </Text>
              </Tooltip>
            }
          />
        </VStack>

        <StackItem size="fill">
          <Panel
            title="σ by tenor"
            source={`기준 ${asof} · 만기별 단면`}
            fill
            actions={winPick}
          >
            <CurveSectionChart
              tenors={tenors}
              series={sectionLine}
              band={band}
              digits={1}
              height={300}
              label={`만기별 σ 단면 · ${win} · 콘 ${band ? 'P10 중앙값 P90' : '없음'}`}
            />
            <Text type="supporting" color="secondary">
              {band
                ? `회색 지대는 지난 ${distLabel} 분포의 P10~P90 이고 가운데 가는 선이 중앙값 · 진한 선이 오늘이다`
                : 'σ60 에는 분포 띠를 안 그린다. 띠는 σ20 의 것이라 얹으면 남의 분포가 된다'}
            </Text>
          </Panel>
        </StackItem>
      </HStack>

      {/*  ★ 아래 줄이 **남는 키를 전부** 먹는다. 전폭인 까닭: 시계열은 가로를 쓸수록 읽히고,
           이 화면에서 폭을 나눠 가질 둘째 판이 없다(순위 알약은 왼쪽 표와 같은 수라 지웠다). */}
      <StackItem size="fill">
        <Panel
          title="σ 시계열"
          source={`${dates[0] ?? MISSING} ~ ${dates[dates.length - 1] ?? MISSING}`}
          fill
          actions={winPick}
        >
          <ChartLegend series={legend} onRemove={toggle} />
          <SeriesChart
            dates={[...dates]}
            series={lines}
            digits={1}
            height="fill"
            label={`σ 시계열 ${lines.length}계열 · ${win} · ${dates[0] ?? MISSING} ~ ${
              dates[dates.length - 1] ?? MISSING
            }`}
          />
          <Text type="supporting" color="secondary">
            {picked.length === 0
              ? '왼쪽 목록에서 테너를 고르면 그 σ 가 표시된다'
              : `왼쪽에서 고른 ${picked.length}개 · 빈 날은 앞 값으로 이어 구멍을 안 낸다`}
          </Text>
        </Panel>
      </StackItem>
    </VStack>
  )
}

/** 1σ 손익 한 칸 — 만원 · 정수. **색이 없다**(부호 없는 크기다). */
function pnlCell(v: number | null) {
  return (
    <Text hasTabularNumbers color={v == null ? 'secondary' : undefined}>
      {v == null ? MISSING : signed(v, 0).replace('+', '')}
    </Text>
  )
}
