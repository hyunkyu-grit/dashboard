'use client'

import { useMemo, useState } from 'react'
import { ChartAttribution, TimeSeries, type Series } from '@/components/charts/TimeSeries'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { Sheet } from '@/components/Sheet'
import { SplitFrame } from '@/components/SplitFrame'
import {
  CELL_KIND_LABEL,
  type CurveHist,
  type SpreadFamily,
  pairCell,
  pointsOf,
  rangeWord,
  RANGE_WORD_UNKNOWN,
} from '@/lib/curve'
import { MISSING, RANGE_POS_DEF, RANGE_POS_WORD, bp } from '@/lib/format'
import { Matrix, bpMinus, useRamp } from './Matrix'
import './spreads.css'

/* 스프레드 — **코이핀 `sprd` 의 세 칸 틀을 그대로.**
 *
 * [OWNER 2026-11-04] 「이런 부분들 코이핀이랑 너무 다르잖아 … **구성 자체를 흔들어도 된다**」.
 * 앞 판은 행렬을 2칸 패널에 넣고 그 옆에 「고른 줄」 패널, 아래에 전폭 이력을 세웠다.
 * 저쪽은 그렇게 생기지 않았다 — `082709`·`082621`·`082644`·`082651`·`082700`·`082728`
 * **여섯 화면이 전부 한 틀**이다:
 *
 *   ┌ 왼쪽: 전체 높이 고르는 목록 ┬ 오른쪽 위: 고른 계열의 시계열 ┐
 *   │  묶음 머리줄로 갈린다      ├──────────────────────────────┤
 *   └  (AUSTRALIA · BRAZIL …)    ┴ 오른쪽 아래: 행렬            ┘
 *
 * 우리 축으로 바꿔 끼운 것은 **묶음**뿐이다 — 저쪽은 나라, 우리는 종류 넷
 * [OWNER 2026-11-04] 「SPRD 에서는 우리가 가진 Curve, Fly, Bond Swap, Future Swap」.
 * 열 축(크레딧 여덟)은 그대로다.
 *
 * ── 앞 판에서 **걷은** 칸 넷 ─────────────────────────────────────────────────
 *   · 행렬 위의 **종류 칩 넷** → 왼쪽 목록의 **묶음 머리줄**(저쪽이 거기 둔다).
 *   · **「1년 자리」 끝 열** → 왼쪽 목록의 열. 저쪽 행렬에는 값 아닌 열이 없다.
 *   · **농도 범례** → 없앴다. 저쪽 행렬 둘 어디에도 색 눈금이 없다(수가 칸마다 있다).
 *   · **「고른 줄」 패널** → 뜨는 창으로. 저쪽은 고른 계열의 수를 **목록의 열**로 들고
 *     있고 따로 패널을 안 세운다. 구간별 변화는 목록에 다 못 실으므로 창이 맡는다.
 *
 * ── 누르면 창이 뜬다 ─────────────────────────────────────────────────────────
 * [OWNER 2026-11-04] 「누르면 그 **과거 이력들이 쭉 나오는 거야 … 창 하나가 위에 새로 떠서**」.
 * 행렬의 칸을 누르면 오른쪽 위 그림이 그 칸으로 바뀌고(보던 자리를 안 잃는다), 왼쪽 목록의
 * 줄을 누르면 같은 일이 난다. 창은 **구간별 변화까지** 들고 뜬다.
 */

/** 묶음 머리줄의 접기 단추 — 저쪽 목록의 `[-]` 자리. */
const FOLD = 'rounded-control border border-[var(--color-hairline)] px-1 leading-none'

