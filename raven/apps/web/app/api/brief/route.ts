import { NextResponse } from 'next/server'
import { BRIEF_SOURCE, parseBrief, readBrief } from '@/lib/today'
import { todayStamp } from '@/lib/format'

/* BFF — imx-brief 아침 브리프.
 *
 * `02_apps/imx-brief/data/<YYYYMMDD>/brief_final.txt` 도 **이 리포 밖**이다. 서버 라우트가 읽는다.
 *
 * ★ 오늘 폴더가 없으면 **가장 최근**을 준다. 그리고 `isToday` 를 같이 준다 —
 *   「오늘 것」과 「가장 최근 것」이 화면에서 같아 보이면 주말 아침에 금요일 글을
 *   오늘 글로 읽는다. 실측: 2026-10-31·11-01 폴더에는 `brief_final.txt` 가 아예 없다.
 *
 * ★ 원문을 **같이** 넘긴다(`text`). 조각(`blocks`)은 화면용이고 원문은 대사용이다 —
 *   화면이 글자를 잃었는지 따질 때 둘을 맞춰 볼 수 있어야 한다.
 */

export const dynamic = 'force-dynamic'

export async function GET() {
  const { stamp } = todayStamp()
  const brief = readBrief(stamp)
  if (!brief) {
    return NextResponse.json(
      { error: 'brief_not_found', source: BRIEF_SOURCE, asked: stamp },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    )
  }
  return NextResponse.json(
    {
      stamp: brief.stamp,
      isToday: brief.isToday,
      file: brief.file,
      text: brief.text,
      blocks: parseBrief(brief.text),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
