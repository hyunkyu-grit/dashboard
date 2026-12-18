'use client'

import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {StackItem} from '@astryxdesign/core/Layout'
import {useState} from 'react'
import {CurveSectionChart} from '@/src/ui/chart/CurveSectionChart'
import {Absent} from '@/src/ui/shell/Absent'
import {Columns} from '@/src/ui/shell/Columns'
import {Panel} from '@/src/ui/shell/Panel'
import type {CurvePcaModel} from '@/lib/curvePcaModel'
import {Factors} from './_Factors'
import {Levels, type CurveLineView} from './_Levels'
import {Trades} from './_Trades'
import type {TenorRange} from '@/app/(shell)/curve/curve/_read'

/* 커브 칸 — **네 자리**. 위 줄은 국고, 아래 줄은 IRS PCA 다.
 *
 *   ┌───────────────────────────┬───────────────────────────┐
 *   │ 좌상 · 국고 커브 (표)      │ 우상 · 일드 커브 (그림)    │
 *   ├───────────────────────────┼───────────────────────────┤
 *   │ 좌하 · 커브 트레이드        │ 우하 · 팩터 움직임 ·       │
 *   │       적정가 대비          │       테너 위치            │
 *   └───────────────────────────┴───────────────────────────┘
 *
 * ── 2026-12-01 · PCA 재설계 — **위 줄은 한 자도 안 바뀌고 아래 줄만 갈렸다** ──────
 * [OWNER 2026-12-01 13:30] 「CURVE PCA 재설계 — **커브 하위 탭만**」 ·
 * 배치 정본은 `_overnight/mockups/CURVE_IRS_PCA.dc.html`(13:28).
 *   · 지운 것 넷: 「Factor Moves 1W」 · 「10Y Weekly Attribution 26W」 ·
 *     옛 「IRS Move Attribution」 표 · History/분해 토글.
 *     ⚠ **이 가지(pre-conform)에서 그 넷의 실제 모습은 둘이었다**: 좌하의
 *       **「IRS 요인 로딩」 선 그림**(`curve.loadings`)과 우하의 **워터폴 ↔ z 이력**
 *       (`curve.factorstate`). 그 둘을 걷고 새 상자 둘을 세웠다 — 지워진 뜻은 같다.
 *   · 「선 그림이 없다」[OWNER] ⇒ 로딩 선 그림이 사라졌다. 로딩은 **점**으로만 선다.
 *     ⚠ 위 줄의 **일드 커브는 선 그림이고 그대로 남는다** — 같은 결정이 「커브의 1행은
 *       그대로 둔다」라 적는다. 둘이 부딪치는 자리라 보고에 올렸다.
 *
 * ★★★ **열 폭은 국고 표의 «내용 폭»에서 나온다 — 박은 수가 아니다.**
 *   `tableWidth(tenors.length)` 가 그 표의 열 폭 합이고 테너가 늘면 열이 같이 넓어진다.
 *   ⚠ 목업은 왼쪽을 **1130** 이라 적는데 그 수는 **머지 안 된 `conform-curve` 가지**의
 *     폭 캐논이다. 이 가지에서 같은 자리가 **776**(118+88+68×8+26)이다 ⇒ 수를 손으로
 *     옮겨 적지 않고 **`tableWidth` 를 그대로 둔다.** 새 상자 둘은 **폭을 안 박고**
 *     제 열을 채우므로(오른쪽은 제 폭을 잰다) 머지 뒤 1130 이 되어도 따라온다.
 */
export type PcaView = {
  asof: string
}

/*  ⚠ **`tableWidth` 들이기와 `PANEL_GUTTER` 상수를 걷었다** [통합 2026-12-02] — 1.10 이
    왼쪽 폭을 `LEFT_W` 한 수로 못박으면서 **쓰는 자리가 주석뿐**이 됐고 `biome` 의
    `noUnusedImports`/`noUnusedVariables` 가 관문을 빨갛게 했다. 되돌리는 길은 **글로
    남아 있다**: 옛 폭은 `tableWidth(tenors.length) + 26`(물받이 — 실측 760 짜리 패널의
    몸통이 734 였다) = **776** 이고 `tableWidth` 는 `./_Levels` 가 그대로 내보낸다. */

