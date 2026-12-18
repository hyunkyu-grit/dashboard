import {Text} from '@astryxdesign/core/Text'
import {todayStamp} from '@/lib/format'
import {auctionView} from '@/app/(shell)/cal/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {AbsorbTable} from './_CalTables'

/* FIX › 대사 › **유동성 흡수 잔액** — 옛 `CALENDAR › 한국은행 ?v=ops` 의 곁칸에서 옮겨 왔다
 * [OWNER 2026-11-20 2단계].
 *
 * ★ 왜 대사 자리인가 — 이 수는 **한은이 공표한 계열이 아니다.** `omo.csv` 의 RP매각 +
 *   통안계정을 **우리가 더해 재구성**한 것이고(결제 T+0 가정) 그래서 옛 화면도 `status="partial"`
 *   로 세워 두고 출처 줄에 「한은 공표 계열 아님」을 적고 있었다. 「우리 수가 원천과 맞나」가
 *   이 화면의 물음이다.
 * ★ **마지막 값은 안 옮긴다** — 그 수는 `cal/bok` 머리띠(「흡수 잔액 · 날짜」)에 그대로 서서
 *   트레이더가 보는 자리에 남는다. 여기 오는 것은 **149일 이력 표**다.
 */
export function AbsorbSection() {
  const {iso} = todayStamp()
  const v = auctionView(iso)

  return (
    <GroupCard
      id="fix.absorb"
      title="유동성 흡수 잔액"
      icon="lineage"
      summary={`omo.csv 로 재구성(RP매각 + 통안계정 · 결제 T+0 가정) · 한은 공표 계열 아님 · ${v.absorb.length}일`}
      defaultOpen={false}
    >
      {v.absorb.length === 0 ? (
        <Text type="supporting" color="secondary">
          흡수 잔액 · 02_apps/rawdata/data/omo.csv 를 못 받았다
        </Text>
      ) : (
        <AbsorbTable rows={v.absorb} />
      )}
    </GroupCard>
  )
}
