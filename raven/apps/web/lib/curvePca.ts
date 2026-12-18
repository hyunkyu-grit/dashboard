/* IRS 커브 PCA 잔차 z — 스프레드 탭 「PCA z」 열(감사 2026-11-12 D4 · FIX_SPEC §4.3).
 *
 *   입력  `risk.json::swap.levels` — 테너 × 날짜 수준(%). 못 잰 칸은 `null`.
 *   창    마지막 750 영업일(테너 여덟이 **다 있는 날**만 센다 — 한 칸이라도 비면 그 날은 없다)
 *   PCA   수준의 공분산 고유분해 · 상위 3 인자(`scripts/dump_risk_factor.py::pca` 와 같은 셈이되
 *         저쪽은 **변화**를, 여기는 **수준**을 분해한다 — 재구성해야 잔차가 나오기 때문이다)
 *   잔차  실제 − (평균 + 3 인자 재구성)
 *   z     **(마지막 날 잔차 − 잔차 평균(250일)) ÷ 잔차 σ(250일)** — 평균을 뺀 제대로 된 z
 *
 * ★ 순수 모듈이다 — `node:fs` 도 네트워크도 없다. 입구는 `lib/data.ts` 하나.
 * ★ 고유분해는 Jacobi 회전이다. 8×8 대칭이라 수십 번의 sweep 으로 닫힌다 — numpy 를
 *   브라우저에 들일 수 없어서이고, 라이브러리를 더하지 않는다(몇 줄이다).
 * ⚠ z 는 「싸다/비싸다」가 아니다. 색을 입히지 않는다(CLAUDE.md 「좋/나쁨 색은 변화분에만」).
 */

export const PCA_WINDOW = 750
export const PCA_Z_WINDOW = 250
export const PCA_FACTORS = 3

/** 대칭 행렬의 고유분해(Jacobi). 고윳값 **내림차순**, `vectors[k]` 가 k 번째 고유벡터. */
export function eigSym(a: readonly (readonly number[])[]): { values: number[]; vectors: number[][] } {
  const n = a.length
  const m = a.map((r) => [...r])
  const v: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += (m[p]?.[q] ?? 0) ** 2
    if (off < 1e-22) break
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = m[p]?.[q] ?? 0
        if (Math.abs(apq) < 1e-300) continue
        const theta = ((m[q]?.[q] ?? 0) - (m[p]?.[p] ?? 0)) / (2 * apq)
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(t * t + 1)
        const s = t * c
        for (let k = 0; k < n; k++) {
          const akp = m[k]?.[p] ?? 0
          const akq = m[k]?.[q] ?? 0
          ;(m[k] as number[])[p] = c * akp - s * akq
          ;(m[k] as number[])[q] = s * akp + c * akq
        }
        for (let k = 0; k < n; k++) {
          const apk = m[p]?.[k] ?? 0
          const aqk = m[q]?.[k] ?? 0
          ;(m[p] as number[])[k] = c * apk - s * aqk
          ;(m[q] as number[])[k] = s * apk + c * aqk
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k]?.[p] ?? 0
          const vkq = v[k]?.[q] ?? 0
          ;(v[k] as number[])[p] = c * vkp - s * vkq
          ;(v[k] as number[])[q] = s * vkp + c * vkq
        }
      }
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => (m[j]?.[j] ?? 0) - (m[i]?.[i] ?? 0))
  return {
    values: order.map((i) => m[i]?.[i] ?? 0),
    vectors: order.map((i) => v.map((row) => row[i] ?? 0)),
  }
}

/* 한 테너의 **네 수와 그 z** — 전부 bp 다(수준이 % 라 ×100).
 *
 * ★★★ **`z` 는 `gapBp` 의 z 가 아니다 — `centeredBp` 의 z 다.**
 *   `z = centeredBp / sigmaBp` 이고 `centeredBp = gapBp − mu250Bp` 다.
 *   둘을 한 화면에 나란히 두면 **부호가 어긋날 수 있다**(실측 2026-11-23 · 2Y:
 *   `gapBp +0.01` 인데 `z −0.19` — `mu250Bp` 가 `+0.11` 이라서다). 「싸다」와 「비싸다」가
 *   같은 칸에서 동시에 읽히는 자리라, **말풍선이 넷을 다 적어** 어느 자인지 못 헷갈리게 한다.
 * ⚠ 그래서 `gapBp` 만 꺼내 쓰지 마라 — 얼굴의 수(`z`)와 **다른 중심**을 가진 수다. */
export type PcaZ = {
  /** 테너 순서대로의 z = `centeredBp / sigmaBp`. 못 세면 `null`(0 이 아니다). */
  z: (number | null)[]
  /** 오늘의 **적정가 대비**(3인자 재구성에서 남은 것), bp. 중심이 **0** 이다. */
  gapBp: (number | null)[]
  /** `gapBp − mu250Bp`, bp. **`z` 가 재는 바로 그 수**다. */
  centeredBp: (number | null)[]
  /** 지난 `zWindow` 영업일 `gapBp` 의 평균, bp. */
  mu250Bp: (number | null)[]
  /** 같은 창의 표본 σ, bp. */
  sigmaBp: (number | null)[]
  /** 분해에 든 날 수(테너 전부가 있는 날). */
  obs: number
  /** 상위 인자 셋의 설명력 합(%). */
  explained: number | null
}

