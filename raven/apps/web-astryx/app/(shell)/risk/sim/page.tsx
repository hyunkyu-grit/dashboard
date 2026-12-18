import {Text} from '@astryxdesign/core/Text'
import {Sim} from './_Sim'
import {datasetLine, scenarioSnapshot} from '../_book/snapshot'
import {todayStamp} from '@/lib/format'

/* Scenario › 시뮬레이션 — **「이 북을 이 금리 경로에 두면 얼마를 벌거나 잃나」**.
 *
 * [OWNER 2026-11-09] 「시뮬레이션 포지션은 **화면에서 손으로 입력**」 · 저장 없음.
 *
 * ── 북이 옆 탭과 **같다** ───────────────────────────────────────────────────
 * 두 탭이 한 북 부품을 쓴다(`../_book/BookPanel`). 탭마다 다른 칸만 갈린다 —
 * 백테스트는 진입일·청산일, 시뮬은 헤지 후보와 다리별 금리 덮어쓰기.
 *
 * ── 카탈로그만 서버에서 읽는다 ───────────────────────────────────────────────
 * 상품 목록(`GET /api/instruments`)은 정적이라 서버에서 한 번 읽어 넘긴다. 나머지
 * 둘(`expand`·`simulate`)은 손잡이를 돌릴 때마다 달라지므로 브라우저가 BFF 를 통해
 * 부른다(같은 오리진 — CORS·토큰을 브라우저가 몰라도 된다).
 *
 * ★ **기준일·상품 수·데이터셋은 한 스냅샷에서 온다**(`../_book/snapshot`) — 옆 탭과
 *   같은 함수다. 따로 뜨면 머리가 제 안에서 어긋난다(실측 2026-11-23).
 */
export const dynamic = 'force-dynamic'

export default async function SimPage() {
  const snap = await scenarioSnapshot()
  const baseDate = snap.asof ?? todayStamp().iso /* ⛔ `new Date().toISOString().slice(0,10)` 은 **UTC** 라 09:00 KST 전에 «어제»를 준다 */

  const meta = [
    `기준일 ${baseDate}`,
    '엔진 irs_pricer',
    '저장 없음',
    '채권 조달: 기준금리(또는 콜) + 스프레드 · IRS: CD91',
    datasetLine(snap),
    snap.unstable ? '엔진이 도는 중에 데이터셋이 바뀌었어요 - 제목의 두 수를 같이 믿지 마세요' : null,
    snap.error ?? `상품 ${snap.items.length}`,
  ].filter((x): x is string => x != null)

  return (
    <Sim
      instruments={snap.items}
      baseDate={baseDate}
      catalogError={snap.error}
      /* 머리줄은 **마법사 머리**가 든다(템플릿의 머리 칸). */
      meta={meta.map((m, i) => (
        <Text key={m} type="supporting" color={i === 0 ? undefined : 'secondary'}>
          {m}
        </Text>
      ))}
    />
  )
}
