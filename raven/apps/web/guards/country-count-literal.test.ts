import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, walk } from './_source'

/* **나라·지표 수를 글자로 적지 않는다** — 다시는 드리프트하지 않는다.
 *
 * [OWNER 2026-11-06] 「11-04 이후 「나라 여섯」·「다섯 나라 × 지표 열셋」이 다섯 자리에
 * 글자로 박혀 있었다. 숫자 리터럴이 나라/개국/지표/countries 낱말 몇 글자 안에 붙어
 * 있으면 잡는 게이트 시험을 추가해라.」
 *
 * ── 범위: **체계의 실제 파일** + import 자동 포함 (2026-11-06 두 번째 조사) ─────────
 * `app/`+`lib/` 전체를 단순 근접 규칙으로 훑으면 203건 — 대부분이 동음이의·복합어
 * (지표물·기술지표·나라당·2Y/10Y·날짜·「열」=10 또는 칸)다. ⇒ **범위를 이 체계가 실제로
 * 사는 파일로 좁힌다.** `FLOOR`(2026-11-06 손으로 확인한 열)와, `app/`+`lib/` 아래에서
 * `lib/flag.ts`·`lib/econCols.ts`·`lib/koNum.ts` 를 **import 하는 모든 파일**의
 * **합집합**이다 — 다음에 새 화면이 이 체계를 쓰기 시작하면 범위가 저절로 늘어난다.
 * `lib/koNum.ts` 자신은 **파일째 뺀다**(파일의 일이 옛 문자열을 예로 드는 것이다).
 *
 * ── 허용목록은 **줄 번호가 아니라 (파일, 정확한 매치 글자) 쌍의 횟수**다 ──────────────
 * [OWNER 2026-11-06] 「줄 번호로 적으면 위에 줄이 늘 때마다 허용이 밀린다. 내용으로
 * 바꿔라.」 처음 판은 `file:line` 으로 적었다 — 밀리는 문제 말고 **더 나쁜 구멍**이
 * 있었다: 같은 문단에 이미 허용된 문구(「다섯 나라」)가 **하나 더** 들어와도, 줄 단위
 * 허용이 「그 줄은 이미 안다」로 넘어가 버리면 새로 생긴 쪽을 못 본다.
 * ⇒ **횟수로 센다.** 파일마다 (글자 조각) → 허용 횟수. 실제로 나온 횟수가 허용보다
 *   **많으면** 새로 생긴 것이고(줄이 어디든 상관없다), **적으면** 글이 지워졌는데
 *   허용만 남은 것(허용을 내려라). 이 리포의 ratchet 들과 같은 모양이다
 *   (`guards/calc-import.test.ts`·`guards/delta-shape.test.ts`).
 * 그룹을 셋으로 나눈다 — ★ **셋 다 매치의 «정확한 글자»로 고른다, 문단 전체가 아니다**:
 *   `six`      [OWNER] 가 2026-11-06 에 지정한 여섯
 *   `history`  **우리 수**의 옛 값을 인용한 역사 기록(「앞판은 다섯이었다」류)
 *   `thirdparty` **남의 수**(코이핀 19개국 등) — 우리 COUNTRIES/ECON_COLUMNS 와 무관
 *   `other`    이 체계와 **다른 도메인**(국고채 지표종목 수·정론지 나라 수) — 범위 파일
 *              안에 있어 걸렸을 뿐, 나라/지표 «수 체계» 자체와 관계없다
 *
 * ── 심은 결함 둘로 증명한다(`guards/plant.py`) ───────────────────────────────────
 *   ① `lib/ia.ts` 에 「다섯 나라」를 **새 자리**에 심는다 — 전에 없던 문구.
 *   ② `macro/global/page.tsx` 에 이미 허용된 「다섯 나라」를 **한 번 더** 심는다 —
 *      «같은 문단 안에 하나 더」가 여전히 빨개지는지, 횟수 설계가 실제로 막는지.
 */

//   한글 **고유수사** — `lib/koNum.ts` 와 같은 집합. 「열」 단독은 뺀다(10 과 칸의
//   동음이의). 합성(열하나~열다섯)은 남긴다.
const KO_NUM = '하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열하나|열둘|열셋|열넷|열다섯'

//   숫자: 테너(2Y·10Y)·날짜(11-04)·종류 수(12종)·기사 수(26건)를 뺀다. `(?<![-\d])` 와
//   `(?!\d)` 로 다중 자리 수의 일부만 걸리는 것도 막는다(「11-03」의 「3」만 걸리던 사고).
const NUM = `(?:(?<![-\\d])\\d+(?!\\d)(?![Y년종건-])|(?<!표 )(?<!칸 )${KO_NUM})`

