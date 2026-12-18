import { describe, expect, it } from 'vitest'
import {
  BLANK_LABEL,
  type DataColumn,
  cellText,
  distinctValues,
  filterPick,
  filterText,
  sortNum,
  sortText,
} from './DataTable'
import { sources } from '../guards/_source'

/**
 * 표 원시형 ①의 검사 — **순수 함수**와 **소스 텍스트** 둘로 나뉜다.
 *
 * 배치 엔진이 없으므로(`vitest.config.ts`: 「가드는 소스 텍스트를 읽는다 — jsdom 도 안 쓴다」)
 * 「그려 봐야 아는 것」(드롭다운이 열리나 · 틴트가 보이나 · 정렬 글리프가 서나)은 여기서
 * 못 본다. 그건 `measure` 하네스와 **눈**의 몫이다. 섞으면 어느 쪽도 제대로 못 한다.
 *
 * ★★ 이 파일을 쓴 순서: **심은 결함에 빨개지는지 먼저** 봤다(캐논: 「초록은 아무것도
 *    증명하지 않는다」). 실제로 확인한 셋:
 *      ① `filterPick` 이 빈 목록에 `false` 를 돌려주게 바꿨더니 → 2개 시험이 빨개졌다
 *      ② `cellText` 의 못 잼 글자를 `'0'` 으로 바꿨더니 → 1개 시험이 빨개졌다
 *      ③ 열 정의에서 `good` 을 지웠더니 → **`tsc` 가** 잡았다(아래 「타입이 센다」 참조)
 */

/* ══ 거르기 — 「못 잼」과 「탈락」을 섞지 않는다 ══════════════════════════════ */

type Row = { id: string; name: string; dealer: string | null; z: number | null }

const ROWS: Row[] = [
  { id: 'a', name: '국고03000-3509', dealer: '교보', z: -1.8 },
  { id: 'b', name: '통안DC2609', dealer: null, z: null },
  { id: 'c', name: '산금채2512', dealer: '미래', z: 0.4 },
]

/** 거르개가 보는 것은 `row.getValue(id)` 다. 라이브러리 없이 그 자리만 흉내 낸다 —
 *  `accessorFn` 이 `null` 을 `undefined` 로 내려보내는 규약까지 같이 지킨다. */
const rowOf = (r: Row, key: keyof Row) => ({
  getValue: () => {
    const v = r[key]
    return v == null || v === '' ? undefined : v
  },
})

describe('값 고르기 거르개', () => {
  it('고른 것이 없으면 **전부 통과**한다 — 「아직 안 골랐다」는 「아무것도 아니다」가 아니다', () => {
    for (const r of ROWS) {
      // biome-ignore lint/suspicious/noExplicitAny: 라이브러리 Row 를 흉내 낸 최소 객체
      expect(filterPick(rowOf(r, 'dealer') as any, 'dealer', [], undefined)).toBe(true)
      // biome-ignore lint/suspicious/noExplicitAny: 같음
      expect(filterPick(rowOf(r, 'dealer') as any, 'dealer', undefined, undefined)).toBe(true)
    }
  })

  it('**빈 칸을 고를 수 있다** — 빼면 「딜러 없는 줄」을 집을 길이 사라진다', () => {
    const got = ROWS.filter((r) =>
      // biome-ignore lint/suspicious/noExplicitAny: 같음
      filterPick(rowOf(r, 'dealer') as any, 'dealer', [''], undefined),
    )
    expect(got.map((r) => r.id)).toEqual(['b'])
  })

  it('고른 값만 남는다', () => {
    const got = ROWS.filter((r) =>
      // biome-ignore lint/suspicious/noExplicitAny: 같음
      filterPick(rowOf(r, 'dealer') as any, 'dealer', ['교보'], undefined),
    )
    expect(got.map((r) => r.id)).toEqual(['a'])
  })
})

describe('포함 거르개', () => {
  it('빈 글자는 조건을 **안 건 것**이다', () => {
    for (const r of ROWS)
      // biome-ignore lint/suspicious/noExplicitAny: 같음
      expect(filterText(rowOf(r, 'name') as any, 'name', '  ', undefined)).toBe(true)
  })

  it('대소문자를 안 가린다', () => {
    const r = { id: 'x', name: 'IRC-3s10s', dealer: null, z: null }
    // biome-ignore lint/suspicious/noExplicitAny: 같음
    expect(filterText(rowOf(r, 'name') as any, 'name', 'irc', undefined)).toBe(true)
  })

  it('값이 없는 줄은 글자를 **품지 않는다** — 0 으로 지어내지 않는다', () => {
    // biome-ignore lint/suspicious/noExplicitAny: 같음
    expect(filterText(rowOf(ROWS[1] as Row, 'dealer') as any, 'dealer', '교보', undefined)).toBe(
      false,
    )
  })
})

