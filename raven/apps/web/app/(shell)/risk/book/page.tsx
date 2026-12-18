import { redirect } from 'next/navigation'

/* 「등록 · 진행」 탭은 **나갔다** — 까닭과 규칙은 `../paper/page.tsx` 머리에 있다.
 * 이 주소는 2026-11-09 에 페이퍼 북에서 갈라 나온 것이라 수명이 짧았지만, 그 사이에
 * 링크를 받았을 수 있으므로 되보낸다. */
export default function RiskBookRetired() {
  redirect('/risk/backtest')
}
