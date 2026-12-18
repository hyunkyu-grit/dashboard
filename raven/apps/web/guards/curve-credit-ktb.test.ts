import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT } from './_source'

/* `/curve/credit` 의 두 가지 — **줄의 둘째 다리는 국고채다** · **그림은 첫 화면에서 선다**.
 *
 * ★★★ ⒜ [OWNER 2026-12-02 · 레인 A] 「크레딧 탭은 **국고 대비 스프레드만** 보인다」.
 *   앞 판에는 「등급·섹터 간」 묶음(카드AA+ − 은행채 · 캐피탈AA- − 카드AA+ ·
 *   회사채AAA − 공사채)이 **표·그림·기본값·범례·말풍선**에 다 섞여 있었다.
 *   ⇒ 걷는 자리는 **자료를 짓는 곳**(`page.tsx`)이다 — 보기에서 숨기면 다음 사람이 도로
 *     꺼낸다(이 리포가 「거르개 뒤에 숨겨 두는 것도 아니다」라 못박은 그 자리).
 *
 * ★★★ ⒝ 「칠한 점 > 0」은 「그림이 보인다」가 아니다(`OWNER_RULES` §8.1 ⒞). 이 가드가
 *   브라우저를 안 띄우므로 **그림이 설 수 있는 조건**까지만 센다 — 첫 화면에 켜진 줄이
 *   있고, 그 줄의 섹터가 **테너를 다 채워** 선을 그을 수 있나(`CreditTab::drawable`).
 *   픽셀은 `tools/check_hscroll.py` 와 스샷이 본다. 둘을 섞지 않는다.
 *
 * ⚠ 덤프를 읽는다. 덤프가 없으면 **통과가 아니라 실패**다 — 「못 쟀다」는 「통과」가 아니다.
 */

const AX = path.join(ROOT, '..', 'web-astryx')
const CREDIT = path.join(AX, 'app', '(shell)', 'curve', 'credit')

/** 주석을 걷는다 — 「무엇을 지웠다」고 적은 설명문이 선언으로 세어지면 안 된다. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function code(...p: string[]): string {
  const f = path.join(...p)
  expect(fs.existsSync(f), `${f} 가 없다 — 파일이 옮겨졌으면 이 가드가 **조용히 빈다**`).toBe(
    true,
  )
  return stripComments(fs.readFileSync(f, 'utf8'))
}

type Pt = {
  tenor: string
  level: number | null
  vsBaseBp: number | null
}
type Dump = {
  base: string
  asof: string
  types: { code: string; pts: Pt[] }[]
  /** 날짜축 이력 — `?` 인 까닭은 **이 블록 전에 뜬 덤프**도 읽히기 때문이다. 다만 이
   *  가드는 **있어야 한다**고 못박는다(없으면 그림이 설 자료가 없다). */
  hist?: {
    base: string
    dates: string[]
    series: Record<string, Record<string, (number | null)[]>>
  }
}

function dump(): Dump {
  const f = path.join(AX, 'public', 'data', 'credit_curve.json')
  expect(
    fs.existsSync(f),
    '덤프가 없다: apps/web-astryx/public/data/credit_curve.json — python scripts/dump_credit_curve.py --write',
  ).toBe(true)
  return JSON.parse(fs.readFileSync(f, 'utf8')) as Dump
}

/** `const NAME = [ ... ]` 안의 작은따옴표 글자들. 값을 두 자리에 적지 않으려고 **읽는다**. */
function listOf(src: string, name: string): string[] {
  const m = src.match(new RegExp(`const ${name}[^=]*=\\s*\\[([^\\]]*)\\]`))
  expect(m, `${name} 선언을 못 찾았다`).toBeTruthy()
  return [...(m as RegExpMatchArray)[1].matchAll(/'([^']+)'/g)].map((x) => x[1] as string)
}

