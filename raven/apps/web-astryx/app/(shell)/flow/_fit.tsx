'use client'

import {Text} from '@astryxdesign/core/Text'
import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react'

/* **안쪽 스크롤러를 없앤다 — 들어가는 만큼만 그린다** [OWNER 2026-11-23].
 *
 * 2026-11-03 의 「상자 안 스크롤 유지」가 **뒤집혔다**: 이제 어떤 꼴의 안쪽 스크롤도 없고,
 * 반 줄도 없고, 빈 흰 자리도 없다. 홈이 먼저 간 길과 같다(`home/now/_fit.ts` · `ddb6838`) —
 * 못 그린 줄은 **「외 N」** 한 줄이 수로 말한다.
 *
 * ── 홈과 왜 다른 자를 쓰나 ─────────────────────────────────────────────────
 * 저쪽은 **한 열에 패널 여럿**을 놓고 키를 나눠야 해서 「멈출 수 있는 키 목록」과 열 단위
 * 배분이 필요했다(구역 줄이 자료 줄보다 커서 곱이 안 맞는다). FLOW 의 두 판은
 * **줄 높이가 고르고 판이 하나씩**이라, 넘친 픽셀을 줄 높이로 나누면 끝난다.
 * ⇒ 같은 규율, 훨씬 작은 자.
 *
 * ★★★ **「외 N」은 제목 줄로 간다** — 높이를 **한 픽셀도** 안 쓴다(홈은 몸통에 한 줄을
 *   뒀고 그래서 `moreH` 를 미리 떼야 했다). 그 자리가 `Panel` 의 `actions` 다.
 * ★★★ **줄을 떼는 차례는 「지금 줄이 가장 많은 묶음」**이다(홈과 같은 규칙) — 열짜리의
 *   한 줄이 셋짜리의 한 줄보다 덜 아프다. 묶음을 0 으로 비우지 않는다.
 *   ⇒ 순위를 **새로 짓지 않는다**. 묶음 안 차례는 그대로이고 꼬리만 짧아진다.
 * ⚠ 창이 바뀌면 **다시 센다**(`ResizeObserver`) — 1920 에서는 더 그린다.
 */

/** 한 묶음이 그릴 줄 수. `sizes` 와 같은 길이. */
export type Budget = {
  keep: number[]
  hidden: number
  /** 몸통 맨 바깥에 단다 — 이 자가 패널 몸통을 찾아 올라간다. */
  ref: (el: HTMLDivElement | null) => void
}

/** 자가 재는 줄에 달 표식. 줄 높이를 이 중 **첫 줄**에서 읽는다. */
export const FIT_ROW = 'data-fitrow'

/** 돌고 도는 것을 막는다 — 재고·떼고·다시 재는 바퀴의 상한. */
const MAX_PASS = 8
/** 되돌릴 때 **남겨 두는 자리**. 「4px 은 남겨라」는 요구에 반올림 몫을 더해 6 으로 둔다.
 *  ⚠ **떼는 쪽은 0 이다** — 2px 넘침을 봐주면 그 2px 이 반 줄의 시작이다. */
const ROOM = 6

