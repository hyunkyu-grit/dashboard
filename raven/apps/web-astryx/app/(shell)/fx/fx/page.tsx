import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {FX_BBG_SOURCE} from '../_data'
import {FiccTab} from '../_FiccTab'
import {FX_FUNDING_SOURCE, collect} from '../_rows'
import {
  FX_DEFAULT_PICKS,
  FX_EXTRA,
  FX_GROUPS,
  FX_MONTHLY,
  FX_ROWS,
} from '../_spec'

/* FICC › **FX** — 한 화면에 한 표 한 그림 한 행렬.
 *
 * ★★★ **2026-11-23 에 다시 지었다.** 앞 판은 보기 셋(`?v=krw|ccy|reer`) × 패널 아홉이고
 *   `fx/fx` 본문이 1440×810 에서 **1,573px 넘쳤다**(실측). [OWNER 2026-11-23] 가 FICC 를
 *   **하위 탭 둘**(FX · Commodity)로 줄이고 둘이 **같은 틀**을 쓰게 했다.
 *   ⇒ 뺀 패널과 그 까닭은 `docs/RULE_CHANGES.md` 2026-11-23 에 등록했다.
 *
 * ★ **헤드라인 줄이 없다** [D3] — 달러원 머리 줄과 시·고·저를 안 세운다. 그래서
 *   `lib/fx.ts::fxHeadlines` 를 **부르지 않는다**(그 함수는 옛 앱 `:3177` 이 쓰고 있어서
 *   한 자도 안 건드린다).
 * ★ **REER 가 화면에서 빠졌다** [D7] — 자료는 덤프에 그대로 있고(`fx.reer`) `fxHeadlines`
 *   가 계속 읽는다. 지운 것은 **이 화면의 칸**뿐이다.
 *
 * ⚠ 서버는 **1440 묶음**(구역 줄 없음 · 열아홉)을 그린다. 1920 묶음으로 올리는 것은
 *   `_FiccTab` 이 **재서** 한다 — 서버는 뷰포트를 모른다.
 */
export const dynamic = 'force-dynamic'

const INFO =
  '원화 교차환율은 두 다리가 같이 있는 날짜에서 파생한다. '
  + '단기 묶음은 금리(변화는 bp)이고, 통안−미 국채·CRS·베이시스는 두 수의 차라 '
  + '좋/나쁨 색이 없다. 자금 줄은 손으로 받는 원천에서 온다. '
  + 'docs/RUNBOOK_crs.md 를 보십시오.'

export default function FxFxPage() {
  const data = collect([...FX_ROWS, ...FX_EXTRA])
  const live = data.rows.filter((r) => r.last != null).length
  if (live === 0) {
    /*  ★ 판 제목은 **한글**이다 [`LABEL_RULE` §2 · 리뷰 S6] — 빵가루 면제는 «저절로
        이어 붙는» 글자에만 걸리고 이 글자는 손으로 적은 판 제목이다. */
    return (
      <Panel title="환율과 자금" status="empty">
        <Absent
          kind="source-down"
          what="환율과 자금"
          source={`${FX_BBG_SOURCE} · ${FX_FUNDING_SOURCE}`}
        />
      </Panel>
    )
  }
  return (
    <FiccTab
      title="환율과 자금"
      //   덤프가 「어떻게 쟀나」를 적어 둔 칸을 **여기서 읽는다**(`_rows::method`).
      info={[INFO, data.method].filter(Boolean).join(' ')}
      data={data}
      base={FX_ROWS}
      extra={FX_EXTRA}
      groups={FX_GROUPS}
      monthlyIds={FX_MONTHLY}
      defaultPicks={FX_DEFAULT_PICKS}
      note={data.staleNote}
    />
  )
}