/* ★★★ **왼쪽 열 1130 — 조건을 «재서» 걸었다** [OWNER 2026-12-02 1.10] 「curve/curve left
 *   column to **1130px on condition of no horizontal scroll and no clipping anywhere on
 *   the screen**; otherwise stay at 776 and report measured widths」.
 *
 *   앞 판은 `tableWidth(tenors.length) + PANEL_GUTTER` = **776** 이었고 그 파일 머리말이
 *   「목업의 1130 은 머지 안 된 `conform-curve` 의 폭 캐논이라 수를 옮겨 적지 않는다」고
 *   적어 뒀다. 오너가 **조건부로** 그 수를 줬으므로 조건을 쟀다(1920x911 · 1920x1080):
 *
 *     왼쪽 상자 774 → **1128**   오른쪽 상자 1078 → **722**
 *     구르는 칸 0 · 잘린 칸 0 · 접힌 칸 0   (`check_hscroll` · `check_wrap` 의 자)
 *
 *   ⇒ 조건이 섰으므로 **1130 으로 둔다.**
 * ⚠ **국고 표는 여전히 제 «내용 폭»(750)이다** — 1130 은 열의 폭이고 표를 늘리지 않는다.
 *   그 상자에 여유 378 이 남는데 그것은 **잘림이 아니라 여유**다(`check_wrap` 의 여유
 *   규칙은 여유가 **모자랄** 때만 빨개진다). 국고 표를 늘리면 테너 열이 비례 확대돼
 *   칸이 접힌다 — `_Levels.tsx` 머리말이 적어 둔 그 사고다.
 * ⚠ 오른쪽은 **폭을 안 박는다**(제 폭을 스스로 잰다 · `_Factors::useWidth`). 722 는
 *   그 상자의 최소 폭 `MIN_W`(560)보다 넓다 — 그래서 그림이 안 찌그러진다.
 * ★ 되돌릴 자리는 **이 한 수**다. 조건이 깨지면(테너가 더 늘어 표가 넓어지면)
 *   `tableWidth(tenors.length) + PANEL_GUTTER` 로 돌아간다.
 */
const LEFT_W = 1130

