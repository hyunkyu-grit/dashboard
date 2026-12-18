import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, sources, type Src } from './_source'

/**
 * **그림을 무엇으로 그리나** — 되돌아가면 빨개지는 자리.
 *
 * ── 왜 생겼나 ────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-04] 「그래프가 아직도 엄청 못생겼다」 ⇒ **ECharts 를 SVG 로.** 그 뒤
 * [OWNER 2026-11-09] 「차팅은 앞으로 **Chart by TradingView** 로 전부 교체, 이걸로 고정」 ⇒
 * 선·캔들·커브는 `lightweight-charts` 로, LWC 에 계열이 없는 넷(히트맵·트리맵·산점·쌓은
 * 막대)은 **`visx`** 로 갔다. ⇒ **ECharts 는 리포에 없다.**
 *
 * ── 이 가드가 막는 되돌아감 ─────────────────────────────────────────────────
 *   ① **ECharts 가 돌아옴** — 아래 첫 묶음. 라이브러리를 셋으로 늘리지 않는다.
 *   ② 격자가 **점선**으로 돌아오거나 잉크가 올라감(코이핀 실측 19/255).
 *   ③ 선 폭·마디 점을 **수로 적음**(앞판의 `1.25`·`1.75` 는 어느 램프에도 없었다).
 *
 * ── 못 재는 것 ───────────────────────────────────────────────────────────────
 * 「실제로 선명한가」는 그려 봐야 안다. 여기서는 **소스가 무엇을 시키는가**까지다.
 * ★ 그런데 visx 는 SVG 라 **DOM 으로 잴 수 있는 것이 늘었다** — 축 글자·색·격자·칸 수는
 *   `guards/chart-dom.test.ts` 가 그림을 떠서 **센다**. 거기가 이 파일의 짝이다.
 */

const TSX = sources(['.ts', '.tsx'])

function chartSources(): Src[] {
  return TSX.filter((s) => s.rel.startsWith('components/charts/'))
}

