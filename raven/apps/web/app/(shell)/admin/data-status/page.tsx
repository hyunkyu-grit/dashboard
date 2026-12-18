import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed } from '@/lib/format'
import {
  FLOW_LENDING_FILE,
  FLOW_LENDING_HOWTO,
  type FlowLendingTop,
  type FlowLendingWorst,
  readFlowLending,
} from '../../flow/_data'
import { FlowTable, type FlowCol } from '../../flow/_grid'
import { MetaRow } from '../../flow/_parts'

/* 수급 › 대차 대사 — **「우리 대차 셈이 원천과 맞나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `flow/holdings` 의 접힌 패널 하나다(`LendingPanels` 의 `LineageRow`). 표는 둘이고
 * **지운 것은 없다** — 자리만 옮겼다.
 *
 * 까닭은 취향이 아니라 산수다. 1440×900 에서 본문은 796px 이고 `flow/holdings` 는 큰 수
 * 띠 84 + 메타 줄 30 + 틈 셋을 격자 밖에 두므로 격자에 **658px** 이 남는다. 패널 줄 둘의
 * 하한은 `--panel-row-min` 316 × 2 + 틈 12 = **644** 로 들어가는데, 접힌 `LineageRow` 는
 * `PanelGrid rows` 모드에서 **암시적 줄**(`max-content`)이라 머리 한 줄 36 + 틈 12 를 더
 * 먹는다 ⇒ 692 > 658, 실측 **넘침 24px**. 그 24px 의 전부가 이 접힌 줄이었다.
 * ⇒ [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … **양을 늘리면 그만임**」 ·
 *   `rules/frontend.md` 「원장은 접거나 **다른 화면으로.** 사람이 매일 볼 것이 아니다」.
 *
 * ⚠ **격자 줄을 줄이는 쪽은 안 골랐다.** 보유·대차를 각각 제 화면으로 떼면 줄이 하나씩이
 *   되어 들어가지만, 그건 2026-11-04 에 **합친 것을 되돌리는 것**이고 그때 합친 까닭이
 *   바닥 여백 실측(`holdings` 120px + `lending` 80px)이었다 [OWNER 2026-11-04] 「밑에
 *   비어서도 안 되고, 창을 스크롤해서도 안 되고」. 넘침 24px 을 바닥 구멍 200px 로 바꾸는
 *   거래라 안 했다 — 「재고가 어디 쌓였나」는 여전히 한 질문이고 축만 둘이다.
 *
 * ── 왜 대사가 계보가 아닌가 ───────────────────────────────────────────────────
 * 「무엇이 원천인가」는 계보고 「우리 셈이 원천과 맞나」는 **내용**이다. 단위를 잘못 가정하면
 * 모든 수가 100배 틀리는데 화면은 조용하다 — 그걸 보는 표라서 지울 수 없다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * **전부 잉크다.** 대사 칸은 「우리 ÷ 원천 = 1 인가」를 보는 수이고 좋/나쁨도 ↗↘ 도 없다.
 */

export const dynamic = 'force-dynamic'

/** 단위 대사 — 우리 환산이 DB_FI 의 억원과 맞나. 축은 `flow/holdings` 의 상위 표와 **같은 종목**이다. */
function crossCols(unit: string): FlowCol<FlowLendingTop>[] {
  return [
    { id: 'code', kind: 'text', head: '종목코드', of: (r) => r.code, mono: true },
    { id: 'name', kind: 'text', head: '채권명', of: (r) => r.name, muted: true },
    { id: 'bal', kind: 'ink', head: `우리 대차잔량 (${unit})`, of: (r) => r.balance, digits: 1 },
    /* 우리 백만원 → 억원 환산이 DB_FI 의 억원과 **같아야 한다**. 어긋나면 단위 가정이 깨진 것이다. */
    { id: 'dbfi', kind: 'ink', head: `DB_FI (${unit})`, of: (r) => r.dbfi, digits: 1 },
    /* 「외국인 보유」는 대차의 외국인 몫이 **아니다** — 그 종목의 외국인 보유잔량이고,
       실측으로 `국고통_외국인_잔고수량` 과 비가 10,000.000 이었다. 그 반증이 이 열이다. */
    { id: 'frgn', kind: 'ink', head: `외국인 보유 (${unit})`, of: (r) => r.frgn, muted: true },
  ]
}

