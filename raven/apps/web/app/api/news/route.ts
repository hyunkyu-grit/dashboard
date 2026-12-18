import { NextResponse } from 'next/server'
import { publicError } from '@/lib/errorDetail'
import { todayStamp } from '@/lib/format'
import {
  ARCHIVE_SOURCE,
  ARCHIVE_TASK,
  GLOBAL_SOURCE,
  GLOBAL_TASK,
  arrivalsVerdict,
  byCountry,
  dayInventory,
  find,
  moveMatrix,
  parseQuery,
  readArchive,
  readGlobalDay,
  tallyGlobal,
  toStory,
} from '@/lib/news'

/* BFF — 뉴스 세 화면이 서버에서 읽는 것과 **같은 바이트**를 브라우저에도 준다.
 *
 * 왜 있나: 자료가 **리포 밖 JSON 둘**(`imx-brief/data/<YYYYMMDD>/global_raw.json` ·
 * `global_ko.json`)과 **리포 안 덤프 하나**(`public/data/news.json`)다. 브라우저는
 * `node:fs` 를 쓸 수 없고, 수집물을 `public/` 으로 복사하면 사본이 리포 안에 눌러앉아
 * 어느 쪽이 정본인지 하루 뒤에 아무도 모른다. 서버 라우트가 읽어 넘기면 사본이 안 생긴다.
 *
 * `lib/news.ts` 를 그대로 부른다 — 라우트가 제 손으로 셈하면 화면과 API 가 갈린다.
 * 「같은 사실이 두 자리에 적혀 있으면 한 자리는 반드시 낡는다」의 API 판이다.
 *
 * 읽기만 한다. POST 는 없다.
 *
 * ?view=live | sentiment | archive  (기본 `live`)
 * ?today=YYYYMMDD                  대사용 — 화면과 같은 날짜로 두 쪽을 맞춰 볼 수 있게
 * archive 는 화면과 같은 조건을 받는다: `cat` · `src` · `tag` · `q` · `n`
 */

export const dynamic = 'force-dynamic'

const VIEWS = ['live', 'sentiment', 'archive'] as const
type View = (typeof VIEWS)[number]

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams
  const asked = sp.get('view') ?? 'live'
  if (!VIEWS.includes(asked as View)) {
    /* 여기 없는 이름은 404 다 — 조용히 빈 것을 주지 않는다. */
    return NextResponse.json({ error: 'unknown_view', view: asked, known: VIEWS }, { status: 404 })
  }
  const view = asked as View

  /* 「오늘」은 요청마다 다시 잰다 — 라우트가 캐시되면 날짜가 어제 것으로 굳는다. */
  const wanted = sp.get('today')
  const stamp = wanted && /^\d{8}$/.test(wanted) ? wanted : todayStamp().stamp
  const iso = `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`
  const head = { 'cache-control': 'no-store' }

  try {
    if (view === 'archive') {
      const a = readArchive()
      if (!a) {
        return NextResponse.json(
          {
            error: 'news_dump_unreadable',
            missing: ARCHIVE_SOURCE,
            how: 'python scripts/dump_news.py --write',
          },
          { status: 502, headers: head },
        )
      }
      const q = parseQuery(Object.fromEntries(sp.entries()))
      return NextResponse.json(
        {
          view,
          source: ARCHIVE_SOURCE,
          task: ARCHIVE_TASK,
          generated: a.generated,
          db: a.db,
          items: a.items,
          categories: a.categories,
          tags: a.tags,
          untagged: a.untagged,
          registry: a.registry,
          sources: a.sources,
          discovery: a.discovery,
          queue: a.queue,
          prefs: a.prefs,
          absent: a.absent,
          mismatch: a.mismatch,
          query: q,
          found: find(a.rows, q),
          days: dayInventory(),
        },
        { headers: head },
      )
    }

    const day = readGlobalDay(stamp)
    const archive = readArchive()
    if (!day) {
      return NextResponse.json(
        {
          error: 'global_collect_unreadable',
          asked: stamp,
          missing: GLOBAL_SOURCE,
          how: GLOBAL_TASK,
        },
        { status: 502, headers: head },
      )
    }

    const stories = day.raw.items.map((r) => toStory(r, day.ko))
    const tally = tallyGlobal(day.raw, day.ko)
    const common = {
      view,
      source: day.file,
      task: GLOBAL_TASK,
      /* 「오늘 것」과 「가장 최근 것」을 구별할 수 있게 **같이** 넘긴다. */
      stamp: day.stamp,
      isToday: day.isToday,
      asof: day.raw.asof,
      koMissing: day.koMissing,
      tally,
    }

    if (view === 'sentiment') {
      return NextResponse.json(
        {
          ...common,
          days: dayInventory(),
          moves: moveMatrix(day.raw.items),
          archive: archive
            ? {
                source: ARCHIVE_SOURCE,
                generated: archive.generated,
                items: archive.items,
                categories: archive.categories,
                tags: archive.tags,
                untagged: archive.untagged,
                arrivals: archive.arrivals,
              }
            : null,
        },
        { headers: head },
      )
    }

    return NextResponse.json(
      {
        ...common,
        feeds: day.raw.feeds,
        /* 관련 기사만 나라 블록으로. 빈 나라는 블록이 없다(채우지 않는다). */
        countries: byCountry(stories.filter((s) => s.relevant)),
        /* 관련 밖은 **수만** 넘긴다 — 수백 줄을 실어 보내면 받는 쪽이 그걸 목록으로 그린다. */
        filteredOut: tally.items - tally.relevant,
        arrivals: archive
          ? { ...arrivalsVerdict(archive, iso), source: ARCHIVE_SOURCE, task: ARCHIVE_TASK }
          : null,
        newToday: archive ? archive.rows.filter((r) => r.seen === iso) : null,
      },
      { headers: head },
    )
  } catch (e) {
    /*  까닭을 지어내지 않는다 — 아는 사실은 「못 지었다」뿐이다.
        ⚠ **원문 메시지를 그대로 싣지 않는다.** 2026-11-05 자동 보안 검토가 이 자리를
          집었다: `lib/calendar.ts` 가 설정 오류를 **절대 경로를 담아** 던지게 되면서
          그 경로가 이 응답으로 **밖에 나갔다**(사용자 이름·디스크 배치). 메시지 하나를
          다듬는 대신 **경계**를 막는다 — 다음 메시지도 같이 막히게. */
    const pub = publicError(e, `api/${view}`)
    return NextResponse.json(
      { error: pub.code, view, ...(pub.detail ? { detail: pub.detail } : {}) },
      { status: 500, headers: head },
    )
  }
}
