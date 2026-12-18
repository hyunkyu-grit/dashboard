import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { rateWord, regimeSince, signalWord } from '../../web-astryx/app/(shell)/scan/sleeve/_blend'
import { DUMP_TIMES, nextRun, remainWord } from '../../web-astryx/app/(shell)/scan/sleeve/_sched'
import { logRows, when } from '../../web-astryx/app/(shell)/scan/sleeve/_events'

/**
 * SCAN › Momentum — **두 구멍이 「초록으로」 통과하고 있었다** (2026-12-02 · 레인 B).
 *
 * ★★★ 왜 생겼나. 둘 다 「검사가 없어서」가 아니라 **있는 검사가 그 자리를 안 봤기** 때문이다:
 *   ① `50/50 합성` 줄이 네 칸 다 `-` 였다. 널 전파도 열쇠 어긋남도 날짜 어긋남도 **아니고**
 *      화면이 그 줄을 **리터럴 `MISSING` 으로 박아** 뒀다(`_Signals.tsx` 의 그 줄은
 *      `d.signals` 의 어떤 칸도 읽지 않았다). 근거로 댄 `absent['sleeve.signals.blend']` 는
 *      **덤프에 없고**(absent 는 원장 줄 하나뿐) `macroLevel` 은 `current` 다.
 *      그리고 `guards/sleeve.test.ts:182-192` 는 「서 있다」 가지에서 `blendWhy` 가 falsy 인
 *      것만 보고 **`blend` 가 수인지는 안 본다** ⇒ 「서 있는데 수가 없는」 상태가 통과했다.
 *   ② `Event Log` 판이 아예 없었다 — 원천이 없다는 판정은 **맞았다**. 흉내 내는 대신
 *      작업(`scripts/dump_scan_ta.py::log_run`)에 **덧쓰기 기록**을 더해 원천을 만들었다.
 *
 * ⚠ 이 자가 **못 보는 것**: 그려진 픽셀. 「칠한 점 > 0」이 「보인다」가 아니라는 교훈
 *   (`docs/OWNER_RULES.md` §8.1 ⒞)대로 **1920×911 스크린숏**이 그 몫을 진다.
 */

const SLEEVE = path.join(
  import.meta.dirname, '..', '..', 'web-astryx', 'app', '(shell)', 'scan', 'sleeve',
)
const read = (f: string) => fs.readFileSync(path.join(SLEEVE, f), 'utf8')

