/* 장전 판의 부품 — **목업 v8 을 그대로 뜬다.**
 * (`imx-brief/docs/mockups/argus_morning_mock_2026-11-11.html`)
 *
 * ══ 왜 이 파일이 생겼나 ══════════════════════════════════════════════════════
 * 2026-11-12 까지 Argus 장전 판은 **옛 브리프**(`brief_final.txt`)를 그렸다 —
 * 「한눈에 보기 · 시간대별 흐름 · 왜 이렇게 움직였을까요 · 원화 시장은요 · 읽을거리」에
 * 말투가 **해요체**였고, Argus 의 칸 제목이 그 소제목을 그대로 베꼈다.
 *
 * 그런데 명세대로의 새 FICC 브리프는 **이미 매일 나가고 있었다**:
 *   · [OWNER 2026-11-11 결정 2] 틀 = Key Numbers · Summary · Macroeconomics ·
 *     Fixed Income · FX · Commodity · Equity Index · Rates View
 *   · [결정 4] 문체 = 기자 문체(평서체). 습니다체·데스크 속어 금지
 *   · [결정 1] 장전 범위 = **밤사이 미국만.** 한국 레벨 금지(Rates View 기준점으로만)
 *   · [결정 16] 일정·출처·사진·고지는 **Argus 에 없다** — 텔레그램 전용
 * ⇒ 이 파일은 그 글을 `view.json` 에서 받아 **목업의 자리에 앉힌다.**
 *
 * ══ 규율 ════════════════════════════════════════════════════════════════════
 * ★ [결정 11] **자료가 없으면 그 칸을 통째로 뺀다.** 「입력에 없다」·「판정 보류」 줄을
 *   쓰지 않는다 — 빈 네모가 서는 것이 가장 나쁜 모양이다.
 * ★ 글을 **다시 쓰지 않는다.** 받은 문장을 그대로 세운다 — 여기서 손대면 텔레그램으로
 *   나간 글과 화면의 글이 갈린다.
 */

import { MISSING } from '@/lib/format'
import type { MorningView } from '@/lib/ficcArchiveTypes'

/* ── Key Numbers 띠 ───────────────────────────────────────────────────────── */

/**
 * 「밤사이」 띠 — 목업 머리의 가로 줄. [결정 3] 일곱(머리 넷에 나뉘어 담긴다):
 * 2년·10년·2s10s / 달러인덱스·달러-원 / WTI / S&P·나스닥.
 *
 * ★ 글자를 **안 뜯는다.** 받은 줄은 `美 국채  2년 4.738%(+0.0bp) · …` 꼴로 **이미
 *   완성된 글**이고, 칸으로 쪼개려면 그 서식을 정규식으로 파야 한다 — 브리프 쪽 서식이
 *   바뀌는 날 화면이 조용히 깨진다. 묶음 머리와 몸통만 가른다(두 칸 띄어쓰기가 경계다).
 */
export function KeyNumbers({ lines }: { lines: readonly string[] }) {
  if (lines.length === 0) return null
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-4 gap-y-1">
      <span className="text-label shrink-0 text-[var(--color-fg-muted)]">밤사이</span>
      {lines.map((ln) => {
        const [head, ...rest] = ln.split(/\s{2,}/)
        const body = rest.join(' ')
        return (
          <span key={ln} className="flex min-w-0 items-baseline gap-1.5">
            <span className="text-label shrink-0 text-[var(--color-fg-muted)]">{head}</span>
            <span className="text-body sr-tnum min-w-0">{body || head}</span>
          </span>
        )
      })}
    </div>
  )
}

/* ── 번호 목록 ────────────────────────────────────────────────────────────── */

/**
 * 「장 시작 전에 알아야 할 4가지」 — 목업 왼쪽 열의 첫 블록.
 * 번호는 **회색**이고 글은 본문색이다(목업 실측). 못 뽑은 날은 **칸째로 안 선다**.
 */
export function Numbered({ items }: { items: readonly string[] }) {
  if (items.length === 0) return null
  return (
    <ol className="flex min-w-0 flex-col gap-1">
      {items.map((t, i) => (
        <li key={t} className="flex min-w-0 gap-2">
          <span className="text-label sr-tnum shrink-0 text-[var(--color-fg-muted)]">{i + 1}</span>
          <span className="text-body min-w-0">{t}</span>
        </li>
      ))}
    </ol>
  )
}

/** 글머리 목록 — Macro·FI·FX·Commodity·Equity 가 같이 쓴다. */
export function Bullets({ items }: { items: readonly string[] }) {
  if (items.length === 0) return null
  return (
    /* ★ 글머리를 **글자로 안 적는다** — 가운뎃점 한 글자는 이 리포에서
       「못 잰 칸」의 글리프로 읽힌다(`guards/missing-glyph`). 마커는 CSS 가 그린다. */
    <ul className="flex min-w-0 list-disc flex-col gap-1 pl-4">
      {items.map((t) => (
        <li key={t} className="text-body min-w-0">
          {t}
        </li>
      ))}
    </ul>
  )
}

/* ── Rates View ───────────────────────────────────────────────────────────── */

/**
 * Rates View — 목업 오른쪽 열 아래의 **남색 패널**.
 * [결정 13] Trade 한 줄 · Thesis · Rationale I·II·III · Invalidation.
 *
 * ★ 「Trading Pitch」라는 글자를 쓰지 않는다(결정 13 이 그 낱말을 금지했다).
 * ★ Base Rate·Carry&Roll·Entry/Target/Stop 줄은 **글에 없다** — 분포는 확신 등급에만
 *   뒤에서 쓴다. 여기 그 줄을 더하면 결정을 어기는 것이다.
 * ⚠ 목업의 남색 바탕(`--rail`)은 **이 패널 하나**다. 다른 패널로 번지면 화면이
 *   「어디가 중요한가」를 잃는다.
 */
