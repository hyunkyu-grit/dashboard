/* 브리핑 전시물의 **기하** — 칸을 «늘여서» 꽉 채우는 그림의 좌표 계산.
 *
 * [OWNER 2026-11-04 명세] 「one SVG, `viewBox="0 0 100 100" preserveAspectRatio="none"`,
 * absolutely filling the plot box. Data mapped to 0-100. … **No text and no circles inside
 * the SVG.** … Zero lines aligned.」
 *
 * ── 왜 이 기법인가 ────────────────────────────────────────────────────────────
 * `preserveAspectRatio="none"` 는 가로·세로를 **다르게** 늘인다. 그래서 자료를 0~100 에
 * 얹어 두면 그림이 칸을 **정확히** 채운다 — 자바스크립트도, 크기 관찰자도, 다시 그리기도
 * 없다. 오너의 제일 큰 법(「밑에 비어서도 안 되고」)이 **계산 없이** 지켜진다.
 *
 * 그 대가가 명세의 금지 둘이다:
 *   · 글자와 원은 **같이 찌그러진다** ⇒ SVG 안에 `<text>`·`<circle>` 을 두지 않는다.
 *     축 라벨·끝값·마디 점·사건 글자는 **HTML `span`** 으로 % 자리에 얹는다.
 *   · 선 두께도 찌그러진다 ⇒ 모든 선에 `vector-effect="non-scaling-stroke"`.
 * 금지가 취향이 아니라 **기법의 필연**이다. 그래서 가드로 박는다(`stretch.test.ts`).
 *
 * ★ 분석 화면의 그림은 여전히 **ECharts SVG**(`TimeSeries.tsx`)다. 둘은 **다른 폼**이다 —
 *   저쪽은 기간 탭·십자선·여러 축·히트맵이고, 이쪽은 「칸을 꽉 채우는 작은 그림」이다.
 *   브리핑 그림을 ECharts 로 옮기거나 분석 그림을 손수 SVG 로 내려 짓지 말 것.
 *
 * ⚠ 부품(`FitChart.tsx`)에 두지 않는다 — 시험이 못 부른다. 이 리포에서 같은 자리로 세 번
 *   옮겼다(`Treemap.tsx` 끝 · `tiles.ts` 머리 · `pills.ts` 머리 · `fit.ts` 머리).
 */

/** 한 축의 아래·위. 그림의 세로 전체가 `lo`~`hi` 다. */
export type Domain = { lo: number; hi: number }

/** 0 이 그림 **아래에서** 차지하는 자리(0~1). 0 이면 영선이 바닥, 1 이면 천장. */
export type ZeroAt = number

export type Aligned = {
  /** 축마다 하나. 값이 하나도 없는 축은 `null`. */
  domains: (Domain | null)[]
  /** 축 **전부**가 공유하는 영선 자리. 명세의 「Zero lines aligned」가 이 수 하나다. */
  zeroAt: ZeroAt
}

/** 유한한 수만 남긴다. `null`·`NaN`·`Infinity` 는 「아직 못 잼」이고 0 이 아니다. */
function live(values: readonly (number | null | undefined)[]): number[] {
  const out: number[] = []
  for (const v of values) {
    if (v == null) continue
    if (!Number.isFinite(v)) continue
    out.push(v)
  }
  return out
}

/**
 * 영선이 아래에서 차지할 자리 `z` 를 고른다 — **아무것도 안 자르면서 가장 덜 버리는** 곳.
 *
 * ★★★ 첫 판은 「아래가 가장 많이 필요한 축이 정한다」(`z = max(|lo|/(|lo|+hi))`)였고
 *   **시험이 잡았다.** 한쪽으로만 움직인 축이 하나 있으면 그 축의 비가 **1**(또는 0)이
 *   되어 영선이 테두리로 밀리고, 그러면 반대쪽에 자료가 있는 축은 **갈 자리가 없어 잘린다**
 *   (실측: `[[-40,0],[0,1.5]]` 에서 둘째 축의 위가 1.5 → **1.0 으로 잘렸다**).
 *   잘린 선은 그림에서 「그 날 안 움직였다」로 읽히는 **거짓말**이다.
 *
 * 그래서 목표를 바꿔 적는다. 영선 자리 `z` 가 주어지면 축 하나가 쓸 눈금은
 *     s(z) = max(아래/z, 위/(1−z))
 * 이고(양쪽 다 들어가야 하므로 큰 쪽), 버리는 양은 `s(z) − (아래+위)` 다.
 * `아래/z` 는 볼록 감소, `위/(1−z)` 는 볼록 증가 ⇒ `s` 도, 그 **합**도 볼록이다.
 * 볼록 함수의 최솟값은 하나뿐이라 **삼분 탐색**으로 찾는다.
 *
 * ⇒ 임의 상수가 없다. 「작은 양수로 밀어 둔다」 같은 수를 안 쓴다 — 이 리포의 규칙이
 *   「까닭 없는 수는 결함」이다.
 *
 * 양 끝은 탐색하지 않고 **그대로 답**이다:
 *   · 아래쪽에 자료가 아무 축에도 없으면 `z = 0` — 영선이 바닥(전부 오른 날)
 *   · 위쪽에 자료가 아무 축에도 없으면 `z = 1` — 영선이 천장(전부 내린 날)
 */
