import { NextResponse } from 'next/server'
import { RULE_INDICATORS, SCAN_TA_HOW, SCAN_TA_SOURCE, readScanTa, runRule } from '@/app/(shell)/scan/_data'
import type { RuleCond, RuleIndicator } from '@/app/(shell)/scan/_data'

/* BFF — 탐색 탭의 기술지표 덤프.
 *
 * 화면(서버 컴포넌트)과 이 라우트가 **같은 함수**(`readScanTa`)를 거쳐 같은 바이트를 읽는다.
 * `app/api/macro/route.ts` 가 `lib/macro.ts` 를 쓰는 것과 같은 배치다 — 둘이 같은 함수를
 * 거치면 **서로 다른 셈을 할 수 없다.**
 *
 * `?part=` 로 덩어리를 고를 수 있다. 통째로는 600KB 가 넘는데(하루하루의 조건 비트가
 * 대부분이다) 칩 목록만 보고 싶은 쪽이 그걸 다 받을 까닭이 없다:
 *   `catalog`  지표의 이름·수식·구현이 사는 곳 (수는 `families` 가 들고 있다)
 *   `now`      종목별 지금 값 (하루하루는 뺀다)
 *   `guards`   가드 원장
 *   (없으면) 전부
 *
 * 레거시(:8200)는 여기로 오지 않는다 — `app/api/v2/[...path]` 가 이미 그 창구다.
 * 같은 상류에 두 창구를 두면 어느 쪽이 쓰였는지 로그에서 못 가른다.
 */

export const dynamic = 'force-dynamic'

/* 고를 수 있는 덩어리. ⛔ `chips`·`lab` 은 2026-11-09 에 뺐다 —
   [OWNER] 「블록 쌓아서 테크니컬 테스트해보는 것 폐기」. */
const PARTS = ['catalog', 'now', 'rule'] as const

type Part = (typeof PARTS)[number]

function isPart(x: string | null): x is Part {
  return x !== null && (PARTS as readonly string[]).includes(x)
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get('part')
  const d = readScanTa()

  if (!d) {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다 —
       덤프를 안 돌렸을 때가 그 경우이고, 그 사실을 이름으로 적는다. */
    return NextResponse.json(
      { error: 'scan_dump_unreadable', missing: SCAN_TA_SOURCE, how: SCAN_TA_HOW },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    )
  }

  if (raw !== null && !isPart(raw)) {
    /* 404 로 둔다 — 모르는 이름에 전부를 돌려주면 오타가 조용히 성공한다. */
    return NextResponse.json(
      { error: 'unknown_part', got: raw, open: PARTS },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    )
  }

  /* 목업 16 — 규칙 테스트. 셈은 서버(`lib/ruletest.ts`)가 하고 화면은 폼과 결과만 그린다.
     질의: inst=ktb3 · dir=매수|매도 · exit=N · cost=틱 · c1..c3 = 지표|op|값 */
  if (raw === 'rule') {
    const sp = new URL(req.url).searchParams
    const inst = d.instruments.find((x) => x.id === sp.get('inst')) ?? d.instruments[0]
    if (!inst) return NextResponse.json({ error: 'no_instrument' }, { status: 404 })
    const conds: RuleCond[] = []
    for (const k of ['c1', 'c2', 'c3']) {
      const v = sp.get(k)
      if (!v) continue
      const [ind, op, val] = v.split('|')
      if (!RULE_INDICATORS.some((x) => x.id === ind) || (op !== '>=' && op !== '<=') || !Number.isFinite(Number(val))) continue
      conds.push({ ind: ind as RuleIndicator, op, value: Number(val) })
    }
    const closes = inst.ohlc.bars.map((b) => b[3] ?? null)
    const res = runRule(inst.ohlc.dates, closes, {
      dir: sp.get('dir') === '매수' ? '매수' : '매도',
      conds,
      exitDays: Math.max(1, Number(sp.get('exit') ?? 10) || 10),
      costTicks: Number(sp.get('cost') ?? 0.5) || 0,
    })
    //   일봉 종가도 같이 — 결과 그림(진입·청산 구간 음영)이 읽는다. 셈이 아니라 자료 복사다.
    return NextResponse.json({ ...res, px: inst.ohlc.dates.map((d, i) => ({ t: d, v: closes[i] ?? null })) }, { headers: { 'cache-control': 'no-store' } })
  }
  const head = {
    generated: d.generated,
    today: d.today,
    /* 셈한 수를 그대로 넘긴다 — 받는 쪽도 손으로 적지 않게. */
    families: d.families,
    source: SCAN_TA_SOURCE,
  }

  const body =
    raw === 'catalog'
      ? { catalog: d.catalog, counted: d.counted }
        : raw === 'now'
          ? { instruments: d.instruments, sources: d.sources, dataDefects: d.dataDefects }
          : raw === 'guards'
            ? { guards: d.guards }
            : d

  return NextResponse.json(
    raw === null ? body : { ...head, ...body },
    { headers: { 'cache-control': 'no-store' } },
  )
}
