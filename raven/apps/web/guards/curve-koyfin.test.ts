import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, sources } from './_source'

/**
 * `curve/curve` 가 **코이핀 `CURV`·`SPRD` 를 복제한 자리**를 못박는다.
 *
 * ── 왜 생겼나 ────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-04] 가 코이핀 12장을 직접 찍어 올리고 **차이를 손으로 세어** 줬다.
 * 그중 이 화면 것 일곱(그림 크기 · 점 라벨 · x축 · 배지 · 표 꼴 · 큰 수 띠 · 설명 문단).
 * 말투와 계보는 `dry-and-lineage` 가 잡지만 **「그림이 작아졌다」·「칸이 사라졌다」는
 * 아무 가드도 못 본다** — 되돌아가도 시험이 전부 초록이다.
 *
 * ── 이 가드가 재는 것과 못 재는 것 ────────────────────────────────────────────
 *   잰다 — 그림 높이의 **수**(소스), 공용 부품으로 되돌아갔는지(소스),
 *          덤프가 실제로 **네 묶음**을 싣는지와 **칸이 안 지워졌는지**(자료).
 *   못 잰다 — 그림이 실제로 «읽히는가». 겹침·잘림은 그려 봐야 알고 그건 measure 하네스 몫이다.
 *            여기서는 **소스가 무엇을 시키는가**까지다.
 * ⚠ **점 라벨 단언은 2026-11-09 에 지웠다** — 과녁이 사라져서다(아래 그 시험 머리의 표).
 */

const CURVE_DIR = 'app/(shell)/curve/curve'

function src(rel: string): string {
  /* ⚠ `.ts` 도 본다 — `curveAxis.ts` 가 자를 들고 있고 그건 부품이 아니다.
     앞 판은 `.tsx` 만 봐서 그 파일을 집으면 **「못 찾음」으로 조용히 죽었다**. */
  const f = sources(['.tsx', '.ts']).find((s) => s.rel === rel)
  expect(f, `${rel} 를 못 찾음 — 파일이 옮겨졌으면 이 가드가 **조용히 빈다**`).toBeTruthy()
  return (f as { code: string }).code
}