export function useRowBudget(sizes: readonly number[]): Budget {
  const host = useRef<HTMLDivElement | null>(null)
  const pass = useRef(0)
  const [keep, setKeep] = useState<number[]>(() => [...sizes])
  const key = sizes.join(',')

  //   묶음 크기가 바뀌면(보기를 갈면) 처음부터 다시 센다.
  useEffect(() => {
    pass.current = 0
    setKeep([...sizes])
  }, [key])

  const measure = useCallback(() => {
    const el = host.current
    if (!el) return
    const body = el.closest('[data-panel-body]')
    if (!(body instanceof HTMLElement)) return
    const row = el.querySelector(`[${FIT_ROW}]`)
    const rowH = row instanceof HTMLElement ? row.offsetHeight : 0
    if (rowH <= 0) return
    /*  넘침과 여유를 **같은 두 수**에서 뽑는다 — 앞 판은 하나를 `scrollHeight` 로, 하나를
        `getBoundingClientRect()` 로 재서 둘이 1~2px 어긋났고 **2px 넘친 자리에 갇혔다**
        (실측 2026-11-23 `flow.frgn` 1440: blank −2 · inner 2). 둘 다 레이아웃 키다. */
    const box = body.clientHeight
    const content = el.scrollHeight
    const over = content - box
    const slack = box - content
    //   한 줄 + **여유 6px** 이 남아야 되돌린다. 딱 맞게 되돌리면 반올림이 넘침이 된다.
    if (over <= 0 && slack < rowH + ROOM) return
    if (pass.current >= MAX_PASS) return
    pass.current += 1
    setKeep((cur) => {
      const next = [...cur]
      if (over > 0) {
        let drop = Math.ceil(over / rowH)
        while (drop > 0) {
          //   가장 긴 묶음에서 한 줄씩. 하나 남으면 더 안 뗀다(빈 묶음을 만들지 않는다).
          let i = -1
          for (let k = 0; k < next.length; k++) {
            if ((next[k] as number) > 1 && (i < 0 || (next[k] as number) > (next[i] as number))) i = k
          }
          if (i < 0) break
          next[i] = (next[i] as number) - 1
          drop -= 1
        }
      } else {
        //   되돌리는 차례는 **뗀 차례의 거꾸로** — 가장 많이 뗀 묶음부터 한 줄씩.
        let add = Math.floor((slack - ROOM) / rowH)
        while (add > 0) {
          let i = -1
          for (let k = 0; k < next.length; k++) {
            const room = (sizes[k] as number) - (next[k] as number)
            const best = i < 0 ? -1 : (sizes[i] as number) - (next[i] as number)
            if (room > 0 && room > best) i = k
          }
          if (i < 0) break
          next[i] = (next[i] as number) + 1
          add -= 1
        }
      }
      return next.some((v, i) => v !== cur[i]) ? next : cur
    })
  }, [key])

  useLayoutEffect(measure)

  //   창이 커지면 **더 그린다** — 다시 가득 채우고 재 보게 한다.
  useEffect(() => {
    const el = host.current
    const body = el?.closest('[data-panel-body]')
    if (!(body instanceof HTMLElement) || typeof ResizeObserver === 'undefined') return
    let h = body.clientHeight
    const ro = new ResizeObserver(() => {
      if (Math.abs(body.clientHeight - h) < 4) return
      h = body.clientHeight
      pass.current = 0
      setKeep([...sizes])
    })
    ro.observe(body)
    return () => ro.disconnect()
    }, [key])

  const total = sizes.reduce((a, b) => a + b, 0)
  const shown = keep.reduce((a, b) => a + b, 0)
  return {keep, hidden: Math.max(0, total - shown), ref: (el) => {host.current = el}}
}


/* ── 모니터 판 — 줄 수에서 키를 짓는다 ───────────────────────────────────── */

/* ── 모니터 판 — **잰 상자 키**에서 줄 수를 낸다 ────────────────────────── */

/** 표 줄 하나의 키(`--row-body`). 실측 2026-11-23: 여섯 줄에 179px. */
export const ROW_H = 30
/**
 * 표 테두리 — 묶음 머리 37 + 열 머리 30 + 판 머리 52 + 카드 여백 12 **+ 실측 여유 7**.
 * 실측으로 **세 번** 맞았다: 여섯 줄 → 311(잰 값 312) · 일곱 줄 → 341 · 열둘 → 491.
 */
export const MON_CHROME = 131
/**
 * 아래 줄에 **반드시 남기는 키**. 실측 2026-11-23: 184px 에서 단축 그림이 58px,
 * 순위가 30px 굴렀다 — 300 이면 셋 다 안 구른다.
 */
export const LOWER_MIN = 300
/** 위·아래 줄 사이 고랑(`VStack gap={2}`). */
export const ROW_GAP = 8
/** 상자를 아직 못 쟀을 때의 줄 수 — **좁은 쪽**이 기본이다(넘치는 쪽보다 낫다). */
export const MON_CAP_UNKNOWN = 6

