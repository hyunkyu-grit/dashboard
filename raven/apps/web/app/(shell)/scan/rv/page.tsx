import { InnerTabs, pickView } from '../_parts'
import { CarryPanels } from './_Carry'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, signed } from '@/lib/format'
import { GOOD, heatRow, readCurveHistMatrix, rvEnds, rvExtras, rvScatter } from '../_data'
import { Scatter } from '@/components/charts/Scatter'
import { rvAnalysis } from '../_data'
import { CreditRvTable, type RvEndRow } from './RvTables'

/* 탐색 › RV — **「어디가 싸고 어디가 비싼가」 한 질문.**
 *
 * ── ★★★ 2026-11-09 — 한 화면이던 것을 **탭 넷**으로 갈랐다 ────────────────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 이 화면은 1440×900 에서 본문이 **3,657px** 넘쳤다 —
 * 25화면 중 최악이었다. 패널을 지운 것이 **하나도 없고** 질문으로 갈라 자리만 옮겼다:
 *   · 이 화면 `scan/rv`      싼 쪽·비싼 쪽 + 섹터 × 테너 — **어디가 싸고 비싼가**
 *   · `scan/carry`           싼 정도 × 버티는 폭 · 스왑포인트 · 캐리+롤 — **틀려도 버티나**
 *   · `scan/mr`              MR 보드 — **지금 밴드 밖에 선 것**
 *   · `scan/factor`          PCA 설명력·로딩 · 분해 — **커브를 쪼개면**
 * 셋은 **다른 질문**이다(규약 §화면 구성 「한 화면은 한 질문」). 「절반씩 자르기」가 아니다.
 * ⚠ 옛 주소는 **안 죽었다** — `scan/rv` 가 그대로 첫 탭이라 되보낼 자리가 없다.
 *
 * 생김새는 `app/(shell)/curve/curve/page.tsx` 를 본뜬다 — 수준 · 변화 · 백분위를 한 줄에.
 * 수준은 잉크, 백분위는 막대.
 *
 * ── 이 화면에 색이 거의 없는 까닭 ───────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」다. 이 화면의 수는 전부 **「싸냐 비싸냐」**다 —
 * z · 백분위 · 저평가(bp) · %B · 스프레드 수준. 그게 좋은지는 **포지션을 알아야** 말할 수
 * 있고 우리는 포지션을 모른다. ⇒ 전부 `GOOD.unknown`('none') 이고 글리프와 수만 선다.
 * 캐논이 「z 의 부호는 방향이 아니다」라고 적은 양이 정확히 이 화면이다.
 *
 * ── 순위를 우리가 다시 매기지 않는 까닭 ─────────────────────────────────────────
 * 레거시가 `score`·`rank`·`rankDelta` 를 이미 낸다(가중 abs .4 / sector .4 / curve .2).
 * 여기서 다시 매기면 같은 양이 두 자리에서 다른 순위가 되고, 주간 리포트 [RV] 와 화면이
 * 갈린다. 캐논 「흡수한 코드의 숫자를 바꾸지 않는다」.
 */

export const dynamic = 'force-dynamic'

const TOP = 10

