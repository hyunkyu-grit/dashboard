'use client'

import {useLayoutEffect, useMemo, useRef, useState} from 'react'
import * as stylex from '@stylexjs/stylex'
import {Badge} from '@astryxdesign/core/Badge'
import {BandHead} from '@/src/ui/shell/BandHead'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Icon} from '@astryxdesign/core/Icon'
import {IconButton} from '@astryxdesign/core/IconButton'
import {Link} from '@astryxdesign/core/Link'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {telegramToWeb} from '@/lib/telegramHtml'
import type {AheadLine, Brief, BriefSection, Story} from './_brief'
import {SnapshotBlock} from './_Snapshot'
import {RatesTicket} from './_RatesTicket'

/* TODAY › 장전 한 장 — **한 창 · 세 열** (2026-11-23 재설계).
 *
 * [OWNER 2026-11-23] 「모든 탭이 1440x810 과 1920x1080 에서 **창 스크롤 없이** 한 창에
 * 들어간다. 긴 목록은 제 패널 안에서 구른다.」 ⇒ 앞판의 `course-detail`(긴 본문 + 붙박이
 * 레일)을 접고 **대시보드 꼴**로 다시 세웠다. 쪽이 안 구르므로 **붙박이(`sticky`)가
 * 필요 없다** — 레일이 따라올 자리가 없다.
 *
 *   | 열            | 패널                                   | 구르나        |
 *   |--------------|---------------------------------------|--------------|
 *   | 머리(한 줄)   | 날짜 배지 · 결손 배지 · 머리글            | 아니다        |
 *   | 왼 400       | SNAPSHOT · LOOKING AHEAD               | **아니다**    |
 *   | 가운데 fill   | OVERNIGHT · READ                       | READ 만 구른다 |
 *   | 오른 400     | RATES VIEW                             | 아니다        |
 *
 * ── 앞판에서 **지운 것**과 까닭 ──────────────────────────────────────────────
 * ① **사실 줄 칩 넷 · 「시장 숫자」 글줄 넷 · 수 타일 열 칸** → `SNAPSHOT` 하나.
 *    같은 수가 네 자리에 섰고 앞의 셋은 **한 함수**(`factTiles`)에서 나왔다.
 * ② **「숫자 108/108」 배지** → 패널 ⓘ 뒤로. 그건 **자료 품질 계기**지 읽는 이의 칸이 아니다.
 * ③ **접히는 목차**(`CollapsibleGroup`) → READ 안에 **펴 둔 채**. 접힌 칸은 DOM 에서
 *    사라져서 값 관문이 본문을 「없어진 글자」로 센다(실측 2026-11-18).
 * ④ **검은 으뜸 단추** → 글 링크(`지난 장전 뷰`). 쪽에서 제일 무거운 것은 **콜**이어야 한다.
 * ⑤ **머리 기사 카드** → READ 의 첫 줄. 머리는 **머리글 한 줄**이다.
 *
 * ★★★ **측정 손잡이(`sr-panel` + `data-panel-id`)가 세 열에 다 있어야 한다.** 빠지면
 *   `scripts/gate_tab.py` 가 패널을 0 개 읽고 「다른 값 0」이 **아무것도 안 비교하고**
 *   초록이 된다(실측 2026-11-18 · 이 리포에서 가장 비싼 거짓 초록). `Panel` 이 그 손잡이를
 *   달아 주고, 패널이 아닌 머리 줄만 손으로 단다.
 */

/** 옆 두 열의 폭 — **수는 한 곳에만**. 날 px 이 아니라 프롭의 수다. */
const COL_W = 400

const col = stylex.create({
  /*  ★★★ `flexShrink: 0` — **실측 2026-11-20.** 안 적으면 옆 칸이 `width={400}` 을 받고도
      **280px(1920) · 212px(1440)** 로 쪼그라든다. 까닭: 가운데 칸의 flex 기준이 `auto`
      = max-content 라(긴 문단들) 줄의 기준 합이 창을 넘고, 그러면 **셋이 같이** 줄어든다.
      폭을 수로 박아도 「박힌 폭」이 아니라 **줄어들 기준**이 될 뿐이다. */
  fixed: {flexShrink: 0},
  /*  가운데 칸은 반대로 **줄어들 수 있어야** 한다 — `minWidth: 0` 이 없으면 긴 문장
      하나가 칸의 최소 폭을 밀어 올려 옆 두 열을 먹는다. */
  fill: {minWidth: 0},
})

