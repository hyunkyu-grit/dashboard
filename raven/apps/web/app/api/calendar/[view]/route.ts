import { NextResponse } from 'next/server'
import { publicError } from '@/lib/errorDetail'
import { auctionView, eventsView, policyView } from '@/lib/calendar'
import { todayStamp } from '@/lib/format'

/* BFF — 캘린더 세 화면이 서버에서 읽는 것과 **같은 바이트**를 브라우저에도 준다.
 *
 * 왜 있나: 자료가 **리포 밖 CSV 와 parquet 덤프**다. 브라우저는 `node:fs` 를 쓸 수 없고,
 * `public/` 으로 전부 복사하면 CSV 다섯 개가 리포 안에 사본으로 눌러앉는다(그러면 어느
 * 쪽이 정본인지 하루 뒤에 아무도 모른다). 서버 라우트가 읽어서 넘기면 사본이 안 생긴다.
 *
 * `lib/calendar.ts` 를 그대로 부른다 — 라우트가 제 손으로 셈하면 화면과 API 가 갈린다.
 * 「같은 사실이 두 자리에 적혀 있으면 한 자리는 반드시 낡는다」의 API 판이다.
 *
 * 읽기만 한다. POST 는 없다.
 */

export const dynamic = 'force-dynamic'

/** 라우트 이름 → 뷰. 여기 없는 이름은 404 다(조용히 빈 것을 주지 않는다). */
const VIEWS = {
  events: eventsView,
  auction: auctionView,
  policy: policyView,
} as const

export async function GET(req: Request, { params }: { params: Promise<{ view: string }> }) {
  const { view } = await params
  const build = VIEWS[view as keyof typeof VIEWS]
  if (!build) {
    return NextResponse.json(
      { error: 'unknown_view', view, known: Object.keys(VIEWS) },
      { status: 404 },
    )
  }
  /* 「오늘」은 요청마다 다시 잰다 — 라우트가 캐시되면 D-n 이 어제 것으로 굳는다.
   * `?today=YYYY-MM-DD` 는 대사용이다(화면과 같은 날짜로 두 쪽을 맞춰 볼 수 있게). */
  const asked = new URL(req.url).searchParams.get('today')
  const today = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : todayStamp().iso

  try {
    return NextResponse.json(build(today), { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    /*  까닭을 지어내지 않는다 — 아는 사실은 「못 지었다」뿐이다.
        ⚠ **원문 메시지를 그대로 싣지 않는다.** 2026-11-05 자동 보안 검토가 이 자리를
          집었다: `lib/calendar.ts` 가 설정 오류를 **절대 경로를 담아** 던지게 되면서
          그 경로가 이 응답으로 **밖에 나갔다**(사용자 이름·디스크 배치). 메시지 하나를
          다듬는 대신 **경계**를 막는다 — 다음 메시지도 같이 막히게. */
    const pub = publicError(e, `api/${view}`)
    return NextResponse.json(
      { error: pub.code, view, ...(pub.detail ? { detail: pub.detail } : {}) },
      { status: 500 },
    )
  }
}
