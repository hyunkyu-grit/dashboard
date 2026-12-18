import type {FitPoint} from '@/lib/calreact'

/* **서프라이즈 구간별 반응** — 승인 목업 `CAL_Week` 「Surprise Reaction - KTB 10Y」의 셈.
 *
 * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「`CAL_Week` 「Surprise Reaction - KTB 10Y」
 *   → **짓는다** — **승인된 점 플롯의 본보기**다(빈/찬 동그라미 · 말풍선 콜아웃)」
 *
 * ── 왜 회귀가 아니라 구간인가 ───────────────────────────────────────────────
 * 옛 판(`_Scatter.tsx`)은 **직선 하나**를 그렸다 — 「1σ 당 몇 bp」. 그 수는 **반응이
 * 선형이라고 가정**한다. 목업이 묻는 것은 다르다: **「세게 나온 날과 약하게 나온 날의
 * 반응이 실제로 다른가」** — 구간마다 중앙값을 세우면 선형 가정 없이 그것이 보인다.
 * (직선은 판 머리의 판정 글자로 남는다 — 두 그림이 같은 자료를 두 번 그리지 않는다.)
 *
 * ★★★ **중앙값이다, 평균이 아니다.** 반응 bp 는 꼬리가 두껍다(한 회차가 ±20bp 나는 날이
 *   있다) ⇒ 평균은 그 한 회차가 끌고 간다. 네 구간에 각 열 회차쯤이라 더 그렇다.
 *
 * ★ **띠는 사분위 범위(IQR)**다 — 목업 범례의 글자가 「사분위 범위」다. 전체 최소~최대로
 *   그리면 구간마다 띠가 화면을 가로질러 **넷이 다 똑같아 보인다**(한 회차가 폭을 정한다).
 *
 * ⚠ **이 셈은 `apps/web/lib/` 로 가야 한다**(캐논 「화면은 셈하지 않는다 — 집계는 한 곳」).
 *   지금 여기 있는 까닭은 `lib/` 가 이 일꾼의 파일이 아니기 때문이고 **통합자에게
 *   큐에 넣었다**(`docs/SHARED_QUEUE.md` 「반응 구간 셈을 lib/calreact 로」).
 */

/** 구간의 경계 — σ 단위. [OWNER 목업] 네 줄이고 끝 둘이 열려 있다. */
export const REACT_BUCKETS = [
  {id: 'le-1', label: '≤ -1σ', lo: Number.NEGATIVE_INFINITY, hi: -1},
  {id: 'm1-0', label: '-1σ ~ 0', lo: -1, hi: 0},
  {id: '0-p1', label: '0 ~ +1σ', lo: 0, hi: 1},
  {id: 'ge1', label: '≥ +1σ', lo: 1, hi: Number.POSITIVE_INFINITY},
] as const

export type ReactBucket = {
  id: string
  label: string
  /** 그 구간에 든 회차 수. 0 이면 그릴 것이 없다. */
  n: number
  /** 반응 bp 의 **중앙값** — 찬 동그라미가 서는 자리. */
  median: number | null
  /** 사분위 범위 — 회색 띠의 두 끝. */
  iqrLo: number | null
  iqrHi: number | null
  /** **직전 발표**의 반응 bp — 빈 동그라미가 서는 자리. */
  prior: number | null
  /** 직전 발표의 날짜(`YYYY-MM-DD`) — 말풍선이 「09월」을 여기서 낸다. */
  priorDate: string | null
}

/**
 * **지난 발표 한 회차** — 승인 목업 `CAL_Week` 「… - Past Releases」의 줄.
 *
 * ★ `3Y bp`·`10Y bp` 는 **두 테너의 고정 열**이다(고른 대상이 아니다) — 목업의 열 이름이
 *   그렇고, 「어느 테너가 이 지표에 반응하나」가 그 두 열의 물음이다.
 * ⚠ `actual`·`consensus` 는 **원천 글자 그대로**다(단위가 붙어 있다). 수로 바꿔 적으면
 *   지표마다 다른 단위(%, K, M)가 섞여 거짓이 된다.
 */
export type ReleaseRow = {
  id: string
  date: string
  /** `YY-MM` — 목업의 `Release` 열. */
  label: string
  actual: string | null
  consensus: string | null
  /** 수로 쓸 수 있는 실제·예상 — 막대가 쓴다. 단위가 같은 한 지표 안에서만 견준다. */
  actualNum: number | null
  consensusNum: number | null
  z: number | null
  bp3: number | null
  bp10: number | null
  /**
   * 같은 발표 기간의 **앞 vintage** — 수정된 회차에만 있다(`dedupeReleases`).
   * 화면은 **말풍선에만** 적는다. 줄은 마지막 vintage 하나다.
   */
  revised?: readonly {date: string; actual: string | null; consensus: string | null}[]
}

/**
 * 선형보간 분위. `p` 는 0~1.
 *
 * ⚠ 표본이 하나면 분위가 **그 값 하나**다(0 이 아니다). 비면 `null` — 「0 bp 움직였다」와
 *   「그 구간에 회차가 없었다」를 섞지 않는다(캐논 「0 과 아직 못 잰다를 안 섞는다」).
 */
export function quantile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null
  if (sorted.length === 1) return sorted[0]
  const i = (sorted.length - 1) * p
  const lo = Math.floor(i)
  const hi = Math.ceil(i)
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo)
}

