import type {RvAnalysis} from '@/lib/scan'
import {shortVia} from '@/app/(shell)/scan/_data'

/* RV 화면의 **줄 모양과 줄 짓기** — 순수 함수들. 서버가 부르므로 `use client` 밖이다.
 *
 * ★ 행렬 56칸의 정본은 응답의 **`heat`** 블록이다(`credit.items` 가 아니다). 저쪽은
 *   `maturityHold` 로 빠지는 칸이 있어 **42~49칸**뿐이고(h 에 따라 다르다) 7×8 을 못 채운다.
 *   `heat` 은 h 와 무관하게 **7섹터 × 8테너**를 늘 준다(실측 2026-11-23).
 */

/** 행렬 한 칸. */
export type MatrixCell = {
  tenor: string
  /** 52주 z — `heat` 의 `z52`. */
  z: number | null
  /** 기준 섹터 대비 스프레드(bp) — `heat` 의 `nowBp`. */
  bp: number | null
  /** 52주 백분위. */
  pct: number | null
  /** 3개월 캐리+롤, **가격 bp**(h=3 응답의 `candidates[].carryBp + rollBp`). */
  carry: number | null
  /** **손익분기 bp** — h=3 응답의 `candidates[].bepBp`. 스프레드가 이만큼 벌어지면
   *  캐리+롤을 다 까먹는다. ⚠ `candidates` 는 **42~49칸**뿐이라(머리말) 56칸 가운데
   *  일부는 `null` 이다 — 0 이 아니라 **못 받은 것**이다. */
  bep: number | null
  /** 보유 기간 안에 만기 — 듀레이션 0 이라 버퍼가 정의되지 않는다. */
  maturityHold: boolean
}

export type MatrixRow = {
  id: string
  label: string
  baseLabel: string
  cells: (MatrixCell | null)[]
}

/** 상위 목록 한 줄. */
export type TopRow = {
  id: string
  rank: number
  sector: string
  tenor: string
  z: number | null
  bp: number | null
  carry: number | null
  /** 손익분기 bp — `candidates[].bepBp`. 못 받은 칸은 `null`. */
  bep: number | null
  short: string | null
}

/** 응답 둘을 **한 격자**로 — z 는 h 와 무관하고 캐리는 h=3 판에서 온다. */
export function buildMatrix(
  h6: RvAnalysis,
  h3: RvAnalysis | null,
): {rows: MatrixRow[]; tenors: string[]} {
  const tenors = h6.heat.tenors
  /*  캐리는 **섹터 × 테너**로 찾는다. h=3 을 못 받았으면 **빈칸**이다 — h=6 의 수로
      메우면 「3개월」이라 적힌 칸에 6개월 수가 앉는다. */
  const carry = new Map<string, {v: number | null; bep: number | null; hold: boolean}>()
  for (const s of h3?.sectors ?? []) {
    for (const c of s.candidates) {
      const sum =
        c.carryBp == null && c.rollBp == null ? null : (c.carryBp ?? 0) + (c.rollBp ?? 0)
      carry.set(`${s.id}-${c.tenor}`, {v: sum, bep: c.bepBp, hold: c.maturityHold === true})
    }
  }
  const rows = h6.heat.sectors.map((s) => ({
    id: s.id,
    label: s.label,
    baseLabel: s.baseLabel,
    cells: tenors.map((t) => {
      const cell = s.cells.find((c) => c.tenor === t)
      if (!cell) return null
      const cr = carry.get(`${s.id}-${t}`)
      return {
        tenor: t,
        z: cell.z52,
        bp: cell.nowBp,
        pct: cell.pct52,
        carry: cr?.v ?? null,
        bep: cr?.bep ?? null,
        maturityHold: cr?.hold ?? false,
      }
    }),
  }))
  return {rows, tenors}
}

/** 56칸을 **z 순**으로 세워 양 끝 열씩. Cheap 은 z 큰 쪽, Rich 는 작은 쪽이다. */
export function topEnds(
  rows: readonly MatrixRow[],
  n: number,
): {cheap: TopRow[]; rich: TopRow[]} {
  const flat: {row: MatrixRow; cell: MatrixCell}[] = []
  for (const r of rows) {
    for (const c of r.cells) if (c && c.z != null) flat.push({row: r, cell: c})
  }
  const mk = (xs: typeof flat): TopRow[] =>
    xs.slice(0, n).map((x, i) => ({
      id: `${x.row.id}-${x.cell.tenor}`,
      rank: i + 1,
      sector: x.row.label,
      tenor: x.cell.tenor,
      z: x.cell.z,
      bp: x.cell.bp,
      //   ★ 만기 보유 칸은 캐리를 **안 적는다** — 0 이 아니라 정의되지 않는다.
      carry: x.cell.maturityHold ? null : x.cell.carry,
      //   ★ 손익분기도 같은 규율 — 만기 보유 칸은 **정의되지 않는다**(0 이 아니다).
      bep: x.cell.maturityHold ? null : x.cell.bep,
      short: shortVia(x.cell.tenor),
    }))
  const desc = [...flat].sort((a, b) => (b.cell.z as number) - (a.cell.z as number))
  return {cheap: mk(desc), rich: mk([...desc].reverse())}
}
