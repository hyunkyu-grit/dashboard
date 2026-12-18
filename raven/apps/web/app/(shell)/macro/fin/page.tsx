import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { level, MISSING } from '@/lib/format'
import {
  GOOD,
  MACRO_CORE_SOURCE,
  badge,
  byGroup,
  pickSources,
  readMacroCore,
  stalest,
  statusOf,
} from '../_data'
import { Spark } from '../_Spark'

/* 매크로 › 금융여건 — **「돈값이 어디 있나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/dash` 의 패널 둘이다 — 원화 시장금리(일별) · 미국 금융여건 지수와 초과채권프리미엄.
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로
 * 아홉 패널짜리 `dash`(1440×900 본문 **2,866px** 넘침)를 네 화면으로 갈랐다.
 *
 * 둘이 한 질문인 까닭: 하나는 **원화 단기 돈값**(콜·CD·CP·은행채)이고 하나는 **달러 쪽
 * 금융여건**(NFCI·EBP)이다. 둘 다 「지금 돈을 빌리는 값이 느슨한가 조이는가」에 답하고,
 * 원화 금리 레벨·커브 자체는 `curve` 탭이 답한다 — 그래서 여기 안 들인다.
 *
 * ── 색이 한 자리에만 서는 까닭 ───────────────────────────────────────────────────
 * **원화 시장금리만 색을 쓴다** — 금리는 내리면 채권 강세라 우리에게 좋다(`GOOD.rate`).
 * 금융여건 지수·초과채권프리미엄은 느슨해지는 게 우리에게 좋은지 **포지션이 말하고 우리는
 * 포지션을 모른다** ⇒ `GOOD.unknown` 으로 색을 안 입힌다(`lib/macro.ts` 머리 ★★).
 */

export const dynamic = 'force-dynamic'

export default async function MacroFinPage() {
  const d = readMacroCore()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="원화 시장금리 · 금융여건" status="empty">
          <EmptyState
            kind="source-down"
            what="원화 시장금리(일별) · 미국 금융여건 지수와 초과채권프리미엄"
            source={MACRO_CORE_SOURCE}
            detail="python scripts/dump_macro_core.py --write"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const rate = pickSources(d.sources, ['ecos', 'bok_schedule'])
  const fin = pickSources(d.sources, ['fred', 'ebp'])

  return (
    <PanelGrid rows={2}>
      <Panel
        title="원화 시장금리 (일별)"
        source={badge(stalest(rate), `${d.dash.rates.asof ?? ''} · ${d.dash.rates.days}일`)}
        status={statusOf(stalest(rate)?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>묶음</th>
              <th>계열</th>
              <th className="sr-num">수준 (%)</th>
              <th className="sr-num">전일 (bp)</th>
              <th className="sr-num">1개월 (bp)</th>
              <th className="sr-num">1년 레인지 자리</th>
              <th>추이 (250일)</th>
            </tr>
          </thead>
          <tbody>
            {byGroup(d.dash.rates.rows).flatMap((g) =>
              g.rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-[var(--color-fg-muted)]">{i === 0 ? g.group : ''}</td>
                  <td>{r.label}</td>
                  <td className="sr-num">{level(r.now, 3)}</td>
                  {/* 금리는 내리면 채권 강세라 좋다 */}
                  <td className="sr-num">
                    <DeltaCell delta={r.d1} good={GOOD.rate} />
                  </td>
                  <td className="sr-num">
                    <DeltaCell delta={r.d1m} good={GOOD.rate} />
                  </td>
                  <td className="sr-num">
                    <PctBar pct={r.range?.pct} />
                  </td>
                  <td>
                    <Spark points={r.series} label={`${r.label} 250일 추이`} />
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
        {/* 한 행이 점으로만 차 있으면 「그냥 빈 칸」이 된다 — 왜 비었는지를 이름으로 말한다.
            실측: KOFR·콜금리는 원천이 하루 먼저 끝나 기준일에 값이 없다. */}
        {d.dash.rates.rows.some((r) => r.now == null) && (
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            기준일 {d.dash.rates.asof} 값 없음 —{' '}
            {d.dash.rates.rows
              .filter((r) => r.now == null)
              .map((r) => r.label)
              .join(' · ')}
            . 원천이 하루 먼저 끊김 · 미측정.
          </p>
        )}
      </Panel>

      <Panel
        title="금융여건 — 미국 지수와 초과채권프리미엄"
        source={badge(stalest(fin))}
        status={statusOf(stalest(fin)?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>계열</th>
              <th>원천</th>
              <th>기준일</th>
              <th className="sr-num">수준</th>
              <th>단위</th>
              <th className="sr-num">전 관측</th>
              <th className="sr-num">1개월</th>
              <th className="sr-num">레인지 자리</th>
              <th>추이</th>
            </tr>
          </thead>
          <tbody>
            {d.dash.fin.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td className="sr-mono text-label text-[var(--color-fg-muted)]">{r.source}</td>
                <td className="sr-tnum">{r.asof ?? MISSING}</td>
                <td className="sr-num">{level(r.now, 3)}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
                {/* 금융여건이 느슨해지는 게 우리에게 좋은지는 포지션이 말한다 — 색 없음 */}
                <td className="sr-num">
                  <DeltaCell delta={r.d1} good={GOOD.unknown} digits={3} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.d1m} good={GOOD.unknown} digits={3} />
                </td>
                <td className="sr-num">
                  <PctBar pct={r.range?.pct} />
                </td>
                <td>
                  <Spark points={r.series} label={`${r.label} 추이`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </PanelGrid>
  )
}