//   낱말: 복합어로 다른 뜻이 되는 자리를 뺀다 — 지표물(채권) · 기술지표/경제지표(다른
//   도메인) · 나라당/마다/별(비율) · 하나라도류(나라가 묻힘).
const WORD = `(?:(?<!하)나라(?!당|마다|별)|개국|(?:(?<!기술)(?<!경제)지표(?!물))|countries|country)`
const GAP = 8
//   ★ **줄 하나에 매치가 둘 이상일 수 있다**(`econCols.ts:5` 의 「나라 다섯」+「지표
//     열셋」). `g` 로 **전부** 찾는다 — 첫 매치만 보면 같은 줄의 둘째 매치를 놓친다.
const PAIR_SRC = `(${NUM})(.{0,${GAP}}?)(${WORD})|(${WORD})(.{0,${GAP}}?)(${NUM})`

/**
 * **바닥(floor)** — 2026-11-06 조사에서 손으로 확인한 열 파일. 자동 스캔과 **합집합**을
 * 낸다 — 바닥에서 빠지는 파일은 없다. (`components/Flag.tsx` 는 `app/`+`lib/` 훑기
 * 범위 밖이라 바닥에 **반드시 남아야** 한다.)
 */
const FLOOR = [
  'lib/flag.ts',
  'lib/econCols.ts',
  'lib/home.ts',
  'lib/ia.ts',
  'app/(shell)/home/now/page.tsx',
  'app/(shell)/home/now/GlobalYields.tsx',
  'app/(shell)/macro/dash/page.tsx',
  'app/(shell)/macro/dash/EconTable.tsx',
  'app/(shell)/macro/global/page.tsx',
  'components/Flag.tsx',
]

