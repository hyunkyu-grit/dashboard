import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { level, MISSING } from '@/lib/format'
import { GOOD, badge, pickSources, readMacroBbg, stalest, statusOf } from '../_data'
import { Spark } from '../_Spark'

/* 매크로 › 지역 지표 — **「공통 표 밖에 지역마다 따로 보는 것은 무엇인가」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/dash` 의 「지역 전용 경제지표 — 공통 밖」 패널이다. [OWNER 2026-11-09] 「창에서
 * 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로 아홉 패널짜리 `dash`(본문
 * 2,866px 넘침)를 네 화면으로 가르면서 이 한 패널이 제 화면을 받았다.
 *
 * ⛔ **한 패널짜리 화면인 것이 결함이 아니다.** 1440×900 의 한 뷰포트에 드는 패널 줄은
 *   둘이고(`--panel-row-min` 316 × 2), 이 표는 지역 둘의 묶음을 세로로 쌓아 **혼자서
 *   줄 둘을 쓴다**(실측: 미국 13줄 + 한국 5줄 + 묶음 머리 둘). `PanelGrid rows={1}` 이라
 *   패널이 뷰포트 높이를 받고 넘치는 만큼 **몸통에서 구른다** — 바닥이 희게 비지 않는다
 *   [OWNER 2026-11-04 「밑에 비어서도 안 되고, 창을 스크롤해서도 안 되고」].
 *
 * ── 왜 「공통 밖」이 따로 서나 ────────────────────────────────────────────────
 * `indicators.common` 은 **지역 전부에 있는 지표**라 지표(행) × 지역(열) 격자가 선다.
 * `others` 는 **그 지역에만 있는 지표**다 — 열로 눕히면 다른 지역 칸이 전부 `-` 가 되어
 * 「못 잰 것」처럼 보인다. 지역마다 제 표를 세우는 것이 그 사실의 모양이다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 전부 `GOOD.unknown` — 물가·고용이 오르는 게 우리에게 좋은지는 **포지션이 말하고 우리는
 * 포지션을 모른다**(`lib/macro.ts` 머리 ★★). 수준에는 색을 안 입힌다(레벨은 잉크다).
 */

export const dynamic = 'force-dynamic'

export default async function MacroIndPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="지역 전용 경제지표 — 공통 밖" status="empty">
          <EmptyState
            kind="source-down"
            what="지역 전용 경제지표"
            source="macro_bbg.json indicators.others"
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const indSrc = pickSources(b.sources, ['bbg_ind'])

  return (
    <PanelGrid rows={1}>
      <Panel
        title="지역 전용 경제지표 — 공통 밖"
        source={badge(stalest(indSrc), `${b.indicators.others.length}지역`)}
        status={statusOf(stalest(indSrc)?.level)}
      >
        {b.indicators.others.length === 0 ? (
          <EmptyState kind="no-data" what="공통 밖 지표" />
        ) : (
          b.indicators.others.map((grp) => (
            <div key={grp.region} className="mb-3">
              <p className="sr-eyebrow mb-1">{grp.label}</p>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>지표</th>
                    <th>단위</th>
                    <th>기준일</th>
                    <th className="sr-num">최신</th>
                    <th className="sr-num">직전 발표 대비</th>
                    <th>직전 발표일</th>
                    <th>추이</th>
                  </tr>
                </thead>
                <tbody>
                  {grp.rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.label}</td>
                      <td>{r.unit}</td>
                      <td className="sr-tnum">{r.asof ?? MISSING}</td>
                      <td className="sr-num">{level(r.now, 2)}</td>
                      {/* 오르는 게 우리에게 좋은지 정해져 있지 않다 ⇒ 색 없음 */}
                      <td className="sr-num">
                        <DeltaCell delta={r.chg} good={GOOD.unknown} digits={2} />
                      </td>
                      <td className="sr-tnum">{r.prevDate ?? MISSING}</td>
                      <td>
                        <Spark points={r.series} label={`${r.label} 추이`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </Panel>
    </PanelGrid>
  )
}
