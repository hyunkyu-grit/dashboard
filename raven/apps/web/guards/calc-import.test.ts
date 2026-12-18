import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, sources } from './_source'

/* 셈 모듈 **직접 import 금지** — 파일별 ratchet.
 *
 * [OWNER 2026-11-05 결정 ①] 「화면도 원시형도 셈 모듈을 **직접 import 하지 않는다**.
 * 값은 **오직 한 함수**를 통해 받는다(`lib/data.ts`). 린트로 막고 심은 결함으로 증명한다.」
 *
 * ★★★ **전역 합계가 아니라 파일별이다** [OWNER 2026-11-05].
 *   전역 합계는 **A 에서 하나 늘고 B 에서 하나 줄면 통과한다** — 그러면 ratchet 이
 *   ratchet 이 아니고, 옮기는 일이 멈춘 채로도 초록이 유지된다.
 *   ⇒ 규칙 넷:
 *     ① 한 파일의 수가 **허용량을 넘으면** 실패
 *     ② 목록에 **없는** 파일이 셈을 import 하면 실패 (**새 파일의 허용량은 0**)
 *     ③ 0 이 된 파일은 목록에서 **지운다** — 목록은 줄기만 한다
 *     ④ 이사가 끝나면(`milestones.screen-migration`) 목록은 **비어야** 하고,
 *       비는 날 **그 파일을 지운다** ⇒ 금지가 절대가 된다(파일이 없으면 허용량 0)
 *
 * ⚠ 「셈 모듈」을 사례 목록으로 적지 않는다. **허용되는 입구 넷**만 적고 그 밖의
 *   `@/lib/*` 는 전부 셈으로 센다 — 새 셈 모듈이 생겨도 자동으로 덮인다.
 */

const ALLOWANCE = path.join(ROOT, 'guards', 'calc-import-allowance.json')

type Doc = {
  milestones: Record<string, boolean>
  allowedImports: string[]
  files: Record<string, number>
}

/** 허용목록 — **없으면 금지가 절대다**(허용량 0). */
function doc(): Doc | null {
  if (!fs.existsSync(ALLOWANCE)) return null
  return JSON.parse(fs.readFileSync(ALLOWANCE, 'utf8')) as Doc
}

/*  ★★★ **`import type` 은 안 센다 — 2026-11-11.**
 *  [OWNER 2026-11-05 입구 판단 규칙] 「**값을 셈하는가**, 아니면 이미 있는 값을 읽거나 형태만
 *  바꾸는가? 셈하면 ratchet 대상, 안 셈하면 입구에 더한다.」 **타입은 아무것도 안 셈한다** —
 *  빌드에서 사라지고 런타임에 한 바이트도 안 남는다. `errorDetail`·`flag`·`koNum` 을 허용량이
 *  아니라 **입구**에 더한 그 판정과 같은 갈래다.
 *  ⚠ 세어 보니 91건 중 **22건이 타입만**이었다(실측). 그걸 빚으로 적어 두면 **없앨 수 없는
 *    것을 빚으로 기록하는** 거짓이 되고, 그러면 남은 수가 아무 뜻도 못 가진다.
 *  ⚠ 「타입처럼 보이는 것」이 아니라 **`import type` 선언**만 면제다 — 선언이 면제의 근거라는
 *    이 리포의 규율(`prim/Unit`·`m(rail=)`)과 같다. 값을 같이 가져오면 그 줄은 그대로 셈이다. */
/*  ★★★ **그리고 그 면제가 한 번 새고 있었다 — 2026-11-11(같은 날, 뒤에).**
 *  첫 판은 몸통을 `[^;]*?` 로 적었는데 **`;` 가 아니면 줄바꿈도 먹는다.** 그래서 앞줄의
 *  import 가 **다음 줄의 `import type` 을 삼켰다**:
 *      import { type Universe, v2 } from './_data'      ← 여기서 매치가 시작되고
 *      import type { DtsResponse } from '@/lib/credit'  ← 여기까지 한 매치가 된다
 *  그러면 `(type\s+)?` 는 **첫 import 의 자리**를 보므로 비고, 타입만 들여온 줄이 **값으로
 *  세어진다**. 실측: `today/_parts.tsx` 가 실제 0 인데 **1** 로 세어졌다.
 *  ⇒ 몸통이 **다른 import 를 넘지 못하게** 적는다 — 이름 목록(`[\w*\s,]`)과 중괄호 한 쌍
 *    (`\{[^}]*\}`)까지만. 중괄호는 닫는 괄호를 못 넘으므로 다음 문장으로 번지지 않는다.
 *  ★ 이 결함의 모양이 이 리포가 다섯 번 겪은 그것이다 — **가드가 틀린 쪽으로 빨개지면
 *    다음 사람은 허용량을 «올려» 초록을 얻는다.** 그러면 원장이 「없는 빚」을 적는다. */