/** 묶음 머리 한 줄의 키 — 떼는 자리와 더하는 자리가 **같은 수**를 써야 한다(아래 ⚠). */
export const GROUP_HEAD_H = 37

/**
 * ★★★ **두 화면이 같이 쓰는 한 규칙** — 줄 몇 개를 그리나 [OWNER 2026-12-02 5].
 *
 * > 「keep 'left panel to viewport bottom' and 'same row height on both tables'.
 * >  Give up 'no blank' … **Remove the row-count-based panel height so both screens share
 * >  one height rule.**」
 *
 * ★★★ **판 키를 더 이상 안 돌려준다.** 앞 판의 `fullFit`·`monitorFit` 은 `h = 테두리 +
 *   줄키 × 줄수` 를 같이 줬고, 그 수가 판을 **줄 수에 맞춰** 세웠다 — 그래서 줄이 여덟인
 *   수급은 화면 절반에서 끝나고 줄이 열셋인 보유·대차는 거의 다 찼다(**같은 코드가 자료
 *   때문에 다른 화면**이 됐다). 두 화면은 `StackItem size="fill"` 로 **바닥까지** 서고,
 *   이 자는 **안쪽 스크롤을 막는 줄 수**만 센다. `h` 를 지운 것이 그 결정의 코드 쪽이다.
 *   ⇒ 짧은 표는 판 **안** 아래가 빈다. 승인 목업이 그렇게 그렸고 오너가 그것을 골랐다.
 *
 * ★★★ **`chrome` 을 받는 까닭 — 한쪽은 상수이고 한쪽은 «잰 수»다.**
 *   수급의 판 머리는 하나지만 보유·대차는 **한 판을 보기 넷이 나눠 써서** 머리가 접혀
 *   54 / 80 / 107 로 갈린다(실측). 상수로 박으면 그 차가 **안쪽 스크롤**이 된다.
 *   ⇒ 규칙은 하나로 두고 **테두리만 부르는 쪽이 준다**. 두 화면이 각자 제 셈을 적던 것이
 *     이 자가 생긴 까닭이다.
 * ⚠ **떼는 자리와 더하는 자리가 같아야 한다** — 2026-12-01 에 여기서 7px 이 샜다(묶음
 *   머리를 하나만 떼고 판 키에 둘을 더했다). 그래서 `GROUP_HEAD_H` 가 상수 하나다.
 * ⚠ 줄 키를 **받는다** — 줄 키는 이제 두 화면이 `ROW_H` 하나지만, 받는 꼴을 남겨 두면
 *   한쪽이 달라지는 날 이 자가 조용히 틀리지 않는다.
 */
export function rowCap(opts: {
  total: number
  avail: number | null
  /** 잰 테두리(판 머리 + 열 머리 + 여백). 수급은 `MON_CHROME`, 보유·대차는 **잰 수**다. */
  chrome: number
  rowH?: number
  /** 이 보기가 세울 수 있는 묶음 머리 수. */
  groupHeads?: number
}) {
  const {total, avail, chrome, rowH = ROW_H, groupHeads = 0} = opts
  const room = avail == null ? null : avail - chrome - GROUP_HEAD_H * groupHeads
  const fits = room == null ? MON_CAP_UNKNOWN : Math.floor(room / rowH)
  const cap = Math.max(1, Math.min(total, fits))
  return {cap, hidden: Math.max(0, total - cap)}
}

/**
 * 수급의 입구 — `rowCap` 에 **이 화면의 테두리 상수**를 먹인다.
 *
 * ★ 왜 상수인가: 이 화면의 왼쪽 열에는 판이 **하나뿐**이고 머리가 접히지 않는다
 *   (승인 목업이 왼쪽을 판 하나로 그렸고 그림은 오른쪽 열로 갔다).
 * ⛔ 앞 판의 `monitorFit` 은 **지웠다** — 같은 열 아래 그림을 위해 `LOWER_MIN`(300) 을
 *   떼던 자인데, 목업이 그림을 오른쪽으로 옮긴 뒤로 **부르는 쪽이 하나도 없었다**
 *   (실측 2026-12-02: 주석에서만 이름이 불렸다). 쓰면 왼쪽 표가 300px 만큼 줄을 덜 그린다.
 */
