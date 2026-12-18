import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, stripComments } from './_source'
import { dedupeReleases } from '../../web-astryx/app/(shell)/cal/_buckets'
import type { ReleaseRow } from '../../web-astryx/app/(shell)/cal/_buckets'

/* CALENDAR — **달력이 하나인가 · 한 항목이 한 탭에만 서나 · 발표 기간이 유일한가.**
 *
 * [OWNER 2026-12-02] 「Build ONE calendar component used by all three tabs … No item
 *   appears on two tabs (this is the MECE owner rule) … Dedupe PMI Past Releases by
 *   release period.」
 *
 * ★★★ **셋 다 심은 결함에 빨개지는 것을 보고 썼다**(`CLAUDE.md` 「새 검사는 심은 결함에
 *   빨개지는지 먼저 본다」 — 초록은 아무것도 증명하지 않는다). 심어 본 결함:
 *     ① `cal/moef/_Panels.tsx` 의 `<WeekCal` 을 제 손으로 지은 격자로 되돌리기
 *        ⇒ ①번 시험 빨강(`<WeekCal` 을 안 쓰는 탭 하나)
 *     ② `events/page.tsx` 의 `withCalExtras(e.weeks, [], …)` 를 `va.schedule` 로 되돌리기
 *        ⇒ ②번 시험 빨강(격자가 `KIND_KO.auction` 줄을 다시 세운다)
 *     ③ `dedupeReleases` 를 `(rows) => [...rows]` 로 되돌리기
 *        ⇒ ③번 시험 빨강(`26-08` 이 두 줄)
 *   ①②는 **소스를 훑어** 묻고 ③은 **함수를 돌려** 묻는다 — ③은 자료가 있는 순수 함수라
 *   글자가 아니라 **동작**을 셀 수 있다.
 *
 * ⚠ `stripComments` 를 지난 글을 본다 — 「무엇을 지웠다」고 적은 설명문이 선언으로 세어지면
 *   안 된다(`pnpm verify` 07·08 이 첫 커밋부터 빨갰던 그 까닭 · `CLAUDE.md`).
 */
const CAL = path.join(ROOT, '..', 'web-astryx', 'app', '(shell)', 'cal')

function read(...p: string[]): string {
  return stripComments(fs.readFileSync(path.join(CAL, ...p), 'utf8'))
}

/** 탭 → 그 탭의 격자가 사는 조각. 격자를 옮기면 **여기도 옮긴다**. */
const GRID_OF: Record<string, string[]> = {
  경제지표: ['events', '_Week.tsx'],
  기재부: ['moef', '_Panels.tsx'],
  한국은행: ['bok', '_Panels.tsx'],
}

describe('CALENDAR — 달력 부품이 하나인가', () => {
  it('① 세 탭이 **같은 부품**(`WeekCal`)을 세운다', () => {
    const missing: string[] = []
    for (const [tab, where] of Object.entries(GRID_OF)) {
      if (!read(...where).includes('<WeekCal')) missing.push(`${tab}(${where.join('/')})`)
    }
    expect(missing, '제 격자를 따로 지은 탭이 있다 — 부품은 한 벌이다').toEqual([])
  })

  it('① 두 번째 달력 부품이 **없다** — `_CardCal` 과 `DayColumn` 이 안 돌아왔다', () => {
    /*  ★ 「지웠다」만으로는 안 지켜진다 — 다음 사람이 탭 하나에 제 격자를 다시 지으면
        위 시험은 `<WeekCal` 이 **남아 있는 한** 초록일 수 있다. 그래서 **옛 이름**이
        돌아오는 것을 따로 막는다. */
    expect(fs.existsSync(path.join(CAL, '_CardCal.tsx')), '_CardCal.tsx 가 돌아왔다').toBe(false)
    for (const where of Object.values(GRID_OF)) {
      const src = read(...where)
      expect(src, `${where.join('/')} 에 DayColumn 이 돌아왔다`).not.toMatch(/function DayColumn/)
      expect(src, `${where.join('/')} 에 CardCal 이 돌아왔다`).not.toMatch(/<CardCal/)
    }
  })

  it('① 날 칸이 **안 구른다** — `isScrollable` 이 달력 어디에도 없다', () => {
    /*  [OWNER 2026-11-24] 「No panel may scroll inside」 + [OWNER 2026-12-02] 「⛔ No
        scroll」. 앞 판은 `events/_Week.tsx` 의 날 칸이 `LayoutContent isScrollable` 로
        구르고 있었고, 그 자리를 「+n」이 받았다. */
    const files = [...Object.values(GRID_OF).map((w) => w.join('/')), '_WeekCal.tsx']
    for (const f of files) {
      expect(read(...f.split('/')), `${f} 에 isScrollable 이 있다`).not.toMatch(/isScrollable/)
    }
  })
})

