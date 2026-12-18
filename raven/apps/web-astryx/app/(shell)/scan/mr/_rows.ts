/* MR 보드 **줄의 모양과 묶기** — 순수 함수 하나와 타입 하나.
 *
 * ★★★ **왜 표 파일에서 떼어 냈나.** `_BoardTable.tsx` 는 `'use client'` 다(`renderCell` 이
 *   함수라 경계를 못 건넌다). 거기에 두었더니 서버 쪽이 `groupRows()` 를 부르는 순간
 *   터졌다 — `Attempted to call groupRows() from the server but groupRows is on the
 *   client`(실측 2026-11-23). 묶는 일은 **자료 정리**라 서버가 하고, 서버가 부를 함수는
 *   클라이언트 파일에 두면 안 된다.
 */

export type BoardRow = {
  id: string
  label: string
  kind: string
  defn: string
  unit: string
  v: number | null
  d1: number | null
  z: number | null
  state: {kind: string; days: number | null}
  /** 이력에서 되짚은 것 — `scan/_data.ts::mrZStats`. */
  zy: number | null
  zMin: number | null
  zMax: number | null
  halfLife: number | null
  /** 레벨 베타 — `levelBeta()` 가 낸다. 못 재면 `null`(0 이 아니다). */
  levelBeta: number | null
  /** 가족 이름 — 그 가족의 **첫 줄**에만 글자가 있다(1440 의 묶음 표시). */
  family: string
  /** 1920 에서 세우는 **가족 머리줄**인가. */
  isGroup?: boolean
  groupLabel?: string
}

/** 가족 이름 — `rows[].kind` 가 열쇠다(이름표에서 뜯지 않는다). */
export const FAMILY: Record<string, string> = {
  bss: 'BSS · IRS − 국고',
  irc: 'IRS 커브',
  irf: 'IRS 플라이',
  fut: '선물 내재금리',
  fsw: '퓨처스왑',
}

/** 보드 줄을 **가족별로 묶고** 가족 안에서 |z| 순으로 세운다.
 *
 * ★ 가족은 `kind` 가 정한다 — 이름표를 뜯어서 알아내지 않는다(`FAMILY` 의 열쇠).
 * ★ `withGroupRows` 가 참이면 가족마다 **머리줄 하나**를 끼운다(1920). 거짓이면 가족 이름이
 *   첫 줄의 `family` 로 가고 줄 수가 그대로 25 다(1440) — [OWNER D3].
 */
export function groupRows(
  rows: readonly BoardRow[],
  withGroupRows: boolean,
): BoardRow[] {
  const out: BoardRow[] = []
  for (const kind of Object.keys(FAMILY)) {
    const fam = rows
      .filter((r) => r.kind === kind)
      .sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))
    if (fam.length === 0) continue
    const outside = fam.filter((r) => r.state.kind !== 'inside').length
    if (withGroupRows) {
      out.push({
        ...(fam[0] as BoardRow),
        id: `group-${kind}`,
        isGroup: true,
        groupLabel: `${FAMILY[kind]} ${fam.length}`,
        //   머리줄의 `상태` 칸은 **밴드 밖이 몇인가**를 적는다 — 그게 이 묶음의 요약이다.
        defn: outside === 0 ? '밴드 밖 없음' : `밴드 밖 ${outside}`,
        family: '',
      })
    }
    fam.forEach((r, i) => {
      out.push({...r, family: i === 0 ? (FAMILY[kind] as string) : ''})
    })
  }
  return out
}

/* ── 레벨 베타 ───────────────────────────────────────────────────────────────
 *
 * **이 신호가 금리 «수준»에 얼마나 끌려다니나** [목업 `SCAN_MR` 의 `Level beta` 열 ·
 * 「레벨 베타 0.5 이상 빨강 = 금리 수준에 끌려다니는 신호」].
 *
 *     β = cov(Δx, ΔL) / var(ΔL)      (둘 다 **일별 변화**, 단위 bp)
 *
 * ★★★ **레벨 자는 보드가 이미 들고 있는 계열이다** — `FUT-KTB10`(국채선물 10년
 *   내재금리, %). 새 원천을 안 들인다: 스물다섯 벌의 이력을 `_Board.tsx` 가 이미
 *   한꺼번에 긷고 있고(`mrHistories`), 그중 한 벌을 자로 쓴다.
 *   ⇒ `FUT-KTB10` 자신의 β 는 **정의상 1.00** 이다. 거짓이 아니라 그 줄이 곧 수준이라는
 *     뜻이고, 그래서 그 줄은 0.5 를 넘어 붉게 선다 — 맞는 말이다.
 * ★ **같은 날만** 짝짓는다. 기준일이 셋이라(BSS·선물·IRS) 날짜로 맞추지 않으면 하루씩
 *   밀린 두 계열을 재게 된다.
 * ⚠ 짝이 30일 미만이면 `null` — 짧은 표본으로 기울기를 지어내지 않는다.
 * ⚠ 단위를 bp 로 맞춘다. 보드의 `unit` 이 `%` 인 줄(선물 내재금리)은 ×100 이다 —
 *   안 맞추면 그 줄의 β 가 100배로 선다.
 */
export const BETA_MIN_DAYS = 30

/** `%` 줄을 bp 로 올리는 배수. 그 밖(`bp`)은 1 이다. */
export function unitScale(unit: string): number {
  return unit === '%' ? 100 : 1
}

export function levelBeta(
  series: readonly {t: string; v: number}[],
  level: readonly {t: string; v: number}[],
  scale = 1,
  levelScale = 100,
): number | null {
  const byDate = new Map(level.map((p) => [p.t, p.v]))
  const dx: number[] = []
  const dl: number[] = []
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1] as {t: string; v: number}
    const b = series[i] as {t: string; v: number}
    const la = byDate.get(a.t)
    const lb = byDate.get(b.t)
    if (la == null || lb == null) continue
    if (!Number.isFinite(a.v) || !Number.isFinite(b.v)) continue
    dx.push((b.v - a.v) * scale)
    dl.push((lb - la) * levelScale)
  }
  const n = dx.length
  if (n < BETA_MIN_DAYS) return null
  const mx = dx.reduce((s, v) => s + v, 0) / n
  const ml = dl.reduce((s, v) => s + v, 0) / n
  let cov = 0
  let varl = 0
  for (let i = 0; i < n; i++) {
    const a = (dl[i] as number) - ml
    cov += a * ((dx[i] as number) - mx)
    varl += a * a
  }
  if (!(varl > 0)) return null
  return cov / varl
}
