'use client'

import { useMemo, useState } from 'react'

import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { type Zone, bandZone, rollZones, zonesFromSides } from '@/components/charts/zones'
import { PeriodToggle } from '@/components/curve/controls'
import { MISSING, signed } from '@/lib/format'
import type { FlowPanelA, FlowPanelRow } from '@/lib/data'
import { Fingerprint } from './_Fingerprint'
import { FlowDelta, MetaNote } from './_parts'

/* 수급 화면의 판 셋 — 명세 Screen 1 의 Panel A · B · C.
 *
 * 배치(명세, 오너 결정): 왼쪽이 Panel A(약 58%, 전체 높이) · 오른쪽에 B 위 C 아래.
 *
 * ★★★ **표는 신호를 하나도 안 적는다**(명세). 이 파일에서 `side`·`sides` 를 읽는 자리는
 *   **그림 둘뿐**이다 — 표 쪽 JSX 에 그 글자가 보이면 명세를 깬 것이다.
 * ★★★ 신호는 **음영 창**으로만 선다(`components/charts/zones.ts`). 연속한 날이 한 창이고
 *   알파 15%, 창 안쪽 위에 작은 글자, 좁으면 글자를 뗀다.
 *
 * ⚠ 색은 **토큰에서 푼다**(`useChartTheme`) — 부품에 hex 를 안 적는다(명세).
 * ⚠ 줄을 누르면 Panel B(선물·현물) 또는 Panel C(크레딧)가 그 줄로 바뀐다. 고른 줄은
 *   **1px 진한 테두리**다(명세) — 줄 칠이 아니다(칠은 신호로 읽힌다).
 */

/*  ⚠ `./_data` 를 여기서 부르지 마라 — 그 창구는 `node:fs` 를 끌고 와 클라이언트
    번들이 터진다(실측 2026-11-12: Turbopack 「does not support external modules
    (request: node:fs)」). 상수는 **서버 페이지가 프롭으로** 넘긴다. */
type Tenor = 'f3' | 'f10' | 'both'
/** 그림에 같이 올릴 수 있는 줄의 수 — [OWNER 2026-11-12] 「최대 6, 같은 단위」. */
const MAX_PICKS = 6

/** 켜고 끄는 칩 — 테너 다중 선택. `aria-pressed` 가 상태다. */
function TenorChip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`text-label rounded-control border px-1 ${on ? 'border-[var(--color-accent)] bg-[var(--color-accent-wash)] text-[var(--color-accent)]' : 'border-[var(--color-hairline)] text-[var(--color-fg-secondary)]'}`}
    >
      {label}
    </button>
  )
}
const TENORS = [
  { id: 'f3', label: '3선' },
  { id: 'f10', label: '10선' },
  { id: 'both', label: '둘 다' },
] as const

