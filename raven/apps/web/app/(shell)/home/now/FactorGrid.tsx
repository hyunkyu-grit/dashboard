'use client'

import { MISSING, bp } from '@/lib/format'
import type { FactorBoard } from '@/lib/home'
import { MOM_WINDOWS, Z_MIN_OBS, type FactorCell } from '@/lib/homefi'

/* FI 팩터 판 — **3 × 3 행렬.** 코이핀 `082311` 의 `US Equity Factors` 자리다.
 *
 * ── ★★★ 색이 좋/나쁨이다 — 2026-11-12 에 뒤집혔다 ─────────────────────────────
 * [OWNER 2026-11-12] **「무조건 유리한게 초록색, 불리한게 빨간색」.**
 *
 * 앞 판은 **일부러** 파랑·주황이었고 까닭이 둘 있었다:
 *   ① 캐논 「색은 변화분에만」 — 칸에 선 수는 **수준**(bp)이지 변화분이 아니다.
 *   ② `rules/frontend.md` 「캐논이 틀린 자리」 — 행렬의 레벨 틴트는 허용하되
 *      「변화 셀의 좋/나쁨 색과 **«다른 색계단»**」을 쓰라고 적혀 있다.
 * 오너 지시가 ② 를 **덮는다**(등록: `docs/RULE_CHANGES.md`).
 *
 * ⇒ 축은 푸터가 이미 들고 있던 것이다 — **양수 = 롱 유리**.
 *
 * ── ★★★ 색이 **z 가 아니라 «값»**을 따른다 — 눈으로 보고 고쳤다 ────────────────
 * 색만 바꾸고 농도를 `z` 에 둔 첫 판은 **화면에서 거짓말을 했다**(2026-11-12 실측):
 * 캐리 **+9.0 · +11.0 · +14.5bp 세 칸이 전부 빨강**이었다. 셋 다 **롱에 유리한** 수인데.
 * 까닭은 농도가 「제 1년 이력에서 어디쯤인가」(`z`)였기 때문이다 — 유리한데 **예년보다
 * 덜 유리하면** z 가 음수고, 파랑/주황일 때는 그게 「낮은 쪽」으로 읽혔지만 초록/빨강에서는
 * **「불리」로 읽힌다.** 색계단을 바꾸면 **같은 농도가 다른 말을 한다.**
 *
 * ⇒ 그래서 **칠하는 양도 같이 옮겼다**: 색과 농도가 **한 가지**(유리한가·얼마나)를 말한다.
 *   · 부호 — 값이 양수면 초록, 음수면 빨강 (**0 이 가운데**)
 *   · 농도 — 그 **열 안에서** `|값| / 최대 |값|`. 열마다 단위 크기가 다르다(롤은 1bp 대,
 *     모멘텀은 35bp 대) ⇒ 한 자로 재면 롤 열이 **영원히 하얗다.**
 * ⚠ **`z` 는 색에서 빠졌다**(수로도 안 적는다). 「예년 대비 어디쯤인가」는 이 판이 더는
 *   말하지 않는다 — 두 가지를 한 칸에 실으면 둘 다 못 읽는다. 되살리려면 칸이 아니라
 *   **열을 하나 더** 주는 쪽이 맞다.
 * ⚠ 그래도 **옆 표와 색계단이 같아졌다**는 대가는 남는다(`docs/RULE_CHANGES.md` 2026-11-12).
 *
 * ── 이력이 모자라면 색을 안 입힌다 ──────────────────────────────────────────
 * 120영업일 미만이면 칸은 **수만** 세운 채 `n<120` 을 작게 적는다.
 * 「0」과 「아직 못 잰다」를 안 섞는다 — 옅은 색은 「평범하다」로 읽힌다.
 *
 * ── 2026-11-12 · 배치 ───────────────────────────────────────────────────────
 * 표(`<table>`)를 **격자(CSS grid)로 바꿨다.** 칸이 서로 떨어져(틈 4px) 모서리가 둥근
 * 물건이라 표의 칸 규칙(좌우 여백·아래 테두리·붙는 머리)이 하나도 안 맞았다 — 앞 판은
 * 음수 마진으로 그 여백을 **되먹으며** 표 흉내를 내고 있었다.
 *   · 이름 열 90px + 값 셋이 **똑같이** 나눈다 ⇒ 칸 폭이 수와 무관하게 늘 같다
 *   · 칸 높이 40px(`--row-colhead`) · 반지름 `rounded-control` · 수는 **가운데**
 *   · 줄 이름이 **두 줄**이다 — `Short` 아래에 `KTB 3Y` 를 흐리게
 *   · 창 토글과 범례 한 줄은 **몸통에서 나갔다**(머리의 분절 컨트롤 · 제목 옆 ⓘ)
 * ⚠ 색값은 **하나도 안 바꿨다**(명세) — `tint` 와 `POS`/`NEG` 가 그대로다.
 */

