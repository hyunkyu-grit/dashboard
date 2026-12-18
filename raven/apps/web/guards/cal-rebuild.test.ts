import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT } from './_source'

/* 목업 재건이 **두 자리에 적힌 것**을 지킨다 — 색 토큰 · 판 목록 · 구르기 허용.
 *
 * ★★★ 이 레인에서 **같은 값이 두 파일에 적힌 자리가 셋** 생겼다. 셋 다 피할 수 없었다
 *   (StyleX 는 컴파일 때 값을 봐야 하고, 파이썬 자는 TS 를 못 읽는다) ⇒ **갈리는 것을
 *   막는 자**를 둔다. 이 리포가 다섯 번 겪은 모양이다: 두 자리에 적으면 한 자리는 낡고,
 *   낡은 쪽이 화면에 선다.
 *
 * ⚠ **판정 어휘와 글자를 여기 베껴 적지 않는다** — 적으면 네 번째 「두 자리」가 된다.
 *   여기 있는 것은 **두 파일을 서로 대사하는 것**뿐이다.
 */
const AX = path.join(ROOT, '..', 'web-astryx')
const CAL = path.join(AX, 'app', '(shell)', 'cal')

/** 주석을 걷는다 — 「무엇을 지웠다」고 적은 설명문이 선언으로 세어지면 안 된다.
    (`pnpm verify` 07·08 이 바로 그 까닭으로 첫 커밋부터 빨갰다 — `CLAUDE.md`.) */
function stripComments(src: string): string {
  const block = new RegExp('\\/\\*[\\s\\S]*?\\*\\/', 'g')
  const line = new RegExp('\\/\\/[^\\n]*', 'g')
  return src.replace(block, '').replace(line, '')
}

function read(...p: string[]): string {
  return fs.readFileSync(path.join(...p), 'utf8')
}

