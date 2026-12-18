'use client'

import {useCallback, useEffect, useRef, useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {RvMatrix} from './_Matrix'
import {RvTops} from './_Tops'
import {RvHistoryChart} from './_History'
import type {MatrixRow, TopRow} from './_rv'

/* RV 화면의 **고르기** — 칸을 누르면 오른쪽 아래 그림만 바뀐다.
 *
 * ★★★ **왜 주소가 아니라 상태인가.** 앞 판은 `?c=` 로 서버를 다시 돌렸고, 그러면 칸 하나를
 *   누를 때마다 `/api/rv/analysis` 를 **두 번**(h=6 · h=3) 다시 긷는다. 실측 2026-11-24
 *   그 둘이 **1,540ms + 1,820ms** 이고, 클릭 → 그려짐이 **중앙 3,775ms · 최악 4,921ms**
 *   였다. 고른 칸이 바뀌었다고 행렬의 수가 바뀌는 것이 아니므로 그 일은 전부 헛일이다.
 *   ⇒ 행렬과 목록은 **한 번** 서버가 그리고, 바뀌는 것은 이력 한 벌(277ms)뿐이다.
 *
 * ⚠ 받아 둔 이력은 **담아 둔다** · 못 받으면 **「못 받았다」를 글자로** 적는다(앞 칸의
 *   그림을 그대로 두면 다른 칸의 그림을 이 칸의 것으로 읽는다).
 */

/** 오른쪽 칸의 폭 — 왼쪽(행렬)이 더 넓다. */
/*  ★★★ **승인된 목업의 폭이다** (`_overnight/mockups/raven_mockups/SCAN_RV.dc.html`
 *  2026-11-24 · `grid-template-columns: 994px 865px`). 앞 판은 **640** 이었고
 *  그것이 Top 10 에서 「스프레드」 열을 잘라 냈다(`_Tops.tsx` 머리말이 그 까닭을
 *  적어 뒀다 — 반쪽에 290px 뿐이라 열이 카드 밖으로 나갔다).
 *  865 로 되돌리면 반쪽이 ~420px 이고 **그 열이 들어간다** ⇒ 목업이 옳았다.
 *  왼쪽은 남는 폭을 먹어 1872 − 865 − 12 = **995** 로 목업의 994 와 같다. */
/*  ★★★ **1440 에서 섹터 이름 다섯 칸이 접힌다 — 오너가 받아들인 경고다**
 *  [OWNER 2026-12-01 10:58] 「scan/rv: leave SIDE_W = 865 as built from the approved mockup.
 *   Record the five 1440 folds (국고채, 산금채 AAA labels) as an owner-accepted warning,
 *   dated, with this decision as the reason. No media query, no new responsive convention.」
 *
 *  실측 2026-12-01: `check_wrap` 이 `scan/rv@1440x810` 에서 **접힌 칸 다섯**을 적었다
 *  (「국고채」 둘 · 「산금채 AAA」 셋). 까닭은 이 수가 **1920 의 수**라는 것이다 —
 *  승인 목업 `SCAN_RV.dc.html` 의 `grid-template-columns: 994px 865px` 는 1920 에서 그린
 *  것이고, 1440 에서는 왼쪽이 1440 − 865 − 12 = **563px** 이 되어 이름 열이 좁아진다.
 *  ⛔ **한 수로는 못 푼다**: 640 으로 내리면 1440 은 풀리지만 1920 에서 Top 10 반쪽이
 *    290px 이 되어 `스프레드` 열이 잘린다(`_Tops.tsx` 머리말의 그 실측).
 *  ⇒ 그래서 **고치지 않는다.** 묶는 창은 **1920×911 과 1920×1080 둘뿐**이고 1440 은
 *    참고 창이다(`tools/target.py::BINDING_VIEWPORTS` · `docs/OWNER_RULES.md` §1.1).
 *    그 창의 접힘은 **적히고 관문을 안 멈춘다**.
 *  ⚠ 미디어 질의로 고치려던 판을 **되돌렸다** — 이 리포에는 미디어 질의가 **한 곳도
 *    없고**(실측) 중단점 상수도 없다. 재서 계획하는 자(`planRows`·`m?.tableBody`)가
 *    이 리포의 손이다. 참고 창 하나를 초록으로 만들려고 **리포의 첫 반응형 규약**을
 *    들이는 것은 자를 흔드는 것이다.
 */
const SIDE_W = 865

type Hist = {
  sectorLabel: string
  baseLabel: string
  tenor: string
  points: {t: string; s: number | null}[]
  spread: {now: number; mean: number; sd: number}
}

type Slot = {h: Hist} | {error: string} | undefined

export function RvScreen({
  rows,
  tenors,
  cheap,
  rich,
  initialId,
  initialHistory,
  pctOf,
  shortOf,
  matrixSource,
  matrixInfo,
  carrySource,
  carryInfo,
  topsSource,
  topsInfo,
  carryTitle,
}: {
  rows: readonly MatrixRow[]
  tenors: readonly string[]
  cheap: readonly TopRow[]
  rich: readonly TopRow[]
  initialId: string
  initialHistory: Hist | null
  /** `섹터-테너` → 52주 백분위 · 숏 수단. 서버가 미리 풀어 준다(함수는 못 건넌다). */
  pctOf: Record<string, number | null>
  shortOf: Record<string, string | null>
  matrixSource: string
  matrixInfo: string
  carrySource: string
  carryInfo: string
  topsSource: string
  topsInfo: string
  carryTitle: string
}) {
  const [sel, setSel] = useState(initialId)
  const cache = useRef<Map<string, Slot>>(
    new Map(initialHistory ? [[initialId, {h: initialHistory}]] : []),
  )
  const [, bump] = useState(0)

  const load = useCallback((id: string) => {
    if (cache.current.has(id)) return
    const cut = id.lastIndexOf('-')
    if (cut <= 0) return
    const q = new URLSearchParams({
      sector: id.slice(0, cut),
      tenor: id.slice(cut + 1),
      window: '52w',
    })
    fetch(`/api/v2/rv/history?${q.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((h: Hist) => {
        cache.current.set(id, {h})
        bump((x) => x + 1)
      })
      .catch((e: Error) => {
        cache.current.set(id, {error: e.message})
        bump((x) => x + 1)
      })
  }, [])

  useEffect(() => {
    load(sel)
  }, [sel, load])

  const got = cache.current.get(sel)
  const h = got && 'h' in got ? got.h : null
  const err = got && 'error' in got ? got.error : null

  return (
    <HStack gap={3} height="100%" vAlign="stretch">
      <StackItem size="fill">
        <VStack gap={3} height="100%">
          {/*  ★★★ **키를 반씩 나누던 것을 그만뒀다** [OWNER 2026-11-25 「show all 7
               sector rows without inner scroll」 · 실측 2026-11-25 @1920×911].
               앞 판은 둘 다 `fill` 이라 각각 374·368px 을 받았는데 표는 379·372px 이
               필요해서 **일곱째 줄이 둘 다 상자 안에서 굴렀다**(+59 · +58).
               키를 반반으로 나누면 아무리 나눠도 모자란다 — 둘이 **합쳐서** 883px
               (433 + 426 + 틈 24)인데 본문은 815px 뿐이다.
               ⇒ 아래 캐리 표의 섹터 칸을 **한 줄**로 펴서(`_Matrix.tsx`) 그 표를
                 372 → 240px 으로 줄이고, 캐리 판은 **제 키**(내용만큼)로 세운다.
                 남는 키는 전부 위 행렬이 받는다 ⇒ 일곱 줄이 **둘 다** 선다.
               ⚠ 위 판은 `fill` 그대로다 — 내용보다 키가 남으면 표 아래가 비지만,
                 그 자리를 캐리 판에 주면 캐리가 제 내용보다 커진다(같은 공백이 **두**
                 판에 생긴다). 한 판에 모으는 쪽이 눈에 덜 띈다. */}
          <StackItem size="fill">
            <Panel title="Cheap / Rich 행렬" source={matrixSource} info={matrixInfo} fill>
              <RvMatrix
                rows={rows}
                tenors={tenors}
                kind="z"
                selected={sel}
                onSelect={setSel}
              />
            </Panel>
          </StackItem>
          <StackItem>
            <Panel title={carryTitle} source={carrySource} info={carryInfo}>
              <RvMatrix
                rows={rows}
                tenors={tenors}
                kind="carry"
                selected={sel}
                onSelect={setSel}
              />
            </Panel>
          </StackItem>
        </VStack>
      </StackItem>

      <StackItem>
        <VStack gap={3} width={SIDE_W} height="100%">
          {/*  목록도 줄 수가 정해져 있다(열 줄) — 같은 까닭으로 제 키. */}
          <StackItem>
            <Panel title="Cheap 상위 10 · Rich 상위 10" source={topsSource} info={topsInfo}>
              <RvTops cheap={cheap} rich={rich} selected={sel} onSelect={setSel} />
            </Panel>
          </StackItem>

          <StackItem size="fill">
            <Panel
              title={h ? `${h.sectorLabel} ${h.tenor}` : '고른 칸'}
              source={
                err
                  ? `이력을 못 받았다 (${err})`
                  : h
                    ? `${h.points.length}점 · :8200 /api/rv/history`
                    : '받는 중'
              }
              info="고른 칸의 스프레드 이력과 52주 평균 · ±1σ · ±2σ. 단위는 bp."
              fill
            >
              {h ? (
                <RvHistoryChart
                  label={`${h.sectorLabel} ${h.tenor}`}
                  baseLabel={h.baseLabel}
                  points={h.points.map((p) => ({t: p.t, v: p.s}))}
                  mean={h.spread.mean}
                  sd={h.spread.sd}
                  now={h.spread.now}
                  pct={pctOf[sel] ?? null}
                  short={shortOf[sel] ?? null}
                />
              ) : (
                <Text type="supporting" color="secondary">
                  {err ? '이 칸의 이력을 못 받았다. 그림을 지어내지 않는다' : '받는 중'}
                </Text>
              )}
            </Panel>
          </StackItem>
        </VStack>
      </StackItem>
    </HStack>
  )
}
