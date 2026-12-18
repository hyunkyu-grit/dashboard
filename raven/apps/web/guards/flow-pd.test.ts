import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { sources, stripComments } from './_source'

/* PD 인수 보정 — **조용히 틀어질 자리 다섯** (2026-11-10).
 *
 * [OWNER 2026-11-10] 「국고채권에서 은행이랑 금융투자가 40 60 정도를 PD로 소화함」.
 * 이 화면은 **가정이 섞인 수**를 그린다. 그래서 「수가 맞나」만큼 「가정이라고 말하나」가
 * 중요하고, 둘 다 센다.
 */

const WEB = path.join(__dirname, '..')
/*  ★ 2026-11-12 — [OWNER Flow 명세] PD 단독 화면(`flow/pd`)이 **은퇴**했다(「Delete the
    PD 보정 standalone charts and assumption table」 · 「the PD assumption text goes in a
    tooltip」). 가정 글자는 이제 `flow/recap` 이 **툴팁과 메타 줄에** 싣는다 — 가드도 그
    자리를 본다. 지키는 것은 같다: **가정과 사실이 글자로 갈라져 서는가.** */
const PAGE = path.join(WEB, 'app', '(shell)', 'flow', 'recap', 'page.tsx')
const DUMP = path.join(WEB, 'public', 'data', 'flow_pd.json')

function src(p: string): string {
  expect(fs.existsSync(p), `없다: ${p}`).toBe(true)
  return fs.readFileSync(p, 'utf8')
}

type Row = {
  date: string
  supply: number | null
  fiFlow: number | null
  fiTake: number | null
  fiAdj: number | null
  bkTake: number | null
  fiCum: number | null
  fiAdjCum: number | null
}
type Dump = {
  unit: string
  window: number
  basis: {
    split: { kind: string }
    share: { value: number; kind: string }
    supplyDefn: string
  }
  exchangeGap: Record<string, number>
  rows: Row[]
}

function dump(): Dump {
  expect(fs.existsSync(DUMP), `덤프 없음 — python scripts/dump_flow_pd.py --write`).toBe(true)
  return JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump
}

