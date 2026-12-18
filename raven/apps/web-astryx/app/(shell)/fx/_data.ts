/* FICC 탭의 **자료 창구** — 서버에서만 돈다.
 *
 * `app/(shell)/curve/_data.ts`·`cal/_data.ts` 가 적어 둔 방법 그대로다. 화면은 셈 모듈
 * (`@/lib/*`)을 직접 들여오지 않고 **이 창구를 지난다** — 그래야 「어디서 오는가」가
 * 화면마다 흩어지지 않는다.
 *
 * ⚠ 들여온 이름을 **그대로 다시 내보낸다**(`export { … }`). 재수출 구문
 *   (`export … from '@/lib/…'`)을 쓰면 그 줄이 옛 앱의 ratchet 에 한 번 더 세어진다.
 */
import {
  type CmdtyGroup,
  type FxBbg,
  FX_BBG_SOURCE,
  FX_GOOD,
  MACRO_FX_SOURCE,
  type Point,
  badge,
  countCommodity,
  windowGap,
  spansZero,
  commodityHeadlines,
  GDP_SOURCE,
  joWon,
  trillionUsd,
  eokWon,
  fxHeadlines,
  pickSources,
  rangeText,
  readFxBbg,
  readMacroFx,
  sparkPath,
  stalest,
  statusOf,
} from '@/lib/data'

export {
  FX_BBG_SOURCE,
  FX_GOOD,
  MACRO_FX_SOURCE,
  badge,
  countCommodity,
  windowGap,
  spansZero,
  commodityHeadlines,
  GDP_SOURCE,
  joWon,
  trillionUsd,
  eokWon,
  fxHeadlines,
  pickSources,
  rangeText,
  readFxBbg,
  readMacroFx,
  sparkPath,
  stalest,
  statusOf,
}
export type {CmdtyGroup, FxBbg, Point}
/** 묶음의 한 줄 — `lib/` 이 이름을 안 내보내므로 **묶음에서 뽑아 쓴다**(두 벌을 안 적는다). */
export type CmdtyRow = CmdtyGroup['rows'][number]