/** 주석을 걷는다 — 「무엇을 금지했다」고 적은 **설명문**이 코드로 세어지면 안 된다. */
function code(s: string): string {
  return s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

describe('Momentum — 50/50 합성 줄', () => {
  /*  ★★★ **①·② 가 2026-12-02 에 없어졌다 — 덮던 명제는 자리를 옮겼다** [OWNER 1.2].
   *
   *  그 둘은 `_blend.ts::blend5050`(화면 쪽 유도)의 **단위시험**이었다. 오너가
   *  「the momentum engine publishes the blend key …; **remove the UI-side computation**」
   *  이라 정해 그 함수를 지웠으므로 시험할 대상이 없다. **지우고 끝내지 않고** 같은 명제가
   *  어디서 지켜지는지를 적는다 — 안 적으면 다음 사람이 「검사가 줄었다」로 읽는다:
   *
   *    ① 「두 다리가 다 있으면 수가 선다」
   *       → `apps/web/guards/sleeve-blend.test.ts` (덤프의 **값**을 본다 · 심은 결함 4/4)
   *       → `sauron-v2 tests/test_sleeve.py::TestBlendIsEngineSide` (식 = 0.5/0.5)
   *    ② 「다리가 없으면 0 이 아니라 못 잼」
   *       → `sauron-v2` 쪽 `_mean_finite` 시험(`nan` → `None`)과 엔진의 `None` 전파
   *    ★ 「테너마다 다른 수다」도 ① 의 두 자리가 같이 센다(`rows[]` 를 테너마다 본다).
   */
  it('③ 화면이 그 줄을 **리터럴로 박아 두지 않는다** — 고치기 전의 모양', () => {
    const body = code(read('_Signals.tsx'))
    const i = body.indexOf("id: 'blend'")
    expect(i, "blend 줄이 사라졌다").toBeGreaterThan(-1)
    const block = body.slice(i, i + 420)
    //   ⛔ 앞 판: `a: MISSING, at: MISSING, b: MISSING, bt: MISSING` — 부호 칸 둘이
    //      덤프를 **안 읽고** 대시를 박았다. 부호 칸(`a`·`b`)이 리터럴이면 다시 그 모양이다.
    expect(block, 'a 칸이 다시 리터럴 MISSING 이다').not.toMatch(/\ba:\s*MISSING\b/)
    expect(block, 'b 칸이 다시 리터럴 MISSING 이다').not.toMatch(/\bb:\s*MISSING\b/)
    //   두 다리에서 셈한다는 사실이 코드에 있어야 한다.
    /*  ★ **묻는 것이 바뀌었다** [OWNER 2026-12-02 1.2]. 앞 판은 「혼합을 **셈하는** 자를
        부르나」(`blend5050(`)를 봤다 — 이제 그 셈이 화면에 **있으면 안 된다**. 물음은
        「엔진의 열쇠를 **읽나**」이고, 셈이 돌아오는 것은 `sleeve-blend.test.ts` 가 막는다. */
    expect(body, '엔진의 혼합 열쇠를 안 읽는다').toContain('blendRate')
    expect(body, '화면이 혼합을 다시 셈한다').not.toContain('blend5050(')
  })

  it('④ 부호 공간 둘이 **반대**다 — 뒤집힌 말풍선이 이 자리의 사고였다', () => {
    //   금리 공간: 음수 = 금리 하락 = 리시브. 신호 공간: 양수 = 리시브(v2 계열이 −bp 다).
    expect(rateWord(-1)).toBe('리시브')
    expect(rateWord(+1)).toBe('페이')
    expect(signalWord(-1)).toBe('페이')
    expect(signalWord(+1)).toBe('리시브')
    //   0 은 **중립이고 못 잼이 아니다**. null 은 못 잼이다.
    expect(rateWord(0)).toBe('중립')
    expect(signalWord(0)).toBe('중립')
    expect(rateWord(null)).toBe('-')
    expect(signalWord(undefined)).toBe('-')

    //   ⛔ 「+1 이 리시브」를 **금리 공간 설명문에** 다시 적으면 그 사고가 돌아온다.
    const sig = read('_Signals.tsx')
    expect(sig, '금리 공간에 「+1 이 리시브」가 다시 적혔다').not.toMatch(
      /금리 방향이고 \+1 이 리시브/,
    )
  })
})

describe('Momentum — 실행 기록', () => {
  const events = [
    { ts: '2026-12-01T08:56:42+09:00', tag: 'RUN', msg: '한 바퀴 — 종목 2' },
    { ts: '2026-12-01T22:45:10+09:00', tag: 'WARN', msg: '가드 떨어짐 x' },
    { ts: '2026-11-30T08:45:01+09:00', tag: 'DATA', msg: '원천 y behind' },
  ]

  it('① 실행 이력에서 줄이 선다 — **최신 먼저**', () => {
    const rows = logRows(events)
    expect(rows.length).toBe(3)
    expect(rows.map((r) => r.tag), '최신 먼저가 아니다').toEqual(['WARN', 'RUN', 'DATA'])
    expect(rows[0].when).toBe('12-01 22:45')
    expect(rows[2].when).toBe('11-30 08:45')
    //   열쇠가 겹치면 React 가 줄을 섞는다 — 같은 시각 사건이 여럿이라 실제로 겹칠 수 있다.
    expect(new Set(rows.map((r) => r.id)).size).toBe(3)
  })

  it('② 이력이 없으면 **빈 줄 묶음**이다 — 지어낸 줄이 0 이다', () => {
    expect(logRows([])).toEqual([])
    expect(logRows(null)).toEqual([])
    expect(logRows(undefined)).toEqual([])
  })

  it('③ 못 읽는 시각은 **삼키지 않고 원문**으로 둔다', () => {
    expect(when('어제')).toBe('어제')
  })

  it('④ 판이 **그 원천에서만** 선다 — 다른 사실을 사건처럼 적지 않는다', () => {
    const log = code(read('_Log.tsx'))
    expect(log, '이력 대신 다른 것을 그린다').toContain('logRows(events)')
    //   ⛔ 줄이 없으면 **빈 상태**다. `generated`·`absent` 로 흉내 내면 없는 사건을 짓는 것이다.
    expect(log, '빈 상태가 없다 — 빈 칸을 무엇으로 메우고 있나?').toContain('Absent')
    expect(log, 'generated 를 사건처럼 쓴다').not.toMatch(/\bgenerated\b/)
    //   ⛔ 셸 명령을 빈 칸에 적지 않는다 [OWNER 2026-12-01 15:30].
    expect(log, '빈 칸에 셸 명령이 적혔다').not.toMatch(/python |pnpm /)

    //   화면이 그 판을 **실제로 세운다**(부품만 있고 안 쓰면 아무것도 안 고친 것이다).
    const mon = code(read('_Monitor.tsx'))
    expect(mon, '실행 기록 판을 안 세운다').toContain('<EventLog')
    const page = code(read('page.tsx'))
    expect(page, '이력을 읽어 넘기지 않는다').toContain('readScanTaRuns()')
  })

  it('⑤ 작업이 **덧쓰기**로 적고 FLIP 을 안 짓는다', () => {
    const job = fs.readFileSync(
      path.join(import.meta.dirname, '..', 'scripts', 'dump_scan_ta.py'), 'utf8',
    )
    expect(job, '기록 쓰는 자가 없다').toContain('def log_run(')
    //   ⛔ 덮어쓰면 기록이 아니다 — 지난 줄을 읽어서 뒤에 붙여야 한다.
    expect(job, '지난 줄을 안 읽는다 — 덮어쓰고 있나?').toMatch(/old = json\.loads\(/)
    //   ⛔ FLIP 은 TS 쪽 평가기의 판정이다. 파이썬이 SMA 를 다시 셈하면 같은 수가 두 자리에 생긴다.
    const body = '\n'.concat(job).replace(/\n\s*#.*/g, '')
    expect(body, '작업이 FLIP 을 짓는다 — 그 판정은 추세 모듈 몫이다').not.toContain('"FLIP"')
  })
})

describe('Momentum — 다음 실행', () => {
  it('① 예약 시각이 **등록 스크립트와 같다** — 사본이 낡으면 빨개진다', () => {
    const ps1 = fs.readFileSync(
      path.join(import.meta.dirname, '..', 'scripts', 'register_dump_tasks.ps1'), 'utf8',
    )
    //   `Argus-dump-{morning,sql,evening}` 셋만 — 호가(1분마다)는 이 화면의 작업이 아니다.
    const at = [...ps1.matchAll(/Name = 'Argus-dump-(morning|sql|evening)';\s*At = '(\d\d:\d\d)'/g)]
      .map((m) => m[2])
      .sort()
    expect(at.length, '등록 스크립트에서 시각을 못 긁었다').toBe(3)
    expect([...DUMP_TIMES].sort(), '화면의 예약 시각이 등록 스크립트와 어긋난다').toEqual(at)
  })

  it('② 지난 시각은 **다음 것**으로 넘어간다 · 주말은 월요일로', () => {
    //   화요일 09:00 → 같은 날 16:10
    const tue = new Date(2026, 11, 1, 9, 0)
    expect(nextRun(tue)?.at).toBe('16:10')
    expect(nextRun(tue)?.inDays).toBe(0)
    expect(nextRun(tue)?.minutes).toBe(430)
    //   정확히 그 분이면 **지난 것으로 본다** — 「0분 남음」이 영영 안 뜬다.
    expect(nextRun(new Date(2026, 11, 1, 16, 10))?.at).toBe('22:45')
    //   금요일 23:00 → 월요일 08:45 (사흘 뒤)
    const fri = new Date(2026, 11, 4, 23, 0)
    expect(fri.getDay(), '달 설정이 틀렸다 — 금요일이 아니다').toBe(5)
    expect(nextRun(fri)?.inDays).toBe(3)
    expect(nextRun(fri)?.at).toBe('08:45')
  })

  it('③ 남은 때는 **분을 늘 적는다**', () => {
    expect(remainWord(430)).toBe('7시간 10분')
    expect(remainWord(47)).toBe('47분')
    expect(remainWord(180), '3시간 0분인지 3시간 59분인지 모르게 적는다').toBe('3시간 0분')
    expect(remainWord(1500)).toBe('1일 1시간 0분')
  })
})

describe('Momentum — 국면 시작', () => {
  const dates = ['01-01', '01-02', '01-03', '01-04', '01-05']

  it('① 국면이 바뀐 **다음 날**이 시작일이다', () => {
    const r = regimeSince(['sell', 'sell', 'buy', 'buy', 'buy'], dates)
    expect(r).toEqual({ day: '01-03', days: 3, word: 'buy' })
  })

  it('② 창 안에서 한 번도 안 바뀌었으면 **못 잼**이다 — 창의 첫날이 아니다', () => {
    expect(regimeSince(['buy', 'buy', 'buy'], dates), '창의 첫날을 시작일로 적었다').toBeNull()
  })

  it('③ 창이 덜 찬 구간(null)은 못 잼이다', () => {
    expect(regimeSince([null, null, 'buy'], dates)).toBeNull()
    expect(regimeSince(['buy', 'buy', null], dates)).toBeNull()
    expect(regimeSince([], [])).toBeNull()
  })
})
