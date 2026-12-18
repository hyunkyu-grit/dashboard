import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROUTES } from '@/lib/ia'
import { GAP_OWNERS } from '@/lib/today'
import { ROOT } from './_source'

/* 「못 그리는 것」 원장의 **주인이 실제로 있는 화면인가.**
 *
 * ── 왜 생겼나 (2026-11-04 · 심은 결함이 아니라 «발견된» 결함) ──────────────────
 * `lib/today.ts::GAP_OWNERS` 는 「어느 덤프가 어느 화면 몫인가」를 글자로 들고 있고
 * `today/status`(상황판)가 그 글자를 **표에 찍는다**. 2026-11-04 에 세어 보니 **세 줄이
 * 없는 라우트를 가리키고 있었다**:
 *   · `risk_factor.json` → `risk/factor` — 레인 하나가 `risk/loss` 로 합치고 **폴더를 지웠다**
 *   · `macro_fx.json` → `macro/transmission` — 애초에 FX 탭 덤프인데 매크로로 적혀 있었다
 *     (읽는 화면은 `fx/{fx,basis,commodity}` 셋이다)
 *   · `flow_lending.json` → `flow/lending` — 이 레인이 `flow/holdings` 로 합쳤다
 *
 * **아무 검사도 안 울었다.** `tools/check_routes.py` 는 `lib/ia.ts` ↔ 디스크만 대사하고
 * 이 표는 안 본다. 타입도 `Record<string, string>` 이라 글자면 다 통과한다. ⇒ 화면을
 * 합칠 때마다 조용히 낡는 자리이고, 낡으면 상황판이 **죽은 주소를 사실처럼 적는다.**
 *
 * ── 무엇을 세나 ──────────────────────────────────────────────────────────────
 *  ① 주인 라우트가 `lib/ia.ts` 의 `ROUTES` 에 있나 — 나브에서 갈 수 있는 화면인가.
 *  ② `lib/ia.ts` 의 **모든** 화면에 `page.tsx` 가 있나. ①만 두면 원장에 안 적힌 화면이
 *     지워져도 조용하다 — `tools/check_routes.py` 가 같은 것을 보지만 그쪽은 **dev 서버가
 *     떠 있어야** 돌고, 안 떠 있으면 「검사를 못 돌렸다」로 끝난다. 글자로 셀 수 있는
 *     부분은 서버 없이도 서야 한다.
 *  ③ 열쇠가 덤프 파일 이름 꼴인가(`*.json`) — 디렉터리·라우트를 열쇠에 적는 실수를 막는다.
 *  ④ 코퍼스가 비지 않았나 — 둘 중 하나가 0 이면 ①~③이 **조용히 통과**한다. 이 리포에서
 *     되풀이된 결함이 「가드가 빈 목록을 돌며 초록을 준다」였다(`guards/plant.py` 머리말).
 *
 * 심은 결함(`guards/plant.py`): ①②③ 셋이 각각 빨개진다. ④는 **가드에 걸린 가드**라
 * 심을 자리가 코드가 아니라 목록 자체이고, 비우면 ①②③ 전부가 초록이 되는 것으로 보였다.
 *
 * ⛔ **「덤프 파일이 디스크에 있나」는 안 센다.** 덤프를 아직 안 뜬 PC 가 정상이고
 *   (`lib/flow.ts` 머리말: 「파일이 없는 것은 예외가 아니다」), 그걸 세면 가드가 「자료
 *   없음」과 「매핑 틀림」을 섞는다. 「0」과 「아직 못 잰다」를 섞지 않는다.
 */

const SHELL = path.join(ROOT, 'app', '(shell)')

/** `ROUTES` 를 `top/sub` 글자로. 이 글자가 `GAP_OWNERS` 의 값과 같은 꼴이다. */
const ia = new Set(ROUTES.map((r) => `${r.top}/${r.sub}`))

const owners = Object.entries(GAP_OWNERS)

describe('못 그리는 것 원장 — 주인이 실제 화면인가', () => {
  it('코퍼스가 비어 있지 않다 — 비면 아래 검사가 조용히 통과한다', () => {
    expect(owners.length, 'GAP_OWNERS 가 비었다').toBeGreaterThan(10)
    expect(ia.size, 'lib/ia.ts 의 ROUTES 가 비었다').toBeGreaterThan(10)
  })

  it('주인 라우트가 전부 lib/ia.ts 에 있다', () => {
    const bad = owners
      .filter(([, route]) => !ia.has(route))
      .map(([file, route]) => `${file} → ${route}`)
    expect(
      bad,
      `IA 에 없는 화면을 주인으로 적었다(상황판이 죽은 주소를 찍는다): ${bad.join(' · ')}`,
    ).toEqual([])
  })

  it('IA 의 모든 화면에 page.tsx 가 있다 — 원장에 안 적힌 화면도 센다', () => {
    const bad = [...ia].filter(
      (route) => !fs.existsSync(path.join(SHELL, ...route.split('/'), 'page.tsx')),
    )
    expect(bad, `page.tsx 가 없는 화면이 IA 에 있다: ${bad.join(' · ')}`).toEqual([])
  })

  it('열쇠가 덤프 파일 이름이다 — 라우트나 디렉터리를 적지 않는다', () => {
    const bad = owners.map(([file]) => file).filter((f) => !/^[\w.-]+\.json$/.test(f))
    expect(bad, `덤프 파일 이름이 아니다: ${bad.join(' · ')}`).toEqual([])
  })
})
