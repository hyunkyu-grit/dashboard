import { DeltaCell } from '@/components/DeltaCell'
import { PANEL_BOX, PANEL_HEAD } from '@/components/Panel'
import { ScrollPort } from '@/components/ScrollPort'
import { type Freshness } from './_data'
import { type ScoreRow } from './_data'
import { MISSING, level as fmtLevel } from '@/lib/format'

/* 브리핑 두 판의 **틀** — 3열 · 빈틈 0 · 창 스크롤 0.
 *
 * [OWNER 2026-11-04 명세] 「Body: one flex row … takes all remaining viewport height」 ·
 * 「Col A, text: flex 1 1 340px … The LAST section has flex: 1 1 auto so the panel reaches
 * the bottom」 · 「Col B … sources line pinned with margin-top: auto」 ·
 * 「Col C … Exactly 3 chart panels, each flex: 1 1 0」.
 *
 * ★ 배치 법칙은 **CSS 에 있다**(`app/globals.css` 의 `.brief-*`). 여기서 `style={{flex:…}}`
 *   로 박으면 열 셋이 갈리고, 폭 문턱(768px)은 인라인으로 적을 수조차 없다.
 *
 * ⚠ **`100vh` 를 안 쓴다.** 셸이 이미 상단 띠를 들고 있어 `100vh` 면 띠 높이만큼 넘쳐
 *   **창이 구른다** — 오너의 제일 큰 법을 바로 어긴다. 셸이 주는 상자를 `height:100%` 로 채운다.
 */

/* ── 틀 ──────────────────────────────────────────────────────────────────── */

export function BriefShell({
  title,
  headline,
  chips,
  cards,
  colA,
  colB,
  colC,
}: {
  /** 판 이름 — 「장전」·「장마감」. */
  title: string
  /** 한 줄 머리글. 명세의 「brief label + headline, one line」. */
  headline: string
  /** 보낸 시각·마감 시각·되돌린 입력이 있을 때의 경고 — 명세의 chips. */
  chips: React.ReactNode
  cards: React.ReactNode
  colA: React.ReactNode
  colB: React.ReactNode
  colC: React.ReactNode
}) {
  return (
    <div className="brief-page">
      {/* 제목 줄 — **한 줄**이다. 명세는 18px 인데 램프에 없어 `--text-stat`(16px)로 간다. */}
      <div className="flex min-w-0 shrink-0 items-baseline gap-2">
        <h1 className="text-stat shrink-0 text-[var(--color-fg)]">{title}</h1>
        <p className="text-body min-w-0 text-[var(--color-fg-secondary)]">{headline}</p>
        <span className="text-label ml-auto flex shrink-0 items-center gap-2">{chips}</span>
      </div>

      <div className="brief-cards shrink-0">{cards}</div>

      <div className="brief-body">
        <div className="brief-col brief-col-a">{colA}</div>
        <div className="brief-col brief-col-b">{colB}</div>
        <div className="brief-col brief-col-c">{colC}</div>
      </div>
    </div>
  )
}

/* ── 요약 카드 셋 ─────────────────────────────────────────────────────────── */

export function SummaryCard({
  eyebrow,
  value,
  unit,
  delta,
  good = 'none',
  deltaDigits = 1,
  foot,
}: {
  eyebrow: string
  value: string
  unit?: string
  delta?: number | null
  good?: 'up' | 'down' | 'none'
  deltaDigits?: number
  /** 아래 한 줄 — 기준일이나 한 낱말 설명. */
  foot?: string
}) {
  return (
    <div className={`${PANEL_BOX} px-3 py-2`}>
      <div className="sr-eyebrow">{eyebrow}</div>
      <div className="flex min-w-0 items-baseline gap-1">
        <span className="text-stat-lg sr-tnum text-[var(--color-fg)]">{value}</span>
        {unit && <span className="text-label text-[var(--color-fg-muted)]">{unit}</span>}
      </div>
      <div className="text-body flex min-w-0 items-baseline gap-2">
        {delta !== undefined && <DeltaCell delta={delta} good={good} digits={deltaDigits} />}
        {foot && <span className="text-label text-[var(--color-fg-muted)]">{foot}</span>}
      </div>
    </div>
  )
}

