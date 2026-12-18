import { NextResponse } from 'next/server'
import {
  RISK_HOWTO,
  RISK_SOURCE,
  hedgeRows,
  lossRows,
  lossSentence,
  readRisk,
  volRows,
} from '@/lib/risk'

/* BFF — 위험 덤프.
 *
 * 화면(서버 컴포넌트)은 `lib/risk.ts` 로 **같은 함수**를 거쳐 같은 수를 본다. 이 라우트는
 * 브라우저·다른 세션·측정 하네스가 그 수를 볼 수 있게 하는 창구다 —
 * `app/api/macro/route.ts` 가 `lib/macro.ts` 를 쓰는 것과 같은 배치다. 둘이 같은 함수를
 * 거치면 **서로 다른 셈을 할 수 없다.**
 *
 * `?part=loss|vol|hedge` 로 한 블록만 받을 수 있다. 기본은 셋 다 — 블록이 셋인 것은
 * **화면이 셋**이기 때문이고, 자료가 셋인 것은 아니다(덤프는 하나다).
 *
 * ★ 못 읽으면 **까닭을 지어내지 않는다.** 아는 사실은 「못 읽었다」 하나이고, 덤프를
 *   안 돌렸을 때가 그 경우다. 그 사실을 이름으로 적는다.
 * ★ 원시 시계열(2,665영업일 × 8테너)은 **안 내보낸다.** 292KB 를 브라우저로 보내는 것은
 *   덤프를 만든 까닭 자체를 지우는 일이다. 필요하면 파일을 바로 읽는다.
 */

export const dynamic = 'force-dynamic'

const PARTS = ['loss', 'vol', 'hedge'] as const
type Part = (typeof PARTS)[number]

function isPart(x: string | null): x is Part {
  return x !== null && (PARTS as readonly string[]).includes(x)
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get('part')
  const part = isPart(raw) ? raw : null

  const d = readRisk()
  if (d === null) {
    return NextResponse.json(
      { error: 'risk_dump_unreadable', missing: RISK_SOURCE, how: RISK_HOWTO },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    )
  }

  const want = (p: Part) => part === null || part === p
  const loss = want('loss') ? lossRows(d) : undefined

  return NextResponse.json(
    {
      asof: d.asof,
      generated: d.generated,
      freshness: d.freshness,
      notionalEok: d.notionalEok,
      ...(loss ? { loss, lossSentence: lossSentence(loss) } : {}),
      ...(want('vol') ? { vol: volRows(d) } : {}),
      ...(want('hedge') ? { hedge: hedgeRows(d) } : {}),
      sources: d.sources,
      absent: d.absent,
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