export function RatesView({ pitch }: { pitch: MorningView['pitch'] }) {
  const { trade, thesis, rationale, invalidation } = pitch
  if (!trade && !thesis) return null
  const ROMAN = ['I', 'II', 'III', 'IV', 'V']
  return (
    /* [OWNER 2026-11-13] 남색 판을 뺐다 — 라이트 고정 테마에 다크 토큰을 국소로 켜던 자리
       (감사 F4). 글과 구조는 그대로, 바탕만 다른 패널과 같은 카드다. */
    <section className="rounded-panel flex min-h-0 min-w-0 flex-col gap-2 border border-[var(--color-hairline)] bg-[var(--color-card)] p-3">
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="text-strong shrink-0">Rates View</h2>
        {trade && (
          <span className="rounded-control text-strong shrink-0 bg-[var(--color-surface-2)] px-2 py-0.5">
            {trade}
          </span>
        )}
      </div>
      {thesis && <p className="text-body min-w-0">{thesis}</p>}
      {rationale.map((r, i) => (
        <div key={r} className="flex min-w-0 gap-2">
          <span className="text-label shrink-0 text-[var(--color-fg-secondary)]">
            {`Rationale ${ROMAN[i] ?? String(i + 1)}`}
          </span>
          <span className="text-body min-w-0">{r}</span>
        </div>
      ))}
      {invalidation && (
        <div className="flex min-w-0 gap-2">
          <span className="text-label shrink-0 text-[var(--color-fg-secondary)]">
            Invalidation
          </span>
          <span className="text-body min-w-0">{invalidation}</span>
        </div>
      )}
    </section>
  )
}

/* ── 야간 스냅샷 2×4 ──────────────────────────────────────────────────────── */

export type SnapCell = {
  label: string
  value: string
  /** 변화 — 이미 부호가 붙은 글자(`+17.6bp`). 색은 **안 입힌다**(목업 실측). */
  delta?: string | null
  /** 한 줄 설명 — 「작년 4월 이후 최대 상승」. 없으면 안 적는다. */
  note?: string | null
}

/**
 * 점수판 줄 → 스냅샷 칸. **서식기를 다시 짓지 않는다** — 값과 변화를 적는 자는
 * `lib/format.ts` 하나이고, 여기서는 그 결과를 칸에 앉히기만 한다.
 * ⚠ 변화 칸에 **색을 안 입힌다**(목업 실측). 색은 표의 변화 칸이 드는 일이고,
 *   큰 수 띠에서 여덟 칸이 전부 빨강·초록이면 어느 것이 중요한지 사라진다.
 */
export function snapCells(rows: readonly ScoreLike[]): SnapCell[] {
  return rows.map((r) => ({
    label: r.label,
    value: r.level == null ? MISSING : `${fmtNum(r.level, r.levelDigits)}${unitTail(r.levelUnit)}`,
    delta:
      r.delta == null
        ? null
        : `${r.delta > 0 ? '+' : ''}${fmtNum(r.delta, r.deltaDigits)}${unitTail(r.deltaUnit)}`,
  }))
}

/** 점수판 줄에서 **이 부품이 쓰는 것만**. 모듈을 끌어오지 않으려고 구조만 받는다. */
export type ScoreLike = {
  label: string
  level: number | null
  levelUnit: string
  levelDigits: number
  delta: number | null
  deltaUnit: string
  deltaDigits: number
}

/**
 * 단위 꼬리 — **`%`·`bp` 만 남긴다.**
 * [OWNER 2026-11-12] 「달러당 현지통화 … 이런거 없애주시고 · 최대한 깔끔하게」와 같은
 * 규칙이다: **줄 이름이 이미 말하는 것은 안 적는다**(`나스닥` 뒤의 `pt`, `달러-원` 뒤의
 * `원`). `%`·`bp` 는 이름이 못 말한다 — 같은 줄의 수준이 `%` 이고 변화가 `bp` 다.
 * ⚠ 점수판의 단위는 **글자 그대로**(`'%'`·`'bp'`·`'원'`·`'pt'`)다 — `'pct'` 같은 이름이
 *   아니다. 첫 판이 `'pct'` 를 찾다가 **꼬리를 통째로 빠뜨렸다**(화면에 `4.738` 만 떴다).
 */
const unitTail = (u: string) => (u === '%' || u === 'bp' ? u : '')

/** 자리 고정 소수. `toFixed` 를 화면이 직접 부르지 않게 한 곳에 둔다. */
const fmtNum = (v: number, d: number) =>
  v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

/**
 * 「야간 시장 스냅샷」 — 목업 오른쪽 열 위의 2×4.
 * 칸마다 **값 · 변화 · 한 줄 설명**이다. 설명이 그 칸의 값을 한 번 더 말하지 않는다.
 */
export function SnapGrid({ cells }: { cells: readonly SnapCell[] }) {
  if (cells.length === 0) return null
  return (
    <div className="grid min-h-0 min-w-0 gap-2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
      {cells.map((c) => (
        <div key={c.label} className="flex min-w-0 flex-col">
          <span className="text-label text-[var(--color-fg-muted)]">{c.label}</span>
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="text-stat sr-tnum min-w-0">{c.value || MISSING}</span>
            {c.delta && <span className="text-label sr-tnum shrink-0">{c.delta}</span>}
          </span>
          {c.note && <span className="text-legal text-[var(--color-fg-muted)]">{c.note}</span>}
        </div>
      ))}
    </div>
  )
}