/* ── Col A — 글 ───────────────────────────────────────────────────────────── */

export type TextSection = {
  id: string
  title: string
  /** 머리 오른쪽 짧은 것 — 시간 칩 A~D 같은 것. */
  right?: React.ReactNode
  body: React.ReactNode
}

/**
 * 글 열 — 패널 **하나**에 구역 넷. 머리띠는 `--row-head`(28px)다.
 *
 * ★ 명세: 「The LAST section has `flex: 1 1 auto` so the panel reaches the bottom」.
 *   마지막 구역이 남은 높이를 먹어서 **패널이 바닥까지 닿는다** — 빈 바닥이 0 이 되는
 *   자리가 여기다. 안 하면 글이 짧은 날 열 아래가 비고, 그게 오너가 제일 싫어하는 모양이다.
 */
export function TextColumn({ sections }: { sections: readonly TextSection[] }) {
  /* ⛔ **첫 판은 구역마다 제 스크롤 상자를 뒀고 넘쳤다**(실측 2026-11-04, 1920 장전:
   *   열 셋이 전부 **389px 씩 상자 밖으로** 나갔다). 까닭은 구역이 `shrink-0` 이라 안 줄고,
   *   구역마다 스크롤 상자를 두면 **그 상자가 제 높이를 모르기** 때문이다 — 높이를 나눠
   *   주는 사람이 없으면 내용 높이로 서고, 넷이 합쳐 패널을 넘는다.
   * ⇒ 스크롤 상자를 **하나**로 올린다. 구역은 제 높이로 서고, 다 합쳐 안 들어가면 **열
   *   전체가 한 번에 구른다**([OWNER 2026-11-03] 「상자 안 스크롤 유지」).
   * ★ 안쪽 더미에 `min-h-full` 을 준다 — 글이 **짧은 날**에도 마지막 구역이 `flex-1` 로
   *   늘어나 패널이 바닥까지 닿는다(명세의 「reaches the bottom」). 둘을 같이 만족시키는
   *   자리가 여기다. */
  return (
    <section className={`${PANEL_BOX} min-h-0 flex-1`}>
      {/* ⚠ `min-h-0` 이 없으면 플렉스 자식이 **내용 높이 밑으로 안 줄어든다** — 상자가
          부풀어 열 셋이 함께 넘친다(실측 1920 장전 **−389px** · 1440 **−694px**).
          `flex-1` 은 스크롤 상자가 **남은 높이를 정확히** 받게 한다. */}
      <ScrollPort label={sections[0]?.title ?? '글'} className="min-h-0 min-w-0 flex-1">
        <div className="flex min-h-full flex-col">
          {sections.map((s, i) => {
            const last = i === sections.length - 1
            return (
              <div
                key={s.id}
                className={`flex min-w-0 flex-col ${last ? 'min-h-0 flex-1' : 'shrink-0'}`}
              >
                <header
                  className={`${PANEL_HEAD} sticky top-0 z-10 border-b border-[var(--color-hairline)] bg-[var(--color-surface-2)] ${
                    i === 0 ? '' : 'border-t'
                  }`}
                  style={{ height: 'var(--row-head)' }}
                >
                  <h2 className="text-strong whitespace-nowrap">{s.title}</h2>
                  {s.right && <span className="text-label ml-auto shrink-0">{s.right}</span>}
                </header>
                <div className="sr-panel-body p-3">{s.body}</div>
              </div>
            )
          })}
        </div>
      </ScrollPort>
    </section>
  )
}

/* ── Col B — 점수판 ───────────────────────────────────────────────────────── */

