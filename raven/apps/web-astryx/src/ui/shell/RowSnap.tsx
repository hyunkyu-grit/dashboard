'use client'

import {useEffect} from 'react'

/* **반 줄을 없앤다** — 구르는 패널의 키를 «줄 경계»에 맞춘다 [OWNER 2026-11-20].
 *
 * 「No half rows: each scrolling panel's height snaps to a whole number of rows;
 *  header + rows end on a row boundary.」
 *
 * ── 왜 자바스크립트인가 ─────────────────────────────────────────────────────
 * 패널 키는 **열이 나눠 준 것**(`StackItem size="fill"` = flex)이라 서버도 CSS 도 그 수를
 * 모른다. 줄 높이(33px)로 나눠떨어질 까닭이 없으니 밑변이 줄 가운데를 지난다 —
 * 실측 2026-11-20 1920: `Fixed Income` 30px · `Credit` 26 · `Currency` 27 · `Commodities` 27.
 * 반 줄은 「그 줄이 더 있다」는 신호도 아니고 읽을 수도 없는 자리다.
 *
 * ── ★★★ 한 칸씩 고치면 **안 끝난다** (실측 2026-11-20) ──────────────────────
 * 첫 판은 칸마다 «풀고–재고–박고»를 돌았다. 그런데 뒤 칸을 푸는 순간 그 칸의 요구가
 * 늘어 **앞서 박아 둔 칸의 몫이 줄어든다** — `Curve and Fly` 가 405px 로 박힌 채 상자는
 * 381px 이 되어 **같은 줄이 다시 반 줄**이 됐다(세 바퀴를 돌려도 그대로였다).
 * ⇒ 세 걸음으로 **갈라서** 한 번에 끝낸다:
 *     ① 전부 푼다(「다 보여라」 칸은 **키운다**) ② 그 상태에서 **전부 잰다** ③ 한꺼번에 박는다.
 *   박으면 요구가 **줄기만** 하므로 남은 칸의 몫은 **늘기만 한다** — 늘어도 제 뚜껑(줄 경계)에서
 *   멈추니 반 줄이 다시 생길 수 없다. 한 바퀴로 끝난다.
 *
 * ── ★ 서체가 늦게 온다 ──────────────────────────────────────────────────────
 * 첫 판에서 잰 줄 높이는 **대체 서체**의 것이다. Figtree 가 swap 되면 줄이 커져 한 줄씩
 * 어긋나므로 `document.fonts.ready` 뒤에 **한 번 더** 돈다.
 *
 * ⚠ 이 부품은 **아무것도 안 그린다.** 자리는 화면 한 곳(`home/now`)이고, 다른 화면에 쓰려면
 *   그 화면에서 같이 재 보고 켜라 — 창이 안 구르는 것이 먼저다.
 */

/** 한 줄의 밑변 중 **상자 안에 드는 가장 아래**(상자 위쪽에서부터의 거리). */
function lastBoundary(box: HTMLElement, avail: number): number {
  const top = box.getBoundingClientRect().top - box.scrollTop
  let best = 0
  for (const tr of Array.from(box.querySelectorAll('tr'))) {
    const b = tr.getBoundingClientRect().bottom - top
    if (b <= avail + 0.5 && b > best) best = b
  }
  return best
}

export function RowSnap() {
  useEffect(() => {
    const run = () => {
      const boxes = Array.from(document.querySelectorAll<HTMLElement>('[data-panel-body]'))

      //   ① 전부 푼다 — 「다 보여라」 칸은 내용만큼 **키운다**(그 요구를 ②가 같이 본다).
      for (const b of boxes) {
        b.style.maxHeight = ''
        if (b.dataset.panelRows === 'all') {
          /*  **조건 없이** 박는다. 「지금 모자라면」으로 재면 그때의 몫에 따라 켜지고 꺼져서
              뒤에 다른 칸을 깎은 뒤에는 이미 늦는다(실측 1440: 조건판이 안 켜져 반 줄이 남았다). */
          b.style.minHeight = ''
          b.style.minHeight = `${Math.ceil(b.scrollHeight)}px`
        }
      }

      //   ② 그 상태에서 전부 잰다(아직 아무것도 안 박는다).
      const caps = boxes.map((b) => {
        /*  「다 보여라」 칸도 **열이 모자라면** 줄 경계로 맞춘다 — 못 키운 자리에서 반 줄로
            남기지 않는다(그때는 몇 줄이 안 보이고, 그 사실은 보고서가 적는다). */
        const avail = b.clientHeight
        if (b.scrollHeight <= avail + 1) return 0
        const best = lastBoundary(b, avail)
        //   줄이 하나도 안 들어가면 그대로 둔다(못 맞추는 것이지 자르는 것이 아니다).
        //   ⚠ **올림**이다 — 내림하면 줄 밑변이 0.5px 밖으로 나가 다시 반 줄이 된다.
        return best > 0 && avail - best > 1 ? Math.ceil(best) : 0
      })

      /*  ③ 한꺼번에 박고, **그 상자가 구르게** 한다.
       *
       *  ★★★ 몸통의 `overflow-y` 는 **`visible`** 이다(실측 2026-11-20) — 키만 박으면
       *    내용이 **상자 밖으로 그대로 그려지고** 카드가 제 가장자리에서 자른다. 그래서
       *    눈에는 반 줄이 그대로 남았다(`FI Factor` 셋째 줄이 띠로 비쳤다).
       *  ⇒ 박은 상자는 `auto` 로 바꾼다. 잘린 자리에서 **정확히** 끝나고, 못 보는 줄은
       *    **상자 안에서 굴러** 닿을 수 있다(오너 결정 2026-11-03 「상자 안 스크롤 유지」).
       *    ⚠ `Credit`·`Currency`·`Commodities` 는 바깥에도 구르는 조상이 없어서 **숨은 줄에
       *      닿을 길이 아예 없었다** — 이 줄이 그것도 같이 고친다. */
      boxes.forEach((b, i) => {
        if (caps[i]) {
          b.style.maxHeight = `${caps[i]}px`
          b.style.overflowY = 'auto'
          /*  ⚠ 세로 막대가 서면 **상자 폭이 그만큼 줄어** 표가 가로로 넘친다(실측 2026-11-20:
              `Curve and Fly` 가 +12px). 얇은 막대로 그 몫을 반으로 줄인다 — 막대를 아예
              없애면(0px) 구를 수 있다는 **표시가 사라진다**. */
          b.style.scrollbarWidth = 'thin'
          //   자리를 **늘 비워 둔다** — 막대가 섰다 앉았다 하면 표가 그때마다 다시 잡힌다.
          b.style.scrollbarGutter = 'stable'
        } else {
          b.style.overflowY = ''
          b.style.scrollbarWidth = ''
          b.style.scrollbarGutter = ''
        }
      })
    }

    const id = requestAnimationFrame(run)
    document.fonts?.ready.then(run)
    window.addEventListener('resize', run)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('resize', run)
    }
  }, [])
  return null
}