describe('크레딧 탭 — 줄의 둘째 다리는 **같은 테너의 국고채**다', () => {
  it('⒜ 덤프의 기준이 국고채이고 `vsBaseBp` 가 **그 테너의** 국고 수준을 뺀 값이다', () => {
    const d = dump()
    expect(d.base, '기준이 국고채가 아니다 — 「국고 대비」가 거짓말이 된다').toBe('KTB')
    const by = new Map(d.types.map((t) => [t.code, new Map(t.pts.map((p) => [p.tenor, p]))]))
    const ktb = by.get('KTB')
    expect(ktb, '덤프에 국고채 줄이 없다').toBeTruthy()
    let checked = 0
    for (const [cd, pts] of by) {
      if (cd === 'KTB') continue
      for (const [tenor, p] of pts) {
        const k = (ktb as Map<string, Pt>).get(tenor)
        if (p.vsBaseBp == null || p.level == null || k?.level == null) continue
        checked += 1
        /* 같은 **테너**의 국고를 뺀 값인가. 다른 테너를 빼면 여기서 어긋난다. */
        expect(
          Math.abs(p.vsBaseBp - (p.level - k.level) * 100),
          `${cd} ${tenor} 의 국고 대비가 그 테너의 국고 수준 차가 아니다`,
        ).toBeLessThan(0.051)
      }
    }
    expect(checked, '댄 칸이 없다 — 덤프가 비었거나 열쇠가 바뀌었다').toBeGreaterThan(40)
  })

  it('⒝ 화면이 쌓는 줄의 수는 **`vsBase*` 하나에서만** 온다 — 섹터끼리 빼는 자리가 없다', () => {
    const page = code(CREDIT, 'page.tsx')
    /* 두 섹터의 점을 빼는 자리는 쌍(pair) 뿐이었다. 그 배선이 통째로 없어야 한다. */
    expect(page, '「등급·섹터 간」 쌍 목록이 아직 있다').not.toMatch(/\bPAIRS\b/)
    expect(page, '쌍을 쌓는 배선이 아직 있다').not.toMatch(/\bpairs\b/)
    expect(page, '두 섹터 칸을 빼는 자(diff)가 아직 있다').not.toMatch(
      /const diff = \(|diff\(pa\?\.|diff\(ta/,
    )
    expect(page, '쌍 묶음의 이름표가 아직 있다').not.toContain('등급·섹터 간')
    /* 줄의 수는 그 섹터 **한 점**에서만 나온다. */
    expect(page, '국고 대비를 `vsBaseBp` 에서 읽지 않는다').toMatch(/spread:\s*p\?\.vsBaseBp/)
  })

  it('⒞ 부품에도 쌍 배선이 없다 — 표·그림·범례·말풍선 어디에도', () => {
    const tab = code(CREDIT, 'CreditTab.tsx')
    expect(tab, 'CreditTab 이 아직 쌍을 받는다').not.toMatch(/\bpairs\b/)
    expect(tab, '쌍 전용 까닭글이 아직 있다').not.toMatch(/\bNOT_A_LINE\b/)
    expect(tab, '쌍 묶음의 이름표가 아직 있다').not.toContain('등급·섹터 간')
  })
})

describe('크레딧 탭 — 그림은 **첫 화면에서** 적어도 한 계열을 그린다', () => {
  it('기본 켜짐 줄이 있고, 그 섹터가 단면 테너를 다 채운다(= 선이 선다)', () => {
    const page = code(CREDIT, 'page.tsx')
    const checked = listOf(page, 'DEFAULT_CHECKED')
    const tenors = listOf(page, 'SECTION_TENORS')
    expect(checked.length, '첫 화면에 켜진 줄이 없다 — 그림이 빈 판으로 뜬다').toBeGreaterThan(0)
    expect(tenors.length, '단면 테너가 없다').toBeGreaterThan(0)

    /* 줄 id 의 꼴이 부품이 **선을 찾는 열쇠**와 같아야 한다(`cr-<코드>-<테너>`).
       갈리면 줄은 켜져 있는데 그림은 빈다 — 눈으로만 보이는 결함이다. */
    const tab = code(CREDIT, 'CreditTab.tsx')
    expect(tab, '줄 id 를 `cr-<코드>-<테너>` 로 짓지 않는다').toContain('`cr-${s.code}-${r.tenor}`')
    /*  ★ **묻는 것이 바뀌었다** [OWNER 2026-12-02 항목 4 (b)]. 앞 판은 그림이 줄 id 에서
        **섹터를 떼어** 섹터 커브를 찾았으므로 `` `cr-${x.code}-` `` 를 못박고 있었다.
        이제 선은 **줄 하나**라 떼어낼 것이 없고, 세 자리(선·말풍선·덧말)가 **한 색인**
        (`byId`)으로 줄을 찾는다 ⇒ 그 색인이 **같은 열쇠 꼴로 지어지고** 조회가 그것을
        지나는지를 못박는다. 색인을 거치지 않는 `find` 가 다시 생기면 이 줄이 빨개진다. */
    expect(tab, '줄 색인(`byId`)이 없다 — 줄을 찾는 자가 여럿이면 한 자리는 낡는다')
      .toContain('const byId = useMemo(')
    expect(tab, '그림이 줄 색인을 지나지 않는다').toContain('byId.get(id)')

    const by = new Map(dump().types.map((t) => [t.code, new Map(t.pts.map((p) => [p.tenor, p]))]))
    let drawable = 0
    for (const id of checked) {
      const m = id.match(/^cr-(.+)-([^-]+)$/)
      expect(m, `기본 켜짐 줄 ${id} 가 \`cr-<코드>-<테너>\` 꼴이 아니다`).toBeTruthy()
      const [, sector, tenor] = m as RegExpMatchArray
      const pts = by.get(sector as string)
      expect(pts, `기본 켜짐 줄의 섹터 ${sector} 가 덤프에 없다`).toBeTruthy()
      expect(
        tenors.includes(tenor as string),
        `기본 켜짐 줄의 테너 ${tenor} 가 단면 테너에 없다 — 켜도 선이 안 선다`,
      ).toBe(true)
      /* ★★★ **묻는 것이 바뀌었다** [OWNER 2026-12-02 항목 4 (b)]. 앞 판의 물음은
         「그 섹터가 **단면** 테너를 다 채우나」였다 — 그때 그림이 단면 커브였기 때문이다.
         이제 선은 **그 줄의 일별 이력**이므로 물음도 그것이다: `hist.series[코드][테너]` 에
         값이 **하나라도** 있나(`CreditTab::drawableRows` 와 같은 자). */
      const h = dump().hist?.series?.[sector as string]?.[tenor as string]
      if (h?.some((v) => v != null)) drawable += 1
    }
    expect(
      drawable,
      '기본 켜짐 줄 가운데 선을 그을 수 있는 것이 **하나도 없다** — 첫 화면의 그림이 빈다',
    ).toBeGreaterThan(0)
  })
})

/*  ★★★ ⒞ **이력은 오늘 칸과 같은 수여야 한다** [OWNER 2026-12-02 항목 4 (b)].
 *    까닭: 같은 「국고 대비」가 **두 자리**(오늘 칸 `vsBaseBp` · 이력 마지막 점)에 적히는
 *    꼴이다. 둘이 갈리면 화면은 표와 그림에서 **다른 수**를 보이면서 둘 다 그럴듯하다 —
 *    이 리포가 「같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다」라 부르는 그 결함이다.
 *    덤프가 둘을 **한 함수**(`bp()`)로 짓는다는 것을 수로 못박는다.
 *  ⚠ `null` 을 **0 으로 세지 않는다** — 빈 날은 빈 날로 남아야 한다(그것이 이 항목의 조건).
 */
describe('크레딧 탭 — 이력의 마지막 점은 **오늘 칸과 같은 수**다', () => {
  it('`hist` 가 있고, 날짜 수와 계열 길이가 맞고, 마지막 점이 `vsBaseBp` 와 같다', () => {
    const d = dump()
    const h = d.hist
    expect(h, '덤프에 `hist` 블록이 없다 — 날짜축 그림이 설 자료가 없다').toBeTruthy()
    const hist = h as NonNullable<typeof h>
    expect(hist.base, '이력의 기준이 국고채가 아니다').toBe('KTB')
    expect(hist.dates.length, '이력 날짜가 없다').toBeGreaterThan(0)
    expect(hist.dates.at(-1), '이력의 끝 날짜가 덤프 기준일과 다르다').toBe(d.asof)

    let compared = 0
    let gaps = 0
    for (const [codeKey, perTenor] of Object.entries(hist.series)) {
      expect(codeKey, '이력에 기준(국고채) 줄이 들어 있다 — 자기와의 차는 0 이고 그 0 은 '
        + '「없다」와 섞이면 안 된다').not.toBe('KTB')
      const pts = new Map(
        (d.types.find((t) => t.code === codeKey)?.pts ?? []).map((p) => [p.tenor, p]),
      )
      for (const [tenor, series] of Object.entries(perTenor)) {
        expect(
          series.length,
          `${codeKey} ${tenor} 의 계열 길이가 날짜 수와 다르다 — 자리가 밀려 그림이 날짜를 `
            + '한 칸씩 어긋나게 읽는다',
        ).toBe(hist.dates.length)
        const todayCell = pts.get(tenor)?.vsBaseBp ?? null
        const lastPoint = series.at(-1) ?? null
        if (todayCell == null || lastPoint == null) {
          gaps += 1
          continue
        }
        expect(
          Math.abs(lastPoint - todayCell),
          `${codeKey} ${tenor}: 이력의 마지막 점 ${lastPoint} 과 오늘 칸 ${todayCell} 이 다르다`,
        ).toBeLessThan(0.05)
        compared += 1
      }
    }
    expect(compared, '대조한 칸이 하나도 없다 — 이 가드가 0 으로 통과했다').toBeGreaterThan(0)
    //   빈 칸이 **있을 수 있다**(원천이 안 주는 테너). 다만 전부 비면 대조가 뜻이 없다.
    expect(gaps, '모든 칸이 비었다 — 이력이 전부 `null` 이다').toBeLessThan(compared)
  })
})

/*  ★★★ ⒟ **「대사 못 함」 꼴에서도 화면이 선다** [고침 2026-12-02 · 관문 ④ 가 잡았다].
 *
 *    `dump_curve_src.compare_spreads` 는 **두 꼴**을 낸다 — 성공이면
 *    `{excluded, cells, verdict, …}` 이고 못 대면 **`{asofOurs, ok:false, why}`** 뿐이다.
 *    `spreadWitness` 가 성공 꼴만 가정해 `compare.excluded[code]` 를 읽고 있었고, 아침 덤프가
 *    「⛔ 대사 못 함 — 원천에 2026-12-01 줄이 없다」를 적은 날 **`/curve/credit` 이 500** 이
 *    됐다(실측 2026-12-02 08:55 · 관문 `curve/credit status=500`).
 *    ⚠ 그때 **타입은 멀쩡했다** — 선언이 그 열들을 전부 필수라 적어 두어 컴파일러가 결함을
 *      숨겼다. 이 리포의 「`v as View` 캐스트가 틀린 글자를 무사건으로 만들었다」와 같은 꼴.
 *    ⇒ 이 가드는 **읽는 쪽이 짧은 꼴을 막는지**를 글자로 못박는다(브라우저를 안 띄운다).
 */
describe('curve/_src — 원천 대사가 **못 돌아도** 증인 함수가 죽지 않는다', () => {
  it('`spreadWitness` 가 `compare` 의 짧은 꼴을 먼저 걸러낸다', () => {
    const src = code(AX, 'app', '(shell)', 'curve', '_src.ts')
    //   ① 짧은 꼴을 **먼저** 막는다 — `excluded` 를 읽기 전에.
    const guardAt = src.indexOf('cmp.ok === false')
    const readAt = src.indexOf('cmp.excluded[code]')
    expect(guardAt, '`compare.ok === false` 를 안 본다 — 못 댄 날 화면이 죽는다')
      .toBeGreaterThan(-1)
    expect(readAt, '`excluded` 를 읽는 자리가 없다 — 이 가드가 과녁을 잃었다')
      .toBeGreaterThan(-1)
    expect(guardAt, '`excluded` 를 **거르기 전에** 읽는다 — 순서가 뒤집히면 500 이 돌아온다')
      .toBeLessThan(readAt)
    //   ② `excluded`·`cells` 가 없을 수도 있다는 것을 **타입이 말해야** 한다.
    expect(src, '`excluded` 가 필수로 선언돼 있다 — 타입이 거짓말을 하면 컴파일러가 결함을 숨긴다')
      .toContain('excluded?: Record<string, string>')
    expect(src, '`cells` 가 필수로 선언돼 있다').toContain('cells?: {')
    //   ③ 그리고 **옛 꼴로 돌아가지 않았나** — 방어 없는 직접 읽기가 남아 있으면 빨강.
    expect(src, '`d.spreads.compare.excluded[` 를 바로 읽는 자리가 남아 있다')
      .not.toContain('d.spreads.compare.excluded[')
  })
})