const IMPORT =
  /^import\s+(type\s+)?(?:[\w*\s,]*)?(?:\{[^}]*\})?\s*from\s+['"]@\/lib\/([A-Za-z0-9_.\-/]+)['"]/gm

/** 화면·부품이 import 하는 **셈 모듈**을 파일별로 센다. */
function violations(allowed: readonly string[]): Map<string, string[]> {
  const ok = new Set(allowed)
  const out = new Map<string, string[]>()
  for (const f of sources(['.ts', '.tsx'])) {
    const rel = f.rel.replace(/\\/g, '/')
    //   화면(`app/`)과 부품(`components/`)만 본다. `lib/` 끼리는 서로 불러도 된다 —
    //   셈이 거기 사는 동안은 그게 그 층의 일이다.
    if (!rel.startsWith('app/') && !rel.startsWith('components/')) continue
    if (/\.test\.tsx?$/.test(rel)) continue
    const bad: string[] = []
    for (const m of f.code.matchAll(IMPORT)) {
      if (m[1]) continue // `import type` — 셈이 아니다(위 ★★★)
      const mod = (m[2] as string).split('/')[0] as string
      if (!ok.has(mod)) bad.push(mod)
    }
    if (bad.length) out.set(rel, bad)
  }
  return out
}

describe('셈 모듈 직접 import — 파일별 ratchet', () => {
  const d = doc()

  it('허용목록이 **자료**로 있다 (없으면 금지가 절대다)', () => {
    if (!d) {
      /*  파일이 지워졌다 = 이사가 끝났다. 그러면 **한 건도 없어야** 한다. */
      const v = violations(['data', 'registry', 'format', 'ia'])
      expect([...v.keys()], '허용목록이 없는데 셈 import 가 남아 있다').toEqual([])
      return
    }
    expect(d.allowedImports.length, '입구가 하나도 없다').toBeGreaterThan(0)
    expect(d.files, 'files 가 없다').toBeTruthy()
  })

  it('① 어느 파일도 **허용량을 넘지 않는다**', () => {
    if (!d) return
    const v = violations(d.allowedImports)
    const over: string[] = []
    for (const [rel, bad] of v) {
      const allow = d.files[rel]
      if (allow == null) continue // ②가 잡는다
      if (bad.length > allow) over.push(`${rel}: ${bad.length} > 허용 ${allow} (${bad.join(',')})`)
    }
    expect(over, `셈 import 가 늘었다 — 값은 \`lib/data.ts\` 를 통해 받는다:\n${over.join('\n')}`).toEqual([])
  })

  it('② 목록에 **없는** 파일은 셈을 import 할 수 없다 (새 파일 허용량 0)', () => {
    if (!d) return
    const v = violations(d.allowedImports)
    const fresh: string[] = []
    for (const [rel, bad] of v) {
      if (d.files[rel] == null) fresh.push(`${rel}: ${bad.join(',')}`)
    }
    expect(
      fresh,
      `새(또는 목록에 없는) 파일이 셈을 직접 import 한다 — \`lib/data.ts\` 를 쓰라:\n${fresh.join('\n')}`,
    ).toEqual([])
  })

  it('③ 0 이 된 파일은 목록에서 **지운다** — 목록은 줄기만 한다', () => {
    if (!d) return
    const v = violations(d.allowedImports)
    const stale: string[] = []
    for (const [rel, allow] of Object.entries(d.files)) {
      const now = v.get(rel)?.length ?? 0
      if (now === 0) stale.push(`${rel} (허용 ${allow} · 지금 0)`)
      else if (now < allow) stale.push(`${rel}: 허용 ${allow} 인데 지금 ${now} — 허용량을 내려라`)
    }
    /*  줄었는데 목록을 안 고치면 **다시 늘 자리가 남는다.** 그게 ratchet 이 새는 자리다. */
    expect(stale, `목록이 실제보다 느슨하다 — 줄인 만큼 내리거나 지워라:\n${stale.join('\n')}`).toEqual([])
  })

  it('④ 이사가 끝나면 목록은 **비어야** 한다', () => {
    if (!d) return
    const done = d.milestones['screen-migration'] === true
    if (!done) {
      expect(Object.keys(d.files).length, '아직 이사 중이다 — 목록이 있어야 한다').toBeGreaterThan(0)
      return
    }
    expect(
      Object.keys(d.files),
      '화면 이사가 끝났는데 허용 항목이 남았다 — 지우고, 빈 목록이면 **이 파일을 지워라**',
    ).toEqual([])
  })
})
