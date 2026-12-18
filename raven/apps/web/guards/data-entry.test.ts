import { describe, expect, it } from 'vitest'
import { type Reading, type SourceReader, resolve, screenAsof } from '@/lib/data'
import { entry } from '@/lib/registry'

/* 데이터 입구의 가드 — [OWNER 2026-11-05 결정 ①].
 *
 * ★★★ **여기서 재는 핵심은 「어느 원천이 실제로 값을 줬나」다.**
 *   레지스트리의 `sources[0]`(= `primarySource`)은 **선언**이다. 주 원천이 비는 날 뒤의
 *   것이 값을 주는데, 소수가 2 로 통일돼 있으면 **수가 똑같아서 눈으로는 아무것도 안
 *   잡힌다** — 그래서 기계가 세야 한다.
 *
 * ⚠ 공급자를 **끼워 넣는다**(`SourceReader`). 진짜 덤프 파일을 지워 가며 재면 ① 되돌리기가
 *   위험하고 ② 그 파일을 쓰는 다른 검사까지 같이 빨개진다. 입구의 **고르는 규칙**을
 *   재는 것이 목적이므로 공급자를 가짜로 둔다.
 */

const TODAY = '2026-11-05'

/** `ust-10y` 는 원천이 둘이다 — 주 원천 `macro_bbg.json`, 대체 `treasury_cmt`. */
const TWO = 'ust-10y'

function readerFrom(table: Record<string, { value: number | null; asof: string | null }>): SourceReader {
  return (sourceName) => table[sourceName] ?? null
}

describe('① 원천을 **선언된 순서로** 묻고 실제로 준 것을 기록한다', () => {
  it('주 원천이 값을 주면 그것을 적는다', () => {
    const e = entry(TWO)
    const r = resolve(TWO, readerFrom({ [e.primarySource]: { value: 4.12, asof: TODAY } }), {
      today: TODAY,
    })
    expect(r.source).toBe(e.primarySource)
    expect(r.usedFallback).toBe(false)
    expect(r.value).toBe(4.12)
    expect(r.status).toBe('ok')
  })

  it('★ 주 원천이 **없으면** 기록된 원천은 **대체**다 — 선언이 아니다', () => {
    /*  [OWNER 2026-11-05 ①] 「주 원천을 한 계열에서 없애고, **기록된 원천이 선언이 아니라
        대체**임을 assert 하라.」 이것이 이 입구가 있는 까닭이다 — 소수가 통일돼 있어서
        **값만 보면 어느 원천인지 알 수 없다**. */
    const e = entry(TWO)
    const fallback = e.sources[1] as string
    expect(fallback, '이 계열은 원천이 둘이어야 이 시험이 뜻이 있다').toBeTruthy()

    const r = resolve(TWO, readerFrom({ [fallback]: { value: 4.12, asof: TODAY } }), { today: TODAY })

    expect(r.source, '기록된 원천이 선언을 그대로 베꼈다').toBe(fallback)
    expect(r.source).not.toBe(e.primarySource)
    expect(r.usedFallback, '되돌아간 사실이 안 적혔다').toBe(true)
    //   값과 기준일은 **그 원천의 것**이다.
    expect(r.value).toBe(4.12)
    expect(r.asof).toBe(TODAY)
    //   선언은 그대로 남아 있어야 한다 — 둘을 비교할 수 있어야 「되돌아갔다」를 센다.
    expect(r.primarySource).toBe(e.primarySource)
  })

  it('어느 원천도 안 주면 **「없다」**이고 원천은 `null` 이다', () => {
    const r = resolve(TWO, readerFrom({}), { today: TODAY })
    expect(r.value).toBeNull()
    expect(r.source).toBeNull()
    expect(r.status).toBe('missing')
    expect(r.usedFallback).toBe(false)
  })

  it('원천이 **「못 쟀다」고 말하면** 뒤로 안 넘긴다 — 그건 답이다', () => {
    /*  값이 `null` 인데 기준일이 있으면 그 원천이 **「그날 못 쟀다」**고 답한 것이다.
        뒤로 넘기면 「없다」가 조용히 다른 원천의 값으로 메워지고, 그건 「0 과 아직 못
        잿다를 섞지 않는다」를 어기는 꼴이다. */
    const e = entry(TWO)
    const fallback = e.sources[1] as string
    const r = resolve(
      TWO,
      readerFrom({
        [e.primarySource]: { value: null, asof: TODAY },
        [fallback]: { value: 9.99, asof: TODAY },
      }),
      { today: TODAY },
    )
    expect(r.source, '주 원천의 「못 쟀다」를 건너뛰었다').toBe(e.primarySource)
    expect(r.value).toBeNull()
    expect(r.status).toBe('missing')
  })
})

describe('② 상태 넷을 **섞지 않는다** [OWNER A1④]', () => {
  it('묵은 값은 `stale` — 값은 있다', () => {
    const e = entry(TWO)
    const r = resolve(TWO, readerFrom({ [e.primarySource]: { value: 4.1, asof: '2026-10-20' } }), {
      today: TODAY,
    })
    expect(r.status).toBe('stale')
    expect(r.value, '묵었다고 값을 지우지 않는다').toBe(4.1)
  })

  it('「아직 안 셈」은 `pending` — **「없다」와 다르다**', () => {
    const r = resolve(TWO, readerFrom({}), { today: TODAY, pending: true })
    expect(r.status).toBe('pending')
    expect(r.value).toBeNull()
    //   `missing` 과 같은 `null` 이지만 **상태가 다르다** — 화면이 `-` 와 `…` 를 가른다.
    const miss = resolve(TWO, readerFrom({}), { today: TODAY })
    expect(miss.status).toBe('missing')
    expect(r.status).not.toBe(miss.status)
  })
})

describe('③ 레지스트리의 선언을 **그대로** 달고 나온다', () => {
  it('소수·변화소수·단위가 레지스트리의 것이다', () => {
    const e = entry(TWO)
    const r = resolve(TWO, readerFrom({ [e.primarySource]: { value: 4.12, asof: TODAY } }), {
      today: TODAY,
    })
    //   `ust-10y` 는 대체 원천이 2자리까지만 주므로 override 로 2 다(불변식이 센다).
    expect(r.decimals).toBe(2)
    expect(r.changeDecimals).toBe(0)
    expect(r.unit).toBe('%')
  })
})

describe('④ 화면의 기준일은 **가장 오래된 것**이다 [OWNER A1④]', () => {
  it('여럿을 읽으면 가장 오래된 날짜를 적는다', () => {
    const rs = [
      { asof: '2026-11-04' },
      { asof: '2026-11-02' },
      { asof: '2026-11-05' },
    ] as unknown as Reading[]
    expect(screenAsof(rs), '가장 오래된 것이 아니면 머리의 날짜가 거짓말이 된다').toBe('2026-11-02')
  })

  it('하나도 없으면 `null`', () => {
    expect(screenAsof([])).toBeNull()
    expect(screenAsof([{ asof: null }] as unknown as Reading[])).toBeNull()
  })
})
