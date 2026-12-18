import {Card} from '@astryxdesign/core/Card'
import {Divider} from '@astryxdesign/core/Divider'
import {Link} from '@astryxdesign/core/Link'
import {List, ListItem} from '@astryxdesign/core/List'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Token} from '@astryxdesign/core/Token'
import {notFound} from 'next/navigation'
import {IA} from '@/lib/ia'
import {plain} from '@/src/ui/shell/plain'
import {NOTES, NOTE_SECTIONS} from '../_notes'
import {DocFrame} from './_Frame'

/* 인수인계 문서 — **섹션 하나에 한 장** [OWNER 2026-11-18].
 *
 * 「그림 밑에 "OPEN" 부분에는 **인수인계를 위한 문서**를
 *  `npx @astryxdesign/cli template documentation-technical` 요거 사용해서 적어줄거임」
 *
 * ── 어디서 오는가 ────────────────────────────────────────────────────────────
 * 이 장의 **대부분은 지어내지 않는다** — `lib/ia.ts` 가 화면마다 이미 들고 있다:
 *   `label`(이름) · `what`(무엇을 보여주나) · `source`(어디서 오는가) ·
 *   `drill`(어디로 따라 들어가나) · `status`(살았나).
 * 사람이 쓰는 칸은 **`app/docs/_notes.ts` 하나**다(보는 순서 · 함정 · 정해진 것 · 아직 아닌 것).
 * ⇒ 화면을 더하면 이 문서가 **저절로** 는다. 두 벌을 손으로 맞추는 일이 없다.
 *
 * ── 셸 밖이다 ────────────────────────────────────────────────────────────────
 * 상단 탭도 하위 탭도 없다 — 읽는 글이라 폭을 좁게(`contentWidth`) 잡고 오른쪽에 차례를
 * 세운다(템플릿 그대로). 돌아가는 길은 머리의 링크 하나다.
 */
export const dynamic = 'force-dynamic'

export function generateStaticParams() {
  return []
}

const STATUS: Record<string, string> = {
  live: '살아 있다',
  partial: '반쯤',
  empty: '비었다',
  soon: '아직',
}

export default async function SectionDocPage({params}: {params: Promise<{sec: string}>}) {
  const {sec} = await params
  const tab = IA.find((t) => t.id === sec)
  if (!tab) notFound()

  const notes = NOTES[sec] ?? {}
  //   빈 묶음은 **안 세운다** — 빈 제목은 「아직 안 썼다」가 아니라 「없다」로 읽힌다.
  const filled = NOTE_SECTIONS.filter((s) => (notes[s.key]?.length ?? 0) > 0)
  const outline = [
    {id: 'screens', label: '화면', level: 2 as const},
    ...filled.map((s) => ({id: s.key, label: s.label, level: 2 as const})),
    {id: 'sources', label: '원천', level: 2 as const},
  ]

  return (
    <DocFrame
      title={tab.label}
      asks={plain(tab.asks) ?? tab.asks}
      backHref={`/${tab.id}/${tab.subs[0]?.id ?? ''}`}
      outline={outline}
    >
      {/* ── 화면 ─────────────────────────────────────────────────────── */}
      <VStack gap={3} id="screens">
        <Heading level={2}>화면 {tab.subs.length}개</Heading>
        <Text type="supporting" color="secondary">이름 · 무엇을 보여주나 · 따라 들어가는 곳. 글은 화면 지도(lib/ia.ts)가 들고 있는 것이고 화면을 더하면 이 목록도 는다.</Text>
        <VStack gap={2}>
          {tab.subs.map((s) => (
            <Card key={s.id} padding={3}>
              <VStack gap={1}>
                <HStack gap={2} vAlign="center">
                  <Link href={`/${tab.id}/${s.id}`}>{s.label}</Link>
                  <Token label={STATUS[s.status] ?? s.status} />
                  <StackItem size="fill">
                    <Text type="supporting"> </Text>
                  </StackItem>
                  <Text type="supporting" color="secondary">{`/${tab.id}/${s.id}`}</Text>
                </HStack>
                <Text type="supporting">{plain(s.what)}</Text>
                {s.drill ? (
                  <Text type="supporting" color="secondary">{`따라 들어가기 · ${s.drill}`}</Text>
                ) : null}
              </VStack>
            </Card>
          ))}
        </VStack>
      </VStack>

      {/* ── 사람이 쓴 칸 ─────────────────────────────────────────────── */}
      {filled.map((s) => (
        <VStack key={s.key} gap={3} id={s.key}>
          <Divider />
          <VStack gap={1}>
            <Heading level={2}>{s.label}</Heading>
            <Text type="supporting" color="secondary">
              {s.hint}
            </Text>
          </VStack>
          <List>
            {(notes[s.key] ?? []).map((line) => (
              /*  ⚠ `label` 에 **평범한 글자**를 주면 부품이 한 줄로 **자른다**(프롭 문서).
                  이 리포는 말줄임이 금지라 글을 `Text` 로 감싸 넘긴다 — 길면 흐른다. */
              <ListItem key={line} label={<Text>{plain(line)}</Text>} />
            ))}
          </List>
        </VStack>
      ))}

      {/* ── 원천 ─────────────────────────────────────────────────────── */}
      <VStack gap={3} id="sources">
        <Divider />
        <VStack gap={1}>
          <Heading level={2}>원천</Heading>
          <Text type="supporting" color="secondary">화면마다 어디서 수가 오는지. '없다'를 적기 전에 이 목록부터 본다.</Text>
        </VStack>
        <List>
          {tab.subs.map((s) => (
            <ListItem
              key={s.id}
              label={<Text>{s.label}</Text>}
              description={<Text type="supporting" color="secondary">{plain(s.source)}</Text>}
            />
          ))}
        </List>
      </VStack>
    </DocFrame>
  )
}
