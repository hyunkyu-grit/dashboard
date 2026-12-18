import { describe, expect, it } from 'vitest'
import { ROOT, sources } from './_source'
import {
  CREDIT_CODES,
  DIRECTION,
  KIND,
  STALE_MULTIPLE,
  allIds,
  asGood,
  businessDaysBetween,
  entry,
  freshness,
  isLatinUnit,
  kindByName,
  kindOf,
  staleAfterBusinessDays,
} from '@/lib/registry'

/* 레지스트리의 가드 — 재작업 헌법 A1③·A1⑦.
 *
 * ★★★ **일반형으로 센다, 사례 목록으로 세지 않는다**([OWNER 2026-11-05] A1⑥⑦).
 *   「`sec-KDB` 의 레이블이 특은채다」처럼 **글자를 박지 않는다** — 그건 다음 판에 낡는다.
 *   대신 **「레지스트리 밖에 정의가 없다」**·「id 가 겹치지 않는다」처럼 **모양**을 센다.
 *
 * ⚠ `code` 를 본다, `raw` 를 보지 않는다 — 이 파일 머리가 금지된 글자를 적고 있다.
 */

const SRC = sources(['.ts', '.tsx'])

function code(rel: string): string {
  const hit = SRC.find((s) => s.rel.replace(/\\/g, '/') === rel)
  if (!hit) throw new Error(`가드가 볼 파일이 없다: ${rel}. 옮겼으면 이 가드의 경로도 고쳐라.`)
  return hit.code
}

describe('① 레지스트리가 **모든 계열**을 안다', () => {
  it('계열 지도의 id 가 하나도 안 빠졌다 — 모르는 id 는 **던진다**', () => {
    /*  `registry.ts` 의 `build()` 가 모르는 id 에 던지므로, `allIds()` 가 돌기만 하면
        지도 전체가 덮인 것이다. 실제로 이 규율이 **첫 실행에 죽은 중복을 잡았다**
        (`fut-3y`·`fut-10y` — `ktb-fut-*` 와 같은 색 칸을 쓰는 쓰이지 않는 이름). */
    const ids = allIds()
    expect(ids.length).toBeGreaterThan(50)
    for (const id of ids) {
      const e = entry(id)
      expect(e.labelKo, `${id}: 한글 레이블이 비었다`).toBeTruthy()
      /*  ⚠ `asofSource` 가 **`primarySource` 로 이름이 바뀌었다**(2026-11-05) —
          그 칸은 **선언**이고 「그날 값을 준 원천」이 아니다. 사실은 읽는 경로가
          기록한다(`lib/data.ts` 의 `resolve()` → `source`). */
      expect(e.primarySource, `${id}: 주 원천 선언이 비었다`).toMatch(/\.json$/)
      expect(e.sources.length, `${id}: 원천 목록이 비었다`).toBeGreaterThan(0)
      expect(e.sources[0], `${id}: sources[0] 이 주 원천이어야 한다`).toBe(e.primarySource)
      expect(KIND[e.kind], `${id}: 갈래 ${e.kind} 가 KIND 에 없다`).toBeTruthy()
    }
  })

  /*  ⚠ **중복 id 와 색 칸 검사는 `guards/series-map.test.ts` 로 옮겼다.**
      까닭: 여기 두었더니 심은 결함(죽은 이름 되살리기)에 **다른 검사가 먼저** 걸렸다 —
      `lib/registry.ts` 의 `build()` 가 모르는 id 에 던지고 그 던짐이 **import 때** 나서
      이 파일 전체가 죽는다. 파일이 죽으면 중복 검사는 제 이름으로 보고할 기회가 없다.
      누군가 중복 이름을 레지스트리에 **같이 등록**하면 던짐이 안 나고, 그때 중복을 잡을
      자는 그 검사뿐이다 ⇒ 지도만 보는 자는 **지도만 import** 한다. */
})

