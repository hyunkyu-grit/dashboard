import {
  type Bok,
  type Fed,
  type FfLeg,
  GOOD,
  MACRO_BBG_SOURCE,
  MACRO_CORE_SOURCE,
  MACRO_ECON_SOURCE,
  type MacroCore,
  type MatrixCell,
  type Mpc,
  acmGood,
  badge,
  byGroup,
  cellAt,
  curveSeries,
  pickSources,
  readMacroBbg,
  readMacroCore,
  readMacroEcon,
  sparkPath,
  stalest,
  statusOf,
  targetRange,
} from '@/lib/macro'

/* 매크로 탭의 **자료 창구** — 서버에서만 돈다.
 *
 * `app/(shell)/scan/_data.ts` 가 적어 둔 방법 그대로다. `guards/calc-import.test.ts` 가
 * 「**새 파일은 `@/lib/*` 셈을 직접 import 할 수 없다**」(②, 새 파일 허용량 0)를 지키므로
 * 탭을 가를 때 생기는 화면들은 **이 창구를 지난다.** 여기 적는 것은 `from` 하나뿐이고
 * 셈은 없다.
 *
 * ⚠ 들여온 이름을 **그대로 다시 내보낸다**(`export { … }` 한 줄). 셈 모듈을 가리키는
 *   재수출 구문(`export … from '@/lib/macro'`)을 따로 쓰면 그 줄이 ratchet 에 **한 번 더**
 *   세어져 허용량을 넘긴다.
 *
 * ★ 입구가 하나면 **옮길 자리도 하나다**(`lib/data.ts` 머리말의 그 까닭). 2026-11-09 에
 *   금통위 화면이 셋으로 갈리면서 셋이 같은 덤프 둘(`macro_bbg`·`macro_core`)을 읽게 됐고,
 *   화면마다 `@/lib/macro` 를 직접 부르면 허용목록이 화면 수만큼 는다 — 원장은 **줄기만**
 *   해야 하므로 반대로 `macro/mpc/page.tsx` 의 줄을 **지우고** 이 한 줄로 바꿨다.
 */

export {
  GOOD,
  MACRO_BBG_SOURCE,
  MACRO_CORE_SOURCE,
  MACRO_ECON_SOURCE,
  acmGood,
  badge,
  byGroup,
  cellAt,
  curveSeries,
  pickSources,
  readMacroBbg,
  readMacroCore,
  readMacroEcon,
  sparkPath,
  stalest,
  statusOf,
  targetRange,
}
export type { Bok, Fed, FfLeg, MacroCore, MatrixCell, Mpc }
