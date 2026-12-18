import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {Facts} from '@/src/ui/data/Facts'
import {MISSING, todayStamp} from '@/lib/format'
import {
  ARCHIVE_SOURCE,
  GLOBAL_SOURCE,
  GLOBAL_TASK,
  tallyGlobal,
  readArchive,
  readGlobalDay,
} from '@/app/(shell)/news/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {MetaRow} from '../../news/_parts'
import {DbTable, type DbRow} from '../../news/_Tables'

/** 표마다 **무엇인가** — 옛 `news/archive/page.tsx` 의 그 지도 글자까지 그대로. */
const TABLE_WHAT: Record<string, string> = {
  items: '모은 글 · 링크·제목·날짜만',
  health: '원천마다 물어본 때·받은 때·연속 실패',
  discovery: '인용에서 찾아낸 도메인과 판정',
  kb_queue: '지식베이스로 넘길 대기열',
  prefs: '설정 · 지금은 muted_tags 하나',
}

/* FIX › 대사 › **수집 현황** — NEWS 화면 둘에서 옮겨 왔다 [OWNER 2026-11-20 2단계].
 *
 * · 옛 `news/live` 머리 「속보 — 글로벌 수집물」 — 받은 기사 · 접은 중복 · 걸러진 수 ·
 *   「렌더 모델 호출 0」. 기사 자체가 아니라 **수집기가 한 일**이다.
 * · 옛 `news/archive` 머리 「아카이브 — 무엇이 얼마나 모여 있나」 — 표·행·발행일 대략 ·
 *   본문 미수집 · 대사 어긋남.
 * ⇒ 두 화면에는 **읽을 것**(속보 목록 · 모아 둔 글)만 남는다.
 * ★ 셈은 옛 자리의 자를 그대로 부른다(`tallyGlobal` · `readArchive` · `TABLE_WHAT` 글자까지).
 */
export function CollectSection() {
  const {stamp} = todayStamp()
  const day = readGlobalDay(stamp)
  const tally = day ? tallyGlobal(day.raw, day.ko) : null
  const a = readArchive()

  const dbRows: DbRow[] = (a?.db.tables ?? []).map((t): DbRow => ({
    key: t.name,
    name: t.name,
    rows: t.rows.toLocaleString('ko-KR'),
    what: TABLE_WHAT[t.name] ?? MISSING,
  }))

  return (
    <VStack gap={2}>
      {day && tally ? (
        <GroupCard
          id="news.collect"
          title={`속보 · 글로벌 수집물 · ${day.stamp}`}
          icon="lineage"
          /*  파일 **이름만** — 경로째면 머리에서 접혀 삐져나온다(옛 판의 그 실측). */
          summary={`${day.file.split('/').pop()} · ${day.raw.asof}`}
          defaultOpen={false}
        >
          <VStack gap={2}>
            <Facts
              items={[
                {k: '받은 기사', v: tally.items},
                {k: '관련', v: tally.relevant},
                {k: '번역됨', v: tally.translated},
                {k: '번역 없음', v: tally.untranslated},
                {k: '시각 모름', v: tally.timeUnknown},
                {k: '주제 나라로 옮김', v: tally.moved},
                {k: '그중 미국으로', v: tally.movedToUs},
                {k: '수집기가 접은 중복', v: tally.folded},
                {k: '관련 밖으로 걸러진', v: tally.items - tally.relevant},
                {k: '피드', v: `${tally.feedsOk}/${tally.feeds}`},
              ]}
            />
            {/*  메타 줄 — 명사로 끝낸다. 「0」과 「못 잼」이 여기서 글자로 갈린다. */}
            <MetaRow
              items={[
                '관련 판정 · 번역 캐시 · 수집기',
                '렌더 모델 호출 0',
                day.isToday ? null : `오늘 ${stamp} 미수집 · 최근 ${day.stamp}`,
                day.koMissing ? '번역 캐시 파일 없음 · 0건 번역 아님' : null,
              ]}
            />
          </VStack>
        </GroupCard>
      ) : (
        <Panel id="news.collect" title="속보 · 글로벌 수집물" status="empty">
          <Absent
            kind="source-down"
            what="13개국 정론지 수집물"
            source={GLOBAL_SOURCE}
            detail={`${GLOBAL_TASK} · 파일 못 읽음`}
          />
        </Panel>
      )}

      {a ? (
        <GroupCard
          id="news.stock"
          title="아카이브 · 무엇이 얼마나 모여 있나"
          icon="lineage"
          /*  파일 **이름만** — 경로째 적으면 머리에서 세 줄로 접혀 삐져나온다(옛 판 실측). */
          summary={`${a.db.file.split('/').pop()} · 덤프 ${a.generated}`}
          defaultOpen={false}
        >
          <VStack gap={2}>
            <Facts
              items={[
                {k: '글', v: a.items.rows},
                {k: '원천', v: a.items.sources},
                {k: '발행일 범위', v: `${a.items.publishedMin} ~ ${a.items.publishedMax}`},
                {k: '들어온 날 범위', v: `${a.items.firstSeenMin} ~ ${a.items.firstSeenMax}`},
                {k: '마지막으로 다시 본 날', v: a.items.lastSeenMax},
                {k: '발행일이 대략인 글', v: a.items.approx},
                {k: '발행일이 받은 날보다 늦은 글', v: a.items.publishedAheadOfFirstSeen},
                {k: '태그 없는 글', v: a.untagged},
              ]}
            />
            <MetaRow items={['본문 미수집 · 링크·제목·날짜만', '발행일 ≠ 들어온 날']} />
            {a.mismatch.map((m) => (
              <Text key={m}>{`대사 어긋남: ${m}`}</Text>
            ))}
            <DbTable rows={dbRows} />
          </VStack>
        </GroupCard>
      ) : (
        <Panel id="news.stock" title="아카이브 · 무엇이 얼마나 모여 있나" status="empty">
          <Absent kind="source-down" what="아카이브 현황" source={ARCHIVE_SOURCE} />
        </Panel>
      )}
    </VStack>
  )
}