export function BriefView({brief}: {brief: Brief}) {
  return (
    <VStack gap={2} height="100%">
      <Head brief={brief} />
      {brief.legacyHtml ? (
        <StackItem size="fill">
          <Legacy html={brief.legacyHtml} />
        </StackItem>
      ) : (
        <StackItem size="fill">
          <HStack gap={2} height="100%" vAlign="stretch">
            {/* astryx-ok: 고정 열 — 폭이 «남은 것»이 되지 않게(위 ★★★ · 실측) */}
            <VStack gap={2} width={COL_W} height="100%" xstyle={col.fixed}>
              <SnapshotBlock
                groups={brief.snapshot}
                asof={brief.snapAsof}
                isLatest={brief.isLatest}
                day={brief.day}
              />
              <Ahead lines={brief.ahead} isLatest={brief.isLatest} />
            </VStack>
            <StackItem size="fill">
              {/* astryx-ok: 가운데 칸이 줄어들 수 있게(위 주석) */}
              <VStack gap={2} height="100%" xstyle={col.fill}>
                <Overnight brief={brief} />
                <StackItem size="fill">
                  <Read stories={brief.stories} sections={brief.sections} />
                </StackItem>
              </VStack>
            </StackItem>
            {/* astryx-ok: 고정 열 — 위와 같은 까닭 */}
            <VStack gap={2} width={COL_W} height="100%" xstyle={col.fixed}>
              <RatesTicket brief={brief} />
            </VStack>
          </HStack>
        </StackItem>
      )}
    </VStack>
  )
}

/* ── 머리 한 줄 — 날짜 · 결손 · 머리글 ───────────────────────────────────── */
function Head({brief}: {brief: Brief}) {
  return (
    <VStack gap={1} className="sr-panel" data-panel-id="today.head">
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge label={`${brief.day} 장전`} />
        {/*  ★ 결손은 **배지**다 — 머리 글자에 섞으면 「오늘의 시황」으로 읽힌다. */}
        {brief.gaps.map((g) => (
          <Badge key={g} variant="warning" label={g} />
        ))}
        {/*  ★ 지난 날 글은 그렇게 적는다 — 옆에 오늘 수가 없는 까닭이 여기 있다. */}
        {brief.isLatest ? null : <Badge label="지난 글" />}
      </HStack>
      <Heading level={1} maxLines={2}>
        {brief.headline}
      </Heading>
    </VStack>
  )
}

/* ── OVERNIGHT — 글이 쓴 **한 줄 문장 넷** ──────────────────────────────── */
function Overnight({brief}: {brief: Brief}) {
  const gate =
    brief.gate.total == null
      ? '숫자 검증 기록이 없는 날이다'
      : `숫자 ${brief.gate.ok ?? 0}/${brief.gate.total} · 지적 ${brief.gate.flagged}건 · 그날 글의 숫자가 토큰과 맞는지 검증한 결과다(자료 품질 계기).`
  if (brief.overnight.length === 0) {
    /*  `top4` 가 없는 날의 되물림 — 한 문단 그대로. **수를 다시 세우지 않는다.** */
    return (
      <Panel id="today.overnight" title="OVERNIGHT" info={gate} status={brief.summary ? 'live' : 'empty'}>
        <Text>{brief.summary || '밤사이 요약이 없는 날이다'}</Text>
      </Panel>
    )
  }
  return (
    <Panel id="today.overnight" title="OVERNIGHT" info={gate} status="live">
      <VStack gap={1}>
        {brief.overnight.map((ln) => {
          /*  글이 쓴 줄은 `<사실> — <덧붙임>` 꼴이다(생성기 판형). **가르기만** 하고
              글자를 고치지 않는다. 가르개가 없는 줄은 통째로 선다. */
          const at = ln.indexOf(' — ')
          const head = at < 0 ? ln : ln.slice(0, at)
          const tail = at < 0 ? '' : ln.slice(at + 3)
          return (
            <VStack key={ln} gap={0}>
              <Text weight="bold">{head}</Text>
              {tail ? (
                <Text type="supporting" color="secondary">
                  {tail}
                </Text>
              ) : null}
            </VStack>
          )
        })}
      </VStack>
    </Panel>
  )
}

