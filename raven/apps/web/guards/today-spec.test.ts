import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, stripComments } from './_source'
import { TONE_TEXT } from '../../web-astryx/src/ui/finance/semantics'

/* TODAY 장전 한 장 — **2026-11-23 재설계가 되녹지 않게** 재는 자.
 *
 * ⚠ 이 파일은 **갈아 끼운 것**이다. 앞 판은 지금은 없는 칸들(사실 줄 `factRow` · 수 타일
 *   `facts` · `key_numbers` 글줄 · 접히는 목차 · 검은 으뜸 단추 · 붙박이 레일)을 지키고
 *   있었다 — 그 칸들이 **같은 수를 네 번 적던 바로 그 구조**다. 화면이 바뀌면 그 화면을
 *   지키던 자도 같이 바뀌어야 한다. 안 바꾸면 다음 사람이 **가드를 믿고 되돌린다**.
 *
 * 이 화면의 되풀이되는 고장은 전부 **조용하다** — 화면은 멀쩡하고 수도 다 서 있다:
 *   · **같은 수가 여러 칸에 선다.** 원천이 둘 이상이면 반드시 그렇게 된다.
 *   · **측정 손잡이(`data-panel-id`)가 빠진다.** 그러면 `scripts/gate_tab.py` 가 패널을
 *     0 개 읽고 「다른 값 0」이 **아무것도 안 비교하고** 초록이 된다(실측 2026-11-18).
 *     이 리포에서 가장 비싼 거짓 초록이다.
 *   · **지난 날 글 옆에 오늘 수가 선다.** 덤프는 오늘치 한 장이라 2026-11-13 글 옆의
 *     수는 그날 수인 척한다.
 *
 * ⚠ 이 가드가 **못 재는 것**: 창이 구르나 · 어느 패널이 접혔나 · 색이 실제로 무엇이 됐나.
 *   그건 브라우저의 몫이고 `apps/web-astryx/tools/check_today_rail.py` 가 좌표로 센다.
 */

const APP = path.resolve(ROOT, '..', 'web-astryx')
const read = (rel: string): string => fs.readFileSync(path.join(APP, rel), 'utf8')
const code = (rel: string): string => stripComments(read(rel))

const VIEW = 'app/(shell)/today/_BriefView.tsx'
const BRIEF = 'app/(shell)/today/_brief.ts'
const SNAP = 'app/(shell)/today/_Snapshot.tsx'
const TICKET = 'app/(shell)/today/_RatesTicket.tsx'
const CELLS = 'app/(shell)/today/_cells.tsx'
const LIB = 'app/(shell)/today/archive/_Library.tsx'
const RAIL = 'tools/check_today_rail.py'

describe('TODAY 측정 손잡이 — 관문이 비교할 것이 있나', () => {
  /** 머리 한 줄 + **세 열의 패널 다섯**. 하나라도 빠지면 그 칸이 관문에서 통째로 사라진다. */
  const KEEP = [
    'today.head',
    'today.snapshot',
    'today.ahead',
    'today.overnight',
    'today.read',
    'today.rates',
  ] as const

  it.each(KEEP)('`%s` 가 살아 있다', (id) => {
    const src = `${code(VIEW)}\n${code(SNAP)}\n${code(TICKET)}`
    expect(src, `손잡이 ${id} 가 없다 — 관문이 그 칸을 통째로 안 본다`).toContain(id)
  })

  it('패널이 아닌 머리 줄은 `sr-panel` 을 **손으로** 단다', () => {
    const line = code(VIEW)
      .split(/\r?\n/)
      .find((l) => l.includes('data-panel-id="today.head"'))
    expect(line).toBeDefined()
    expect(line, '손잡이만으로는 관문이 패널을 못 찾는다').toContain('className="sr-panel"')
  })

  it('세 열이 **다** 손잡이를 가진다 — 한 열이라도 비면 그 열은 안 비교된다', () => {
    const v = code(VIEW)
    //   왼(SnapshotBlock · Ahead) · 가운데(Overnight · Read) · 오른(RatesTicket)
    expect(v).toContain('<SnapshotBlock')
    expect(v).toContain('<Ahead ')
    expect(v).toContain('<Overnight ')
    expect(v).toContain('<Read ')
    expect(v).toContain('<RatesTicket ')
  })

  it('★ 지운 칸들이 돌아오지 않았다 — 되살리면 같은 수가 다시 네 번 선다', () => {
    const v = code(VIEW)
    const b = code(BRIEF)
    expect(b, 'factTiles 가 돌아왔다 — 사실 줄·수 타일이 거기서 나왔다').not.toContain('factTiles')
    expect(b, 'factRow 가 돌아왔다').not.toContain('factRow')
    expect(v, 'today.points(「네 가지」 칸)는 지운 칸이다').not.toContain('today.points')
    expect(v, '「시장 숫자」 칸이 돌아왔다').not.toContain('시장 숫자')
    expect(v, '접히는 목차가 돌아왔다 — 접힌 글자는 DOM 에서 사라진다').not.toContain(
      'CollapsibleGroup',
    )
    expect(
      fs.existsSync(path.join(APP, 'app/(shell)/today/_parts.tsx')),
      '지운 둘째 판이 돌아왔다',
    ).toBe(false)
    expect(
      fs.existsSync(path.join(APP, 'src/ui/chart/TileCurve.tsx')),
      '카드마다 제 눈금을 잡던 그림이 돌아왔다',
    ).toBe(false)
  })
})

