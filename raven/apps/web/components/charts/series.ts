import { SERIES_COUNT } from './theme'

/* 앱 전체의 **고정 계열색 지도** — 브리핑·커브·금리·스프레드·크레딧·변동성이 **이 하나**를 쓴다.
 *
 * [OWNER 2026-11-04 명세] 「Fixed series color map in theme (UST 10Y amber, Nasdaq teal,
 * and one color each for KTB 3Y, KTB 10Y, USDKRW, KOSPI).」
 *
 * 왜 «고정»인가: 장전 판과 장마감 판에 같은 계열이 여러 그림에 선다. 색을 그림마다
 * 자리순으로 주면 **같은 것이 그림마다 다른 색**이 된다 — 그러면 범례를 매번 다시 읽어야
 * 하고, 「이 파란 선이 뭐였지」가 된다. 이름 → 색을 한 자리에 박는다.
 *
 * ★ **hex 를 여기 적지 않는다.** 값은 `app/globals.css` 의 `--color-series-1..11` 에만 산다
 *   (가드가 소스에 적힌 hex 를 잡는다). 여기는 **몇 번 칸을 쓰는지**만 고른다.
 * ★ 방향색(좋/나쁨)을 계열색으로 쓰지 않는다. 계열은 「무엇인가」고 방향색은 「우리에게
 *   좋은가」다 — 섞으면 「나스닥」이 손익 판단으로 읽힌다(`theme.ts` 의 `good`/`bad` 주석).
 *
 * 한 그림 안에서 **서로 구별되는지**가 기준이다. 실제로 짝을 짓는 자리:
 *   장전 ①  UST 2Y·10Y·30Y + 나스닥   → 9 · 4 · 1 · 7
 *   장전 ②  UST 10Y + 나스닥           → 4 · 7
 *   장마감 ① KTB 선물 3Y + 10Y         → 11 · 6   (파랑 ↔ 주황, 가장 멀다)
 *   장마감 ③ 달러원 + KOSPI            → 8 · 3    (자주 ↔ 청회색)
 */

