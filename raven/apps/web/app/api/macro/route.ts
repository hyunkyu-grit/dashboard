import { NextResponse } from 'next/server'
import {
  MACRO_BBG_SOURCE,
  MACRO_CORE_SOURCE,
  MACRO_FX_SOURCE,
  readMacroBbg,
  readMacroCore,
  readMacroFx,
} from '@/lib/macro'

/* BFF — 매크로·FX 덤프.
 *
 * 화면(서버 컴포넌트)은 `lib/macro.ts` 로 **같은 함수**를 거쳐 같은 바이트를 읽는다.
 * 이 라우트는 브라우저·다른 세션·측정 하네스가 같은 것을 볼 수 있게 하는 창구다 —
 * `app/api/ops/route.ts` 가 `lib/today.ts` 를 쓰는 것과 같은 배치다. 둘이 같은 함수를
 * 거치면 **서로 다른 셈을 할 수 없다.**
 *
 * `?part=core|fx|bbg` 로 한쪽만 받을 수 있다. 기본은 셋 다 — 덤프가 셋으로 갈린 것은
 * **원천이 셋**이기 때문이다. `bbg` 는 원격 MariaDB(`bbg_data.timeseries` 247계열)이고
 * 나머지 둘은 리포 안 parquet 이다. 한쪽이 죽으면 **그쪽만** 비어야 하므로 파일을 섞지 않는다.
 *
 * ★ 못 읽으면 **까닭을 지어내지 않는다.** 우리가 아는 사실은 「못 읽었다」 하나다.
 *   `scripts/dump_macro_*.py --write` 를 안 돌렸을 때가 그 경우이고, 그 사실을 이름으로 적는다.
 *
 * ⚠ **한쪽이 없다고 502 를 내지 않는다.** 셋 중 하나만 있어도 그 화면은 선다(매크로 화면들이
 *   「원천이 둘이어도 한쪽 패널만 비운다」로 짜여 있다). 전부 못 읽을 때만 502 다 —
 *   앞 판은 하나만 없어도 502 였고, 그러면 bbg DB 가 죽은 날 parquet 쪽까지 못 받는다.
 */

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const part = new URL(req.url).searchParams.get('part')
  const want = (k: string) => part == null || part === k
  const core = want('core') ? readMacroCore() : undefined
  const fx = want('fx') ? readMacroFx() : undefined
  const bbg = want('bbg') ? readMacroBbg() : undefined

  const missing: string[] = []
  if (core === null) missing.push(MACRO_CORE_SOURCE)
  if (fx === null) missing.push(MACRO_FX_SOURCE)
  if (bbg === null) missing.push(MACRO_BBG_SOURCE)
  const got = [core, fx, bbg].filter((x) => x != null).length
  if (got === 0) {
    return NextResponse.json(
      { error: 'macro_dump_unreadable', missing, how: 'python scripts/dump_macro_core.py --write' },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    )
  }

  return NextResponse.json(
    {
      ...(core ? { core } : {}),
      ...(fx ? { fx } : {}),
      ...(bbg ? { bbg } : {}),
      /* 못 읽은 것이 있으면 **이름으로** 같이 넘긴다. 조용히 빠지면 받는 쪽이 「0 개」로 읽는다. */
      ...(missing.length ? { missing } : {}),
      sources: { core: MACRO_CORE_SOURCE, fx: MACRO_FX_SOURCE, bbg: MACRO_BBG_SOURCE },
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