describe('CALENDAR 재건 — 두 자리에 적힌 것이 갈리지 않나', () => {
  it('`_Tone.tsx` 의 **글자색**이 `semantics.ts::TONE_TEXT` 와 **같은 자리에서 온다**', () => {
    /*  ★★★ **2026-12-02 에 과녁이 바탕에서 글자로 돌아왔다** [OWNER 1.1 · `OWNER_RULES` §2.1].
        2026-11-30 판은 [OWNER 「no coloured text」] 를 따라 `_Tone` 이 `TONE_TINT` 토큰을
        **글자로 베껴 적는지**를 봤다. 그 지시는 **하루 뒤 09:27 에 뒤집혔고** CALENDAR 만
        옛 규칙에 남아 있었다(실측: 세 탭의 물든 글자 0).
        ⇒ 이제 묻는 것은 **「색을 두 번 적지 않는가」**다: `_Tone` 은 토큰 이름을 베끼지 말고
          `toneColor()` **한 함수**를 불러야 한다. 베끼면 `semantics.ts` 와 갈리고, 갈리면
          **수는 그대로인데 색만 틀린다**(가장 늦게 들키는 결함이다). */
    const tone = read(CAL, '_Tone.tsx')
    const code = stripComments(tone)
    //   ① 색은 **함수에서** 온다 — 토큰 이름을 베끼지 않는다.
    expect(code).toContain('toneColor(')
    expect(code, '색 토큰을 _Tone.tsx 에 베껴 적었다 — `toneColor()` 를 불러라')
      .not.toMatch(/var\(--color-(text-success|text-error|success-muted|error-muted)\)/)
    //   ② 바탕 틴트는 **열지도에만** 남는다 — 이 칸에는 없다.
    expect(code, '변화 칸에 바탕 틴트가 돌아왔다 — 틴트는 열지도 칸만이다')
      .not.toContain('backgroundColor')
  })

  it('세 탭의 판 손잡이(`data-panel-id`)가 **열거한 것과 같다**', () => {
    /*  ⚠ **이름만 센다 — 순서는 안 센다.** 판이 소스에 나오는 차례는 **배치**라서
        2×2 로 바꾸면 바뀐다(2026-11-24: 기재부가 왼 둘·오른 둘이 됐다). 순서를 못
        박으면 배치를 고칠 때마다 이 자가 빨개지고, 그러면 다음 사람은 **배치가 아니라
        이 줄을** 고친다. 설계인 것은 **수와 이름**이다. */
    const ids = (src: string) =>
      [...src.matchAll(/id="(cal\.[a-z.]+)"/g)].map((m) => m[1] as string).sort()
    const got = {
      events: ids(read(CAL, 'events', '_Week.tsx')),
      moef: ids(read(CAL, 'moef', '_Panels.tsx')),
      bok: ids(read(CAL, 'bok', '_Panels.tsx')),
    }
    /*  수를 못 박는 까닭: **이 화면들의 설계가 그 수**다(내용의 수가 아니다).
        [OWNER 2026-11-23] 이번 주 셋 · 기재부 넷 · 한국은행 셋.
        ★★★ **2026-12-01 — 승인 목업(2026-11-24)에 맞추면서 세 화면의 판 «이름»이 전부
          바뀌고 한국은행이 다섯 → 넷으로 줄었다** [OWNER 2026-12-01 11:10 conform].
          수가 준 것도, 이름이 바뀐 것도 **설계**다 — 목업이 한국은행을 넷으로 그렸다.
          · 이번 주: `econ` 이 빠지고 `releases`(Past Releases)가 들어왔다
          · 기재부: `history/mtd/next/ytd` → `auctions/net/ops/tga` (넷 그대로, 전부 새 판)
          · 한국은행: `balance/price/rp/short/weekly` **다섯** → `change/netliq/ops/recent` **넷**
            (`rp` 는 사라진 것이 아니라 **`recent` 안의 보기 토글로 들어갔다** —
             [OWNER 2026-11-10] 「RP 오늘·기간별은 Recent Operations 안으로」)
          · `<MoreButton` 기재부 **넷 → 셋**
        ⚠ **이 자는 conform 을 하면 반드시 빨개진다** — 그래서 교체가 conform 머지와
          **같은 커밋**에 들어갔다. 따로 커밋하면 탭을 되돌렸을 때 이 자만 새 이름을
          못박은 채 남아 **되돌린 상태가 빨갛다.**
        ★★★ **한국은행이 셋 → 다섯이 됐다 (2026-11-30 · S5).** [OWNER 2026-11-30] 가
          이 탭에 「how much liquidity is in the market … plus the **operations
          schedule**」을 요구했고, 그 둘은 기존 판 셋 가운데 어디에도 안 들어간다 —
          오늘의 RP(기간별·기관별)와 단기 자금(CD·MMF)은 **다른 물음**이고 다른 박자다
          (RP 는 일간, CD·MMF 는 **2026-11-13 에서 멈췄다**). 한 판에 밀어 넣으면 멈춘
          수와 어제 수가 같은 머리 밑에 선다.
        ⚠ 수를 **늘릴 때는 이 주석에 날짜와 오너 말을 같이** 적는다 — 안 적으면 다음
          사람이 「셋이 설계」라는 윗줄만 읽고 되돌린다. */
    expect(got.events).toEqual(['cal.week.grid', 'cal.week.react', 'cal.week.releases'])
    expect(got.moef).toEqual([
      'cal.moef.auctions',
      'cal.moef.net',
      'cal.moef.ops',
      'cal.moef.tga',
    ])
    expect(got.bok).toEqual([
      'cal.bok.change',
      'cal.bok.netliq',
      'cal.bok.ops',
      'cal.bok.recent',
    ])
  })

  it('구르기 허용목록이 **비어 있다** — 구르는 판은 하나도 없다', () => {
    const guard = read(AX, 'tools', 'check_cal_tabs.py')
    /*  [OWNER 2026-11-24] 「Empty MAY_SCROLL. No panel may scroll inside」. 들어가지
        않는 표는 **들어가는 줄만** 세우고 제목에 「N more」를 적는다.
        ⚠ 한 줄이라도 들어오면 「상자 안 스크롤」이 조용히 다시 전부가 된다 ⇒ 여기서
          막는다. 되살리려면 **오너 결정**이고 이 시험도 같이 고쳐야 한다.
        ★ 정규식을 안 쓴다 — **선언 한 줄을 글자로** 댄다(읽는 사람이 바로 안다). */
    expect(guard).toContain('MAY_SCROLL: set[str] = set()')
  })
  it('ⓘ 에 적은 **원천 경로**가 `lib/data` 의 상수와 같다', () => {
    /*  ★ 출처 줄에서 식별자를 뺀 자리(「출처 줄은 ⓘ 뒤로」)라 경로가 ⓘ 글자로 들어갔다
        — 상수를 안 쓰게 됐으므로 **갈릴 수 있다.** 여기서 대사한다. */
    //   ⚠ ⓘ 글자가 판 조각과 쪽 **둘에** 나뉘어 산다(상환 ⓘ 는 쪽이 짓는다) ⇒ 둘 다 본다.
    const info =
      read(CAL, 'moef', '_Panels.tsx') + read(CAL, 'moef', 'page.tsx')
    const data = read(ROOT, 'lib', 'issuance.ts')
    const file = /ISSUANCE_FILE = '([^']+)'/.exec(data)?.[1]
    expect(file, "ISSUANCE_FILE 을 못 찾았다 — 자가 가리키는 자리가 바뀌었다").toBeTruthy()
    expect(info).toContain(file as string)
    /*  ⚠ **뜨는 법은 더 이상 글자로 안 적는다** — 상환 쪽 ⓘ 가 `REDEMPTION_HOWTO`
        상수를 그대로 끼워 넣으므로 갈릴 자리가 없다(2026-11-24). 발행 쪽 명령은 ⓘ 에서
        빠졌다 — 경로 하나면 다음 사람이 찾는다. */
  })

  it('판정 어휘가 **고정 셋**이고 옛 어휘가 안 남았다', () => {
    const src = read(ROOT, 'lib', 'calreact.ts')
    /*  ★ 앞 판의 R² 문턱 어휘(`반응 뚜렷`·`반응 보통`)가 남아 있으면 **두 어휘 집합**이
        한 화면에 설 수 있다. 바뀐 자리는 `FitVerdict` 하나이므로 거기만 본다. */
    const t = /export type FitVerdict =([^\n]+)/.exec(src)?.[1] ?? ''
    expect(t).toContain('관계 뚜렷')
    expect(t).toContain('관계 약함')
    expect(t).toContain('표본 부족')
    expect(t).not.toContain('반응 보통')
  })

  it('「N more」가 **글자로** 서지 않는다 — 누를 수 있는 단추다', () => {
    /*  [OWNER 2026-11-24] 「No "N more" may remain as plain text」.
        ★★★ 까닭은 미적인 것이 아니다 — 입찰 이력이 「40 more」라 적고도 그중 **18줄은
          어떤 조작으로도 못 보는** 상태였다(실측 2026-11-24). 수만 알려 주고 길을 안
          알려 주면, 없는 것보다 나쁘다. 있다는 것을 알면서 못 보기 때문이다.
        ⚠ 소스에서 센다 — 화면에서 세는 자는 `apps/web-astryx/tools/check_cal_more.py`
          이고 그 둘은 **다른 물음**이다(이 자: 길이 있나 · 저 자: 줄이 맞나). */
    const files = ['_FitRows.ts', 'events/_Week.tsx', 'moef/_Panels.tsx', 'bok/_Panels.tsx']
    for (const f of files) {
      const src = stripComments(read(CAL, ...f.split('/')))
      expect(src, `${f} 에 moreTail 이 살아 있다`).not.toMatch(/moreTail\s*\(/)
    }
    //  단추는 **실제로** 네 판에 붙어 있다 — 「지웠다」만으로는 길이 생기지 않는다.
    const moef = stripComments(read(CAL, 'moef', '_Panels.tsx'))
    expect((moef.match(/<MoreButton/g) ?? []).length).toBe(3)
    expect(stripComments(read(CAL, 'bok', '_Panels.tsx'))).toMatch(/<MoreButton/)
    expect(stripComments(read(CAL, 'events', '_Week.tsx'))).toMatch(/<MoreButton/)
  })
})
