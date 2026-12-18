'use client'

import {useLayoutEffect, useRef} from 'react'
import {type FitInput, allocateColumn} from './_fit'

/* **반 줄도 없고 안쪽 스크롤러도 없다 — 홈 판** [OWNER 2026-11-23].
 *
 * 들어가는 만큼만 그리고, 못 그린 줄은 **「외 N」 한 줄**이 수로 말한다. 열 바닥은 그대로다.
 *
 * ── 두 바퀴다 ──────────────────────────────────────────────────────────────
 * ① **재는 바퀴**(`limits === null`) — 화면이 **줄을 다 그린** 상태다. 여기서 카드 테두리 ·
 *    줄 밑변 목록 · 「외 N」 한 줄의 키를 잰다. 잰 뒤 `onFit` 으로 **열마다 몇 줄인지**를 올린다.
 * ② **그리는 바퀴** — 받은 수대로 줄이 줄어 몸통이 딱 맞는다. 카드 키는 ①에서 박아 둔
 *    인라인 값 그대로다(React 가 `style.flex` 를 안 건드린다).
 * ⇒ `useLayoutEffect` 라 ①의 「다 그린」 모습은 **칠해지기 전에** 지나간다(깜빡임 없음).
 *
 * ── 왜 공유 `src/ui/shell/RowSnap` 을 안 쓰나 ───────────────────────────────
 * 그 자는 ① 제가 박은 칸에만 `overflow-y` 를 걸어 **닿을 수 없는 줄**을 만들었고
 * ② 남는 조각을 아무에게도 안 줘서 **반 줄**이 셋 남았다. 게다가 이 판은 「굴러서 닿는다」를
 * 아예 버렸다 — 그 자의 전제가 다르다. `flow/*` 두 화면은 그대로 그 자를 쓴다.
 *
 * ★★★ **줄 높이를 곱하지 않는다** — 구역 줄(`Curve`·`Fly`)이 자료 줄보다 커서 곱이 줄
 *   사이에 떨어진다(실측 2026-11-23). **실제 줄 밑변 목록**에서 고른다.
 * ⚠ 열은 **x 좌표로** 묶는다 — `Columns`(공유)에 손잡이를 더하지 않으려는 것이다.
 * ⚠ 서체가 늦게 오면 줄 높이가 바뀐다 ⇒ `document.fonts.ready` 뒤에 다시 잰다.
 */

/** 패널 하나에서 잰 것 + 그 패널이 누구인가. */
type Fit = FitInput & {id: string; card: HTMLElement; wrap: HTMLElement; body: HTMLElement}

/** 줄을 **못 떼는** 패널.
 *
 *  · `heat` — 「외 N」을 그릴 줄 모르는 표(떼면 그 줄은 닿을 길이 없다).
 *  · `fi` — [OWNER 2026-11-20] 「Fixed Income must show all KTB tenors it lists without
 *    scrolling」. 비율로 고르게 된 뒤(2026-11-23) 이 칸이 **네 줄 중 셋**으로 깎였다 —
 *    그 결정이 그것을 막는다. 이 칸은 `rowsAll` 로도 표시돼 있다. */
const NOT_LIMITABLE = new Set(['heat', 'fi'])

function measure(card: HTMLElement): Fit | null {
  const wrap = card.parentElement
  const body = card.querySelector<HTMLElement>('[data-panel-body]')
  if (!wrap || !body) return null
  const id = card.getAttribute('data-panel-id') ?? ''
  const chrome = card.offsetHeight - body.clientHeight
  const top = body.getBoundingClientRect().top - body.scrollTop
  /*  ★★★ **구역 줄(`Curve`·`Fly`)은 자료 줄이 아니다** (실측 2026-11-23).
      그 줄도 `td` 를 하나 갖고 있어서 처음엔 자료 줄로 셌고, 그래서 자가 「일곱 줄」이라
      말한 것을 표는 「자료 일곱 + 구역 둘」로 그렸다 — 몸통이 계획보다 두 줄 높아
      **안쪽 스크롤러가 그대로 남았다**(+22~28px). 구역 줄은 칸이 하나이고 **가로로 다 먹는다**
      (`colSpan > 1`)는 것으로 가른다. `stops[k]` 는 그러면 「자료 줄 k 개를 보이려면 필요한
      키」이고 그 사이의 구역 줄은 **자동으로 포함된다**. */
  const trs = [...body.querySelectorAll<HTMLElement>('tbody tr')].filter((tr) => {
    const tds = tr.querySelectorAll('td')
    if (tds.length === 0) return false
    return !(tds.length === 1 && (tds[0] as HTMLTableCellElement).colSpan > 1)
  })
  const stops: number[] = []
  if (trs.length > 0) {
    stops.push(Math.round((trs[0] as HTMLElement).getBoundingClientRect().top - top))
    for (const tr of trs) stops.push(Math.round(tr.getBoundingClientRect().bottom - top))
  }
  return {
    id,
    card,
    wrap,
    body,
    chrome,
    stops,
    need: body.scrollHeight,
    table: trs.length > 0,
    limitable: trs.length > 0 && !NOT_LIMITABLE.has(id),
  }
}

