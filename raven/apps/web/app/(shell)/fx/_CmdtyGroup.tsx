import { Spark } from './_Spark'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { MISSING, level } from '@/lib/format'
import {
  badge,
  type CmdtyGroup,
  FX_BBG_SOURCE,
  FX_GOOD,
  type FxBbg,
  pickSources,
  rangeText,
  readFxBbg,
  stalest,
  statusOf,
} from '@/lib/data'
import type { ScreenStatus } from '@/lib/ia'

/* 원자재 한 **묶음**의 표 — 네 화면(`commodity`·`gold`·`metal`·`ags`)이 같이 쓴다.
 *
 * ★ 2026-11-09 — 앞 판은 묶음 다섯을 `fx/commodity` 한 화면에 세로로 쌓았고 1440×900 에서
 *   본문이 **1,252px** 넘쳤다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면
 *   그만임」). **묶음을 지우거나 한 표로 뭉치지 않았다** — 같은 표가 네 화면에 서므로
 *   표를 부품으로 뗀다. 묶음마다 화면에 적히는 글(`g.label`·계열 수)은 그대로다.
 *   ⇒ 갈린 자리: 유가(+물가 기대) · 금(+대사) · 산업금속·운임 · 농산물.
 *
 * ── 색 ─────────────────────────────────────────────────────────────────────────
 * 원자재 칸은 전부 `FX_GOOD`('none') 이다. 원자재가 오르는 게 **우리에게** 좋은지는
 * 포지션이 말한다 — 금리 데스크에서 유가가 오르면 기대인플레를 밀어 채권에 나쁜 쪽이
 * 그럴듯하고, 우리는 금을 들고 있지도 않다. 까닭은 `lib/fx.ts` 머리에 적혀 있다.
 *
 * ── 단위 ───────────────────────────────────────────────────────────────────────
 * 한 표 안에서도 계열마다 단위가 다르다(달러/배럴 · 달러/톤 · 센트/파운드 · 센트/부셸 ·
 * 유로/MWh · 지수). 그래서 **열은 %**이고 수준 차 열이 없다. 단위는 제 열에 글자로 선다.
 * 한 y축에 올리지 않는다는 규약의 자리라 그림도 계열마다 제 스파크라인을 그린다.
 */

export type CmdtyView = { d: FxBbg; source: string; status: ScreenStatus }

/** 네 화면이 **같은 원천·같은 기준일 줄**을 적게 하는 자리. 못 읽으면 `null`. */
export function readCmdty(): CmdtyView | null {
  const d = readFxBbg()
  if (!d) return null
  const src = pickSources(d.sources, ['bbg_timeseries'])
  return {
    d,
    source: badge(stalest(src), `${d.commodity.window}영업일 창`),
    status: statusOf(stalest(src)?.level),
  }
}

export const CMDTY_SOURCE = FX_BBG_SOURCE

function groupOf(d: FxBbg, id: string): CmdtyGroup | null {
  return d.commodity.groups.find((g) => g.id === id) ?? null
}

export function CmdtyGroupPanel({ view, id }: { view: CmdtyView; id: string }) {
  const g = groupOf(view.d, id)
  if (g === null) {
    /*  덤프에 그 묶음이 없다 — **대체물을 넣지 않는다.** 「없다」를 그대로 적는다. */
    return (
      <Panel title={`원자재 묶음 ${id}`} status="empty">
        <EmptyState kind="no-data" what={`덤프의 원자재 묶음 ${id}`} source={CMDTY_SOURCE} />
      </Panel>
    )
  }
  return (
    <Panel title={`${g.label} — ${g.rows.length}계열`} source={view.source} status={view.status}>
      <table className="sr-table">
        <thead>
          <tr>
            <th>계열</th>
            <th className="sr-mono">티커</th>
            <th>기준일</th>
            <th className="sr-num">수준</th>
            <th>단위</th>
            <th className="sr-num">전 영업일 (%)</th>
            <th className="sr-num">1개월 (%)</th>
            <th className="sr-num">1년 (%)</th>
            <th className="sr-num">1년 레인지 자리</th>
            {/* 자리만으로는 **무엇의** 자리인지 모른다 — 양 끝을 옆에 적는다 */}
            <th className="sr-num">1년 범위 (최저 ~ 최고)</th>
            <th>추이 (250일)</th>
          </tr>
        </thead>
        <tbody>
          {g.rows.map((r) => (
            <tr key={r.ticker}>
              <td>{r.label}</td>
              {/* 티커는 기계 식별자다 — 모노는 여기에만 쓴다 */}
              <td className="sr-mono text-label">{r.ticker}</td>
              <td className="sr-tnum">{r.asof ?? MISSING}</td>
              {/* 수준은 잉크다 */}
              <td className="sr-num">{level(r.now, r.digits ?? 2)}</td>
              <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
              {/* 원자재가 오르는 게 우리에게 좋은지는 포지션이 말한다 — 색 없이 글리프만 */}
              <td className="sr-num">
                <DeltaCell delta={r.chg1d} good={FX_GOOD} digits={2} />
              </td>
              <td className="sr-num">
                <DeltaCell delta={r.chg1m} good={FX_GOOD} digits={2} />
              </td>
              <td className="sr-num">
                <DeltaCell delta={r.chg1y} good={FX_GOOD} digits={2} />
              </td>
              <td className="sr-num">
                <PctBar pct={r.range?.pct} />
              </td>
              <td className="sr-num">{rangeText(r.range, r.digits ?? 2)}</td>
              <td>
                <Spark points={r.series} label={`${r.label} 250일 추이`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* 덤프의 `note`(단위 설명 산문)는 2026-11-03 레인 4 에서 화면에서 뺐다 — 단위는
          「단위」 열이 이미 적는다. 글은 `public/data/fx_bbg.json` 에 그대로. */}
    </Panel>
  )
}
