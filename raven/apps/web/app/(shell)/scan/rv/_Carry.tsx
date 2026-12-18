/*  ★ 2026-11-12 [OWNER §0 ③] 탐색 10 → 4 — 이 파일은 옛 `scan/carry` 의 몸통을 **그대로**
    옮긴 것이다(지우기이지 짓기가 아니다). 옛 주소는 307 로 여기 온다. */
import { Scatter } from '@/components/charts/Scatter'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { level } from '@/lib/format'
import { rvAnalysis, rvScatter } from '../_data'
import { type CandidateRow, CandidateTable, SwapPointTable } from './RvTables'

/* 탐색 › 버티는 폭 — **「틀려도 버티나」 한 질문.**
 *
 * ★ 2026-11-09 — `scan/rv` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 *   양을 늘리면 그만임」). **지운 패널은 없다** — 「어디가 싸고 비싼가」(`scan/rv`)와
 *   「틀려도 버티나」(여기)는 다른 질문이라 질문으로 갈랐다.
 *
 * 세 패널이 한 질문의 세 토막이다:
 *   · 싼 정도 × 버티는 폭  싼 쪽이 버티는 폭도 주나 — 두 축으로만 보인다
 *   · 스왑포인트            같은 계열 안에서 테너를 바꿔 얻는 금리
 *   · 캐리 + 롤             후보 전수(섹터 9 × 테너 9) · 손익분기까지
 *
 * 색: 전부 「싸냐 비싸냐」라 좋/나쁨이 없다 — 표 열 정의가 `GOOD.unknown` 을 적는다
 * (`../rv/RvTables.tsx`). 이 화면에 색이 없는 것이 설계다.
 */


export async function CarryPanels() {
  const rv = await rvAnalysis()

  if (!rv.ok) {
    return (
      <Panel title="탐색 › 버티는 폭" status="empty">
        <EmptyState
          kind="source-down"
          what="싼 정도 × 버티는 폭 · 스왑포인트 · 캐리/롤 후보"
          source="sauron-v2 :8200 /api/rv/analysis"
          detail={rv.down ? '백엔드가 응답하지 않습니다.' : undefined}
        />
      </Panel>
    )
  }

  const a = rv.data
  const scatter = rvScatter(a.credit.items)

  /* 섹터 9 × 테너 9 = 81행. 섹터 이름을 **줄마다** 싣는다 — 앞 판은 그 섹터 첫 줄에만
     적었고 그것도 정렬이 달리면 거짓이 되는 칸이다. */
  const candidates: CandidateRow[] = a.sectors.flatMap((s) =>
    s.candidates.map((c) => ({ ...c, id: `${s.id}-${c.tenor}`, sector: s.label })),
  )

  return (
    <PanelGrid rows={2}>
      {/* `fill` 을 안 켠다 — `Scatter` 는 제 높이(`--chart-h`)를 들고 있다. 켜면 몸통만
          늘어나고 캔버스는 그대로라 아래가 빈다. */}
      <Panel span={2} title="싼 정도 × 버티는 폭" source={`credit.items ${scatter.length}칸`}>
        {/* 표로는 두 열을 눈으로 짝지어야 하고 56줄에서는 그게 안 된다. 두 축으로 둔다. */}
        {/* ★ 2026-11-09 — **단위를 준다.** 눈금의 수를 `lib/format.ts::bp()` 가 짓게 하는
            열쇠다(안 주면 `rate()` 가 서서 bp 축이 % 자로 찍힌다). 앞 판은 그림이
            `toFixed()` 로 따로 셌고, 그래서 같은 수가 표와 그림에서 다르게 찍혔다. */}
        <Scatter
          points={scatter}
          xLabel="싼 정도 (bp) — 오른쪽이 쌈"
          yLabel="캐리 + 롤 (bp)"
          xUnit="bp"
          yUnit="bp"
          ariaLabel="크레딧 RV 56칸의 싼 정도와 버티는 폭"
        />
      </Panel>

      <Panel span={1} title="스왑포인트" source={`pool.swapPoints ${a.pool.swapPoints.length}쌍`}>
        {a.pool.swapPoints.length === 0 ? (
          <EmptyState kind="no-data" what="조건에 맞는 스왑포인트" source="/api/rv/analysis · pool" />
        ) : (
          <SwapPointTable
            rows={a.pool.swapPoints.map((p) => ({
              id: `${p.from.sector}${p.from.tenor}-${p.to.sector}${p.to.tenor}`,
              from: `${p.from.sector} ${p.from.tenor}`,
              to: `${p.to.sector} ${p.to.tenor}`,
              dyBp: p.dyBp,
              dyLinearBp: p.dyLinearBp,
            }))}
          />
        )}
      </Panel>

      <Panel
        title="캐리 + 롤"
        source={`${a.hMonths}개월 보유 · 조달 ${a.funding.label} ${level(a.funding.latest, 2)}%`}
      >
        {/* 섹터 9 × 테너 9 = 81행. 상자 안 스크롤 — 후보 전부가 답은 아니고, 길잡이는
            섹터 머리말이 아니라 **고를 수 있는 섹터 열**이 된다(정렬을 달면 머리말이 거짓이 된다). */}
        <CandidateTable rows={candidates} />
      </Panel>
    </PanelGrid>
  )
}