export function FlowBoard({
  data,
  chgDays,
  pdInfo,
}: {
  data: FlowPanelA
  chgDays: number
  /** PD 가정 한 줄 — 서버가 글자로 지어 넘긴다. Panel A 머리의 툴팁에 선다(명세). */
  pdInfo: string
}) {
  const t = useChartTheme()
  /* 테너 칩 — 켠 테너의 줄만 선다. 비면 「전체」(테너 줄 없음). [OWNER 2026-11-12 추가] */
  const [tenors, setTenors] = useState<readonly string[]>([])
  const tenorChips = useMemo(() => [...new Set(data.rows.map((r) => r.tenor).filter((x): x is string => !!x))], [data.rows])
  const rows = useMemo(() => data.rows.filter((r) => !r.tenor || tenors.includes(r.tenor)), [data.rows, tenors])
  /* 체크박스 — 그림에 올릴 줄, **최대 여섯 · 같은 단위**. 첫 줄의 단위가 기준이다. */
  const [picks, setPicks] = useState<readonly string[]>([])
  const picked = picks.map((id) => rows.find((r) => r.id === id)).filter((r): r is FlowPanelRow => r != null)
  const pickUnit = picked[0]?.unit ?? null
  const togglePick = (id: string) => {
    const r = data.rows.find((x) => x.id === id)
    if (!r) return
    if (picks.includes(id)) return setPicks(picks.filter((x) => x !== id))
    if (picks.length >= MAX_PICKS) return
    if (pickUnit && r.unit !== pickUnit) return
    setPicks([...picks, id])
  }
  const pick = picked[0] ?? null
  /* Panel B — 명세 §3.2. 기본은 외국인 3선 + 10선 둘. 고른 줄이 그 둘 중 하나면 「테너」 토글이
     선택을 넓히고, 다른 줄이면 그 줄 하나다. */
  const fut3 = rows.find((r) => r.label === '외국인 3선') ?? null
  const fut10 = rows.find((r) => r.label === '외국인 10선') ?? null
  const [tenor, setTenor] = useState<Tenor>('both')
  //   체크가 없으면 기본(외국인 3선·10선 + 테너 토글), 있으면 체크한 줄들(≤6).
  const foreign = picked.length === 0
  const shown: FlowPanelRow[] = foreign
    ? tenor === 'both'
      ? [fut3, fut10].filter((r): r is FlowPanelRow => r != null)
      : [tenor === 'f3' ? fut3 : fut10].filter((r): r is FlowPanelRow => r != null)
    : picked
  const first = shown[0] ?? null
  const isCredit = first?.group.startsWith('크레딧') ?? false
  const gap = data.gaps.find((g) => g.inv === '외국인') ?? null
  const zones: Zone[] = useMemo(() => {
    //   테마가 아직 안 풀렸으면 음영을 **안 그린다** — 색을 지어내면 토큰 규율이 깨진다.
    if (!first || t == null) return []
    const good = t.good
    const bad = t.bad
    const out: Zone[] = zonesFromSides(
      first.dates,
      first.sides,
      (s) => (s === 'buy' ? good : bad),
      (s) => (s === 'buy' ? '매수' : '매도'),
    )
    if (!isCredit) {
      //   롤 빗금 — 롤 달력의 주간(만기 전 5거래일). 첫 줄의 날짜축과 같다.
      out.push(...rollZones(data.dates, data.rolls, t.hair))
      //   ±1σ 띠 — 첫 줄에만(둘이면 띠가 겹쳐 둘 다 안 읽힌다).
      out.push(bandZone(first.dates, first.band, t.ink))
    }
    //   엑셀식 범례 — 플롯 안 왼쪽 위.
    out.push({ kind: 'legend', items: shown.map((r, i) => ({ color: i === 0 ? t.ink : t.muted, name: r.label })) })
    return out
  }, [first, shown, isCredit, data.dates, data.rolls, t])
  /* Panel C — 크레딧 스프레드(3Y, bp) vs 그 섹터 20일 순매수 1위 주체의 일별 순매수(억원). */
  //   국고는 스프레드의 기준이라 제 스프레드가 없다 — 섹터 목록에서 뺀다.
  const credits = data.credit.filter((c) => c.code !== 'KTB')
  const [sector, setSector] = useState<string>(credits[0]?.code ?? '')
  const cp = credits.find((c) => c.code === sector) ?? credits[0] ?? null

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[58fr_42fr]">
      {/* ── Panel A ─────────────────────────────────────────────────────── */}
      <Panel
        title="포지셔닝 — 누적 · 5D · 쏠림"
        source={data.sources.map((s) => s.table).join(' · ')}
        info={`누적은 기준일부터의 포지션. 1Y·3Y 는 그 포지션이 트레일링 250·750거래일 안에서 몇 % 자리인가 — 창이 안 차면 \`-\` 다. 우위 판정(연속 ≥3 · 하루순위 ≥90% · 1년 포지션 ≥90%)은 표가 아니라 오른쪽 그림의 음영으로만 선다. ${pdInfo}`}
        action={
          tenorChips.length > 0 ? (
            <span className="flex flex-wrap items-center gap-1" role="group" aria-label="국고 현물 테너">
              <TenorChip label="전체" on={tenors.length === 0} onClick={() => setTenors([])} />
              {tenorChips.map((c) => (
                <TenorChip
                  key={c}
                  label={c}
                  on={tenors.includes(c)}
                  onClick={() => setTenors(tenors.includes(c) ? tenors.filter((x) => x !== c) : [...tenors, c])}
                />
              ))}
            </span>
          ) : undefined
        }
        fill
      >
        <table className="sr-table sr-table-pick">
          <thead>
            <tr>
              <th>
                <span className="sr-only">그림에 올리기</span>
              </th>
              <th>줄</th>
              <th>{`${signed(Math.max(0, ...rows.map((r) => r.fingerprint.length)))}일 지문`}</th>
              <th className="sr-num">누적</th>
              <th className="sr-num">{`${chgDays}D Chg`}</th>
              <th className="sr-num">{`${chgDays}D %`}</th>
              <th className="sr-num">연속</th>
              <th className="sr-num">1Y</th>
              <th className="sr-num">3Y</th>
            </tr>
          </thead>
          <tbody>
            {data.groups.map((g) => (
              <GroupRows
                key={g}
                group={g}
                rows={rows.filter((r) => r.group === g)}
                picks={picks}
                pickUnit={pickUnit}
                onPick={togglePick}
              />
            ))}
          </tbody>
        </table>
        <MetaNote
          text={[
            '지문 — 칸 하나가 하루, 칠 네 단계는 그 줄의 1년 |흐름| 안에서',
            '1Y·3Y 는 포지션의 자리',
            ...data.nameMap.filter((n) => n.spec !== n.source).map((n) => `${n.spec} = ${n.source}`),
          ].join(' · ')}
        />
      </Panel>

      {/* ── Panel B · C ─────────────────────────────────────────────────── */}
      <div className="grid min-h-0 grid-rows-2 gap-3">
        <Panel
          title={first ? `누적 포지션 — ${shown.map((r) => r.label).join(' · ')}` : '누적 포지션'}
          source={`누적 기준 ${data.anchor}`}
          info="음영 = 그날의 우위(연속 ≥3 이면서 하루순위 ≥95%, 또는 1년 포지션 ≥95%/≤5%) · 띠 = 포지션의 60일 ±1σ · 빗금 = 롤 주간(만기 전 5거래일)."
          action={
            <span className="flex items-center gap-2">
              {gap && gap.now != null ? (
                <span className="text-label flex items-center gap-1 text-[var(--color-fg-secondary)]">
                  <span>{`3선−10선 ${signed(gap.now)}계약`}</span>
                  <FlowDelta value={gap.chg5} />
                </span>
              ) : null}
              {foreign ? <PeriodToggle label="테너" options={TENORS} value={tenor} onChange={setTenor} /> : null}
            </span>
          }
          fill
        >
          {first ? (
            <TimeSeries
              series={shown.map((r, i) => ({
                id: r.id,
                label: `${r.label} (${r.unit})`,
                points: r.dates.map((d, j) => ({ t: d, v: r.positions[j] ?? null })),
                focus: i === 0,
              }))}
              unit={first.unit}
              height="fill"
              initial="1Y"
              zones={isCredit ? [] : zones}
            />
          ) : null}
        </Panel>
        <Panel
          title={cp ? `크레딧 스프레드 vs 매수 — ${cp.label}${cp.buyer ? ` · ${cp.buyer}` : ''}` : '크레딧 스프레드 vs 매수'}
          source={`자료 ${signed(data.creditDays)}일`}
          info="왼축 = 섹터 3Y 스프레드(국고 대비 bp) · 오른축 막대 = 그 섹터 20일 순매수 1위 주체의 일별 순매수(억원). 자료가 쌓이는 만큼만 그린다 — 과거를 지어내지 않는다."
          fill
        >
          {/* 섹터 칩은 몸통 맨 위 — 머리에 여덟을 세우면 제목을 민다(1920 실측). */}
          {credits.length > 0 ? (
            <div className="mb-2 flex shrink-0 flex-wrap">
              <PeriodToggle
                label="섹터"
                options={credits.map((c) => ({ id: c.code, label: c.label }))}
                value={cp?.code ?? ''}
                onChange={setSector}
              />
            </div>
          ) : null}
          {cp && cp.dates.length > 0 ? (
            <TimeSeries
              series={[
                {
                  id: `sp-${cp.code}`,
                  label: `${cp.label} 3Y 스프레드 (bp)`,
                  unit: 'bp',
                  points: cp.spreadDates.map((d, i) => ({ t: d, v: cp.spread[i] ?? null })),
                  focus: true,
                },
                {
                  id: `fl-${cp.code}`,
                  label: `${cp.buyer ?? '순매수'} (억원)`,
                  unit: '억원',
                  points: cp.dates.map((d, i) => ({ t: d, v: cp.flows[i] ?? null })),
                  kind: 'bars',
                },
              ]}
              axes={[
                { unit: 'bp', name: '스프레드', digits: 1 },
                { unit: '억원', name: '순매수', digits: 0 },
              ]}
              unit="bp"
              height="fill"
              initial="1M"
            />
          ) : null}
        </Panel>
      </div>
    </div>
  )
}

