import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
//   ⚠ 이 파일은 **제 `COUNTRIES`**(ECON 원장)를 이미 들고 있다 — 별칭으로 들인다.
import { ECON_COLUMNS } from '@/lib/econCols'
import { COUNTRIES as FLAG_COUNTRIES, inCountries } from '@/lib/flag'
import { ROOT } from './_source'

/**
 * 세계 거시 대시보드(코이핀 `ECON` 복제)의 **칸**을 지킨다.
 *
 * ── 무엇이 무서운가 ───────────────────────────────────────────────────────────
 * 이 표는 247칸 중 절반이 `-` 다. 그 상태에서 조용히 틀어질 수 있는 길이 넷인데 **넷 다
 * 화면이 멀쩡해 보인다**:
 *   ① 빈 열을 지운다. 「비어 보이니까」 — 그러면 화면이 덜 찬 표를 다 찬 표로 보여 준다.
 *      코이핀도 유로존 10Y 를 `-` 로 두지 지우지 않는다(`스크린샷 2026-11-04 082612.png`).
 *   ② 못 잰 칸에 0 이나 연평균을 메운다. 수가 서니까 더 좋아 보인다.
 *   ③ 채운 칸 수를 손으로 적는다. 다음 달 자료가 늘면 **화면의 수만 안 는다.**
 *   ④ 같은 GMD 지표를 두 파일이 들고 있다가 **한쪽만** 다시 받는다.
 *
 * ── 이 가드가 재는 것과 못 재는 것 ────────────────────────────────────────────
 *   잰다 — 열 열셋이 **이름까지** 그대로인가(①).
 *   잰다 — `v===null` 인 칸에 기준일·출처가 붙어 있지 않은가, 그 반대도(②).
 *   잰다 — `fill` 의 수를 **다시 세서** 맞는가(③).
 *   잰다 — `gdp.json` 과 `econ_gmd.json` 의 겹치는 GDP 가 같은가(④).
 *   못 잰다 — 그 수가 **참인가.** 원천이 틀리면 둘 다 똑같이 틀린다. 그건 덤프 머리의
 *            대사(코이핀 값과 나란히 본 것)가 하는 일이지 가드가 하는 일이 아니다.
 */

const DATA = path.join(ROOT, 'public', 'data')

type Cell = { v: number | null; asof: string | null; src: string }
type Econ = {
  cols: {
    id: string
    header: string
    unit: string
    cadence: string
    format: string
    filled: number
  }[]
  rows: { id: string; label: string; cells: Record<string, Cell>; filled: number }[]
  cadences: Record<string, number>
  fill: { cells: number; filled: number; byCol: Record<string, number> }
  excluded: { label: string; reason: string }[]
}

function read<T>(name: string): T | null {
  const f = path.join(DATA, `${name}.json`)
  if (!fs.existsSync(f)) return null
  return JSON.parse(fs.readFileSync(f, 'utf8')) as T
}

//   ★ 열 원장은 `lib/econCols.ts` 에 산다 — **화면도 그 수를 알아야** 해서
//     옮겼다(덤프가 없을 때 빈 상태가 「나라 다섯 × 지표 열셋」을 말한다).
//     묶는 시험(아래 「열 열셋을 지우지 않는다」)은 그대로다.
const COLUMNS = [...ECON_COLUMNS]

/**
 * **나라 원장 — 다섯이고 순서까지 오너가 정했다.**
 *
 * [OWNER 2026-11-04] 「글로벌 매크로에서도 **미국 한국 일본 유로존(독일) 영국 호주가
 * 끝이야. 더 보여줄 필요가 없어.**」 → 같은 날 늦게 「**그럼 호주 빼버리자 걍**」.
 *
 * ⚠ 이건 **도메인 층**이다 — 「크레딧 여덟」과 같다. 코이핀이 19나라를 보인다는 것은
 *   늘리는 까닭이 안 된다(저쪽은 글로벌 주식 제품이다). 늘리거나 줄이려면 이 줄을 고쳐야
 *   하고, 고치는 순간 커밋에 **누가 정했는지**를 적게 된다.
 * ⚠ 순서까지 센다. 명목 GDP 내림차순으로 「자동 정렬」을 되살리면 한국이 다섯째로 밀린다.
 *
 * ★★★ **원장이 셋이고 같이 움직여야 한다.** 2026-11-04 에 한동안 갈려 있었다 —
 *   `dump_macro_econ.COUNTRIES` 6 · 여기 6 · `lib/flag.ts::COUNTRIES` **5**. 한 곳만 고치면
 *   가드가 빨개지거나 더 나쁘게는 **화면과 가드가 따로 맞는다.** 셋은 이것이다:
 *     ① `scripts/dump_macro_econ.py::COUNTRIES`  ② 여기  ③ `lib/flag.ts::COUNTRIES`
 *   아래 `나라 목록과 같은 묶음인가` 시험이 ②↔③ 을 **기계로** 묶는다. ① 은 덤프 산출물의
 *   행 묶음이 ② 와 같은지로 묶인다.
 */
