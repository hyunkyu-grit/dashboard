import { DivergingStack, type StackSeries } from '@/components/charts/DivergingStack'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import {
  FLOW_LENDING_FILE,
  FLOW_LENDING_HOWTO,
  type FlowLendingTop,
  flowStatus,
  readFlowLending,
} from '../_data'
import { FlowTable, type FlowCol } from '../_grid'

/* 대차(숏) 쪽 — **`flow/lending` 을 `flow/holdings` 로 합친 조각**(2026-11-04).
 *
 * ══ 왜 한 화면인가 ═══════════════════════════════════════════════════════════
 * [OWNER 2026-11-04] 「밑에 비어서도 안 되고, 창을 스크롤해서도 안 되고」. 실측 바닥 여백
 * `flow/holdings` 120px + `flow/lending` 80px.
 *
 * 수급 탭의 다섯은 **두 질문**으로 갈린다:
 *   · 흐름 — 누가 지금 사고 파나 (`intraday` · `daily` · `offshore`)
 *   · 재고 — 쌓인 것이 어디 있나 (**`holdings` 롱 쪽 + `lending` 숏 쪽**)
 * 탭의 `asks` 가 「누가 사고 **누가 들고 있나**」이고 뒤 반쪽이 이 화면이다. 롱은 주체축,
 * 숏은 종목축이라 **표를 둘 두지만 묻는 것은 하나**다 — 「재고가 어디 쌓였나」.
 *
 * ══ 왜 조각 파일인가 ═════════════════════════════════════════════════════════
 * `app/(shell)/risk/loss/FactorPanels.tsx` 머리말의 방법 그대로다: 두 쪽이 **다른 덤프**를
 * 읽으므로(`flow_holdings.json` ↔ `flow_lending.json`) 한 함수에 쏟지 않는다. 한 함수에
 * 두면 같은 이름(`d`)이 부딪히고, 이름을 바꾸다 **조용히 다른 덤프를 읽는 칸**이 생긴다.
 * ⇒ 조각이 **제 덤프를 제가 읽는다.** 한쪽이 없어도 그 칸만 안 선다.
 *
 * ══ 앞 판에서 깎은 것 ════════════════════════════════════════════════════════
 * ⛔ **큰 수 띠**(`HeadlineStrip`) — 한 화면에 띠가 둘이면 「답」 층이 둘이 된다.
 *    띠는 페이지가 **한 벌**만 세우고, 여기서 올라간 칸은 `대차잔량`·`잔량 ÷ 발행액 중위`다.
 *    간 칸 둘(`당일 대차거래`·`당일 대차상환`)은 **아래 일별 그림이 날마다 그리는 수**라
 *    큰 수로 또 적을 것이 아니었다.
 * ⛔ **메타 줄** — 페이지의 한 줄로 합쳤다(`대차 …` 로 시작하는 칸들). 같은 자리에 줄이
 *    둘이면 어느 줄이 어느 표의 것인지 읽는 사람이 센다.
 *
 * ── 안 바꾼 것 ───────────────────────────────────────────────────────────────
 * ⚠ **색은 `good='none'`** 이다. 숏이 쌓인 것이 우리에게 좋은지는 **우리 북을 알아야** 하고
 *   우리는 모른다. 열 정의(`../_grid`)의 타입이 `good` 을 요구하므로 「생각 안 한 칸」과
 *   「없다고 판단한 칸」이 구별된다.
 * ⚠ **「대사」 패널은 계보가 아니다** — 「무엇이 원천인가」는 계보고 「우리 셈이 원천과 맞나」는
 *   내용이다. 그래서 지우지 않고 **제 화면으로 옮겼다**(`flow/lendrecon` · 2026-11-09).
 *   앞 판은 `LineageRow` 에 접어 두었는데 그 한 줄이 `rows` 모드의 암시적 줄이라 1440×900
 *   에서 **넘침 24px** 의 전부였다(아래 ⛔ 주석에 산수가 있다).
 * ⚠ 단위는 **측정값**이다: `국고통_당일대차잔량` ÷ `ktb_lending_balance.balance` = 100.0000
 *   (표준편차 4e-15) ⇒ 원천은 **백만원**이고 억원은 ÷100. 같은 `infomax` 스키마인데
 *   **보유 쪽은 만원**이다(÷10,000) — 두 수가 한 화면에 섰으므로 메타 줄이 둘을 같이 적는다.
 * ⚠ 앞 판의 블로커 하나는 **적힌 사실이 틀려서** 닫혔다: `frgn_balance` ÷
 *   `국고통_외국인_잔고수량` = 10,000.000 이라 그 열은 대차의 외국인 몫이 아니라 외국인
 *   **보유** 잔량이다(같은 날 `frgn_balance` 합이 `balance` 합의 두 배 — 부분이 전체보다
 *   클 수 없다). ⇒ 긴 쪽(`infomax` 네 표)이 정본이다.
 */