describe('서로 다른 값 목록', () => {
  it('빈 칸이 **목록에 선다** — 그리고 맨 끝이다', () => {
    const vs = distinctValues(ROWS, (r) => r.dealer)
    expect(vs).toContain('')
    expect(vs[vs.length - 1]).toBe('')
  })

  it('한국어 순이다 — 코드포인트 순이 아니다', () => {
    const rows = [{ v: '하나' }, { v: '가나' }, { v: '나나' }]
    expect(distinctValues(rows, (r) => r.v)).toEqual(['가나', '나나', '하나'])
  })

  it('빈 칸 이름표가 **빈 글자가 아니다** — 목록에 글자 없는 줄이 서면 못 누른다', () => {
    expect(BLANK_LABEL.trim().length).toBeGreaterThan(0)
  })
})

/* ══ 정렬 — 비교자는 «오름차순만» 돌려준다 ═══════════════════════════════════
 * ★ 글자가 아니라 **행동**으로 센다. 처음엔 「`b.getValue … - a.getValue` 모양이 있나」로
 *   글자를 셌는데, 심은 결함을 `b.getValue(id) as number - (a.getValue(id) as number)` 로
 *   쓰자 **안 빨개졌다** — `as number` 가 끼어 정규식 과녁을 빗나갔다. 글자로 모양을
 *   집으면 모양을 바꾸는 손을 못 잡는다. 수를 넣고 **부호를 본다.** */

/** 라이브러리 Row 를 흉내 낸 최소 객체 — 비교자가 쓰는 것은 `getValue` 하나다. */
// biome-ignore lint/suspicious/noExplicitAny: 라이브러리 Row 의 최소 대역
const cmpRow = (v: unknown) => ({ getValue: () => v }) as any

describe('비교자', () => {
  it('수 열은 **오름차순**을 돌려준다 — 내림차순은 행 모델이 뒤집는다', () => {
    expect(sortNum(cmpRow(1), cmpRow(2), 'x')).toBeLessThan(0)
    expect(sortNum(cmpRow(2), cmpRow(1), 'x')).toBeGreaterThan(0)
    expect(sortNum(cmpRow(2), cmpRow(2), 'x')).toBe(0)
  })

  it('음수에서도 오름차순이다 — bp 칸은 음수가 절반이다', () => {
    expect(sortNum(cmpRow(-9), cmpRow(-1), 'x')).toBeLessThan(0)
  })

  it('못 잰 값은 비교자가 **판정하지 않는다** — `sortUndefined` 가 끝으로 보낸다', () => {
    expect(sortNum(cmpRow(undefined), cmpRow(1), 'x')).toBe(0)
    expect(sortNum(cmpRow(1), cmpRow(undefined), 'x')).toBe(0)
  })

  it('글자 열도 오름차순이다', () => {
    expect(sortText(cmpRow('가나'), cmpRow('하나'), 'x')).toBeLessThan(0)
    expect(sortText(cmpRow('하나'), cmpRow('가나'), 'x')).toBeGreaterThan(0)
  })

  it('글자 열의 빈 값이 **터지지 않는다**', () => {
    expect(() => sortText(cmpRow(undefined), cmpRow('가'), 'x')).not.toThrow()
  })
})

/* ══ 칸 글자 — 「0」과 「아직 못 잰다」를 섞지 않는다 ═════════════════════════ */

describe('칸 글자', () => {
  const col = (over: Partial<DataColumn<Row>> = {}): DataColumn<Row> =>
    ({
      id: 'z',
      header: 'z',
      accessor: (r: Row) => r.z,
      align: 'num',
      ...over,
    }) as DataColumn<Row>

  it('못 잰 칸은 **0 이 아니다** — 그리고 코이핀처럼 `-` 다', () => {
    /* ★ 글자가 `·` 에서 `-` 로 바뀌었다. `frontend.md` 가 두 곳에서 그렇게 적었고
       (「못 잰 칸은 `-`」·「빠진 값은 칸에 `-` 로 둔다」) 코이핀 `ecal`·`gyld` 가 그 모양이다. */
    const t = cellText(col(), ROWS[1] as Row)
    expect(t).not.toMatch(/0/)
    expect(t).toBe('-')
  })

  it('`level` 서식은 `toFixed` 그대로다 — 괄호를 안 쓴다', () => {
    expect(cellText(col({ format: 'level', digits: 2 }), ROWS[0] as Row)).toBe('-1.80')
  })

  it('`accounting` 서식은 **음수를 빼기표로** 적는다 [대체 2026-11-06, job5]', () => {
    expect(cellText(col({ digits: 1 }), ROWS[0] as Row)).toBe('-1.8')
  })
})

