'use client'

import { useState } from 'react'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { DeltaCell } from '@/components/DeltaCell'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { SplitFrame } from '@/components/SplitFrame'
import type { UniverseRow } from '@/lib/api'
import {
  type CurveHist,
  futuresGood,
  isDroppedCreditGrade,
  pointsOf,
  RANGE_WORD_UNKNOWN,
  rangeWord,
} from '@/lib/curve'
import { bp, type Good, level, MISSING, rate } from '@/lib/format'

/* ⚠ `TimeSeries` 를 `next/dynamic({ssr:false})` 로 불렀다가 **캔버스가 빈 채로 떴다**
 *   (2026-11-03 실측: 탭·범례·「그린 구간 … 점 249개」까지 다 서는데 그림만 비었다).
 *   이 파일은 이미 `'use client'` 라 동적 import 가 필요 없고, 실제로 도는 화면
 *   (`app/(shell)/fx/_series.tsx`)도 **평범한 import** 를 쓴다. 그쪽에 맞춘다. */

/* 커브 › 커브의 고르는 틀 — **왼쪽 테너 · 오른쪽 위 커브 · 오른쪽 아래 그 테너의 단면.**
 *
 * `components/SplitFrame.tsx` 가 틀이고 여기는 축이다(프런트 규약 원시형 ① 「열 고르는 표」의
 * 테너 판). 왼쪽에서 테너를 고르면 오른쪽 아래가 **그 테너에 걸린 계열 전부**로 바뀐다 —
 * 국고 · 통안 · 섹터별 크레딧 스프레드 · BSS · 국채선물 · 퓨처스왑. IA 의 drill
 * 「테너 → 종목 → 체결」의 첫 걸음이 이것이다.
 *
 * 왜 `page.tsx` 안이 아니라 여기인가: 고르는 상태는 클라이언트의 것이고 화면은 서버에서
 * 자료를 받는다. 자료(`UniverseRow[]`)는 평범한 객체라 경계를 넘어온다.
 *
 * ── 테너를 «id 로» 맞춘다 ────────────────────────────────────────────────────
 * 레거시 id 가 `GOVT-3Y` · `CRD-CB1-3Y` · `BSS-3Y` · `FSW-KTB3` · `FUT-KTB3-IY` 꼴이다.
 * 라벨(`회사 AAA 3Y`)의 첫 낱말을 떼는 `lib/curve.ts::tenorOf` 는 국고·BSS 에만 맞고 크레딧은
 * 두 낱말이라 틀린다 ⇒ id 의 마지막 토막을 쓴다. 선물은 `KTB3`·`KTB10` 이 테너다.
 * ⚠ 레거시에 `tenor` 필드가 생기면 이 함수부터 그걸로 갈아탄다 — id 꼴이 바뀌면 조용히 빈다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 국고·크레딧 스프레드·BSS 의 변화는 `good="down"`(내리면 보유 채권 강세 — `curve/change` 와
 * 같은 규약). 선물은 행마다 다르다(`futuresGood`). **퓨처스왑은 `none`** — 선물 내재금리와
 * 스왑의 차가 좁아지는 게 좋은지는 포지션이 말하고 이 화면은 포지션을 모른다.
 */

const KTB = /KTB(\d+)/

function tenorOfRow(r: UniverseRow): string | null {
  if (r.kind === 'futures' || r.kind === 'futuresswap') {
    const m = KTB.exec(r.id)
    return m ? `${m[1]}Y` : null
  }
  const i = r.id.lastIndexOf('-')
  return i < 0 ? null : r.id.slice(i + 1)
}

function goodOf(r: UniverseRow): Good {
  if (r.kind === 'futures') return futuresGood(r.label)
  if (r.kind === 'futuresswap') return 'none'
  return 'down'
}

/** 수준의 서식 — **단위가 규칙을 고른다** [OWNER 2026-11-03].
 *  `%` 는 뒤따르는 0 을 버리고 최대 3자리(`rate`), `bp` 는 필요 없어도 1자리에 음수는
 *  괄호(`bp`), 가격은 **고정 두 자리**를 그대로 둔다 — 가격 열은 자리가 떨면 못 읽는다. */
