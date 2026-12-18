'use client'

import type {ReactNode} from 'react'
import {useCallback, useEffect, useRef, useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, signed} from '@/lib/format'
import type {MrPlanRow} from '@/lib/data'
import {MrBoardTable} from './_BoardTable'
import {type BoardRow, groupRows} from './_rows'
import {MrChart, type MrChartPoint} from './_Z'
import {MrTicket} from './_Ticket'

/* MR 화면의 **고르기** — 줄을 누르면 오른쪽 둘만 바뀐다.
 *
 * ★★★ **왜 주소가 아니라 상태인가.** 앞 판은 `?s=` 로 서버를 다시 돌렸고, 그러면 줄 하나를
 *   누를 때마다 **보드 전체가 다시 그려진다** — `/api/mr/board`(509ms)와 이력 **스물다섯
 *   벌**(703~836ms)을 다시 긷는다. 실측 2026-11-24: 클릭 → 그려짐 **중앙 1,143ms ·
 *   최악 1,344ms**. 고른 줄이 바뀌었다고 보드의 수가 바뀌는 것이 아니므로 그 일은 전부
 *   헛일이다.
 *   ⇒ 보드는 **한 번** 서버가 그리고, 고르기는 여기(클라이언트)서 한다. 바뀌는 것은
 *     오른쪽 그림과 티켓뿐이고 그때 긷는 것은 **고른 계열의 이력 한 벌**(187ms)이다.
 *
 * ⚠ 이력은 **담아 둔다**(`cache`) — 같은 줄을 다시 누르면 왕복이 없다.
 * ⚠ 못 받으면 **빈손으로 두지 않는다** — 「못 받았다」를 글자로 적는다. 앞 그림을 그대로
 *   두면 다른 계열의 그림을 이 계열의 것으로 읽는다.
 */

/** 오른쪽 칸의 폭 — 보드가 남는 폭을 다 받는다. */
/*  ★★★ **승인된 목업의 폭이다** (`_overnight/mockups/raven_mockups/SCAN_MR.dc.html`
 *  2026-11-24 · `grid-template-columns: 1051px 808px`). 앞 판은 **560** 이었다.
 *  808 로 되돌리면 왼쪽이 1872 − 808 − 12 = **1052** 로 목업의 1051 과 같고,
 *  오른쪽 그림과 주문표가 목업만큼 넓어진다. */
const SIDE_W = 808

type Hist = {points: MrChartPoint[]} | {error: string} | undefined

export function MrScreen({
  rows,
  plan,
  k,
  zLabel,
  initialId,
  initialPoints,
  boardSource,
  boardInfo,
  modeTabs,
}: {
  rows: readonly BoardRow[]
  /** 25줄의 계획 — 티켓이 읽는다. 61KB 라 통째로 건너도 된다(실측). */
  plan: readonly MrPlanRow[]
  k: number
  zLabel: string
  initialId: string
  initialPoints: MrChartPoint[]
  boardSource: string
  boardInfo: string
  /** 판 고르개 — 서버가 그린 노드를 패널 머리(`actions`)에 꽂는다. */
  modeTabs: ReactNode
}) {
  const [sel, setSel] = useState(initialId)
  const cache = useRef<Map<string, Hist>>(new Map([[initialId, {points: initialPoints}]]))
  const [, bump] = useState(0)

  const load = useCallback(
    (id: string) => {
      if (cache.current.has(id)) return
      const q = new URLSearchParams({window: String(windowOf(zLabel)), k: String(k)})
      fetch(`/api/v2/mr/history/${id}?${q.toString()}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: {points: {t: string; v: number; ma: number | null; up: number | null}[]}) => {
          cache.current.set(id, {
            points: d.points.map((p) => {
              const sd = p.ma == null || p.up == null ? null : (p.up - p.ma) / k
              return {
                t: p.t,
                v: p.v,
                z: sd == null || !(sd > 0) || p.ma == null ? null : (p.v - p.ma) / sd,
              }
            }),
          })
          bump((x) => x + 1)
        })
        .catch((e: Error) => {
          cache.current.set(id, {error: e.message})
          bump((x) => x + 1)
        })
    },
    [k, zLabel],
  )

  useEffect(() => {
    load(sel)
  }, [sel, load])

  const pick = rows.find((r) => r.id === sel) ?? rows[0] ?? null
  const pickPlan = plan.find((p) => p.id === sel) ?? null
  const got = cache.current.get(sel)
  const points = got && 'points' in got ? got.points : []
  const err = got && 'error' in got ? got.error : null
  const hit = pickPlan?.levels.find((lv) => lv.entryReached) ?? pickPlan?.levels[0] ?? null

  return (
    <HStack gap={3} height="100%" vAlign="stretch">
      <StackItem size="fill">
        <Panel title="MR 보드" source={boardSource} info={boardInfo} actions={modeTabs} fill>
          <MrBoardTable
            rows={groupRows(rows, false)}
            zLabel={zLabel}
            k={k}
            selected={sel}
            onSelect={setSel}
            showFamily
          />
        </Panel>
      </StackItem>

      <StackItem>
        <VStack gap={3} width={SIDE_W} height="100%">
          <StackItem size="fill">
            <Panel
              title={pick?.label ?? '계열'}
              source={
                err
                  ? `이력을 못 받았다 (${err})`
                  : points.length
                    ? `${pick?.defn ?? ''} · ${signed(points.length)}봉 · :8200 /api/mr/history`
                    : '받는 중'
              }
              info="고른 계열의 수준(계열 단위)과 z, 엔진이 낸 진입·청산·손절 선."
              fill
            >
              {pick && points.length > 0 ? (
                <MrChart
                  label={pick.label}
                  unit={pick.unit}
                  points={points}
                  entry={hit?.entry ?? null}
                  exit={hit?.exit ?? null}
                  stop={hit?.stop ?? null}
                  entryZ={pickPlan?.cond.entryZ ?? k}
                />
              ) : (
                <Text type="supporting" color="secondary">
                  {err ? '이 계열의 이력을 못 받았다. 그림을 지어내지 않는다' : '받는 중'}
                </Text>
              )}
            </Panel>
          </StackItem>

          {/*  ★ 티켓은 `fill` 을 **안 준다** [OWNER 2026-11-24] — 내용이 한 줄 표 + 사실
               줄 하나로 **정해져** 있어서 반을 받으면 아래가 빈다(실측 @1920x911: 313px
               중 **80px**). 남는 자리는 위 그림이 받는다 — 거기는 길면 길수록 읽힌다. */}
          <StackItem>
            <Panel
              title="주문표"
              source={
                pickPlan
                  ? `조건 lb ${pickPlan.cond.lookback} · ${signed(pickPlan.cond.cells)}칸 격자`
                  : MISSING
              }
              info="고른 계열의 진입·청산·손절과 남는 bp. 수준은 계열 단위, 손익은 만원. 아래 성적은 순위 근거가 아니다. 고른 구간과 구한 구간이 같다."
            >
              <MrTicket row={pickPlan} />
            </Panel>
          </StackItem>
        </VStack>
      </StackItem>
    </HStack>
  )
}

/** 머리말에 적힌 창(`z (20일 · …`)에서 수를 되읽는다 — 보드가 쓴 그 수다. */
function windowOf(label: string): number {
  const m = /(\d+)일/.exec(label)
  return m ? Number(m[1]) : 20
}
