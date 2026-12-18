import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, walk } from './_source'

/**
 * **화면에 나가는 글에 마크다운을 쓰지 않는다** — `info` · `help` · `tip` 은 **날 글자 프롭**이다.
 *
 * ── 왜 생겼나 (실측 2026-11-30 · 리뷰 둘째 판) ──────────────────────────────
 * `**굵게**` 와 `` `코드` `` 를 적으면 화면에 **별표와 백틱이 그대로 찍힌다**(렌더러가
 * 없다). FLOW 재건에서 그 글자가 넷 섰고, **손으로 걷다가 셋을 또 빠뜨렸다** —
 * 「고치는 그 커밋 안에서」 되돌아온 것이다. 빠뜨린 셋 중 둘은 **순매수 보기의 열
 * 말풍선**이고 하나는 **잔고 전용 주체를 고르면 바로 뜨는 ⓘ** 였다.
 * ⇒ ★★★ **기억으로 지키는 규칙은 돌아온다.** 자가 센다.
 *
 * ── 무엇을 재나 ────────────────────────────────────────────────────────────
 *  · 소스만 본다 — 서버도 브라우저도 안 띄운다.
 *  · `info=` · `help:` · `tip:` 에 **이어지는 글자값**(따옴표 셋 다)에서 `**` 와 백틱을 센다.
 *  · 주석은 **안 본다** — 주석의 마크다운은 화면에 안 나간다(이 파일의 머리말이 그 증거다).
 *    ⚠ `stripComments` 를 먼저 돌리면 줄 번호가 어긋나므로 **줄 단위**로 걷는다.
 *
 * ── 못 재는 것 (적어 둔다) ─────────────────────────────────────────────────
 *  · 여러 줄에 걸친 글자값은 **첫 줄만** 본다. 템플릿 글자가 줄을 넘기면 샌다.
 *  · 변수에 담아 넘기는 글(`const s = '…'; info={s}`)은 못 본다.
 *  ⇒ 그래서 이것은 **그물**이지 증명이 아니다. 그물이 없던 자리에 그물을 친다.
 */

/** `info=` · `help:` · `tip:` 뒤의 글자값 — 한 줄 안에서만. */
const PROP = /\b(info|help|tip)\s*[=:]\s*(?:\{)?\s*(['"`])((?:\\.|(?!\2).)*)\2/g

/** 걷는 곳 — 화면 조각 전부(두 앱). 공유 키트도 같은 규칙을 받는다. */
const DIRS = ['../web-astryx/app', '../web-astryx/src', 'app', 'components']

type Hit = { file: string; line: number; prop: string; text: string; why: string }

export function markdownInUiStrings(source: string, rel: string): Hit[] {
  const out: Hit[] = []
  source.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    //   주석 줄은 건너뛴다 — 화면에 안 나간다.
    if (line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) return
    PROP.lastIndex = 0
    for (let m = PROP.exec(raw); m != null; m = PROP.exec(raw)) {
      const [, prop, , text] = m
      const why = text.includes('**') ? '굵게(**)' : text.includes('`') ? '백틱(`)' : ''
      if (why) out.push({ file: rel, line: i + 1, prop: prop as string, text, why })
    }
  })
  return out
}

function scan(): Hit[] {
  const out: Hit[] = []
  for (const d of DIRS) {
    const dir = path.join(ROOT, d)
    if (!fs.existsSync(dir)) continue
    for (const f of walk(dir, ['.tsx', '.ts'])) {
      out.push(...markdownInUiStrings(fs.readFileSync(f, 'utf8'),
        path.relative(ROOT, f).split(path.sep).join('/')))
    }
  }
  return out
}

/**
 * **톱니** — 이 자를 세운 날(2026-12-01) 이미 서 있던 자리. **줄기만 한다.**
 *
 * ⚠ 다섯 가운데 셋은 **0 으로 내려갔다** [2026-12-15 글 규약 패스] — 그 셋의
 *   별표를 걷었다. 남은 둘은 옛 앱의 flow 하나와 scan 하나다.
 *   남의 탭을 이 커밋에서 고치지 않는다 — 고치는 사람이 **제 수를 내려 적는다**.
 * ⚠ 줄 번호가 아니라 **파일당 건수**로 센다. 줄은 옮겨 다니고 건수는 안 그렇다.
 */
const KNOWN: Record<string, number> = {
  '../web-astryx/app/(shell)/risk/backtest/_Book.tsx': 0,
  '../web-astryx/app/(shell)/risk/sim/_Sim.tsx': 0,
  '../web-astryx/app/(shell)/today/_BriefView.tsx': 0,
  'app/(shell)/flow/_Board.tsx': 1,
  'app/(shell)/scan/rv/RvTables.tsx': 1,
}

describe('화면 글에 마크다운이 없다', () => {
  it('새 `**`·백틱이 0건 — 톱니는 줄기만 한다', () => {
    const got = new Map<string, Hit[]>()
    for (const h of scan()) got.set(h.file, [...(got.get(h.file) ?? []), h])
    const bad: string[] = []
    for (const [file, hits] of got) {
      const allow = KNOWN[file] ?? 0
      if (hits.length > allow) {
        bad.push(
          `${file}: ${hits.length} > 허용 ${allow} — ` +
            hits.map((h) => `${h.line}행 ${h.prop} ${h.why}`).join(' · '),
        )
      }
    }
    //   ★ 고쳐 놓고 수를 안 내리면 톱니가 풀린다 ⇒ 줄었을 때도 빨갛다.
    for (const [file, allow] of Object.entries(KNOWN)) {
      const n = got.get(file)?.length ?? 0
      if (n < allow) bad.push(`${file}: ${n} < 허용 ${allow} — 고쳤으면 **수를 내려 적어라**`)
    }
    expect(bad, bad.join('\n')).toEqual([])
  })

  it('FLOW 두 화면에는 **0건**이다', () => {
    const mine = scan().filter((h) => h.file.includes('/flow/') && h.file.startsWith('../'))
    const lines = mine.map((h) => `${h.file}:${h.line} ${h.prop} ${h.why} — ${h.text.slice(0, 60)}`)
    expect(lines, lines.join('\n')).toEqual([])
  })

  //   ★★★ **초록은 아무것도 증명하지 않는다** — 심어서 울리는지 본다(이 리포의 규율).
  it('심은 결함에 빨개진다 — 굵게', () => {
    const hits = markdownInUiStrings(`<Panel info="합이 **둘**이다" />`, 'x.tsx')
    expect(hits).toHaveLength(1)
    expect(hits[0]?.why).toBe('굵게(**)')
  })

  it('심은 결함에 빨개진다 — 백틱', () => {
    const hits = markdownInUiStrings("const c = [{label: 'a', help: '원천의 `전체` 칸'}]", 'x.tsx')
    expect(hits).toHaveLength(1)
    expect(hits[0]?.why).toBe('백틱(`)')
  })

  it('주석의 마크다운은 **안** 센다 — 화면에 안 나간다', () => {
    expect(markdownInUiStrings('  //   info: `전체` 는 **합**이다', 'x.tsx')).toEqual([])
    expect(markdownInUiStrings(' *  help: **굵게** 적어도 된다', 'x.tsx')).toEqual([])
  })

  it('깨끗한 글은 안 센다', () => {
    expect(markdownInUiStrings(`<Panel info="원천의 「전체」 칸 — 주체가 아니라 합이다" />`, 'x.tsx'))
      .toEqual([])
  })
})
