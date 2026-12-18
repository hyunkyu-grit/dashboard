import { CMDTY_SOURCE, CmdtyGroupPanel, readCmdty } from '../_CmdtyGroup'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed, level } from '@/lib/format'
import {
  badge,
  commodityHeadlines,
  FX_GOOD,
  pickSources,
  spansZero,
  stalest,
  statusOf,
  windowGap,
} from '@/lib/data'

/* FX · 원자재 › 유가 · 물가 기대 — **「유가가 어디 있고 물가 기대를 미나」 한 질문.**
 *
 * ── ★★★ 2026-11-09 — 원자재 한 화면을 **탭 넷**으로 갈랐다 ───────────────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 앞 판은 묶음 다섯(에너지·귀금속·산업금속·농산물·
 * 지수·운임) + 금 대사 + KRX 금 + 상관을 세로로 쌓아 1440×900 에서 본문이 **1,252px**
 * 넘쳤다. **지운 패널 0** — 질문으로 갈랐다:
 *   · 이 화면 `fx/commodity`  에너지 + 유가 × 기대인플레 — **유가와 물가**
 *   · `fx/gold`               귀금속 + 금 대사(KRX ↔ COMEX) + KRX 금 선물 — **금**
 *   · `fx/metal`              산업금속 + 지수·운임 — **실물 경기**
 *   · `fx/ags`                농산물 — **식료 가격**
 * ⚠ 옛 주소는 **안 죽었다** — `fx/commodity` 가 그대로 첫 탭이라 되보낼 자리가 없다.
 *
 * ── 앞 판정이 틀렸다(2026-11-03 기록) ──────────────────────────────────────────
 * 이 화면은 한때 KRX 금 선물 한 줄이었고, 그 까닭이 「`fred.parquet` 22계열에 유가가
 * 없다」였다. **한 창고만 보고 내린 판정이고 틀렸다** — `bbg_data.timeseries` 의 `커머디티`
 * 범주에 22계열이 2020-01-02 부터 살아 있다. 「없다」를 적을 때는 **몇 창고를 봤는지**
 * 같이 적어야 한다.
 */

export const dynamic = 'force-dynamic'

export default function FxCommodityPage() {
  const view = readCmdty()

  if (view === null) {
    return (
      <Panel title="FX · 원자재 › 유가 · 물가 기대" status="empty">
        <EmptyState
          kind="source-down"
          what="유가 · 금속 · 농산물 · 운임 22계열"
          source={CMDTY_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const d = view.d
  const beiSrc = pickSources(d.sources, ['fred'])

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* ── 답 ── 큰 수 띠는 **격자 밖**이다(2026-11-03 레인 4): 격자 안에 두면 띠가
          혼자 뷰포트의 1/N 을 받고 안이 희게 빈다. */}
      <HeadlineStrip items={commodityHeadlines(d)} />
      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          {/* ── 근거 ── */}
          <CmdtyGroupPanel view={view} id="energy" />

          <Panel
            title="유가 × 기대인플레 상관 (창 둘)"
            source={badge(stalest(beiSrc), `${d.bei.cells[0]?.full.from ?? ''} 부터`)}
            status={statusOf(stalest(beiSrc)?.level)}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>유가</th>
                  <th>기대인플레</th>
                  <th className="sr-num">전표본 상관</th>
                  <th className="sr-num">관측</th>
                  <th className="sr-num">{`${d.bei.postFrom} 이후 상관`}</th>
                  <th className="sr-num">관측</th>
                  <th className="sr-num">창 차</th>
                  <th className="sr-num">최대 일변화 (%)</th>
                  <th>그 날</th>
                </tr>
              </thead>
              <tbody>
                {d.bei.cells.map((cell) => (
                  <tr key={`${cell.oilTicker}-${cell.beiCode}`}>
                    <td>{cell.oil}</td>
                    <td>{cell.bei}</td>
                    {/* 상관은 수준이다 — 색을 입히지 않는다(변화분이 아니다) */}
                    <td className="sr-num">{level(cell.full.corr, 4)}</td>
                    <td className="sr-num">{signed(cell.full.n)}</td>
                    <td className="sr-num">{level(cell.post.corr, 4)}</td>
                    <td className="sr-num">{signed(cell.post.n)}</td>
                    {/* 두 창의 차 — 「좋은 차」가 없으므로 색 없이 글리프만 */}
                    <td className="sr-num">
                      <DeltaCell delta={windowGap(cell)} good={FX_GOOD} digits={4} />
                    </td>
                    <td className="sr-num">{level(cell.maxMovePct, 1)}</td>
                    <td className="sr-tnum">{cell.maxMoveDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 flex flex-col gap-1">
              {d.bei.cells.map((cell) => (
                <li
                  key={`${cell.oilTicker}-${cell.beiCode}-ci`}
                  className="text-label text-[var(--color-fg-muted)]"
                >
                  {cell.oil} × {cell.bei} 95% 구간 — 전표본{' '}
                  {cell.full.ciLo == null
                    ? '미산출'
                    : `${level(cell.full.ciLo, 3)} ~ ${level(cell.full.ciHi, 3)}`}
                  {spansZero(cell.full) ? ' (0 포함)' : ''} · {d.bei.postFrom} 이후{' '}
                  {cell.post.ciLo == null
                    ? '미산출'
                    : `${level(cell.post.ciLo, 3)} ~ ${level(cell.post.ciHi, 3)}`}
                  {spansZero(cell.post) ? ' (0 포함)' : ''}
                </li>
              ))}
            </ul>
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              {d.bei.unitX} 대 {d.bei.unitY} · 같은 날의 상관 (경로·인과 아님)
            </p>
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}
