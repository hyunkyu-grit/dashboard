import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, sources } from './_source'
import { SECTOR_CODES, DUMP_LABELS, sectorLabel } from '@/lib/sectors'
import { slotOf, SERIES_COUNT } from '@/components/charts/series'

/* 커브 섹션의 가드 여덟 — 명세 Verify 중 **소스에서만 잴 수 있는 것**.
 *
 * ★★★ **왜 소스를 훑나.** 「크레딧 내비가 사라졌나」·「호가 두께가 호가에 서나」 같은 것은
 *   값이 아니라 **배치**다. Playwright 로도 잴 수 있지만 그건 느리고, 느린 검사는 다음 사람이
 *   안 돌린다. 배치는 글자로 잡고, 수는 `curve-core.test.ts` 가 잡는다.
 *
 * ★★ **`code` 를 본다, `raw` 를 보지 않는다.** 이 파일 머리에 금지된 이름이 적혀 있고
 *   (지금 이 문장도 그렇다) `raw` 를 보면 설명 때문에 가드가 터진다 — 그러면 다음 사람은
 *   가드를 고치는 대신 **설명을 지운다**(이 리포에서 다섯 번 났다).
 */

const CSS = fs.readFileSync(path.join(ROOT, 'app', 'globals.css'), 'utf8')
const DIR = fs.readFileSync(path.join(ROOT, 'theme', 'direction.css'), 'utf8')

