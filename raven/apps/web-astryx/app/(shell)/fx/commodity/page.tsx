import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {FX_BBG_SOURCE} from '../_data'
import {FiccTab} from '../_FiccTab'
import {collect} from '../_rows'
import {
  CMDTY_DEFAULT_PICKS,
  CMDTY_EXTRA,
  CMDTY_GROUPS,
  CMDTY_MONTHLY,
  CMDTY_ROWS,
} from '../_spec'

/* FICC › **Commodity** — `fx/metal`·`fx/ags` 를 여기로 합쳤다 [OWNER 2026-11-23 D7].
 *
 * ★ **COMEX 구리(`HG1`)는 안 세운다** [명세]. 덤프에는 그대로 있고(`commodity.base` 가
 *   일곱 줄이다) 화면만 LME 3M 을 쓴다 — 두 구리를 한 표에 세우면 단위가 둘
 *   (센트/파운드 · 달러/톤)이라 같은 열에서 못 읽는다.
 * ★ 1440 에서 **Lead · Tanker freight 둘**이 안 들어간다 ⇒ 제목 줄에 「외 2」로만 선다
 *   (그 글자는 **몸통 키를 안 쓴다** — HOME 이 2026-11-23 에 같은 자리를 그렇게 고쳤다).
 */
export const dynamic = 'force-dynamic'

const INFO =
  '에너지·산업금속·농산물은 값이 오르면 빨강이다(물가 압력은 원화 채권을 '
  + '들고 있는 북에 불리하다). 귀금속·지수·운임은 색이 없다. 단위는 줄마다 '
  + '다르다. 줄의 ⓘ 가 적는다. COMEX 구리는 안 그린다. 구리 줄은 LME 3M 이다.'

export default function FxCommodityPage() {
  const data = collect([...CMDTY_ROWS, ...CMDTY_EXTRA])
  const live = data.rows.filter((r) => r.last != null).length
  if (live === 0) {
    //  ★ 판 제목은 **한글** [`LABEL_RULE` §2 · 리뷰 S6].
    return (
      <Panel title="원자재" status="empty">
        <Absent
          kind="source-down"
          what="원자재"
          source={FX_BBG_SOURCE}
        />
      </Panel>
    )
  }
  return (
    <FiccTab
      title="원자재"
      //   덤프가 「어떻게 쟀나」를 적어 둔 칸을 **여기서 읽는다**(`_rows::method`).
      info={[INFO, data.method].filter(Boolean).join(' ')}
      data={data}
      base={CMDTY_ROWS}
      extra={CMDTY_EXTRA}
      groups={CMDTY_GROUPS}
      monthlyIds={CMDTY_MONTHLY}
      defaultPicks={CMDTY_DEFAULT_PICKS}
      note={data.staleNote}
      /*  ★ 목업 `FICC_Commodity` 의 여덟 칸 — 단위 열과 절대 변화(`Chg 1D`)가 선다.
          FX 탭은 기본값(`'fx'`)이라 한 글자도 안 바뀐다. */
      columnSet="commodity"
    />
  )
}