describe('CALENDAR — MECE: 한 항목이 두 탭에 서지 않는다', () => {
  it('② 경제지표 격자가 **입찰·한은 운영을 안 꽂는다**', () => {
    /*  ★★★ 소스에서 묻는 까닭: 꽂는 자리가 **호출 하나**다 —
        `withCalExtras(weeks, schedule, meetings, notices, holidays, facts)` 의
        둘째(`schedule` = 국고 입찰)와 넷째(`notices` = 한은 공고)·여섯째(`facts`).
        그 셋이 비어 있으면 격자에 `auction`·`bok` 줄이 **설 수가 없다**.
        ⚠ 「걸러 냈나」를 묻지 않는다 — 거르는 것은 꼬리 줄을 주인 없이 남긴다. */
    const page = read('events', 'page.tsx')
    const call = /withCalExtras\(([^)]*)\)/.exec(page)?.[1]
    expect(call, 'events/page.tsx 에서 withCalExtras 호출을 못 찾았다').toBeTruthy()
    const args = (call as string).split(',').map((x) => x.trim())
    expect(args[1], '둘째 인자(국고 입찰 일정)가 비어 있어야 한다').toBe('[]')
    expect(args[3], '넷째 인자(한은 공고)가 비어 있어야 한다').toBe('[]')
    expect(args.length, 'facts(입찰 결과·한은 결과)를 넘기면 안 된다').toBeLessThanOrEqual(5)
    //   그 뷰 자체를 더 안 부른다 — 부르면 다음 사람이 「쓰는 데가 있나」를 헷갈린다.
    expect(page, 'auctionView 를 다시 부른다').not.toMatch(/auctionView\(/)
  })

  it('② 운영 탭 둘은 **제 운영만** 싣고 서로 겹치지 않는다', () => {
    /*  기재부는 `auctionView`(국고 입찰·교환·재정증권) + `cal_supply`(만기 상환),
        한국은행은 `omoAll`(통안·RP·통안계정). 한쪽이 **남의 원천**을 달력에 꽂으면
        같은 회차가 두 탭에 선다. */
    const moef = read('moef', 'page.tsx')
    const bok = read('bok', 'page.tsx')
    expect(moef, '기재부 달력이 한은 운영(omoAll)을 꽂는다').not.toMatch(/omoAll/)
    expect(bok, '한국은행 달력이 국고 입찰 일정(schedule)을 꽂는다').not.toMatch(/\.schedule/)
  })
})

