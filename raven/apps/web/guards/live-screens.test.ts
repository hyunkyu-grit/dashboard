import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT } from './_source'

/* **라이브라고 선언한 화면** — ratchet·게이트 허용목록과 **같은 규율**.
 *
 * [OWNER 2026-11-05 1c] 「소켓 얼리기는 지금 짓지 마라 — 마지막에 손댈 레인에만 쓸모가
 * 있다. 대신 화면이 스스로 라이브라고 선언하고, 기준선이 그것을 «라이브 — 대사 안 함»으로
 * **까닭과 만료**와 함께 적는다. 기준선은 그러면 **33화면이고 33이라고 말한다**.
 * Quotes 레인이 그 화면을 다시 지으면 선언을 **치워야** 하고, 그 뒤에도 남아 있으면
 * 빌드가 깨진다.」
 *
 * ⚠ 이 자가 지키는 것은 **「둘을 조용히 빼지 않는다」**이다. 재지 않는 것 자체는 결정이고,
 *   결정은 까닭·만료·주인과 함께 적혀야 결정이다.
 */

const FILE = path.join(ROOT, 'measure', 'live_screens.json')

type Doc = {
  milestones: Record<string, boolean>
  screens: Record<string, { why?: string; expires?: string; owner?: string }>
}

function doc(): Doc | null {
  if (!fs.existsSync(FILE)) return null
  return JSON.parse(fs.readFileSync(FILE, 'utf8')) as Doc
}

describe('라이브 화면 선언 — 까닭·만료·주인', () => {
  const d = doc()

  it('선언 파일이 **자료**로 있다 (없으면 라이브 화면이 0 이어야 한다)', () => {
    if (!d) {
      /*  파일을 지웠다 = 라이브가 없다. 그러면 자가 **전수**를 재야 한다. */
      const tg = fs.readFileSync(path.join(ROOT, 'measure', 'text_guard.py'), 'utf8')
      expect(tg, '선언 파일이 없는데 자가 여전히 건너뛸 자리를 들고 있다').toContain('live_screens')
      return
    }
    expect(Object.keys(d.screens).length, '선언이 비었는데 파일이 남아 있다').toBeGreaterThan(0)
  })

  it('선언마다 **까닭·만료·주인**이 있다 — 빈 선언은 회피다', () => {
    if (!d) return
    const bad: string[] = []
    for (const [route, s] of Object.entries(d.screens)) {
      if (!s.why || s.why.trim().length < 10) bad.push(`${route}: 까닭이 없거나 너무 짧다`)
      if (!s.expires) bad.push(`${route}: 만료 마일스톤이 없다`)
      else if (!(s.expires in d.milestones)) bad.push(`${route}: 만료 \`${s.expires}\` 가 마일스톤에 없다`)
      if (!s.owner) bad.push(`${route}: 주인이 없다`)
    }
    expect(bad, bad.join('\n')).toEqual([])
  })

  it('만료한 선언은 **남아 있을 수 없다** — 레인이 끝나면 치운다', () => {
    if (!d) return
    const dead: string[] = []
    for (const [route, s] of Object.entries(d.screens)) {
      if (s.expires && d.milestones[s.expires] === true) {
        dead.push(`${route} (\`${s.expires}\` 가 끝났는데 선언이 남아 있다)`)
      }
    }
    expect(
      dead,
      `레인이 끝났으면 **선언을 치우고** 그 화면을 다시 기준선에 담아라:\n${dead.join('\n')}`,
    ).toEqual([])
  })

  it('선언한 화면이 **실재한다** — 낡은 이름이 조용히 남지 않는다', () => {
    if (!d) return
    /*  ⚠ **파일로 묻는다.** 처음엔 `lib/ia.ts` 의 글자를 맞춰 보려 했고 두 번
        헛디뎠다(길 전체 `quotes/feed` → 토막 `id: 'feed'`). IA 의 «적는 꼴»을
        따라다니는 검사는 그 꼴이 바뀔 때마다 빨개지고, **선언이 틀린 게 아니라
        검사가 틀린** 빨강은 다음 사람이 검사를 지우게 만든다.
        화면이 실재하는지는 **그 화면의 파일이 있는지**가 가장 곧은 답이다. */
    const missing = Object.keys(d.screens).filter(
      (route) => !fs.existsSync(path.join(ROOT, 'app', '(shell)', ...route.split('/'), 'page.tsx')),
    )
    expect(missing, `화면 파일이 없는데 선언이 남아 있다: ${missing.join(' · ')}`).toEqual([])
  })

  it('자 **둘 다** 같은 선언을 읽는다 — 한쪽만 읽으면 수가 갈린다', () => {
    /*  ★ 이것이 1a 에서 터진 자리다: 세션 1 이 「시계는 흔들린다」를 `numbers.py` 머리말에
        **산문으로** 적었고, 기계가 읽는 자리가 아니어서 아무것도 안 덮였다.
        ⇒ 선언을 만들었으면 **읽는 쪽을 세어서** 둘인지 확인한다. */
    for (const tool of ['numbers.py', 'text_guard.py']) {
      const src = fs.readFileSync(path.join(ROOT, 'measure', tool), 'utf8')
      expect(src, `${tool} 이 라이브 선언을 안 읽는다`).toContain('live_screens')
    }
    const vol = fs.readFileSync(path.join(ROOT, 'measure', 'volatile.py'), 'utf8')
    expect(vol, '선언의 글자가 한 자리에 안 산다').toContain("ATTR = 'data-volatile'")
  })
})
