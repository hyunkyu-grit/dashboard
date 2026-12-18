import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, signed } from '@/lib/format'
import { CHG_DAYS, FLOW_CREDIT_FILE, FLOW_FUTURES_FILE, flowPanelA } from '../_data'
import { FlowBoard } from '../_Board'

/* 수급 (`/flow`) — 명세 Screen 1. **두 질문 하나의 화면.**
 *   「외국인이 3년 선물을 닷새 샀다. 얼마나 크고, 포지션이 얼마나 쏠렸나」
 *   「크레딧 스프레드가 벌어진다. 누가 크레딧을 사고 있나」
 *
 * ── 명세가 이 화면에 못박은 것 ────────────────────────────────────────────────
 * · Panel A 열: label | 60일 지문 | 누적 | 5D Chg | 5D % | 연속 | 1Y | 3Y
 * · 묶음 셋 — 국채선물(계약) · 국고 현물(억원) · 크레딧(억원), **회색 묶음 머리줄**
 * · **표는 신호를 하나도 안 적는다** — 줄 칠도, 배지도, 글자도 없다. 신호는 **그림 음영**
 *   으로만 선다. 그래서 이 파일에 `side` 를 읽는 자리가 **하나도 없다**(있으면 명세 위반).
 * · 1Y·3Y 는 **포지션** 백분위다(흐름이 아니다 — `lib/flowpanel.ts` 머리말 ★★★).
 * · 변화는 **절대 + %를 나란히**. % 가드에 걸리면 `-`.
 *
 * ── 지금 안 선 것(까닭을 적는다) ──────────────────────────────────────────────
 * ⬜ Panel B 의 **±1σ 밴드**와 **롤 구간 해치**. 음영 창은 섰다(`charts/zones.ts`).
 * ⬜ Panel C 가 아직 「크레딧 스프레드 vs 매수자」가 아니라 **일별 흐름 막대**다 —
 *   스프레드 선을 올리려면 `credit_curve` 의 **일별 이력**이 있어야 하는데 그 덤프는
 *   단면만 든다(`FLOW_REBUILD_DIAG` §②-6). 창 규칙도 거기 매달려 있다.
 * ⬜ 크레딧 묶음의 `직접 선택`(섹터×주체 격자 팝오버) — 지금은 `매수 상위` 기본값뿐.
 * ⬜ 기간 토글(3M/6M/1Y/3Y)이 **그림마다** 서 있다(명세는 화면 머리에 하나).
 * ⬜ 옛 주소 여섯의 리다이렉트와 `/admin/data-status` 는 **아직** — 쓰던 화면을
 *   지우기 전에 이 화면이 그 자리를 다 받아야 한다.
 * ⚠ 국고 현물의 **3년 백분위는 원리상 `-`** 다. 덤프가 250거래일 창만 싣는다(원천은
 *   2001-01-02~ 6,397일) — 원천의 한계가 아니라 **덤프의 창 설계**다.
 */

export const dynamic = 'force-dynamic'

export default function FlowPage() {
  /* 동기다 — 덤프 넷을 읽는 것뿐이라 기다릴 것이 없다. */
  const d = flowPanelA()

  if (d.rows.length === 0) {
    return (
      <PanelGrid rows={1}>
        <Panel title="수급" status="empty">
          <EmptyState
            kind="not-built"
            what="선물·현물·크레딧 줄의 60일 지문 · 누적 포지션 · 5D 변화 · 연속 · 1년·3년 포지션 백분위"
            source="check_fut_investor_daily · 국고통안_주체별순매수 · bis_otc_investor_daily"
            detail={`덤프 없음 (${FLOW_FUTURES_FILE} · ${FLOW_CREDIT_FILE}) · 뜨는 법 python scripts/dump_all.py --write`}
          />
        </Panel>
      </PanelGrid>
    )
  }

  const asof = d.rows.map((r) => r.asof).filter((x): x is string => x != null)

  /* PD 가정 — [OWNER 2026-10-20] 「금융투자가 60%면 남는 40%는 은행이 하는 거 알고있지?」
     **둘이 나눠 받는 것은 제도(사실)이고 60 이라는 수는 가정**이다. 명세가 단독 표를 지우고
     「가정 글자는 툴팁」이라 했으므로 여기 **글자로** 싣는다 — `guards/flow-pd` 가
     `${pd.split.kind}`·`${pd.share.kind}` 가 이 자리에 서는지 본다(이름이 어딘가 있는지가
     아니라 **사용의 모양**). 가정이 사실처럼 읽히면 60 이 제도로 굳는다. */
  const pd = d.pdBasis
  const pdInfo = pd
    ? `PD 보정 ${d.pdOn ? '켬' : '끔'} — ${pd.split.value}(${pd.split.kind}) · 금융투자 몫 ${Math.round(pd.share.value * 100)}%(${pd.share.kind}) · 공급 = ${pd.supplyDefn}`
    : `PD 보정 ${d.pdOn ? '켬' : '끔'} — 가정을 못 읽었다(flow_pd.json 없음)`

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 명사로 끝낸다. 원천마다 **구간이 다른 것**이 이 화면의 핵심 사실이다 —
          크레딧·현물 줄의 3년 칸이 왜 `-` 인지가 거기서 읽힌다. */}
      <p className="text-legal flex flex-wrap gap-x-3 gap-y-0.5 px-4 text-[var(--color-fg-muted)]">
        <span>{asof.length ? `기준일 ${asof.sort().at(-1)}` : MISSING}</span>
        <span>{`누적 기준 ${d.anchor}`}</span>
        <span title={pdInfo}>{pd ? `PD 보정 ${d.pdOn ? '켬' : '끔'} · 몫 ${Math.round(pd.share.value * 100)}% (${pd.share.kind})` : 'PD 보정 — 가정 없음'}</span>
        {d.sources.map((s) => (
          <span key={s.table}>{`${s.label} ${signed(s.dates)}일 ${s.min} ~ ${s.max}`}</span>
        ))}
      </p>

      <FlowBoard data={d} chgDays={CHG_DAYS} pdInfo={pdInfo} />
    </div>
  )
}
