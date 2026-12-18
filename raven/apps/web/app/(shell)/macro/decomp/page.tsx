import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { SeriesPane, type SeriesRow } from '@/components/charts/SeriesPane'
import { MISSING, RANGE_POS_DEF, RANGE_POS_WORD, level } from '@/lib/format'
import {
  GOOD,
  MACRO_CORE_SOURCE,
  badge,
  pickSources,
  readMacroCore,
  stalest,
  statusOf,
} from '../_data'
import { AcmPanels } from './AcmPanels'

/* 매크로 › 미 분해 — **「미 10Y 는 무엇으로 쪼개지나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/global` 의 패널 셋이다 — ACM 만기 프로파일 · 미 10년 대 원화 10년 · 미 커브
 * 스프레드. [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면
 * 그만임」으로 여덟 패널짜리 `macro/global`(1440×900 본문 **2,199px** 넘침)을 네 화면으로
 * 갈랐다.
 *
 * 셋이 한 질문인 까닭: 전부 **미 커브를 쪼개는 수**다. ACM 은 수익률을 기대경로와
 * 기간프리미엄으로 쪼개고, 커브 스프레드(10Y−2Y · 10Y−3M)는 같은 커브를 **구간으로**
 * 쪼갠다. 기대인플레(BEI)는 명목의 다른 쪼개기라 `macro/policy` 에 선다 — 거기서는
 * 정책금리와 **명목의 두 다리**로 읽힌다.
 *
 * ── 원천이 하나다 ────────────────────────────────────────────────────────────
 * 셋 다 `macro_core.json`(리포 안 parquet)이다. `macro_bbg.json`(원격 MariaDB)과 섞지
 * 않는다 — 한쪽이 죽으면 그쪽 화면만 비어야 한다.
 *
 * ── 줄 짜임 ──────────────────────────────────────────────────────────────────
 * 1440×900 의 한 뷰포트에 드는 줄은 **둘**(`--panel-row-min` 316 × 2 + 틈 ≤ 본문 796):
 *   줄 1 — ACM 만기 프로파일(전폭 · 성분 여섯 줄 × 만기 열)
 *   줄 2 — 미 10년 대 원화 10년(한 칸) + 미 커브 스프레드(두 칸) = 3열이 꽉 찬다
 * ⚠ 셋째 칸을 비우지 않으려고 스프레드를 `span={2}` 로 둔다 — 격자에서는 **패널 폭이
 *   아니라 줄 짜임**이 바닥 구멍을 만든다(`AcmPanels.tsx` 머리의 같은 수).
 */

export const dynamic = 'force-dynamic'

export default async function MacroDecompPage() {
  const d = readMacroCore()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="미 국채 분해 · 커브 스프레드" status="empty">
          <EmptyState
            kind="source-down"
            what="ACM 위험중립·기간프리미엄 · 미 커브 스프레드"
            source={MACRO_CORE_SOURCE}
            detail="python scripts/dump_macro_core.py --write"
          />
        </Panel>
      </PanelGrid>
    )
  }

  /* ACM 분해는 `macro_core.json` 쪽이고 신선도도 그쪽 원천이 말한다 — bbg 배지를 돌려
     쓰면 리포 안 parquet 가 낡아도 초록으로 보인다. */
  const acmSrc = pickSources(d.sources, ['nyfed_acm', 'ecos'])
  const fredSrc = pickSources(d.sources, ['fred'])

  const spreadHist: SeriesRow[] = d.global.spreads.rows.map((r) => ({
    id: r.id,
    label: r.label,
    unit: r.unit,
    digits: 1,
    series: r.series,
  }))

  return (
    <PanelGrid rows={2}>
      <AcmPanels
        t={d.transmission}
        status={statusOf(stalest(acmSrc)?.level)}
        source={badge(stalest(acmSrc), '1Y~10Y')}
      />

      {/* 이력(그림)과 수준(표)이 같은 두 계열이라 한 패널이다(2026-11-04 결정). */}
      <Panel
        span={2}
        title="미 커브 스프레드 — 이력과 수준 (bp)"
        /* ⚠ 머리는 **짧게**. 「· 250영업일」을 더했더니 21px 넘쳤다(실측 2026-11-04 ·
           `scratchpad/probe_heads.py`). 점 수는 그림의 범위 칩이 적는다. */
        source={`${stalest(fredSrc)?.max ?? ''} 기준 · FRED %p → bp`}
        status={statusOf(stalest(fredSrc)?.level)}
      >
        {spreadHist.length > 0 && <SeriesPane rows={spreadHist} height={160} attribution={false} />}
        <table className="sr-table mt-2">
          <thead>
            <tr>
              <th>계열</th>
              <th className="sr-num">수준 (bp)</th>
              <th className="sr-num">전일</th>
              <th className="sr-num">1개월</th>
              <th className="sr-num" title={RANGE_POS_DEF}>
                {RANGE_POS_WORD}
              </th>
            </tr>
          </thead>
          <tbody>
            {d.global.spreads.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td className="sr-num">{level(r.now, 1)}</td>
                {/* 기울기는 좋/나쁨이 없다 — 스팁이 좋은지는 포지션이 말한다 */}
                <td className="sr-num">
                  <DeltaCell delta={r.d1} good={GOOD.unknown} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.d1m} good={GOOD.unknown} />
                </td>
                <td className="sr-num">
                  <PctBar pct={r.range?.pct} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          기준일 {d.global.spreads.rows[0]?.asof ?? MISSING}.
        </p>
      </Panel>
    </PanelGrid>
  )
}