async function RvPanels() {
  const rv = await rvAnalysis()

  if (!rv.ok) {
    return (
      <Panel title="탐색 › RV" status="empty">
        <EmptyState
          kind="source-down"
          what="크레딧 RV 56칸 · 섹터 × 테너 z 히트표"
          source="sauron-v2 :8200 /api/rv/analysis"
          detail={rv.down ? '백엔드가 응답하지 않습니다.' : undefined}
        />
      </Panel>
    )
  }

  const a = rv.data
  const { cheap, rich } = rvEnds(a.credit.items, TOP)

  /* 싼 쪽과 비싼 쪽을 **한 표**로. 앞 판은 가운데에 `colSpan={15}` 짜리 가름줄을 넣어 두
     토막을 갈랐는데, 정렬을 달면 그 줄이 엉뚱한 자리로 떠내려가 거짓이 된다 ⇒ 「어느
     쪽인가」를 **열로 눕혀** 고르고 정렬할 수 있게 했다. 열 머리는 거짓이 될 수 없다. */
  //   목업 13 — 손익분기/σ · 52주 범위는 API 에 없어 curve_hist 본드스왑 칸으로 센다(`lib/rvextra.ts`).
  const extras = rvExtras(a.credit.items, readCurveHistMatrix()?.matrix ?? null)
  const withX = (it: (typeof cheap)[number]) => ({ beOverSigma: extras.get(it.seriesId)?.beOverSigma ?? null, range: extras.get(it.seriesId)?.range ?? null })
  const ends: RvEndRow[] = [
    ...cheap.map((it) => ({ ...it, ...withX(it), id: `cheap-${it.seriesId}`, side: '싼 쪽' as const })),
    ...rich.map((it) => ({ ...it, ...withX(it), id: `rich-${it.seriesId}`, side: '비싼 쪽' as const })),
  ]

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-[3fr_2fr]">
      {/* 목업 13 — 왼쪽 표, 오른쪽 위 산점(싼 정도 × 버티는 폭), 아래 섹터×테너 히트. */}

      {/* 싼 쪽과 비싼 쪽은 한 질문(「어디가 싸고 비싼가」)이라 표 둘이 아니라 한 표의 두 토막이다. */}
      <Panel
        title={`크레딧 RV — 싼 쪽 ${TOP} · 비싼 쪽 ${TOP}`}
        source={`credit.items ${a.credit.items.length}칸 · ${a.asof.creditMatrix ?? ''}`}
      >
        <CreditRvTable rows={ends} />
      </Panel>

      <div className="grid min-h-0 grid-rows-2 gap-3">
      <Panel
        title="싼 정도 × 버티는 폭"
        source={`credit.items ${a.credit.items.length}칸 · bp`}
        info="x = 등급 커브 대비 잔차(+면 싸다) · y = 캐리+롤(스프레드가 그만큼 벌어져도 버틴다). 오른쪽 위가 「싸고 버틸 여유도 있음」. 표의 버티는 폭/σ 는 σ(3개월 스프레드 변화·250일)로 나눈 것 — curve_hist 본드스왑 칸이 있는 테너만."
        fill
      >
        <Scatter
          points={rvScatter(a.credit.items)}
          xLabel="싼 정도"
          yLabel="버티는 폭"
          xUnit="bp"
          yUnit="bp"
          ariaLabel="크레딧 섹터·테너의 싼 정도와 버티는 폭"
          labels
        />
      </Panel>
      <Panel
        title="섹터 × 테너 (bp · 52주 z)"
        source={`heat · ${a.window} 창`}
      >
        {/* ⛔ **이 표만 손으로 남겼다.** `.claude/rules/frontend.md` 규칙 ①이 「새 화면을
            지을 때 먼저 «이건 넷 중 무엇인가»를 묻고, 넷 다 아니면 왜 아닌지 코드에
            적어라」다. 물었고, 답은 **원시형 ②(히트맵)**이다 — 원시형 ①(열 고르는 표)이
            아니다. 까닭 둘:
              ① **한 섹터가 두 줄**이다(위 = 기준 대비 bp, 아래 = 그 수준의 52주 z).
                 `DataTable` 의 전제는 「한 줄 = 한 자료」라 한 자료를 두 줄로 못 그린다.
              ② 열이 **테너**이고 자료에서 나온다(`a.heat.tenors`). 열 고르개·거르개가
                 할 일이 없고, 축이 바뀌면 열이 바뀌어야 한다.
            ⇒ 히트맵 부품은 `CreditLadder`·`Treemap` 으로 갈려 있고 그것을 하나로 묶는
            것은 **레인 C**(`components/charts/**`)의 일이다. 여기서 또 한 판본을 만들지 않는다. */}
        <table className="sr-table">
          <thead>
            <tr>
              <th>섹터</th>
              <th>기준</th>
              {a.heat.tenors.map((t) => (
                <th key={t} className="sr-num">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.heat.sectors.map((s) => {
              const cells = heatRow(s.cells, a.heat.tenors)
              return [
                <tr key={`${s.id}-bp`}>
                  <td>{s.label}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{s.baseLabel}</td>
                  {cells.map((c, i) => (
                    <td key={`${s.id}-bp-${a.heat.tenors[i]}`} className="sr-num">
                      {c ? signed(c.nowBp, 1) : MISSING}
                    </td>
                  ))}
                </tr>,
                <tr key={`${s.id}-z`}>
                  <td className="text-label text-[var(--color-fg-muted)]">52주 z</td>
                  <td className="text-label text-[var(--color-fg-muted)]">
                    {cells.find((c) => c)?.obs ?? MISSING}관측
                  </td>
                  {cells.map((c, i) => (
                    <td key={`${s.id}-z-${a.heat.tenors[i]}`} className="sr-num">
                      {/* z 에는 색이 없다 — 「싸냐 비싸냐」이고 「좋냐」가 아니다 */}
                      <DeltaCell delta={c?.z52} good={GOOD.unknown} digits={2} />
                    </td>
                  ))}
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </Panel>
      </div>
    </div>
  )
}

/* ── 안쪽 전환 ([OWNER 2026-11-12 §0 ③] 상단 4 × 안쪽 패널) ───────────────────────────
 * 주소 쿼리 `v` 가 보기를 고른다. 새 부품 없음 · 클라이언트 상태 없음 · 창 스크롤 0. */
const VIEWS = [{ id: 'ends', label: '싼 쪽 · 비싼 쪽' }, { id: 'carry', label: '버티는 폭' }] as const

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ v?: string | string[] }>
}) {
  const v = pickView(VIEWS, (await searchParams).v)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <InnerTabs base="/scan/rv" views={VIEWS} current={v} />
      <div className="min-h-0 flex-1">
        {v === 'carry' ? <CarryPanels /> : <RvPanels />}
      </div>
    </div>
  )
}
