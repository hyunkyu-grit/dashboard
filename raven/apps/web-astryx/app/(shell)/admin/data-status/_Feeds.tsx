/* FIX › 대사 — **원천 묶음**(옛 `NEWS › 원천`).
 *
 * ★ [OWNER 2026-11-20] 2단계 승인 — 「운영/QA 는 트레이더 화면에서 빼고 FIX 의 대사 탭으로」.
 *   이 묶음은 **화면째** 옮겨 왔다: 피드 생사 · 날짜별 수집물 · 레지스트리 · 탐사 · 리서치 감시 ·
 *   원천 health. 트레이더가 읽을 글자가 한 줄도 없고(실측 2026-11-20 글자 전수) 전부
 *   「받아왔나 · 막혔나」다. **수는 하나도 안 지웠다 — 자리만 바뀌었다.**
 * ⚠ 아래는 옛 `app/(shell)/news/feeds/page.tsx` 의 **본문 그대로**다. 고칠 일이 생기면
 *   여기 하나만 고친다(옛 자리는 되보내기만 남았다).
 */
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {List, ListItem} from '@astryxdesign/core/List'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {Facts} from '@/src/ui/data/Facts'
import {MISSING, todayStamp} from '@/lib/format'
import {
  ARCHIVE_SOURCE,
  GLOBAL_SOURCE,
  arrivalsVerdict,
  countryKo,
  dayInventory,
  feedOk,
  readArchive,
  readGlobalDay,
} from '@/app/(shell)/news/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {
  ArchiveList,
  MetaRow,
  SourceHealth,
  type ArchiveView,
  type HealthView,
} from '../../news/_parts'
import {
  DayTable,
  DiscTable,
  FeedTable,
  RegTable,
  type DayRow,
  type DiscRow,
  type FeedRow,
  type RegRow,
} from '../../news/_Tables'

/* NEWS › 원천 — **「어디서 받아오고 어디가 막혔나」** 한 질문.
 *
 * ★ [OWNER 2026-11-18] 「남은 것들도 템플릿 우선」 ⇒ 옛 세 화면(`feeds`·`registry`·`watch`)을
 *   이 주소로 합쳤다. 셋은 **같은 물음의 세 토막**이다 — 정론지 피드(받아오는 길) · 레지스트리
 *   (어디를 켜 뒀나) · 감시 원천(물어봤나 · 받았나).
 * ★ 틀은 **`table-collapsible`** — 여섯 묶음이 열이 다 달라 한 표로 못 선다. `astryx build`
 *   가 이 물음에 댄 것도 `table-page`/`table-grouped` 와 `dashboard-alert-rail` 이었다.
 *
 * ⚠ 「0」과 「못 잼」을 섞지 않는다 — 감시 묶음의 세 갈래(`arrived`·`asked-none`·모름)가
 *   그 자리이고, 세 글자가 **다른 말**을 한다.
 */