describe('CALENDAR — Past Releases 의 발표 기간은 유일하다', () => {
  /** 발표 기간이 같고 vintage 가 둘인 자료 — 실측으로 PMI `26-08` 이 이 모양이었다. */
  const row = (date: string, actual: string, cons: string): ReleaseRow => ({
    id: `pmi-${date}`,
    date,
    label: `${date.slice(2, 4)}-${date.slice(5, 7)}`,
    actual,
    consensus: cons,
    actualNum: Number(actual),
    consensusNum: Number(cons),
    z: null,
    bp3: null,
    bp10: null,
  })

  it('③ 같은 기간이 두 번 오면 **한 줄**로 서고 그 줄이 마지막 vintage 다', () => {
    const out = dedupeReleases([
      row('2026-07-01', '55.0', '54.0'),
      row('2026-08-03', '47.1', '57.8'),
      row('2026-08-25', '57.9', '57.8'),
      row('2026-09-01', '58.2', '58.0'),
    ])
    const labels = out.map((r) => r.label)
    expect(labels, '발표 기간이 겹친 줄이 남았다').toEqual([...new Set(labels)])
    const aug = out.find((r) => r.label === '26-08')
    expect(aug?.date, '마지막 vintage 가 아니라 첫 vintage 가 남았다').toBe('2026-08-25')
    expect(aug?.actual).toBe('57.9')
  })

  it('③ 앞 vintage 는 **버리지 않고** 말풍선 몫으로 남는다', () => {
    const out = dedupeReleases([row('2026-08-03', '47.1', '57.8'), row('2026-08-25', '57.9', '57.8')])
    const aug = out[0] as ReleaseRow
    expect(aug.revised?.length, '수정 이력이 사라졌다 — 수정됐다는 사실 자체가 자료다').toBe(1)
    expect(aug.revised?.[0]?.actual).toBe('47.1')
    expect(aug.revised?.[0]?.consensus).toBe('57.8')
  })

  it('③ 수정이 없는 줄에는 `revised` 가 **안 붙는다** · 차례는 날짜 순이다', () => {
    const out = dedupeReleases([row('2026-09-01', '58.2', '58.0'), row('2026-07-01', '55.0', '54.0')])
    expect(out.map((r) => r.date)).toEqual(['2026-07-01', '2026-09-01'])
    for (const r of out) expect(r.revised, '수정 없는 줄에 빈 이력이 붙었다').toBeUndefined()
  })

  it('③ 화면이 **수정 이력을 한 자리에서** 글자로 짓는다 — 두 꼴로 안 선다', () => {
    /*  막대 말풍선과 표의 `Release` 칸이 **같은 함수**(`revisedText`)를 쓴다. 두 자리에
        적으면 같은 사실이 두 꼴로 선다(2026-12-01 에 「N more」 창과 칸의 극성이 갈린
        그 사고와 같은 모양). */
    const src = read('_Releases.tsx')
    expect((src.match(/revisedText\(/g) ?? []).length).toBeGreaterThanOrEqual(3)
    expect(src, 'revisedText 를 짓는 자가 하나여야 한다').toMatch(/function revisedText/)
  })
})

describe('CALENDAR — `rank` 는 **순서**이고 꾸밈의 자가 아니다', () => {
  it('`rank` 를 글꼴 무게·색의 **문턱**으로 쓰지 않는다', () => {
    /*  ★★★ 2026-12-02 에 내가 밟았다. 첫 판의 줄이 `weight={it.rank >= 3 ? 'bold' : …}`
     *   였는데 **`rank` 의 자가 탭마다 다르다**: 지표는 중요도 **1~3**, 운영은 **억원**이다
     *   ⇒ 기재부·한국은행에서는 `rank >= 3` 이 거의 모든 줄에 참이라 **한 칸이 통째로
     *   굵어졌다.** 눈으로 보면 「붐비는 날이 강조된 것」처럼도 보여서 더 늦게 들킨다.
     *  ⇒ `rank` 는 「넘칠 때 남기는 순서」 하나에만 쓴다. 중요도는 **표식 낱말**이 진다.
     *  ★ 세는 법: `rank` 가 **비교 연산자**와 같은 줄에 서면 빨갛다. 정렬
     *    (`b.rank - a.rank`)은 비교가 아니라 뺄셈이라 안 걸린다. */
    const src = stripComments(fs.readFileSync(path.join(CAL, '_WeekCal.tsx'), 'utf8'))
    const cmp = src
      .split('\n')
      .filter((l) => /\brank\b/.test(l) && /[<>]=?|===|!==/.test(l))
    expect(cmp, 'rank 를 문턱으로 쓴 줄이 있다 — 탭마다 자가 다르다').toEqual([])
  })
})

describe('CALENDAR — **세 번째 달력**이 폴더에 남아 있지 않다', () => {
  it('`events/_WeekBoard.tsx` 가 돌아오지 않았다 — 안 쓰이는 격자 판본', () => {
    /*  ★★★ 실측 2026-12-02: 그 파일(300줄)이 **아무도 안 들이는 죽은 코드**였다
     *   (`grep -rn _WeekBoard` 가 제 파일 말고는 0). 간판(kanban) 틀로 지은 **세 번째
     *   주 달력**이고, 「같은 어법을 두 자리에」가 실은 **세 자리**였다는 뜻이다.
     *   다음 사람이 그것을 보고 「이게 쓰는 것인가」를 묻게 되므로 지웠다.
     *  ⚠ 되살릴 일이 있으면 **이 시험을 같이 지운다** — 조용히 다시 두면 세 번째가 된다.
     */
    expect(
      fs.existsSync(path.join(CAL, 'events', '_WeekBoard.tsx')),
      '세 번째 달력 판본이 돌아왔다 — 격자는 `_WeekCal.tsx` 하나다',
    ).toBe(false)
  })
})
