import { redirect } from 'next/navigation'

/* 탐색 10 → 4 ([OWNER 2026-11-12 §0 ③]). PCA 분해는 **커브 섹션**으로 갔다([OWNER §0 ①]).
 * 404 로 두지 않는다 — 내용이 옮겨 갔으면 307(`docs/DECISIONS.md`). 로직은 그대로다. */
export default function ScanRedirect() {
  redirect('/curve/factor?v=decomp')
}
