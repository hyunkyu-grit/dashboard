'use client'

import { useMemo, useState } from 'react'

import type { EconCard, EconSeries, EconWeek } from '@/lib/calendar'
import { WeekGrid } from '../_parts'
import { EventSheet } from './EventSheet'

/* 주 격자 + 뜨는 창의 **경계 한 곳.**
 *
 * [OWNER 2026-11-04] 「누르면 그 과거 이력들이 쭉 나오는 거야 … 창 하나가 위에 새로 떠서」
 *
 * ══ 왜 조각이 따로인가 ═══════════════════════════════════════════════════════
 * 「어느 카드가 눌렸나」는 **상태**라 `'use client'` 가 필요하다. 그렇다고 화면
 * (`page.tsx`)을 통째로 클라이언트로 돌리면 `eventsView()` 가 서버에서 못 돈다 —
 * 그건 파일을 읽는 함수다. ⇒ **경계를 여기 하나만** 둔다. 서버가 자료를 다 풀어
 * 넘기고, 이 조각은 **고르기만** 한다.
 *
 * ⚠ 넘기는 것은 **평범한 자료**다. 함수를 넘기면 직렬화를 못 해 500 이 난다
 *   (`today/status` 에서 실제로 겪었다 — `tsc` 는 통과하고 화면만 터진다).
 *
 * ⚠ `series` 는 **카드 id → 계열** 로 미리 풀어서 받는다. 여기서 `econSeriesOf()` 를
 *   부르면 그 함수가 클라이언트로 끌려오고, 그러면 `lib/calendar.ts` 의 `fs` import 가
 *   따라온다. 서버에서 풀어 **값만** 넘기는 쪽이 경계를 얇게 둔다.
 */
export function WeekBoard({
  week,
  window: win,
  cards,
  series,
}: {
  week: EconWeek
  window: { min: string | null; max: string | null }
  /** 카드 id → 카드. 눌린 id 로 제목·나라를 찾는다. */
  cards: Record<string, EconCard>
  /** 카드 id → 그 카드의 과거 회차. 없는 카드는 열쇠가 없거나 아직 안 쌓인 것이다. */
  series: Record<string, EconSeries>
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const card = useMemo(() => (picked == null ? null : (cards[picked] ?? null)), [picked, cards])
  return (
    <>
      <WeekGrid week={week} window={win} onPick={setPicked} />
      <EventSheet
        card={card}
        series={picked == null ? null : (series[picked] ?? null)}
        onClose={() => setPicked(null)}
      />
    </>
  )
}