describe('CURV — 그림이 화면을 먹는다', () => {
  /* 코이핀 `082719` 실측: 1919×908 창에서 머리띠 아래 851px 중 그림 패널 483px(57%),
     캔버스 435px. 우리 앞판은 `--chart-h`(176px) 라 35% 였고 그게 오너가 센 차이다.
     400 은 「그 자리로 되돌아갔나」를 가르는 문턱이지 디자인 값이 아니다. */
  const FLOOR = 400

  it('겹치기 그림 높이가 코이핀 자리에 있다 — `--chart-h` 로 되돌아가면 빨개진다', () => {
    const code = src(`${CURVE_DIR}/CurveRows.tsx`)
    const m = /const FIG_H = (\d+)/.exec(code)
    expect(m, 'FIG_H 를 못 찾음').toBeTruthy()
    expect(Number(m?.[1]), `FIG_H 가 ${FLOOR} 아래다`).toBeGreaterThanOrEqual(FLOOR)
    expect(code, '그림에 높이를 안 넘기면 `--chart-h` 기본값으로 돌아간다').toMatch(
      /height=\{FIG_H\}/,
    )
  })

  /**
   * ★★★ **2026-11-09 — 이 시험의 과녁을 **뒤집었다**.
   *
   * 오늘 아침 판은 「이 화면 전용 그림이 선다 — 공용 `CurveChart` 로 되돌아가면 빨개진다」
   * 였다. 그 단언이 **중복을 요구 사항으로 못 박고 있었다.** `CurveFig.tsx` 가 제 머리에
   * 「베끼면 두 커브 그림의 가로축이 어느 날 조용히 갈린다」고 적어 뒀고 — **같은 날 갈렸다**:
   * 공용 부품은 오너의 **로그 간격**([OWNER 2026-11-09] 「6m·1Y·2Y·3Y 는 동간격, 5Y·10Y·
   * 20Y·30Y 는 1.5배씩이나 **로그스케일**」)로 갔고 이 화면 전용 그림은
   * `createYieldCurveChart` 의 **개월 간격**에 남았다.
   *
   * ⇒ 전용 그림을 지우고 차이 셋을 **props 로** 공용 부품에 넣었다(`colors` · `sub` · `height`).
   *   이제 가드가 지키는 사실은 **「커브 자는 하나다」**이고, 과녁은 그 반대 방향이다.
   *
   * | 지키는 사실 | 단언 |
   * |---|---|
   * | 자가 하나다 | `CurveRows` 가 `<CurveChart`, `CurveFig.tsx` 가 **없다** |
   * | x 가 **테너 자리**다(등간격 범주 아님) | `CurveChart` 가 `curveAxis(` 를 쓴다 |
   * | 짧은 쪽이 **열려 있다**(오너 결정) | `curveAxis.ts` 가 로그 자리를 낸다 |
   * | 오른쪽 끝에 **신원 + 날짜** 배지 | `title:` 에 `sr.sub` · `lastValueVisible: true` |
   * | 점 라벨을 **틀린 자리에** 안 되살린다 | `priceToCoordinate` 없음 |
   */
  it('커브 자가 **하나다** — 이 화면이 제 그림을 다시 지으면 빨개진다', () => {
    const rows = src(`${CURVE_DIR}/CurveRows.tsx`)
    expect(rows, '공용 커브 부품을 안 쓴다').toMatch(/<CurveChart/)
    expect(
      /* ⚠ `ROOT` 는 **이미 `apps/web`** 이다(`_source.ts:24`). 앞에 `apps/web` 을 또
         붙였다가 경로가 영영 없는 곳을 가리켜 이 단언이 **조용히 통과**했다 —
         심은 결함(전용 그림 되살리기)에 안 빨개져서 잡혔다(플랜트 3/4 → 4/4). */
      fs.existsSync(path.join(ROOT, CURVE_DIR, 'CurveFig.tsx')),
      '전용 커브 그림이 다시 생겼다 — 차이가 있으면 **공용 부품의 props 로** 넣어라. 두 벌이 되면 가로축이 조용히 갈린다(2026-11-09 에 실제로 갈렸다)',
    ).toBe(false)
  })

  it('x 축이 **테너 자리**에 서고 짧은 쪽이 열려 있다 [OWNER 2026-11-09]', () => {
    const chart = src('components/charts/CurveChart.tsx')
    const axis = src('components/charts/curveAxis.ts')
    /* 옛 단언 `categoryAxis(` 가 지켰던 사실 = 「x 가 테너다」. 이제 자리를 내는 자가
       `curveAxis` 다. ⚠ **파서는 한 벌**이어야 한다 — 복사본을 두면 한글 테너(`1년`)를
       한쪽만 읽어 패널이 축만 남는다(실측 2026-11-09). */
    expect(chart, '테너 자리를 **공용 한 벌**에서 안 가져온다').toMatch(/curveAxis\(/)
    expect(chart, '눈금 글자를 테너로 안 되돌린다 — 뜻 없는 날짜가 축에 선다').toMatch(
      /tickMarkFormatter/,
    )
    expect(axis, '로그 자리를 안 낸다 — 선형 개월로 돌아가면 1M~3Y 가 폭의 6% 로 뭉갠다').toMatch(
      /logPos/,
    )
  })

  it('오른쪽 끝 **신원 배지**가 선다 — 범례를 되살리면 빨개진다', () => {
    const chart = src('components/charts/CurveChart.tsx')
    /* 옛 단언 `endLabel:` 의 LWC 짝 둘. 배지에 **신원**과 **날짜**가 같이 실려야 한다
       (저쪽은 두 줄 · LWC 의 `title` 은 문자열 하나라 한 줄). */
    expect(chart, '끝 배지가 배지 뒷자리(`sub`)를 안 싣는다').toMatch(/sr\.sub/)
    expect(chart, '끝 배지가 꺼져 있다').toMatch(/lastValueVisible:\s*true/)
    expect(src(`${CURVE_DIR}/CurveRows.tsx`), '이 화면이 배지에 날짜를 안 넘긴다').toMatch(
      /sub:/,
    )
  })

  it('★ 점 라벨을 **틀린 자리에** 되살리지 않는다 — 좌표를 못 재는 차트다', () => {
    /* 지운 단언(`label:{show:true}`)의 자리를 메우는 **반대 방향** 가드다. 다시 켜려면
       먼저 재야 한다 — 재기 전에 `priceToCoordinate` 로 숫자를 얹으면 전부 y=0 에 선다. */
    const chart = src('components/charts/CurveChart.tsx')
    expect(
      chart,
      '`priceToCoordinate` 로 점 라벨을 얹었다 — 이 차트는 모든 값에 0 을 돌려준다(실측 2026-11-09). 되살리려면 **먼저 재고** 이 가드를 고쳐라',
    ).not.toMatch(/priceToCoordinate/)
  })

  it('큰 수 띠를 안 세운다 — 코이핀 `CURV` 에 그 띠가 없다', () => {
    expect(src(`${CURVE_DIR}/page.tsx`)).not.toMatch(/<HeadlineStrip/)
  })
})

/* ── 덤프가 실제로 싣는 것 ────────────────────────────────────────────────────
 * 소스만 보는 가드는 「화면이 네 묶음을 그릴 준비가 됐다」까지만 본다. 자료가 안 오면
 * 화면은 **빈 고르개 넷**을 그리고 아무도 안 걸린다 ⇒ 덤프를 연다. */
describe('SPRD — 종류 넷이 자료에 있다 [OWNER 2026-11-04]', () => {
  const file = path.join(ROOT, 'public', 'data', 'curve_hist.json')
  const exists = fs.existsSync(file)
  type Cell = { pair: string; family: string; lane: string; obs: number; now: number | null; why: string | null }
  type Dump = {
    matrix: {
      lanes: { code: string }[]
      families: { id: string; rows: number; cells: number; live: number }[]
      pairs: { id: string; family: string; name: string }[]
      cells: Cell[]
    }
  }
  const d: Dump | null = exists ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Dump) : null

  it('덤프가 있다 — 없으면 아래 단언이 **조용히 건너뛴다**', () => {
    expect(exists, `${file} 없음 — python scripts/dump_curve_hist.py --write`).toBe(true)
  })

  it('묶음이 넷이다 — Curve · Fly · Bond Swap · Future Swap', () => {
    expect(d?.matrix.families.map((f) => f.id)).toEqual([
      'curve',
      'fly',
      'bondswap',
      'futureswap',
    ])
  })

  it('묶음마다 줄이 **하나 이상** 선다 — 빈 고르개를 그리지 않는다', () => {
    for (const f of d?.matrix.families ?? []) {
      expect(f.rows, `${f.id} 줄 0`).toBeGreaterThan(0)
      expect(f.live, `${f.id} 채운 칸 0`).toBeGreaterThan(0)
    }
  })

  it('칸을 **지우지 않는다** — 줄마다 레인 여덟이 다 선다(지우면 열이 밀린다)', () => {
    const lanes = (d?.matrix.lanes ?? []).map((l) => l.code)
    for (const p of d?.matrix.pairs ?? []) {
      const got = (d?.matrix.cells ?? []).filter((c) => c.pair === p.id).map((c) => c.lane)
      expect(got, `${p.id} 의 레인`).toEqual(lanes)
    }
  })

  it('「0」과 「아직 못 잰다」를 섞지 않는다 — 못 센 칸은 `null` 이고 까닭이 있다', () => {
    const bad: string[] = []
    for (const c of d?.matrix.cells ?? []) {
      if (c.obs === 0) {
        if (c.now !== null) bad.push(`${c.pair}/${c.lane} obs 0 인데 값이 있다`)
        if (!c.why) bad.push(`${c.pair}/${c.lane} 못 센 칸에 까닭이 없다`)
      } else if (c.why) {
        bad.push(`${c.pair}/${c.lane} 선 칸에 까닭이 붙었다`)
      }
    }
    expect(bad, bad.join(' · ')).toEqual([])
  })

  it('채운 칸 수를 **덤프가 세고** 그 수가 칸과 맞는다 — 화면이 세면 그것도 셈이다', () => {
    for (const f of d?.matrix.families ?? []) {
      const cells = (d?.matrix.cells ?? []).filter((c) => c.family === f.id)
      expect(cells.length, `${f.id} 칸 수`).toBe(f.cells)
      expect(cells.filter((c) => c.obs > 0).length, `${f.id} 채운 칸`).toBe(f.live)
    }
  })

  it('국채선물은 **국고채에만** 있다 — 다른 레인이 선물을 가진 척하지 않는다', () => {
    const fsw = (d?.matrix.cells ?? []).filter((c) => c.family === 'futureswap')
    expect(fsw.length).toBeGreaterThan(0)
    for (const c of fsw) {
      if (c.lane !== 'KTB') expect(c.obs, `${c.pair}/${c.lane}`).toBe(0)
    }
    expect(fsw.some((c) => c.lane === 'KTB' && c.obs > 0), '국고 선물 칸이 비었다').toBe(true)
  })
})
