import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, globalsCss, sources, stripComments } from './_source'

/* 홈(원화 FICC) 격자 — **되돌아가도 아무 시험이 안 울던 자리**를 센다.
 *
 * 이 화면의 결함은 전부 **조용하다**:
 *   · 줄 목록이 하나 늘어도 화면은 멀쩡하다(명세는 「적힌 것 말고 더 넣지 마라」였다)
 *   · 크레딧 여섯의 이름이 바뀌어도 수는 그대로 선다(오너 원장과 갈린다)
 *   · 패널이 제 기준일을 잃고 화면 머리 날짜 하나에 묶여도 **수는 다 보인다** —
 *     사흘치를 한 날로 보이게 하는 것이 이 화면의 가장 비싼 거짓말이다
 *   · 화면 파일이 `@/lib/home` 을 **값으로** 가져오면 `node:fs` 가 브라우저 묶음으로
 *     끌려가 빌드가 깨진다. 이건 실제로 났다(2026-11-04) — 타입만 가져가야 한다
 *   · 그림의 높이를 수로 박으면 1080 에서 바닥이 비고 900 에서 잘린다
 *
 * ⚠ 이 가드가 **못 재는 것**: 「색이 예쁜가」·「빈 자리가 거슬리나」. 그건 `pnpm measure`
 *   와 눈의 몫이다. 여기서는 **글자와 식**만 센다.
 */

const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const code = (rel: string): string => stripComments(read(rel))

const px = (css: string, name: string): number | null => {
  const m = new RegExp(`${name}\\s*:\\s*([0-9.]+)px`).exec(css)
  return m ? Number(m[1]) : null
}

const HOME = 'app/(shell)/home/now'

describe('홈 격자 — 열 셋과 한 열 경계', () => {
  it('한 열 경계가 **식에서** 나온다 (--container-home = 1280 − 레일 − 본문 여백 둘)', () => {
    /* 명세의 1280 은 **뷰포트**이고 컨테이너 쿼리가 보는 것은 **본문**이다. 둘을 같은 수로
       적으면 레일 폭만큼 일찍/늦게 접힌다 — 화면은 그래도 멀쩡해 보인다. */
    const css = globalsCss()
    const rail = px(css, '--rail-width')
    const gap = px(css, '--spacing-3')
    const home = px(css, '--container-home')
    expect(rail, '--rail-width 가 globals.css 에 없다').not.toBeNull()
    expect(gap, '--spacing-3 이 globals.css 에 없다').not.toBeNull()
    expect(home, '--container-home 이 globals.css 에 없다').not.toBeNull()
    const want = 1280 - (rail as number) - 2 * (gap as number)
    expect(home, `--container-home ${home} ≠ 1280 − ${rail} − 2×${gap} = ${want}`).toBe(want)
  })

  it('뿌리가 **열 셋**이고 좁으면 한 열이다', () => {
    const src = code(`${HOME}/HomeBoard.tsx`)
    expect(src, '컨테이너를 안 열면 `@home:` 변형이 아무 데도 안 걸린다').toContain('@container')
    expect(src, '좁을 때 한 열로 떨어지는 규칙이 없다').toContain('@home:flex-row')
    /* 열 셋의 비율 — 왼쪽·오른쪽이 같고 가운데가 둘을 합친 만큼이다(명세 ~420 : flex : ~420). */
    expect((src.match(/flex-\[25\]/g) ?? []).length, '왼쪽·오른쪽 열이 둘이 아니다').toBe(2)
    expect(src, '가운데 열이 없다').toContain('flex-[50]')
  })

  it('패널 열이 **바닥까지** 선다 — 남는 자리를 줄 수에 맞춰 나눈다', () => {
    const src = code(`${HOME}/HomeBoard.tsx`)
    expect(src, '뿌리가 뷰포트 높이를 안 먹으면 열이 바닥에 안 닿는다').toContain('@home:h-full')
    expect(src, '남는 자리를 나누는 자리가 없다(flexGrow)').toContain('flexGrow')
    expect(src, '나누는 몫이 줄 수에서 나와야 한다').toMatch(/weight/)
  })
})

