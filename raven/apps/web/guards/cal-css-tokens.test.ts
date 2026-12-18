import fs from 'node:fs'
import { globSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, stripComments } from './_source'

/* CALENDAR — **쓰는 CSS 변수가 정의돼 있나.** 없는 `var()` 는 조용히 안 먹는다.
 *
 * ★★★ **이 리포가 네 번 밟은 덫이다.**
 *   ⒜ 2026-12-01 `conform(calendar)`: `--color-background` 가 **이 테마에 없는 이름**
 *      이었다. CSS 속성 자리에서는 선언이 **무효**가 되어 투명해지므로 판의 흰색이 비쳐
 *      「운 좋게 맞아 보였고」, 같은 토큰이 SVG `fill` 에서는 초기값으로 떨어져 **검은
 *      점**이 됐다 — 점 플롯의 「직전」 고리가 빈 고리가 아니라 검은 점이었는데
 *      **DOM 검사가 속성만 읽어 초록을 줬다**.
 *   ⒝⒞ 2026-12-02 (Lane D 가 쟀다): `--border-radius-md`(`_CardCal` → `_WeekCal` 로
 *      베껴 온 것) · `--border-radius-sm`(`bok/_Panels` 의 KPI 칸) 둘 다 **없는 이름**이다.
 *      Astryx 의 진짜 램프는 `--radius-{none,inner,element,container,full}`(4·8·12px)다
 *      ⇒ 두 자리의 모서리가 **각이었고 아무도 못 봤다**.
 *   ⒟ 같은 날 Lane D 가 처음 넣은 `--color-background-selected` 도 없는 이름이라
 *      **오늘 강조가 조용히 사라졌을** 것이다 — 이 자가 그것을 짓는 중에 잡았다.
 *
 * ⇒ 「클래스가 붙었나」도 「계산된 값이 그 값인가」도 이것을 **원리상 못 잡는다**: 앞엣것은
 *   클래스가 붙어 있고, 뒤엣것은 그 자리에 「그럴듯한 값」(투명·초기값)이 들어 있다.
 *   잡는 길은 **쓰는 이름이 정의된 이름 집합에 드나**를 묻는 것 하나다.
 *
 * ⚠ 정의는 **깔린 CSS** 에서 모은다(Astryx 패키지 + 우리 전역·테마). 토큰 이름을 이 파일에
 *   베껠 적으면 「같은 값이 두 자리」가 하나 더 생긴다.
 * ⚠ 깔린 CSS 를 못 찾으면 **건너뛰지 않고 터진다** — 조용히 건너뛰는 검사는 없는 검사보다
 *   나쁘다(`CLAUDE.md` 「초록은 아무것도 증명하지 않는다」).
 * ⬜ 과녁이 **CALENDAR 절 하나**다. 리포 전수로 넓히는 것은 다른 레인의 파일을 빨갛게
 *   만드는 일이라 통합자 몫으로 남긴다(`docs/SHARED_QUEUE` 감).
 */
const CAL = path.join(ROOT, '..', 'web-astryx', 'app', '(shell)', 'cal')

/** 깔린 CSS 에서 **정의된** 변수 이름을 모은다. */
function definedTokens(): Set<string> {
  const files = [
    ...globSync(
      path.join(
        ROOT, '..', '..', 'node_modules', '.pnpm', '@astryxdesign+core@*',
        'node_modules', '@astryxdesign', 'core', 'dist', '*.css',
      ),
    ),
    ...globSync(path.join(ROOT, '..', 'web-astryx', 'app', '*.css')),
    ...globSync(path.join(ROOT, 'theme', '*.css')),
    ...globSync(path.join(ROOT, 'app', '*.css')),
  ]
  expect(files.length, '깔린 CSS 를 하나도 못 찾았다 — pnpm install 이 안 돼 있다')
    .toBeGreaterThan(0)
  const out = new Set<string>()
  for (const f of files) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) {
      out.add(m[1] as string)
    }
  }
  return out
}

/** CALENDAR 절이 **쓰는** 변수 — 파일별로. 주석은 걷는다. */
function usedTokens(): Map<string, string[]> {
  const out = new Map<string, string[]>()
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) {
        walk(p)
        continue
      }
      if (!/\.tsx?$/.test(e.name)) continue
      /*  ⚠ 주석을 걷는다 — 「없는 토큰이다」라 **적어 둔 설명문**을 쓰임으로 세면 이 자가
          제 머리말과 `_WeekCal` 의 ⚠ 때문에 빨개진다(그 글자가 바로 없는 이름들이다). */
      const src = stripComments(fs.readFileSync(p, 'utf8'))
      for (const m of src.matchAll(/var\((--[A-Za-z0-9_-]+)/g)) {
        const name = m[1] as string
        out.set(name, [...(out.get(name) ?? []), path.relative(CAL, p)])
      }
    }
  }
  walk(CAL)
  return out
}

describe('CALENDAR — 쓰는 CSS 변수가 정의돼 있나', () => {
  it('깔린 CSS 를 **읽었다** — 변수가 백 개는 넘는다', () => {
    //   바닥을 둔다: 몇 개뿐이면 엉뚱한 파일을 읽은 것이고, 그러면 아래 검사가 공짜로
    //   통과한다(이 리포의 「공허참」 사고와 같은 모양).
    expect(definedTokens().size).toBeGreaterThan(100)
  })

  it('CALENDAR 절이 **쓰는** 변수를 실제로 센다 — 0 이면 안 센 것이다', () => {
    expect(usedTokens().size).toBeGreaterThan(5)
  })

  it('없는 `var(--…)` 가 **하나도 없다**', () => {
    const defined = definedTokens()
    const bad: string[] = []
    for (const [name, files] of usedTokens()) {
      if (!defined.has(name)) bad.push(`${name} <- ${[...new Set(files)].join(' ')}`)
    }
    expect(bad.sort(), '정의되지 않은 CSS 변수를 쓴다 — 조용히 안 먹는다').toEqual([])
  })
})