/** 축이 **종목**인 표. 열 정의가 자료라서 아래 두 표(축이 종목 · 항목)가 같은 부품으로 선다. */
function topCols(unit: string): FlowCol<FlowLendingTop>[] {
  return [
    { id: 'code', kind: 'text', head: '종목코드', of: (r) => r.code, mono: true },
    { id: 'name', kind: 'text', head: '채권명', of: (r) => r.name },
    { id: 'sub', kind: 'text', head: '만기', of: (r) => r.sub, muted: true },
    /* 잔량은 **수준**이라 잉크다 — 규약 「색은 변화분에만」. */
    { id: 'bal', kind: 'ink', head: `대차잔량 (${unit})`, of: (r) => r.balance, digits: 1 },
    /* 변화분이지만 **좋/나쁨이 없다** — 숏이 늘어 좋은지는 우리 북을 알아야 한다. */
    { id: 'chg', kind: 'delta', head: `전일 대비 (${unit})`, of: (r) => r.chg, good: 'none', digits: 1 },
    { id: 'tr', kind: 'ink', head: `대차거래 (${unit})`, of: (r) => r.trade, digits: 1 },
    { id: 'rp', kind: 'ink', head: `대차상환 (${unit})`, of: (r) => r.repay, digits: 1 },
    { id: 'issue', kind: 'ink', head: `발행액 (${unit})`, of: (r) => r.issue, muted: true },
    /* 규칙 ④ 「분포는 막대가 아니다」 — 지금 값을 **발행액 분포 안**에 놓는다. */
    { id: 'pct', kind: 'pct', head: '잔량 ÷ 발행액 (%)', of: (r) => r.pctIssue },
    /* ⛔ `외국인 보유`·`DB_FI 대사` 두 열이 여기 있었다 — **아래 대사 패널로 내렸다**
       (2026-11-04). 까닭은 취향이 아니라 실측이다: 합친 뒤 이 패널이 두 칸(908px)인데
       열 열하나의 자연폭이 **1,036px** 라 가로로 130px 가 잘려 나갔고, 캐논이 그 자리를
       「**스크롤 뒤의 열은 없는 열이다**」로 금한다(`components/Panel.tsx` 의 `span` 주석).
       고를 수 있는 것은 셋이었다 — 전폭으로 돌리기(그러면 줄이 셋이 되어 본문이 구른다) ·
       가로 스크롤(금지) · **결정에 안 쓰는 열을 내리기**. 내린 둘은 전부 «대사»이고
       (우리 억원 ↔ DB_FI 억원 · 외국인 보유는 대차 몫이 아니라는 반증) 대사 패널이
       그 둘을 받는 자리다. 지운 것이 아니라 **같은 화면 안에서 자리를 옮겼다.** */
  ]
}

/* ⛔ `crossCols`·`worstCols`(단위 대사 · 항등식)는 **`flow/lendrecon/page.tsx` 로 갔다**
     (2026-11-09). 쓰는 자리가 한 곳이라 두 자리에 두지 않는다 — 열 정의가 둘이면 같은
     대사가 두 모양으로 선다. */