/* ── READ — 읽은 기사 + 그날 글. **이 칸만 구른다** ─────────────────────── */
/** 쪽마다 **통째로 드는** 덩이를 담는다 — 아무것도 자르지 않고, 아무것도 숨기지 않는다.
 *
 * ★★★ 앞 판은 안 드는 것을 「외 N건」 **글자**로만 알렸다. 그 글자는 단추가 아니라
 *   `Panel` 의 출처 칸에 들어가는 보통 글자여서 **닿을 길이 없었다** — 1440x810 에서는
 *   기사 둘과 `FX · 원자재 · 지수` 절 하나를 그 창에서 영영 못 읽었다(실측 2026-11-24).
 *   ⇒ 쪽으로 나눈다. 덩이는 **통째로** 한 쪽에 들고, 다음 쪽은 **앞 쪽이 못 담은 첫 덩이**
 *     에서 시작한다. 모든 덩이가 어느 한 쪽에 **꼭 한 번** 선다.
 *
 * ★ 덩이를 고르는 법(`atomsOf`): 기사는 한 건이 한 덩이다. 글의 칸은 **소제목 + 첫 문단**이
 *   한 덩이이고 나머지 문단이 각각 한 덩이다 — 소제목만 쪽 끝에 홀로 남지 않고, 혼자서
 *   상자보다 큰 절(실측 1440x810 의 `FX · 원자재 · 지수` **304px** > 상자 301px)도
 *   문단 경계에서 갈려 **넘치지 않는다**.
 *
 * ── 재는 규율(2026-11-24 에 세 번 데어 얻은 것) ────────────────────────────
 * ① 아이 **하나하나**를 `ResizeObserver` 로 본다 — 몸통만 보면 서체가 바뀌어도 안 울린다.
 * ② `document.fonts.ready` 뒤에 한 번 더 본다 — 서체는 첫 측정 뒤에 올 수 있다.
 * ③ `useLayoutEffect` + **첫 판은 빈 판** — 넘치는 판은 서버가 그린 것이라 그것으로만 막힌다.
 */
type Atom = {key: string; node: React.ReactNode}

function useFitPages(
  panelId: string,
  atoms: readonly Atom[],
  gap: number,
): [
  React.RefObject<HTMLDivElement | null>,
  number[][],
  number,
  (p: number) => void,
  'idle' | 'measure' | 'done',
] {
  const host = useRef<HTMLDivElement | null>(null)
  const seen = useRef<number[]>([])
  const total = atoms.length
  const sig = atoms.map((a) => a.key).join('\u0000')
  /*  'idle' = 아무것도 안 그린다(서버 판) · 'measure' = 전부 그려 잰다(안 칠해진다)
      · 'done' = 그 쪽만 그린다. */
  const [phase, setPhase] = useState<'idle' | 'measure' | 'done'>('idle')
  /*  ★ 쪽 목록에는 **어느 덩이 목록의 것인지**를 같이 적는다. 탭을 바꾼 첫 판에는 새
      `atoms` 와 **옛 쪽 목록**이 한 판에 만나는데, 그대로 쓰면 없는 덩이를 집어 터진다
      (실측 2026-11-24: `Cannot read properties of undefined (reading 'key')`). */
  const [pages, setPages] = useState<{sig: string; v: number[][]}>({sig: '', v: []})
  const [page, setPage] = useState(0)

  useLayoutEffect(() => {
    seen.current = []
    setPages({sig: '', v: []})
    setPage(0)
    setPhase('idle')
  }, [sig])

  useLayoutEffect(() => {
    const body = document.querySelector(`[data-panel-id="${panelId}"] [data-panel-body]`)
    const el = host.current
    if (body == null || el == null || total === 0) return

    const plan = () => {
      const box = body.clientHeight
      const out: number[][] = []
      let cur: number[] = []
      let used = 0
      seen.current.forEach((h, idx) => {
        const next = used + (cur.length > 0 ? gap : 0) + h
        if (cur.length > 0 && next > box) {
          out.push(cur)
          cur = [idx]
          used = h
          return
        }
        cur.push(idx)
        used = next
      })
      if (cur.length > 0) out.push(cur)
      return out
    }

    const read = () => {
      const kids = [...el.children] as HTMLElement[]
      if (phase !== 'done') {
        //   재려면 **전부** 그려져 있어야 한다. 이 효과 안이라 그 판은 칠해지지 않는다.
        if (kids.length < total) {
          if (phase !== 'measure') setPhase('measure')
          return
        }
        seen.current = kids.map((k) => k.offsetHeight)
        setPages({sig, v: plan()})
        setPage(0)
        setPhase('done')
        return
      }
      //   그려진 덩이의 키가 **달라졌으면** 숨은 덩이의 키는 모른다 ⇒ 처음부터 다시 잰다.
      const idxs = pages.v[page] ?? []
      let moved = false
      kids.forEach((k, slot) => {
        const at = idxs[slot]
        if (at != null && seen.current[at] !== k.offsetHeight) {
          seen.current[at] = k.offsetHeight
          moved = true
        }
      })
      if (moved) {
        seen.current = []
        setPhase('measure')
        return
      }
      const next = plan()
      if (
        next.length !== pages.v.length ||
        next.some((p, k) => p.length !== pages.v[k]?.length)
      ) {
        setPages({sig, v: next})
        setPage(0)
      }
    }

    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    for (const k of [...el.children]) ro.observe(k)
    let alive = true
    void document.fonts.ready.then(() => {
      if (alive) read()
    })
    return () => {
      alive = false
      ro.disconnect()
    }
  }, [panelId, total, gap, phase, pages, page, sig])

  const shownPages = phase === 'done' && pages.sig === sig ? pages.v : []
  return [host, shownPages, page, setPage, phase]
}

