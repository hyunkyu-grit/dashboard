import { InnerTabs, pickView } from '../_parts'
import { PlanPanels } from './_Plan'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { byAbsZ, mrBoard, mrZSeries, readCurveHistMatrix } from '../_data'
import { readRisk } from '../../curve/_data'
import { MrZ } from './_Z'
import { MrBoardTable } from '../rv/RvTables'

/* 탐색 › MR 보드 — **「지금 밴드 밖에 선 것이 무엇인가」 한 질문.**
 *
 * ★ 2026-11-09 — `scan/rv` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 *   양을 늘리면 그만임」). **표는 그대로다** — 자리만 옮겼다.
 *
 * ⚠ 화면이 한 패널이라 `PanelGrid rows={1}` 이다. 25행이 한 뷰포트를 넘으면 **패널 몸통**이
 *   구른다([OWNER 2026-11-03] 「상자 안 스크롤 유지」) — 창은 안 구른다.
 *
 * ⛔ 칩 거르개는 2026-11-09 에 폐기됐다([OWNER] 「블록 쌓아서 테크니컬 테스트해보는 것
 *   폐기」). 까닭과 무엇이 빠졌는지는 `../rv/RvTables.tsx` 의 MR 절에 적혀 있다.
 */

export const dynamic = 'force-dynamic'

async function MrPanels() {
  const mr = await mrBoard()

  if (!mr.ok) {
    return (
      <Panel title="탐색 › MR 보드" status="empty">
        <EmptyState
          kind="source-down"
          what="BSS · 퓨처스왑 · IRS 커브 · 플라이 볼린저"
          source="sauron-v2 :8200 /api/mr/board"
          detail={mr.down ? '백엔드가 응답하지 않습니다.' : undefined}
        />
      </Panel>
    )
  }

  //   목업 14 — 오른쪽 z 그림. 줄을 |z| 순으로 두고 IRS 이력이 있는 것만 그림에 선다.
  const risk = readRisk()
  const hist = readCurveHistMatrix()?.matrix ?? null
  const zs = risk ? mrZSeries(risk.swap, byAbsZ(mr.data.rows), mr.data.params.window, hist) : []
  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-[3fr_2fr]">
      <Panel
        title="MR 보드"
        /*  ★ 출처 줄이 **σ 규약까지** 적는다 (DEFS-LOCK D2/D3, 2026-11-12) — 이 화면의
            z·%B 는 표본 σ 로 옮긴 수이고(저쪽은 모집단 σ), 밴드·상태·문턱은 엔진 그대로다. */
        source={`창 ${mr.data.params.window}일 · 밴드 ${mr.data.params.k}σ · z·%B 표본 σ · 밴드·상태는 엔진 모집단 σ · ${mr.data.rows.length}행`}
      >
        <MrBoardTable
          rows={byAbsZ(mr.data.rows)}
          window={mr.data.params.window}
          k={mr.data.params.k}
        />
      </Panel>
      <Panel
        title="잔차 z 와 밴드"
        source={`창 ${mr.data.params.window}일 · ±${mr.data.params.k}σ`}
        info="z = (수준 − 창 평균) / 창 표본 σ · 커브·플라이는 IRS 수준 이력(risk.json), BSS·FSW 는 curve_hist 본드스왑·퓨처스왑 칸으로 다시 짓는다 · 선물 내재금리는 이력이 없어 안 선다 · 반감기 = 창 250일 AR(1)"
        fill
      >
        {zs.length > 0 ? <MrZ series={zs} k={mr.data.params.k} /> : <EmptyState kind="no-data" what="IRS 이력이 없어 z 그림을 못 세운다" />}
      </Panel>
    </div>
  )
}

/* ── 안쪽 전환 ([OWNER 2026-11-12 §0 ③] 상단 4 × 안쪽 패널) ───────────────────────────
 * 주소 쿼리 `v` 가 보기를 고른다. 새 부품 없음 · 클라이언트 상태 없음 · 창 스크롤 0. */
const VIEWS = [{ id: 'board', label: '보드' }, { id: 'plan', label: '계획' }] as const

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ v?: string | string[] }>
}) {
  const v = pickView(VIEWS, (await searchParams).v)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <InnerTabs base="/scan/mr" views={VIEWS} current={v} />
      <div className="min-h-0 flex-1">
        {v === 'plan' ? <PlanPanels /> : <MrPanels />}
      </div>
    </div>
  )
}
