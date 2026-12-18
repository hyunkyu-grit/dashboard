import {describe, expect, it} from 'vitest'
import {
  BOOK_COLS,
  CASE_COLS,
  DD_COLS,
  PANEL_INNER,
  PNL_MAX_MONEY_COLS,
  PNL_MONEY_COL,
  PNL_NAME_COL,
  type ColSpec,
  tableMinWidth,
  PANEL_PAD,
  reconCols,
} from './scenariobook'

/* **표가 패널을 넘지 않는가** — 브라우저 없이.
 *
 * 살아 있는 자는 `tools/check_scenario_fit.py` 이고 그쪽이 정본이다. 이 시험은 같은
 * 산식을 **커밋 때** 재서, 열을 하나 더 세우다 넘기는 것을 크롬 없이 잡는다.
 *
 * ⛔⛔ **「최소폭을 다 더하면 된다」가 틀렸다.** Astryx 는 비례 열을 **가장 쪼들리는
 *   열**에 맞춰 늘린다 — `Σ고정 + max_k(최소폭_k × Σ비중 / 비중_k)`. 2026-11-23 에
 *   내가 최소폭의 합(1,048)으로 세고 통과시켰는데 실제 표는 **1,184** 였고 패널은
 *   1,122 였다. 비중 0.4 짜리 방향 칸이 `120 × 1.4 / 0.4 = 420` 을 요구한 탓이다.
 */

describe('대사표 — **스무 칸이 주 창에 든다** (가로로 안 구른다)', () => {
  /*  ⛔⛔ 비례 열로 두니 표가 제 그릇(1,578px) 대신 **그 위 상자**(1,602px)를 재서
   *    12px 이 가로로 굴렀다(실측 2026-11-25). 열 최소를 깎아도 안 움직였고
   *    (표 최소 1,292px 는 구속이 아니었다) `max-width:100%` 도 안 먹었다.
   *    ⇒ **전부 고정 px**. 합이 곧 표 폭이라 이 자가 바로 그 수를 센다.
   *  ⬜ 1440×810(쓸 수 있는 폭 1,098px)에는 **안 든다** — 테너 열다섯을 다 세우는
   *    v2 꼴의 대가이고, v2 자신도 그 자리에 가로 스크롤바를 둔다
   *    [v1 OWNER 2026-08-12]. 1920×911 이 주 창이다 [OWNER 2026-11-24].
   */
  /** 표가 **진짜 쓸 수 있는 폭** — 패널 물받이를 뺀 것. */
  const room = (inner: number) => inner - PANEL_PAD

  it('테너 열다섯 · 1920x911 에서 **가로로 안 구른다**', () => {
    const w = tableMinWidth(reconCols(15, false))
    expect(w).toBe(1518)
    expect(w).toBeLessThanOrEqual(room(PANEL_INNER.full1920))
    //  여유가 0 이면 다음 사람이 한 칸 넓히다 모르고 넘긴다 — 얼마 남았나도 못 박는다.
    expect(room(PANEL_INNER.full1920) - w).toBeGreaterThanOrEqual(40)
  })

  it('다리 칸이 붙는 표(ASW 8테너 · FSW 1테너)도 든다', () => {
    /*  ⚠ **다리 칸과 테너 열다섯은 같이 안 선다.** 다리별 대사는 채권·선물 표에만
        오고(실측 2026-11-25 `ASW:KTB:3Y` → `recon.bond` 테너 **8** · `FSW:3Y` →
        `recon.futures` 테너 **1**), 스왑 표(테너 15)는 `legs` 를 안 싣는다. */
    for (const n of [8, 1]) {
      expect(tableMinWidth(reconCols(n, true)), `테너 ${n}`).toBeLessThanOrEqual(
        room(PANEL_INNER.full1920),
      )
    }
  })

  it('⬜ 1440x810 에서는 **넘친다** — 그것을 알고 있다는 것을 적어 둔다', () => {
    //  모르고 넘는 것과 알고 넘는 것을 가른다. 넘침이 사라지면 이 시험이 빨개지고,
    //  그때는 위 ⬜ 주석과 보고서의 1440 목록에서 이 줄을 빼야 한다.
    expect(tableMinWidth(reconCols(15, false))).toBeGreaterThan(room(PANEL_INNER.full1440))
  })
})