export function RowFit({
  active,
  onFit,
}: {
  /** 재는 바퀴인가(= 화면이 줄을 다 그리고 있나). */
  active: boolean
  /** 패널 id → 그릴 자료 줄 수. `null` 은 **재는 바퀴로 돌아가자**는 뜻이다. */
  onFit: (limits: Record<string, number> | null) => void
}) {
  /** 서체가 온 뒤 **한 번만** 다시 재려고 드는 깃발. */
  const refit = useRef(false)
  useLayoutEffect(() => {
    if (!active) return
    const run = () => {
      const cards = [...document.querySelectorAll<HTMLElement>('[data-panel]')]
      if (cards.length === 0) return

      /*  앞 바퀴가 박아 둔 것을 **둘 다** 푼다 — 카드 키와 **몸통 뚜껑**.
          ★★★ 뚜껑을 안 풀면 `chrome`(= 카드 − 몸통)이 **지난 바퀴의 깎인 몸통**으로 재져
            부풀고(실측 2026-11-23: 54 → 111), 자가 「자리가 모자라다」고 믿어 1920 에서도
            줄을 떼기 시작한다. 서체가 온 뒤 두 번째 바퀴에서만 나는 고장이라 첫 그림은
            멀쩡해 보였다. */
      for (const c of cards) {
        const w = c.parentElement
        if (w) w.style.flex = ''
        const b = c.querySelector<HTMLElement>('[data-panel-body]')
        if (b) b.style.maxHeight = ''
      }
      void document.body.offsetHeight

      const byCol = new Map<number, Fit[]>()
      for (const c of cards) {
        const f = measure(c)
        if (!f) continue
        const x = Math.round(c.getBoundingClientRect().x)
        const list = byCol.get(x)
        if (list) list.push(f)
        else byCol.set(x, [f])
      }

      const limits: Record<string, number> = {}
      for (const fits of byCol.values()) {
        const colEl = fits[0]?.wrap.parentElement
        if (!colEl || fits.length === 0) continue
        fits.sort((a, b) => a.card.getBoundingClientRect().y - b.card.getBoundingClientRect().y)
        const gap = Math.round(Number.parseFloat(getComputedStyle(colEl).rowGap) || 0)
        const avail = colEl.clientHeight - gap * (fits.length - 1)
        if (avail <= 0) continue
        const got = allocateColumn(fits, avail)
        for (let i = 0; i < fits.length; i++) {
          const f = fits[i] as Fit
          const g = got[i]
          if (!g) continue
          f.wrap.style.flex = `0 0 ${g.cardH}px`
          f.body.style.maxHeight = `${g.bodyH}px`
          if (f.table && f.id) limits[f.id] = g.rows
        }
      }
      onFit(limits)
    }

    run()
    /*  서체가 늦게 오면 줄 높이가 바뀐다 ⇒ **처음부터 다시** 돈다(여기서 바로 재면
        그때는 줄이 이미 잘려 있어 밑변 목록이 틀린다).
        ⚠ **딱 한 번만** — `fonts.ready` 는 이미 풀린 약속이라 그냥 걸면 「재기 → 비우기」가
          서로를 영원히 부른다(무한 바퀴). 깃발로 막는다. */
    if (!refit.current) {
      refit.current = true
      document.fonts?.ready.then(() => onFit(null))
    }
  })

  useLayoutEffect(() => {
    //   창이 바뀌면 **처음부터** 다시 — 부모가 `limits` 를 비워 재는 바퀴로 돌린다.
    const onResize = () => onFit(null)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [onFit])

  return null
}
