import {Text} from '@astryxdesign/core/Text'
import {FUNDING_DEFAULT} from '@/lib/booktest'
import {Book} from './_Book'
import {datasetLine, entryDefaults, scenarioSnapshot} from '../_book/snapshot'
import {todayStamp} from '@/lib/format'

/* Scenario › 백테스트 — **「이 북을 그때 들었으면 얼마였나」**.
 *
 * ── 옆 탭 「시뮬레이션」과 **반대 방향**이다 ─────────────────────────────────
 * 시뮬은 **앞으로** 금리가 이렇게 가면 얼마(가정한 경로), 백테스트는 **뒤로** 실제
 * 금리가 그렇게 갔을 때 얼마(실측 경로)다. **북이 같다** — 두 탭이 같은 북 부품
 * (`../_book/BookPanel`)과 같은 줄 모양(`lib/scenariobook`)을 쓴다.
 *
 * ── 이 화면은 엔진 없이는 못 돈다 ───────────────────────────────────────────
 * 사용자가 친 북을 미리 구울 수 없다. 다만 **GET 하나**라 POST 허용목록을 안 건드린다.
 *
 * ★ **기준일·상품 수·데이터셋은 한 스냅샷에서 온다**(`../_book/snapshot`) — 따로 뜨면
 *   머리가 제 안에서 어긋난다(실측 2026-11-23: `기준일 11-20 · 상품 106`).
 */
export const dynamic = 'force-dynamic'

export default async function BacktestPage() {
  const snap = await scenarioSnapshot()
  const asof = snap.asof ?? todayStamp().iso /* ⛔ `new Date().toISOString().slice(0,10)` 은 **UTC** 라 09:00 KST 전에 «어제»를 준다 */

  const meta = [
    `기준일 ${asof}`,
    '엔진 backtest',
    '저장 없음',
    /* 조달 규약을 글자로 적는다 - RP 가 아니다. */
    `채권 조달: 기준금리 +${FUNDING_DEFAULT.spreadBp}bp · IRS: CD91`,
    datasetLine(snap),
    snap.unstable ? '엔진이 도는 중에 데이터셋이 바뀌었어요 - 제목의 두 수를 같이 믿지 마세요' : null,
    snap.error ?? `상품 ${snap.items.length}`,
  ].filter((x): x is string => x != null)

  return (
    <Book
      instruments={snap.items}
      asof={asof}
      defaultEntry={entryDefaults(asof)}
      catalogError={snap.error}
      /*  머리줄은 **마법사 머리**가 든다(템플릿의 머리 칸) — 화면 위에 또 한 줄을 두면
          셸 탭 둘 아래에 띠가 셋이 된다. */
      meta={meta.map((m, i) => (
        <Text key={m} type="supporting" color={i === 0 ? undefined : 'secondary'}>
          {m}
        </Text>
      ))}
    />
  )
}