export function LendingPanels() {
  const d = readFlowLending()

  /* 한쪽이 없어도 **그 칸만** 안 선다. 격자 줄을 비워 두지 않고 빈 상태가 그 자리를 채운다 —
     비워 두면 줄이 희게 남아 「망가졌다」로 읽힌다. */
  if (!d) {
    return (
      <Panel title="대차 (숏)" status="empty">
        <EmptyState
          kind="not-built"
          what="대차잔량 · 대차거래 · 대차상환 — 숏이 얼마나 쌓였나"
          source="infomax.국고통_*대차* 4종 → public/data/flow_lending.json"
          detail={`덤프 없음 (${FLOW_LENDING_FILE}) · 뜨는 법 ${FLOW_LENDING_HOWTO}`}
        />
      </Panel>
    )
  }

  const { source, unit, day } = d
  const status = flowStatus(source.level)
  const series: StackSeries[] = [
    { name: '대차거래 (신규)', values: d.byDate.rows.map((r) => r.values[0] ?? null) },
    { name: '대차상환', values: d.byDate.rows.map((r) => r.values[1] ?? null) },
  ]

  return (
    <>
      <Panel
        span={2}
        title={`대차 — 종목별 상위 ${d.top.length} · ${day.date}`}
        source={`${source.table} · ${unit}`}
        status={status}
      >
        <FlowTable
          cols={topCols(unit)}
          rows={d.top}
          keyOf={(r) => r.code}
          /* 건조한 한 줄. 긴 까닭은 여기 주석으로:
             · 「잔량 ÷ 발행액」 = 이 종목의 숏이 발행 규모 대비 얼마나 큰가.
             · 단위 대사(우리 억원 ↔ DB_FI)와 외국인 보유는 **`flow/lendrecon`** 에 있다. */
          note={`잔량 ÷ 발행액 중위 ${day.pctIssueMedian}% · 최대 ${day.pctIssueMax}% · 색 없음 · 단위 대사는 대차 대사 탭`}
        />
      </Panel>

      <Panel
        span={1}
        title={`대차 — 일별 최근 ${d.byDate.days}거래일`}
        source={`${d.byDate.from} ~ ${d.byDate.to} · ${unit}`}
      >
        {d.byDate.rows.length === 0 ? (
          <EmptyState kind="no-data" what={`${d.byDate.from} ~ ${d.byDate.to} · 행 0`} />
        ) : (
          <DivergingStack
            categories={d.byDate.rows.map((r) => r.label)}
            series={series}
            totals={d.byDate.rows.map((r) => r.total)}
            unit={unit}
            caption={`${d.byDate.from} 부터 ${d.byDate.to} 까지 거래일별 대차 유입과 유출입니다. 신규 대차거래는 0 위, 상환은 0 아래로 쌓고 삼각 마커가 그날 순증입니다.`}
            totalLabels={false}
          />
        )}
      </Panel>

      {/* ⛔ **대사 패널이 여기 있었다 — `flow/lendrecon` 으로 갔다**(2026-11-09).
             「우리 셈이 원천과 맞나」는 지우지 않았고 **자리만** 옮겼다. 까닭은 실측이다:
             접힌 `LineageRow` 는 `PanelGrid rows` 모드에서 **암시적 줄**(`max-content`)이라
             머리 한 줄(36px) + 틈(12px)을 격자 밖에서 더 먹는다. 1440×900 의 본문 796px 에서
             띠 84 + 메타 30 + 틈 셋이 빠지면 격자에 658px 이 남는데 패널 줄 둘의 하한이
             632(`--panel-row-min` 316 × 2) + 틈 12 라 **접힌 계보 한 줄이 그대로 넘침
             24px**이 됐다. ⇒ [OWNER 2026-11-09] 「양이 넘치면 **탭을 늘린다**」 ·
             `rules/frontend.md` 「원장은 접거나 **다른 화면으로**. 사람이 매일 볼 것이
             아니다」. 두 표(단위 대사 · 항등식)가 그 화면의 전부다. */}
    </>
  )
}