/** 아이 사이 간격(px) — `VStack gap={2}` 과 `gap={3}` 의 실제 값. 재는 쪽과 그리는 쪽이
 *  같은 수를 봐야 한다. */
const GAP2 = 8
/*  ★ 글의 칸을 **문단 덩이**로 풀면 문단 사이가 절 사이 간격(12px)이 되어 높이가 분다 —
    실측 2026-11-24: Markets 가 368 → **468px** 가 되어 1920x911 에서 없던 쪽이 생겼다.
    절 **안**의 리듬(4px)으로 적는다. 절의 경계는 소제목이 짓는다. */
const GAP1 = 4

/** Markets 탭을 **둘로 가르는 자리**. 글의 제 차례에서 **국내 | 밤사이** 경계다.
 *  왜 가르나: 네 절을 한 탭에 쌓으면 1920x911 에서 444px 라 402px 상자를 **42px** 넘는다
 *  (실측 2026-11-24). 쪽 넘김이 생긴 뒤에도 **묶음의 뜻**이 다르므로 그대로 둔다. */
const DOMESTIC = new Set(['kr'])

/** 글의 칸을 **덩이**로 푼다 — 소제목 + 첫 문단이 한 덩이, 나머지 문단이 각각 한 덩이. */
function atomsOf(sections: readonly BriefSection[]): Atom[] {
  const out: Atom[] = []
  for (const x of sections) {
    const paras = [...(x.text ? [x.text] : []), ...x.items]
    /*  ★★★ **소제목이 칸 너비의 색 띠다** [OWNER 2026-11-25 #12 · 목업 `TODAY`].
        앞 판은 회색 글자 한 줄이라 본문과 **무게가 같았고**, 쪽이 넘어가면 어느 칸을
        읽고 있는지가 사라졌다.
        ★ 그다음 판은 **집 부품 `Badge`(알약)** 였다 — 「칠해진 소제목」이라는 일은 했지만
          **띠가 아니다**. 그 자리의 글은 「띠 모양이 필요하면 공유 부품 일이다
          (`docs/SHARED_QUEUE.md` #13)」로 끝났고, **그 공유 부품이 이제 있다**:
          `src/ui/shell/BandHead.tsx`(칸 너비 · 26px · 11/700 · 짙은 띠에는 역상 글자). [R-6]
        ⚠ 날 `style={{}}` 로 띠를 그리는 길은 `astryx-check` 의 `inline-style` 이 막고,
          막는 것이 맞다 — 부품 안의 **정적 StyleX 규칙** 한 자리로 간다. */
    const head = <BandHead key="h" label={x.title} />
    if (paras.length === 0) {
      out.push({key: `${x.id}:h`, node: head})
      continue
    }
    paras.forEach((p, k) => {
      out.push({
        key: `${x.id}:${k}`,
        node:
          k === 0 ? (
            <VStack gap={1}>
              {head}
              <Text>{p}</Text>
            </VStack>
          ) : (
            <Text>{p}</Text>
          ),
      })
    })
  }
  return out
}

