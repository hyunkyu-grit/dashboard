import { PanelGrid } from '@/components/PanelGrid'
import { FUNDING_DEFAULT } from '@/lib/booktest'
import { fetchCatalog, lastObservation, yearBefore } from '@/lib/data'
import { Book } from './Book'
import {todayStamp} from '@/lib/format'

/* Scenario › 백테스트 — **「이 북을 그때 들었으면 얼마였나」**.
 *
 * ── 옆 탭 「시뮬레이션」과 **반대 방향**이다 ─────────────────────────────────
 * 시뮬은 **앞으로** 금리가 이렇게 가면 얼마(가정한 경로), 백테스트는 **뒤로** 실제
 * 금리가 그렇게 갔을 때 얼마(실측 경로)다. **북이 같다** — 2판에서 두 탭이 같은
 * 북 부품(`../_book/BookPanel`)과 같은 줄 모양(`lib/scenariobook`)을 쓴다.
 *
 * ── 이 화면도 엔진 없이는 못 돈다 ───────────────────────────────────────────
 * 사용자가 친 북을 미리 구울 수 없다. 다만 **GET 하나**라 POST 허용목록을 안 건드린다.
 *
 * ★ **기준일과 상품 수는 엔진이 말한다** — 하드코딩하지 않는다. 못 받으면 그 사실을
 *   머리에 적고 날짜를 지어내지 않는다(`lib/v2catalog::lastObservation` 의 그 실측).
 */

export const dynamic = 'force-dynamic'

export default async function BacktestPage() {
  const asofRaw = await lastObservation()
  const asof = asofRaw ?? todayStamp().iso /* ⛔ `new Date().toISOString().slice(0,10)` 은 **UTC** 라 09:00 KST 전에 «어제»를 준다 */
  let items: Awaited<ReturnType<typeof fetchCatalog>> = []
  let error: string | null = null
  try {
    items = await fetchCatalog()
    if (items.length === 0) error = '상품 목록이 비어 있어요.'
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 것은 「닿지 못했다」 하나다. */
    error = '엔진에 닿지 못했어요 — 그 서버가 떠 있어야 이 화면이 돕니다.'
  }
  if (!asofRaw && !error) {
    error = '시세의 마지막 관측일을 못 받았어요 — 날짜가 오늘로 서면 엔진이 거절해요.'
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="text-label flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[var(--color-fg-secondary)]">
        <span className="text-[var(--color-fg)]">기준일 {asof}</span>
        <span>엔진 backtest</span>
        <span>저장 없음</span>
        {/* 조달 규약을 글자로 적는다 — RP 가 아니다(`app/funding.py` 의 그 규약). */}
        <span>
          채권 조달: 기준금리 +{FUNDING_DEFAULT.spreadBp}bp · IRS: CD91
        </span>
        {error ? <span>{error}</span> : <span>상품 {items.length}</span>}
      </div>

      <div className="min-h-0 flex-1">
        <PanelGrid rows={3}>
          <Book
            instruments={items}
            asof={asof}
            defaultEntry={{ bond: yearBefore(asof), other: asof }}
            catalogError={error}
          />
        </PanelGrid>
      </div>
    </div>
  )
}
