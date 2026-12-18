import { CMDTY_SOURCE, CmdtyGroupPanel, readCmdty } from '../_CmdtyGroup'
import { RepeatPanel } from '../_RepeatPanel'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { signed } from '@/lib/format'
import { countCommodity } from '@/lib/data'

/* FX · 원자재 › 농산물 — **「식료 가격이 어디 있나」 한 질문.**
 *
 * ★ 2026-11-09 — `fx/commodity` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 …
 *   상단탭에 양을 늘리면 그만임」). **지운 패널 0.**
 *
 * ⚠ 원자재 쪽 **계보 둘이 이 화면 맨 아래**에 산다(접힌 줄 하나) — 「직전과 값이 같은 계열」
 *   원장과 「덤프가 센 계열 ↔ 화면이 센 줄」 대사. 둘은 원자재 **전체**(22계열)를 세므로
 *   네 화면 중 한 곳에만 둔다 — 네 번 세우면 같은 수가 네 자리에 찍히고 셋은 낡는다.
 *   줄 자체는 접혀 있어 높이를 거의 안 먹는다(머리 한 줄).
 */

export const dynamic = 'force-dynamic'

export default function FxAgsPage() {
  const view = readCmdty()

  if (view === null) {
    return (
      <Panel title="FX · 원자재 › 농산물" status="empty">
        <EmptyState
          kind="source-down"
          what="농산물 종가"
          source={CMDTY_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const c = view.d.commodity
  const tally = countCommodity(c)

  return (
    <PanelGrid rows={1}>
      <CmdtyGroupPanel view={view} id="ags" />

      {/* ── 계보 — 접는다(`Panel fold`). 접는 것은 계보이지 답이 아니다. 맨 아래 한 줄. ── */}
      <LineageRow>
        <RepeatPanel watch={c.repeats} what="원자재" />

        {/* ★ **대사는 남긴다** — 「덤프가 센 계열 수 ↔ 화면이 센 줄 수」는 같은 수를 두 번
            센 것이라 계보가 아니라 내용이다. 「원천 · 센 것」 표와 「못 그리는 것」 패널은
            2026-11-03 레인 4 에서 화면에서 뺐다(코이핀에 그 칸이 없다). */}
        <Panel
          fold
          title="대사 — 덤프가 센 계열 ↔ 화면이 센 줄"
          source={`덤프 ${view.d.generated}`}
        >
          <ul className="flex flex-col gap-1">
            <li className="text-label text-[var(--color-fg-muted)]">
              덤프 {signed(c.series)} · 화면 묶음 {signed(tally.groups)} · 줄 {signed(tally.rows)} ·
              수준이 선 줄 {signed(tally.live)} · 기간 {c.from} ~ {c.asof}
            </li>
            {c.negativeHistory.map((n) => (
              <li key={n.ticker} className="text-label text-[var(--color-fg-muted)]">
                <span className="sr-mono">{n.ticker}</span> {n.date}: {n.note}
              </li>
            ))}
          </ul>
        </Panel>
      </LineageRow>
    </PanelGrid>
  )
}