describe('홈 — 화면이 서버 전용 모듈을 «값으로» 안 가져온다', () => {
  it("`'use client'` 파일은 `@/lib/home` 을 **타입으로만** 가져온다", () => {
    /* ⛔ 2026-11-04 실측: `GlobalYields.tsx` 가 상수 하나를 값으로 가져왔더니
       `the chunking context does not support external modules (request: node:fs)` 로
       **빌드가 통째로 깨졌다.** 타입은 지워지고 값은 묶음에 들어간다. */
    const bad: string[] = []
    for (const s of sources(['.tsx', '.ts'])) {
      if (!s.rel.startsWith(`${HOME}/`)) continue
      if (!/^['"]use client['"]/.test(s.raw.trimStart())) continue
      /* `{...}` 를 **안 넘는** 패턴이라 앞 import 들을 삼키지 않는다 — 이 리포는 세미콜론을
         안 쓰므로 `[^;]*` 로 잡으면 파일 머리의 import 가 통째로 들어온다(첫 판이 그랬다). */
      for (const m of s.code.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+'@\/lib\/home'/g)) {
        if (!m[1]) bad.push(`${s.rel} — 값으로 가져왔다: {${m[2]}}`)
      }
    }
    expect(bad, bad.join('\n')).toEqual([])
  })

  it('순수 선택자(`lib/homefi.ts`)는 파일을 **안 읽는다** — 그래서 화면이 가져갈 수 있다', () => {
    const src = code('lib/homefi.ts')
    expect(src, 'lib/homefi.ts 가 node:fs 를 가져왔다 — 그러면 화면이 못 쓴다').not.toMatch(
      /from\s+'node:(fs|path)'/,
    )
  })
})

describe('홈 — 줄 목록이 범위 전부다', () => {
  const homefi = code('lib/homefi.ts')
  const home = code('lib/home.ts')

  it('IRS 마디 넷에서 **커브 여섯 · 플라이 넷**이고 그 이름이다', () => {
    for (const id of ['1s3s', '1s5s', '1s10s', '3s5s', '3s10s', '5s10s']) {
      expect(homefi, `커브 ${id} 가 없다`).toContain(`'${id}'`)
    }
    for (const id of ['1s3s5s', '1s3s10s', '1s5s10s', '3s5s10s']) {
      expect(homefi, `플라이 ${id} 가 없다`).toContain(`'${id}'`)
    }
    /* 수는 `lib/homefi.test.ts` 가 **불러서** 센다 — 여기서는 이름이 소스에 사는지만 본다. */
  })

  it('크레딧 여섯이 **오너 원장의 종별 코드**이고 순서가 위험 사다리다', () => {
    const m = /CREDIT_ROWS[^=]*=\s*\[([^\]]*)\]/.exec(home)
    expect(m, 'CREDIT_ROWS 가 없다').not.toBeNull()
    const got = [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1])
    expect(got, '명세의 여섯 줄 · 이 순서(공사·산금·은행·카드·캐피탈·회사)').toEqual([
      'SPB',
      'KDB',
      'BD',
      'CARD',
      'OFB',
      'CB1',
    ])
  })

  it('환율 여섯 · 원자재 넷 — 적힌 것 말고 더 안 넣는다', () => {
    const fx = /FX_ROWS[^=]*=\s*\[([\s\S]*?)\n\]/.exec(home)
    const cm = /CMDTY_ROWS[^=]*=\s*\[([\s\S]*?)\n\]/.exec(home)
    expect(fx, 'FX_ROWS 가 없다').not.toBeNull()
    expect(cm, 'CMDTY_ROWS 가 없다').not.toBeNull()
    /* 엔원은 티커가 없어 **파생**으로 세운다 — 목록에는 다섯이고 화면에는 여섯이다. */
    const fxN = [...(fx?.[1] ?? '').matchAll(/ticker:/g)].length
    expect(fxN, '환율 목록이 다섯이 아니다(엔원은 파생이라 목록 밖)').toBe(5)
    expect(home, '엔원 파생 줄이 없다').toContain('jpyKrwRow')
    const cmN = [...(cm?.[1] ?? '').matchAll(/ticker:/g)].length
    expect(cmN, '원자재가 넷이 아니다').toBe(4)
  })

  it('국고는 **1Y·3Y·5Y·10Y 넷**이다', () => {
    const m = /FI_TENORS[^=]*=\s*\[([^\]]*)\]/.exec(home)
    const got = [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1])
    expect(got).toEqual(['1Y', '3Y', '5Y', '10Y'])
  })

  it('나라는 **다섯**이고 호주가 없다 — 명세는 일곱이지만 오너가 뺐다', () => {
    const flag = code('lib/flag.ts')
    const n = [...flag.matchAll(/\{\s*cc:\s*'/g)].length
    expect(n, `나라 목록이 다섯이 아니다(${n})`).toBe(5)
    expect(flag, '호주가 되돌아왔다 — [OWNER 2026-11-04] 「그럼 호주 빼버리자」').not.toMatch(
      /cc:\s*'AU'/,
    )
  })
})

describe('홈 — 기준일을 하나로 묶지 않는다', () => {
  it('표 패널이 **제 기준일**을 머리에 단다', () => {
    const src = code(`${HOME}/HomeBoard.tsx`)
    /* ★ 2026-11-12 에 머리에서 **출처 파일을 뺐다** — [OWNER] 「`curve_hist.json · govt`
       요런것들도 다 없애」. 그래서 글자가 템플릿(`` `${p.asof} · ${p.source}` ``)에서
       값 하나(`p.asof ?? MISSING`)로 바뀌었다. 이 가드가 지키는 **사실은 안 바뀐다** —
       「패널이 **제** 기준일을 단다」이고, 날짜를 뺀 것이 아니라 설명을 뺀 것이다.
       ⇒ 글자 모양이 아니라 **`p.asof` 가 머리로 가는가**를 집는다. */
    expect(src, '패널 머리가 제 asof 를 안 적는다 — 덤프 다섯의 날짜가 셋이다').toMatch(
      /source=\{`?\$?\{?p\.asof/,
    )
  })

  it('팩터 판의 **조달금리 이름**이 머리에 선다 (명세: 「어느 것을 썼는지 적어라」)', () => {
    const src = code(`${HOME}/HomeBoard.tsx`)
    expect(src, '조달금리를 안 적으면 캐리가 무엇으로 셈한 수인지 화면이 말을 못 한다').toMatch(
      /조달 \$\{data\.factors\.funding\}/,
    )
    expect(code('lib/home.ts'), '조달금리가 CD 91일이 아니다').toContain("funding: 'CD 91일'")
  })

  it('캐리의 두 다리가 **같은 날**에서 온다', () => {
    const src = code('lib/home.ts')
    /* 국고는 `curve_hist`, 조달은 `risk` — 파일이 둘이라 날짜가 갈릴 수 있다.
       교집합의 마지막 날까지만 세고 그 날짜를 패널이 적는다. */
    expect(src, '조달금리를 날짜로 안 맞춘다 — 하루 어긋난 캐리는 화면에서 안 보인다').toContain(
      'fundingAsof',
    )
    expect(src, '교집합의 마지막 날에서 자르는 자리가 없다').toMatch(/funding\[i\] != null/)
  })
})

describe('홈 — 없는 것을 짓지 않는다', () => {
  it('FSW 는 **덤프 필드**에서 고른다 — 새 선물 가격기를 안 짓는다', () => {
    const src = code('lib/home.ts')
    expect(src, 'FSW 를 덤프에서 안 고른다').toContain('fsw-${t}-KTB')
    expect(src, '있는 필드 먼저 고르는 선택자를 안 쓴다').toContain('pickFirstLive')
    /* 선물 내재금리를 **다시 셈하면** 레거시와 수가 갈린다. 그 낱말이 홈에 없어야 한다. */
    expect(src, '홈이 선물 내재금리를 다시 셈한다').not.toMatch(/내재금리\s*=/)
  })

  it('엔원은 **파생**이고 그 사실이 화면에 적힌다', () => {
    const src = code('lib/home.ts')
    expect(src, '엔원을 교차로 안 셈한다').toContain('crossSeries')
    expect(src, '파생이라는 것을 패널이 안 적는다 — 받은 수와 낸 수를 섞으면 안 된다').toContain(
      'JPYKRW = 달러원 ÷ 달러엔',
    )
  })

  /* ★★★ **이 시험은 2026-11-12 에 뒤집혔다.** 앞 판은 「크레딧 줄에 계열이 붙으면 실패」로
     `series: null` 을 **못박고** 있었고, 그 근거는 `lib/home.ts` 의 「`credit_curve.json` 에
     일별 배열이 없다」였다. 그 문장은 **그 덤프에 대해서만** 참이었다 — 이력이
     `curve_hist.matrix` 에 파생으로 있다(`bsw-T-KTB − bsw-T-{code}`, IRS 가 약분된다 ·
     12칸 전수 검산 일치 · 750일). [OWNER 2026-11-12] 「체크박스는 지금 크레딧에는 들어가야」
     ⇒ 이제 지키는 것은 **「파생으로 세운다」와 「6M·9M 에는 안 세운다」** 둘이다. */
  it('크레딧 줄은 **파생 이력**으로 계열을 세운다 — 덤프를 고치지 않는다', () => {
    const src = code('lib/home.ts')
    expect(src, '크레딧 계열을 curve_hist 의 bsw 두 셀에서 안 뺀다').toMatch(
      /bsw-\$\{tenor\}-KTB[\s\S]{0,200}?bsw-\$\{tenor\}-\$\{code\}/,
    )
    /* 「가진 것만 내건다」. 6M·9M 은 `bsw` 셀이 없어 **표에만** 선다 — 그 둘에 계열을
       세우면 눌러도 아무 일이 안 나고, 그건 화면이 하는 거짓말이다. */
    expect(src, '그림에 올릴 테너를 좁히지 않았다 — 6M·9M 은 bsw 셀이 없다').toMatch(
      /CREDIT_SERIES_TENORS[^=]*=\s*\[\s*'1Y',\s*'3Y'\s*\]/,
    )
  })

  it('표 부품이 **계열 있는 줄에만** 체크박스를 세운다', () => {
    const src = code(`${HOME}/FiccTable.tsx`)
    expect(src, '체크박스를 조건 없이 세운다').toMatch(/row\.series \?/)
  })
})

describe('홈 그림 — bp 와 % 를 한 축에 안 올린다', () => {
  it('그림이 **축 목록**을 받는다', () => {
    const src = code(`${HOME}/NormChart.tsx`)
    expect(src, '축을 단위에서 안 낸다').toContain('normAxes')
    expect(src, 'TimeSeries 에 축을 안 넘긴다').toMatch(/axes=\{axes\}/)
  })

  it('정규화가 **창을 자른 뒤** 일어난다 — 1M 을 눌러도 0 에서 출발한다', () => {
    const ts = code('components/charts/TimeSeries.tsx')
    /*  ★★★ **글자가 아니라 «순서»를 집는다** — 2026-11-11.
        앞 판은 `s.rebase(sliceRange(…))` 한 덩이를 글자로 찾았다. 장중 축을 더하며 그 자리가
        `const cutPts = …` / `s.rebase(cutPts)` 두 줄로 갈렸고 **동작은 같은데 가드가 빨개졌다**
        (이 리포의 「가드는 글자가 아니라 사용의 모양을 집어라」가 가리키는 바로 그 자리다).
        지켜야 하는 사실은 하나다: **자른 뒤에 눕힌다.** 그래서 ① 자르는 호출이 눕히는 호출보다
        «먼저» 나오고 ② 눕히기가 **원본 `s.points` 에 직접** 걸리지 않는 것을 본다. */
    const iSlice = ts.indexOf('sliceRange(s.points')
    const iRebase = ts.indexOf('s.rebase(')
    expect(iSlice, '창을 자르는 호출이 없다').toBeGreaterThan(-1)
    expect(iRebase, '눕히는 호출이 없다').toBeGreaterThan(-1)
    expect(iSlice, 'rebase 가 sliceRange 보다 먼저 걸린다').toBeLessThan(iRebase)
    expect(ts, 'rebase 가 **원본** 점에 직접 걸린다 — 창을 안 자르고 눕힌다').not.toMatch(
      /s\.rebase\(\s*s\.points/,
    )
  })

  it('계열이 **제 축**에 올라탄다 — 선도, 배지도', () => {
    const ts = code('components/charts/TimeSeries.tsx')
    /* ★ 2026-11-09 — `TimeSeries` 가 `lightweight-charts` 로 옮겨 **잴 자리가 하나로 줄었다.**
       ECharts 판에서는 `yAxisIndex: axisOf[i]` 가 **두 자리**(선 하나 · 배지 자리 하나)에
       살았고, 한쪽만 0 으로 되돌려도 가드가 통과하던 전례가 있어 둘을 따로 집었다.
       LWC 는 **배지를 제가 그린다**(`title` + `lastValueVisible`) — 우리가 화소를 재지
       않으므로 「배지가 엉뚱한 높이」가 **원리상 안 난다**. 남은 한 자리만 지킨다.
       ⇒ 계열이 제 축을 고르는 곳은 `priceScaleId` 다. 0번 축이 오른쪽(기본)이다. */
    expect(ts, '선이 모두 한 축에 간다 — 섞인 그림이 거짓말을 한다').toMatch(
      /priceScaleId: ai === 0 \? 'right' : 'left'/,
    )
    expect(ts, '둘째 축을 안 연다 — 축이 하나면 bp 와 % 가 한 축에 포갠다').toMatch(
      /visible: axList\.length > 1/,
    )
  })

  it('기간 칸은 **가진 것만** 내건다 — 5Y·10Y 가 없다', () => {
    const src = code('app/(shell)/home/now/NormChart.tsx')
    const m = /HOME_RANGES[^=]*=\s*\[([^\]]*)\]/.exec(src)
    expect(m, 'HOME_RANGES 가 없다').not.toBeNull()
    const got = [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1])
    /* 명세는 열 칸이고 셋을 뺐다 — `1D`(일중 자료 없음) · `5Y`·`10Y`(덤프가 3년).
       눌러도 3년이 나오는 칸은 화면이 하는 거짓말이다. */
    expect(got, '명세의 열 칸 중 **가진 일곱**이다').toEqual([
      '5D',
      '1M',
      '3M',
      '6M',
      'YTD',
      '1Y',
      '3Y',
    ])
  })

  it('기본 칸은 **안 늘어난다** — 다른 레인 화면 넷의 탭이 말없이 바뀌지 않는다', () => {
    const src = code('components/charts/RangeTabs.tsx')
    const m = /DEFAULT_RANGE_KEYS[^=]*=\s*\[([^\]]*)\]/.exec(src)
    expect(m, 'DEFAULT_RANGE_KEYS 가 없다').not.toBeNull()
    const got = [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1])
    expect(got, '기본 칸이 2026-11-04 의 여섯과 다르다').toEqual([
      '1M',
      '3M',
      '6M',
      'YTD',
      '1Y',
      '3Y',
    ])
  })

  it('그림 높이를 **수로 박지 않는다** — 상자가 준다', () => {
    const src = code(`${HOME}/NormChart.tsx`)
    expect(src, '높이를 수로 박았다 — 뷰포트마다 바닥이 비거나 잘린다').toContain('height="fill"')
    expect(code('components/Panel.tsx'), '몸통이 상자를 채우는 꼭지가 없다').toContain('fill')
  })
})