const COUNTRIES = ['us', 'kr', 'jp', 'ez', 'gb']

/** 박자는 넷뿐이다. 새 열이 박자를 안 적고 들어오는 길을 막는다. */
const CADENCES = ['연간', '분기', '월간', '일별']

describe('세계 거시 대시보드 — 칸', () => {
  const econ = read<Econ>('macro_econ')

  it('덤프가 있다 — 없으면 아래 시험들이 영영 초록이 된다', () => {
    expect(econ, 'public/data/macro_econ.json 이 없다 (python scripts/dump_macro_econ.py --write)')
      .not.toBeNull()
    expect(econ?.rows.length ?? 0, '나라가 하나도 없다').toBeGreaterThan(0)
  })

  it('열 열셋을 **지우지 않는다** — 빈 열도 칸으로 선다', () => {
    const ids = (econ?.cols ?? []).map((c) => c.id)
    expect(ids, '코이핀 ECON 의 열 묶음과 다르다').toEqual(COLUMNS)
  })

  it('나라는 **오너가 고른 다섯**이고 순서까지 그대로다', () => {
    const ids = (econ?.rows ?? []).map((r) => r.id)
    expect(ids, '나라 묶음이나 순서가 오너 결정과 다르다 (CLAUDE.md 오너 결정 원장)')
      .toEqual(COUNTRIES)
    /* 거른 나라를 **지우지 않고 이름으로** 들고 있나. 「없다」와 「안 본다」는 다르다. */
    expect((econ?.excluded ?? []).length, '거른 나라를 적은 줄이 없다').toBeGreaterThan(0)
  })

  it('★★★ 나라 원장이 `lib/flag.ts::COUNTRIES` 와 **같은 묶음**이다 — 셋이 갈리는 길을 막는다', () => {
    /* 2026-11-04 실측: 한동안 이 가드와 덤프는 여섯이고 국기 목록은 다섯이었다. 그 상태로
       둘 다 «초록»이었다 — 서로를 안 봤기 때문이다. 기계로 묶어 두면 다음에는 못 갈린다. */
    expect(FLAG_COUNTRIES.length, `국기 목록(${FLAG_COUNTRIES.length})과 이 원장(${COUNTRIES.length})의 나라 수가 다르다`)
      .toBe(COUNTRIES.length)
    for (const id of COUNTRIES) {
      expect(inCountries(id), `${id} 가 lib/flag.ts::COUNTRIES 에 없다 — 국기가 안 뜬다`).toBe(true)
    }
    /* 거꾸로도 본다. 국기 목록에만 있는 나라는 ECON 표에서 **줄이 안 선다.** */
    for (const s of FLAG_COUNTRIES) {
      const hit = COUNTRIES.some((id) => inCountries(id) && s.aka.includes(id))
      expect(hit, `${s.cc}(${s.label})가 국기 목록에는 있는데 ECON 원장에 없다`).toBe(true)
    }
  })

  it('열마다 **박자**와 단위를 적는다 — 한 열에 두 박자를 섞지 않기 위해서다', () => {
    for (const c of econ?.cols ?? []) {
      expect(CADENCES, `${c.id} 의 박자가 넷 밖이다: ${c.cadence}`).toContain(c.cadence)
      expect(c.unit.length, `${c.id} 에 단위가 없다 — 단위는 칸 꼬리로 선다`).toBeGreaterThan(0)
      expect(['accounting', 'level'], `${c.id} 의 서식이 둘 밖이다`).toContain(c.format)
      /* 머리에 단위를 또 적지 않는다 — 꼬리와 두 번 말하면 수를 못 읽는다. */
      expect(c.header, `${c.id} 머리에 단위가 또 적혔다: ${c.header}`).not.toContain(c.unit)
    }
  })

  it('「0」과 「아직 못 잼」을 섞지 않는다', () => {
    let nulls = 0
    let filled = 0
    for (const r of econ?.rows ?? []) {
      for (const id of COLUMNS) {
        const c = r.cells[id]
        expect(c, `${r.id}.${id} 칸이 아예 없다 — 칸을 지우지 않는다`).toBeTruthy()
        if (c == null) continue
        if (c.v == null) {
          nulls += 1
          expect(c.asof, `${r.id}.${id} 는 못 잰 칸인데 기준일이 붙어 있다`).toBeNull()
          expect(c.src, `${r.id}.${id} 는 못 잰 칸인데 출처가 붙어 있다`).toBe('')
        } else {
          filled += 1
          expect(c.asof, `${r.id}.${id} 에 값은 있는데 기준일이 없다`).toBeTruthy()
          expect(c.src, `${r.id}.${id} 에 값은 있는데 출처가 없다`).toBeTruthy()
        }
      }
    }
    /* ★ 양쪽이 **둘 다 0 이 아니어야** 위 단언들이 실제로 돈 것이다. */
    expect(nulls, '못 잰 칸이 하나도 없다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    expect(filled, '채운 칸이 하나도 없다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
  })

  it('채운 칸 수를 **다시 센다** — 화면이 그 수를 그대로 적는다', () => {
    const rows = econ?.rows ?? []
    const cols = econ?.cols ?? []
    let filled = 0
    for (const r of rows) {
      const n = COLUMNS.filter((id) => r.cells[id]?.v != null).length
      expect(r.filled, `${r.label} 의 채운 칸 수가 안 맞는다`).toBe(n)
      filled += n
    }
    expect(econ?.fill.cells, '칸 수가 나라 × 지표가 아니다').toBe(rows.length * cols.length)
    expect(econ?.fill.filled, '채운 칸 수가 다시 센 것과 다르다').toBe(filled)
    for (const c of cols) {
      const n = rows.filter((r) => r.cells[c.id]?.v != null).length
      expect(econ?.fill.byCol[c.id], `${c.id} 열의 채운 나라 수가 안 맞는다`).toBe(n)
      expect(c.filled, `${c.id} 열이 제 수를 틀리게 들고 있다`).toBe(n)
    }
  })

  it('박자별 열 수를 **다시 센다** — 화면이 그 수를 글자로 잇는다', () => {
    /* 앞 판의 화면이 「월간 여섯」이라 적었고 실제는 다섯이었다. 수를 손으로 적으면
       열이 바뀌어도 그 글자는 안 바뀐다 ⇒ 덤프가 세고 가드가 다시 센다. */
    const again: Record<string, number> = {}
    for (const c of econ?.cols ?? []) again[c.cadence] = (again[c.cadence] ?? 0) + 1
    expect(econ?.cadences, '박자별 열 수가 다시 센 것과 다르다').toEqual(again)
    const sum = Object.values(econ?.cadences ?? {}).reduce((a, n) => a + n, 0)
    expect(sum, '박자별 열 수의 합이 열 수와 다르다').toBe(econ?.cols.length)
  })

  it('같은 GMD 지표를 든 두 파일이 **서로 어긋나지 않는다**', () => {
    type Gmd = { rows: Record<string, { gdpUsdMn: number }> }
    type Fx = { rows: Record<string, { valueMn: number }>; year?: number }
    const gmd = read<Gmd>('econ_gmd')
    const fx = read<Fx>('gdp')
    expect(gmd, 'public/data/econ_gmd.json 이 없다').not.toBeNull()
    if (!gmd || !fx) return
    const both = Object.keys(gmd.rows).filter((k) => fx.rows[k] != null)
    /* 겹치는 나라가 0 이면 이 시험은 아무것도 안 센다 — 그 자체가 고장이다. */
    expect(both.length, 'gdp.json 과 겹치는 나라가 없다 — 한쪽의 나라 열쇠가 바뀌었다')
      .toBeGreaterThan(5)
    for (const k of both) {
      expect(gmd.rows[k]?.gdpUsdMn, `${k} 의 명목 GDP 가 두 파일에서 다르다`)
        .toBe(fx.rows[k]?.valueMn)
    }
  })
})
