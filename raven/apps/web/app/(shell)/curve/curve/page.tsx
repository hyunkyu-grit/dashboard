import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { CURVE_HIST_SOURCE, readCurveScreen } from './_read'
import { CurveTab } from './CurveTab'

/* 커브 › 커브 — **다섯 탭의 첫 칸.**
 *
 * [OWNER 2026-11-04 명세] 「커브 (no list) — One panel, flex: 1.」
 *
 * ── 2026-11-04 에 바뀐 것 ────────────────────────────────────────────────────
 * 앞판은 레거시(:8200 `/api/universe`)에서 **오늘 하루**를 받아 커브 하나를 그리고,
 * 스프레드·BSS·선물 패널을 같이 세웠다. 명세가 그 셋을 **다른 탭으로** 보냈다
 * (스프레드 → `spreads`, 선물 → `rates`). 그래서 이 화면은 **커브 하나만** 한다.
 *
 * ★ 자료가 레거시에서 **덤프로** 옮겨 갔다. 레거시는 오늘만 주므로 「1년 전 커브」를
 *   못 그린다. `curve_hist.govt` 는 750영업일을 들고 있고 겹칠 넷을 **덤프가 미리
 *   골라 준다**(휴장이면 앞으로 당긴 날짜까지 적어서). 화면은 고르지 않는다.
 */

export const dynamic = 'force-dynamic'

export default function CurvePage() {
  /*  ★ **값 입구가 하나다**(2026-11-05 수직 조각) — `_read.ts` 가 덤프를
      `lib/data.ts::resolve` 에 물려 `Reading` 으로 돌려준다. 소수·상태(`ok`/`stale`/
      `missing`/`pending`)·되돌아간 원천은 **그 함수와 레지스트리의 판단**이고 화면은
      고르지 않는다. 앞 판은 덤프를 바로 받아 `cvRate` 로 세 자리를 **화면에서** 박았다. */
  const d = readCurveScreen()
  if (!d) {
    return (
      <Panel title="커브 › 커브" status="empty">
        <EmptyState kind="source-down" what="국고 커브 이력" source={CURVE_HIST_SOURCE} />
      </Panel>
    )
  }

  return (
    <div className="cv-root">
      <CurveTab tenors={d.tenors} lines={d.lines} ranges={d.ranges} asof={d.asof} info={d.info} />
    </div>
  )
}
