import { RepeatPanel } from '../_RepeatPanel'
import { SeriesPane } from '@/components/charts/SeriesPane'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { signed, level } from '@/lib/format'
import {
  badge,
  FX_BBG_SOURCE,
  FX_GOOD,
  pickSources,
  rangeText,
  readFxBbg,
  stalest,
  statusOf,
  trillionUsd,
} from '@/lib/data'

/* FX · 원자재 › 통화 — **「다른 통화는 어디로 가나」 한 질문.**
 *
 * ★ 2026-11-09 — `fx/fx` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 *   양을 늘리면 그만임」). **지운 패널 0.** 그림(고르는 추이)과 표가 한 질문의 두 토막이다
 *   — 코이핀 틀 ①의 「오른쪽 위 시계열 + 아래 표」가 이 모양이다.
 *
 * ── 시계열은 **창을 사람이 바꾼다** ──────────────────────────────────────────────
 * 실측 2026-11-03 에 우리 39화면 중 시간 창을 바꿀 수 있는 곳이 **0** 이었다. 덤프가
 * 계열마다 250영업일을 이미 싣고 있었는데 60px 스파크라인으로만 썼다.
 *
 * ── 색이 없는 까닭 ───────────────────────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」다. **원화가 약해지는 게 좋은가?** 포지션에
 * 달렸고 우리는 포지션을 모른다 ⇒ 전부 `FX_GOOD`('none') 이고 글리프와 수만 선다.
 *
 * ⚠ **나라 결정과 어긋나는 자리다.** [OWNER 2026-11-04] 「나라에 해당하는 건 … **FX 같은
 *   거도 마찬가지고**」인데 이 표의 통화 줄은 `lib/flag.ts::COUNTRIES` 보다 훨씬 많다(줄
 *   수는 덤프가 세고 패널 제목이 적는다). 줄이는 것은 **도메인 결정**이라 이 레인이 못
 *   고친다 — 그대로 두고 보고한다(2026-11-09 창 스크롤 레인).
 */

export const dynamic = 'force-dynamic'

export default function FxCcyPage() {
  const d = readFxBbg()

  if (!d) {
    return (
      <Panel title="FX · 원자재 › 통화" status="empty">
        <EmptyState
          kind="source-down"
          what="통화 27 · 250영업일 추이"
          source={FX_BBG_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const bbgSrc = pickSources(d.sources, ['bbg_timeseries'])
  const pairs = d.fx.pairs

  return (
    <PanelGrid rows={2}>
      <Panel title="통화 추이 — 고른 계열만" source="bbg_data.timeseries · 250영업일">
        <SeriesPane
          rows={pairs.rows.map((r) => ({
            id: r.id,
            label: r.label,
            unit: r.unit,
            digits: r.digits,
            series: r.series,
          }))}
          initial={['USDKRW Curncy']}
        />
      </Panel>

      <Panel
        title={`통화 ${signed(pairs.rows.length)}`}
        source={badge(stalest(bbgSrc), `${d.gdp ? `GDP ${d.gdp.year}년` : 'GDP 없음'}`)}
        status={statusOf(stalest(bbgSrc)?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>묶음</th>
              <th>통화</th>
              <th className="sr-mono">티커</th>
              <th className="sr-num">호가</th>
              <th>호가 단위</th>
              <th className="sr-num">호가 전일 (%)</th>
              <th className="sr-num">통화 전일 (%)</th>
              <th className="sr-num">통화 1개월 (%)</th>
              <th className="sr-num">통화 1년 (%)</th>
              <th className="sr-num">1년 레인지 자리</th>
              {/* 「칸이 서는가」 열을 여기 두지 않는다 — `fx/reer` 의 접은 매칭 표가 까닭까지
                  적는다. 같은 사실을 두 자리에 적으면 한 자리는 반드시 낡는다. */}
              <th className="sr-num">1년 범위 (최저 ~ 최고)</th>
              <th className="sr-num">GDP (조달러)</th>
            </tr>
          </thead>
          <tbody>
            {pairs.rows.map((r, i) => (
              <tr key={r.ticker}>
                <td className="text-[var(--color-fg-muted)]">
                  {i === 0 || pairs.rows[i - 1]?.group !== r.group ? r.group : ''}
                </td>
                <td>{r.label}</td>
                <td className="sr-mono text-label">{r.ticker}</td>
                {/* 수준은 잉크다 */}
                <td className="sr-num">{level(r.now, r.digits ?? 4)}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
                {/* 환율은 좋/나쁨이 정해지지 않는다 — 전부 색 없이 글리프만 */}
                <td className="sr-num">
                  <DeltaCell delta={r.chg1d} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.ccy1d} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.ccy1m} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.ccy1y} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <PctBar pct={r.range?.pct} />
                </td>
                <td className="sr-num">{rangeText(r.range, r.digits ?? 4)}</td>
                <td className="sr-num">{signed(trillionUsd(r.gdpUsd), 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          호가 전일 = 적힌 수의 방향 · 통화 전일 = 달러 대비 방향 (유로달러 류는 부호 반대) ·
          GDP 빈 칸은 0 아니라 못 맞춘 것
        </p>
      </Panel>

      {/* ── 계보 — 접는다. 통화 **27 전체**를 세는 원장이라 이 화면에 선다. ── */}
      <LineageRow>
        <RepeatPanel watch={pairs.repeats} what="통화" />
      </LineageRow>
    </PanelGrid>
  )
}