export function CurveBoard({
  tenors,
  lines,
  ranges,
  asof,
  info,
  pcaSource,
  model,
  absentTenors,
}: {
  tenors: readonly string[]
  lines: readonly CurveLineView[]
  ranges: readonly (TenorRange | null)[]
  asof: string
  info: string
  pcaSource: string
  /** IRS 커브 트레이드 PCA 한 적합 — **아래 두 상자가 같은 수를 본다**. */
  model: CurvePcaModel | null
  /** 명세에 있으나 **창고에 없는** 테너(3M · 50Y). 아래 왼쪽 상자가 한 줄로 적는다. */
  absentTenors: readonly string[]
}) {
  /** 표 마지막 줄이 무엇과 견주나. 기본은 1주 전 — **변화 열의 창과 같은 자리**다. */
  const [compare, setCompare] = useState(lines[1]?.id ?? lines[0]?.id ?? '')
  /** 왼쪽 상자의 변화 열이 **1D 냐 1W 냐**. 이 고르개는 **그 열 하나만** 바꾼다. */
  const [basis, setBasis] = useState<'1D' | '1W'>('1W')

  return (
    <Columns
      gap={4}
      cols={[
        {
          key: 'ktb',
          w: LEFT_W,
          body: (
            <>
              <Panel
                title="Govt curve"
                source={`기준 ${asof} · %`}
                info={info}
                actions={
                  <SegmentedControl label="Δ 기준" value={compare} onChange={setCompare}>
                    {lines.slice(1).map((l) => (
                      <SegmentedControlItem key={l.id} value={l.id} label={l.label} />
                    ))}
                  </SegmentedControl>
                }
              >
                <Levels tenors={tenors} lines={lines} ranges={ranges} compare={compare} />
              </Panel>

              {/*  ── 아래 왼쪽 — **커브 트레이드 · 적정가 대비** ───────────────────── */}
              <StackItem size="fill">
                <Panel
                  fill
                  id="curve.trades"
                  title="커브 트레이드 - 싼 쪽 셋"
                  source={
                    model == null
                      ? pcaSource
                      : `KRW IRS (CD 3M) · 3요인 PCA, 일간 변화 ${model.windowBd}영업일 · ` +
                        `테너 ${model.tenors.length} · 후보 ${model.trades.length} · 기준 ${model.asof}`
                  }
                  info={
                    '적정가는 레벨·커브·플라이 점수로 커브를 다시 만든 값이고, 적정가 대비는 그 차이다. ' +
                    'z 는 지난 1년 잔차의 σ 로 나눈 수이고 평균을 빼지 않는다(명세). ' +
                    '헤지 비율은 스프레드가 레벨(PC1) 중립, 플라이가 레벨·커브(PC1·PC2) 중립이다. ' +
                    '묶음마다 테너 열넷에서 만들 수 있는 후보 전부를 셈하고 z 가 가장 큰 ' +
                    '(곧 가장 싼) 셋만 보인다. 등수의 분모가 그 후보 수다.'
                  }
                  actions={
                    <SegmentedControl
                      label="변화 기준"
                      value={basis}
                      onChange={(v) => setBasis(v as '1D' | '1W')}
                    >
                      <SegmentedControlItem value="1D" label="1D" />
                      <SegmentedControlItem value="1W" label="1W" />
                    </SegmentedControl>
                  }
                >
                  {model == null ? (
                    <Absent
                      kind="not-computed"
                      what="커브 트레이드 적정가"
                      source={pcaSource}
                      detail="IRS 수준 이력이 적합 창(500영업일)보다 짧다"
                    />
                  ) : (
                    <Trades
                      trades={model.trades}
                      basis={basis}
                      skipped={model.skippedTrades}
                      absentTenors={absentTenors}
                    />
                  )}
                </Panel>
              </StackItem>
            </>
          ),
        },
        {
          key: 'chart',
          body: (
            <>
              <Panel title="Yield curve · govt" source={`기준 ${asof} · %`} info={info}>
                {/* 네 줄이 **표와 같은 넷**이다(오늘 · 1주 전 · 1개월 전 · 3개월 전).
                    가로축은 로그 자리 — [OWNER 2026-11-09] 「5Y 10Y 20Y 30Y 는 로그스케일」. */}
                <CurveSectionChart
                  tenors={tenors}
                  series={lines.map((l) => ({
                    id: l.id,
                    label: l.label,
                    values: l.values,
                  }))}
                  digits={3}
                  height={260}
                  label={`일드 커브 ${lines.map((l) => l.label).join(' · ')} · 테너 ${tenors.length}`}
                />
              </Panel>

              {/*  ── 아래 오른쪽 — **팩터 움직임 · 테너 위치** ───────────────────── */}
              <StackItem size="fill">
                <Panel
                  fill
                  id="curve.factors"
                  title="팩터 움직임 · 테너 위치"
                  source={model == null ? pcaSource : `1W · 1년 기준 · 재추정 ${model.refitDate}`}
                  info={
                    '위 셋은 요인 점수의 1주 변화(bp)와 그 변화를 1년 σ 로 나눈 z 다. ' +
                    '아래 점 그림은 테너마다의 잔차 z 이고, 초록이 Cheap(리시브 유리) · 빨강이 Rich 다. ' +
                    '회색 띠는 ±1σ·±2σ 이고 기준 표시에는 색을 안 입힌다. ' +
                    '로딩 유사도는 지금 로딩과 1년 전 로딩 사이의 |코사인| 이다.'
                  }
                >
                  {model == null ? (
                    <Absent
                      kind="not-computed"
                      what="팩터 움직임"
                      source={pcaSource}
                      detail="IRS 수준 이력이 적합 창(500영업일)보다 짧다"
                    />
                  ) : (
                    <Factors m={model} />
                  )}
                </Panel>
              </StackItem>
            </>
          ),
        },
      ]}
    />
  )
}
