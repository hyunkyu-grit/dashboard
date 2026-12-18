import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {describe, expect, it} from 'vitest'

/**
 * **고른 줄은 «왼쪽 선»이다 — 바탕을 안 칠하고, 테마 토큰을 범위에서 다시 선언하지 않는다.**
 * [OWNER 2026-12-02 A.2] 「remove the scoped [aria-selected] color override … Use the
 * queue's option (b): a left border accent on the selected row, from an existing theme
 * token. Do not change the theme token shared with the calendar today cell.」
 *
 * ── 왜 이 가드가 생겼나 (2026-12-02 · 하루 안에 두 번 틀린 자리) ─────────────────
 * 아침 판(`6f1a7031`)은 `app/globals.css` 에서 `[aria-selected='true']` 범위의
 * `--color-accent-muted` 를 `#f2f2f2` 로 다시 선언해 대비 3.45 → 4.57 을 얻었다.
 * 그 수는 맞았지만 **닿는 표가 없었다**:
 *   · `aria-selected` 를 거는 자는 Astryx `useTableSelection` 이고 **소비자가 0 개**다.
 *   · 브라우저로 세니 `aria-selected` 요소는 `Selector` 의 고르개 줄뿐이고 **투명**이다.
 *   · 대비 3.45 를 실측한 표(`cal/events` 「Overseas Data」)는 그 뒤 **없어졌다**.
 * ⇒ 「없어진 결함을 고치는 코드」와 「없는 표면을 재는 게이트 칸」이 같이 남을 뻔했다.
 *   이 가드는 **두 가지**를 센다: ① 범위 토큰 재선언이 돌아오지 않는가
 *   ② 실제로 고른 줄이 있는 유일한 자리(ORDERBOOK 격자)가 **선**으로 말하는가.
 *
 * ⚠ 못 잰다 — 새로 생기는 표가 `useTableSelection` 을 들여 바탕을 다시 칠하는 경우.
 *   그때는 그 표가 이 파일에 한 줄 더해야 한다(아래 ②와 같은 꼴로).
 */

const ROOT = join(__dirname, '..', '..', '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')

/** 주석을 걷는다 — 「무엇을 왜 지웠다」고 적은 글 안의 선언을 선언으로 세면 안 된다
 *  (이 리포가 `pnpm verify` 07·08 에서 한 번 밟은 결함 부류). */
const stripCss = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ')
const stripTs = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')

describe('고른 줄 — 범위 토큰 재선언이 없다', () => {
  const css = stripCss(read('apps/web-astryx/app/globals.css'))

  it('`globals.css` 가 `--color-accent-muted` 를 다시 선언하지 않는다', () => {
    //   그 토큰은 **달력의 「오늘」 칸**도 칠한다(`cal/_WeekCal.tsx`) — 전역이든 범위든
    //   여기서 건드리면 CALENDAR 가 같이 움직인다([OWNER 7.2] 「no re-tint of other tabs」).
    expect(css).not.toMatch(/--color-accent-muted\s*:/)
  })

  it('`globals.css` 가 `[aria-selected` 범위 선언을 두지 않는다', () => {
    expect(css).not.toMatch(/\[aria-selected/)
  })
})

describe('고른 줄 — ORDERBOOK 격자는 **선**으로 말한다', () => {
  const grid = stripTs(read('apps/web-astryx/app/(shell)/orderbook/_Grid.tsx'))

  it('고른 줄에 **왼쪽 선**이 선다 (inset box-shadow)', () => {
    //   ⚠ 굵기도 **토큰**이다(`--spacing-0-5` = 2px) — 날 `2px` 는 `astryx-check` 의
    //     `raw-px` 라 관문이 막는다(2026-12-02 통합에서 실제로 빨개졌다).
    expect(grid).toMatch(
      /boxShadow:\s*on\s*\?\s*'inset var\(--spacing-0-5\) 0 0 var\(--color-accent\)'/,
    )
  })

  it('선의 굵기도 **날 px 가 아니다** — 관문의 `raw-px` 와 같은 선이다', () => {
    const m = /boxShadow:\s*on\s*\?\s*'([^']+)'/.exec(grid)
    expect(m).not.toBeNull()
    expect(m?.[1]).not.toMatch(/\d+px/)
  })

  it('고른 줄이 **바탕을 안 칠한다**', () => {
    //   앞 판: `background: on ? 'color-mix(in srgb, currentColor 7%, transparent)' : …`
    expect(grid).not.toMatch(/background:\s*on\s*\?/)
    expect(grid).toMatch(/background:\s*'transparent'/)
  })

  it('선 색이 **있는 테마 토큰**이다 — 새 hex 가 아니다', () => {
    const m = /boxShadow:\s*on\s*\?\s*'([^']+)'/.exec(grid)
    expect(m).not.toBeNull()
    expect(m?.[1]).not.toMatch(/#[0-9a-fA-F]{3,8}/)
  })
})