/** `app/`+`lib/` 아래에서 `flag.ts`·`econCols.ts`·`koNum.ts` 를 **import 하는** 파일. */
const IMPORTS_SYSTEM = /from\s+['"](?:@\/lib\/(?:flag|econCols|koNum)|\.\/?(?:flag|econCols|koNum))['"]/

function scopeFiles(): string[] {
  const found = new Set<string>()
  for (const base of ['app', 'lib']) {
    for (const abs of walk(path.join(ROOT, base), ['.ts', '.tsx'])) {
      const rel = path.relative(ROOT, abs).split(path.sep).join('/')
      if (rel.endsWith('.test.ts') || rel.endsWith('.test.tsx')) continue
      if (rel === 'lib/flag.ts' || rel === 'lib/econCols.ts' || rel === 'lib/koNum.ts') continue
      const code = fs.readFileSync(abs, 'utf8')
      if (IMPORTS_SYSTEM.test(code)) found.add(rel)
    }
  }
  for (const rel of FLOOR) found.add(rel)
  found.delete('lib/koNum.ts')
  return [...found].sort()
}

const SCOPE = scopeFiles()

type Group = 'six' | 'history' | 'thirdparty' | 'other'
type AllowEntry = { count: number; group: Group; reason: string }

/**
 * [파일][정확한 매치 글자] → 허용 횟수·분류·까닭.
 *
 * ★ 키는 **정규식이 실제로 잡는 글자 그대로**다(공백·마크다운 `**` 포함) — 코드에서
 *   복붙했다. 글이 조금이라도 바뀌면 횟수가 안 맞고, 그게 **낡은 허용**을 잡아낸다.
 */
const ALLOW: Record<string, Record<string, AllowEntry>> = {
  'app/(shell)/home/now/page.tsx': {
    '나라 **일곱': { count: 1, group: 'six', reason: '11-03 「오너 결정 원장」 표 — 명세(일곱) 대 리포(다섯) 대조' },
  },
  'app/(shell)/home/now/GlobalYields.tsx': {
    '나라 **다섯': { count: 1, group: 'six', reason: '[OWNER 2026-11-04] 「그럼 호주 빼버리자」 원문 인용' },
    //   ⬇ 2026-11-12 표 배치 레인이 머리말을 다시 쓰면서 **「나라 — 다섯」이 사라졌다**
    //     (`CLAUDE.md` 절 제목 인용을 「우리가 보는 나라」로 줄였다). 글이 지워졌으므로
    //     허용도 **같이 내린다** — 안 내리면 그 글자가 조용히 되살아날 자리가 남는다.
  },
  'app/(shell)/macro/global/page.tsx': {
    '8개국': { count: 1, group: 'six', reason: '2026-11-04 에 8→5 가 된 역사를 적은 파일 머리말' },
    //   ★ 「다섯 나라」가 이 파일에 **두 번** 나온다 — 전부 역사/설명.
    //     셋째가 생기면(같은 글자라도) 이 수를 넘어 **빨개진다** — 그게 이 설계의 요점이다.
    //     ⬇ 2026-11-09 창 스크롤 레인이 셋 → **둘**로 내렸다(패널 둘이 `macro/moves`·
    //       `macro/policy` 로 나갔다). 같은 레인이 아래 둘을 **지웠다**:
    //         「11 · 행 나라」·「나라는 그 뒤 다섯」 — 두 문구는 전일 변화 행렬 주석이고
    //         `macro/moves/page.tsx` 로 **글째 옮겨 갔다**. 그 파일은 `flag`·`econCols`·
    //         `koNum` 을 안 읽어 이 자의 범위(`scopeFiles`)에 안 든다 ⇒ 범위 밖으로
    //         나간 것이고 지워진 것이 아니다. 그 화면이 나중에 나라 수를 세기 시작하면
    //         범위에 저절로 들어오고 그때 허용이 필요해진다.
    '다섯 나라': { count: 2, group: 'history', reason: '2026-11-04 「여덟 → 다섯」 역사 — 고르개 기본값과 히트맵 반례 두 자리' },
  },
  'lib/econCols.ts': {
    '나라 다섯': { count: 1, group: 'six', reason: '파생 규칙을 설명하며 고친 옛 문자열을 예로 든다' },
    '지표 열셋': { count: 1, group: 'history', reason: '위와 같은 문장의 둘째 숫자' },
  },
  'app/(shell)/macro/dash/page.tsx': {
    '나라 여섯': { count: 1, group: 'six', reason: '파생 규칙을 설명하며 고친 옛 문자열을 예로 든다' },
    '지표 열셋': { count: 1, group: 'history', reason: '위와 같은 문장의 둘째 숫자' },
    '19나라': { count: 1, group: 'thirdparty', reason: '코이핀(제3자)의 나라 수 — 우리 COUNTRIES 와 무관' },
  },
  'app/(shell)/macro/dash/EconTable.tsx': {
    '19나라': { count: 1, group: 'thirdparty', reason: '코이핀(제3자)의 나라 수 — 우리 COUNTRIES 와 무관' },
  },
  'lib/home.ts': {
    '나라 **다섯': { count: 1, group: 'history', reason: 'Global Yields 명세 인용 — GlobalYields.tsx:10 과 같은 역사' },
  },
  'lib/ia.ts': {
    '여섯 나라': { count: 1, group: 'history', reason: ':348 을 고치며 단 설명 주석 — 고친 옛 문자열을 예로 든다' },
    '지표 13': { count: 1, group: 'history', reason: '위와 같은 문장의 둘째 숫자' },
    '2012~) · 지표': { count: 1, group: 'other', reason: '국고채 지표종목(벤치마크) 수 — 나라/지표 수 체계와 다른 도메인' },
    '13개국': { count: 1, group: 'other', reason: '뉴스 수집 원천(정론지) 나라 목록 — COUNTRIES 와 다른 체계' },
  },
}

/** `lib/flag.ts:66` — 「나라」와 「다섯」이 **두 줄**에 걸려 이 자의 한 줄짜리 근접
 *  규칙이 원래 못 잡는다. [OWNER] 가 지정한 여섯 중 하나라 문서화만 해 둔다 — 횟수
 *  체계 밖이다(매치가 0 건이라 셀 것이 없다). */
const INERT_SIX = { file: 'lib/flag.ts', line: 66, reason: 'SIX→COUNTRIES 개명을 적은 두 줄짜리 문단' }

type Hit = { file: string; line: number; snippet: string }

function scan(): Hit[] {
  const hits: Hit[] = []
  const re = new RegExp(PAIR_SRC, 'gi')
  for (const rel of SCOPE) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    text.split('\n').forEach((ln, idx) => {
      re.lastIndex = 0
      let m: RegExpExecArray | null
      // biome-ignore lint/suspicious/noAssignInExpressions: 전부 찾는 표준 꼴
      while ((m = re.exec(ln))) {
        hits.push({ file: rel, line: idx + 1, snippet: m[0] })
        if (m.index === re.lastIndex) re.lastIndex++ // 빈 매치 무한루프 방지
      }
    })
  }
  return hits
}