/* ══ 소스가 지키는 것 ════════════════════════════════════════════════════════ */

const DEF = 'components/DataTable.tsx'
const isTest = (rel: string) => /\.test\.tsx?$/.test(rel)

describe('타입이 센다 — 변화 열의 good', () => {
  const srcs = sources()

  it('`kind: \'delta\'` 를 가진 열 정의는 모두 `good` 을 **적는다**', () => {
    /* `guards/delta-good` 는 `<DeltaCell …/>` 를 손으로 쓴 자리를 센다. 열 정의로 옮긴
     * 자리는 그 정규식에 안 걸리므로 **여기서 센다.** 둘이 같이 있어야 규약이 안 샌다.
     *
     * ⚠ 실제로는 타입이 먼저 잡는다(판별 합집합이라 `good` 이 필수다) — 그래도 글자로
     *   한 번 더 세는 까닭: 타입은 `npx tsc` 를 돌릴 때만 울고, 이 검사는 `pnpm test`
     *   에서 운다. 둘 중 하나만 돌리는 날이 반드시 온다. */
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel === DEF || isTest(s.rel)) continue
      /* 한 열 정의는 `{` 에서 다음 `}` 까지다 — 여러 줄에 걸치므로 줄 단위로 세면
         거짓 신고가 난다(`guards/delta-good` 가 같은 함정에 한 번 빠졌다). */
      for (const m of s.code.matchAll(/\{[^{}]*kind:\s*'delta'[^{}]*\}/g)) {
        if (/\bgood:/.test(m[0])) continue
        const line = s.code.slice(0, m.index).split('\n').length
        hits.push(`${s.rel}:${line} — ${m[0].replace(/\s+/g, ' ').slice(0, 80)}`)
      }
    }
    expect(
      hits,
      `good 을 안 적은 변화 열 ${hits.length}곳. 이 수가 어느 쪽으로 가면 좋은지 적어라:\n` +
        `  금리·수익률 → good: 'down'\n  가격·순매수 → good: 'up'\n` +
        `  z·백분위·저평가·기울기 → good: 'none'\n` +
        hits.join('\n'),
    ).toEqual([])
  })

  it('이 검사가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', () => {
    /* ★ 정규식이 깨지면 위 시험은 「위반 0」으로 **영영 초록**이 된다. */
    const n = srcs
      .filter((s) => s.rel !== DEF && !isTest(s.rel))
      .reduce((acc, s) => acc + [...s.code.matchAll(/kind:\s*'delta'/g)].length, 0)
    /* 2026-11-13 보유 화면 재건으로 `kind: 'delta'` 열 셋이 빠져 딱 10 이 됐다 — 문턱은 「세는 쪽이
       살아 있나」만 묻는 수이고 열의 정원이 아니다. */
    expect(n, '변화 열을 하나도 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(5)
  })
})