describe('라이브러리 — 둘뿐이다 (LWC · visx)', () => {
  /** 그림 라이브러리로 쓰면 안 되는 이름들. [OWNER 2026-11-09] 「이걸로 고정」. */
  const BANNED = [
    { mod: 'echarts', why: 'ECharts 는 2026-11-09 에 아주 떴다' },
    { mod: 'uplot', why: 'Valley 가 쓰는 것이지 우리 것이 아니다 — 라이브러리를 셋으로 늘리지 않는다' },
    { mod: 'chart.js', why: '히트맵·트리맵이 없다' },
    { mod: '@nivo/', why: '스타일이 완고해 토큰 주입이 번거롭다' },
    { mod: 'recharts', why: '고정된 두 벌 밖이다' },
  ]

  it('⛔ 쫓아낸 그림 라이브러리를 **import 하지 않는다**', () => {
    const bad: string[] = []
    for (const s of TSX) {
      /* 시험 파일은 **글자로** 그 이름을 적어야 한다(이 파일이 그 예다) — 가드가 제 금지어에
         걸리면 다음 사람은 「설명을 지워」 초록을 얻는다(`ban-list-read-as-code` 와 같은 병). */
      if (/\.test\.tsx?$/.test(s.rel)) continue
      for (const { mod, why } of BANNED) {
        const re = new RegExp(`from\\s+['"]${mod.replace(/[.*+?^$()|[\]\\]/g, '\\$&')}`, 'i')
        if (re.test(s.code)) bad.push(`${s.rel} ← ${mod} (${why})`)
      }
    }
    expect(bad, `쫓아낸 그림 라이브러리가 돌아왔다:\n${bad.join('\n')}`).toEqual([])
  })

  it('`package.json` 에도 **없다** — 안 쓰는 의존성은 다음 사람에게 허락으로 읽힌다', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
    ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }
    for (const { mod } of BANNED) {
      expect(Object.keys(all), `\`${mod}\` 가 아직 의존성에 있다`).not.toContain(mod)
    }
  })

  it('★ 두 벌이 **실제로 서 있다** — 둘 다 빠지면 이 가드가 조용히 빈다', () => {
    const lwc = TSX.filter((s) => /from\s+['"]lightweight-charts['"]/.test(s.code))
    const visx = TSX.filter((s) => /from\s+['"]@visx\//.test(s.code))
    expect(lwc.length, '`lightweight-charts` 를 쓰는 파일이 0 이다').toBeGreaterThan(0)
    expect(visx.length, '`visx` 를 쓰는 파일이 0 이다').toBeGreaterThan(0)
  })

  it('visx 는 `components/charts/` 안에서만 쓴다 — 화면이 제 그림을 또 짓지 않게', () => {
    const stray = TSX.filter(
      (s) => /from\s+['"]@visx\//.test(s.code) && !s.rel.startsWith('components/charts/'),
    ).map((s) => s.rel)
    expect(stray, `화면이 visx 를 직접 든다 — 부품은 한 벌이다: ${stray.join(' · ')}`).toEqual([])
  })
})

describe('격자 — 실선 · 코이핀 잉크', () => {
  const theme = () => (TSX.find((s) => s.rel === 'components/charts/theme.ts') as Src).code

  /* 실측(`scratchpad/gridruler.py`, 2026-11-04): 코이핀 `CURV` 가로 7줄 19.0/255 ·
     세로 12줄 18.5/255. 우리 헤어라인을 **실선**으로 그으면 21.6 이라 **더 진해진다**.
     19.0 ÷ 28.7(이론 잉크) = 0.66 — 이 창은 「취향으로 흐리게」를 막으려고 둔다. */
  const INK_LO = 0.5
  const INK_HI = 0.8

  it('`GRID_INK` 가 실측 창 안이다 — 0 으로 지우거나 1 로 되돌리면 빨개진다', () => {
    const m = /export const GRID_INK = ([\d.]+)/.exec(theme())
    expect(m, '`GRID_INK` 를 못 찾음').toBeTruthy()
    const v = Number(m?.[1])
    expect(v, `격자를 아주 지웠다(${v}) — 코이핀에는 격자가 있다`).toBeGreaterThanOrEqual(INK_LO)
    expect(v, `격자가 코이핀보다 진하다(${v})`).toBeLessThanOrEqual(INK_HI)
  })

  /* ★★★ **과녁이 옮겨졌다 — 2026-11-09.** 여기 넷은 `theme.ts` 의 **ECharts 옵션**
     (`valueAxis.gridLine` · `opacity: GRID_INK` 세 축 · `timeAxis.splitLine` · `zeroLine`)을
     글자로 보고 있었다. 그 조각들을 지웠으니 같은 단언은 **영영 빨갛거나, 건너뛰게 고쳐져
     조용히 통과한다.** 지키는 사실은 하나도 안 바뀌었다 — **격자는 실선이고 잉크는 한 수이고
     0 선만 점선이다** ⇒ 이제 **그림을 그리는 파일들**에 묻는다. */

  /** 격자를 그리는 그림들. 비면 이 가드가 조용히 비므로 **수가 아니라 이름**으로 센다. */
  const DRAWERS = [
    'components/charts/TimeSeries.tsx',
    'components/charts/Candles.tsx',
    'components/charts/CurveChart.tsx',
    'components/charts/Scatter.tsx',
    'components/charts/DivergingStack.tsx',
  ]

  it('격자를 그리는 그림이 **전부 `gridInk(t)`** 를 쓴다 — 한 자리만 고치면 빨개진다', () => {
    const bad: string[] = []
    for (const rel of DRAWERS) {
      const f = TSX.find((s) => s.rel === rel)
      expect(f, `${rel} 가 없다 — 옮겼으면 이 목록도 고쳐라`).toBeTruthy()
      if (!/gridInk\(/.test((f as Src).code)) bad.push(rel)
    }
    expect(bad, `격자 잉크를 제 손으로 셈한다 — \`gridInk(t)\` 한 자리다: ${bad.join(' · ')}`).toEqual(
      [],
    )
  })

  it('격자 잉크 **rgba 셈을 베끼지 않는다** — 두 자리에 적으면 갈린다', () => {
    const bad = chartSources()
      .filter((s) => s.rel !== 'components/charts/theme.ts')
      .filter((s) => /rgba\(/.test(s.code))
      .map((s) => s.rel)
    expect(bad, `부품이 rgba 를 손으로 짓는다 — \`gridInk(t)\`: ${bad.join(' · ')}`).toEqual([])
  })

  /** 0 선을 긋는 그림들. 꼴의 정본은 `ZERO_DASH` **하나**다 — 손으로 적으면 갈린다.
   *  ⚠ `FitChart` 는 여기 없다. 저 파일의 점선 둘은 **0 선이 아니다**(레인지 띠의 테두리와
   *    사건 표시선이고, 그 둘은 「기준」이 아니라 「구역」이다 — 브리핑 두 판의 손수 SVG
   *    예외다). 과녁을 넓게 잡아 참인 자리를 붉히는 사고가 이 리포에 세 번 났다. */
  const ZERO_LINE_DRAWERS = [
    'components/charts/Scatter.tsx',
    'components/charts/DivergingStack.tsx',
  ]

  it('0 선만 **점선**이고 꼴이 한 자리에서 온다 — 손으로 적으면 갈린다', () => {
    for (const rel of ZERO_LINE_DRAWERS) {
      const f = TSX.find((s) => s.rel === rel)
      expect(f, `${rel} 가 없다 — 옮겼으면 이 목록도 고쳐라`).toBeTruthy()
      const code = (f as Src).code
      expect(code, `${rel} 가 0 선을 안 긋는다`).toMatch(/stroke[Dd]asharray/)
      expect(code, `${rel} 가 점선 꼴을 손으로 적었다 — \`ZERO_DASH\``).toMatch(/ZERO_DASH/)
    }
  })

  it('`ZERO_DASH` 가 **1px 점·1px 틈**이다 — 코이핀 `GM` 실측', () => {
    expect(theme(), '0 선 꼴이 바뀌었다').toMatch(
      /export const ZERO_DASH: \[number, number\] = \[1, 1\]/,
    )
  })
})

describe('선 폭·마디 점 — 수를 적지 않는다', () => {
  it('선 폭에 날 수를 안 적는다 — `lineStyle.width`(옛) 와 `lineWidth`(LWC) 둘 다', () => {
    /* ⛔ 첫 판은 `width:\s*([\d.]+)` 였고 **심은 결함을 못 잡았다**(`plant.py` 11/12).
       되돌아간 꼴이 `width: s.focus ? 2 : 1.25` 였기 때문이다 — 수가 `width:` 바로
       뒤가 아니라 삼항의 **가지**에 있었다. 이 리포가 되풀이한 결함 그대로다:
       「규칙은 맞는데 가드가 그 자리를 안 본다」. ⇒ 값 **식 전체**를 떠서 거기 숫자가
       있는지 본다. 토큰(`t.stroke`·`t.strokeThin`)에는 숫자가 없다.

       ⛔⛔ **그리고 같은 자리에서 또 눈이 멀었다 — 2026-11-09.** 이 가드는
       `lineStyle: { width: … }`(ECharts 꼴)만 봤는데 그날 ECharts 를 **다 뗐다**.
       LWC 는 `lineWidth:` 를 series 옵션에 바로 쓴다 ⇒ **셀 대상이 0** 이라 조용히
       초록이었고, 그 사이 날 수가 실제로 박혀 있었다(`CurveChart` 2 ·
       `TimeSeries` `focus ? 2 : 1`). 머리에 「가드가 그 자리를 안 본다」를 **스스로
       적어 두고도** 같은 병을 반복했다.
       ⇒ 과녁을 **이름이 아니라 쓰임**으로 넓혔다 — 두 꼴을 다 본다. 라이브러리가
         또 바뀌면 **여기 한 줄을 더하는 것**이 할 일이다. */
    const bad: string[] = []
    for (const s of chartSources()) {
      //  옛 꼴 — ECharts `lineStyle: { width: … }`
      for (const m of s.code.matchAll(/lineStyle:\s*\{([^{}]*)\}/g)) {
        const w = /\bwidth:\s*([^,}]+)/.exec(m[1] ?? '')
        const expr = (w?.[1] ?? '').trim()
        if (expr && /\d/.test(expr)) bad.push(`${s.rel}: lineStyle.width ${expr}`)
      }
      //  지금 꼴 — LWC `lineWidth: …`. 삼항의 가지까지 보려고 줄 끝까지 뜬다.
      for (const m of s.code.matchAll(/\blineWidth:\s*([^,\n]+)/g)) {
        const expr = (m[1] ?? '').trim()
        if (expr && /\d/.test(expr)) bad.push(`${s.rel}: lineWidth ${expr}`)
      }
    }
    expect(bad, `선 폭을 손으로 적었다 — \`t.stroke\`/\`t.strokeThin\`: ${bad.join(' · ')}`).toEqual(
      [],
    )
  })

  it('폭 토큰을 **정본에서** 읽는다 — `globals.css` 에 그 이름이 있다', () => {
    const css = fs.readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8')
    for (const name of ['--chart-stroke', '--chart-stroke-thin', '--chart-dot']) {
      expect(css, `${name} 가 \`globals.css\` 에 없다 — 폴백만 남아 두 자리가 갈린다`).toContain(
        `${name}:`,
      )
    }
    const code = (TSX.find((s) => s.rel === 'components/charts/theme.ts') as Src).code
    for (const name of ['--chart-stroke', '--chart-stroke-thin', '--chart-dot']) {
      /* ★ 이름을 **글자 그대로** 읽어야 Tailwind v4 가 그 변수를 CSS 에 남긴다
         (계열색 다섯이 조용히 사라진 자리와 같은 함정). */
      expect(code, `${name} 를 글자로 안 읽는다 — Tailwind 가 지울 수 있다`).toContain(name)
    }
  })

  it('★ **범주축 커브에만 마디 점**이 있다 — 시계열에 점을 찍으면 선이 띠가 된다', () => {
    const curve = TSX.find((s) => s.rel === 'components/charts/CurveChart.tsx') as Src
    const time = TSX.find((s) => s.rel === 'components/charts/TimeSeries.tsx') as Src
    /* ★ 2026-11-09 — 커브가 `lightweight-charts` 로 옮겨 **조항의 글자가 바뀌었다.**
       지키는 사실은 그대로다: 커브에는 마디 점이 **있고** 크기를 손으로 안 적는다.
       LWC 에서는 `pointMarkersVisible` + `pointMarkersRadius` 가 그 자리다. */
    expect(curve.code, '커브에서 마디 점이 꺼졌다').toMatch(/pointMarkersVisible:\s*true/)
    expect(curve.code, '커브 마디 점 크기를 손으로 적었다').toMatch(/pointMarkersRadius: markerSize\(t\)/)
    /* ★ 2026-11-09 — `TimeSeries` 가 LWC 로 옮겨 글자가 바뀌었다. 지키는 사실은 같다:
       시계열에는 마디 점이 **없다**(750영업일이면 선이 띠가 된다). */
    expect(time.code, '시계열에 마디 점이 켜졌다 — 750영업일이면 선이 띠가 된다').toMatch(
      /pointMarkersVisible:\s*false/,
    )
  })
})

describe('점 라벨 — 숨기지 않고 쌓는다', () => {
  /**
   * ⛔ **아직 ECharts 에 맡긴 자리의 원장.** 비어 있는 것이 목표다.
   *
   * `Scatter` 는 이름표가 **2차원**으로 흩어진다(x 도 y 도 자유). 우리 세로줄 더미는
   * **한 세로줄 안**의 문제만 푼다 — 산점에 그대로 쓰면 x 가 다른 점의 이름표를 같은 줄로
   * 묶어 엉뚱하게 민다. 저쪽(코이핀 `mov`·`ms`)은 **상하좌우로** 밀고 우리 `moveOverlap` 은
   * 세로로만 민다(`Scatter.tsx` 머리에 같은 실측이 적혀 있다).
   * ⇒ 2026-11-04 현재 **못 고친 것**으로 남긴다. 고치려면 2차원 밀기를 지어야 한다.
   */
  const OVERLAP_LEDGER: string[] = [
    /* ✅ **비었다 — 2026-11-09.** `Scatter` 가 마지막 줄이었고 ECharts 를 뗄 때 닫혔다:
       이제 이름표 자리를 **우리가** 센다(`theme.ts::placeLabels` — 가로로 겹치는 것만 민다).
       2차원 밀기를 지어야 한다던 그 숙제가 그것이다. 지우지 않고 남기는 까닭은, 겹침을
       라이브러리에 다시 맡기는 사람이 **그 줄을 여기 적게** 하는 자리가 필요해서다. */
  ]

  it('겹침을 **라이브러리에 안 맡긴다** — 밀 자리가 없으면 조용히 숨긴다', () => {
    /* ECharts 의 `labelLayout.moveOverlap` 이 그 자리였다. visx 에도 비슷한 탈출구가 생기면
       이름을 여기 더한다 — 지키는 사실은 「숨은 수는 **없는 수**로 읽힌다」이다. */
    const uses = chartSources()
      .filter((s) => /moveOverlap|hideOverlap/.test(s.code))
      .map((s) => s.rel)
    const stray = uses.filter((r) => !OVERLAP_LEDGER.includes(r))
    expect(
      stray,
      `겹침을 라이브러리에 맡겼다 — 숨은 수는 「없는 수」로 읽힌다: ${stray.join(' · ')}`,
    ).toEqual([])
    /* 원장이 조용히 낡지 않게 되묻는다 — 고쳤으면 줄을 지워라. */
    const stale = OVERLAP_LEDGER.filter((r) => !uses.includes(r))
    expect(stale, `원장이 낡았다 — 이미 고쳤으면 줄을 지워라: ${stale.join(' · ')}`).toEqual([])
  })

  it('★ 산점 이름표는 **셈으로** 쌓는다 — `placeLabels` 를 안 부르면 빨개진다', () => {
    const sc = TSX.find((s) => s.rel === 'components/charts/Scatter.tsx') as Src
    expect(sc, '`Scatter.tsx` 를 못 찾음 — 옮겼으면 이 가드가 **조용히 빈다**').toBeTruthy()
    expect(sc.code, '산점이 이름표 자리를 안 센다 — 그러면 글자가 포개진다').toMatch(
      /placeLabels\(/,
    )
  })

  /* ⛔ **지운 시험 하나 — 2026-11-09.** 「`CurveChart` 가 점 라벨을 쌓는다」가 여기 있었다.
   *   [OWNER 2026-11-09] 「점마다 값회귀든 일단 **버리시고**」 ⇒ 커브에서 점 라벨 자체를
   *   없앴으므로 **과녁이 사라졌다.** 남겨 두면 영영 빨갛거나, 건너뛰게 고쳐져 조용히 통과한다.
   *   ★ 까닭(기록): `lightweight-charts` 로 옮긴 뒤 HTML span 을 좌표에 얹어 되살리려 했는데
   *     DOM 실측에서 `left` 는 맞고 **`top` 이 전부 0px** 이었다 — `priceToCoordinate` 가 이
   *     차트에서 모든 값에 0 을 돌려준다. 틀린 자리에 숫자를 띄우느니 안 그린다.
   *   ⚠ **2026-11-10: 더미 짓는 셈도 뗐다.** 여기 있던 「배지와 점 라벨이 같은 셈을
   *     쓴다」 시험의 과녁(`stackBadges`·`stackPointLabels`·`stackColumn`)이 **코드
   *     소비자 0** 이었다 — 점 라벨은 위 까닭으로 사라졌고 끝 배지는 LWC 가 제 손으로
   *     그린다. 「한 벌로 두라」는 규율은 살아 있고, 그 자리에 **셈이 둘 생기는 날**
   *     이 시험을 `git log` 에서 꺼내 되살려라. */
})
