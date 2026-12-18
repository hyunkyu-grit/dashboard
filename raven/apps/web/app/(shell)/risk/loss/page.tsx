import { redirect } from 'next/navigation'

/* 「손실 · 헤지 · 팩터」 탭은 **nav 에서 나갔다**([OWNER 2026-11-06] 「risk/loss off the
 * nav with its calculation and app/api/risk/route.ts intact」).
 *
 * 셈과 API 는 그대로다 — `lib/risk.ts::lossSentence()`·`factorSentence()` 는
 * `app/api/risk/route.ts` 를 거쳐 브리프·봇에 계속 먹인다. 화면 쪽 셋은 흩어졌다:
 *   · VaR·헤지 표(`lossRows`·`hedgeRows`)는 **2026-11-04 에 이미** `curve/rates` 의
 *     「100억 위험」 보기로 옮겨 가 있었다(같은 함수를 그대로 부른다) — 이 라우트는
 *     그 중복이었다.
 *   · PCA 분해 셋(`FactorPanels`)은 **2026-11-06 에** `scan/rv` 로 옮겼다
 *     (「three PCA panels mounted on scan」).
 *   · `risk/paper`(페이퍼 북)만 남아 탭 이름이 **Scenario** 가 됐다(`lib/ia.ts`).
 *
 * ⚠ 라우트를 **지우지 않고 되보낸다.** 지우면 즐겨찾기와 옆 세션의 링크가 404 가 되고,
 *   404 는 「없앴다」가 아니라 「고장났다」로 읽힌다. 되보내는 곳은 같은 수를 보여 주는
 *   `curve/rates` 다 — `scan/rv` 는 질문이 달라서(「어디가 싸고 비싼가」) 되보낼 곳이 아니다.
 */
export default function RiskLossRedirect() {
  redirect('/curve/rates')
}
