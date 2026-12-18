import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import {
  DIST_WEEKS,
  RISK_SOURCE,
  SIGMA_LONG_DAYS,
  SIGMA_SHORT_DAYS,
  TRADING_DAYS,
  readRisk,
  sigmaTrend,
  volCone,
  volRows,
} from '../_data'
import { VolTab } from './VolTab'

/* 커브 › 변동성 — σ20 · σ250 · 520주 분포.
 *
 * ★★ **σ 는 찾을 자료가 아니라 셈하는 수다.** `lib/risk.ts` 가 `risk.json::swap.levels` 에서
 *   굴린다(`volRows`). 앞 인계문에 「σ20·σ250 자료가 어디 있는지 못 찾았다」고 적혀 있었는데,
 *   창고가 아니라 **코드**를 안 본 것이었다.
 *
 * ★ 「규약」 패널과 「커브 표면」 패널을 **뺐다**. 규약은 「i」 로 옮겼고(명세), 표면은
 *   명세의 네 칸 어디에도 없다 — 지운 것이 아니라 이 탭의 틀에 자리가 없다.
 *   ⇒ `CURVE_SECTION_DIAG.md` 의 옮김표에 그 줄을 적었다.
 */

export const dynamic = 'force-dynamic'

export default function VolPage() {
  const d = readRisk()
  if (!d) {
    return (
      <Panel title="커브 › 변동성" status="empty">
        <EmptyState kind="source-down" what="σ20 · σ250 · 분포" source={RISK_SOURCE} />
      </Panel>
    )
  }

  const rows = volRows(d).map((r) => ({
    tenor: r.tenor,
    sigma20: r.sigma20,
    sigma60: r.sigma60,
    sigma250: r.sigma250,
    chg: r.sigma20Chg,
    p10: r.p10,
    median: r.median,
    p90: r.p90,
    pct: r.pct,
  }))

  /* 콘 — 테너마다 창 여섯의 분위. 셈은 `lib/risk.ts::volCone`(σ20 과 같은 식, 창만 바꾼다). */
  const cones = d.swap.tenors
    .map((t) => volCone(d, t))
    .filter((c): c is NonNullable<typeof c> => c != null)

  const obs = volRows(d)[0]?.obs ?? 0
  const rules = [
    `σ — 종가-종가 표본 표준편차 × √${TRADING_DAYS} (Yang-Zhang 은퇴 2026-08-21 · 실측 효율 1.0~2.3배)`,
    `창 — ${SIGMA_SHORT_DAYS}영업일 · ${SIGMA_LONG_DAYS}영업일 · 분포 룩백 ${DIST_WEEKS}주 (관측 ${obs})`,
    'σ 에는 좋/나쁨이 없다 — 포지션을 알아야 말할 수 있고 화면은 포지션을 모른다',
    `원천 — 분포는 IRS 제로커브(${RISK_SOURCE}). 주간 리포트는 국고 민평이라 다른 수다(국고 풀 2020~, 10년 룩백 불가)`,
  ].join(' · ')

  return (
    <div className="cv-root">
      <VolTab
        rows={rows}
        cones={cones}
        trend={sigmaTrend(d)}
        asof={d.asof}
        source={`${RISK_SOURCE} · 기준 ${d.asof}`}
        rules={rules}
      />
    </div>
  )
}
