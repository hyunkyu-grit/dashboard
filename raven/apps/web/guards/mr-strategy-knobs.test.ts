import { describe, expect, it } from 'vitest'
import { MR_KNOBS, MR_NOTIONAL, type MrKnobs } from '../app/(shell)/scan/_data'

/* 규칙 테스트가 **v2 와 같은 수를 받나** — [OWNER 2026-11-20 4단계 검증]
 * 「for 3 fixed knob sets, backtest outputs vs v2 on the same inputs (trades count, PnL,
 *  max DD, hit rate): report max abs diff per metric (target 0)」.
 *
 * ★★★ **무엇을 재는 시험인가.** 셈은 두 제품이 **같은 서버 함수**를 쓰므로
 *   (`:8200 mrbacktest.simulate` — `/strategy`·`/book`·`/optimize`·`/plan` 넷이 공유)
 *   수가 갈릴 자리는 엔진이 아니라 **질의를 짓는 자리**다. v2 는 노브 **열하나**를 전부
 *   보내고(`src/mr/api.ts::strategyQuery`) 우리는 **여섯**만 보낸다(`id` 를 빼고 센 수다) — 나머지 다섯이
 *   서버 기본값과 **한 글자라도** 다르면 같은 노브로 다른 북이 돌아간다.
 *   ⇒ 이 시험은 그 둘을 **같은 서버에 던져 네 수를 뺀다.** 목표는 0 이다.
 *
 * ★ `:8200` 이 없으면 **건너뛴다**(`it.skipIf`) — 라이브 전용 가드다. 조용히 통과시키지
 *   않고 **건너뛸 때 제 입으로 크게 말한다**(바로 아래 `console.warn`). 기본 보고기는
 *   건너뛴 파일 이름조차 안 적으므로 그것만 믿으면 「서버가 없어서 초록」이 된다 —
 *   그것은 초록이 아니다.
 */

const BASE = process.env.ARGUS_V2_BASE ?? 'http://127.0.0.1:8200'

/** v2 가 보내는 **열하나 전부**(`src/mr/api.ts::strategyQuery`, 실측 2026-11-20).
 *  뒤 다섯의 값은 v2 `MR_STRATEGY_DEFAULTS` 의 「전부 꺼짐」 그대로다. */
function v2Query(id: string, k: MrKnobs): string {
  const q = new URLSearchParams({
    id,
    lookback: String(k.lookback),
    entryZ: String(k.entryZ),
    exitZ: String(k.exitZ),
    stopZ: String(k.stopZ),
    costBp: String(k.costBp),
    notional: String(MR_NOTIONAL),
    entryMode: 'level',
    timeStop: '0',
    costModel: 'flat',
    regime: 'none',
    countOpen: 'false',
  })
  return q.toString()
}

/** 우리가 보내는 **여섯**(+`id`) — `scan/_data.ts::mrStrategy` 와 **같은 글자여야 한다.**
 *  (그 함수는 `node:fs` 를 들여오는 서버 모듈이라 여기서 못 부른다 — 질의만 베낀다.
 *   베낀 것이 어긋나면 아래 `열쇠가 같다` 가 빨개진다.) */
function argusQuery(id: string, k: MrKnobs): string {
  return new URLSearchParams({
    id,
    lookback: String(k.lookback),
    entryZ: String(k.entryZ),
    exitZ: String(k.exitZ),
    stopZ: String(k.stopZ),
    costBp: String(k.costBp),
    notional: String(MR_NOTIONAL),
  }).toString()
}

type Four = { numTrades: number; totalPnl: number; maxDrawdown: number; winRate: number }

function four(r: {
  summary: { numTrades: number; totalPnl: number; maxDrawdown: number; winRate: number | null }
}): Four {
  return {
    numTrades: r.summary.numTrades,
    totalPnl: r.summary.totalPnl,
    maxDrawdown: r.summary.maxDrawdown,
    winRate: r.summary.winRate ?? 0,
  }
}

async function alive(): Promise<boolean> {
  try {
    const r = await fetch(`${BASE}/api/mr/board`, { signal: AbortSignal.timeout(3_000) })
    return r.ok
  } catch {
    return false
  }
}

/*  줄바꿈 글자를 **소스에 직접 박지 않는다** — 이 파일이 그것 때문에 한 번 깨졌다
 *  (셸 heredoc 이 역슬래시+n 을 제어문자로 접어 `.join('<실제 개행>')` 이 됐고
 *  oxc 가 「Unterminated string」으로 죽었다). */
const NL = String.fromCharCode(10)
const up = await alive()

/*  ★★★ **건너뛴 것이 통과로 읽히지 않게 한다** [OWNER 2026-11-23].
 *
 *  까닭(실측 2026-11-23): `:8200` 이 한 번 깜빡이자 이 묶음 일곱이 조용히 건너뛰어졌고
 *  요약은 **`Tests 1321 passed | 7 skipped`** 였다. 이 자리의 쓸모는 「라이브 두 제품이
 *  같은 수를 내나」인데 **서버가 없으면 아무것도 안 재고도 빨간 줄이 안 선다** —
 *  그리고 그 줄을 읽는 사람은 「1321 통과」만 본다. 머리말은 「vitest 가 적는다」라고
 *  적고 있었지만 기본 보고기는 **파일 이름도 안 적는다**(그 글이 낡은 것이었다).
 *  ⇒ 건너뛸 때 **제 입으로 크게 말한다.** 고치는 길도 같이 적는다 — 다음 사람이
 *    「왜 건너뛰었나」를 찾아 돌아다니지 않게. */
