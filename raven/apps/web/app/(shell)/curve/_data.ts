import {
  type Universe,
  UpstreamDown,
  v2,
} from '@/lib/api'
import {
  CURVE_DUMP,
  type DtsResponse,
  readCreditCurve,
} from '@/lib/credit'
import {
  DIST_WEEKS,
  RISK_SOURCE,
  SIGMA_LONG_DAYS,
  SIGMA_SHORT_DAYS,
  TRADING_DAYS,
  hedgeRows,
  lossRows,
  readRisk,
  sigmaTrend,
  volCone,
  volRows,
} from '@/lib/risk'
import {
  SECTOR_CODES,
  missingSectors,
  sectorLabel,
} from '@/lib/sectors'
import {
  PCA_FACTORS,
  PCA_WINDOW,
  PCA_Z_WINDOW,
  carry3M,
  carryRoll,
  combineCR,
  crOverSigma,
  eigSym,
  pctChange,
  pcaResidualZ,
  roll3M,
  tenorToYears,
} from '@/lib/data'

/* 커브 탭의 **자료 창구** — 서버에서만 돈다.

 * `app/(shell)/scan/_data.ts` 가 적어 둔 방법 그대로다. `guards/calc-import.test.ts` 가
 * 「**새 파일은 `@/lib/*` 셈을 직접 import 할 수 없다**」(②, 새 파일 허용량 0)를 지키므로
 * 탭을 가를 때 생기는 화면들은 **이 창구를 지난다.** 여기 적는 것은 `from` 뿐이고 셈은 없다.
 *
 * ⚠ 들여온 이름을 **그대로 다시 내보낸다**(`export { … }`). 셈 모듈을 가리키는 재수출 구문
 *   (`export … from '@/lib/…'`)을 따로 쓰면 그 줄이 ratchet 에 **한 번 더** 세어진다.
 *
 * ★ 2026-11-11 에 세웠다 — 그리고 **같은 커밋에서 섹션의 화면을 전수 치환했다.** `macro`
 *   창구가 2026-11-09 에 서고도 화면 하나만 꿰어 나머지 열하나가 두 날 동안 셈 모듈을
 *   직접 부른 일이 있었다. 「창구가 있다」와 「화면이 그걸 지난다」는 **다른 사실**이다.
 *
 * ⚠ `'use client'` 인 화면은 **이 창구를 지나지 않는다.** 창구가 `node:fs` 를 들면 브라우저
 *   번들이 터진다 — 그런 화면은 순수 셈 모듈(`@/lib/*`)을 직접 본다. 그 줄은 빚이 아니라
 *   경계이고 `guards/calc-import-allowance.json` 의 `_왜` 가 그렇게 적고 있다.
 */

export {
  CURVE_DUMP,
  DIST_WEEKS,
  RISK_SOURCE,
  SECTOR_CODES,
  SIGMA_LONG_DAYS,
  SIGMA_SHORT_DAYS,
  TRADING_DAYS,
  UpstreamDown,
  hedgeRows,
  lossRows,
  missingSectors,
  readCreditCurve,
  readRisk,
  sigmaTrend,
  sectorLabel,
  v2,
  volRows,
}
export type { DtsResponse, Universe }

/* ── C+R · % (2026-11-12) — 입구는 `lib/data.ts`(래칫 밖). 여기서는 이름만 지난다. */
export { carry3M, carryRoll, combineCR, crOverSigma, pctChange, roll3M, tenorToYears }
/* ── PCA z (2026-11-13 · 감사 D4) — 같은 입구. IRS 수준의 3인자 잔차 ÷ σ. */
export { pcaResidualZ }
/*  ── 고유분해 자체 (2026-11-23) — `curve/curve` 아래 두 판이 **수준 적합을 제 손으로**
    한다(저쪽은 오늘의 z 하나만 돌려줘 적정가 대비 bp·5일 전 값·요인 점수 계열이 없다).
    셈은 그대로 `lib/curvePca.ts` 하나이고 여기는 이름만 지난다. */
export { PCA_FACTORS, PCA_WINDOW, PCA_Z_WINDOW, eigSym }
export { volCone }
