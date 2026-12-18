import { interpLinear } from '@/lib/homefi'
import { sigma3M } from '@/lib/stats'

/* **3M 캐리 + 롤** — 커브 명세 「Shared definitions (one module, unit-tested)」.
 *
 *   3M carry, KTB  = (yield − funding) × 3/12, bp.  funding = 익일 RP 가 있으면 그것,
 *                    없으면 **CD 91D**(FI Factor Heatmap 과 같은 선택). 이 리포의 덤프에는
 *                    RP 가 없다(`risk.json`·`macro_core` 실측 2026-11-12) ⇒ CD 91D.
 *   3M carry, IRS  = (fixed − CD 91D) × 3/12, bp.
 *   3M roll        = yield(T) − yield(T − 0.25Y), **오늘 커브**를 기존 보간기로 읽는다.
 *   C+R(spread)    = C+R(long) − C+R(short) · fly = 2·C+R(belly) − wing₁ − wing₂ —
 *                    **보이는 수준과 같은 가중치**.
 *   C+R/σ          = C+R ÷ σ_3M,  σ_3M = sd(일별 변화, 250일) × √63 (`stats.sigma3M`).
 *
 * ★ 단위를 섞지 않는다 — 수익률은 **%**, 결과는 **bp**. `(y − f)` 는 %p 이고 ×100 이 bp 다.
 * ★ 못 잰 입력은 **`null`** 로 돌려준다 — 0 으로 메우면 「캐리가 0」이라는 거짓이 된다.
 * ⚠ 롤은 **커브가 정한다**: 0.25Y 앞 마디가 보간 범위 밖이면 `interpLinear` 가 끝값을 늘리는데,
 *   그건 「짧은 끝 아래로는 평평하다」는 가정이다. 3M 보다 짧은 테너(T ≤ 0.25)는 롤을 **안 낸다**.
 */

/**
 * 테너 글자 → 연수. `6M`·`9M`·`1.5Y`·`30Y`. 못 읽으면 `null`(0 이 아니다 — 0년 테너는 없다).
 * ★ 커브 축(`curveAxis.ts`)과 **같은 읽기**여야 한다 — 보간의 x 가 그림의 x 와 어긋나면
 *   롤이 그림과 다른 마디를 읽는다.
 */
export function tenorToYears(tenor: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*([MYmy])$/.exec(tenor.trim())
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n) || n <= 0) return null
  return m[2]?.toUpperCase() === 'M' ? n / 12 : n
}

/** 3개월을 1년의 몇으로 보나 — 명세 「× 3/12」. */
export const QUARTER_OF_YEAR = 3 / 12

/** 3M 캐리(bp). 둘 중 하나라도 없으면 `null`. */
export function carry3M(yieldPct: number | null | undefined, fundingPct: number | null | undefined): number | null {
  if (yieldPct == null || fundingPct == null) return null
  if (!Number.isFinite(yieldPct) || !Number.isFinite(fundingPct)) return null
  return (yieldPct - fundingPct) * QUARTER_OF_YEAR * 100
}

/**
 * 3M 롤(bp) — 오늘 커브에서 `yield(T) − yield(T − 0.25)`.
 * `years`/`levels` 는 같은 길이의 마디(연수 · %)이고 못 잰 마디는 `null`.
 */
export function roll3M(
  years: readonly number[],
  levels: readonly (number | null)[],
  tenorYears: number,
): number | null {
  if (!Number.isFinite(tenorYears) || tenorYears <= QUARTER_OF_YEAR) return null
  const now = interpLinear(years, levels, tenorYears)
  const back = interpLinear(years, levels, tenorYears - QUARTER_OF_YEAR)
  if (now == null || back == null) return null
  return (now - back) * 100
}

/** 캐리와 롤의 합. 한쪽이 없으면 **전체가 없다** — 반쪽 C+R 은 C+R 이 아니다. */
export function carryRoll(carryBp: number | null, rollBp: number | null): number | null {
  if (carryBp == null || rollBp == null) return null
  return carryBp + rollBp
}

/**
 * 가중 조합 — 스프레드(+1, −1)·플라이(+2, −1, −1). **수준의 가중치와 같아야 한다**(명세).
 * 다리 하나라도 못 재면 `null`.
 */
export function combineCR(
  legs: readonly { weight: number; cr: number | null }[],
): number | null {
  if (legs.length === 0) return null
  let s = 0
  for (const l of legs) {
    if (l.cr == null || !Number.isFinite(l.cr)) return null
    s += l.weight * l.cr
  }
  return s
}

/**
 * C+R ÷ σ_3M. σ 가 없거나 0 이면 `null`(0 으로 나눠 무한대를 그리지 않는다).
 *
 * ★★★ `levelToBp` — 이력의 단위가 **%** 면 100 을 줘라. C+R 은 bp 인데 σ 를 % 로 재면
 *   비율이 100 배로 뜬다. 2026-11-12 에 금리 탭에서 **+106** 같은 수가 섰고 눈으로 잡았다
 *   (스프레드 이력은 이미 bp 라 1). 단위를 맞추는 것은 부르는 쪽의 일이고, 여기 적어 둔다.
 */
export function crOverSigma(
  crBp: number | null,
  history: readonly (number | null | undefined)[],
  levelToBp = 1,
): number | null {
  if (crBp == null) return null
  const s = sigma3M(history)
  if (s == null || !(s > 0)) return null
  return crBp / (s * levelToBp)
}