function worstCols(unit: string): FlowCol<FlowLendingWorst>[] {
  return [
    { id: 'code', kind: 'text', head: '종목코드', of: (r) => r.code, mono: true },
    { id: 'date', kind: 'text', head: '일자', of: (r) => r.date, muted: true },
    { id: 'bal', kind: 'ink', head: `당일잔량 (${unit})`, of: (r) => r.bal, digits: 1 },
    { id: 'prev', kind: 'ink', head: `전일잔량 (${unit})`, of: (r) => r.prev, digits: 1 },
    { id: 'tr', kind: 'ink', head: `거래 (${unit})`, of: (r) => r.trade, digits: 1 },
    { id: 'rp', kind: 'ink', head: `상환 (${unit})`, of: (r) => r.repay, digits: 1 },
    { id: 'gap', kind: 'ink', head: `어긋남 (${unit})`, of: (r) => r.gap, digits: 1 },
  ]
}

export default function FlowLendReconPage() {
  const d = readFlowLending()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="수급 › 대차 대사" status="empty">
          <EmptyState
            kind="not-built"
            what="대차 단위 대사(우리 억원 ↔ DB_FI) · 잔량 항등식(당일 − 전일 = 거래 − 상환)"
            source="infomax.국고통_*대차* 4종 · DB_FI(by ky).ktb_lending_balance → public/data/flow_lending.json"
            detail={`덤프 없음 (${FLOW_LENDING_FILE}) · 뜨는 법 ${FLOW_LENDING_HOWTO}`}
          />
        </Panel>
      </PanelGrid>
    )
  }

  const { source, cross, unit, day, recon } = d

  return (
    /* 메타 줄은 격자 **밖**이다 — 격자 줄로 세면 줄 하나가 뷰포트의 1/N 을 먹는다. */
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 메타 줄 — **명사로 끝낸다.** 단위비는 **측정값**이다: `국고통_당일대차잔량` ÷
          `ktb_lending_balance.balance` = 100.0000(표준편차 4e-15) ⇒ 원천은 백만원. */}
      <MetaRow
        items={[
          `대차 ${day.date} · ${unit}`,
          `종목 ${signed(day.codes)}`,
          `단위비 ${signed(source.unitRatio ?? null, 1)}`,
          `구간 ${source.min} ~ ${source.max}`,
          `대사 ${signed(recon.match)}/${signed(recon.cells)}칸 · ${recon.share}%`,
          `미수집 ${signed(d.absent.length)}`,
        ]}
      />

      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          <Panel
            title="대차 — 단위 대사 (우리 억원 ↔ DB_FI)"
            source={`${cross.table} · ${day.date} · ${unit}`}
            status="live"
          >
            <FlowTable
              cols={crossCols(unit)}
              rows={d.top}
              keyOf={(r) => `x-${r.code}`}
              note={`우리 ÷ DB_FI = 1 이어야 함 · 원천 백만원 ⇒ 억원은 ÷${signed(source.unitRatio ?? null, 1)} · 외국인 보유는 대차 몫 아님(국고통_외국인_잔고수량 과 비 10,000.000)`}
            />
          </Panel>

          <Panel
            title={`대차 — 잔량 항등식 (${recon.share}% 일치)`}
            source={`${recon.from} ~ ${recon.to} · ${signed(recon.cells)}칸`}
            status={recon.match === recon.cells ? 'live' : 'partial'}
          >
            <FlowTable
              cols={worstCols(unit)}
              rows={recon.worst}
              keyOf={(r) => `${r.code}-${r.date}`}
              /* 건조한 한 줄. 긴 까닭은 여기 주석으로:
                 · 어긋나는 쪽은 잡음이 아니라 위 몇 종목이 매일 같은 만큼 벌린다 — 당일잔량이 0 인데
                   전일잔량이 그대로 남아 있고 거래·상환이 0 이다. 즉 **원천의 전일대차잔량 행이
                   0 으로 안 내려간 것**이고 우리 셈이 틀린 게 아니다.
                 · `KRC035…` 는 원금이자분리채권이다.
                 · 전일대차잔량(d)이 당일대차잔량(직전 거래일)과 늘 같지도 않다(실측 5,732 같고
                   450 다름) — 「전일」을 직전 거래일로 가정하지 않는다. */
              note={`${signed(recon.cells)}칸 중 ${signed(recon.match)}칸 일치 · 식 당일 − 전일 = 거래 − 상환 · 어긋남 원천 전일잔량 · KRC035 원금이자분리`}
            />
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}