export async function FeedsSection() {
  const {stamp, iso} = todayStamp()
  const day = readGlobalDay(stamp)
  const days = dayInventory()
  const bad = day ? day.raw.feeds.filter((f) => !feedOk(f)) : []

  const a = readArchive()
  const arrivals = a ? arrivalsVerdict(a, iso) : null
  const srcRows = a ? [...a.sources].sort((x, y) => (y.rows ?? 0) - (x.rows ?? 0)) : []

  const feedRows: FeedRow[] = (day?.raw.feeds ?? []).map((f) => ({
    key: `${f.cc}-${f.media}-${f.section}`,
    cc: countryKo(f.cc),
    media: f.media,
    section: f.section,
    n: String(f.n),
    kept: String(f.kept),
    state: f.state,
    newest: f.newest ?? MISSING,
    note: f.note || MISSING,
  }))
  const dayRows: DayRow[] = days.map((d) => ({
    key: d.stamp,
    stamp: d.stamp,
    items: d.items == null ? MISSING : String(d.items),
    relevant: d.relevant == null ? MISSING : String(d.relevant),
    translated: d.translated == null ? MISSING : String(d.translated),
    brief: d.brief ? '있음' : '없음',
  }))

  const regRows = (xs: readonly {id: string; rows: number; enabled: number}[]): RegRow[] =>
    xs.map((r) => ({key: r.id, id: r.id, rows: String(r.rows), enabled: String(r.enabled)}))

  const discRows: DiscRow[] = (a?.discovery ?? []).map((d) => ({
    key: d.domain,
    domain: d.domain,
    via: d.via,
    mentions: String(d.mentions),
    score: String(d.score),
    verdict: d.verdict || '판정 전',
    reason: d.reason || MISSING,
    method: d.probe.method || MISSING,
    items: d.probe.items == null ? MISSING : String(d.probe.items),
    newest: d.probe.newest || MISSING,
  }))

  const health: HealthView[] = srcRows.map((s) => ({
    key: s.id,
    id: s.id,
    category: s.category,
    method: s.method || MISSING,
    rows: s.rows == null ? MISSING : String(s.rows),
    publishedMax: s.publishedMax ?? MISSING,
    lastTry: s.lastTry ?? MISSING,
    lastOk: s.lastOk ?? MISSING,
    itemsSeen: s.itemsSeen == null ? MISSING : String(s.itemsSeen),
    consecFail: s.consecFail == null ? MISSING : String(s.consecFail),
    href: `/news/archive?src=${encodeURIComponent(s.id)}`,
  }))
  const errors = srcRows.filter((s) => s.lastError).map((s) => ({id: s.id, text: s.lastError}))

  const todayRows: ArchiveView[] = (a?.rows ?? [])
    .filter((r) => r.seen === iso)
    .map((r) => ({
      url: r.url,
      pub: `${r.pub}${r.approx ? ' 쯤' : ''}`,
      cat: r.cat,
      src: r.src,
      srcName: null,
      tags: r.tags,
      ahead: r.pub > r.seen ? r.seen : null,
      title: r.title,
    }))

  return (
    <VStack gap={2} height="100%">
      {/* ── 피드 생사 ─────────────────────────────────────────────────────── */}
      {!day ? (
        <Panel id="news.feeds" title="피드 · 어디서 받아왔나" status="empty">
          <Absent kind="source-down" what="피드 생사" source={GLOBAL_SOURCE} />
        </Panel>
      ) : (
        <GroupCard
          id="news.feeds"
          title="피드 · 어디서 받아왔나"
          icon="lineage"
          summary={`${day.file.split('/').pop()} · feeds ${day.raw.feeds.length} · 막힘 ${bad.length}`}
        >
          <VStack gap={2}>
            <FeedTable rows={feedRows} />
            {/*  표 칸은 줄바꿈이 안 되므로 **막힌 까닭은 목록으로** 따로 둔다. */}
            {bad.length > 0 && (
              <List hasDividers density="compact" edge="flush">
                {bad.map((f) => (
                  <ListItem
                    key={`bad-${f.cc}-${f.media}-${f.section}`}
                    itemKey={`bad-${f.cc}-${f.media}-${f.section}`}
                    label={
                      <VStack gap={0.5}>
                        <Text>{`${f.state} · ${f.media} ${f.section}`}</Text>
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {f.url}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {f.note || '적어 둔 이유 없음'}
                        </Text>
                      </VStack>
                    }
                  />
                ))}
              </List>
            )}
          </VStack>
        </GroupCard>
      )}

      {/* ── 날짜별 수집물 재고 ─────────────────────────────────────────────── */}
      {days.length === 0 ? (
        <Panel id="news.days" title="날짜별 수집물 · 어느 날이 남아 있나" status="empty">
          <Absent kind="source-down" what="수집물 폴더" source="imx-brief data/<YYYYMMDD>" />
        </Panel>
      ) : (
        <GroupCard
          id="news.days"
          title="날짜별 수집물 · 어느 날이 남아 있나"
          icon="base"
          summary={`imx-brief data/<YYYYMMDD> · 폴더 ${days.length}`}
        >
          <VStack gap={2}>
            <MetaRow items={[`${MISSING} = 파일 없음 · 0 아님`]} />
            <DayTable rows={dayRows} />
          </VStack>
        </GroupCard>
      )}

      {/* ── 레지스트리 · 탐사 · 감시 — 모두 `research.db` 쪽이다 ───────────── */}
      {!a ? (
        <Panel id="news.registry" title="레지스트리 · 켜진 것과 꺼진 것" status="empty">
          <Absent
            kind="source-down"
            what="원천 레지스트리 · 탐사 · 감시"
            source={ARCHIVE_SOURCE}
            detail="python scripts/dump_news.py --write"
          />
        </Panel>
      ) : (
        <>
          <GroupCard
            id="news.registry"
            title="레지스트리 · 켜진 것과 꺼진 것"
            icon="lineage"
            summary={`${a.registry.file} · ${a.registry.rows}곳(켜짐 ${a.registry.enabled} · 꺼짐 ${a.registry.disabled})`}
          >
            <HStack gap={3} wrap="wrap" vAlign="start">
              <RegTable head="범주" rows={regRows(a.registry.byCategory)} />
              <RegTable head="읽는 방법" rows={regRows(a.registry.byMethod)} />
            </HStack>
          </GroupCard>

          {a.discovery.length === 0 ? (
            <Panel id="news.discovery" title="탐사 · 인용에서 찾아낸 집" status="empty">
              <Absent kind="no-data" what="탐사한 도메인" source={ARCHIVE_SOURCE} />
            </Panel>
          ) : (
            <GroupCard
              id="news.discovery"
              title="탐사 · 인용에서 찾아낸 집"
              icon="corr"
              summary={`research.db discovery ${a.discovery.length}행`}
            >
              <DiscTable rows={discRows} />
            </GroupCard>
          )}

          <GroupCard
            id="news.arrivals"
            title="리서치 감시 · 오늘 새로 들어온 글"
            icon="base"
            summary={`${ARCHIVE_SOURCE} · 덤프 ${a.generated}`}
          >
            <VStack gap={2}>
              <Facts
                items={[
                  {k: '오늘 새 글', v: arrivals?.rows ?? null},
                  {k: '오늘 다시 본 글', v: arrivals?.reseen ?? null},
                  {k: '오늘 물어본 원천', v: `${arrivals?.tried ?? 0}/${a.sources.length}`},
                  {k: '오늘 받아온 원천', v: arrivals?.ok ?? null},
                  {k: '연속 실패 중', v: arrivals?.failing ?? null},
                  {k: '마지막으로 물어본 날', v: arrivals?.healthDay ?? null},
                  {k: '쌓인 글', v: a.items.rows},
                ]}
              />
              {/*  ★★ 「0」과 「못 잼」이 갈리는 자리 — 세 글자가 **다른 말**을 한다. */}
              {arrivals?.verdict === 'arrived' ? (
                <ArchiveList rows={todayRows} />
              ) : arrivals?.verdict === 'asked-none' ? (
                <Absent
                  kind="no-data"
                  what={`${iso} 신규 0`}
                  source={ARCHIVE_SOURCE}
                  detail={`물어본 원천 ${arrivals.tried} · 마지막 ${arrivals.healthDay ?? MISSING} · 다시 본 글 ${arrivals.reseen}`}
                />
              ) : (
                <Absent
                  kind="source-down"
                  what={`${iso} 미확인`}
                  source={ARCHIVE_SOURCE}
                  detail={`건강표 ${arrivals?.healthDay ?? MISSING} 하루만`}
                />
              )}
              <MetaRow
                items={[
                  '들어온 날 = 처음 본 날',
                  `발행일이 받은 날보다 늦은 글 ${a.items.publishedAheadOfFirstSeen}`,
                  '건강표 = 원천마다 마지막 한 줄',
                ]}
              />
            </VStack>
          </GroupCard>

          <GroupCard
            id="news.health"
            title="원천 · 물어봤나 · 받았나"
            icon="corr"
            summary={`research.db health ${a.sources.length}행`}
          >
            <VStack gap={2}>
              <MetaRow items={['물어본 때 ≠ 받은 때']} />
              <SourceHealth rows={health} errors={errors} />
            </VStack>
          </GroupCard>
        </>
      )}
    </VStack>
  )
}