describe('Astryx 의 열 너비 산식', () => {
  it('고정 열만 있으면 그 합이다', () => {
    expect(tableMinWidth([{key: 'a', px: 100}, {key: 'b', px: 50}])).toBe(150)
  })

  it('가장 **쪼들리는** 비례 열이 표 전체를 정한다', () => {
    //   2026-11-23 의 그 수: 상품 p=1 min=180, 방향 p=0.4 min=120 → 420
    const got = tableMinWidth([
      {key: 'id', p: 1, min: 180},
      {key: 'direction', p: 0.4, min: 120},
    ])
    expect(got).toBe(420) // 120 × 1.4 / 0.4 — 180 + 120 = 300 이 **아니다**
  })

  it('비중이 같으면 최소폭의 합과 같다 — 그래서 돈 열은 비중을 같게 둔다', () => {
    const same = [
      {key: 'a', p: 1, min: 86},
      {key: 'b', p: 1, min: 86},
      {key: 'c', p: 1, min: 86},
    ]
    expect(tableMinWidth(same)).toBe(258)
    //   하나만 비중을 낮추면 **표 전체가** 커진다.
    const pinched = [...same, {key: 'd', p: 0.56, min: 86}]
    expect(tableMinWidth(pinched)).toBeGreaterThan(258 + 86)
  })
})

describe('SCENARIO 의 표는 1440 에서 패널을 안 넘는다', () => {
  it('북 표 (걸음 「북」, 본문 전폭)', () => {
    expect(tableMinWidth(BOOK_COLS)).toBeLessThanOrEqual(PANEL_INNER.full1440)
  })

  it('시나리오 표 (시뮬 곁칸 468)', () => {
    expect(tableMinWidth(CASE_COLS)).toBeLessThanOrEqual(PANEL_INNER.side468)
  })

  it('낙폭 구간 표 (백테스트 곁칸 420)', () => {
    expect(tableMinWidth(DD_COLS)).toBeLessThanOrEqual(PANEL_INNER.side420)
  })

  it('줄별 분해 표 — 돈 열이 **가장 많이 설 때**도 선다', () => {
    const cols: ColSpec[] = [
      PNL_NAME_COL,
      ...Array.from({length: PNL_MAX_MONEY_COLS}, (_, i) => ({
        key: `m${i}`,
        p: PNL_MONEY_COL.p,
        min: PNL_MONEY_COL.min,
      })),
    ]
    expect(tableMinWidth(cols)).toBeLessThanOrEqual(PANEL_INNER.full1440)
  })

  it('⛔ 옛 북 표(비중 0.4)는 **넘었다** — 이 시험이 그걸 잡았어야 했다', () => {
    const old: ColSpec[] = [
      {key: 'n', px: 40},
      {key: 'id', p: 1, min: 180},
      {key: 'direction', p: 0.4, min: 120},
      {key: 'eok', px: 110},
      {key: 'dv01', px: 150},
      {key: 'entry', px: 188},
      {key: 'exit', px: 188},
      {key: 'drop', px: 72},
    ]
    expect(tableMinWidth(old)).toBe(1168)
    expect(tableMinWidth(old)).toBeGreaterThan(PANEL_INNER.full1440)
  })

  it('⛔ 옛 시나리오 표는 고정 폭만으로 곁칸을 넘었다', () => {
    const old: ColSpec[] = [
      {key: 'on', px: 56},
      {key: 'label', p: 1, min: 96},
      {key: 'shockBp', px: 96},
      {key: 'spread1y', px: 72},
      {key: 'spread10y', px: 72},
      {key: 'events', px: 80},
      {key: 'edit', px: 96},
    ]
    expect(tableMinWidth(old)).toBe(568) // 실측과 같은 수
    expect(tableMinWidth(old)).toBeGreaterThan(PANEL_INNER.side468)
  })
})