export function fullFit(total: number, avail: number | null, rowH: number = ROW_H) {
  return rowCap({total, avail, chrome: MON_CHROME, rowH})
}

/** 열 머리(30) + 카드 여백(12) + 실측 여유(13) — `MON_CHROME` 에서 **판 머리와 묶음
 *  머리를 뺀** 나머지다. 판 머리를 재서 쓸 때 이 수에 더한다. */
export const TABLE_CHROME = 55

/* ── 두 화면이 **같이 쓰는** 수 [lane-c · 2026-12-02] ─────────────────────── */

/**
 * 왼쪽 레일의 폭 — **`flow/recap` 과 `flow/holdings` 가 같은 수를 쓴다.**
 *
 * ★★★ 왜 상수인가: 두 화면은 승인 목업에서 **같은 골격**이다(SUMMARY.md 「FLOW.dc.html and
 *   FLOW_Holdings.dc.html are near-identical skeletons」 — 둘 다 왼쪽 1033 · 오른쪽 826).
 *   그런데 코드는 각자 `denseWidth(…) + RAIL_PAD` 로 **제 표에서** 폭을 냈고 실측에서
 *   **914 ↔ 658** 로 갈렸다 — 탭을 오가면 왼쪽 판이 눈앞에서 256px 씩 움직인다.
 *   ⇒ 한 쌍은 한 폭이다. [OWNER 아침 브리프] 「같은 종류의 요소는 모든 화면에서 같은
 *     부품 · 같은 스타일」이 이 자리에서는 **폭**이다.
 * ★ 수는 **넓은 쪽이 요구하는 만큼**이다 — 수급의 `Investor Monitor` 가 `denseWidth` 로
 *   **854px**(열 여섯 680 + 이름 136 + 체크 36 + 테두리 2)이고 거기에 여유 62 를 더했다.
 *   여유가 필요한 까닭은 셈한 폭과 **그려진 폭이 다르기 때문**이다(실측 2026-11-30:
 *   셈 510 ↔ 그림 520). 관문 `check_wrap` 은 8px 슬랙을 본다.
 * ⚠ **목업의 1033 을 베끼지 않았다** — 그 수는 1920 의 수이고 우리 표는 열 수가 다르다
 *   (`OWNER_RULES` §0 「목업이 안 그린 창의 수를 목업의 수로 쓰지 않는다」).
 * ⚠ 보유 쪽 표는 가장 넓은 보기(대차)가 이보다 좁다 ⇒ 판 안 오른쪽에 **빈 자리**가 남는다.
 *   그것은 **열 사이의 빈 틈**이 아니라 **판의 슬랙**이다(열은 전부 잰 폭 그대로다).
 *   `OWNER_RULES` §1 「빈 자리를 낭비하지 않는다」와 「한 쌍은 한 폭」이 부딪치는 자리이고,
 *   오늘의 지시(한 폭)가 **더 늦다** ⇒ 한 폭을 고르고 이 글을 남긴다.
 * ★ 이 수가 표보다 좁아지면 표가 **가로로 구른다**(금지) ⇒
 *   `apps/web/guards/flow-pair.test.ts` 가 `denseWidth` 를 **직접 불러** 대사한다.
 */
export const RAIL_W = 916

/** 점 플롯 한 줄의 키. 실측(`conform(flow)` 2026-12-01): 칸당 **28·35px 이면 recharts 가
 *  y 눈금을 조용히 버리고**(점 여덟에 이름표 넷) **37·60px 이면 다 선다.** 그 사이에서
 *  고른다. */
export const DOT_ROW_H = 44
/** 점 플롯 판의 테두리 — 판 머리 + 카드 여백 + 가로축과 눈금 글자. */
export const DOT_CHROME = 110

