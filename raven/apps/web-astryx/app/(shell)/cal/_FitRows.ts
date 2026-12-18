'use client'

import {useEffect, useState} from 'react'

/* **판 몸통에 들어가는 줄 수** — 잰다. 넘치면 자르고 제목에 「N more」를 적는다.
 *
 * [OWNER 2026-11-24] 「No panel may scroll inside, in either direction … Tables that do
 * not fit show the rows that fit plus an "N more" count in the title line, with row counts
 * derived from the measured container height」.
 *
 * ★★★ **왜 재야 하나 — 창이 둘이고 높이가 다르다.** 1920×911 에서 쓸 수 있는 높이가 754,
 *   1440×810 에서 653 이다(실측 2026-11-24: 보드 위 133 · 아래 여백 24 ⇒ 창 − 157).
 *   서버는 창 크기를 모르므로 줄 수를 **서버에서 못 정한다** — 박아 두면 한쪽 창에서
 *   반드시 넘치거나 반드시 빈다.
 * ★ 첫 그림(서버가 보낸 것)은 **작은 창 기준**(`SSR_ROWS`)이다. 물이 들면 잰 값으로
 *   **늘어나기만** 한다 ⇒ 넘쳐 보였다가 줄어드는 깜빡임이 없다.
 * ⚠ `[data-panel-body]` 를 **이름으로 찾는다** — `src/ui/shell/Panel.tsx` 가 그 손잡이를
 *   달고, 이 레인은 그 파일을 안 고친다(공유 조각). 손잡이가 사라지면 줄 수가 `SSR_ROWS`
 *   에 머물고 **넘치지는 않는다**(안전한 쪽으로 떨어진다).
 */

/** 판 테(머리 + 위아래 여백). 실측 2026-11-24: 판 높이 − 몸통 높이 = 54. */
export const PANEL_CHROME = 54
/** 표 머리 한 줄. */
export const TABLE_HEAD = 30
/** 보통 줄. 입찰 이력만 34 였는데 `ClickableCard padding` 을 0 으로 내려 30 이 됐다. */
export const TABLE_ROW = 30

/**
 * 몸통에 들어가는 줄 수.
 *
 * @param panelId `data-panel-id` — 재는 자리를 찾는 열쇠
 * @param rowH    한 줄 높이(px)
 * @param ssr     물이 들기 전에 쓸 수 — **작은 창에서도 안 넘치는 수**여야 한다
 * @param headH   표 머리 높이(머리가 없으면 0)
 */
