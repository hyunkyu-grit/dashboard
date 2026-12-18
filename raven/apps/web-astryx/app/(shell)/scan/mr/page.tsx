import {MrPanels} from './_Board'

/* 탐색 › MR — **보기 하나**. [OWNER 2026-11-23] 「MR board and plan merged」.
 *
 * ★ 속탭(`?v=board`/`?v=plan`)이 **없어졌다**. 그 띠가 먹던 36px 이 보드의 줄로 간다 —
 *   1440 에서 쓸 수 있는 높이가 617 → 653 이 되고, 25줄이 그 안에 든다(`../_density.ts`).
 * ★ 주소가 드는 상태는 둘이다:
 *     `?s=<계열 id>`  고른 줄 — 오른쪽 그림과 티켓이 그 계열로 간다
 *     `?m=plan`       계열별 격자 판(없으면 고정 20일)
 *   ⚠ 옛 `?v=plan` 은 **다른 화면**을 가리키던 것이라 이어 주지 않는다 — 그 화면이 이제
 *     이 화면의 오른쪽 절반이고, 되보낼 「다른 자리」가 없다.
 */
export const dynamic = 'force-dynamic'

export default async function ScanMrPage({
  searchParams,
}: {
  searchParams: Promise<{s?: string | string[]; m?: string | string[]}>
}) {
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null
  return <MrPanels selected={one(sp.s)} mode={one(sp.m) === 'plan' ? 'plan' : 'fixed'} />
}