/** 농도 계단. 0 에서 멀수록 짙다. `curve/curve/Matrix.tsx` 의 램프와 같은 길이다. */
const STEPS = [0.08, 0.18, 0.28, 0.38, 0.48]
/** 양수 쪽 = **롱에 유리** ⇒ 초록. 값은 `theme/direction.css` 한 곳에 산다. */
const POS = 'var(--sr-good)'
/** 음수 쪽 = **불리** ⇒ 빨강. [OWNER 2026-11-12] */
const NEG = 'var(--sr-bad)'

/**
 * 칸의 바탕. `share` 는 **그 열 안에서의 |값| 비중**(0~1)이고 부호는 `v` 가 든다.
 * ⚠ `share` 가 0 이거나 값이 0 이면 **안 칠한다** — 가장 옅은 칸과 「0」을 안 섞는다.
 */
export function tint(v: number | null, share: number): string | undefined {
  if (v == null || v === 0 || !(share > 0)) return undefined
  const i = Math.min(STEPS.length - 1, Math.floor(share * STEPS.length))
  const w = (STEPS[i] as number) * 100
  return `color-mix(in srgb, ${v > 0 ? POS : NEG} ${w}%, var(--color-card))`
}

/**
 * 한 **열**의 자 — 그 열에서 가장 큰 `|값|`. 0 이면 열 전체가 0 이라 아무도 안 칠해진다.
 * ★ 열마다 따로 재는 까닭은 머리 주석에 있다(롤 1bp 대 ↔ 모멘텀 35bp 대).
 */
export function columnScale(cells: readonly FactorCell[]): number {
  let m = 0
  for (const c of cells) {
    if (c.bp == null || !Number.isFinite(c.bp)) continue
    const a = Math.abs(c.bp)
    if (a > m) m = a
  }
  return m
}

/** 칸 하나 — 수는 **가운데**, 소수 한 자리. 바탕색과 글자색은 **안 바꿨다**(명세). */
function Cell({ cell, scale }: { cell: FactorCell; scale: number }) {
  const thin = cell.n < Z_MIN_OBS
  const share = cell.bp != null && scale > 0 ? Math.abs(cell.bp) / scale : 0
  return (
    <div
      className="rounded-control sr-tnum text-body flex items-center justify-center"
      style={{
        height: 'var(--row-colhead)',
        ...(thin ? {} : { background: tint(cell.bp, share) }),
      }}
    >
      {cell.bp == null ? MISSING : bp(cell.bp)}
      {thin && <span className="text-label ml-1 text-[var(--color-fg-muted)]">{`n<${Z_MIN_OBS}`}</span>}
    </div>
  )
}

/**
 * 이름 열의 폭. 「Momentum」이 선 값 열과 **달리** 글자가 두 줄이라 제 폭이 필요하다.
 * ⚠ 램프 밖 수가 아니라 **격자 자리**다(`flex-[25]`·`12.5%` 와 같은 자리) — 램프는 간격과
 *   높이의 것이고, 열 폭은 배치다.
 */
const LABEL_COL = '90px'

/** 격자 — 이름 한 열 + 값 셋(똑같이 나눈다). 가로세로 틈은 램프 1단계(4px)다. */
const GRID: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: `${LABEL_COL} repeat(3, minmax(0, 1fr))`,
  gap: 'var(--spacing-1)',
}