/** 계열 이름 → `--color-series-N` 의 N. 1부터 세고 `SERIES_COUNT` 를 넘지 않는다. */
const SLOT: Record<string, number> = {
  //   명세가 색을 이름으로 못박은 둘.
  'ust-10y': 4, // amber  — `--color-series-4`
  nasdaq: 7, // teal   — `--color-series-7`
  //   나머지는 「한 그림 안에서 구별되게」가 기준이다.
  'ust-2y': 9,
  'ust-30y': 1,
  'spx': 5,
  'ktb-fut-3y': 11,
  'ktb-fut-10y': 6,
  usdkrw: 8,
  kospi: 3,
  kosdaq: 10,
  brent: 2,

  //  ── 커브 탭 — 명세 「오늘, 1주 전, 1개월 전, 1년 전 take the first four」.
  'curve-today': 1,
  'curve-1w': 2,
  'curve-1m': 3,
  'curve-1y': 4,

  //  ── 크레딧 — **코드가 열쇠다**(`lib/sectors.ts`). 일곱이 한 그림에 같이 서므로
  //     일곱이 서로 달라야 한다. 기준선 국고는 섹터와 섞이지 않게 갈색(1)으로 둔다.
  'sec-KTB': 1,
  'sec-MSB': 3,
  'sec-SPB': 6,
  'sec-KDB': 4,
  'sec-BD': 9,
  'sec-CARD': 10,
  'sec-OFB': 5,
  'sec-CB1': 8,

  //  ── 금리·스프레드·변동성 — 테너 자리로 돈다.
  //     ⚠ **색이 열한 칸인데 계열은 그보다 많다.** 국고 아홉 + IRS 아홉 + 선물 둘 = 스물.
  //     어떤 지도를 써도 겹치는 짝이 생긴다. 막는 것은 둘이다: ① 한 번에 **여덟**까지만
  //     고를 수 있고 ② 고른 것마다 **칩에 이름**이 선다. 시험은 ⓐ 한 묶음 안에서는 안 겹치고
  //     ⓑ 기본으로 켜진 것들끼리 안 겹치는 것을 본다(`guards/series-map.test.ts`).
  'ktb-6m': 1,
  'ktb-9m': 2,
  'ktb-1y': 3,
  'ktb-1.5y': 4,
  'ktb-2y': 5,
  'ktb-3y': 6,
  'ktb-5y': 7,
  'ktb-7y': 8,
  'ktb-10y': 9,
  'irs-6m': 11,
  'irs-9m': 10,
  'irs-1y': 9,
  'irs-1.5y': 8,
  'irs-2y': 7,
  'irs-3y': 3,
  'irs-5y': 2,
  'irs-7y': 1,
  'irs-10y': 5,
  /*  ⚠ **`fut-3y`·`fut-10y` 를 지웠다 (2026-11-05).** `ktb-fut-3y`·`ktb-fut-10y` 와
      **같은 칸(11·6)** 을 쓰는 죽은 중복이었다 — 쓰는 곳이 아무 데도 없었다
      (`REGISTRY_INVENTORY.md` §6 ①). 같은 것이 두 이름이면 「같은 뜻 같은 모양」을
      기계가 못 세고, 쓰기 시작하는 날 한 물건이 두 계열로 선다.
      ⇒ 지금 선물의 이름은 `ktb-fut-*` **하나**다. */

  //  ── 스프레드 — 커브·플라이·BSS·FSW.
  'sp-3s10s': 2,
  'sp-2s10s': 6,
  'sp-5s10s': 3,
  'sp-10s30s': 4,
  'sp-3s5s': 5,
  'sp-2s5s': 7,
  'sp-2s3s': 8,
  'fly-1s2s3s': 9,
  'fly-2s3s5s': 10,
  'fly-2s5s10s': 11,
  'fly-3s5s10s': 1,
  'fly-5s10s30s': 2,
  'bss-1y': 3,
  'bss-2y': 4,
  'bss-3y': 5,
  'bss-5y': 6,
  'bss-10y': 7,
  'fsw-3y': 8,
  'fsw-10y': 9,

  //  ── 변동성 — 분포 선 셋은 계열이 아니라 **참고선**이라 색을 안 쓴다(중립 토큰).
  'sigma20': 2,
  'sigma250': 6,
  //   변동성 콘(커브 명세 Tab 5) — 오늘은 σ20 과 같은 색, 최소·최대는 σ250 과 같은 색.
  'cone-today': 2,
  'cone-min': 6,
  'cone-max': 6,
}

/** 지도에 없는 이름이 오면 **던진다** — 조용히 같은 색을 두 계열에 주지 않는다. */
export function seriesColor(id: string): string {
  const n = SLOT[id]
  if (n === undefined) {
    throw new Error(
      `계열색 지도에 '${id}' 가 없다. components/charts/series.ts 의 SLOT 에 더하라 — ` +
        '자리순으로 떨어지게 두면 같은 계열이 그림마다 다른 색이 된다.',
    )
  }
  return `var(--color-series-${n})`
}

/** 지도에 적힌 이름 전부. 시험이 읽는다. */
export function seriesIds(): string[] {
  return Object.keys(SLOT)
}

/** 지도가 **칸 수 안에** 있고 **한 그림 안에서 겹치지 않는지** — 시험이 읽는다. */
export function slotOf(id: string): number | undefined {
  return SLOT[id]
}

export { SERIES_COUNT }

/** 섹터 코드의 계열색. `lib/sectors.ts` 의 코드를 그대로 받는다 —
 *  화면이 `'sec-' + code` 를 손으로 짓지 않게 한다(한 자리에서 틀리면 색이 조용히 바뀐다). */
export function sectorColor(code: string): string {
  return seriesColor(`sec-${code}`)
}
