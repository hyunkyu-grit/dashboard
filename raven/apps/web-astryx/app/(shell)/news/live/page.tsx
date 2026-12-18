import {Heading} from '@astryxdesign/core/Heading'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {todayStamp} from '@/lib/format'
import {
  GLOBAL_SOURCE,
  byCountry,
  readGlobalDay,
  tallyGlobal,
  toStory,
} from '@/app/(shell)/news/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {StoryList, type StoryView} from '../_parts'

/* NEWS › 속보 — **「오늘 해외 정론지에 뭐가 떴나」** 한 질문.
 *
 * ★ 틀은 **`table-collapsible`**(묶음 카드) + **`List`/`ListItem`**. `astryx build` 는 이
 *   물음에 `ai-chat`(스트림 + 옆 패널)을 댔는데 그건 **채팅 기록**용이고, 이 리포의 규칙은
 *   「Dense data = rows (Table, List/Item)」다 ⇒ 틀만 받고 블록은 안 쓴다.
 *
 * ★★ 이 화면에는 **표가 거의 없다** — 값 관문이 셀 「줄」이 0 에 가깝다. 그래서 여기서
 *   지키는 것은 **잎(표 밖 글자)**이다: 사실 띠의 수 열, 메타 줄, 기사 제목·요약 전부.
 *   관문의 「표 밖에서 사라진 글자」가 0 이어야 한다.
 */
export const dynamic = 'force-dynamic'

export default async function NewsLivePage() {
  const {stamp} = todayStamp()
  const day = readGlobalDay(stamp)

  const tally = day ? tallyGlobal(day.raw, day.ko) : null
  const stories = day ? day.raw.items.map((r) => toStory(r, day.ko)) : []
  const relevant = stories.filter((s) => s.relevant)
  const blocks = byCountry(relevant)

  const view = (s: (typeof relevant)[number]): StoryView => ({
    id: s.id,
    abbr: s.abbr,
    media: s.media,
    section: s.section,
    hhmm: s.hhmm,
    movedCc: s.moved ? s.feedCc : null,
    untranslated: s.koTitle == null,
    link: s.link,
    lang: s.lang,
    title: s.title,
    koTitle: s.koTitle,
    summary: s.summary || null,
    koSummary: s.koSummary,
  })

  return (
    <VStack gap={2} height="100%">
{/*  ⛔ **FIX › 대사로 옮겼다** [OWNER 2026-11-20 2단계] — 수집기가 한 일(받은 기사 ·
     접은 중복 · 걸러진 수)은 운영이다. 자리는 `admin/data-status?v=recon`. */}

      {!day ? (
        <Panel id="news.countries" title="나라별 · 기사의 주제 나라" status="empty">
          <Absent kind="source-down" what="나라별 기사" source={GLOBAL_SOURCE} />
        </Panel>
      ) : blocks.length === 0 ? (
        <Panel id="news.countries" title="나라별 · 기사의 주제 나라" status="empty">
          <Absent
            kind="no-data"
            what="관련으로 판정된 기사"
            source={day.file}
            detail={`받은 기사 ${tally?.items ?? 0} · 전부 관련 밖`}
          />
        </Panel>
      ) : (
        <GroupCard
          id="news.countries"
          title="나라별 · 기사의 주제 나라"
          icon="corr"
          summary={`관련 ${relevant.length}건 · 나라 ${blocks.length}`}
        >
          {/*  ⚠ 나라 블록을 **단으로 눕히지 않는다** — 옛 판은 CSS 단(`columns`)이었는데
               이 앱엔 그 유틸이 없고, 묶음마다 제 목록이라 세로로 쌓아도 「어디가 어느
               나라인가」는 머리가 말한다. 글자는 하나도 안 잃는다. */}
          <VStack gap={3}>
            {blocks.map((b) => (
              <VStack key={b.cc} gap={1}>
                <HStack gap={2} wrap="wrap" vAlign="center">
                  <Heading level={3}>{b.label}</Heading>
                  <Text type="supporting" color="secondary">
                    {`${b.stories.length}건${b.moved > 0 ? ` · 옮김 ${b.moved}` : ''}${
                      b.untranslated > 0 ? ` · 미번역 ${b.untranslated}` : ''
                    }`}
                  </Text>
                </HStack>
                <StoryList stories={b.stories.map(view)} />
              </VStack>
            ))}
          </VStack>
        </GroupCard>
      )}
    </VStack>
  )
}