function zeroFraction(raw: readonly (Domain | null)[]): ZeroAt {
  const live = raw.filter((d): d is Domain => d !== null)
  if (live.length === 0) return 0.5
  const anyBelow = live.some((d) => -d.lo > 0)
  const anyAbove = live.some((d) => d.hi > 0)
  if (!anyBelow) return 0
  if (!anyAbove) return 1

  const waste = (z: number): number => {
    let sum = 0
    for (const d of live) {
      sum += Math.max(-d.lo / z, d.hi / (1 - z))
    }
    return sum
  }

  //   삼분 탐색. 60번이면 폭이 (2/3)^60 ≈ 1e-11 로 줄어든다 — 0~100 좌표에서 충분하다.
  let lo = 0
  let hi = 1
  for (let k = 0; k < 60; k++) {
    const a = lo + (hi - lo) / 3
    const b = hi - (hi - lo) / 3
    if (waste(a) <= waste(b)) hi = b
    else lo = a
  }
  return (lo + hi) / 2
}

/**
 * 축 여럿의 영선을 **같은 높이**에 맞춘다.
 *
 * 왜 어려운가: 왼쪽은 bp, 오른쪽은 % 다. 둘이 제멋대로 아래·위를 잡으면 영선이 **두 개**로
 * 보이고, 그러면 「올랐나 내렸나」를 눈으로 가를 수 없다.
 *
 * 어떻게: 영선이 아래에서 차지할 자리 `z` 를 **하나** 고르고(`zeroFraction` — 아무것도
 * 안 자르면서 가장 덜 버리는 자리를 볼록 최소화로 찾는다), 축마다 눈금
 *     `s = max(|lo|/z, hi/(1−z))`  ·  `lo' = −z·s`  ·  `hi' = (1−z)·s`
 * 를 잡는다. `s` 가 **양쪽 요구의 큰 쪽**이라 양쪽 다 원래보다 넓거나 같다.
 * ★ 그래서 **절대 잘리지 않는다.** 잘림은 그림에서 「그 날 안 움직였다」로 읽히는
 *   거짓말이라, 넓히는 쪽으로만 푼다. 시험이 이 성질을 축 셋으로 지킨다.
 *
 * ⚠ 0 은 **늘 영역 안**이다(`lo ≤ 0 ≤ hi`). 변화량 그림이라 0 이 기준이고, 0 을 영역
 *   밖으로 밀면 「기준보다 위냐 아래냐」를 못 읽는다.
 */
export function alignedDomains(
  axes: readonly (readonly (number | null | undefined)[])[],
  /** 양 끝에 두는 여유. 0.08 이면 8% 를 더 넓힌다 — 끝값 배지가 테두리에 붙지 않게. */
  pad = 0.08,
): Aligned {
  const raw = axes.map((vals) => {
    const xs = live(vals)
    if (xs.length === 0) return null
    //   0 을 늘 품는다 — 변화량 그림의 기준이다.
    let lo = Math.min(0, ...xs)
    let hi = Math.max(0, ...xs)
    const span = hi - lo
    if (span === 0) return { lo: -1, hi: 1 } // 전부 0 ⇒ 영선이 가운데
    //   한쪽이 0 이면 그쪽은 **안 넓힌다** — 넓히면 0 이 테두리에서 떨어져 바닥이 빈다.
    if (lo < 0) lo -= span * pad
    if (hi > 0) hi += span * pad
    return { lo, hi }
  })

  const z = zeroFraction(raw)

  const domains = raw.map((d) => {
    if (!d) return null
    const below = -d.lo
    //   눈금 — 아래·위 중 **더 많이 필요한 쪽**이 정한다.
    const needBelow = z > 0 ? below / z : 0
    const needAbove = z < 1 ? d.hi / (1 - z) : 0
    const s = Math.max(needBelow, needAbove)
    if (!(s > 0)) return { lo: -1, hi: 1 }
    return { lo: -z * s, hi: (1 - z) * s }
  })

  return { domains, zeroAt: z }
}

/** 값 → `viewBox` 의 y(0~100). SVG 는 y 가 **아래로** 자라므로 `hi` 가 0 이다. */
export function yAt(v: number, d: Domain): number {
  const span = d.hi - d.lo
  if (span === 0) return 50
  return ((d.hi - v) / span) * 100
}

