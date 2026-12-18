import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* 홈 — **가로 스크롤 0 · 1920 에서 안쪽 세로 스크롤 0 · 반 줄 0 · 열 오른쪽 끝 정렬.**
 *
 * ── 이 시험은 **건너뛰지 않는다** [OWNER 2026-11-23] ─────────────────────────
 * 앞 판은 보고서가 없으면 `skip` 이었다. 「못 쟀다」를 조용히 넘기면 **관문이 없는 것과
 * 같다** — 가로 막대가 세 판 연속 통과한 바로 그 모양이다. 이제 셋 다 **실패**다:
 *   ① 보고서가 없다 ② 보고서의 `head` 가 지금 HEAD 와 다르다(묵었다) ③ 실패 목록이 있다
 *
 * 보고서는 `pretest` 가 뜬다(`apps/web/package.json`):
 *     python ../web-astryx/tools/check_home_scroll.py --json ../../reports/home_guard.json
 * ⇒ `pnpm test` 는 **:3179 가 떠 있어야** 돈다. 그 대가로 이 관문이 늘 **방금 잰 것**을 본다.
 *
 * ── 왜 브라우저를 직접 안 띄우나 ────────────────────────────────────────────
 * 이 리포의 vitest 에는 브라우저가 없다(devDependencies 는 jsdom 하나). JS Playwright 를
 * 들이는 것은 **의존성 추가 = 오너 결정**이라 재는 자는 파이썬 쪽에 두고(다른 측정 자들과
 * 같은 자리) 시험은 그 보고서에 **못을 박는다**. 새 JS 의존성 0.
 */

const REPO = path.join(__dirname, '..', '..', '..')
const REPORT = path.join(REPO, 'reports', 'home_guard.json')

type Fail = {fail: string[]; raw: {hscroll: unknown[]; vscroll: unknown[]; halfrows: unknown[]}}
type Report = {head?: string} & Record<string, Fail | string | undefined>

/*  `.git` 이 **파일일 수도 있다** — 워크트리가 그렇다 [실측 2026-11-24].
 *    메인 체크아웃: `REPO/.git` 이 **디렉터리**
 *    워크트리:      `REPO/.git` 이 **파일**이고 안에 `gitdir: <경로>` 한 줄
 *  ⇒ 앞 판은 디렉터리만 알아서 **워크트리에서 늘 빈 글자**였고, 이 시험이 거기서만
 *    빨갰다. 이제 모든 레인이 워크트리에서 일하므로 「메인에서만 초록」은 초록이 아니다.
 *
 *  ⚠ 가지(`refs/heads/*`)는 워크트리의 gitdir 에 **없다** — 공용 디렉터리에 있다.
 *    `<gitdir>/commondir` 이 거기로 가는 상대 경로(보통 `../..`)를 들고 있다.
 *    그래서 찾는 자리가 **둘**이다: 먼저 gitdir(워크트리 전용 ref), 그다음 공용. */
function gitDirs(): {git: string; common: string} {
  const dot = path.join(REPO, '.git')
  if (fs.statSync(dot).isDirectory()) return {git: dot, common: dot}
  const git = fs.readFileSync(dot, 'utf8').trim().replace(/^gitdir:\s*/, '')
  const cdFile = path.join(git, 'commondir')
  const common = fs.existsSync(cdFile)
    ? path.resolve(git, fs.readFileSync(cdFile, 'utf8').trim())
    : git
  return {git, common}
}

/** 지금 HEAD — `.git` 을 직접 읽는다(새 의존성 0). 못 읽으면 빈 글자이고 그것도 실패다. */
function headSha(): string {
  try {
    const {git, common} = gitDirs()
    const head = fs.readFileSync(path.join(git, 'HEAD'), 'utf8').trim()
    if (!head.startsWith('ref:')) return head
    const ref = head.slice(4).trim()
    for (const dir of [git, common]) {
      const loose = path.join(dir, ref)
      if (fs.existsSync(loose)) return fs.readFileSync(loose, 'utf8').trim()
    }
    //   느슨한 파일이 없으면 묶음에서 찾는다 — 묶음은 **공용** 쪽에만 있다.
    const packed = path.join(common, 'packed-refs')
    if (!fs.existsSync(packed)) return ''
    for (const line of fs.readFileSync(packed, 'utf8').split('\n')) {
      const [sha, name] = line.trim().split(' ')
      if (name === ref && sha) return sha
    }
    return ''
  } catch {
    return ''
  }
}

describe('홈 — 안쪽 스크롤 · 반 줄 · 열 정렬', () => {
  const exists = fs.existsSync(REPORT)
  const d: Report | null = exists ? (JSON.parse(fs.readFileSync(REPORT, 'utf8')) as Report) : null

  it('보고서가 **있다** — 없으면 잰 적이 없는 것이고, 그건 통과가 아니다', () => {
    expect(
      exists,
      `${REPORT} 가 없다. :3179 를 띄우고 pretest(python tools/check_home_scroll.py)를 돌려라`,
    ).toBe(true)
  })

  it('보고서가 **지금 HEAD** 의 것이다 — 묵은 초록을 안 받는다', () => {
    const now = headSha()
    expect(now, '.git 에서 HEAD 를 못 읽었다').not.toBe('')
    expect(d?.head, `보고서는 ${String(d?.head).slice(0, 8)} 의 것이고 HEAD 는 ${now.slice(0, 8)} 다`).toBe(now)
  })

  for (const vp of ['1920x911', '1440x810']) {
    it(`${vp} — 가로 넘침 0 · 반 줄 0 · 열 오른쪽 끝 정렬`, () => {
      const v = d?.[vp] as Fail | undefined
      if (!v) throw new Error(`${vp} 가 보고서에 없다 — 자를 다시 돌려라`)
      expect(v.fail, v.fail.join(' | ')).toEqual([])
    })
  }

  /*  ★ 1080 이 아니라 **1920×911** 이다 [OWNER 2026-11-24 D2] — 자
      (`check_home_scroll.py:369`)가 재는 창이 `(1920,911)`·`(1440,810)` 둘이라
      1080 을 물으면 **보고서에 없는 열쇠**를 집어 영영 빨갛다(실측 2026-11-24:
      이 시험의 네 실패 중 셋이 그것이었다). 자와 시험은 **같은 창 목록**을 본다. */
  it('1920×911 — 패널 안 세로 스크롤 0', () => {
    const v = d?.['1920x911'] as Fail | undefined
    if (!v) throw new Error('보고서에 1920×911 이 없다')
    expect(v.raw.vscroll).toEqual([])
  })

  it('두 폭 모두 — 잘린 줄 0', () => {
    for (const vp of ['1920x911', '1440x810']) {
      const v = d?.[vp] as Fail | undefined
      if (!v) throw new Error(`${vp} 가 보고서에 없다`)
      expect(v.raw.halfrows, vp).toEqual([])
    }
  })
})
