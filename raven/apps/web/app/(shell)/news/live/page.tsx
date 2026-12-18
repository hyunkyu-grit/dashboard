import { todayStamp } from '@/lib/format'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import {
  GLOBAL_SOURCE,
  GLOBAL_TASK,
  byCountry,
  readGlobalDay,
  tallyGlobal,
  toStory,
} from '../_data'
import { Facts, MetaRow, StoryList } from '../_parts'

/* 뉴스 › 속보 — **오늘 어떤 기사가 들어왔나.**
 *
 * `lib/ia.ts` 의 `news/live` 다. 거기 적힌 자료는 `imx-brief global_collect(13개국 정론지) ·
 * RSS · infomax-news(단말)` 이고, 이 화면은 **첫 번째**를 쓴다.
 *
 * ── 화면이 이 모양인 까닭 ────────────────────────────────────────────────────
 * ★★ **「나라」가 `scc`(기사의 주제)이고 `cc`(피드의 나라)가 아니다.** 어느 나라 경제지든
 *    미국을 쓴다 — 실측 2026-11-02 에 205건 중 **26건이 남의 나라 얘기**였고 그중
 *    **12건이 미국**이다. `cc` 로 묶으면 「독일」 칸에 일본은행이 선다. 그래서 묶는 키는
 *    `lib/news.ts::blockCc` 하나이고, 옮겨진 줄에는 **원래 피드**를 칩으로 적어 둔다.
 * ★ **빈 나라는 블록째 생략한다.** 천장은 채울 목표가 아니다 — imx-brief 가 나라마다
 *   6건을 채우려다 와인·출판 기사까지 올린 자리다. 반대로 **천장은 두지 않는다**:
 *   봇의 「나라당 3」은 텔레그램 메시지가 좁아서이고 데스크 화면의 규칙이 아니다.
 * ★ **번역은 캐시에서만 온다.** 렌더에 모델 호출 0 — `global_ko.json` 에 없는 기사는
 *   원문을 그대로 보이고 「번역 없음」이라고 말한다.
 * ★ **한국어 중복 접기는 손대지 않는다.** imx-brief 쪽이 미해결이고(`금리`↔`기준금리`),
 *   문턱만 내리면 「각도 다른 기사는 안 접는다」가 깨진다 ⇒ 같은 사건이 여러 줄로 설 수 있다.
 *
 * ── ★★★ 2026-11-09 — **배관을 두 탭으로 내보냈다** ──────────────────────────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 실측 1,601px(1440×900) 넘침.
 *
 * 한 화면에 질문이 셋이었다 — ① 오늘 어떤 기사가 들어왔나 ② 리서치 감시가 돌았나
 * ③ 피드가 어디서 막혔나. ②는 `news/watch`, ③은 `news/feeds` 로 갔다. **지운 패널 0.**
 * 남은 둘이 한 줄(`rows={1}`)에 서고, 나라 블록이 길면 **패널 몸통에서** 구른다
 * ([OWNER 2026-11-03] 「상자 안 스크롤 유지」).
 *
 * ★★ 「0건」과 「아직 안 받아왔다」는 여기서도 갈린다(`day.isToday` · `koMissing`).
 * ★ **못 잰 칸은 `-`**(`lib/format.ts::MISSING`). 코이핀 `ecal` 의 `Actual: -` 이 그 모양.
 */

export const dynamic = 'force-dynamic'

export default async function NewsLivePage() {
  const { stamp } = todayStamp()
  const day = readGlobalDay(stamp)

  const tally = day ? tallyGlobal(day.raw, day.ko) : null
  const stories = day ? day.raw.items.map((r) => toStory(r, day.ko)) : []
  const relevant = stories.filter((s) => s.relevant)
  const blocks = byCountry(relevant)

  return (
    <PanelGrid rows={1}>
      {/* ── 수집물 한눈에 ──────────────────────────────────────────────────── */}
      <Panel
        span={1}
        title={day ? `속보 — 글로벌 수집물 · ${day.stamp}` : '속보 — 글로벌 수집물'}
        /* 파일 이름만 — 경로째면 머리(높이 고정)에서 접혀 삐져나온다(2026-11-11 글자 가드 1440 · 10px). */
        source={day ? `${day.file.split('/').pop()} · ${day.raw.asof}` : GLOBAL_SOURCE}
        status={day ? (day.isToday ? 'live' : 'partial') : 'empty'}
      >
        {day && tally ? (
          <div className="flex flex-col gap-2">
            <Facts
              items={[
                { k: '받은 기사', v: tally.items },
                { k: '관련', v: tally.relevant },
                { k: '번역됨', v: tally.translated },
                { k: '번역 없음', v: tally.untranslated },
                { k: '시각 모름', v: tally.timeUnknown },
                { k: '주제 나라로 옮김', v: tally.moved },
                { k: '그중 미국으로', v: tally.movedToUs },
                { k: '수집기가 접은 중복', v: tally.folded },
                { k: '관련 밖으로 걸러진', v: tally.items - tally.relevant },
                { k: '피드', v: `${tally.feedsOk}/${tally.feeds}` },
              ]}
            />
            {/* 메타 줄 — 명사로 끝낸다. 「0」과 「못 잼」이 여기서 글자로 갈린다. */}
            <MetaRow
              items={[
                `관련 판정 · 번역 캐시 — 수집기`,
                `렌더 모델 호출 0`,
                day.isToday ? null : `오늘 ${stamp} 미수집 · 최근 ${day.stamp}`,
                day.koMissing ? '번역 캐시 파일 없음 — 0건 번역 아님' : null,
              ]}
            />
          </div>
        ) : (
          <EmptyState
            kind="source-down"
            what="13개국 정론지 수집물"
            source={GLOBAL_SOURCE}
            detail={`${GLOBAL_TASK} · 파일 못 읽음`}
          />
        )}
      </Panel>

      {/* ── 나라별 관련 기사 ───────────────────────────────────────────────── */}
      <Panel
        span={2}
        title="나라별 — 기사의 주제 나라"
        source={day ? `관련 ${relevant.length}건 · 나라 ${blocks.length}` : GLOBAL_SOURCE}
        status={!day ? 'empty' : blocks.length === 0 ? 'empty' : 'live'}
      >
        {!day ? (
          <EmptyState kind="source-down" what="나라별 기사" source={GLOBAL_SOURCE} />
        ) : blocks.length === 0 ? (
          <EmptyState
            kind="no-data"
            what="관련으로 판정된 기사"
            source={day.file}
            detail={`받은 기사 ${tally?.items ?? 0} · 전부 관련 밖`}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {/* 나라 블록을 **단**으로 눕힌다 — 신문이 하는 방식이고 정론지 수집물에 맞는 모양이다.
                블록은 단 사이에서 끊기지 않는다(`break-inside-avoid`) — 한 나라가 두 단에 걸치면
                어디가 어느 나라인지 모른다. */}
            <div className="columns-(--grid-col-min) gap-3">
            {blocks.map((b) => (
              <div key={b.cc} className="mb-3 flex min-w-0 break-inside-avoid flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-title">{b.label}</h3>
                  <span className="text-label text-[var(--color-fg-muted)]">
                    {b.stories.length}건
                    {b.moved > 0 ? ` · 옮김 ${b.moved}` : ''}
                    {b.untranslated > 0 ? ` · 미번역 ${b.untranslated}` : ''}
                  </span>
                </div>
                <StoryList stories={b.stories} />
              </div>
            ))}
            </div>
          </div>
        )}
      </Panel>
    </PanelGrid>
  )
}
