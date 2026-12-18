import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, todayStamp } from '@/lib/format'
import { ARCHIVE_SOURCE, arrivalsVerdict, readArchive } from '../_data'
import { ArchiveList, Facts, MetaRow, SourceHealth } from '../_parts'

/* 뉴스 › 감시 원천 — **리서치 감시가 돌았나 · 어느 원천이 죽었나.**
 *
 * 2026-11-09 에 두 화면에서 모였다([OWNER] 「**창에서 스크롤하는거 싫은데** … 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」):
 *   · 오늘 새로 들어온 글 — `news/live`(1,601px 넘침)에서 왔다
 *   · 원천 건강 — `news/archive`(2,981px 넘침)의 **접힌 원장**이었다
 *
 * ★★ **「0건」과 「아직 안 받아왔다」를 섞지 않는다.** 리서치 감시는 오늘 **신규 0** 일 수
 *    있고 그게 멀쩡한 0 이다 — 원천에 오늘 물어봤고(`health.last_try`) 새 글이 없었다.
 *    물어보지도 않았으면 **다른 글자**가 선다(`arrivalsVerdict` 셋).
 * ★★ **「못 물어본 것」은 초록이 아니다.** 원천 표가 `last_try`(물어본 때)와 `last_ok`
 *    (받은 때)를 **다른 열**로 둔다. 하나로 합치면 조용히 죽은 원천이 멀쩡한 것과 같아
 *    보이고, 이 리포가 그걸로 사흘을 흘린 자리가 있다.
 * ★ **들어온 날은 처음 본 날이고 발행일과 다르다** — NBER 이 발행호를 다음 월요일 날짜로
 *   매겨서 발행일이 받은 날보다 늦은 글이 생긴다. 그 수를 수로 적는다.
 * ★ 원천 이름을 누르면 **아카이브가 그 원천만** 걸러 선다(`/news/archive?src=`) — 찾기와
 *   목록은 거기 있고, 같은 표를 두 자리에 세우면 둘이 갈린다.
 */

export const dynamic = 'force-dynamic'

export default async function NewsWatchPage() {
  const { iso } = todayStamp()
  const a = readArchive()
  const arrivals = a ? arrivalsVerdict(a, iso) : null
  const srcRows = a ? [...a.sources].sort((x, y) => (y.rows ?? 0) - (x.rows ?? 0)) : []

  return (
    <PanelGrid rows={2}>
      {/* ── 오늘 들어온 글 ─────────────────────────────────────────────────── */}
      <Panel
        span={1}
        title="리서치 감시 — 오늘 새로 들어온 글"
        source={a ? `${ARCHIVE_SOURCE} · 덤프 ${a.generated}` : ARCHIVE_SOURCE}
        status={!a ? 'empty' : arrivals?.verdict === 'arrived' ? 'live' : 'partial'}
      >
        {!a || !arrivals ? (
          <EmptyState
            kind="source-down"
            what="리서치 감시 수집물"
            source={ARCHIVE_SOURCE}
            detail="python scripts/dump_news.py --write"
          />
        ) : (
          <div className="flex flex-col gap-2">
            <Facts
              items={[
                { k: '오늘 새 글', v: arrivals.rows },
                { k: '오늘 다시 본 글', v: arrivals.reseen },
                { k: '오늘 물어본 원천', v: `${arrivals.tried}/${a.sources.length}` },
                { k: '오늘 받아온 원천', v: arrivals.ok },
                { k: '연속 실패 중', v: arrivals.failing },
                { k: '마지막으로 물어본 날', v: arrivals.healthDay },
                { k: '쌓인 글', v: a.items.rows },
              ]}
            />
            {/* ★★ 「0」과 「못 잼」이 갈리는 자리. 세 글자가 **다른 말**을 한다. */}
            {arrivals.verdict === 'arrived' ? (
              <ArchiveList rows={a.rows.filter((r) => r.seen === iso)} />
            ) : arrivals.verdict === 'asked-none' ? (
              /* 멀쩡한 0 — 물어봤고 새 글이 없었다. */
              <EmptyState
                kind="no-data"
                what={`${iso} 신규 0`}
                source={ARCHIVE_SOURCE}
                detail={`물어본 원천 ${arrivals.tried} · 마지막 ${arrivals.healthDay ?? MISSING} · 다시 본 글 ${arrivals.reseen}`}
              />
            ) : (
              /* 0 이 아니라 **모른다** — 오늘 물어봤다는 증거가 없다. */
              <EmptyState
                kind="source-down"
                what={`${iso} 미확인`}
                source={ARCHIVE_SOURCE}
                detail={`건강표 ${arrivals.healthDay ?? MISSING} 하루만`}
              />
            )}
            <MetaRow
              items={[
                `들어온 날 = 처음 본 날`,
                `발행일이 받은 날보다 늦은 글 ${a.items.publishedAheadOfFirstSeen}`,
                `건강표 = 원천마다 마지막 한 줄`,
              ]}
            />
          </div>
        )}
      </Panel>

      {/* ── 원천 건강 ─────────────────────────────────────────────────────── */}
      <Panel
        span={2}
        title="원천 — 물어봤나 · 받았나"
        source={a ? `research.db health ${a.sources.length}행` : ARCHIVE_SOURCE}
        status={!a ? 'empty' : a.sources.some((s) => (s.consecFail ?? 0) > 0) ? 'partial' : 'live'}
      >
        {!a ? (
          <EmptyState
            kind="source-down"
            what="원천 건강"
            source={ARCHIVE_SOURCE}
            detail="python scripts/dump_news.py --write"
          />
        ) : (
          <div className="flex flex-col gap-2">
            <MetaRow items={['물어본 때 ≠ 받은 때']} />
            {/* 원천 이름을 누르면 아카이브가 그 원천만 걸러 본다 — `?src=` 로 주소에 남는다. */}
            <SourceHealth rows={srcRows} href={(id) => `/news/archive?src=${encodeURIComponent(id)}`} />
          </div>
        )}
      </Panel>
    </PanelGrid>
  )
}