function GroupRows({
  group,
  rows,
  picks,
  pickUnit,
  onPick,
}: {
  group: string
  rows: FlowPanelRow[]
  picks: readonly string[]
  pickUnit: string | null
  onPick: (id: string) => void
}) {
  return (
    <>
      {/* 회색 묶음 머리줄 — 명세. */}
      <tr className="bg-[var(--color-surface-2)]">
        <th colSpan={9} className="text-label text-left font-medium">
          {group}
        </th>
      </tr>
      {rows.map((r) => (
        <tr key={r.id}>
          <td>
            {/* 다른 단위 줄은 못 고른다 — 꺼진 상자가 그 사실을 말한다(여섯 찼을 때도). */}
            <input
              type="checkbox"
              checked={picks.includes(r.id)}
              disabled={!picks.includes(r.id) && ((pickUnit != null && r.unit !== pickUnit) || picks.length >= MAX_PICKS)}
              onChange={() => onPick(r.id)}
              aria-label={`${r.label} 그림에 올리기`}
              className="-m-1 p-1 align-middle accent-[var(--color-accent)]"
            />
          </td>
          <td>
            {r.label}
            {r.roll ? (
              <span className="text-legal ml-1 text-[var(--color-fg-muted)]">롤</span>
            ) : null}
          </td>
          <td>
            <Fingerprint cells={r.fingerprint} />
          </td>
          {/* 누적은 **수준**이라 색이 없다(캐논 「색은 변화의 것」). */}
          <td className="sr-num">{r.position == null ? MISSING : signed(r.position)}</td>
          <td className="sr-num">
            <FlowDelta value={r.chg5} />
          </td>
          <td className="sr-num">
            <FlowDelta value={r.pct5} digits={1} />
          </td>
          <td className="sr-num text-[var(--color-fg-muted)]">
            {r.streak === 0 ? MISSING : signed(r.streak)}
          </td>
          <td className="sr-num">
            <PctBar pct={r.p1y} />
          </td>
          <td className="sr-num">
            <PctBar pct={r.p3y} />
          </td>
        </tr>
      ))}
    </>
  )
}
