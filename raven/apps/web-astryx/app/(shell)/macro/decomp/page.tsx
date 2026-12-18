import {redirect} from 'next/navigation'

/* GLOBAL > old `macro/decomp` — **merged into `macro/policy`** [OWNER 2026-11-23]
 * GLOBAL is two sub tabs now: Rates and Policy & Macro.
 *
 * 미 ACM 분해 만기 프로파일 · 미 커브 스프레드 · 미 재무부 입찰 — 10년 분해 셋은
 * `Policy & Macro` 의 **Market Pricing** 에 줄로 섰고, 커브 스프레드는 `Rates` 의
 * `US 10Y-2Y` 줄이다. 만기 프로파일과 입찰 표는 뺐다(`docs/RULE_CHANGES.md`).
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 *   「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 * ⚠ 합치는 일은 **내비·화면·주소 셋**이고, 둘만 하면 아무 검사도 안 울린 채 404 가 남는다.
 */
export const dynamic = 'force-dynamic'

export default function MacroDecompMoved() {
  redirect('/macro/policy')
}
