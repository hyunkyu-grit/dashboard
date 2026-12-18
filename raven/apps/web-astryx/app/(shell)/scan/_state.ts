import {MISSING} from '@/lib/format'

/* 밴드 상태 한 줄 — **보드와 계획이 같은 글자를 쓴다.**
 *
 * ★★★ 왜 함수인가. 종전에는 보드(`mr/_BoardTable.tsx`)와 계획(`mr/_PlanTables.tsx`)이
 *   같은 자료를 **각자** 이어 붙였고, 한쪽만 `days == null` 가드를 들고 있었다 ⇒ 보드
 *   25줄 중 **19줄이 「inside null일」**로 섰다(실측 2026-11-23). 같은 글자를 두 자리에서
 *   지으면 한 자리는 반드시 낡는다 — 이 리포의 단골이고 그 자리가 여기였다.
 *
 * ★★★ **왜 `scan/_data.ts` 가 아니라 여기인가.** 거기 두었더니 터보팩이
 *   `the chunking context does not support external modules (request: node:fs)` 로
 *   **죽었다**(실측 2026-11-23). 두 표는 `'use client'` 이고 `_data.ts` 는 덤프를 읽느라
 *   `node:fs` 를 든다 — 클라이언트 묶음이 그 모듈을 못 삼킨다. ⇒ 글자를 짓는 **순수
 *   함수**는 자료 모듈과 같은 자리에 두면 안 된다. 여기는 import 가 `lib/format` 하나다.
 *
 * ⚠ `days` 는 `inside` 에서 **`null` 이다**(`v2 backend/app/mr.py::_state:459`). 0 이 아니다.
 */
/** 엔진의 상태 낱말 → **한국어** [OWNER 2026-11-23].
 *
 * ★ 저쪽 낱말은 다섯뿐이다(`v2 backend/app/mr.py::_state:440-459`). 모르는 낱말이 오면
 *   **그 글자를 그대로** 적는다 — 삼키면 화면이 「안쪽」이라 거짓말을 한다.
 */
const STATE_WORD: Record<string, string> = {
  below: '밴드 아래',
  above: '밴드 위',
  'reentry-low': '아래서 복귀',
  'reentry-high': '위에서 복귀',
  inside: '안쪽',
}

export function stateText(
  /*  ⚠ 받는 꼴이 **두 자리에서 다르다** — 보드는 `{kind: string; days: number}` 이고
      계획 덤프는 둘 다 선택이다(`lib/mrplan.ts`). 좁게 받으면 한쪽이 안 들어온다. */
  state: {kind?: string | null; days?: number | null} | null | undefined,
): string {
  if (!state?.kind) return MISSING
  const word = STATE_WORD[state.kind] ?? state.kind
  /*  ⚠ `== null` 만으로는 모자란다 — `NaN` 이 통과해서 「안쪽 NaN일」이 된다(시험이 잡았다).
      날수는 **유한한 수일 때만** 적는다. `inside` 는 날수가 없는 것이 **정상**이다. */
  return Number.isFinite(state.days) ? `${word} ${state.days}일` : word
}
