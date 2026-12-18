import { CurveChart } from '@/components/charts/CurveChart'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { level } from '@/lib/format'
import {
  GOOD,
  MACRO_FX_SOURCE,
  badge,
  pickSources,
  readMacroFx,
  stalest,
} from '@/lib/macro'

/* FX · 원자재 › CRS · 베이시스 — CRS 커브 · IRS 커브 · CRS−IRS 베이시스.
 *
 * ── 이 화면이 낡았다고 말하는 까닭 ───────────────────────────────────────────────
 * 원천이 `store_clean` 밖(`03_data/krw-crs/out/`)이고 **수동 투입**이다. IA 가 그 자리에
 * 「자동화 필요」라고 적어 뒀고, 실측으로 두 달 낡았다. 수를 지우지 않고 **낡았다고만**
 * 말한다 — 지우면 「원천이 없다」로 읽히고, 가만히 두면 「오늘 수」로 읽힌다.
 *
 * ── 마지막 날이 반쪽인 것 ────────────────────────────────────────────────────────
 * 실측: 원천의 마지막 날(2026-09-02)에는 CRS 7행이 있는데 IRS·베이시스가 **0행**이다.
 * 마지막 날을 그냥 집으면 베이시스 표가 전부 빈 칸이 되고, 읽는 사람은 「베이시스가 0」으로
 * 읽는다. ⇒ 덤프가 **베이시스가 실제로 있는** 마지막 날을 기준일로 잡고, 남은 꼬리를
 * 이 화면이 적는다.
 *
 * ── 이력은 `fx/basishist` 로 갈라 나갔다 (2026-11-09) ───────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 탭에 양을 늘리면 그만임」.
 * 이 화면이 1440×900 에서 **276px 넘쳤다** ⇒ 질문으로 갈랐다 — 여기는 「**지금**
 * 커브가 어디 있나」(단면), 저기는 「**어떻게 움직였나**」(250영업일 이력).
 * ★ **지운 패널 0.** 이력 패널이 자리만 옮겼다.
 *
 * ── 단위 ─────────────────────────────────────────────────────────────────────────
 * CRS·IRS 는 %, 베이시스는 bp 다. 한 축에 올리면 bp 가 축을 지배해 두 커브가 평평해진다
 * ⇒ 패널을 나눈다(`lib/macro.ts::curveSeries` 가 섞이면 던진다).
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * CRS·IRS 는 금리라 내리면 채권 강세이고 좋다. **베이시스는 스프레드**라 좋/나쁨이 없다 —
 * 베이시스가 벌어지는 게 좋은지는 어느 다리를 들고 있는지에 달렸고 우리는 그걸 모른다.
 */

export const dynamic = 'force-dynamic'

export default async function FxBasisPage() {
  const d = readMacroFx()
  if (!d) {
    return (
      <Panel title="FX · 원자재 › CRS · 베이시스" status="empty">
        <EmptyState
          kind="source-down"
          what="CRS 커브 · CRS−IRS 베이시스 · 통화스왑 스프레드"
          source={MACRO_FX_SOURCE}
          detail="python scripts/dump_macro_fx.py --write"
        />
      </Panel>
    )
  }
  const b = d.basis
  if (!b) {
    return (
      <Panel title="FX · 원자재 › CRS · 베이시스" status="empty">
        <EmptyState
          kind="not-built"
          what="CRS 커브 · CRS−IRS 베이시스"
          source="krw-crs 레인 · 수동 투입"
          detail={d.absent.find((a) => a.id === 'crs')?.reason}
        />
      </Panel>
    )
  }

  const src = pickSources(d.sources, ['crs_irs_basis'])
  const crsPoints = b.rows.map((r) => r.crs)
  const irsPoints = b.rows.map((r) => r.irs)
  const basisPoints = b.rows.map((r) => r.basis)

  /* 두 줄이다 — 1440×900 의 본문(796px)에 `--panel-row-min` 316px 짜리 줄이 둘까지
     들어간다. 셋을 세우면 넘친다(실측 2026-11-09). */
  return (
    <PanelGrid rows={2}>
      <Panel
        span={2}
        title={`CRS · IRS 커브 (%) — ${b.asof}`}
        source={badge(stalest(src), `베이시스 ${b.fullDays}/${b.days}일`)}
        status="partial"
      >
        <CurveChart
          tenors={b.tenors}
          series={[
            { name: 'CRS (%)', points: crsPoints },
            { name: 'IRS (%)', points: irsPoints },
          ]}
        />
      </Panel>

      <Panel span={1} title="CRS − IRS 베이시스 (bp)" source="같은 원천 · 다른 단위">
        <CurveChart
          tenors={b.tenors}
          series={[{ name: '베이시스 (bp)', points: basisPoints }]}
          height={120}
        />
      </Panel>

      <Panel span={2} title="테너별" source={`${b.asof} · ${b.from} 부터`}>
        <table className="sr-table">
          <thead>
            <tr>
              <th>테너</th>
              <th className="sr-num">CRS (%)</th>
              <th className="sr-num">IRS (%)</th>
              <th className="sr-num">베이시스 (bp)</th>
              <th className="sr-num">CRS 전일 (bp)</th>
              <th className="sr-num">IRS 전일 (bp)</th>
              <th className="sr-num">베이시스 전일 (bp)</th>
              <th className="sr-num">베이시스 1개월 (bp)</th>
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r) => (
              <tr key={r.tenor}>
                <td className="sr-tnum">{r.tenor}</td>
                <td className="sr-num">{level(r.crs, 4)}</td>
                <td className="sr-num">{level(r.irs, 4)}</td>
                <td className="sr-num">{level(r.basis, 2)}</td>
                {/* 금리는 내리면 채권 강세라 좋다 */}
                <td className="sr-num">
                  <DeltaCell delta={r.crsD1} good={GOOD.rate} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.irsD1} good={GOOD.rate} />
                </td>
                {/* 베이시스는 스프레드 — 벌어지는 게 좋은지는 포지션이 말한다 */}
                <td className="sr-num">
                  <DeltaCell delta={r.basisD1} good={GOOD.unknown} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.basisD1m} good={GOOD.unknown} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

    </PanelGrid>
  )
}
