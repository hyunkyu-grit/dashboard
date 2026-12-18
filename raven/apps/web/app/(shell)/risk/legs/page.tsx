import { redirect } from 'next/navigation'

/* 「다리 · 마크」 탭은 **나갔다** — 까닭과 규칙은 `../paper/page.tsx` 머리에 있다.
 *
 * ⚠ 여기 있던 「다리」 표는 **DV01 중립 가중과 아무 상관이 없었다**. 그 가중은 엔진
 *   (`sauron-v2/backend/app/backtest.py::_build_legs`)이 풀고, 이 화면은 `/api/paper`
 *   가 이미 센 다리의 손익을 그리기만 했다(`SCENARIO_SPEC.md` Q9). 다리별 수가 필요한
 *   자리는 이제 백테스트·시뮬의 **줄별 손익 분해**가 지고 있다(P1-A3). */
export default function RiskLegsRetired() {
  redirect('/risk/backtest')
}
