import { NextResponse } from 'next/server'
import { OPS_SOURCE, readOps } from '@/lib/today'

/* BFF — ops-board `status.json`.
 *
 * 그 파일은 **이 리포 밖**(`02_apps/ops-board/`)에 있다. 브라우저는 파일시스템을 못 보고
 * `public/` 밖은 Next 도 정적으로 내보내지 않으므로, 서버 라우트가 읽어서 넘긴다.
 *
 * 읽기만 한다. **다시 모으지 않는다** — `collect_status.tasks()` 가 PowerShell 180초라
 * 요청에 달아 두면 상황판을 보는 행위가 상황판을 죽인다(DESIGN §ops-board).
 * 재수집은 `ops-board/refresh.ps1` 쪽 일이다.
 *
 * 파싱·판정은 `lib/today.ts` 가 한다 — 화면과 이 라우트가 **같은 함수**를 거치게 두면
 * 둘이 서로 다른 셈을 할 수 없다.
 */

export const dynamic = 'force-dynamic'

export async function GET() {
  const status = readOps()
  if (!status) {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return NextResponse.json(
      { error: 'ops_status_unreadable', source: OPS_SOURCE },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    )
  }
  return NextResponse.json(status, { headers: { 'cache-control': 'no-store' } })
}