describe('PD 보정 — 가정이 사실로 읽히지 않게', () => {
  it('① **가정과 사실을 갈라 싣는다** — 섞으면 가정이 사실로 읽힌다', () => {
    const d = dump()
    /* [OWNER 2026-10-20] 「금융투자가 60%면 남는 40%는 은행이 하는 거 알고있지?」
       둘이 나눠 받는 것은 **제도(사실)**, 60 이라는 수는 **가정**이다. */
    expect(d.basis.split.kind, '나눠 받는 것이 사실로 안 적혀 있다').toBe('사실')
    expect(d.basis.share.kind, '60 이 가정으로 안 적혀 있다').toBe('가정')
    expect(d.basis.share.value, '몫이 0~1 밖이다').toBeGreaterThan(0)
    expect(d.basis.share.value).toBeLessThan(1)

    /* 화면이 그 둘을 **글자로** 적는가 — 안 적으면 가정이 사실로 읽힌다.
       ★ 이름이 어딘가 있는지가 아니라 **표의 칸에 서는지**를 본다. 이름만 세면 패널
         머리말에 한 번 적힌 것으로도 통과한다(2026-11-10 에 펄이 그걸 드러냈다) —
         가드는 글자가 아니라 **사용의 모양**을 집어야 한다. */
    /*  표가 아니라 **툴팁 글자**다(명세). 그래도 「이름이 어딘가 있다」가 아니라 **글자가
        그 자리에 끼워지는 모양**(`${pd.split.kind}`)을 집는다. */
    const body = src(PAGE)
    expect(body, '`split.kind` 가 툴팁 글자에 안 선다').toMatch(/\$\{pd\.split\.kind\}/)
    expect(body, '`share.kind` 가 툴팁 글자에 안 선다').toMatch(/\$\{pd\.share\.kind\}/)
    expect(body, '가정 글자가 Panel A 로 안 넘어간다').toMatch(/pdInfo=\{pdInfo\}/)
  })

  it('② 보정이 **더하기**다 — 유통 + 받은 몫 = 보정 후', () => {
    const d = dump()
    const share = d.basis.share.value
    let checked = 0
    for (const r of d.rows) {
      if (r.fiFlow == null || r.supply == null) continue
      /* 몫이 비율대로 갈렸나. */
      expect(r.fiTake, `${r.date} 금투 몫`).toBeCloseTo(r.supply * share, 0)
      expect(r.bkTake, `${r.date} 은행 몫`).toBeCloseTo(r.supply * (1 - share), 0)
      /* 보정 = 유통 + 몫. 빼기가 되면 부호가 뒤집혀 「더 팔았다」가 된다. */
      expect(r.fiAdj, `${r.date} 보정`).toBeCloseTo(r.fiFlow + (r.fiTake as number), 0)
      checked++
    }
    expect(checked, '잴 수 있는 날이 없다').toBeGreaterThan(0)
  })

  it('③ 누적이 **달린 합**이다 — 화면은 셈하지 않는다', () => {
    const d = dump()
    let run = 0
    let runAdj = 0
    for (const r of d.rows) {
      if (r.fiFlow == null) continue
      run += r.fiFlow
      runAdj += r.fiAdj as number
      expect(r.fiCum, `${r.date} 유통 누적`).toBeCloseTo(run, 0)
      expect(r.fiAdjCum, `${r.date} 보정 누적`).toBeCloseTo(runAdj, 0)
    }
  })

  it('④ 창이 **주체 추이와 같다** — 다르면 두 화면을 겹쳐 읽다가 틀린다', () => {
    const d = dump()
    const daily = path.join(WEB, 'public', 'data', 'flow_daily.json')
    expect(d.window, 'PD 창이 250 이 아니다').toBe(250)
    if (fs.existsSync(daily)) {
      const fd = JSON.parse(fs.readFileSync(daily, 'utf8')) as { series?: { days: number } }
      if (fd.series) {
        expect(fd.series.days, '주체 추이와 창이 다르다').toBe(d.window)
      }
    }
  })

  it('⑤ **별표가 화면 글자로 새지 않는다** — JSX 는 마크다운이 아니다', () => {
    /* ⛔ 2026-11-10 에 **두 번** 밟았다: 슬리브의 각주와 이 화면의 `basis.why` 둘 다
       `**…**` 를 그대로 찍었다. 주석에는 써도 되지만 **사람에게 보이는 글자**에는 안 된다.
       ⇒ 화면 코드의 JSX 본문과 **덤프가 싣는 글자** 양쪽을 본다. */
    const d = dump()
    const texts = [
      d.basis.split.kind,
      d.basis.share.kind,
      d.basis.supplyDefn,
      JSON.stringify(d.basis),
    ]
    for (const t of texts) {
      expect(t, `덤프가 싣는 글자에 별표가 있다: ${t.slice(0, 60)}`).not.toMatch(/\*\*/)
    }

    /* 화면 쪽 — 주석을 걷고 본다. 걷지 않으면 **설명한 글**이 위반으로 잡힌다
       (이 리포가 되풀이한 그 사고). */
    const files = sources(['.tsx']).filter((f) =>
      f.rel.replace(/\\/g, '/').startsWith('app/(shell)/flow/recap/'),
    )
    expect(files.length, 'PD 화면 파일을 못 찾았다').toBeGreaterThan(0)
    for (const f of files) {
      const body = stripComments(f.code)
      const inJsx = body.match(/>[^<>{}]*\*\*[^<>{}]*</g) ?? []
      expect(inJsx, `${f.rel}: 화면 글자에 별표가 남았다`).toEqual([])
    }
  })
})