/** 머리 글자 셋 — 값 열 위에 **가운데**로 선다. */
const HEADS = ['Carry', 'Roll', 'Momentum'] as const

/**
 * 창 토글 — **Momentum 열만** 바꾼다. 캐리·롤은 3개월 고정이라 안 움직인다.
 *
 * ★ 2026-11-12 에 **몸통에서 패널 머리로** 옮겼다(`Panel action`). 몸통 한 줄을 영구히
 *   먹던 자리이고, 모양은 그림의 기간 탭(`charts/RangeTabs`)과 **같은 분절 컨트롤**이다 —
 *   한 화면에 고르개가 둘인데 생김새가 다르면 둘 중 하나는 다른 물건으로 읽힌다.
 */
export function MomTabs({ mom, onMom }: { mom: string; onMom: (k: string) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Momentum 창"
      /* 그림의 기간 탭과 **같은 토큰**이다(`--row-chip` 28px) — 둘이 한 화면에 서는데
         높이가 다르면 같은 분절 컨트롤로 안 읽힌다. */
      className="rounded-control flex shrink-0 items-center border border-[var(--color-hairline)]"
      style={{ height: 'var(--row-chip)' }}
    >
      {MOM_WINDOWS.map((w) => (
        <button
          key={w.key}
          type="button"
          role="tab"
          aria-selected={w.key === mom}
          onClick={() => onMom(w.key)}
          style={{ lineHeight: 1, paddingInline: 'var(--chip-pad-x)' }}
          className={`text-body flex h-full items-center whitespace-nowrap ${
            w.key === mom
              ? 'bg-[var(--color-accent-wash)] text-[var(--color-accent)]'
              : 'text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]'
          }`}
        >
          {w.label}
        </button>
      ))}
    </div>
  )
}

export function FactorGrid({ board, mom }: { board: FactorBoard; mom: string }) {
  /* 열마다 자를 한 번 잰다 — 칸이 제각기 재면 같은 열에서 농도가 어긋난다. */
  const cellsOf = (r: FactorBoard['rows'][number]) => [
    r.carry,
    r.roll,
    r.mom[mom] ?? { bp: null, z: null, n: 0 },
  ]
  const scales = [0, 1, 2].map((i) => columnScale(board.rows.map((r) => cellsOf(r)[i] as FactorCell)))

  return (
    /* 표가 아니라 **격자**다 — 칸이 서로 떨어져 있고(틈 4px) 모서리가 둥글어서 `<table>`
       의 칸 규칙(여백·테두리·붙는 머리)이 하나도 안 맞는다. 읽는 기계에는 역할로 말한다. */
    <div role="table" aria-label="FI 팩터 — 테너 × 팩터" className="min-h-0 min-w-0" style={GRID}>
      <div role="row" className="contents">
        {/* 이름 열 위는 **비운다** — 「테너」라고 적으면 값 머리 셋과 무게가 같아져
            눈이 네 열을 다 읽는다. 읽는 기계에는 이름을 준다. */}
        <div role="columnheader" aria-label="테너" />
        {HEADS.map((h) => (
          <div
            key={h}
            role="columnheader"
            className="text-label flex items-end justify-center text-[var(--color-fg-muted)]"
          >
            {h}
          </div>
        ))}
      </div>

      {board.rows.map((r) => (
        <div key={r.id} role="row" className="contents">
          <div role="rowheader" className="flex min-w-0 flex-col justify-center">
            <span className="text-body">{r.label}</span>
            {/* 테너는 **아랫줄**에 흐리게 — 이름과 같은 무게로 적으면 둘이 한 덩어리로 읽힌다. */}
            <span className="text-label sr-tnum text-[var(--color-fg-muted)]">{`KTB ${r.tenor}`}</span>
          </div>
          {cellsOf(r).map((c, i) => (
            <div role="cell" key={HEADS[i]}>
              <Cell cell={c as FactorCell} scale={scales[i] as number} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
