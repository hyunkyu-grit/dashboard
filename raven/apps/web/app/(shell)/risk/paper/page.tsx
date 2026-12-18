import { redirect } from 'next/navigation'

/* 「페이퍼 북」 탭은 **나갔다** — Scenario 섹션은 백테스트·시뮬레이션 둘만 남는다.
 *
 * ── 왜 404 가 아니라 되보내나 ───────────────────────────────────────────────
 * `lib/ia.ts` 가 적어 둔 규칙은 「내용이 옮겨 갔으면 307, 대신할 화면이 없으면 404」
 * 다. 여기는 **그 중간**이라 되보내는 쪽을 골랐다: 페이퍼 북의 내용(사전등록 레인의
 * 진행과 판정)을 대신하는 화면은 없지만, 이 주소는 섹션의 **첫 탭**이었다 —
 * 즐겨찾기와 옆 세션의 링크가 전부 여기를 가리키고 있고, 404 는 「없앴다」가 아니라
 * 「고장났다」로 읽힌다. 되보내는 곳은 같은 섹션의 새 첫 탭이다.
 *
 * ★ **셈과 API 는 그대로다.** `/api/v2/paper*` 는 v2 의 라우트이고 Argus 는 거기에
 *   읽기만 했다 — 화면을 지우는 것이 레인을 지우는 것이 아니다. 페이퍼 북 자체는
 *   v2 의 Portfolio 화면이 계속 들고 있다(`sauron-v2/src/pm/PortfolioPage`).
 * ★ `lib/risk.ts` 는 **안 지운다** — `lossRows`·`hedgeRows`·`lossSentence` 가
 *   `curve/rates` 와 아침 브리프(`app/api/risk/route.ts`)를 먹인다. 그 셋은 페이퍼
 *   북과 아무 상관이 없다(`SCENARIO_SPEC.md` Q9 의 must-keep 목록).
 */
export default function RiskPaperRetired() {
  redirect('/risk/backtest')
}