describe('② 방향은 **레지스트리에만** 산다 (A1③)', () => {
  it('옛 `GOOD` 두 벌이 **값을 다시 적지 않는다**', () => {
    /*  둘이 글자까지 같게 두 파일에 있었다(`REGISTRY_INVENTORY.md` §4). 지금은
        레지스트리에서 가져다 다시 내보낸다 — 여기서 보는 것은 **값을 다시 적었나**다.
        ⚠ 「`'down'` 이라는 글자가 있나」로 세면 **주석과 타입에 걸린다** ⇒ 선언의 모양
        (`rate:` 뒤에 바로 오는 글자 리터럴)만 센다. */
    for (const rel of ['lib/macro.ts', 'lib/scan.ts']) {
      const s = code(rel)
      expect(s, `${rel}: 방향을 다시 적었다`).not.toMatch(/\brate:\s*'(up|down|none)'/)
      expect(s, `${rel}: 레지스트리를 안 읽는다`).toContain('DIRECTION')
    }
  })

  it('방향 갈래 넷이 서로 다르다 — 커브는 **크기만**이다', () => {
    const vals = Object.values(DIRECTION)
    expect(new Set(vals).size, '두 갈래가 같은 방향을 쓴다').toBe(vals.length)
    expect(DIRECTION.curve, '커브·플라이 변화는 좋/나쁨이 아니다 [OWNER A3]').toBe('magnitude')
    //   옛 꼴로 되돌리는 다리가 **크기**를 색 없음으로 눕힌다(색을 입히면 판단이 된다).
    expect(asGood(DIRECTION.curve)).toBe('none')
    expect(asGood(DIRECTION.rate)).toBe('down')
    expect(asGood(DIRECTION.price)).toBe('up')
  })

  it('금리·크레딧은 **내리면 좋음**이다 (C4)', () => {
    expect(kindOf('ktb-3y').direction).toBe(DIRECTION.rate)
    expect(kindOf('sec-KDB').direction).toBe(DIRECTION.rate)
    expect(kindOf('sp-3s10s').direction, '커브는 크기만').toBe(DIRECTION.curve)
  })
})

describe('③ 단위와 소수 — [OWNER Q2]', () => {
  it('수익률 3 · bp 1 · 가격 3 · 비율·z·σ 2', () => {
    expect(kindByName('rateLevel').decimals).toBe(3)
    expect(kindByName('spreadLevel').decimals).toBe(1)
    expect(kindByName('changeBp').decimals).toBe(1)
    expect(kindByName('curveChangeBp').decimals).toBe(1)
    expect(kindByName('price').decimals).toBe(3)
    for (const k of ['ratio', 'zscore', 'sigma']) expect(kindByName(k).decimals).toBe(2)
  })

  it('변화량은 **부호를 늘 적는다**, 수준은 안 적는다', () => {
    for (const k of ['changeBp', 'curveChangeBp', 'zscore']) expect(kindByName(k).signed).toBe(true)
    for (const k of ['rateLevel', 'spreadLevel', 'price']) expect(kindByName(k).signed).toBe(false)
  })

  it('라틴 단위와 한글 단위를 **글자로** 가른다 — 목록으로 안 가른다', () => {
    /*  8px 예외는 **라틴·숫자 단위만**이다(명세 §7). 「어느 단위가 한글인가」를 목록으로
        적으면 그 목록이 낡는다 ⇒ 글자를 본다. */
    for (const u of ['%', 'bp', 'x'] as const) expect(isLatinUnit(u), u).toBe(true)
    for (const u of ['원', '억'] as const) expect(isLatinUnit(u), u).toBe(false)
    expect(isLatinUnit(''), '단위 없음은 예외가 아니다').toBe(false)
  })
})

