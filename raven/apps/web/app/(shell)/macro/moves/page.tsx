import { CurveChart } from '@/components/charts/CurveChart'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { level, MISSING } from '@/lib/format'
import {
  GOOD,
  MACRO_BBG_SOURCE,
  badge,
  cellAt,
  curveSeries,
  pickSources,
  readMacroBbg,
  stalest,
  statusOf,
  type MatrixCell,
} from '../_data'

/* 매크로 › 움직임 — **「어제 어떻게 움직이고 정책을 어떻게 기대하나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/global` 의 패널 둘이다 — 「나라 × 테너 전일 대비 변화」와 「정책기대 단기 스왑
 * 기간구조」. [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면
 * 그만임」으로 여덟 패널짜리 `macro/global`(1440×900 본문 **2,199px** 넘침)을 네 화면으로
 * 갈랐다.
 *
 * 둘이 한 질문인 까닭: 수준(어디 있나)은 `macro/global` 이 답하고 **여기는 「어디로」**다.
 * 어제의 bp 는 이미 일어난 움직임이고 OIS 기간구조는 앞으로 박혀 있는 움직임이다 — 트레이더가
 * 이 화면에서 고르는 것은 「따라갈까 되돌릴까」 하나다.
 *
 * ── 단위 ────────────────────────────────────────────────────────────────────────
 * 변화는 bp 이고 OIS 수준은 % 다. 한 축에 올리면 bp 의 폭이 축을 지배해 커브가 평평한
 * 직선으로 보인다 ⇒ **패널을 나눈다**(`curveSeries` 가 단위가 섞이면 던진다).
 *
 * ── 열 정의를 **자료로** 둔다 (프런트 규약 규칙 2) ──────────────────────────────
 * 열을 JSX 에 손으로 박으면 「열 고르는 표」 부품이 생길 때 화면을 다시 읽어야 한다.
 * 배열로 두면 그 때 배열만 옮긴다. 지금도 머리와 몸통이 **같은 배열을 돌아서** 열 수가
 * 어긋나지 않는다 — 손으로 쓰던 표에서 가장 흔한 결함이 그것이다.
 */

export const dynamic = 'force-dynamic'

type Col<T> = {
  key: string
  head: string
  /** 숫자 열인가. 머리와 칸이 **같은 쪽**에 서야 한다(프런트 규약 「표」). */
  num?: boolean
  cell: (row: T) => React.ReactNode
}

function DataTable<T>({
  cols,
  rows,
  rowKey,
}: {
  cols: Col<T>[]
  rows: T[]
  rowKey: (row: T) => string
}) {
  return (
    <table className="sr-table">
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.key} className={c.num ? 'sr-num' : undefined}>
              {c.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={rowKey(r)}>
            {cols.map((c) => (
              <td key={c.key} className={c.num ? 'sr-num' : undefined}>
                {c.cell(r)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default async function MacroMovesPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="나라 × 테너 변화 · 정책기대" status="empty">
          <EmptyState
            kind="source-down"
            what="전일 변화 행렬 · 정책기대 단기 스왑 기간구조"
            source={MACRO_BBG_SOURCE}
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const swapSrc = pickSources(b.sources, ['bbg_swaps'])

  /* ── 나라 × 테너 전일 대비. 열은 테너의 **합집합**, 행은 덤프가 준 나라 그대로.
     ⚠ 수를 적지 않는다 — 앞 판은 「열 11 · 행 나라 8」이라 적어 뒀는데 둘 다 덤프가
       정하는 수이고, 나라는 그 뒤 다섯이 됐다. 적힌 수는 반드시 낡는다. */
  const DELTA_COLS: Col<(typeof b.curves.matrix)[number]>[] = [
    { key: 'country', head: '나라', cell: (r) => r.label },
    ...b.curves.axis.map((ten) => ({
      key: ten,
      head: ten,
      num: true,
      /* 행도 열도 축인 **행렬**이라 틴트를 켠다(`tint`). 목록형 표는 민무늬가 기본이고
         행렬만 칠한다 — 코이핀 `gyld` 의 Global Yield Matrix 가 그 자리다
         (`components/DeltaCell.tsx` 머리의 세 자리 표 · `guards/plain-delta` 원장). */
      cell: (r: (typeof b.curves.matrix)[number]) => (
        <DeltaCell delta={cellAt(r.cells, ten)?.d1 ?? null} good={GOOD.rate} tint />
      ),
    })),
  ]

  /* ── 정책기대 기간구조. 열 = 테너, 행 = 지역. */
  const SWAP_COLS: Col<(typeof b.swaps.areas)[number]>[] = [
    { key: 'area', head: '지역', cell: (r) => r.label },
    { key: 'asof', head: '기준일', cell: (r) => <span className="sr-tnum">{r.asof}</span> },
    ...b.swaps.tenors.map((ten) => ({
      key: ten,
      head: ten,
      num: true,
      cell: (r: (typeof b.swaps.areas)[number]) => {
        const c: MatrixCell | null = cellAt(r.cells, ten)
        return c?.level == null ? (
          <span className="sr-tnum text-[var(--color-fg-muted)]">{MISSING}</span>
        ) : (
          <span className="sr-tnum">{level(c.level, 3)}</span>
        )
      },
    })),
    { key: 'note', head: '바닥', cell: (r) => r.note },
  ]

  return (
    <PanelGrid rows={2}>
      {/* 그림과 표가 같은 자료(전일 변화)라 한 패널이다. 표가 열 열둘이라 전폭. */}
      <Panel
        title="나라 × 테너 — 전일 대비 변화 (bp)"
        source="같은 원천 · 단위 bp · 금리라 내리면 채권 강세"
      >
        {b.curves.deltas.length === 0 ? (
          <EmptyState kind="no-data" what="전일 없음" />
        ) : (
          <CurveChart
            tenors={b.curves.axis}
            series={curveSeries(b.curves.deltas)}
            height={120}
            digits={1}
          />
        )}
        <div className="mt-2">
          <DataTable cols={DELTA_COLS} rows={b.curves.matrix} rowKey={(r) => r.id} />
        </div>
      </Panel>

      <Panel
        title="정책기대 — 단기 스왑 기간구조 (%)"
        source={badge(
          stalest(swapSrc),
          `${b.swaps.areas.length}지역 · 넷 OIS · 한국 CD 스왑(바닥 CD91)`,
        )}
        status={statusOf(stalest(swapSrc)?.level)}
      >
        <CurveChart tenors={b.swaps.tenors} series={curveSeries(b.swaps.lines)} height={160} />
        <DataTable cols={SWAP_COLS} rows={b.swaps.areas} rowKey={(r) => r.id} />
      </Panel>
    </PanelGrid>
  )
}