describe('부품이 캐논을 지킨다', () => {
  const src = sources().find((s) => s.rel === DEF)

  it('소스를 찾았다 — 이 검사의 전제', () => {
    expect(src, `${DEF} 를 코퍼스에서 못 찾았다`).toBeTruthy()
  })

  it('모든 `<table>` 에 `sr-table` 이 붙는다', () => {
    /* ★ 처음 이 검사를 `/<table\b/` 로 썼더니 **`<table.FlexRender …/>` 를 표로 셌다** —
       라이브러리의 렌더 부품 이름이 `table.` 으로 시작해서다. 즉 이 검사는 켠 첫날에
       실제로 빨개졌고, 그 빨강이 「세는 쪽이 살아 있다」의 증거다. 과녁을 좁혔다:
       여는 꼬리표는 `<table` 뒤에 **빈칸이나 `>`** 가 온다. */
    const code = src?.code ?? ''
    const opens = [...code.matchAll(/<table[\s>][^>]*/g)]
    expect(opens.length, '여는 table 꼬리표를 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    /* ★ `/sr-table/` 로는 **`sr-table-pick` 만 남아도 통과했다**(심은 결함 열 중 유일하게
       안 잡힌 자리). 둘은 다른 클래스다 — `-pick` 은 행 높이와 고르기 틴트만 주고 표의
       치수·테두리·글자는 `sr-table` 이 준다. 낱말로 집는다. */
    for (const m of opens) expect(m[0]).toMatch(/sr-table(?![-\w])/)
  })

  it('고를 수 있는 표에는 `sr-table-pick` 을 더한다', () => {
    expect(src?.code ?? '').toContain('sr-table-pick')
  })

  /* ⛔ 강조색을 수 자리에 쓰지 않는다 — **여기서 다시 세지 않는다.**
   *
   * 처음엔 「이 부품은 표의 모든 칸을 그리는 자리라 한 줄 실수의 범위가 39화면」이라며
   * `guards/direction-color` 의 자를 이 파일에 베껴 왔다. 그 베낀 줄이 **스스로 그 가드에
   * 걸렸다** — 금지 패턴을 글자로 들고 있었으니까(토큰 이름과 숫자칸 클래스 이름이 한 줄에).
   * 메모 「금지어를 설명한 글이 금지어로 잡힌다」가 센 바로 그 꼴이고, 처방도 같다:
   * **금지어는 한 곳에만 글자로 둔다.** 그 한 곳은 `guards/direction-color.test.ts` 이고
   * 거기 코퍼스에 `components/` 가 이미 들어 있다(`guards/_source.ts::SRC_DIRS`).
   * ⇒ 중복을 지웠다. 여기서는 **가리키기만** 한다. */

  it('`DeltaCell` 에 `good` 을 넘긴다 — 기본값에 기대지 않는다', () => {
    const code = src?.code ?? ''
    expect(code).toMatch(/<DeltaCell[\s\S]*?good=/)
  })

  it('정렬 머리가 **단추**다 — 마우스로 되는 것은 키보드로도 된다', () => {
    const code = src?.code ?? ''
    expect(code).toMatch(/<th[\s\S]{0,400}?<button/)
    expect(code).toContain('aria-sort')
  })

  it('고른 행을 `aria-current` 로 말한다', () => {
    expect(src?.code ?? '').toContain("aria-current")
  })

  it('표 기능 등록이 **모듈 스코프**다 — 렌더마다 새로 지으면 행 모델이 버려진다', () => {
    const code = src?.code ?? ''
    const at = code.indexOf('tableFeatures(')
    const fn = code.indexOf('export function DataTable')
    expect(at, 'tableFeatures 호출을 못 찾았다').toBeGreaterThan(-1)
    expect(fn, 'DataTable 정의를 못 찾았다').toBeGreaterThan(-1)
    expect(at, 'tableFeatures 가 컴포넌트 안에 있다').toBeLessThan(fn)
  })

  it('**모든** `localeCompare` 가 `ko` 를 받는다', () => {
    /* ★ 처음엔 「`'ko'` 가 든 `localeCompare` 가 **하나라도** 있나」로 셌다. 심은 결함
     *   (한 호출에서 `'ko'` 빼기)에 **안 빨개졌다** — `distinctValues` 의 호출이 남아서
     *   조건을 메워 줬다. 「있나」가 아니라 **「전부인가」**로 세는 것이 맞는 자였다.
     *
     * ⚠ 이것을 행동으로는 못 가른다: 노드의 기본 로케일에서도 한글 음절 정렬 결과가
     *   `'ko'` 와 같아서 비교 결과가 안 변한다. 그래서 **글자로** 센다 — 못 재는 것을
     *   「잰 것」으로 적지 않는다. */
    /* 줄 단위로 센다 — 괄호 짝을 정규식으로 맞추려다 `String(b.getValue(id)` 의 안쪽
       괄호에서 끊겼다(이 검사가 스스로 한 번 빨개진 자리다). 호출이 한 줄에 서는 것이
       이 파일의 규약이고, 누가 줄을 접으면 이 검사가 **빨개지는 쪽으로** 틀린다. */
    const hits: string[] = []
    let n = 0
    for (const [i, line] of (src?.code ?? '').split('\n').entries()) {
      if (!line.includes('localeCompare')) continue
      n += 1
      if (!line.includes("'ko'")) hits.push(`${i + 1}: ${line.trim().slice(0, 70)}`)
    }
    expect(n, 'localeCompare 호출을 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    expect(hits, `로케일 없는 localeCompare ${hits.length}곳:\n${hits.join('\n')}`).toEqual([])
  })

  it('가상 스크롤이 **기본으로 꺼져** 있다 — 200행 넘는 표가 39화면에 하나다', () => {
    expect(src?.code ?? '').toMatch(/virtual\s*=\s*false/)
  })

  it('못 잰 칸 글자가 **한 곳에서** 나온다 — 화면마다 다른 글자를 쓰지 않는다', () => {
    const code = src?.code ?? ''
    expect(code).toMatch(/const MISSING = '-'/)
  })
})

/* ══ 「무위험」을 화면에서 지운다 ═════════════════════════════════════════════
 *
 * [OWNER 2026-11-03] 「**무위험이라는 표현 자체를 없애.** 걍 국고채랑 통안채만 무위험이지」
 *
 * ⚠ 이 검사가 `app/(shell)/credit/ladder/**` 를 보는데 그건 **표 부품의 소유가 아니다.**
 *   여기 있는 까닭은 `vitest.config.ts` 의 `include` 가 `guards/**`·`lib/**`·`components/**`
 *   뿐이라 **`app/` 아래 시험 파일은 아예 안 돌기** 때문이다. 「안 도는 시험」은 없는
 *   시험이므로 도는 자리에 둔다. include 에 `app/**` 가 더해지면 이 블록을 그 옆으로
 *   옮겨라 — 옮기는 것이 맞고, 지우는 것은 아니다.
 */

describe('계열 이름 — 원천의 틀린 낱말을 화면에 안 쓴다', async () => {
  const { GRADE_UNKNOWN, UNSORTED, fixBucketLabel, inEight, sectorKey, sectorOf, tallyBySector } =
    await import('../lib/eight')

  it('이름이 대놓고 말하는 것만 가른다', () => {
    expect(sectorOf('무위험', '한국전력공사1440')).toBe('공사채')
    expect(sectorOf('무위험', '중소벤처기업진흥공단749')).toBe('공사채')
    /* 꼬리가 붙은 이름 — 「끝에만」으로 좁혔다가 실제로 놓쳤던 둘 */
    expect(sectorOf('무위험', '부산교통공사녹')).toBe('공사채')
    expect(sectorOf('무위험', '한국자산관리공사사')).toBe('공사채')
    expect(sectorOf('무위험', '국고03000-3509')).toBe('국고채권')
    expect(sectorOf('무위험', '통안DC2609')).toBe('통안증권')
    expect(sectorOf('특은채', '한국산업은행')).toBe('산금채')
    expect(sectorOf('특은채', 'IBK기업은행')).toBe('중금채')
    expect(sectorOf('특은채', '한국수출입은행GA9')).toBe('수은채')
    expect(sectorOf('캐피탈', '현대커머셜538-1')).toBe('캐피탈채')
  })

  it('못 집은 것은 **배정하지 않는다** — 추측이 분류가 되면 안 된다', () => {
    for (const name of [
      '농협중앙회',
      '수협중앙회',
      '서울특별시',
      '대구광역시2025-1',
      '경기도26-07',
      '한국중부발전78-1',
      '외국환평형기금채권26-8',
    ])
      expect(sectorOf('무위험', name), name).toBe(UNSORTED)
  })

  it('「무위험」이라는 글자를 **돌려주지 않는다** — 어떤 입력에도', () => {
    const names = ['한국전력공사', '농협중앙회', '국고03000', '', '무위험']
    for (const n of names) {
      expect(sectorOf('무위험', n)).not.toContain('무위험')
      expect(sectorKey('무위험', n, null)).not.toContain('무위험')
      expect(sectorKey('무위험', n, 'AAA')).not.toContain('무위험')
    }
  })

  it('등급이 **없는** 계열과 등급을 **못 읽은** 칸을 섞지 않는다', () => {
    /* 국고채권·통안증권은 신용등급을 안 받는다 — 「미상」이 아니라 축이 없는 것이다. */
    expect(sectorKey('무위험', '국고03000-3509', null)).toBe('국고채권')
    expect(sectorKey('무위험', '통안DC2609', null)).toBe('통안증권')
    /* 공사채는 등급 축이 있고 이 줄은 못 읽은 것이다 — 그렇게 적는다. */
    expect(sectorKey('무위험', '한국전력공사', null)).toBe(`공사채 ${GRADE_UNKNOWN}`)
    expect(sectorKey('무위험', '한국전력공사', 'AAA')).toBe('공사채 AAA')
  })

  it('여덟은 **등급까지** 봐야 한다 — 섹터만으로 들이지 않는다', () => {
    expect(inEight('무위험', '한국전력공사', 'AAA')).toBe(true)
    expect(inEight('무위험', '한국전력공사', 'AA+')).toBe(false)
    expect(inEight('특은채', '한국산업은행', 'AAA')).toBe(true)
    /* 중금채는 오너의 여덟에 **없다**. 앞 판은 `특은채 AAA` 로 뭉뚱그려 이 12건이
       같이 들어와 있었다 — 이름으로 가르자 드러났다. */
    expect(inEight('특은채', 'IBK기업은행', 'AAA')).toBe(false)
    /* 국고채권·통안증권은 등급 축이 없으므로 등급과 무관하게 든다. */
    expect(inEight('무위험', '국고03000-3509', null)).toBe(true)
    expect(inEight('무위험', '통안DC2609', null)).toBe(true)
    /* 못 가른 줄은 여덟이 아니다 — 「아마 공사채」로 들이지 않는다. */
    expect(inEight('무위험', '농협중앙회', 'AAA')).toBe(false)
  })

  it('세는 함수가 **못 가른 것을 빼지 않는다** — 빼면 합이 거짓말한다', () => {
    const offers = [
      { cls: '무위험', name: '한국전력공사', rt: 'AAA' },
      { cls: '무위험', name: '한국가스공사', rt: null },
      { cls: '무위험', name: '농협중앙회', rt: null },
      { cls: '은행채', name: '하나은행', rt: 'AAA' },
    ]
    const t = tallyBySector(offers)
    expect(t.reduce((a, r) => a + r.n, 0), '합이 원래 건수와 같아야 한다').toBe(offers.length)
    expect(t.map((r) => r.sector)).toContain(UNSORTED)
  })

  it('격자 줄 이름에서도 그 낱말을 **갈아 낀다**', () => {
    expect(fixBucketLabel('무위험 AAA')).not.toContain('무위험')
    expect(fixBucketLabel('회사채 AA0'), '다른 줄은 안 건드린다').toBe('회사채 AA0')
  })
})

describe('「무위험」이 화면 코드에 글자로 남지 않는다', () => {
  /** 번역하는 **한 곳**. 원천의 글자는 여기서만 산다 — 나머지는 가리키기만 한다
   *  (메모 「금지어는 훑기지 않는 파일 한 곳에만 글자로」와 같은 처방). */
  const TRANSLATOR = 'lib/eight.ts'
  /* ★★★ **범위를 넓혔다 — 2026-11-09.** 앞 판은 `app/(shell)/credit/ladder/` 한 레인만
   * 훑었는데, [OWNER] 「Quote 삭제」로 그 레인에 **리다이렉트 한 장만** 남아 「셀 대상이
   * 비어서 0」인 시험이 됐다. 캐논이 안 믿는 바로 그 꼴이다(「0 이다로 통과하는 시험을
   * 믿지 않는다 — 셀 대상이 비어서 0 일 수 있다」).
   * 번역기가 `lib/eight.ts` 로 옮겼으므로 규칙의 범위도 원래 말대로 **화면 전부**다. */
  const LANE = 'app/(shell)/'

  it('화면의 **동작하는 코드**에 그 낱말이 없다', () => {
    /* `sources()` 의 `code` 는 주석을 **지운** 것이다 — 까닭을 적은 글은 세지 않는다.
       그게 이 리포에서 다섯 번 난 거짓 양성의 처방이다. */
    const hits: string[] = []
    for (const s of sources()) {
      if (!s.rel.startsWith(LANE) || s.rel === TRANSLATOR || isTest(s.rel)) continue
      for (const [i, line] of s.code.split('\n').entries())
        if (line.includes('무위험')) hits.push(`${s.rel}:${i + 1} — ${line.trim().slice(0, 70)}`)
    }
    expect(
      hits,
      `[OWNER] 「무위험이라는 표현 자체를 없애」. 원천 글자는 ${TRANSLATOR} 에만 두고\n` +
        `화면에는 \`sectorOf\`/\`sectorKey\` 가 지은 이름을 써라:\n${hits.join('\n')}`,
    ).toEqual([])
  })

  /* ⛔ **지운 시험 하나 — 2026-11-09.** 「원천이 지은 글자를 그대로 칸에 넣지 않는다」가
   *   `credit/ladder/LadderTables.tsx` 를 과녁으로 삼고 있었는데 [OWNER] 「Quote 삭제」로
   *   그 화면이 없어졌다. **과녁이 사라진 시험은 지운다** — 남겨 두면 「파일을 못 찾았다」로
   *   영영 빨갛거나, 못 찾으면 건너뛰게 고쳐져 **조용히 0 으로 통과**한다.
   *   ★ 그 시험이 지키던 사실은 남아 있다: 엔진이 지은 무리 이름(`peerKey`·`pk`)은
   *     `fixBucketLabel` 을 지나야 한다. **다시 그런 칸을 그리는 화면이 생기면 그때
   *     같은 시험을 그 화면에 붙여라** — 소스를 훑는 가드는 자료에 실려 오는 낱말을
   *     영영 못 보기 때문이다(그 시험이 생긴 까닭).
   */

  it('이 검사가 셀 범위가 **비어 있지 않다** — 0 으로 통과하지 않는다', () => {
    const lane = sources().filter((s) => s.rel.startsWith(LANE))
    /* ⚠ 번역기는 이제 **레인 밖**이다(`lib/eight.ts`) — 레인 안에 있는지 묻던 앞 판의
       단언은 2026-11-09 에 거짓이 됐다. 두 가지를 따로 묻는다: 번역기가 **있나**,
       그리고 훑을 화면이 **여럿인가**. */
    expect(
      sources().map((s) => s.rel),
      '번역기가 없어졌다 — 그러면 이 규칙을 지킬 자리가 없다',
    ).toContain(TRANSLATOR)
    expect(lane.length, '훑을 화면을 못 찾았다 — 셀 대상이 비면 0 으로 통과한다').toBeGreaterThan(
      20,
    )
  })
})

/* ══ 코이핀 복제 — 건조하게, 계보는 화면에서 뺀다 ════════════════════════════
 *
 * [OWNER 2026-11-03] 「건조한 게 낫고 · 계보는 코이핀처럼 하는 게 낫고 · 코이핀이랑 생긴
 * 거를 거의 카피캣 뜬다고 생각하고 복제」 (`frontend.md` §코이핀을 복제한다).
 *
 * ⚠ 이 검사가 세는 것은 **「그 패널이 없나」**뿐이다. 「건조한가」는 글의 성질이라 기계가
 *   못 센다 — 그건 눈과 리뷰의 몫이다. 못 재는 것을 「쟀다」고 적지 않는다.
 */

describe('계보를 화면에 두지 않는다', () => {
  /* ⚠ `scan/screener/` 를 뺐다 — 2026-11-09 에 화면 자체를 지웠다([OWNER] 「블록 쌓아서
     테크니컬 테스트 폐기」). 지운 화면을 레인에 두면 셀 대상이 줄어 **0 으로 통과**한다. */
  const LANES = ['app/(shell)/credit/ladder/', 'app/(shell)/scan/rv/']
  const mine = () => sources(['.tsx']).filter((s) => LANES.some((l) => s.rel.startsWith(l)))

  it('「이 화면이 못 그리는 것」 접기 패널이 **없다**', () => {
    /* 할 일 목록이지 화면 내용이 아니다. [OWNER 2026-11-09] 「화면에서 빼고 문서로만」 —
       모으는 자리는 `docs/GAPS.md` 이고 빼낸 글 원문은 `docs/removed-panels/` 다. */
    const hits = mine()
      .filter((s) => s.code.includes('못 그리는 것'))
      .map((s) => s.rel)
    expect(hits, '계보 패널을 화면에서 빼라').toEqual([])
  })

  /* ⚠ **전 화면이다.** 앞 판은 이것도 두 레인만 봤고, 그 밖에서 `today/status` 가
     `<GapsTable>` 로 서 있었다(실측 2026-11-09 — 레인을 넓혔으면 거기서 빨개졌다). */
  it('`Gaps`·`Sources` 부품을 안 쓴다 — 출처는 패널 머리 한 줄이면 된다', () => {
    const hits: string[] = []
    for (const s of sources(['.tsx']).filter((s) => s.rel.startsWith('app/(shell)/')))
      for (const name of ['<Gaps', '<Sources'])
        if (s.code.includes(name)) hits.push(`${s.rel} — ${name}`)
    expect(hits, hits.join('\n')).toEqual([])
  })

  it('이 검사가 셀 범위가 비어 있지 않다 — 0 으로 통과하지 않는다', () => {
    expect(mine().length, '두 화면의 tsx 를 못 찾았다').toBeGreaterThan(3)
  })

  /* ★★★ **이제 전 화면이다 — 레인 밖도 0 이다**(2026-11-09, [OWNER] 「화면에서 빼고
     문서로만」). 위 둘은 두 화면만 보는데 규칙은 **모든 화면**의 것이라 이 단언이 나머지를
     맡는다.
     ⚠ **앞 판이 못 박은 「15화면」은 틀린 수였다.** 그 수는 `grep -rl` 로 센 것이고 —
       `sources()` 는 `stripComments` 를 지난 **코드**를 본다 ⇒ 주석에 적힌 「지난 레인이
       이 패널을 뺐다」는 **기록**까지 세어 열다섯이 됐다. 같은 자로 다시 재니 **둘**이었고
       (`today/status/page.tsx` · `today/status/GapsTable.tsx`) 둘 다 이 레인이 뗐다.
       ⇒ 수를 못 박을 때는 **못 박는 자가 무엇을 보는지**를 먼저 보라.
     ⛔ 이 수를 올려서 초록을 얻지 마라 — 0 이 천장이다. */
  it('레인 밖에도 계보 패널이 **없다** — 전 화면 0', () => {
    const left = sources(['.tsx'])
      .filter((s) => s.rel.startsWith('app/(shell)/'))
      .filter((s) => !LANES.some((l) => s.rel.startsWith(l)))
      .filter((s) => s.code.includes('못 그리는 것'))
      .map((s) => s.rel)
    expect(left, left.join(', ')).toEqual([])
  })
})

describe('도구 줄이 **잰 값**을 쓴다', () => {
  const src = () => sources().find((s) => s.rel === DEF)

  /** 선언이 접혀 있어서(`const TOOLBAR =` 다음 줄에 문자열) **줄 하나로는 못 집는다** —
   *  이 파일에서 두 번째로 같은 함정에 걸렸다. 글자 자리를 찾고 둘레를 본다. */
  const toolbar = () => {
    const code = src()?.code ?? ''
    const at = code.indexOf('const TOOLBAR')
    expect(at, 'TOOLBAR 선언을 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(-1)
    return code.slice(at, at + 320)
  }

  it('띠의 바탕·높이·테두리가 토큰이다 — 날 치수를 안 쓴다', () => {
    /* 실측(`laneB/measure_koyfin3.py`): 띠 34px · 바탕 234/255 = `--color-control` ·
       위아래 헤어라인. 34 는 램프에 없어 32(`--row-control`)로 둔다. */
    const bar = toolbar()
    expect(bar).toContain('h-(--row-control)')
    expect(bar).toContain('bg-[var(--color-control)]')
    expect(bar).toContain('border-y')
  })

  it('단추 사이에 **세로 구분선이 없다** — 실측에서 0개였다', () => {
    expect(toolbar(), '첫 판에 넣었던 구분선이 남아 있다').not.toContain('border-l')
  })
})

describe('갈아 끼운 세 화면', () => {
  const srcs = sources(['.tsx'])
  const under = (dir: string) => srcs.filter((s) => s.rel.startsWith(`app/(shell)/${dir}`))

  it('`scan/screener` 에 손으로 쓴 표가 **없다**', () => {
    const hits = under('scan/screener').filter((s) => /<table[\s>]/.test(s.code))
    expect(hits.map((s) => s.rel), '부품을 써라').toEqual([])
  })

  it('`credit/ladder` 에 손으로 쓴 표가 **없다**', () => {
    const hits = under('credit/ladder').filter((s) => /<table[\s>]/.test(s.code))
    expect(hits.map((s) => s.rel), '부품을 써라').toEqual([])
  })

  it('`scan/rv` 에 남은 손 표는 **하나**(히트맵)이고 까닭이 적혀 있다', () => {
    /* 규칙 ①: 「넷 다 아니면 **왜 아닌지 코드에 적는다**」. 표가 남는 것은 결함이
       아니고, **까닭이 없는 것**이 결함이다. 그래서 수와 까닭을 같이 센다.
       ⚠ [job3 2026-11-06] `FactorPanels.tsx` 가 `risk/loss` 에서 여기로 옮겨 오며
       둘(로딩표·분해표)이 늘었다 — 그때의 「한 장」은 이사 전 수다.
       ★★★ **2026-11-16 Astryx 재건: 둘 → 하나.** PCA 분해 표가
       `curve/factor/_Decomp.tsx` 의 **Astryx `Table`** 로 갔다(`renderCell` 이 함수
       프롭이라 서버 부품에서 못 써서 파일을 떼었다). 남은 하나는 히트맵이고, 그 자리는
       다음 레인이 `src/ui/data/HeatTable.tsx` 로 옮긴다.
       ⇒ **수가 줄어드는 것이 이 레인의 목적이다** — 줄면 이 줄을 같이 줄인다. */
    const files = under('scan/rv')
    const n = files.reduce((acc, s) => acc + [...s.code.matchAll(/<table[\s>]/g)].length, 0)
    expect(n, 'scan/rv 의 손 표는 하나여야 한다(히트맵 1)').toBe(1)
    const page = files.find((s) => s.rel.endsWith('scan/rv/page.tsx'))
    /* 까닭은 **주석**에 있다 — `code` 는 주석을 걷으므로 `raw` 를 본다. */
    expect(page?.raw ?? '', '히트맵을 남긴 까닭이 코드에 없다').toMatch(/원시형 ②|히트맵/)
  })
})