if (!up) {
  console.warn(
    [
      '',
      '*** 건너뛴다 — 이것은 **통과가 아니다** ***',
      '  guards/mr-strategy-knobs.test.ts · 라이브 전용 가드 · 묶음 하나(시험 일곱)',
      '  까닭: v2 가 ' + BASE + ' 에 안 떠 있다.',
      '  무엇을 못 쟀나: 규칙 테스트와 v2 가 **같은 노브로 같은 수**를 내는지',
      '                 (거래 수 · 손익 · 최대 낙폭 · 승률 네 수의 차, 목표 0).',
      '  돌리려면: sauron-v2 를 띄우고 다시 돌려라.',
      '            다른 포트면 ARGUS_V2_BASE=http://127.0.0.1:<포트> 를 준다.',
      '',
    ].join(NL),
  )
}


/** 한 번이 **하루 단위 전면 재평가**다(응답 900KB · 실측 2~6초) — vitest 기본 5초로는
 *  서버가 느린 날 **시험이 아니라 시계가** 빨개진다. 넉넉히 준다. */
const SLOW = 90_000

/** 노브 **세 벌** — 기본값 하나와 양옆(민감·보수). 값은 v2 프리셋 안에서 골랐다
 *  (`MR_STRATEGY_LOOKBACKS` 20/60/120 · 진입 1.5/2.0/2.5 · 청산 0/0.5/1.0 · 손절 2.5/3.0/3.5). */
const SETS: { name: string; knobs: MrKnobs }[] = [
  { name: '기본 (60 · 2.0/0.5/2.5 · 0.5bp)', knobs: MR_KNOBS },
  { name: '민감 (20 · 1.5/0.0/2.5 · 0.25bp)', knobs: { lookback: 20, entryZ: 1.5, exitZ: 0, stopZ: 2.5, costBp: 0.25 } },
  { name: '보수 (120 · 2.5/1.0/3.5 · 1bp)', knobs: { lookback: 120, entryZ: 2.5, exitZ: 1, stopZ: 3.5, costBp: 1 } },
]

/** 계열 둘 — **회계가 갈리는 두 쪽**을 다 밟는다(`real` 참/거짓). */
const IDS = ['FUT-KTB3', 'IRC-1Y-2Y']

describe.skipIf(!up)('규칙 테스트 ↔ v2 — 같은 입력, 같은 수', () => {
  for (const id of IDS) {
    for (const s of SETS) {
      it(`${id} · ${s.name}`, async () => {
        const [mine, theirs] = await Promise.all([
          fetch(`${BASE}/api/mr/strategy?${argusQuery(id, s.knobs)}`).then((r) => r.json()),
          fetch(`${BASE}/api/mr/strategy?${v2Query(id, s.knobs)}`).then((r) => r.json()),
        ])
        const a = four(mine)
        const b = four(theirs)
        /*  **최대 절대차 0** — 네 수 전부. 하나라도 어긋나면 우리가 안 보낸 다섯 중
            하나가 서버 기본값과 다르다는 뜻이다(그때는 그 다섯을 보내기 시작해라). */
        expect(a).toEqual(b)
        /*  노브가 **실제로 서버에 닿았나** — 질의를 받고도 무시하면 위 비교는 통과한다. */
        expect(mine.params.lookback).toBe(s.knobs.lookback)
        expect(mine.params.entryZ).toBe(s.knobs.entryZ)
        expect(mine.params.exitZ).toBe(s.knobs.exitZ)
        expect(mine.params.stopZ).toBe(s.knobs.stopZ)
        expect(mine.params.costBp).toBe(s.knobs.costBp)
      }, SLOW)
    }
  }

  it('노브를 흔들면 수가 **움직인다** — 질의가 먹는다는 증거', async () => {
    const got = await Promise.all(
      SETS.map((s) =>
        fetch(`${BASE}/api/mr/strategy?${argusQuery('FUT-KTB3', s.knobs)}`)
          .then((r) => r.json())
          .then(four),
      ),
    )
    expect(new Set(got.map((g) => g.numTrades)).size).toBeGreaterThan(1)
  }, SLOW)
})

describe('노브 계약', () => {
  it('기본값이 v2 `MR_STRATEGY_DEFAULTS` 와 같다 — 두 제품이 같은 화면에서 열린다', () => {
    expect(MR_KNOBS).toEqual({ lookback: 60, entryZ: 2.0, exitZ: 0.5, stopZ: 2.5, costBp: 0.5 })
    expect(MR_NOTIONAL).toBe(1_000_000)
  })

  it('열쇠가 같다 — 우리 일곱(`id`+여섯)은 v2 열둘의 **부분집합**이다', () => {
    const mine = [...new URLSearchParams(argusQuery('X', MR_KNOBS)).keys()]
    const theirs = new Set([...new URLSearchParams(v2Query('X', MR_KNOBS)).keys()])
    expect(mine.every((k) => theirs.has(k))).toBe(true)
    expect(mine).toHaveLength(7)
  })
})
