/* ★ **옮긴 화면 (2026-11-16 · `apps/web` → `apps/web-astryx`).** 읽기·셈·프롭은 그대로고
 *   바뀜 것은 셋뿐이다: 틀 클래스 → `VStack` · 옛 Tailwind 패널/빈상태 부품 → Astryx. */
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/Layout'
import { Panel } from '@/src/ui/shell/Panel'
import {
  DIST_WEEKS,
  RISK_SOURCE,
  SIGMA_LONG_DAYS,
  SIGMA_SHORT_DAYS,
  TRADING_DAYS,
  readRisk,
  sigmaTrend,
  volRows,
} from '@/app/(shell)/curve/_data'
import { rollingSigmaBp } from '@/lib/risk'
import { VolTab } from './VolTab'

/* 커브 › 변동성 — **크레딧과 같은 판**(왼쪽 목록 540 · 오른쪽 칸 둘) [OWNER 2026-11-18].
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
      <Panel title="Volatility" status="empty">
        <Text type="supporting" color="secondary">{`${'σ20 · σ250 · 분포'} · ${RISK_SOURCE}`}</Text>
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

  const obs = volRows(d)[0]?.obs ?? 0
  const rules = [
    //   ⚠ 방법 이력(「Yang-Zhang 은퇴 2026-08-21 · 실측 효율 1.0~2.3배」)을 걷었다 — 정의는 남고
    //      «왜 그 자를 버렸나»는 문서 몫이다 [OWNER 2026-11-12 · 11-20 승인].
    `σ · 종가-종가 표본 표준편차 × √${TRADING_DAYS}`,
    `창 · ${SIGMA_SHORT_DAYS}영업일 · ${SIGMA_LONG_DAYS}영업일 · 분포 룩백 ${DIST_WEEKS}주 (관측 ${obs})`,
    'σ 에는 좋/나쁨이 없다. 포지션을 알아야 말할 수 있고 화면은 포지션을 모른다',
    `원천 · 분포는 IRS 제로커브(${RISK_SOURCE})`,
  ].join(' · ')

  return (
    <VStack gap={2} height="100%">
      <VolTab
        rows={rows}
        /*  DV01 — **이미 덤프에 있던 것**이다(`risk.json::dv01`, 100억 명목 · 백만원/bp).
            금리 화면의 「100억 위험」과 **같은 규약**이라 두 화면이 같은 자를 쓴다. */
        dv01={d.dv01}
        distLabel={`${DIST_WEEKS}주`}
        trend={sigmaTrend(d)}
        /*  σ60 이력 — **같은 식, 창만 60**(`rollingSigmaBp`). 표의 σ60 칸과 같은 수다.
            [OWNER 2026-11-16] 「60일 변동성 그래프는 못 그리는거야?」 → 그릴 수 있다. */
        trend60={d.swap.tenors.map((tenor, i) => ({
          tenor,
          dates: d.swap.dates,
          values: rollingSigmaBp(d.swap.levels[i] ?? [], 60),
        }))}
        asof={d.asof}
        source={`${RISK_SOURCE} · 기준 ${d.asof}`}
        rules={rules}
      />
    </VStack>
  )
}