/** 몇 번째 점 → `viewBox` 의 x(0~100). 점이 하나면 가운데에 둔다. */
export function xAt(i: number, n: number): number {
  if (n <= 1) return 50
  return (i / (n - 1)) * 100
}

/** 소수 자리를 줄여 `d` 를 짧게 — 0~100 공간이라 둘째 자리면 1/10,000 이다. */
function r2(v: number): string {
  return (Math.round(v * 100) / 100).toString()
}

/**
 * 계열 하나의 `d`. **빈 구간에서 선을 끊는다** — 이어 버리면 없는 자료를 그린 것이 된다.
 *
 * ⚠ 「0 과 아직 못 잼을 섞지 않는다」의 그림판이다. `null` 을 0 으로 읽어 선을 바닥까지
 *   끌어내리면 **안 움직인 날**과 **못 받은 날**이 같은 모양이 된다.
 */
export function toPath(
  values: readonly (number | null | undefined)[],
  d: Domain,
): string {
  const n = values.length
  const out: string[] = []
  let open = false
  for (let i = 0; i < n; i++) {
    const v = values[i]
    if (v == null || !Number.isFinite(v)) {
      open = false
      continue
    }
    const cmd = open ? 'L' : 'M'
    out.push(`${cmd}${r2(xAt(i, n))} ${r2(yAt(v, d))}`)
    open = true
  }
  return out.join(' ')
}

/** 빈 구간 — 명세의 「missing span shaded」가 읽는다. x 를 % 로 돌려준다. */
export function gaps(
  values: readonly (number | null | undefined)[],
): { from: number; to: number }[] {
  const n = values.length
  const out: { from: number; to: number }[] = []
  let start = -1
  for (let i = 0; i < n; i++) {
    const v = values[i]
    const missing = v == null || !Number.isFinite(v)
    if (missing && start < 0) start = i
    if (!missing && start >= 0) {
      out.push({ from: xAt(start, n), to: xAt(i, n) })
      start = -1
    }
  }
  if (start >= 0) out.push({ from: xAt(start, n), to: 100 })
  return out
}

/**
 * 막대 그림의 x 자리 — 칸 가운데와 폭을 % 로.
 *
 * 명세의 「UST change by tenor」·「KTB 1/3/5/10Y change bars」가 쓴다. 막대는 선과 달리
 * **칸을 나눠 쓴다** — 첫·끝 막대가 테두리에 붙지 않게 반 칸씩 들여놓는다.
 */
export function barAt(i: number, n: number, fill = 0.62): { x: number; w: number; mid: number } {
  if (n <= 0) return { x: 0, w: 0, mid: 50 }
  const slot = 100 / n
  const w = slot * fill
  const mid = slot * (i + 0.5)
  return { x: mid - w / 2, w, mid }
}

/**
 * 「가장 많이 움직인 구간」 — 명세의 「Curve-bar titles are generated from the
 * largest-moving bucket; **never free text**」.
 *
 * 왜 글로 안 쓰나: 제목을 손으로 적으면 **자료가 바뀌어도 제목이 안 바뀐다.** 이 리포가
 * 네 번 앓은 병이다(「문서가 코드보다 낡으면 다음 사람이 문서를 믿는다」).
 *
 * ⚠ 전부 `null` 이면 `null` 을 돌려준다 — 「0 이 가장 많이 움직였다」로 적지 않는다.
 */
export function biggestMove(
  rows: readonly { label: string; value: number | null | undefined }[],
): { label: string; value: number } | null {
  let best: { label: string; value: number } | null = null
  for (const r of rows) {
    if (r.value == null || !Number.isFinite(r.value)) continue
    if (best === null || Math.abs(r.value) > Math.abs(best.value)) {
      best = { label: r.label, value: r.value }
    }
  }
  return best
}

/**
 * 끝값 배지가 **서로 겹치지 않게 밀어낸다.**
 *
 * [OWNER 2026-11-04 명세] 「when two chips are within 14px, offset them so they do not
 * overlap」 · 「End chips at 10Y sorted by value and pushed apart so they never overlap」.
 *
 * ★★★ **왜 % 로 미나.** 이 그림은 서버에서 그려지고 높이를 **격자가** 준다 — 그릴 때
 *   픽셀 높이를 모른다. 그래서 「14px」을 그림의 **최소 높이**(`--chart-h` = 176px)로
 *   나눈 비율로 옮긴다: 14 / 176 ≈ 8%. 그림이 더 크면 틈은 **더 벌어지므로** 14px 보다
 *   좁아지는 일이 없다. 작아질 수 없는 까닭은 패널에 `min-height` 가 박혀 있어서다.
 *
 * ★ **순서를 안 바꾼다.** 값 큰 것이 위에 있는 채로 밀어낸다 — 밀다가 순서가 뒤집히면
 *   배지와 선이 엇갈려 **어느 선의 값인지 못 읽는다.**
 *
 * 두 번 쓸어 담는다: 위에서 아래로 「앞의 것보다 최소 틈만큼 아래」, 그다음 아래에서
 * 위로 바닥(100)을 넘은 것을 되민다. 한 번만 쓸면 아래쪽이 상자 밖으로 나간다.
 *
 * @param tops  0~100 의 세로 자리. **값 순서대로** 들어온다(위에서 아래).
 * @param minGap 최소 틈(%). 기본 8 = 14px / 176px.
 * @returns 같은 길이·같은 순서의 새 자리.
 */