export function useFitRows(panelId: string, rowH: number, ssr: number, headH = TABLE_HEAD): number {
  const [n, setN] = useState(ssr)
  useEffect(() => {
    const body = document.querySelector(`[data-panel-id="${panelId}"] [data-panel-body]`)
    if (body == null) return
    const read = () => {
      const h = body.clientHeight - headH
      //   ★ 바닥을 1 로 둔다 — 0 줄짜리 표는 「자료 없음」과 구별이 안 된다.
      setN(Math.max(1, Math.floor(h / rowH)))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    return () => ro.disconnect()
  }, [panelId, rowH, headH])
  return n
}

/**
 * 몸통의 **키**. 표가 아니라 **격자**가 몇 줄을 세울지 정하는 데 쓴다.
 *
 * ★ `useFitRows` 와 같은 자리를 재지만 **나누지 않고 그대로** 돌려준다 — 주간 달력은
 *   「줄 수」가 아니라 「주 둘 × (날 칸 테 + 줄 키)」라는 다른 산수를 쓴다
 *   (`cal/_WeekCal.tsx::maxPerDay`). 나누는 것은 거기서 한다.
 * ⚠ 첫 그림은 **0** 이다 — 재기 전에는 `_WeekCal` 이 제 `SSR_PER_DAY` 로 떨어진다
 *   (작은 창에서도 안 넘치는 쪽).
 */
export function useBodyHeight(panelId: string): number {
  const [h, setH] = useState(0)
  useEffect(() => {
    const body = document.querySelector(`[data-panel-id="${panelId}"] [data-panel-body]`)
    if (body == null) return
    const read = () => setH(body.clientHeight)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    return () => ro.disconnect()
  }, [panelId])
  return h
}

/**
 * 몸통의 **폭**. 좁은 창에서 **꾸밈 열을 접는** 데 쓴다.
 *
 * ★★★ 1440×810 에서 「연중 공급」이 상환·순발행 열을 받아 140px 넓어지자 「입찰 이력」이
 *   616 으로 줄었고, 그 표의 열 합이 **728** 이라 오른쪽이 113px 가려졌다(실측
 *   2026-11-24). 글자를 자르거나 구르게 두는 대신 **수가 없는 열**(막대 둘)을 접는다 —
 *   같은 수가 바로 옆 칸에 글자로 서 있어서 **잃는 사실이 0** 이다.
 * ⚠ 첫 그림은 **좁은 쪽**(0)이다 — 넓으면 물이 든 뒤 펴진다. 반대로 두면 좁은 창에서
 *   한 번 가려졌다가 접힌다.
 */
export function useBodyWidth(panelId: string): number {
  const [w, setW] = useState(0)
  useEffect(() => {
    const body = document.querySelector(`[data-panel-id="${panelId}"] [data-panel-body]`)
    if (body == null) return
    const read = () => setW(body.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    return () => ro.disconnect()
  }, [panelId])
  return w
}

/**
 * 판 몸통이 **넘치면 1 씩 는다** — 부르는 쪽이 그만큼 줄을 줄인다.
 *
 * ★★★ **왜 재는 것만으로 모자란가.** 주간 달력의 줄 수는 「몸통 키 ÷ 줄 키」로 내는데
 *   그 산수는 **모든 줄이 한 줄**이라고 가정한다. 이름이 접히면 그 줄만 키가 두 배라
 *   가정이 깨지고 판이 구른다 — 실측 2026-12-02 에 `cal/moef` 의 「국고 2년물 입찰」이
 *   1051px 판 안에서 두 줄로 섰다. 폭을 넓혀 접힘을 **줄일** 수는 있어도(시각 칸을
 *   걷었다) 이름이 더 길어지면 다시 난다 ⇒ **없앨 수 있는 길은 되먹임뿐이다.**
 * ★ 수렴한다 — 줄을 줄이면 내용이 낮아지므로 몇 바퀴 안에 멈춘다. `cap` 은 **멈춤쇠**다
 *   (레이아웃이 요동치는 드문 경우에 영원히 돌지 않게).
 * ⚠ 늘지는 **않는다**. 한 번 줄인 뒤 창이 커지면 `deps` 가 바뀌어 0 에서 다시 센다 —
 *   그래야 「넘쳤다 줄었다」가 깜빡이지 않는다.
 */
export function useShrinkToFit(panelId: string, deps: string, cap = 6): number {
  const [n, setN] = useState(0)
  //   창·자료가 바뀌면 **0 에서 다시** 센다.
  useEffect(() => setN(0), [deps])
  useEffect(() => {
    const body = document.querySelector(`[data-panel-id="${panelId}"] [data-panel-body]`)
    if (body == null) return
    //   ★ 다음 칠에서 본다 — 지금 프레임의 값은 아직 줄인 뒤의 것이 아니다.
    const id = requestAnimationFrame(() => {
      if (body.scrollHeight - body.clientHeight > 1) setN((x) => (x >= cap ? x : x + 1))
    })
    return () => cancelAnimationFrame(id)
  })
  return n
}

/**
 * 보드가 쓸 수 있는 **높이**. 창 높이에서 위아래 테를 뺀 수다.
 *
 * ★ 실측 2026-11-24: 보드 맨 위가 y=133 이고 아래 여백이 24 ⇒ **창 − 157**.
 *   1920×911 에서 754 · 1440×810 에서 653 이고, 그 둘이 이 레인의 두 과녁이다.
 * ⚠ 서버는 창 크기를 모른다 ⇒ 첫 그림은 **바닥 창**(653)으로 그린다. 물이 들면 커지기만
 *   한다 — 반대로 두면 작은 창에서 한 번 넘쳤다가 줄어든다.
 */
export const BOARD_CHROME = 157
export const USABLE_MIN = 653

/** 보드가 쓸 수 있는 **폭**. 창 폭에서 좌우 여백(24×2)을 뺀다 — 실측 1920 → 1872. */
export const BOARD_PAD_X = 48
/** 바닥 창(1440)의 보드 폭. 서버가 보내는 첫 그림이 이것이다. */
export const BOARD_W_MIN = 1392

export function useUsableWidth(): number {
  const [w, setW] = useState(BOARD_W_MIN)
  useEffect(() => {
    const read = () => setW(Math.max(BOARD_W_MIN, window.innerWidth - BOARD_PAD_X))
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])
  return w
}

export function useUsableHeight(): number {
  const [h, setH] = useState(USABLE_MIN)
  useEffect(() => {
    const read = () => setH(Math.max(USABLE_MIN, window.innerHeight - BOARD_CHROME))
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])
  return h
}

/*  ⛔ **`moreTail` 은 지웠다 — 2026-11-24.** 제목에 「N more」를 **글자로** 붙이던
    함수다. [OWNER] 「No "N more" may remain as plain text」 ⇒ 안 보이는 줄이 있으면
    `_More.tsx` 의 `MoreButton` 을 판 `actions` 에 세운다. 그 단추가 전체를 창으로 연다.
    ★ 글자로 적는 것이 왜 나쁜가 — 입찰 이력이 「40 more」라 적고도 그중 **18줄은 어떤
      조작으로도 못 보는** 상태였다(실측 2026-11-24). 수만 알려 주고 길은 안 알려 준다.
    ⚠ 되살리지 마라. `guards/cal-rebuild.test.ts` 가 이 이름이 돌아오면 빨개진다. */