describe('④ 묵음 — [OWNER Q4] 박자 2배 · 영업일', () => {
  it('문턱이 박자의 **2배**다', () => {
    expect(STALE_MULTIPLE).toBe(2)
    expect(staleAfterBusinessDays('daily')).toBe(2)
    expect(staleAfterBusinessDays('weekly')).toBe(10)
    expect(staleAfterBusinessDays('monthly')).toBe(42)
  })

  it('영업일로 센다 — **주말을 건너뛴다**', () => {
    /*  달력일로 세면 **월요일 아침마다** 금요일 자료가 묵음이 된다(3일 차). 그러면
        주마다 한 번 전 화면이 빨개지고, 그 경고는 아무도 안 읽는다. */
    expect(businessDaysBetween('2026-11-06', '2026-11-09'), '금 → 월은 1영업일').toBe(1)
    expect(businessDaysBetween('2026-11-04', '2026-11-05')).toBe(1)
    expect(businessDaysBetween('2026-11-05', '2026-11-05')).toBe(0)
  })

  it('하루 늦은 크레딧은 **묵음이 아니다**', () => {
    /*  `credit_matrix` 는 범위가 전일로 끝나 **구조적으로** 하루 늦다(`CLAUDE.md`).
        박자 1배면 상시 묵음이 되고, 그게 2배를 고른 까닭이다. */
    expect(freshness('2026-11-04', '2026-11-05', 'daily')).toBe('fresh')
    expect(freshness('2026-11-03', '2026-11-05', 'daily'), '2영업일은 아직 신선').toBe('fresh')
    expect(freshness('2026-10-30', '2026-11-05', 'daily'), '4영업일은 묵음').toBe('stale')
  })

  it('「없음」과 「묵음」은 **다른 상태**다 (A1④)', () => {
    expect(freshness(null, '2026-11-05', 'daily')).toBe('missing')
    expect(freshness('', '2026-11-05', 'daily')).toBe('missing')
    expect(freshness('말이 안 되는 날짜', '2026-11-05', 'daily')).toBe('missing')
  })
})

describe('⑤ 크레딧 묶음은 **코드로** 맨다 (A3)', () => {
  it('기준 + 섹터 일곱 = 여덟이고 순서가 오너 원장 순이다', () => {
    expect(CREDIT_CODES.length).toBe(8)
    expect(CREDIT_CODES[0], '첫 칸은 기준(국고)이다').toBe('KTB')
    expect(new Set(CREDIT_CODES).size).toBe(8)
    //   레지스트리가 그 여덟을 다 안다 — `sec-` 접두사로 선다.
    for (const c of CREDIT_CODES) expect(entry(`sec-${c}`).labelKo).toBeTruthy()
  })
})

describe('⑥ 레지스트리는 **읽기 전용**이다', () => {
  it('화면이 레지스트리에 쓰지 않는다 — 내보내는 것에 setter 가 없다', () => {
    const s = code('lib/registry.ts')
    expect(s, 'setter 를 내보냈다').not.toMatch(/export function set[A-Z]/)
    expect(s, '지도를 그대로 내보냈다 — 밖에서 고칠 수 있다').not.toMatch(/export const ENTRIES/)
  })

  it('계열색 **hex 를 레지스트리에 적지 않는다** — 지도는 series.ts 하나다', () => {
    const s = code('lib/registry.ts')
    expect(s.match(/#[0-9a-fA-F]{6}\b/g), 'hex 는 globals.css 에만 산다').toBeNull()
  })
})

describe('⑦ 램프 밖 수를 레지스트리가 들고 있지 않다', () => {
  it('소수는 0~3 이다 — 그 밖은 서식기가 못 쓴다', () => {
    for (const [name, k] of Object.entries(KIND)) {
      expect(k.decimals, `${name}: 소수 ${k.decimals}`).toBeGreaterThanOrEqual(0)
      expect(k.decimals, `${name}: 소수 ${k.decimals}`).toBeLessThanOrEqual(3)
    }
  })

  it('박자 넷만 쓴다', () => {
    const ok = new Set(['intraday', 'daily', 'weekly', 'monthly'])
    for (const [name, k] of Object.entries(KIND)) {
      expect(ok.has(k.cadence), `${name}: 박자 ${k.cadence}`).toBe(true)
    }
  })
})

describe('⑧ 레지스트리가 **리포에 있다**', () => {
  it('파일이 하나다 — 둘로 갈리지 않았다', () => {
    const hits = SRC.filter((s) => /lib[/\\]registry.*\.ts$/.test(s.rel) && !/\.test\./.test(s.rel))
    expect(hits.map((h) => h.rel), '레지스트리 파일이 하나가 아니다').toHaveLength(1)
    expect(ROOT).toBeTruthy()
  })
})