describe('SNAPSHOT — 수가 **한 자리**에서 한 번만 나온다', () => {
  it('★ 원천이 셋뿐이고 `brief_intraday`·`fx_bbg` 를 **안 섞는다**', () => {
    const b = code(BRIEF)
    expect(b).toContain('readSnapshot()')
    expect(b).toContain('closeScoreboard()')
    expect(b).toContain('readFlowFutures()')
    expect(b, 'preScoreboard 가 돌아왔다 — 그게 두 번째 원천이었다').not.toContain('preScoreboard')
    expect(b, 'fx_bbg 가 돌아왔다 — 그게 세 번째 원천이었다').not.toContain('readFxBbg')
  })

  it('`key_numbers` 를 **안 그린다** — SNAPSHOT 과 같은 수를 글자로 또 적는 줄이다', () => {
    expect(code(BRIEF), 'keyNumbers 가 돌아왔다').not.toContain('keyNumbers')
    expect(code(VIEW), '화면이 keyNumbers 를 그린다').not.toContain('keyNumbers')
  })

  it('묶음은 **다섯**이고 차례가 박혀 있다', () => {
    const b = code(BRIEF)
    const m = /const GROUPS[^=]*=\s*\[([\s\S]*?)\n]/.exec(b)
    expect(m, 'GROUPS 를 못 찾았다').not.toBeNull()
    const body = m?.[1] ?? ''
    const titles = [...body.matchAll(/title: '([^']+)'/g)].map((x) => x[1])
    expect(titles).toEqual(['美 국채', '국내', '환율', '원자재', '美 지수'])
  })

  it('★ 외국인 3선은 **앞선 장**을 고르고 **기준일을 달고** 선다', () => {
    /*  ★★★ 이 칸은 그날 글의 Rationale II 와 **다른 날**을 말한다(실측 2026-11-23: 글은
        11-19 의 `+12,827`, 덤프의 11-20 은 `+12,541`). [OWNER] 둘 다 그대로 두므로
        **날짜를 적는 것**이 그 결정의 전부다 — 날짜가 빠지면 두 수가 한 이름으로 선다.
        고칠 자리는 `imx-brief/brief/ficc_tokens.py` 이고 이 화면이 아니다. */
    const b = code(BRIEF)
    expect(b, '선물 칸이 `d < day` 로 **앞선** 장을 고르지 않는다').toMatch(/d\s*<\s*day/)
    //   날은 **칸이 들고** 있고(`asof`), 꼬리말은 블록과 **다를 때만** `snapshotOf` 가 단다.
    expect(b, '선물 칸이 제 기준일을 안 들고 있다').toMatch(/asof: f\.dates\[i]/)
    expect(b, '블록과 다른 날에 꼬리말을 안 단다').toMatch(/c\.asof !== blockAsof/)
  })

  it('★ 파생 줄의 이름이 **이웃을 따른다** — 한 묶음에 두 체계를 안 섞는다', () => {
    //   옆이 「미 2Y·미 10Y·미 30Y」(덤프의 이름)인데 이 줄만 「UST …」였다.
    const b = code(BRIEF)
    expect(b).toContain("label: '미 2s10s'")
    expect(b, '옛 이름이 남아 있다').not.toContain('UST 2s10s')
  })

  it('★ `dxy` 의 소수 자리가 **셋**으로 박혀 있다 — 단위 규칙에 맡기면 수가 바뀐다', () => {
    //   앞판 화면이 103.807 로 섰다. `pt` 규칙(두 자리)에 맡기면 103.81 이 된다.
    expect(code(BRIEF)).toMatch(/LEVEL_DIGITS[^=]*=\s*\{dxy:\s*3\}/)
  })

  it('★ 지난 날 글에는 수를 **안 붙인다** — 덤프는 오늘치 한 장이다', () => {
    const b = code(BRIEF)
    expect(b).toContain('isLatest')
    expect(b, 'isLatest 가 아니어도 수를 셈한다').toMatch(/isLatest\s*\?\s*snapshotOf\(/)
  })
})

describe('색 — **새 규칙을 만들지 않았다**', () => {
  it('★ 판정은 `toneOf` 하나다 — 부호만 보는 두 번째 함수가 없다', () => {
    const c = code(CELLS)
    expect(c).toContain('toneOf(')
    expect(c, 'signColor 류의 두 번째 판정이 생겼다').not.toMatch(/function\s+\w*[sS]ignColor/)
    //   `good` 을 받아 넘긴다 — 덤프가 적어 둔 좋/나쁨을 화면이 덮어쓰지 않는다.
    expect(c).toMatch(/good: Good/)
  })

  it('★ 칠하는 토큰이 `semantics::TONE_TEXT` 와 **같은 글자**다', () => {
    /*  stylex 는 들여온 상수를 못 편다 ⇒ 글자로 적을 수밖에 없고, 그러면 두 자리가 갈릴 수
        있다. 그 둘을 여기서 **대사한다** — 토큰 이름이 바뀌는 날 이 시험이 운다. */
    const c = read(CELLS)
    expect(c).toContain(`color: '${TONE_TEXT.good}'`)
    expect(c).toContain(`color: '${TONE_TEXT.bad}'`)
    expect(read(TICKET), '무효화 줄이 붉지 않다').toContain(`color: '${TONE_TEXT.bad}'`)
  })

  it('변화 칸에 **글리프가 없다** [OWNER 2026-11-23]', () => {
    const c = code(CELLS)
    expect(c, '화살표가 돌아왔다').not.toMatch(/arrowUp|arrowDown|↗|↘|▲|▼/)
  })

  it('수준(레벨)에는 색을 **안 입힌다** — 색은 변화분에만(캐논)', () => {
    const s = code(SNAP)
    //   수준은 **민무늬** `Text`(색 프롭도 `xstyle` 도 없다), 변화만 `Delta` 를 지난다.
    expect(s).toMatch(/<Text hasTabularNumbers textWrap="nowrap">\{c\.value\}<\/Text>/)
    expect(s).toContain('<Delta value={c.delta}')
  })
})

describe('SNAPSHOT 정렬 — 고정 폭 슬롯', () => {
  /*  재는 것은 브라우저(`tools/check_today_rail.py`)다 — 글자로는 **그려 봐야 아는 것**을
      못 센다. 여기서는 그 자가 기대는 **구조와 수**가 자리에 있나만 본다. */
  const TOOL = 'tools/check_today_rail.py'

  it('수 칸 둘이 **고정 폭 슬롯**으로 선다', () => {
    const s = code(SNAP)
    expect(s).toMatch(/const LEVEL_W = \d+/)
    expect(s).toMatch(/const CHG_W = \d+/)
    //   ★ 슬롯은 **안 줄어들어야** 한다 — `flexShrink` 가 없으면 width 를 받고도 쪼그라든다.
    expect(s).toContain('<VStack width={LEVEL_W} hAlign="end" xstyle={slot.fixed}>')
    expect(s).toContain('<VStack width={CHG_W} hAlign="end" xstyle={slot.fixed}>')
    expect(s).toMatch(/fixed: \{flexShrink: 0\}/)
  })

  it('★ 변화가 없는 줄도 **빈 슬롯**을 세운다 — 안 세우면 그 줄의 수준이 밀린다', () => {
    const s = code(SNAP)
    //   `hasDelta` 분기가 **슬롯 «안»**에 있어야 한다(슬롯째 사라지면 안 된다).
    const at = s.indexOf('<VStack width={CHG_W}')
    const close = s.indexOf('</VStack>', at)
    expect(at).toBeGreaterThan(0)
    expect(s.slice(at, close)).toContain('c.hasDelta ?')
  })

  it('★ 이름과 수가 **안 접힌다** — 접히면 줄 키가 24→40 이 되어 칸이 자란다', () => {
    const s = code(SNAP)
    expect(s.match(/textWrap="nowrap"/g)?.length, '이름·수준 둘 다 nowrap 이어야 한다').toBe(2)
  })

  it('긴 이름은 **줄이는 지도 한 곳**을 지난다 (말줄임 금지)', () => {
    const b = code(BRIEF)
    expect(b).toMatch(/const SHORT_LABEL: Record<string, string>/)
    expect(b).toContain("ndx: '나스닥'")
    expect(b).toContain("fut3y: '외인 3선'")
    //   덤프의 이름을 덮어쓰는 자리는 **한 곳**이다.
    expect(b).toContain('SHORT_LABEL[r.id] ?? r.label')
  })

  it('자가 **편차와 키**를 수로 들고 있다 — 없으면 아무것도 안 지킨다', () => {
    const t = read(TOOL)
    expect(t).toContain('ALIGN_MAX_DEV = 2.0')
    expect(t).toContain('SNAPSHOT_MAX_H = 394')
    expect(t, '접힘을 세는 자가 없다').toContain('rg.getClientRects().length')
  })
})

describe('RATES VIEW — 쪽에서 제일 무거운 칸', () => {
  it('★ 콜이 **큰 글자**다 — 배지가 아니다', () => {
    const t = code(TICKET)
    expect(t).toMatch(/<Heading level=\{1\}[^>]*>\s*\{r\?\.call/)
  })

  it('★ 티켓에는 단추도 **아카이브 링크도** 없다', () => {
    const t = code(TICKET)
    expect(t, '으뜸 단추가 돌아왔다 — 눈이 콜이 아니라 단추로 간다').not.toContain(
      'variant="primary"',
    )
    /*  ★ 「지난 장전 뷰」 를 **뺐다** [OWNER 2026-11-23] — 내비의 「아카이브」 탭이 같은
        자리로 가므로 둘째 길에 20px 을 쓰지 않는다. 그 20px 은 근거의 글자 수로 갔다
        (캡 58 → 88). 길이 살아 있는지는 브라우저 관문의 「아카이브 길」이 본다. */
    expect(t, '둘째 길이 돌아왔다 — 내비의 탭과 겹친다').not.toContain('지난 장전 뷰')
    expect(t).not.toContain('href="/today/archive"')
  })

  it('근거 번호는 **글과 같은 흐름**이다 — 칸으로 가르면 한 줄이 늘어난다', () => {
    const t = code(TICKET)
    /*  실측 2026-11-23: 번호를 `VStack width` 로 가르면 글자 폭이 20px 줄어 88자가
        세 줄에서 네 줄이 되고, 1440 에서 근거 셋이 188px → 296px (남는 자리 −54px). */
    expect(t, '번호 칸이 돌아왔다 — 글자 폭이 줄어 88자가 네 줄이 된다').not.toContain(
      'ROMAN_W',
    )
    expect(t).toContain('${ROMAN[i] ?? i + 1} ${x}')
    expect(t, '문장에서 수를 뽑고 있다 [OWNER 2026-11-23 금지]').not.toMatch(
      /\[+-\]\?\\d|match\(\s*\//,
    )
  })
})

describe('수 한 번 — **이름 붙인 예외는 하나뿐**', () => {
  /*  ★★★ 예외가 조용히 자라는 것을 막는 자리다. 이 리포는 허용량(`calc-import-allowance`)
      에서 같은 모양을 겪었다 — 자가 빨개지면 다음 사람이 **허용량을 올려** 초록을 얻는다.
      ⇒ 예외의 **이름과 크기**를 여기 못박고, 실제로 세는 자(`check_today_rail.py`)와
        **대사한다**. 둘 중 하나만 고치면 이 시험이 운다. */
  const TOOL = 'tools/check_today_rail.py'
  const tool = (): string => read(TOOL)

  it('예외의 이름과 크기가 자에 **박혀** 있다', () => {
    const t = tool()
    expect(t, '예외 선택자가 없다').toContain("EVIDENCE_SEL = '[data-today-evidence]'")
    //   근거 그림을 뺐으므로 상한은 **0** 이다 — 다시 달면 자가 운다.
    expect(t, '예외 크기가 없다 — 크기가 없으면 예외가 자란다').toContain('EVIDENCE_MAX = 0')
  })

})

describe('RATES VIEW — 본 콜 + **슬리브 띠 다섯**', () => {
  it('띠가 다섯 줄을 **차례대로** 세운다', () => {
    const b = code(BRIEF)
    const m = /const SLEEVE_TITLE[^=]*=\s*\[([\s\S]*?)\n]/.exec(b)
    expect(m, 'SLEEVE_TITLE 을 못 찾았다').not.toBeNull()
    const ids = [...(m?.[1] ?? '').matchAll(/id: '([^']+)'/g)].map((x) => x[1])
    expect(ids).toEqual(['duration', 'curve', 'fly', 'spread', 'credit'])
  })

  it('★ 옛 날(슬리브 없음)은 **「이전 형식」**이다 — 빈 다섯으로 꾸미지 않는다', () => {
    const b = code(BRIEF)
    //   `null` 을 그대로 흘려보낸다(빈 배열로 바꾸면 「뷰 없음 다섯」과 구별이 안 된다).
    expect(b).toMatch(/if \(!raw\) return null/)
    expect(code(TICKET)).toContain('이전 형식')
    expect(code(TICKET)).toMatch(/sleeves === null/)
  })

  it('「뷰 없음」은 **줄을 세운 채** 적는다', () => {
    const t = code(TICKET)
    expect(t).toContain('뷰 없음')
    //   생성기가 빈 글자 대신 `-` 를 넣는 날이 있다 — 둘 다 「없음」으로 읽는다.
    expect(code(BRIEF)).toMatch(/BLANK = new Set\(\['', '-', 'no view']\)/)
  })

  it('까닭은 **말풍선**이다 — 줄에 적으면 다섯 줄이 열다섯 줄이 된다', () => {
    const t = code(TICKET)
    expect(t).toContain('<Tooltip content={s.why}>')
  })

  it('근거 수는 생성기가 찍어 보낸 것을 **그대로** 쓴다 — 화면이 다시 안 셈한다', () => {
    expect(code(BRIEF)).toContain('keyText')
    expect(code(TICKET)).toContain('{s.keyText')
  })

  it('★ 캡이 **자의 고정물과 같은 수**다 — 둘이 갈리면 「맞춰 놓고 넘친다」', () => {
    /*  오른쪽 칸(589px)에 본 콜 + 다섯 줄이 들어가는 한계를 **재서** 정했다.
        생성기 스키마와 자의 고정물이 갈리면 재는 수가 쓰는 수와 달라진다. */
    const fx = JSON.parse(read('tools/today_worst_case.json')) as {
      ticket: {caps: Record<string, number>}
    }
    const caps = fx.ticket.caps
    expect(caps.trade).toBe(20)
    expect(caps.thesis).toBe(88)
    expect(caps.rationale).toBe(88)
    expect(caps.invalidation).toBe(58)
    const gen = fs.readFileSync(
      path.join(APP, '..', '..', '..', 'imx-brief', 'brief', 'ficc_morning.py'), 'utf8')
    expect(gen, '생성기의 trade 캡이 다르다').toContain(`"trade": _s(${caps.trade})`)
    expect(gen, '생성기의 thesis 캡이 다르다').toContain(`"thesis": _s(${caps.thesis})`)
    expect(gen, '생성기의 rationale 캡이 다르다').toContain(
      `"rationale": _arr(3, 3, ${caps.rationale})`)
    expect(gen, '생성기의 invalidation 캡이 다르다').toContain(
      `"invalidation": _s(${caps.invalidation})`)
  })
})

describe('OVERNIGHT · READ — 글이 한 번씩만 선다', () => {
  it('밤사이는 `top4` 넷이고 **넷에서 끊는다**', () => {
    expect(code(BRIEF)).toContain('v.top4.slice(0, 4)')
  })

  it('★ 링크 없는 기사는 **보통 글자**다 — 눌리게 생겼는데 안 눌리면 고장이다', () => {
    const v = code(VIEW)
    expect(v).toMatch(/x\.url \?[\s\S]{0,400}<Text>\{x\.title\}<\/Text>/)
  })

  it('그날 글의 칸들이 READ 안에 **그대로** 남는다 — 접지도 줄이지도 않는다', () => {
    const v = code(VIEW)
    /*  ★ 절은 이제 **묶음 탭** 뒤에 선다(`shown.slice(0, secFit)`) — 접는 것이 아니라
        한 번에 한 묶음만 세우는 것이다. 글은 한 자도 안 고친다. */
    expect(v).toContain('safe.map((k) => (')
    expect(v, '접는 손잡이가 돌아왔다').not.toContain('Collapsible')
    expect(v, '글을 줄이고 있다').not.toMatch(/\.slice\(0,\s*\d+\)\s*\+/)
  })

  it('★★★ 드는 수는 **몸통 높이를 재서** 센다 — 손으로 적지 않는다', () => {
    const v = code(VIEW)
    /*  실측 2026-11-24: 같은 탭이 1920x911 에서 8건(376/402)이고 1440x810 에서 6건
        (280/301 · 「외 2건」)이다. 손으로 적은 수는 한쪽에서 반드시 틀린다. */
    expect(v).toContain('function useFitPages')
    expect(v).toContain('body.clientHeight')
    //  아이는 **통째로** 든다 — 잰 것도 아이 하나의 키이고, 자르는 것도 아이 단위다.
    expect(v).toContain('kids.map((k) => k.offsetHeight)')
    expect(v, '아이를 중간에서 자르고 있다').toContain('atoms[k].node')
  })

  it('★ 못 든 것은 **수로** 제목 줄에 선다 — 잘렸다는 사실을 숨기지 않는다', () => {
    const v = code(VIEW)
    //  ★ 이제 **수가 아니라 쪽**이다 — 숨은 것에 닿는 길이 있다.
    expect(v).toContain('function Pager')
    expect(v, '못 든 것을 수로만 적고 있다 — 닿을 길이 없다').not.toMatch(
      /source=\{hidden/,
    )
  })

  it('★★★ READ 묶음은 **둘 아니면 셋**이다 — 절마다 탭을 주지 않는다', () => {
    const v = code(VIEW)
    /*  첫 판은 절 다섯을 탭 다섯으로 줬고 넷이 거의 비었다(빈자리 242~362px).
        지금은 Articles · 어제 국고 · Markets 다 — 넷을 한 탭에 쌓으면 1920x911 에서
        **472px 로 402 상자를 70px 넘는다**(실측 2026-11-24)라서 국내|밤사이로 가른다. */
    expect(v).toContain('const DOMESTIC')
    expect(v, '절마다 탭을 주고 있다').not.toContain('...sections.map((s) => ({id: s.id')
  })
})

describe('READ 맞춤 세기 — **묵은 키·칠해진 넘침·바닥 1** 셋을 막는다', () => {
  it('★★★ 아이 **하나하나**를 본다 — 몸통만 보면 서체가 바뀌어도 안 울린다', () => {
    const v = code(VIEW)
    /*  실측 2026-11-24: 아이 하나를 40px 키우자 수가 그대로여서 1920x911 **14px** ·
        1440x810 **19px** 넘친 채로 굳었다(0.9초 뒤에도). 몸통 크기는 안 바뀌므로
        몸통만 보는 `ResizeObserver` 는 영영 안 울린다. */
    expect(v).toMatch(/for \(const k of \[\.\.\.el\.children\]\) ro\.observe\(k\)/)
  })

  it('★ 서체가 **잰 뒤에** 와도 다시 잰다', () => {
    const v = code(VIEW)
    expect(v).toContain('document.fonts.ready')
  })

  it('★★★ 재는 자리는 `useLayoutEffect` 이고, 첫 판은 **비어 있다**', () => {
    const v = code(VIEW)
    /*  넘치는 첫 판은 React 가 아니라 **서버가 그린 판**이다 — 실측 2026-11-24:
        1440x810 에서 아이 여덟이 **75px 넘친 채로** 칠해지고 나서 여섯으로 줄었다.
        `useLayoutEffect` 만으로는 그 판을 못 막으므로 **처음에 0** 을 내보낸다. */
    expect(v).toContain('useLayoutEffect')
    expect(v, '재는 자리가 칠한 뒤로 돌아갔다').not.toMatch(/\buseEffect\(/)
    expect(v).toMatch(/useState<'idle' \| 'measure' \| 'done'>\('idle'\)/)
  })

  it('★ 바닥은 **0** 이다 — 하나도 안 들면 하나도 안 세운다', () => {
    const v = code(VIEW)
    //  실측 2026-11-24: 상자 11px 에서 아이 0 · 제목 줄 「외 8건」 · 넘침 0.
    expect(v, '바닥 1 이 돌아왔다 — 그 하나가 넘친다').not.toContain('Math.max(1, fit)')
  })

  it('자가 **서체를 기다린 뒤** 재고, 묵은 키를 심어 볼 수 있다', () => {
    const g = code(RAIL)
    expect(g).toContain('FONTS_READY_JS')
    expect(g).toContain('--late-font')
    expect(g).toContain('--plant-stale')
  })
})

describe('READ 쪽 넘김 — 숨은 것에 **닿는 길**이 있다', () => {
  it('★★★ 못 든 것은 **쪽**으로 간다 — 수로만 적지 않는다', () => {
    const v = code(VIEW)
    /*  앞 판은 「외 N건」 글자뿐이었고 그것은 `Panel` 의 출처 칸(문자열 전용)이라
        단추가 될 수 없었다 — 실측 2026-11-24: 1440x810 에서 기사 둘과
        `FX · 원자재 · 지수` 한 절에 **닿을 길이 없었다**. */
    expect(v).toContain('function Pager')
    expect(v).toContain('data-read-pager')
    expect(v).toContain('data-read-item')
  })

  it('★ 쪽이 하나면 쪽 넘김을 **안 그린다**', () => {
    const v = code(VIEW)
    expect(v).toMatch(/if \(pages\.length <= 1\) return null/)
  })

  it('★ 단추는 **포커스가 가고 얹으면 뜬다**', () => {
    const v = code(VIEW)
    //  `IconButton` 은 `isDisabled` 에서도 포커스를 잃지 않는다(aria-disabled).
    expect(v).toContain('tooltip="앞 쪽"')
    expect(v).toContain('tooltip="다음 쪽"')
    expect(v).toContain('label="앞 쪽"')
  })

  it('★★★ 쪽 목록에는 **어느 덩이 목록의 것인지**를 같이 적는다', () => {
    const v = code(VIEW)
    /*  탭을 바꾼 첫 판에 새 `atoms` 와 옛 쪽 목록이 만나면 없는 덩이를 집어 터진다
        (실측 2026-11-24: `Cannot read properties of undefined (reading 'key')`). */
    expect(v).toMatch(/pages\.sig === sig/)
  })

  it('자가 **모든 쪽을 돌아** 빠짐·겹침·넘침·헛단추를 센다', () => {
    const g = code(RAIL)
    expect(g).toContain('READ_PAGE_JS')
    expect(g).toContain('--plant-page')
    expect(g).toContain('어느 쪽에도 안 선 것이 있다')
    expect(g).toContain('같은 덩이가 두 쪽에 섰다')
    expect(g).toContain('쪽이 하나인데 쪽단추가 있다')
  })
})

describe('SNAPSHOT 출처 줄 — **넘을 수 없는 꼴만** 쓴다', () => {
  it('날짜 묶음이 하나이고 이름이 둘 이하일 때만 이름을 적는다', () => {
    const t = code(SNAP)
    /*  실측 2026-11-24, 이름 열다섯의 모든 조합:
          묶음 하나·이름 둘  최악 224px · 246 넘는 조합 **0/105**
          묶음 하나·이름 셋  최악 271px · 넘는 조합 102/455
          날짜 둘(각 한 줄)  최악 259px · 넘는 조합 16/105
        ⇒ 이름은 **한 묶음·둘까지**. 나머지는 수로. */
    expect(t).toContain('const NAMED_MAX = 2')
    expect(t).toMatch(/byDay\.size === 1 && names\.length <= NAMED_MAX/)
    expect(t).toContain('다른 날 ${names.length}줄')
  })

  it('자는 카드 키가 아니라 **출처 폭과 접힘**을 직접 센다', () => {
    const g = code(RAIL)
    //  카드 키(394)만 보면 **터진 뒤에야** 운다 — 이 자리가 이틀에 세 번 터졌다.
    expect(g).toContain('SOURCE_MAX_W = 246')
    expect(g).toContain('SOURCE_MAX_H = 20')
    expect(g).toContain('--plant-odd')
  })
})

describe('값 칸에 **단위를 넣지 않는다**', () => {
  /*  ★★★ 단위가 값 칸에 들어가면 그 칸의 폭이 **수가 아니라 글자**로 정해진다.
      `+12,541계약` 이 72.7px(3년 최악 `+27,304계약` 은 77.2px)이었고 60px 슬롯을
      왼쪽으로 넘쳤다 — 지금 안 닿는 것은 **그 줄의 이름이 짧아서**일 뿐이다.
      ⚠ `%`·`bp` 는 **남긴다** — `lib/format` 의 `unitTail` 이 그 둘만 남기기로 한 캐논이고
        (「줄 이름이 이미 말하는 `pt`·`원`은 안 적는다」) 그 둘은 폭이 11~16.5px 로 작다.
        단위 슬롯을 따로 세우는 안은 **폭이 안 나왔다**(실측: 이름 칸 32~43px, 최장 이름
        49.8px ⇒ 접힌다). 그 길은 한 줄에 하나로 바꿀 때 열린다. */
  it('★ 선물 순매수 칸이 `계약` 을 **안 붙인다**', () => {
    const b = code(BRIEF)
    expect(b, '단위가 값 칸으로 돌아왔다').not.toMatch(/value: `[^`]*\$\{f\.unit\}/)
    expect(b).toMatch(/value: `\$\{v > 0 \? '\+' : ''\}\$\{v\.toLocaleString\('en-US'\)\}`/)
  })

  it('값 글자를 짓는 자리에 **단위 낱말**이 없다 (`%`·`bp` 는 `unitTail` 몫)', () => {
    const b = code(BRIEF)
    for (const m of b.matchAll(/value: `([^`]*)`/g)) {
      const tpl = m[1] ?? ''
      for (const u of ['계약', '원', 'pt', '달러', '포인트']) {
        expect(tpl, `값 글자에 단위 ${u} 가 박혔다: ${tpl}`).not.toContain(u)
      }
    }
    //   남는 단위 통로는 `unitTail` 하나다.
    expect(b).toContain('const unitTail =')
  })

  it('자가 **3년 최악**을 꽂아 다시 잰다 — 오늘 자료만으로는 내일을 못 막는다', () => {
    const t = read('tools/check_today_rail.py')
    expect(t).toContain('WORST_FILE')
    expect(t).toContain("--worst")
    expect(t, '슬롯 넘침을 안 센다').toContain('제 슬롯을')
    const fx = JSON.parse(read('tools/today_worst_case.json')) as {
      rows: Record<string, {level: string; levelUnit: string}>
    }
    //   고정물은 **수와 단위를 갈라** 담는다 — 값 칸에서 단위를 빼도 안 고쳐도 되게.
    expect(Object.keys(fx.rows).length).toBeGreaterThanOrEqual(15)
    expect(fx.rows.fut3y?.level).toMatch(/^[+-]?[\d,]+$/)
  })

  it('가로 스크롤 자가 **가리는 칸만** 센다', () => {
    const t = read('tools/check_today_rail.py')
    expect(t).toContain('HSCROLL_JS')
    //   `overflow-x: visible` 은 아무것도 안 가린다 — 그것까지 세면 거짓 빨강이다.
    expect(t).toContain("ox === 'auto' || ox === 'scroll'")
  })
})

describe('TODAY — 날짜와 꼬리말(2026-11-24 실측)', () => {
  it('★★★ 오늘이 **UTC 가 아니다** — 아홉 시 전에 어제 글을 집으면 안 된다', () => {
    const t = code(BRIEF)
    /*  실측 2026-11-24 08:13 KST: `new Date().toISOString().slice(0,10)` 이
        `2026-11-23` 이다. KST=UTC+9 라 **00:00~09:00 아홉 시간** 동안 「어제」를 묻는다.
        장전 글은 **07:30 에 나간다** ⇒ 데스크가 읽는 바로 그 시간에 화면이 어제 글을
        집고, 아카이브는 오늘 글을 이미 봐서 `isLatest` 가 거짓 ⇒ 「지난 글」 딱지와
        **빈 SNAPSHOT**. 날짜는 `lib/format::todayStamp` 한 자리에서만 온다. */
    expect(t, 'UTC 로 오늘을 묻고 있다 — 아홉 시 전에는 어제가 나온다').not.toContain(
      'toISOString().slice(0, 10)',
    )
    expect(t).toContain('todayStamp().iso')
  })

  it('★★★ 제 날이 다른 줄의 꼬리말은 **줄 밖**(출처 줄)이다', () => {
    const t = code(SNAP)
    /*  `Grid columns={2}` 의 `1fr` 트랙은 「아이의 최소 내용」만큼 넓어진다(Astryx 문서).
        줄 안에 글자를 붙이면 **그 그룹의 트랙만** 넓어져 오른쪽 끝이 어긋난다.
        실측 2026-11-24: 외인 3선이 11-23 기준이라 꼬리말이 **처음으로** 떴고 이름표가
        55 → 24px 로 쥐어짜여 줄이 두 줄, SNAPSHOT 394 → 410px, 편차 53.9px.
        어제까지 모든 줄의 날이 같아 한 번도 안 떴다 — **초록은 아무것도 증명하지 않는다.** */
    expect(t).toContain('function sourceLine')
    expect(t, '꼬리말이 줄 안으로 돌아왔다 — 슬롯이 깨진다').not.toMatch(
      /<Text[^>]*>\s*\{c\.note\}/,
    )
  })

  it('꼬리말의 날은 **월-일만** — 출처 줄이 접히면 카드가 천장을 넘는다', () => {
    const t = code(SNAP)
    //  실측 2026-11-24: 「외인 3선은 2026-11-23 기준」 꼴이면 카드 422px(천장 394).
    expect(t).toContain('c.asof.slice(5)')
  })
})

describe('TODAY — 브라우저 자의 보고서를 **시험이 읽는다**', () => {
  /*  이 리포의 vitest 에는 브라우저가 없다(의존성 추가는 오너 결정) ⇒ 재는 자는 파이썬:
   *      python apps/web-astryx/tools/check_today_rail.py --w 1440 --h 810
   *      python apps/web-astryx/tools/check_today_rail.py --w 1440 --h 810 --worst
   *  그 자가 `reports/today_guard.json` 을 쓰고 **여기서 못을 박는다** — 보고서가 빨가면
   *  `pnpm test` 도 빨갛다. 서버가 없어 못 떴으면 **건너뛴다**(「못 쟀다」와 「통과했다」를
   *  안 섞는다). `guards/home-no-hscroll.test.ts` 가 먼저 쓴 꼴 그대로다.
   */
  const REPORT = path.join(__dirname, '..', '..', '..', 'reports', 'today_guard.json')
  type Row = {fail: string[]; at: string; worst: boolean}
  const doc: Record<string, Row> | null = fs.existsSync(REPORT)
    ? (JSON.parse(fs.readFileSync(REPORT, 'utf8')) as Record<string, Row>)
    : null

  it.runIf(doc === null)('보고서가 없다 — 재는 자를 먼저 돌려라', () => {
    expect(fs.existsSync(REPORT)).toBe(false)
  })

  for (const key of ['1440x810', '1920x1080', '1440x810@worst', '1920x1080@worst']) {
    it.runIf(doc !== null)(`${key} — 어긴 자리 0`, () => {
      const v = (doc as Record<string, Row>)[key]
      if (!v) throw new Error(`${key} 가 보고서에 없다 — 자를 그 크기로도 돌려라`)
      expect(v.fail, v.fail.join(' | ')).toEqual([])
    })
  }
})

describe('아카이브 — 표 하나 · **공통 눈금**', () => {
  it('★ 막대가 보이는 줄 **전부**에서 잰 한 눈금을 쓴다', () => {
    const l = code(LIB)
    expect(l).toContain('sharedDomain(')
    //   2Y 와 10Y 를 **같이** 넣는다 — 따로 재면 두 열이 서로 다른 눈금이 된다.
    expect(l).toMatch(/sharedDomain\(shown\.flatMap\(\(d\) => \[d\.bp2, d\.bp10]\)\)/)
    expect(l.match(/domain=\{domain\}/g)?.length).toBe(2)
  })

  it('2s10s 는 기울기라 **색이 없다** — 수만 적는다', () => {
    const l = code(LIB)
    const slope = l.slice(l.indexOf("key: 'slope'"), l.indexOf("key: 'tag'"))
    expect(slope, '기울기에 색을 입혔다').not.toContain('DivergingBar')
    expect(slope).toContain('bpText(d.slope)')
  })

  it('표가 **촘촘하다** — 기본값은 성기다', () => {
    expect(code(LIB)).toContain('density="compact"')
  })

  it('안 나간 날은 **링크가 아니다**', () => {
    expect(code(LIB)).toMatch(/d\.absent \?[\s\S]{0,200}미발행/)
  })

  it('옛 글 배지가 살아 있다 — 쪼개지지 않은 날이라는 사실이다', () => {
    expect(code(LIB)).toContain('label="옛 글"')
  })
})
