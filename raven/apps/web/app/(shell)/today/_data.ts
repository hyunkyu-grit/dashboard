import {
  type Universe,
  UpstreamDown,
  v2,
} from '@/lib/api'
import {
  type Freshness,
  SESSIONS,
  curveBarTitle,
  freshness,
  windowText,
} from '@/lib/brief'
import {
  BRIEF_INTRADAY_SOURCE,
  type BriefIntraday,
  type DailyBlock,
  type DailySeries,
  type ScoreRow,
  closeScoreboard,
  preScoreboard,
  readBriefIntraday,
} from '@/lib/briefRows'
import {
  readFlowDaily,
} from '@/lib/flow'
/*  ★ 선물 일별 투자자별(계약) — 장전의 「외국인 3년 선물 순매수」 한 칸이 본다.
    자는 `lib/flowpanel.ts` 에 이미 있었고 이 창구만 안 내보내고 있었다.
    ⚠ **입구(`@/lib/data`)를 지난다** — `lib/flowpanel` 을 직접 들면 이 파일의 셈 수입이
      5→6 이 되어 `guards/calc-import.test.ts` 의 허용량을 넘는다. 허용량을 올려 초록을
      얻는 것이 그 가드가 막는 바로 그 일이다(그 파일의 ★★★). `lib/data.ts` 가 이 까닭을
      `FLOW_FUTURES_FILE` 줄에 이미 적어 뒀다. */
import {
  type FlowFuturesDump,
  readFlowFutures,
} from '@/lib/data'
import {
  BRIEF_SOURCE,
  type BriefBlock,
  CALENDAR_SOURCE,
  CARD_HOWTO,
  CARD_SOURCE,
  type CalEvent,
  type Calendar,
  type Card,
  type EdgeRow,
  type Lede,
  type ReadTime,
  SNAPSHOT_HOWTO,
  type Scored,
  type Session,
  type SnapRow,
  type TenorGrid,
  cardTally,
  clockLabel,
  closeHeadlines,
  closeLine,
  closeTone,
  detailRows,
  dtsSides,
  eventRows,
  factorRows,
  flowThree,
  parseBrief,
  phaseOf,
  premarketLedes,
  premarketLine,
  rangeEdges,
  readBrief,
  readCalendar,
  readCard,
  readCards,
  readSnapshot,
  readingTime,
  scoreCard,
  scoreMany,
  sessionOf,
  snapHeadlines,
  tenorGrid,
  todayEvents,
  yesterdayKr,
} from '@/lib/today'

/* 오늘 탭의 **자료 창구** — 서버에서만 돈다.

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
  BRIEF_INTRADAY_SOURCE,
  BRIEF_SOURCE,
  CALENDAR_SOURCE,
  CARD_HOWTO,
  CARD_SOURCE,
  SESSIONS,
  SNAPSHOT_HOWTO,
  UpstreamDown,
  cardTally,
  clockLabel,
  closeHeadlines,
  closeLine,
  closeScoreboard,
  closeTone,
  curveBarTitle,
  detailRows,
  dtsSides,
  eventRows,
  factorRows,
  flowThree,
  freshness,
  parseBrief,
  phaseOf,
  preScoreboard,
  premarketLedes,
  premarketLine,
  rangeEdges,
  readBrief,
  readBriefIntraday,
  readCalendar,
  readCard,
  readCards,
  readFlowDaily,
  readFlowFutures,
  readSnapshot,
  readingTime,
  scoreCard,
  scoreMany,
  sessionOf,
  snapHeadlines,
  tenorGrid,
  todayEvents,
  v2,
  windowText,
  yesterdayKr,
}
export type { BriefBlock, BriefIntraday, CalEvent, Calendar, Card, DailyBlock, DailySeries, EdgeRow, FlowFuturesDump, Freshness, Lede, ReadTime, ScoreRow, Scored, Session, SnapRow, TenorGrid, Universe }
