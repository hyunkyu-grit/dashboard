import { FactorPanels } from '../../scan/rv/FactorPanels'
import { InnerTabs, pickView } from '../../scan/_parts'

/* 커브 › PCA — [OWNER 2026-11-12 §0 ①] 「PCA 로딩·분해의 집은 **커브 섹션**」. 입력이 IRS
 * 커브라 원천상 여기다. 부품(`FactorPanels`)은 탐색에 있던 것을 **그대로 마운트**한다 —
 * 옮긴 것은 주소와 탭 자리뿐이다. 옛 `scan/factor`·`scan/decomp` 는 여기로 307. */

export const dynamic = 'force-dynamic'

const VIEWS = [
  { id: 'loadings', label: '로딩' },
  { id: 'decomp', label: '분해' },
] as const

export default async function CurveFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string | string[] }>
}) {
  const v = pickView(VIEWS, (await searchParams).v)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <InnerTabs base="/curve/factor" views={VIEWS} current={v} />
      <div className="min-h-0 flex-1">
        <FactorPanels part={v === 'decomp' ? 'decomp' : 'loadings'} />
      </div>
    </div>
  )
}