/** 쪽 넘김 — 제목 줄의 **같은 자리**(`Panel actions`)에 선다. 한 쪽뿐이면 **안 그린다**. */
function Pager({
  pages,
  page,
  go,
}: {
  pages: number[][]
  page: number
  go: (p: number) => void
}) {
  if (pages.length <= 1) return null
  return (
    <HStack gap={1} vAlign="center" data-read-pager="">
      <IconButton
        size="sm"
        variant="ghost"
        icon={<Icon icon="chevronLeft" />}
        label="앞 쪽"
        tooltip="앞 쪽"
        isDisabled={page === 0}
        onClick={() => go(page - 1)}
      />
      <Text type="supporting" color="secondary" data-read-pagenum="">
        {`${page + 1}/${pages.length}`}
      </Text>
      <IconButton
        size="sm"
        variant="ghost"
        icon={<Icon icon="chevronRight" />}
        label="다음 쪽"
        tooltip="다음 쪽"
        isDisabled={page >= pages.length - 1}
        onClick={() => go(page + 1)}
      />
    </HStack>
  )
}

function Read({
  stories,
  sections,
}: {
  stories: readonly Story[]
  sections: readonly BriefSection[]
}) {
  /*  ★★★ **제목 줄 탭**이다 — 구르기를 없애려고. 실측 2026-11-24(1920x911):
       READ 의 글이 **845px** 인데 상자가 **402px** 라 443px 이 속구름 뒤에 있었다.
       · 폭으로는 못 푼다 — 창을 2200~3440 으로 넓혀도 글은 **805px 에서 바닥**이다.
       · 자리를 바꿔도 못 푼다 — RATES 의 긴 상자(636)는 **좁은 열**(374)이라 READ 가
         거기서 **1225px** 가 된다(넘침 589 > 443, 더 나쁘다).
       ⇒ 묶음 탭 + **쪽 넘김**. 글은 한 자도 안 자르고, 숨기지도 않는다. */
  const kr = sections.filter((x) => DOMESTIC.has(x.id))
  const abroad = sections.filter((x) => !DOMESTIC.has(x.id))
  const tabs = [
    ...(stories.length > 0 ? [{id: 'src', title: 'Articles'}] : []),
    ...(kr.length > 0 ? [{id: 'kr', title: '어제 국고'}] : []),
    ...(abroad.length > 0 ? [{id: 'mkt', title: 'Markets'}] : []),
  ]
  const [tab, setTab] = useState(tabs[0]?.id ?? 'src')
  const live = tabs.some((t) => t.id === tab) ? tab : (tabs[0]?.id ?? 'src')

  const atoms = useMemo<Atom[]>(() => {
    if (live === 'src') {
      return stories.map((x) => ({
        key: `s:${x.url || x.title}`,
        node: (
          <VStack gap={0}>
            <Text type="supporting" color="secondary">
              {x.head || '출처 미상'}
            </Text>
            {/*  ★ 링크가 없는 줄은 **보통 글자**다 — 눌리게 생겼는데 안 눌리면 고장이다. */}
            {x.url ? (
              <Link href={x.url} target="_blank" rel="noreferrer" color="primary">
                {x.title}
              </Link>
            ) : (
              <Text>{x.title}</Text>
            )}
          </VStack>
        ),
      }))
    }
    return atomsOf(live === 'kr' ? kr : abroad)
  }, [live, stories, kr, abroad])

  const gap = live === 'src' ? GAP2 : GAP1
  const [host, pages, page, go, phase] = useFitPages('today.read', atoms, gap)
  /*  'idle' 은 **빈 판**이다(서버가 그린 판 — 넘침 0) · 'measure' 는 전부 그려
      재는 판이고 `useLayoutEffect` 안이라 **칠해지지 않는다** · 'done' 이 그 쪽. */
  const drawn =
    phase === 'idle' ? [] : phase === 'measure'
      ? atoms.map((_, k) => k)
      : (pages[page] ?? [])
  //  띠 — 서명이 어긋난 한 판에도 없는 덩이를 안 집는다.
  const safe = drawn.filter((k) => k < atoms.length)

  return (
    <Panel
      id="today.read"
      title="READ"
      info="그날 글이 읽은 기사와, 글의 칸별 본문. 상자에 통째로 드는 만큼씩 쪽으로 표시된다. 자르지도 숨기지도 않는다. 링크가 없는 기사는 매체가 링크를 안 준 것이다."
      status={stories.length > 0 || sections.length > 0 ? 'live' : 'empty'}
      actions={
        <HStack gap={2} vAlign="center">
          {tabs.length > 1 ? (
            <SegmentedControl
              size="sm"
              value={live}
              onChange={(v: string) => setTab(v)}
              label="READ 묶음"
            >
              {tabs.map((t) => (
                <SegmentedControlItem key={t.id} value={t.id} label={t.title} />
              ))}
            </SegmentedControl>
          ) : null}
          <Pager pages={pages} page={page} go={go} />
        </HStack>
      }
      fill
    >
      <VStack
        gap={live === 'src' ? 2 : 1}
        data-read-section={live}
        data-read-page={pages.length > 0 ? `${page + 1}/${pages.length}` : undefined}
        data-read-total={atoms.length}
        ref={host}
      >
        {safe.map((k) => (
          <VStack key={atoms[k].key} gap={0} data-read-item={atoms[k].key}>
            {atoms[k].node}
          </VStack>
        ))}
      </VStack>
    </Panel>
  )
}