/**
 * 점 플롯 판의 키 — **줄 수에서 나온다.**
 *
 * ★★★ 왜: 상자를 줄과 무관하게 못박으면 **양쪽으로 틀린다.** 줄이 적으면 점이 빈 상자에
 *   떠 있고(실측: `Share of Listed Amount` 가 **세 줄인데 400px**), 많으면 칸이 얇아져
 *   **이름표가 사라진다**(같은 날 두 번 난 결함). 줄에서 키를 지으면 둘 다 안 난다.
 * ⚠ `cap` 은 **옆 판을 굶기지 않기 위한** 천장이다 — 수급의 아래 누적 그림이 자리를
 *   받아야 한다. 420 은 `conform(flow)` 이 목업에서 가져와 **재서** 맞춘 수다.
 */
export function dotPanelH(rows: number, cap = 420): number {
  return Math.min(cap, DOT_CHROME + DOT_ROW_H * Math.max(1, rows))
}

/**
 * **판 머리의 키를 잰다** — 상수로 박을 수가 없다.
 *
 * ★★★ 왜 생겼나 [conform(flow) · 2026-12-01 실측]: `MON_CHROME` 은 판 머리를 **52** 로
 *   가정한다. 그런데 `Panel` 의 머리는 `wrap="wrap"` 이라 **좁은 열에서 접힌다** —
 *   한 판(`flow.holders`)을 보기 넷이 나눠 쓰게 하자 머리가 보기마다 달라졌다:
 *   **1920 에서 54 / 80 / 107**, **1440 에서 54 / 86 / 152**. 가정한 52 로 판 키를
 *   박으면 그 차가 그대로 **안쪽 스크롤**(실측 +29 ~ +87)이 된다.
 * ⇒ 가정하지 않고 **잰다**. 창이 바뀌면 다시 잰다.
 * ⚠ 첫 칠에서는 `null` 이다 — 부르는 쪽이 「아직 모른다」를 **넉넉한 쪽**으로 다룬다
 *   (모자라게 잡으면 그 순간 표가 구른다).
 */
export function useHeadH(): {
  headH: number | null
  ref: (el: HTMLDivElement | null) => void
} {
  const host = useRef<HTMLDivElement | null>(null)
  const [headH, setH] = useState<number | null>(null)
  const read = useCallback(() => {
    const el = host.current
    const head = el?.querySelector('[data-panel-head]')
    if (head instanceof HTMLElement) {
      //   머리 상자의 **바깥 키**다 — 판 키에서 몸통을 뺀 그 수와 같은 자리.
      const h = Math.ceil(head.getBoundingClientRect().height)
      if (h > 0) setH((cur) => (cur === h ? cur : h))
    }
  }, [])
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      host.current = el
      if (el) read()
    },
    [read],
  )
  useLayoutEffect(read)
  useEffect(() => {
    const el = host.current
    const head = el?.querySelector('[data-panel-head]')
    if (!(head instanceof HTMLElement) || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(head)
    return () => ro.disconnect()
  }, [read])
  return {headH, ref: attach}
}

/**
 * **담는 상자의 키를 잰다** — 수를 창 «폭»에서 추측하지 않는다.
 *
 * ⚠ 첫 칠에서는 `null` 이다 — 부르는 쪽이 「아직 모른다」를 좁은 쪽으로 다룬다.
 */
export function useAvail(): {
  avail: number | null
  ref: (el: HTMLDivElement | null) => void
} {
  const host = useRef<HTMLDivElement | null>(null)
  const [avail, setAvail] = useState<number | null>(null)
  const attach = useCallback((el: HTMLDivElement | null) => {
    host.current = el
    if (el) setAvail(el.clientHeight)
  }, [])
  useEffect(() => {
    const el = host.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setAvail(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return {avail, ref: attach}
}
/**
 * 「외 N」 — **안 그린 줄이 몇인가**. 제목 줄에 서므로 높이를 안 쓴다.
 * ⚠ 수를 지어내지 않는다 — 0 이면 이 글자 자체가 안 선다(홈의 `_More` 와 같은 규율).
 */
export function More({n}: {n: number}) {
  if (n <= 0) return null
  return (
    <Text type="supporting" color="secondary" hasTabularNumbers>
      {`외 ${n}`}
    </Text>
  )
}