/**
 * 회차들을 네 구간으로 갈라 중앙값 · IQR · 직전 발표를 낸다.
 *
 * ★ 구간은 **왼쪽 열림 · 오른쪽 닫힘**(`lo < z <= hi`)이다 — `z === -1` 이 첫 구간에
 *   들어가야 이름표(「≤ -1σ」)가 참이 된다. `z === 0` 은 둘째 구간이고(「-1σ ~ 0」),
 *   정확히 0 인 회차는 서프라이즈가 없었던 회차라 「0 ~ +1σ」가 아니다.
 */
export function reactBuckets(points: readonly FitPoint[]): ReactBucket[] {
  return REACT_BUCKETS.map((b) => {
    const inB = points.filter((p) => p.z > b.lo && p.z <= b.hi)
    const xs = inB.map((p) => p.reactBp).sort((a, z) => a - z)
    //   직전 발표 = 그 구간에서 **날짜가 가장 늦은** 회차. 정렬한 `xs` 에서는 못 찾는다.
    const last = inB.reduce<FitPoint | null>(
      (a, p) => (a == null || p.date > a.date ? p : a),
      null,
    )
    return {
      id: b.id,
      label: b.label,
      n: inB.length,
      median: quantile(xs, 0.5),
      iqrLo: quantile(xs, 0.25),
      iqrHi: quantile(xs, 0.75),
      prior: last?.reactBp ?? null,
      priorDate: last?.date ?? null,
    }
  })
}

/**
 * **같은 발표 기간은 한 줄이다 — 마지막 vintage 를 남기고 수정 이력은 말풍선으로.**
 *
 * [OWNER 2026-12-02] 「Dedupe PMI Past Releases by release period. `26-08` currently
 *   appears twice (47.1 with 예상 57.8, and 57.9). Keep the latest vintage and put the
 *   revision in the tooltip.」
 *
 * ★★★ **왜 두 줄이 섰나.** 꼬리표가 `YY-MM`(발표 기간)인데 열쇠는 `date`(발표일)였다 ⇒
 *   원천이 같은 달을 **두 번** 실으면(수정치) 두 줄이 **같은 꼬리표**로 선다. 막대 차트에서
 *   같은 가로축 꼬리표가 둘이면 「그 달에 두 번 발표됐다」로 읽힌다 — 아니다. 한 번
 *   발표되고 **한 번 고쳐졌다**.
 * ★ 남기는 것은 **날짜가 가장 늦은** 줄이다(마지막 vintage). 앞 vintage 는 버리지 않고
 *   `revised` 에 담아 **말풍선이 적는다** — 수정됐다는 사실 자체가 자료다.
 * ⚠ 줄 차례는 **그대로 날짜 순**이다 — 묶기가 차례를 바꾸면 막대가 뒤섞인다.
 */
export function dedupeReleases(rows: readonly ReleaseRow[]): ReleaseRow[] {
  const byPeriod = new Map<string, ReleaseRow[]>()
  for (const r of rows) {
    const xs = byPeriod.get(r.label) ?? []
    xs.push(r)
    byPeriod.set(r.label, xs)
  }
  const out: ReleaseRow[] = []
  for (const xs of byPeriod.values()) {
    const asc = [...xs].sort((a, b) => a.date.localeCompare(b.date))
    const keep = asc[asc.length - 1] as ReleaseRow
    const older = asc.slice(0, -1)
    out.push(
      older.length === 0
        ? keep
        : {
            ...keep,
            //   앞 vintage 를 **글자로** 담는다 — 수를 지어내지 않고 원천 글자 그대로다.
            revised: older.map((o) => ({
              date: o.date,
              actual: o.actual,
              consensus: o.consensus,
            })),
          },
    )
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/* ── 점 플롯이 **그리는 줄**과 말풍선이 그것을 찾는 자 ─────────────────────────
 *
 * ★★★ **왜 그림 파일이 아니라 여기 있나.** `_ReactDots.tsx` 는 `use client` 이고
 *   recharts 를 들인다 — 이 리포의 vitest 는 `environment: 'node'` 라 그 파일을
 *   **들일 수 없다**. 순수한 자(자료 꼴 + 찾는 함수)를 이 모듈에 두면 가드가
 *   **글자를 정규식으로 보는 대신 함수를 실행**한다(`plain-delta` 와 같은 손).
 */

export type ReactRow = {
  id: string
  label: string
  /** 가로축의 수 — 이 줄의 **중앙값**. */
  x: number
  /** IQR 을 중앙값에서의 **치우침 둘**로. `ErrorBar` 가 그 꼴을 받는다. */
  err: [number, number]
  text: string
  n: number
  prior: number | null
  priorDate: string | null
  iqrLo: number | null
  iqrHi: number | null
}

export function pickReactRow(
  rows: readonly ReactRow[],
  //   ⚠ recharts 가 넘기는 레코드는 **계열마다 꼴이 다르다** — 공통인 것은 `label`
  //     하나뿐이고 나머지 열쇠는 있을 수도 없을 수도 있다. 좁게 적으면 부르는 쪽이
  //     진짜 payload 를 못 넘긴다(가드가 그 자리에서 걸렸다).
  payload: readonly {payload?: {label?: string} & Record<string, unknown>}[] | undefined,
): ReactRow | null {
  //   커서가 어느 계열에 걸렸든 **이름(구간)** 은 같다 — 그것을 열쇠로 그린 줄을 찾는다.
  for (const p of payload ?? []) {
    const label = p?.payload?.label
    if (label == null) continue
    const hit = rows.find((r) => r.label === label)
    if (hit != null) return hit
  }
  return null
}