export function spreadLabels(tops: readonly number[], minGap = 8): number[] {
  const n = tops.length
  if (n === 0) return []
  const out = tops.map((t) => Math.min(100, Math.max(0, t)))

  //  ① 위 → 아래. 앞의 것과 최소 틈을 둔다.
  for (let i = 1; i < n; i++) {
    const want = (out[i - 1] as number) + minGap
    if ((out[i] as number) < want) out[i] = want
  }
  //  ② 아래 → 위. 바닥을 넘은 만큼을 위로 되민다.
  if ((out[n - 1] as number) > 100) {
    out[n - 1] = 100
    for (let i = n - 2; i >= 0; i--) {
      const cap = (out[i + 1] as number) - minGap
      if ((out[i] as number) > cap) out[i] = cap
    }
  }
  return out
}

/**
 * 띠(area) 경로 — 위선은 왼→오, 아래선은 **오→왼**으로 되감아 닫는다.
 *
 * ⚠ 되감지 않으면 다각형이 **X 자로 꼬인다**(아래선을 또 왼→오로 그으면 시작점과 끝점이
 *   엇갈린다). 눈으로는 「색이 반만 찼다」로 보여서 자료 문제로 읽히기 쉽다.
 * ⚠ 한쪽이라도 `null` 인 마디는 **띠를 끊는다** — 이어 그리면 못 받은 구간을 메운 것이 된다.
 */
export function toArea(
  hi: readonly (number | null)[],
  lo: readonly (number | null)[],
  d: Domain,
): string {
  const n = Math.min(hi.length, lo.length)
  const ok: number[] = []
  for (let i = 0; i < n; i++) {
    const a = hi[i]
    const b = lo[i]
    if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) continue
    ok.push(i)
  }
  if (ok.length < 2) return ''
  const up = ok.map((i, k) => `${k === 0 ? 'M' : 'L'} ${xAt(i, n)} ${yAt(hi[i] as number, d)}`)
  const down = [...ok]
    .reverse()
    .map((i) => `L ${xAt(i, n)} ${yAt(lo[i] as number, d)}`)
  return `${up.join(' ')} ${down.join(' ')} Z`
}

/**
 * **수준** 그림의 축 — 0 을 품지 않는다.
 *
 * ⚠ `alignedDomains` 는 **변화량** 그림의 것이라 0 을 늘 영역 안에 둔다. 수준(금리 3.5~4.5%)에
 *   그걸 쓰면 축이 0 까지 내려가 **곡선이 납작한 선**이 된다(실측 2026-11-04 커브 탭 —
 *   4.5%p 범위의 그림에서 실제 변동폭 1.0%p 가 세로 22% 만 썼다).
 * ⇒ 수준은 **자료의 아래·위**로 축을 잡고 양 끝에 여유만 둔다. 영선은 그리지 않는다 —
 *   0 이 영역 밖이라 그릴 자리가 없고, 있다 해도 금리 0% 는 기준이 아니다.
 *
 * 축이 둘이면(왼쪽 bp · 오른쪽 %) 각자 제 범위를 쓴다. 영선을 맞출 일이 없으므로
 * 서로를 제한하지 않는다.
 */
export function levelDomains(
  axes: readonly (readonly (number | null | undefined)[])[],
  pad = 0.08,
): Aligned {
  const domains = axes.map((vals) => {
    const xs = live(vals)
    if (xs.length === 0) return null
    const lo = Math.min(...xs)
    const hi = Math.max(...xs)
    const span = hi - lo
    //   전부 같은 값이면 위아래로 1 씩 — 0 으로 나누지 않는다.
    if (span === 0) return { lo: lo - 1, hi: hi + 1 }
    return { lo: lo - span * pad, hi: hi + span * pad }
  })
  //   `zeroAt` 은 영선 자리인데 수준 그림에는 영선이 없다. 아래(0)로 둬서
  //   혹시 그리더라도 바닥에 붙게 한다 — 가운데 떠 있으면 기준처럼 보인다.
  return { domains, zeroAt: 0 }
}
