import { PanelGrid } from '@/components/PanelGrid'
import { fetchCatalog, lastObservation } from '@/lib/data'
import { Sim } from './Sim'
import {todayStamp} from '@/lib/format'

/* Scenario › 시뮬레이션 — **「이 북을 이 금리 경로에 두면 얼마를 벌거나 잃나」**.
 *
 * [OWNER 2026-11-09] 「시뮬레이션 포지션은 **화면에서 손으로 입력**」 · 저장 없음.
 *
 * ── 북이 옆 탭과 **같다** ───────────────────────────────────────────────────
 * 2판에서 두 탭이 한 북 부품을 쓴다(`../_book/BookPanel`). 탭마다 다른 칸만 갈린다 —
 * 백테스트는 진입일·청산일, 시뮬은 헤지 후보와 다리별 금리 덮어쓰기.
 *
 * ── 카탈로그만 서버에서 읽는다 ───────────────────────────────────────────────
 * 상품 목록(`GET /api/instruments`)은 정적이라 서버에서 한 번 읽어 넘긴다. 나머지
 * 둘(`expand`·`simulate`)은 손잡이를 돌릴 때마다 달라지므로 브라우저가 BFF 를 통해
 * 부른다(같은 오리진 — CORS·토큰을 브라우저가 몰라도 된다).
 *
 * ★ **기준일과 상품 수는 엔진이 말한다** — 하드코딩하지 않는다.
 */

export const dynamic = 'force-dynamic'

export default async function SimPage() {
  const today = todayStamp().iso /* ⛔ `new Date().toISOString().slice(0,10)` 은 **UTC** 라 09:00 KST 전에 «어제»를 준다 */
  let items: Awaited<ReturnType<typeof fetchCatalog>> = []
  let baseDate = today
  let error: string | null = null
  try {
    items = await fetchCatalog()
    const asof = await lastObservation()
    baseDate = asof ?? today
    error = !items.length
      ? '상품 목록이 비어 있어요.'
      : asof
        ? null
        : '시세의 마지막 관측일을 못 받았어요 — 오늘로 두면 엔진이 거절해요.'
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 것은 「닿지 못했다」 하나다. */
    error = '엔진에 닿지 못했어요 — 그 서버가 떠 있어야 이 화면이 돕니다.'
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="text-label flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[var(--color-fg-secondary)]">
        <span className="text-[var(--color-fg)]">기준일 {baseDate}</span>
        <span>엔진 irs_pricer</span>
        <span>저장 없음</span>
        <span>채권 조달: 기준금리(또는 콜) + 스프레드 · IRS: CD91</span>
        {error ? <span>{error}</span> : <span>상품 {items.length}</span>}
      </div>

      <div className="min-h-0 flex-1">
        <PanelGrid rows={3}>
          <Sim instruments={items} baseDate={baseDate} catalogError={error} />
        </PanelGrid>
      </div>
    </div>
  )
}
