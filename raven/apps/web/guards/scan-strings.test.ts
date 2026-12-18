import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { stripComments, walk } from './_source'
import { stateText } from '../../web-astryx/app/(shell)/scan/_state'

/**
 * SCAN 의 **칸에 내부 글자가 서지 않는다** — 2026-11-23.
 *
 * ★★★ 왜 생겼나. MR 보드가 `` `${state.kind} ${state.days}일` `` 로 이어 붙였고
 *   `days` 는 `inside` 에서 **`null`** 이다(`v2 backend/app/mr.py::_state:459`) ⇒ 25줄 중
 *   **19줄이 「inside null일」**로 섰다. 바로 옆 계획면은 **같은 자료를 같은 꼴로** 그리면서
 *   가드를 들고 있었다 — 같은 글자를 두 자리에서 지었고 한 자리가 낡은 것이다.
 *
 * ⇒ 자가 둘이다. 하나로는 못 막는다:
 *   ① **값** — `stateText` 에 실제 페이로드 모양(`days: null` 포함)을 먹여 `null` 이
 *      글자로 새어 나오지 않는지 센다. 덤프가 있으면 **덤프 25줄 전부**로 센다.
 *   ② **자리** — SCAN 의 `.tsx` 가 상태를 **다시** 이어 붙이지 못하게 한다. ①만 두면
 *      다음 사람이 화면에서 또 손으로 이어 붙이고 ①은 여전히 초록이다.
 */

const REPO = path.resolve(import.meta.dirname, '..', '..', '..')
const SCAN_NEW = path.join(REPO, 'apps', 'web-astryx', 'app', '(shell)', 'scan')
const PLAN_DUMP = path.join(
  import.meta.dirname, '..', 'public', 'data', 'mr_plan.json',
)

describe('stateText — 「0」과 「못 잼」과 「해당 없음」을 섞지 않는다', () => {
  it('days 가 null 이면 날수를 아예 안 적는다', () => {
    expect(stateText({ kind: 'inside', days: null })).toBe('안쪽')
  })

  it('days 가 있으면 날수를 적는다', () => {
    expect(stateText({ kind: 'below', days: 27 })).toBe('밴드 아래 27일')
    //   0 은 **못 잼이 아니다** — 적는다.
    expect(stateText({ kind: 'above', days: 0 })).toBe('밴드 위 0일')
  })

  it('상태 자체가 없으면 못 잼 글자다', () => {
    expect(stateText(null)).toBe('-')
    expect(stateText(undefined)).toBe('-')
    expect(stateText({ kind: '', days: null })).toBe('-')
  })

  it('엔진 낱말 다섯이 전부 한국어다 — 내부 영어가 칸에 안 선다', () => {
    //   `v2 backend/app/mr.py::_state` 가 내는 낱말 전부.
    const WORDS: Record<string, string> = {
      below: '밴드 아래',
      above: '밴드 위',
      'reentry-low': '아래서 복귀',
      'reentry-high': '위에서 복귀',
      inside: '안쪽',
    }
    for (const [kind, ko] of Object.entries(WORDS)) {
      expect(stateText({ kind, days: null }), kind).toBe(ko)
      expect(stateText({ kind, days: 3 }), kind).toBe(`${ko} 3일`)
    }
  })

  it('모르는 낱말은 **삼키지 않고** 그대로 적는다', () => {
    //   저쪽이 낱말을 늘리면 화면이 「안쪽」이라 거짓말하면 안 된다.
    expect(stateText({ kind: 'brand-new', days: 2 })).toBe('brand-new 2일')
  })

  it('어떤 입력에서도 「null」·「undefined」·「NaN」이 글자로 안 샌다', () => {
    const kinds = ['inside', 'below', 'above', 'reentry-low', 'reentry-high', '']
    const days = [null, undefined, 0, 1, 27, Number.NaN] as (number | null | undefined)[]
    for (const kind of kinds) {
      for (const d of days) {
        const got = stateText({ kind, days: d as number | null })
        expect(got, `${kind}/${String(d)}`).not.toMatch(/null|undefined|NaN/)
      }
    }
  })

  /*  덤프가 있으면 **진짜 25줄**로 센다 — 합성 입력만 보면 「우리가 상상한 모양」을 재는 것이다.
      없으면 건너뛴다(덤프는 커밋 대상이 아니라 자리마다 있고 없고가 갈린다). */
  it('덤프의 모든 줄이 깨끗하다', () => {
    if (!fs.existsSync(PLAN_DUMP)) return
    const rows = JSON.parse(fs.readFileSync(PLAN_DUMP, 'utf8')).rows as {
      id: string
      state: { kind: string; days: number | null }
    }[]
    expect(rows.length).toBeGreaterThan(0)
    //   이 덤프에 `days: null` 이 **실제로 들어 있어야** 이 시험이 뜻이 있다.
    expect(rows.some((r) => r.state?.days == null)).toBe(true)
    for (const r of rows) {
      expect(stateText(r.state), r.id).not.toMatch(/null|undefined|NaN/)
    }
  })
})

describe('SCAN 화면이 상태 글자를 다시 짓지 않는다', () => {
  it('`state.days` 를 템플릿에 직접 꽂은 자리가 없다', () => {
    const bad: string[] = []
    for (const f of walk(SCAN_NEW, ['.tsx', '.ts'])) {
      //   정본 자신은 뺀다 — 글자를 **짓는** 곳이 하나 있어야 하고 그게 이 파일이다.
      if (f.endsWith(`${path.sep}_state.ts`)) continue
      const code = stripComments(fs.readFileSync(f, 'utf8'))
      code.split(/\r?\n/).forEach((line, i) => {
        if (/\$\{[^}]*\bstate\??\.(days|kind)\b/.test(line)) {
          bad.push(`${path.relative(REPO, f)}:${i + 1} ${line.trim().slice(0, 70)}`)
        }
      })
    }
    expect(bad, `상태 글자는 scan/_state.ts::stateText 한 곳에서 온다\n${bad.join('\n')}`)
      .toEqual([])
  })
})