function levelText(r: UniverseRow): string {
  if (r.now == null) return MISSING
  if (r.unit === 'bp') return bp(r.now)
  if (r.unit === '%') return rate(r.now)
  return level(r.now, 2)
}

const KIND_KO: Record<UniverseRow['kind'], string> = {
  govt: '국고',
  credit: '크레딧 스프레드',
  bss: '스왑스프레드',
  futures: '국채선물',
  futuresswap: '퓨처스왑',
}

export function CurvePick({
  rows,
  tenors,
  hist,
}: {
  rows: UniverseRow[]
  /** 커브의 테너 순서. 왼쪽 표의 행이고 오른쪽 단면의 과녁이다. */
  tenors: string[]
  /** 커브 이력 덤프. 없으면 이력 패널이 비고 **까닭을 적는다.** */
  hist: CurveHist | null
}) {
  const govt = rows.filter((r) => r.kind === 'govt')
  const byTenor = (t: string) => govt.find((r) => tenorOfRow(r) === t) ?? null
  /* 기본은 3Y — 지표물이고 머리의 큰 수도 3Y 다. 없으면 첫 테너. */
  const [picked, setPicked] = useState<string>(byTenor('3Y') ? '3Y' : (tenors[0] ?? ''))

  /* ★ **우리가 보는 크레딧은 여덟**(CLAUDE.md · [OWNER 2026-11-03 「지워」]).
     레거시 `/api/universe` 는 회사채를 다섯 등급으로 주고 그 응답은 못 고치므로
     (흡수한 코드의 숫자를 안 바꾼다) **화면이 거른다.** 판정은 `lib/curve.ts` 한 곳이다.
     몇 줄을 뺐는지는 세어서 캡션에 적는다 — 조용히 사라지면 「원천에 없다」로 읽힌다. */
  const atTenor = rows.filter((r) => tenorOfRow(r) === picked)
  const section = atTenor.filter((r) => !isDroppedCreditGrade(r.label))
  const droppedN = atTenor.length - section.length

  /* 겹치기 네 선은 **이 부품이 안 그린다** — `curve/curve/CurveRows.tsx` 가 그린다.
     까닭(2026-11-03): 코이핀 `CURV` 는 고정 시점을 안 쓰고 **행마다 날짜 고르개**를 둔다.
     그 틀은 제 상태(줄 목록)를 들고 있어야 해서 테너 고르개와 한 부품에 살 수 없다.
     여기 남는 것은 **테너 고르개와 그 테너의 이력·단면**뿐이다. */
  const histTenors = hist?.govt.tenors ?? []
  const histTenor = histTenors.find((t) => t.id === picked) ?? null

  const move = (t: string, dir: 1 | -1) => {
    const i = tenors.indexOf(t)
    const next = tenors[i + dir]
    if (next != null) {
      setPicked(next)
      document.getElementById(`curve-pick-${next}`)?.focus()
    }
  }

  return (
    <SplitFrame
      left={
        <Panel title="테너 — 수준 · 변화 · 1년 레인지 자리" source={`${govt.length}개 테너 · 행을 고른다`}>
          <table className="sr-table sr-table-pick">
            <thead>
              <tr>
                <th>구간</th>
                <th className="sr-num">수준</th>
                <th className="sr-num">전일</th>
                <th className="sr-num">월초</th>
                <th className="sr-num">연초</th>
                <th className="sr-num">백분위</th>
              </tr>
            </thead>
            <tbody>
              {tenors.map((t) => {
                const r = byTenor(t)
                const on = t === picked
                return (
                  /* 행이 과녁이다(26px — `sr-table-pick`). 마우스로 되는 것은 키보드로도 된다:
                     Enter·Space 로 고르고 ↑↓ 로 옮긴다. */
                  <tr
                    key={t}
                    id={`curve-pick-${t}`}
                    tabIndex={0}
                    aria-current={on ? 'true' : undefined}
                    onClick={() => setPicked(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setPicked(t)
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        move(t, 1)
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        move(t, -1)
                      }
                    }}
                  >
                    <td className={on ? 'text-strong' : undefined}>{r?.label ?? `국고 ${t}`}</td>
                    {/* 수준은 잉크다 — 색을 입히지 않는다 */}
                    <td className="sr-num">{r?.now == null ? MISSING : rate(r.now)}</td>
                    {/* 국고 금리 — 내리면 강세라 좋다. 기본값과 같지만 적는다. */}
                    <td className="sr-num">
                      <DeltaCell delta={r?.deltas.d1} good="down" />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r?.deltas.mtd} good="down" />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r?.deltas.ytd} good="down" />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r?.range1y?.pct} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Panel>
      }
      right={
        <>
          <Panel
            title={`${picked} 수준 이력`}
            source={
              histTenor
                ? `${hist?.govt.table ?? ''} ${histTenor.ticker} · ${hist?.histRows ?? 0}영업일`
                : '커브 이력 덤프'
            }
            status={histTenor ? 'live' : 'empty'}
          >
            {histTenor && hist ? (
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-stat sr-tnum">{rate(histTenor.now)}</span>
                  <span className="text-label text-[var(--color-fg-muted)]">%</span>
                  {/* 판정어 — 사실만. 색은 안 입힌다. */}
                  <span className="text-label text-[var(--color-fg-secondary)]">
                    {rangeWord(histTenor.range1y?.pct) ?? RANGE_WORD_UNKNOWN}
                  </span>
                  <span className="text-label ml-auto text-[var(--color-fg-muted)]">
                    1년 레인지 {rate(histTenor.range1y?.min)} ~ {rate(histTenor.range1y?.max)} %
                    · 전일 {bp(histTenor.changes?.d1)}bp
                  </span>
                </div>
                <TimeSeries
                  series={[
                    {
                      id: histTenor.id,
                      label: `국고 ${histTenor.id} (%)`,
                      points: pointsOf(hist.govt.dates, histTenor.values),
                      focus: true,
                    },
                  ]}
                  height={180}
                  unit="%"
                  digits={3}
                />
              </div>
            ) : (
              <p className="text-label text-[var(--color-fg-secondary)]">
                이력 미수집 — 덤프는 국고 1Y·2Y·3Y·5Y·10Y·20Y·30Y·50Y 여덟이고 왼쪽 표는
                레거시 테너라 6M·9M·1.5Y·7Y 가 더 있다.
              </p>
            )}
          </Panel>

          <Panel
            title={`${picked} 단면 — 이 테너에 걸린 계열 전부`}
            source={`${section.length}계열 · 수준은 제 단위 · 변화는 bp · 퓨처스왑 색 없음`}
            status={section.length === 0 ? 'empty' : 'live'}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>계열</th>
                  <th>종류</th>
                  <th>단위</th>
                  <th className="sr-num">수준</th>
                  <th className="sr-num">전일</th>
                  <th className="sr-num">월초</th>
                  <th className="sr-num">연초</th>
                  <th className="sr-num">1년 레인지</th>
                  <th className="sr-num">백분위</th>
                </tr>
              </thead>
              <tbody>
                {section.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td className="text-label text-[var(--color-fg-muted)]">{KIND_KO[r.kind]}</td>
                    <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
                    <td className="sr-num">{levelText(r)}</td>
                    <td className="sr-num">
                      <DeltaCell delta={r.deltas.d1} good={goodOf(r)} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.deltas.mtd} good={goodOf(r)} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.deltas.ytd} good={goodOf(r)} />
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.range1y
                        ? r.unit === 'bp'
                          ? `${bp(r.range1y.min)} – ${bp(r.range1y.max)}`
                          : `${rate(r.range1y.min)} – ${rate(r.range1y.max)}`
                        : MISSING}
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.range1y?.pct} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {droppedN > 0 && (
              <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
                {`원천 ${atTenor.length}계열 중 ${droppedN}계열(회사채 AA+ · AA · AA− · A) 제외 — 오너 결정.`}
              </p>
            )}
          </Panel>
        </>
      }
    />
  )
}