/* ── LOOKING AHEAD — 일정 탭과 **같은 자료** ────────────────────────────── */
/** 한 줄에 몇 건까지 적나 — 넘는 건 **수로** 적는다.
 *  ★ 둘이다 — 이 패널은 안 구르고(캐논) 1440x810 에서 왼 열이 그만큼밖에 못 준다(실측). */
const AHEAD_MAX = 2

function Ahead({lines, isLatest}: {lines: readonly AheadLine[]; isLatest: boolean}) {
  return (
    <Panel
      id="today.ahead"
      title="LOOKING AHEAD"
      info="일정 탭(캘린더 › 이번 주)과 같은 자료를 지난다. 지표·국고 입찰·정책 회의. '휴장' 줄은 그쪽에 공휴일이 꿰이면 같이 표시된다."
      status={lines.length > 0 ? 'live' : 'empty'}
    >
      {lines.length === 0 ? (
        <Text type="supporting" color="secondary">
          {isLatest ? '이번 주 일정을 못 받았다' : '지난 날 글에는 앞일을 안 붙인다'}
        </Text>
      ) : (
        <VStack gap={1}>
          {lines.map((l) => {
            const shown = l.items.slice(0, AHEAD_MAX)
            const more = l.items.length - shown.length
            return (
              <HStack key={l.id} gap={2} vAlign="start">
                {/*  ★ 이름 칸에 폭을 준다 — 안 주면 「오늘」이 **세로로** 접힌다(실측).
                     44 → 64 [2026-11-25]: 이름이 「11-26 목」이 됐다(앞 판은 「오늘」·「이번 주」). */}
                <VStack width={64}>
                  <Text type="supporting" color="secondary">
                    {l.label}
                  </Text>
                </VStack>
                <StackItem size="fill">
                  <Text>
                    {l.items.length === 0
                      ? '없음'
                      : `${shown.join(' · ')}${more > 0 ? ` 외 ${more}건` : ''}`}
                  </Text>
                </StackItem>
              </HStack>
            )
          })}
        </VStack>
      )}
    </Panel>
  )
}

/* ── 옛 글 — **쪼개지 않는다.** 나간 그대로의 HTML 을 같은 틀 안에 싣는다 ── */
function Legacy({html}: {html: string}) {
  return (
    /*  `Panel fill` 이 **구르는 몸통**을 준다 — 옛 글은 길고 쪽은 안 구른다. */
    <Panel
      id="today.legacy"
      title="그날 나간 글"
      info="텔레그램으로 나간 그대로의 HTML 이다. 쪼개서 다시 조판하면 그날 글이 아니게 된다."
      status="live"
      fill
    >
      <VStack gap={2}>
        {/*  astryx-ok: 보낸 그대로의 HTML — 쪼개서 다시 조판하면 그날 글이 아니게 된다.
             ★★ 날 HTML 을 그대로 꽂지 않는다 — **`telegramToWeb` 의 허용목록**을 지난 것만
             넣는다. 글자는 우리 파이프라인이 지었지만 **안의 문장은 모델이 바깥 뉴스를 읽고
             쓴 것**이라 「우리 것이라 안전하다」로 판정하지 않는다. */}
        <div
          // biome-ignore lint/security/noDangerouslySetInnerHtml: `lib/telegramHtml` 의 허용목록을 지난 것만
          dangerouslySetInnerHTML={{__html: telegramToWeb(html)}}
        />
      </VStack>
    </Panel>
  )
}
