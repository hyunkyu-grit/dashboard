import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {ISSUANCE_FILE, ISSUANCE_HOWTO, readIssuance} from '@/lib/data'
import {prevOf} from '@/lib/calendar'
import {signed} from '@/lib/format'
import {RecentTable} from './_CalTables'

/* FIX › 대사 › **최근 경쟁입찰 (벤더 원천)** — 옛 `CALENDAR › 기재부 ?v=stats` 에서 옮겨 왔다.
 *
 * ★★★ [OWNER 2026-11-20] 「cal/moef 는 **공식 원천 경쟁입찰 표 하나만** 남기고 나머지 표는
 *   FIX 대사로 옮긴다. **합치지 마라.**」
 *   · 남는 것(= 공식): `ktb_auction.csv` — 줄마다 `sn = MOSF_…` 를 들고 있다. **기재부 공고**다.
 *   · 옮긴 것(= 이것): `infomax_API.ktb_auction_result` — 같은 입찰을 **벤더가 수집한 사본**.
 *   두 표는 같은 사건을 다르게 센다(응찰률 %·최저~최고 ↔ 응찰배수·테일). 그래서 **합치지
 *   않고** 공식 하나를 화면에, 벤더 사본을 대사 자리에 둔다 — 대사는 「둘이 같나」가 일이다.
 * ★ 「직전 N회 대비」의 자는 옮겨도 **같은 함수**(`lib/calendar::prevOf`)다 — 두 번째 판본을
 *   지으면 같은 물음의 수가 두 자리에서 갈린다.
 * ⚠ 옛 ⓘ 의 「⚠ 옆 보기의 경쟁입찰 표와 다른 원천이다 — 섞어 읽지 않는다」 경고는 **뺐다**:
 *   두 표가 한 화면에 없으면 섞어 읽을 수가 없다(그 경고가 있던 까닭 자체가 사라졌다).
 */

/** 직전 몇 회와 대는가 — 옛 `cal/moef` 의 `STATS_PREV` 와 같은 수다. */
const STATS_PREV = 3

export function AuctionSection() {
  const d = readIssuance()
  if (!d) {
    return (
      <Panel id="fix.auction" title="최근 경쟁입찰 (벤더 원천)" status="empty">
        <Text type="supporting" color="secondary">
          {`경쟁입찰 응찰률·부분낙찰률·낙찰금리 · 덤프 없음 (${ISSUANCE_FILE}) · 뜨는 법 ${ISSUANCE_HOWTO}`}
        </Text>
      </Panel>
    )
  }

  const {recent, unit, source} = d
  /*  ⚠ `recent` 는 **최신이 먼저**라 뒤집어서 옛것부터 쌓는다. 여섯이 안 차면 `prevOf` 가
      `null` 을 주고 칸은 `-` 다 — 0 이 아니다. (옛 화면의 셈 그대로 옮겼다.) */
  const asc = [...recent].reverse()
  const seen = new Map<string, (number | null)[]>()
  const prevById = new Map<string, ReturnType<typeof prevOf>>()
  for (const r of asc) {
    const key = r.tenor ?? '?'
    const prior = seen.get(key) ?? []
    prevById.set(`${r.date}-${r.name}`, prevOf(prior, r.bidToCover, STATS_PREV))
    seen.set(key, [...prior, r.bidToCover])
  }
  const rows = recent.map((r) => {
    const id = `${r.date}-${r.name}`
    const p = prevById.get(id)
    return {...r, id, prevCover: {delta: p?.delta ?? null, outside1Sd: p?.outside1Sd ?? null}}
  })

  return (
    <VStack gap={2} height="100%">
      <Panel
        id="fix.auction"
        title={`최근 경쟁입찰 · ${signed(recent.length)}회 (벤더 원천)`}
        source={`${source.table} · 응찰률은 % (303.0 = 3.03배)`}
        info="응찰률이 높을수록 세게 들어왔다 · 부분낙찰 100 이면 그 가격에 다 받았다 · 비경쟁은 원천에 응찰 강도가 없어 이 표에 표시되지 않는다. 공식 공고(기재부 ktb_auction.csv) 쪽 표는 CALENDAR › 기재부 에 있고, 이 표는 그 벤더 사본이다. 둘을 대는 자리."
        fill
      >
        <RecentTable rows={rows} unit={unit} prevRounds={STATS_PREV} />
      </Panel>
    </VStack>
  )
}