export function Spreads({ d }: { d: CurveHist }) {
  const lanes = d.matrix.lanes
  const families = d.matrix.families

  const [pair, setPair] = useState(d.matrix.pairs[0]?.id ?? '')
  const [lane, setLane] = useState(lanes[0]?.code ?? '')
  const [sheet, setSheet] = useState(false)
  /* 접힌 묶음. 저쪽 목록은 묶음마다 접힌다 — 네 묶음 열아홉 줄이 한 화면에 다 서지만
     퓨처스왑처럼 줄이 둘뿐인 묶음을 접어 두고 보는 쪽이 있다. */
  const [folded, setFolded] = useState<ReadonlySet<SpreadFamily>>(new Set())
  /* 그림에 **겹쳐 그릴** 줄. 저쪽은 왼쪽 목록의 체크상자로 고르고 고른 것이 칩으로 선다
     (`082621` 에 South Korea 1Y~10Y 다섯). 고른 줄은 늘 그려지므로 여기 안 넣는다. */
  const [overlay, setOverlay] = useState<ReadonlySet<string>>(new Set())

  const family = d.matrix.pairs.find((p) => p.id === pair)?.family ?? families[0]?.id ?? 'curve'
  const rows = useMemo(
    () => d.matrix.pairs.filter((p) => p.family === family),
    [d.matrix.pairs, family],
  )
  /* 램프의 자는 **보이는 표 하나**에 하나다(`Matrix.tsx` 머리의 ★). */
  const famCells = useMemo(
    () => d.matrix.cells.filter((c) => c.family === family),
    [d.matrix.cells, family],
  )
  const ramp = useRamp(famCells)

  const picked = pairCell(d, pair, lane)
  const laneLabel = lanes.find((l) => l.code === lane)?.label ?? lane
  const word = rangeWord(picked?.range1y?.pct)

  const series = useMemo<Series[]>(() => {
    const out: Series[] = []
    if (picked?.values) {
      out.push({
        id: picked.id,
        label: picked.label,
        points: pointsOf(d.matrix.dates, picked.values),
        focus: true,
      })
    }
    for (const id of overlay) {
      if (id === pair) continue
      const c = pairCell(d, id, lane)
      if (!c?.values) continue
      out.push({ id: c.id, label: c.label, points: pointsOf(d.matrix.dates, c.values) })
    }
    return out
  }, [d, picked, overlay, pair, lane])

  const toggleOverlay = (id: string) =>
    setOverlay((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleFold = (id: SpreadFamily) =>
    setFolded((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  /* ↑↓ 로 줄을 옮긴다 — 묶음 머리줄은 건너뛰고 **펼쳐진 줄**만 센다. */
  const flat = d.matrix.pairs.filter((p) => !folded.has(p.family))
  const move = (dir: 1 | -1) => {
    const i = flat.findIndex((p) => p.id === pair)
    const next = flat[i + dir]
    if (next) {
      setPair(next.id)
      document.getElementById(`sprd-${next.id}`)?.focus()
    }
  }

  const lagTable = picked && (
    <table className="sr-table">
      <thead>
        <tr>
          <th>구간</th>
          <th className="sr-num">변화 bp</th>
          <th>기준일</th>
        </tr>
      </thead>
      <tbody>
        {d.matrix.lags.map((g) => (
          <tr key={g.id}>
            <td>{g.label}</td>
            <td className="sr-num">
              {/* 벌어지는 게 좋은지는 포지션이 말한다 ⇒ 색 없음 */}
              <DeltaCell delta={picked.changes?.[g.id] ?? null} good="none" />
            </td>
            <td className="text-label text-[var(--color-fg-muted)]">
              {picked.changeFrom?.[g.id] ?? MISSING}
            </td>
          </tr>
        ))}
        <tr>
          <td>1년 레인지</td>
          <td className="sr-num">
            {picked.range1y ? `${bp(picked.range1y.min)} ~ ${bp(picked.range1y.max)}` : MISSING}
          </td>
          <td className="text-label text-[var(--color-fg-muted)]">{picked.range1yN}영업일</td>
        </tr>
      </tbody>
    </table>
  )

  return (
    <>
      <SplitFrame
        leftPct={34}
        left={
          /* 왼쪽 — 전체 높이 고르는 목록. 머리는 **제목과 출처 한 줄**뿐이다
             (저쪽 패널 머리가 제목 글자 하나 + 오른쪽 끝 작은 아이콘이다). */
          <Panel title="스프레드" source={`${d.matrix.table} · ${d.matrix.dates.at(-1) ?? ''}`}>
            <table className="sr-table sr-table-pick">
              <thead>
                <tr>
                  <th />
                  <th>줄</th>
                  <th>보기</th>
                  {/* 어느 레인의 수인지 **머리에** 적는다 — 행렬에서 칸을 고르면 바뀐다. */}
                  <th className="sr-num">{laneLabel}</th>
                  <th className="sr-num">전일</th>
                  <th className="sr-num" title={RANGE_POS_DEF}>
                    {RANGE_POS_WORD}
                  </th>
                </tr>
              </thead>
              <tbody>
                {families.map((f) => {
                  const shut = folded.has(f.id)
                  return [
                    /* 묶음 머리줄 — 저쪽의 `AUSTRALIA [-]` 자리. 오른쪽에 그 묶음의 사실 둘:
                       무엇의 뺄셈인가(`note`)와 채운 칸(덤프가 세어 준 수). */
                    <tr key={f.id} data-group="">
                      <td colSpan={6}>
                        <span className="flex items-center gap-2">
                          <button
                            type="button"
                            className={FOLD}
                            aria-expanded={!shut}
                            aria-label={`${f.label} 묶음`}
                            onClick={() => toggleFold(f.id)}
                          >
                            {shut ? '+' : '−'}
                          </button>
                          <span className="text-strong">{f.label}</span>
                          <span className="text-label ml-auto text-[var(--color-fg-muted)]">
                            {f.note} · {f.live}/{f.cells}
                          </span>
                        </span>
                      </td>
                    </tr>,
                    ...(shut
                      ? []
                      : d.matrix.pairs
                          .filter((p) => p.family === f.id)
                          .map((p) => {
                            const c = pairCell(d, p.id, lane)
                            const on = p.id === pair
                            return (
                              <tr
                                key={p.id}
                                id={`sprd-${p.id}`}
                                tabIndex={0}
                                aria-current={on ? 'true' : undefined}
                                onClick={() => setPair(p.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    setPair(p.id)
                                  } else if (e.key === 'ArrowDown') {
                                    e.preventDefault()
                                    move(1)
                                  } else if (e.key === 'ArrowUp') {
                                    e.preventDefault()
                                    move(-1)
                                  }
                                }}
                              >
                                <td>
                                  {/* 겹쳐 그릴 줄 고르개 — 저쪽 목록의 체크상자. */}
                                  <input
                                    type="checkbox"
                                    checked={overlay.has(p.id)}
                                    aria-label={`${p.name} 그림에 겹치기`}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={() => toggleOverlay(p.id)}
                                  />
                                </td>
                                <td className={on ? 'text-strong' : undefined}>{p.name}</td>
                                <td className="text-[var(--color-fg-secondary)]">{p.label}</td>
                                {/* 수준은 잉크다 — 색을 안 입힌다. 음수는 괄호(리포 정본). */}
                                <td className="sr-num sr-tnum">
                                  {bpMinus(c?.now)}
                                </td>
                                <td className="sr-num">
                                  <DeltaCell delta={c?.changes?.d1 ?? null} good="none" />
                                </td>
                                <td className="sr-num">
                                  <PctBar pct={c?.range1y?.pct} />
                                </td>
                              </tr>
                            )
                          })),
                  ]
                })}
              </tbody>
            </table>
          </Panel>
        }
        right={
          <>
            {/* 오른쪽 위 — 고른 줄의 이력. 기간 탭은 그림 부품이 들고 있다. */}
            <Panel
              title="이력"
              /* 계열 이름은 **안 적는다** — 오른쪽 끝 값 배지와 왼쪽 목록이 이미 들고 있다
                 (저쪽 `Historical Yields` 머리에도 계열 이름이 없다). 여기 남는 것은 그
                 줄이 **무엇의 차인지**와 이력 길이뿐이다. */
              source={
                picked?.asof
                  ? `${CELL_KIND_LABEL[picked.kind]} · ${d.histRows}영업일` +
                    (picked.kind === 'futureSwap' ? ' · 최종거래일 월물 교체로 계단' : '')
                  : (picked?.why ?? '못 잰 칸')
              }
              status={series.length > 0 ? 'live' : 'empty'}
            >
              {series.length > 0 ? (
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-stat sr-tnum">{bpMinus(picked?.now)}</span>
                    <span className="text-label text-[var(--color-fg-muted)]">bp</span>
                    {/* 판정어는 사실만 — 싸다·비싸다는 포지션을 알아야 하는 판단이다. */}
                    <span className="text-label text-[var(--color-fg-secondary)]">
                      {word ?? RANGE_WORD_UNKNOWN}
                    </span>
                  </div>
                  <TimeSeries series={series} height={260} unit="bp" digits={1} />
                  <ChartAttribution />
                </div>
              ) : (
                <EmptyState
                  kind="no-data"
                  what={`${picked?.label ?? ''} 이력`}
                  detail={picked?.why ?? undefined}
                  source={d.matrix.table}
                />
              )}
            </Panel>

            {/* 오른쪽 아래 — 행렬. 저쪽과 같은 자리다. */}
            <Panel
              title="스프레드 행렬"
              source={d.matrix.dates.at(-1) ?? ''}
              status={famCells.some((c) => c.obs === 0) ? 'partial' : 'live'}
            >
              <Matrix
                d={d}
                pairs={rows}
                ramp={ramp}
                pair={pair}
                lane={lane}
                onPick={(p, l) => {
                  setPair(p)
                  setLane(l)
                  setSheet(true)
                }}
              />
            </Panel>
          </>
        }
      />

      {/* 뜨는 창 — 같은 그림을 **두 번 짓지 않으려고** `<TimeSeries>` 를 그대로 쓴다.
          여기에만 구간별 변화 표가 선다(저쪽 목록이 열로 들고 있는 것을 우리는 못 싣는다). */}
      <Sheet
        open={sheet && picked != null}
        onClose={() => setSheet(false)}
        title={picked?.label ?? ''}
        source={
          picked?.asof
            ? `${d.matrix.table} · ${CELL_KIND_LABEL[picked.kind]} · ${picked.asof}`
            : (picked?.why ?? '못 잰 칸')
        }
      >
        <div className="flex flex-col gap-2">
          {picked?.values ? (
            <>
              <TimeSeries
                series={[
                  {
                    id: picked.id,
                    label: picked.label,
                    points: pointsOf(d.matrix.dates, picked.values),
                    focus: true,
                  },
                ]}
                height={320}
                unit="bp"
                digits={1}
              />
              <ChartAttribution />
            </>
          ) : (
            <EmptyState
              kind="no-data"
              what={`${picked?.label ?? ''} 이력`}
              detail={picked?.why ?? undefined}
              source={d.matrix.table}
            />
          )}
          {lagTable}
        </div>
      </Sheet>
    </>
  )
}