/**
 * 파일 → (스니펫 → 횟수·줄). **문자열을 이어 붙인 키를 다시 쪼개지 않는다** — 스니펫
 * 자체에 공백이 든다(「나라 다섯」). 구분자를 NUL 로 썼더라도 `split()` 은 결과 타입이
 * `string | undefined` 라 인덱스에 못 쓴다. 파일별로 중첩한 맵이면 쪼갤 일이 없다.
 */
function tally(hits: Hit[]): Map<string, Map<string, { count: number; lines: number[] }>> {
  const byFile = new Map<string, Map<string, { count: number; lines: number[] }>>()
  for (const h of hits) {
    const perSnippet = byFile.get(h.file) ?? new Map<string, { count: number; lines: number[] }>()
    const cur = perSnippet.get(h.snippet) ?? { count: 0, lines: [] }
    cur.count += 1
    cur.lines.push(h.line)
    perSnippet.set(h.snippet, cur)
    byFile.set(h.file, perSnippet)
  }
  return byFile
}

describe('나라·지표 수 — 글자로 적지 않는다', () => {
  it('자동 범위가 바닥에서 하나도 빠뜨리지 않는다', () => {
    for (const rel of FLOOR) {
      expect(SCOPE, `${rel} 가 바닥인데 최종 범위에서 빠졌다`).toContain(rel)
    }
    const added = SCOPE.filter((rel) => !FLOOR.includes(rel))
    // eslint-disable-next-line no-console
    console.log(
      `[country-count-literal] 바닥 ${FLOOR.length} · 자동 추가 ${added.length}` +
        (added.length ? `: ${added.join(', ')}` : ''),
    )
  })

  it('범위의 파일이 전부 존재한다 (0 개면 통과가 아니다)', () => {
    expect(SCOPE.length, '범위가 비었다').toBeGreaterThan(0)
    for (const rel of SCOPE) {
      expect(fs.existsSync(path.join(ROOT, rel)), `${rel} 가 없다 — 범위를 고쳐라`).toBe(true)
    }
  })

  it('허용 횟수를 넘는 (파일, 글자) 짝이 없다 — **새로 생긴 것**', () => {
    const counted = tally(scan())
    const bad: string[] = []
    for (const [file, perSnippet] of counted) {
      for (const [snippet, { count, lines }] of perSnippet) {
        const allow = ALLOW[file]?.[snippet]
        const limit = allow?.count ?? 0
        if (count > limit) {
          bad.push(
            `  ${file} 「${snippet}」: ${count}번 나왔는데 허용 ${limit}번 (줄 ${lines.join(',')}) ` +
              `← 파생하거나 까닭을 ALLOW 에 적어라`,
          )
        }
      }
    }
    expect(bad, bad.join('\n')).toEqual([])
  })

  it('허용 횟수가 실제보다 많지 않다 — **글이 지워졌는데 허용만 남지 않는다**', () => {
    const counted = tally(scan())
    const stale: string[] = []
    for (const [file, snippets] of Object.entries(ALLOW)) {
      for (const [snippet, entry] of Object.entries(snippets)) {
        const actual = counted.get(file)?.get(snippet)?.count ?? 0
        if (actual < entry.count) {
          stale.push(`  ${file} 「${snippet}」: 허용 ${entry.count}번인데 실제 ${actual}번 — 허용을 내려라`)
        }
      }
    }
    expect(stale, stale.join('\n')).toEqual([])
  })

  it('지정한 여섯이 전부 분류돼 있다 — `six` 그룹 다섯 + INERT 하나', () => {
    const sixEntries = Object.entries(ALLOW).flatMap(([file, snippets]) =>
      Object.entries(snippets)
        .filter(([, e]) => e.group === 'six')
        .map(([snippet]) => `${file}:${snippet}`),
    )
    expect(sixEntries.length, `six 그룹이 다섯이 아니다: ${sixEntries.join(', ')}`).toBe(5)
    expect(fs.existsSync(path.join(ROOT, INERT_SIX.file)), 'INERT 파일이 없다').toBe(true)
  })

  it('「하나라도」류는 패턴으로 걸러진다 — 허용목록에 없다', () => {
    const probe = '하나라도 있으면 다섯 나라 중 하나라서 된다'
    const re = new RegExp(PAIR_SRC, 'gi')
    const matches = [...probe.matchAll(re)].map((m) => m[0])
    expect(matches.some((m) => m.includes('하나라')), '하나라도류가 패턴을 피하지 못했다').toBe(false)
  })
})
