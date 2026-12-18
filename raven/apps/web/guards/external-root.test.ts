import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, stripComments } from './_source'

/* **리포 밖 자료의 뿌리** — 못 찾으면 한 줄로 죽는다 [D7].
 *
 * 바깥 리뷰 D7: `lib/calendar.ts` 가 리포 **밖** 경로를 리포 제 위치 기준으로 풀고,
 * `readText` 가 그 실패를 **삼켰다**. 갓 복제한 리포를 다른 자리에 두면 시험 **열둘**이
 * `expected null not to be null` 로 죽는데 **무엇이 없는지 아무도 말하지 않는다**.
 *
 * 받아들이는 기준(오너): 「아무 자리에 복제해도 **전부 초록이거나**, **무엇이 없는지
 * 이름을 대는 한 줄**로 죽는다.」
 */

describe('리포 밖 자료의 뿌리 [D7]', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'lib', 'calendar.ts'), 'utf8')
  /*  ★★★ **주석을 걷고 센다.** 안 걷으면 「`catch { return null }` 로 삼켰었다」고
      **설명한 머리말**이 그 금지의 증거로 잡힌다 — 이 리포가 되풀이하는 바로 그 사고이고,
      이 세션에서만 내 가드가 **세 번째**로 여기 빠졌다. 고칠 것은 설명이 아니라 검사다. */
  const src = stripComments(raw)

  it('뿌리가 틀리면 **죽는다** — `null` 로 삼키지 않는다', async () => {
    const saved = process.env.ARGUS_PROJECT_DIR
    process.env.ARGUS_PROJECT_DIR = path.join(ROOT, '__없는뿌리__')
    try {
      const { eventsView } = await import('@/lib/calendar')
      let msg = ''
      try {
        eventsView('2026-11-05')
      } catch (e) {
        msg = (e as Error).message
      }
      expect(msg, '뿌리가 틀렸는데 안 죽었다 — 삼켰나').not.toBe('')
      expect(msg, '무엇을 설정해야 하는지 이름을 안 댄다').toContain('ARGUS_PROJECT_DIR')
    } finally {
      if (saved === undefined) delete process.env.ARGUS_PROJECT_DIR
      else process.env.ARGUS_PROJECT_DIR = saved
    }
  })

  it('**둘 다** 이름을 댄다 — 환경변수가 틀렸을 때도, 아예 없을 때도', () => {
    /*  ★ 두 갈래가 있다: ① 변수가 **틀린 자리**를 가리킨다 ② 변수가 **없고** 추측도
        빗나간다(갓 복제한 리포가 이쪽이다). 위 시험은 ①을 실제로 돌려서 보고,
        ②는 cwd 를 바꿔야 해서 여기서는 **소스로** 센다 — 두 갈래가 같은 이름을
        대는지가 요점이다. */
    //   ⚠ 던지는 꼴이 **둘**이 됐다 — 보안 검토 뒤 `ConfigError` 로 바꿨다(공개
    //     메시지에 경로를 안 싣기 위해). 한 꼴만 세면 **내 검사가 제 고침에 빨개진다**.
    const throws = src.match(/throw new (Error|ConfigError)\(/g) ?? []
    expect(throws.length, '죽는 자리가 둘이 아니다').toBeGreaterThanOrEqual(2)
    const names = src.match(/ARGUS_PROJECT_DIR/g) ?? []
    expect(names.length, '변수 이름을 메시지에서 안 댄다').toBeGreaterThanOrEqual(3)
  })

  it('`readText` 가 **없는 파일**과 **틀린 뿌리**를 가른다', () => {
    /*  없는 파일은 `null` 이 **답**이다(`SourceNote.rows: null` 이 그걸 모델한다).
        틀린 뿌리는 설정 사고다. 앞 판은 `catch { return null }` 로 둘을 한 칸에 넣었다. */
    expect(src, 'ENOENT 를 가려 내지 않는다').toMatch(/ENOENT/)
    expect(src, '그 밖의 오류를 다시 던지지 않는다').toMatch(/throw e/)
    expect(src, '아직 모든 것을 삼키는 catch 가 남아 있다').not.toMatch(/catch\s*\{\s*return null\s*\}/)
  })

  it('뿌리인지 보는 기준을 **손으로 안 적는다** — `SOURCE_PATHS` 에서 끌어온다', () => {
    /*  손으로 적으면 원천이 하나 늘 때 이 확인이 조용히 낡는다. */
    expect(src).toMatch(/Object\.values\(SOURCE_PATHS\)/)
  })
})