/** 묶음이 바뀌는 자리에 가는 선을 넣는다 — 열세 줄을 눈으로 셋으로 가른다. */
function groupBreak(rows: readonly ScoreRow[], i: number): boolean {
  const prev = rows[i - 1]
  const cur = rows[i]
  return i > 0 && !!prev && !!cur && prev.group !== cur.group
}

export function Scoreboard({
  rows,
  fresh,
}: {
  rows: readonly ScoreRow[]
  /** 줄마다 기준일이 다르므로 판 전체의 판정을 머리에 적는다. */
  fresh?: Freshness | null
}) {
  //   기준일이 여럿이면 **그 사실을 적는다** — 묶어서 하나로 적으면 나머지가 거짓말이 된다.
  const asofs = [...new Set(rows.map((r) => r.asof).filter(Boolean))].sort()

  return (
    <section className={`${PANEL_BOX} min-h-0 shrink`}>
      <header
        className={`${PANEL_HEAD} shrink-0 border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        <h2 className="text-strong whitespace-nowrap">종가</h2>
        <span className="text-label ml-auto flex items-baseline gap-2 whitespace-nowrap">
          {fresh?.label && <span className="text-[var(--color-accent)]">{fresh.label}</span>}
          <span className="sr-mono text-[var(--color-fg-muted)]">
            {asofs.length === 0
              ? MISSING
              : asofs.length === 1
                ? `기준 ${asofs[0]}`
                : `기준 ${asofs.join(' · ')}`}
          </span>
        </span>
      </header>
      <ScrollPort label="종가" className="min-h-0 min-w-0 flex-1">
        <div className="sr-panel-body p-3">
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                {/* 단위는 **열 머리**에 한 번. 칸마다 적지 않는다. */}
                <th className="sr-num">수준</th>
                <th className="sr-num">전일</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.label}
                  className={groupBreak(rows, i) ? 'border-t border-[var(--color-hairline)]' : ''}
                >
                  <th scope="row" className="whitespace-nowrap">
                    {r.label}
                  </th>
                  <td className="sr-num">
                    {r.level == null ? (
                      MISSING
                    ) : (
                      <>
                        {fmtLevel(r.level, r.levelDigits)}
                        <span className="text-label text-[var(--color-fg-muted)]">
                          {r.levelUnit}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="sr-num">
                    <DeltaCell delta={r.delta} good={r.good} digits={r.deltaDigits} />
                    <span className="text-label text-[var(--color-fg-muted)]">{r.deltaUnit}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ScrollPort>
    </section>
  )
}

/**
 * Col B 의 **아래쪽 패널** — 짧은 구역들과 출처 줄.
 *
 * ★ 명세: 「sources line pinned with `margin-top: auto`」. 출처가 **바닥에 붙어** 패널이
 *   바닥까지 닿는다. 글이 짧은 날 가운데가 비는 대신 **아래가 안 빈다**.
 */
export function NotesColumn({
  title,
  children,
  sources,
}: {
  title: string
  children: React.ReactNode
  /** 출처 — 바닥에 붙는다. **안 주면 안 선다** — [OWNER 2026-11-11 결정 16] 「출처는
   *  Argus 에 없다 — 텔레그램 전용」. 옛 칸이 아직 덤프 경로를 적고 있어 꼭지로 둔다. */
  sources?: string
}) {
  return (
    <section className={`${PANEL_BOX} min-h-0 flex-1`}>
      <header
        className={`${PANEL_HEAD} shrink-0 border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        <h2 className="text-strong whitespace-nowrap">{title}</h2>
      </header>
      <ScrollPort label={title} className="min-h-0 min-w-0 flex-1">
        <div className="sr-panel-body flex min-h-full flex-col gap-2 p-3">
          {children}
          {sources && (
            <p className="text-legal mt-auto text-[var(--color-fg-muted)]">{sources}</p>
          )}
        </div>
      </ScrollPort>
    </section>
  )
}
