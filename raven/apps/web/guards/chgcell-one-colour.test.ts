// 한 칸에 칠하는 수는 **늘 정확히 하나다** [OWNER 2026-12-01 09:43 + 12:50 + 12:55]
//
// 09:43 「if both the absolute and the % are coloured there, keep both; if only one, colour only that
//        one」 ⇒ 목업 전수 실측에서 답은 **하나**였다.
// 12:50 「exactly one quantity per cell carries the colour — the % when present, otherwise the
//        absolute; **no forced dash line**. Test both cases.」
// 12:55 「move 「% not computed」 into the cell's tooltip and the component doc」
//
// ★★★ **왜 이 자가 있나.** 09:43 의 내 조건이 「금리인가」(`!ofRate`)였고, 그래서 **금리가 아니면서
//   % 를 셈할 수 없는 칸**에서 % 줄이 맨 대시로 서고 「% 가 있다」는 이유로 절대 줄이 민무늬가 됐다 —
//   **대시만 뜨고 아무것도 안 칠해졌다.** 규칙은 맞았고 조건이 **틀린 질문**이었다. 그 구멍을 사람이
//   아니라 다른 레인의 일꾼이 찾았고, 그래서 이 불변식은 **자가 지켜야** 한다.
//
// ⚠ 이 자가 **못 보는 것**: 실제 그려진 픽셀의 색을 안 본다(DOM/StyleX 컴파일 뒤의 색은 브라우저
//   검사의 일이다). 여기서 세는 것은 **부품이 어느 줄에 색을 걸기로 하는가**라는 판단이다 —
//   `ChgCell` 의 조건식과 같은 식을 이 파일이 다시 적지 않도록 **소스에서 그 식을 읽어** 센다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.join(
  __dirname, '..', '..', 'web-astryx', 'src', 'ui', 'data', 'ChgCell.tsx',
)
const src = fs.readFileSync(SRC, 'utf8')

describe('ChgCell — 한 칸에 색은 하나', () => {
  it('ⓐ 판단이 「보일 % 가 있나」다 — 「금리인가」가 아니다', () => {
    //   09:43 의 틀린 조건(`showPct = !ofRate`)이 색을 가르는 자리에 **다시 오면** 빨개진다.
    expect(src).toContain('const hasPct = !ofRate && pctStr !== MISSING')
    //   절대 줄은 **% 줄이 서지 않을 때** 색을 받는다.
    expect(src).toContain('absText === MISSING || hasPct ? null : ink.v(')
    //   ⛔ 옛 조건이 색 판단에 남아 있으면 안 된다.
    expect(src).not.toContain('|| showPct ? null : ink.v(')
  })

  it('ⓑ % 줄은 **셈이 될 때만** 선다 — 강제 대시가 없다', () => {
    //   렌더 분기가 `hasPct` 다. `showPct`(= !ofRate) 로 돌아가면 대시가 다시 선다.
    expect(src).toContain('{hasPct ? (')
    expect(src).not.toContain('{showPct ? (')
    //   그 줄 안에서 `MISSING` 을 다시 분기하지 않는다 — 안 서는 줄에는 분기가 필요 없다.
    const pctBlock = src.slice(src.indexOf('{hasPct ? ('))
    expect(pctBlock.slice(0, 400)).not.toContain('MISSING')
  })

  it('ⓒ 「% 를 못 셈했다」가 **사라지지 않았다** — 말풍선으로 옮겼다', () => {
    expect(src).toContain('const pctMissingTip = !ofRate && pctStr === MISSING')
    //   칸에 실제로 걸려 있어야 한다. 변수만 있고 안 걸면 사실이 사라진 것이다.
    //   ⚠ 운반자는 `title` 이 **아니다** — Astryx `BaseProps` 가 전 부품에서 「footgun」 이라며
    //     뺐다. 사촌 칸 `TintCell.tsx:140` 과 **같은 꼴**로 `Tooltip` 이 진다.
    expect(src).toContain('<Tooltip content={pctMissingTip}>')
    expect(src).toContain("import {Tooltip} from '@astryxdesign/core/Tooltip'")
    expect(src).not.toContain('title={pctMissingTip}')
    //   그리고 부품 머리말이 그 이사를 적어 둬야 한다(다음 사람이 대시를 되살리지 않게).
    expect(src).toContain('«대시»가 지던 것을 «말풍선»으로 옮겼다')
  })

  it('ⓓ 색은 늘 **좋/나쁨**에서 오고 날 부호에서 오지 않는다', () => {
    //   `toneColor(abs, good)` 가 색의 유일한 출처다. `abs < 0` 같은 식이 색을 정하면 안 된다.
    const inks = src.match(/ink\.v\([^)]*\)/g) ?? []
    expect(inks.length).toBeGreaterThan(0)
    for (const call of inks) expect(call).toContain('toneColor(abs, good)')
    //   글리프만 부호를 본다(머리말의 규약: 글리프는 수를, 색은 좋/나쁨을).
    expect(src).toContain("icon={(abs ?? 0) >= 0 ? 'arrowUp' : 'arrowDown'}")
  })

  it('ⓔ 못 잰 절대값에는 방향색을 입히지 않는다', () => {
    //   `MISSING` 에 색을 입히면 **없는 판정을 지어내는 것**이다.
    expect(src).toContain('absText === MISSING || hasPct ? null')
    expect(src).toContain("color={absText === MISSING ? 'secondary' : undefined}")
  })

  it('ⓕ 동적 StyleX 의 두 덫이 그대로 막혀 있다', () => {
    //   낱개 속성이어야 한다(줄임 속성은 StyleX 가 조용히 버린다).
    expect(src).toContain('v: (c: string | null) => ({color: c})')
    //   `undefined` 가 아니라 `null` 이어야 한다(styleq 가 던진다).
    expect(src).toContain('?? null')
    expect(src).not.toMatch(/ink\.v\([^)]*\?\?\s*undefined\)/)
  })
})