/** % → bp. 수준이 % 라 어디서나 ×100 이다 — 이 한 자리에 적는다. */
const BP = 100

/**
 * `levels[테너][날짜]` → 테너마다 마지막 날의 잔차 z.
 * 날이 `zWindow` 보다 적으면 전부 `null` — 짧은 표본으로 σ 를 지어내지 않는다.
 */
export function pcaResidualZ(
  levels: readonly (readonly (number | null)[])[],
  window = PCA_WINDOW,
  factors = PCA_FACTORS,
  zWindow = PCA_Z_WINDOW,
): PcaZ {
  const n = levels.length
  const days = Math.max(0, ...levels.map((r) => r.length))
  const nulls = () => Array.from({ length: n }, () => null)
  const none: PcaZ = {
    z: nulls(), gapBp: nulls(), centeredBp: nulls(), mu250Bp: nulls(), sigmaBp: nulls(),
    obs: 0, explained: null,
  }
  if (n === 0 || days === 0) return none
  /* 테너 여덟이 **다 있는 날**만 — 한 칸이 빈 날을 0 으로 채우면 그 날이 가짜 요인이 된다. */
  const rows: number[][] = []
  for (let d = 0; d < days; d++) {
    const r: number[] = []
    for (let i = 0; i < n; i++) {
      const x = levels[i]?.[d]
      if (x == null || !Number.isFinite(x)) break
      r.push(x)
    }
    if (r.length === n) rows.push(r)
  }
  const x = rows.slice(-window)
  const m = x.length
  if (m < zWindow || m < n + 1) return { ...none, obs: m }

  const mean = Array.from({ length: n }, (_, i) => x.reduce((s, r) => s + (r[i] ?? 0), 0) / m)
  const c = x.map((r) => r.map((v, i) => v - (mean[i] ?? 0)))
  const cov: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => 0))
  for (const r of c)
    for (let i = 0; i < n; i++) {
      const row = cov[i] as number[]
      for (let j = i; j < n; j++) row[j] = (row[j] ?? 0) + (r[i] ?? 0) * (r[j] ?? 0)
    }
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    const v = (cov[i]?.[j] ?? 0) / (m - 1)
    ;(cov[i] as number[])[j] = v
    ;(cov[j] as number[])[i] = v
  }
  const eig = eigSym(cov)
  const total = eig.values.reduce((s, v) => s + v, 0)
  const k = Math.min(factors, n)
  const vec = eig.vectors.slice(0, k)

  /* 잔차 = 중심화한 값 − Σ_k (값·v_k) v_k. 날마다 하나의 n-벡터다. */
  const resid = c.map((r) => {
    const out = [...r]
    for (const v of vec) {
      let score = 0
      for (let i = 0; i < n; i++) score += (r[i] ?? 0) * (v[i] ?? 0)
      for (let i = 0; i < n; i++) out[i] = (out[i] ?? 0) - score * (v[i] ?? 0)
    }
    return out
  })
  const last = resid[resid.length - 1] as number[]
  const tail = resid.slice(-zWindow)
  const z: (number | null)[] = []
  const gapBp: (number | null)[] = []
  const centeredBp: (number | null)[] = []
  const mu250Bp: (number | null)[] = []
  const sigmaBp: (number | null)[] = []
  for (let i = 0; i < n; i++) {
    const xs = tail.map((r) => r[i] ?? 0)
    const mu = xs.reduce((s, v) => s + v, 0) / xs.length
    const sd = Math.sqrt(xs.reduce((s, v) => s + (v - mu) ** 2, 0) / (xs.length - 1))
    /*  ★★★ **평균을 뺀다 — 2026-11-23.** 앞 판은 `잔차 ÷ σ` 였다. 잔차는 **적합 창(750일)
        위에서만** 평균이 0 이고, z 를 재는 꼬리 250일에서는 **0 이 아니다** — 그 창에서
        한쪽으로 쏠려 있으면 쏠린 만큼이 통째로 z 에 실린다. 실측 2026-11-20: 6M 이
        −0.32 → **−0.58**, 10Y 가 0.49 → **0.74** 로 움직인다(기울기가 아니라 **이동**이다).
        ⇒ 「z」라 적었으면 z 여야 한다. 옮긴 값은 `docs/RULE_CHANGES.md` 에 적는다. */
    const x = last[i] ?? 0
    z.push(sd > 0 ? (x - mu) / sd : null)
    /*  ★ 네 수를 **같은 자리에서** 낸다 — 부르는 쪽이 제 손으로 다시 세면 중심이 갈린다. */
    gapBp.push(x * BP)
    centeredBp.push((x - mu) * BP)
    mu250Bp.push(mu * BP)
    sigmaBp.push(sd > 0 ? sd * BP : null)
  }
  return {
    z,
    gapBp,
    centeredBp,
    mu250Bp,
    sigmaBp,
    obs: m,
    explained: total > 0 ? (eig.values.slice(0, k).reduce((s, v) => s + v, 0) / total) * 100 : null,
  }
}