/** `--name: #hex` 를 **처음 나오는 한 번**(라이트 뿌리)만 집는다. */
function token(css: string, name: string): string | null {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`))
  return m?.[1] ?? null
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return [0, 2, 4].map((i) => Number.parseInt(f.slice(i, i + 2), 16)) as [number, number, number]
}

/** WCAG 상대휘도. */
function lum(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** 색상환 각도(0~360). 빨강·초록 띠를 가르는 데 쓴다. */
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number]
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  if (d === 0) return 0
  let h: number
  if (mx === r) h = ((g - b) / d) % 6
  else if (mx === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  h *= 60
  return h < 0 ? h + 360 : h
}

/** 한 파일의 주석 걷은 본문. 없으면 던진다 — 파일이 사라졌는데 초록이면 안 된다. */
function code(rel: string): string {
  const hit = sources(['.ts', '.tsx']).find((s) => s.rel === rel)
  if (!hit) throw new Error(`가드가 볼 파일이 없다: ${rel}. 옮겼으면 이 가드의 경로도 고쳐라.`)
  return hit.code
}

/* ══════════════════════════════════════════════════════════════════════════ */

describe('⑧ 토큰 — 명세의 치수와 색이 **토큰에 있다**', () => {
  it('글자 램프가 **여섯으로 닫힌다** — 20 / 15 / 14 / 12 / 11 / 8', () => {
    /*  ★★★ **기대가 뒤집힌 가드다 — 가드가 틀린 게 아니라 결정이 바뀌었다.**
        앞판은 「기존 램프에 **13 과 15 를 더한다**」(2026-11-04 커브 명세)를 지켰다.
        2026-11-05 오너 명세 §7 이 램프를 **20/15/14/12/11/8 여섯으로 닫았고** 13 을
        **뺐다**(본문은 12 다). 그래서 이 시험의 기대를 뒤집는다.
        ⚠ 8 은 **라틴 단위·코드 배지 전용**이고 한글은 11 아래로 못 간다. */
    const px = (n: string) => new RegExp(`^[ \\t]*--text-${n}:\\s*(\\d+)px`, 'm').exec(CSS)?.[1]
    expect(px('stat'), '큰 수는 20 [OWNER Q3]').toBe('20')
    expect(px('panel'), '패널 제목 15').toBe('15')
    expect(px('title'), '탭·툴바 14').toBe('14')
    expect(px('body'), '본문 12').toBe('12')
    expect(px('cell'), '표 칸도 12 — 13 은 램프에서 빠졌다').toBe('12')
    expect(px('label'), '열 머리·축 11').toBe('11')
    expect(px('micro'), '라틴 단위·코드 배지 8').toBe('8')
    expect(px('legal'), '한글 하한 11').toBe('11')
    expect(CSS).toContain('--text-panel--font-weight: 700')
    //   램프 밖 수가 없다 — 선언된 글자 크기의 집합이 여섯이다.
    //   ⚠ `--text-micro--line-height` 같은 **딸림 속성**은 글자 크기가 아니다 —
    //     `(?:-[a-z]+)*` 는 `-` 뒤에 글자를 요구하므로 `--` 짜리를 안 집는다.
    const sizes = new Set(
      [...CSS.matchAll(/^[ \t]*--text-[a-z]+(?:-[a-z]+)*:\s*(\d+)px/gm)].map((m) => m[1]),
    )
    expect([...sizes].map(Number).sort((a, b) => a - b), `선언된 글자 크기: ${[...sizes]}`).toEqual([
      8, 11, 12, 14, 15, 20,
    ])
  })

  it('세로 램프와 반지름은 **램프의 값**이다 — 한 자리에만 산다', () => {
    /*  ★★★ **기대가 뒤집힌 가드다.** 앞판은 「`.cv-root` 안에서만 26/2 로 다시 매고
        **뿌리는 20/4 로 남는다**」를 지켰다 — 커브 섹션이 39화면을 같이 움직이지 않으려고
        그렇게 했다. 2026-11-05 명세 §7 이 **고정 부품 치수**를 앱의 값으로 올렸으므로
        재선언은 **두 번째 진실**이고, 두 자리에 적힌 수는 한 자리가 반드시 낡는다.
        ★ 그리고 재선언이 남아 있던 동안 `tools/verify_plan.py` 07·08 이 값 **여덟·넷**을
        세어 빨갰다(그 검사는 **첫 커밋부터** 빨갰고 이 날 둘을 같이 고쳐 풀렸다). */
    const decl = (n: string) => new RegExp(`^[ \\t]*--${n}:\\s*(\\d+)px`, 'm').exec(CSS)?.[1]
    expect(decl('row-colhead'), '표 머리 40').toBe('40')
    expect(decl('row-head'), '카드 머리 36').toBe('36')
    expect(decl('row-body'), '표 한 줄 32').toBe('32')
    expect(decl('row-list'), '목록 한 줄 30').toBe('30')
    expect(decl('row-tile'), '순위 타일 26').toBe('26')
    expect(decl('radius-panel'), '패널 반지름 2').toBe('2')
    //   그리고 `.cv-root` 가 **다시 매지 않는다**(진실은 한 자리).
    //   ⚠ 「글자가 있나」로 세면 **제 설명문에 걸린다** — 선언의 모양만 센다.
    const block = CSS.slice(CSS.indexOf('.cv-root {'), CSS.indexOf('.cv-body {'))
    expect(block, '.cv-root 가 줄 높이를 다시 맨다').not.toMatch(/^[ \t]*--row-[a-z]+\s*:/m)
    expect(block, '.cv-root 가 반지름을 다시 맨다').not.toMatch(/^[ \t]*--radius-[a-z]+\s*:/m)
  })

  it('좋/나쁨 축을 **안 뒤집었다** — 초록이 좋음이다 [OWNER 2026-11-02]', () => {
    const good = token(DIR, 'sr-good')
    const bad = token(DIR, 'sr-bad')
    expect(good).toBe('#07663d')
    expect(bad).toBe('#ab1a28')
    //   초록이 초록이고 빨강이 빨강인지 **색상환으로** 센다(이름이 아니라).
    expect(hue(good as string)).toBeGreaterThan(90)
    expect(hue(good as string)).toBeLessThan(200)
    const hb = hue(bad as string)
    expect(hb < 20 || hb > 340).toBe(true)
  })

  it('커브 섹션이 **새 hex 를 안 썼다** — 토큰 밖 색이 소스에 없다', () => {
    const bad: string[] = []
    for (const f of sources(['.ts', '.tsx'])) {
      const rel = f.rel.replace(/\\/g, '/')
      if (!rel.includes('curve/') && !rel.includes('components/curve')) continue
      if (rel.endsWith('.test.ts')) continue
      const hits = f.code.match(/#[0-9a-fA-F]{6}\b/g)
      if (hits) bad.push(`${rel}: ${hits.join(' ')}`)
    }
    expect(bad, `hex 는 globals.css · theme/*.css 에만 산다: ${bad.join(' · ')}`).toEqual([])
  })
})

/** 계열색이 **글자색**이 되는 자리. CSS 는 JSX `style={{…}}`, ECharts 는 글자 꼭지 넷.
 *
 * ★★★ **정정 2026-11-04.** 앞판은 `/color:\s*seriesColor\(/` 한 줄이었고 **참인 둘을**
 *   붉혔다 — `ChangeChart`·`DivergingStack` 의 `itemStyle.color`·`lineStyle.color` 와
 *   열쇠 자료 `{ name, color }`. 그 셋은 다 **띠·선·점**이다(열쇠는 `ChartKey` 가
 *   `background` 로 쓰고 글자는 `--color-fg` 다). ⇒ 「`color:` 라는 글자」가 아니라
 *   **사용의 모양**을 집는다. 빈칸은 `[^}]*` 가 삼킨다(여러 줄이어도 맞는다).
 */
const TEXT_SLOT =
  /(?:style=\{\{|(?:textStyle|axisLabel|nameTextStyle|label)\s*:\s*\{)[^}]*?(?<![\w-])color:\s*(?:series|sector)Color\(/

describe('⑨ 대비 — 글자가 바탕에서 4.5:1 을 넘는다', () => {
  const bg = token(CSS, 'color-card') ?? '#ffffff'

  it('바탕 토큰을 실제로 읽었다 — 0 으로 통과하지 않는다', () => {
    expect(token(CSS, 'color-card')).toBeTruthy()
  })

  it('본문·보조·흐린 글자가 카드 위에서 4.5:1 이상이다', () => {
    const rows = (['color-fg', 'color-fg-secondary', 'color-fg-muted'] as const).map((n) => {
      const c = token(CSS, n)
      return { n, c, r: c ? contrast(c, bg) : 0 }
    })
    const bad = rows.filter((x) => x.r < 4.5).map((x) => `${x.n} ${x.c} ${x.r.toFixed(2)}:1`)
    expect(bad, bad.join(' · ')).toEqual([])
  })

  it('계열색은 **선**이라 3:1 을 넘는다 (WCAG 비문자 대비)', () => {
    const bad: string[] = []
    for (let i = 1; i <= SERIES_COUNT; i++) {
      const c = token(CSS, `color-series-${i}`)
      if (!c) continue
      const r = contrast(c, bg)
      if (r < 3) bad.push(`series-${i} ${c} ${r.toFixed(2)}:1`)
    }
    expect(bad, bad.join(' · ')).toEqual([])
  })

  it('계열색을 **글자색으로 쓰지 않는다** — 열한 칸 중 여섯이 3.2:1 이라 4.5 를 못 넘는다', () => {
    /*  실측 2026-11-04: series 2·4·5·6·7·9 가 카드 위에서 3.2:1. 선으로는 되고 글자로는
        안 된다 ⇒ 끝 배지는 **본문색 글자 + 계열색 띠**로 짓는다. 계열색을 `color:` 에
        넣는 순간 이 가드가 빨개진다. */
    const bad: string[] = []
    for (const f of sources(['.tsx'])) {
      const rel = f.rel.replace(/\\/g, '/')
      if (!rel.includes('charts/') && !rel.includes('curve/')) continue
      if (TEXT_SLOT.test(f.code)) bad.push(rel)
    }
    expect(bad, `계열색은 띠·점·선에만: ${bad.join(' · ')}`).toEqual([])
  })

  /* ★★★ **가드가 «잡을 수 있다»를 같이 잰다.** 위 시험은 소스가 깨끗하면 초록인데, 그
     초록은 「규약을 지켰다」와 「검사가 아무것도 못 본다」를 **구별하지 못한다** — 앞판
     정규식은 참인 둘을 붉히면서도 「전부 초록」과 양립했다. 그래서 심은 결함 하나로
     TEXT_SLOT 이 **빨개지는 것**과, 띠·선·점 셋에 **침묵하는 것**을 둘 다 못 박는다. */
  it('가드가 심은 결함에 빨개진다 — 글자색 넷은 잡고, 띠·선·점 셋은 안 잡는다', () => {
    const 잡아야 = [
      `<span style={{ color: seriesColor(t, 2) }}>3.10</span>`,
      `<span style={{ fontWeight: 600, color: sectorColor(code) }}>AAA</span>`,
      `{ textStyle: { fontSize: 11, color: seriesColor(t, 0) } }`,
      `{ axisLabel: { color: seriesColor(t, 7) } }`,
    ]
    const 놔둬야 = [
      `{ itemStyle: { color: seriesColor(t, 2) } }`,
      `{ lineStyle: { width: 2, color: seriesColor(t, 0) } }`,
      `{ name: names.bar, color: seriesColor(t, 2) }`,
    ]
    expect(
      잡아야.filter((c) => !TEXT_SLOT.test(c)),
      '글자색인데 안 잡혔다',
    ).toEqual([])
    expect(
      놔둬야.filter((c) => TEXT_SLOT.test(c)),
      '띠·선·점인데 잡혔다(앞판이 여기서 틀렸다)',
    ).toEqual([])
  })
})

describe('⑩ 계열 지도 — 빨강·초록이 **없다**', () => {
  it('열한 칸 어디에도 빨강·초록 색상이 없다 — 방향색과 안 섞인다', () => {
    const bad: string[] = []
    for (let i = 1; i <= SERIES_COUNT; i++) {
      const c = token(CSS, `color-series-${i}`)
      if (!c) continue
      const h = hue(c)
      if (h < 20 || h > 340) bad.push(`series-${i} ${c} 빨강(${h.toFixed(0)}°)`)
      if (h > 90 && h < 170) bad.push(`series-${i} ${c} 초록(${h.toFixed(0)}°)`)
    }
    expect(bad, bad.join(' · ')).toEqual([])
  })

  it('섹터 일곱이 **서로 다른 칸**을 쓴다 — 한 그림에 같이 선다', () => {
    const slots = SECTOR_CODES.map((c) => slotOf(`sec-${c}`))
    expect(slots.every((s) => s !== undefined)).toBe(true)
    expect(new Set(slots).size).toBe(SECTOR_CODES.length)
  })

  it('한 묶음 안에서는 칸이 안 겹친다 (국고 아홉 · IRS 아홉)', () => {
    /*  ⚠ 접두사로 거르지 않는다 — `ktb-` 로 시작하는 것에 **브리핑의 선물**
        (`ktb-fut-3y`)이 끼어 열 칸을 열한 줄로 세었다(2026-11-04). 테너를 적어서 집는다. */
    const TENORS = ['6m', '9m', '1y', '1.5y', '2y', '3y', '5y', '7y', '10y']
    for (const p of ['ktb', 'irs']) {
      const ids = TENORS.map((t) => `${p}-${t}`)
      expect(ids.every((i) => slotOf(i) !== undefined), p).toBe(true)
      expect(new Set(ids.map(slotOf)).size, p).toBe(ids.length)
    }
  })

  it('기본으로 켜지는 것들끼리 안 겹친다 — 첫 화면이 같은 색 두 선이면 안 된다', () => {
    for (const pair of [
      ['ktb-3y', 'ktb-10y'],
      ['sp-3s10s', 'sp-2s10s'],
    ]) {
      expect(new Set(pair.map(slotOf)).size, pair.join('+')).toBe(2)
    }
  })
})

describe('⑪ 섹터 — 코드로 잇고 **덤프 이름을 화면에 안 쓴다**', () => {
  it('일곱 코드가 다 글자를 얻는다', () => {
    for (const c of SECTOR_CODES) expect(sectorLabel(c).length).toBeGreaterThan(0)
    expect(sectorLabel('KDB')).toBe('특은채')
  })

  it('모르는 코드는 **던진다** — 코드를 그대로 화면에 안 찍는다', () => {
    expect(() => sectorLabel('ZZZ')).toThrow()
  })

  it('소스 어디에도 덤프 이름이 **글자로** 안 적혀 있다', () => {
    /*   `lib/sectors.ts` 는 지도의 반대쪽이라 당연히 들고 있다 — 거기만 뺀다.
         시험 파일도 뺀다(여기 이 파일이 그 글자를 들고 있다). */
    /*  ⚠ **「통안증권」은 안 잡는다.** 그것은 한은 공개시장운영의 **실제 상품명**이라
        달력·입찰 화면이 제 뜻으로 쓴다(`cal/auction` 의 패널 제목). 섞어 잡으면 멀쩡한
        자리가 빨개지고, 그러면 다음 사람이 가드를 끈다. **등급이 붙은 여섯**만 잡는다 —
        그 여섯은 크레딧 커브 섹터 말고 다른 뜻으로 쓰이는 자리가 없다. */
    const allow = ['lib/sectors.ts', 'lib/today.ts', 'lib/briefRows.ts']
    const names = SECTOR_CODES.filter((c) => c !== 'MSB').map((c) => DUMP_LABELS[c])
    const bad: string[] = []
    for (const f of sources(['.ts', '.tsx'])) {
      const rel = f.rel.replace(/\\/g, '/')
      if (allow.includes(rel) || /\.test\.tsx?$/.test(rel)) continue
      for (const n of names) if (f.code.includes(n)) bad.push(`${rel}: ${n}`)
    }
    expect(bad, `덤프 이름 대신 sectorLabel() 을 쓰라: ${bad.join(' · ')}`).toEqual([])
  })
})

describe('⑫ 기간 고르개가 **변화 열과 순위를 움직인다**', () => {
  it('세 탭이 고른 기간으로 칸을 집는다 — 고정 열쇠를 박지 않았다', () => {
    const files = [
      'app/(shell)/curve/rates/RatesTab.tsx',
      'app/(shell)/curve/spreads/SpreadsTab.tsx',
      'app/(shell)/curve/credit/CreditTab.tsx',
    ]
    for (const f of files) {
      const s = code(f)
      expect(s, `${f}: 기간을 안 읽는다`).toMatch(/chgs\[period\]/)
      //   `chgs.d1` 처럼 **박아 둔** 열쇠가 있으면 고르개가 거짓이 된다.
      expect(s, `${f}: 기간을 박아 뒀다`).not.toMatch(/chgs\.(d1|d5|d21|mtd|ytd)\b/)
    }
  })

  it('순위 타일도 **같은 기간**을 읽는다 — 목록과 순위가 갈리면 안 된다', () => {
    expect(code('app/(shell)/curve/credit/CreditTab.tsx')).toMatch(
      /tiles[\s\S]{0,400}chgs\[period\]/,
    )
  })
})

describe('⑬ 묵은 계열 — 칩을 달고 아래 패널에서 뺀다', () => {
  it('묵은 칩 부품이 **날짜를 적는다** — 「stale」이라고만 적지 않는다', () => {
    /*  ★★★ **정정 2026-11-04 (플랜트가 잡았다).** 앞판은 `/lastAt/` 가 **파일 어디에든**
        있으면 초록이었다. 그런데 `lastAt` 은 꼭지 이름·`title` 에도 있어서, 몸통의
        `{lastAt}` 을 `{'stale'}` 로 바꿔도 **가드가 조용했다**(`plant.py` 10개 중 이것
        하나만 FAIL). ⇒ 이름이 있나가 아니라 **몸통이 그것을 찍나**를 센다. */
    const s = code('components/curve/controls.tsx')
    expect(s).toMatch(/function StaleChip/)
    //   반환하는 JSX 안에서 `{lastAt}` 이 **글자로 나와야** 한다(꼭지·title 말고).
    const body = s.slice(s.indexOf('function StaleChip'))
    expect(body, 'StaleChip 몸통이 날짜를 안 찍는다').toMatch(/>\s*\{lastAt\}\s*</)
    //   「stale」만 적는 쪽으로 되돌아가는 길도 막는다 — 멈춘 날짜가 없으면 못 쓰는 칩이다.
    expect(body.slice(0, 400), '「stale」을 글자로 적었다').not.toMatch(/['"`]stale['"`]/i)
  })

  it('목록이 줄마다 칩 자리를 든다', () => {
    const s = code('components/curve/DenseList.tsx')
    expect(s).toMatch(/staleAt/)
    expect(s).toMatch(/StaleChip/)
  })

  it('아래 패널이 **한 기준일**을 적는다 — 패널마다 다른 날을 섞지 않는다', () => {
    for (const f of [
      'app/(shell)/curve/rates/RatesTab.tsx',
      'app/(shell)/curve/credit/CreditTab.tsx',
      'app/(shell)/curve/vol/VolTab.tsx',
    ]) {
      expect(code(f), f).toMatch(/기준 \$\{asof\}/)
    }
  })
})

describe('⑭ 한 탭에 한 계열은 **한 번만** 선다', () => {
  it('목록의 줄 id 가 탭 안에서 안 겹친다', () => {
    //   `DenseList` 가 `key={r.id}` 를 쓰므로 겹치면 React 가 조용히 한 줄을 지운다.
    const s = code('components/curve/DenseList.tsx')
    expect(s).toMatch(/key=\{r\.id\}/)
  })

  it('금리 탭의 국고·IRS 가 **다른 접두사**를 쓴다 — 같은 테너가 한 id 로 겹치지 않는다', () => {
    const s = code('app/(shell)/curve/rates/page.tsx')
    expect(s).toMatch(/`ktb-\$\{t\.toLowerCase\(\)\}`/)
    expect(s).toMatch(/`irs-\$\{t\.toLowerCase\(\)\}`/)
  })
})

describe('⑮ 배치 — 크레딧 내비가 사라지고 옛 주소는 되보낸다', () => {
  it('상단 내비에 크레딧 섹션이 **없다**', () => {
    const ia = code('lib/ia.ts')
    //   최상위 항목의 `label` 에 「크레딧」이 없어야 한다. 하위 탭 이름으로는 남는다.
    const tops = [...ia.matchAll(/^\s{4}label: '([^']+)',$/gm)].map((m) => m[1])
    expect(tops).not.toContain('크레딧')
    expect(tops).toContain('커브')
  })

  it('커브 밑에 다섯 탭이 선다', () => {
    const ia = code('lib/ia.ts')
    const block = ia.slice(ia.indexOf("id: 'curve',"), ia.indexOf("id: 'scan',"))
    for (const id of ['curve', 'rates', 'spreads', 'credit', 'vol']) {
      expect(block, id).toContain(`id: '${id}'`)
    }
    expect(block).not.toContain("id: 'change'")
  })

  it('옛 주소 넷이 **되보낸다** — 지우면 404 가 되고 404 는 「고장」으로 읽힌다', () => {
    const pairs: [string, string][] = [
      ['app/(shell)/curve/change/page.tsx', '/curve/rates'],
      ['app/(shell)/credit/ladder/page.tsx', '/curve/credit'],
      ['app/(shell)/credit/curve/page.tsx', '/curve/credit'],
      ['app/(shell)/credit/issuer/page.tsx', '/curve/credit'],
    ]
    for (const [f, to] of pairs) {
      const s = code(f)
      expect(s, f).toContain("from 'next/navigation'")
      expect(s, f).toContain(`redirect('${to}')`)
    }
  })

  /* ⛔ [job3 2026-11-06] 「호가 두께가 호가 › 종목에 선다」를 뺐다 — `quotes/bonds`
   * 가 kbond 은퇴로 파일째 지워졌다. 그 호가 두께 자체(`thicknessRows`·`_Thickness.tsx`)
   * 도 같이 지웠다(`lib/credit.ts` 머리 ⛔). */

  it('「100억 위험」이 `curve/rates` 의 셈이다 — `risk/loss` 는 거기로 되보낸다', () => {
    /* [job3 2026-11-06] 앞판은 둘 다 lossRows·hedgeRows 를 부르는지 봤다(「두 번
       셈하지 않는다」) — risk/loss 가 nav 에서 나가며 그 비교가 뜻을 잃었다. 지금은
       curve/rates 가 유일한 호출자이고, risk/loss 는 거기로 되보낸다. */
    const rates = code('app/(shell)/curve/rates/page.tsx')
    expect(rates).toContain('lossRows')
    expect(rates).toContain('hedgeRows')
    const loss = code('app/(shell)/risk/loss/page.tsx')
    expect(loss).toContain("from 'next/navigation'")
    expect(loss).toContain("redirect('/curve/rates')")
  })
})
