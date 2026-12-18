'use client'

import * as stylex from '@stylexjs/stylex'
import {ClickableCard} from '@astryxdesign/core/ClickableCard'
import {Grid} from '@astryxdesign/core/Grid'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import type {Good} from '@/lib/format'
import {ToneNum} from './_Tone'
import {useBodyHeight, useShrinkToFit} from './_FitRows'

/* **주간 날 칸 달력 — 세 탭이 쓰는 단 하나의 부품.**
 *
 * [OWNER 2026-12-02] 「Build ONE calendar component used by all three tabs … rows
 * 이번 주, columns 월~금, date top-left, the same today-highlight on all three.
 * One compact single-line item row everywhere: `time | name | value` with the value
 * right-aligned … One importance marker on the item, with a tooltip — it replaces both
 * the 보통/민감 header text and the black top borders … Cell height sized to content …
 * Overflow: show the most important items first plus "+n" with a tooltip. ⛔ No scroll.」
 *
 * ★★★ **왜 이 파일이 생겼나.** 같은 「주간 날 칸 달력」 어법이 **두 부품**으로 서 있었다:
 *   · `cal/events/_Week.tsx::DayColumn`·`GridRow` — 한 주 × 닷새 · 머리에 「보통/민감」
 *     낱말과 민감한 날의 **위 테두리** · 칸이 **구르고** 넘치면 뜨는 창
 *   · `cal/_CardCal.tsx` — 두 주 × 닷새 · 날 칸이 `height:100%` 짜리 **회색 블록** ·
 *     카드가 **왼쪽 4px 띠 + 두 줄** · 넘치면 말풍선
 *   목업 셋(`CAL_Week`·`CAL_Mof`·`CAL_Bok`)이 **한 어법**인데 코드가 둘이었다 ⇒ 같은
 *   것을 두 자리에 적었으므로 한 자리는 반드시 낡는다. 그 둘을 **여기 하나로** 접었다.
 *   (브리프 §3.6 의 「공유 조각을 고치지 않는다」에 대한 **적힌 예외** — 이 부품은
 *    달력 절 폴더에 두고 이 레인이 짓는다.)
 *
 * ── 줄 하나 ─────────────────────────────────────────────────────────────────
 *   `시각 ‖ 표식 ‖ 이름 ……………… 값`   ← 값은 **오른끝 맞춤** · **한 줄**
 *   둘째 줄은 **이미 쓰던 자리만** 선다(입찰의 응찰배수 · 결과). 새로 만들지 않는다.
 *
 * ★★★ **표식 칸은 하나이고 「원천에 있는 것」을 적는다.** 지표는 중요도 **상·중·하**
 *   (`EconCard.importance` 1~3), 운영은 유동성 방향 **흡수·공급·중립**. 운영에 중요도
 *   칸이 **원천에 없으므로** 지어내지 않는다 — 목업 둘도 각자 그 자리에 그 낱말을 뒀다
 *   (`CAL_Week` 「상/중/하」 · `CAL_Bok`·`CAL_Mof` 「흡수/공급」). 뜻은 **낱말**이 지고
 *   색은 거들기만 한다(`OWNER_RULES` §1 「색칩 하나로 뜻을 지지 않는다」).
 * ⛔ **탭마다 다른 띠를 쓰지 않는다** [OWNER 2026-12-02 「No tab-specific bars」]. 앞 판은
 *   같은 자리의 왼쪽 띠가 `cal/events` 에서는 「같은 시각 묶음」, `cal/moef` 에서는
 *   「유동성 방향」이었다 — 한 꾸밈이 두 뜻을 지면 둘 다 안 읽힌다.
 *
 * ★★★ **색은 `ToneNum` 하나를 지난다** — **글자색**으로 들어간다(`toneColor`).
 *   ⚠ 2026-11-30~12-02 에는 바탕 틴트(`data-tint`)였다. [OWNER 2026-12-02 1.1] 가
 *     `OWNER_RULES` §2.1 로 되돌렸다 — 틴트는 **열지도 칸에만** 남는다.
 *   유리=초록 · 불리=빨강 판정은 `lib/format.ts::toneOf` 가 하고 **이 파일은 안 한다**
 *   (극성을 손으로 못박아 공급이 빨갛게 섰던 사고가 2026-12-01 에 있었다 — 「칠한 점
 *   수로는 영원히 안 잡힌다, 점은 칠해져 있었다, 틀린 자리에」). 같은 수가 칸과
 *   **「+n」 말풍선**에서 같은 글자로 서게 하려고 둘 다 `item.value` 를 쓴다.
 *
 * ── 키 ──────────────────────────────────────────────────────────────────────
 * ★ **날 칸은 제 내용만큼만 높다** [OWNER 2026-12-02 「Cell height sized to content」] —
 *   앞 판은 `height="100%"` 라 **카드 0 개인 날도** 회색 블록으로 제 몫을 다 먹었다
 *   (기재부는 앞날 입찰이 `forward` 1줄이라 열 칸 중 대부분이 그랬다).
 * ★ 넘치면 **「+n」 한 줄**이고 말풍선이 그 이름과 값을 적는다. ⛔ 구르지 않는다.
 *   한 칸에 몇 줄이 드는지는 **잰 몸통 키**에서 낸다(창이 둘이고 키가 다르다).
 */

/** 넘칠 때 **남기는 순서**와 표식을 같이 든 항목 하나. */
export type CalItem = {
  id: string
  /** KST 시각. 원천에 없으면 **빈 글자**(운영은 시각을 안 준다). */
  time: string
  /** 표식 — 지표는 `상·중·하`, 운영은 `흡수·공급·중립`. 원천에 없으면 빈 글자. */
  mark: string
  name: string
  /** 오른끝에 서는 값 글자. 못 잰 값은 `lib/calfmt::NA` 다 — 0 이 아니다. */
  value: string
  /** 색을 정하는 **수**. 없으면 색이 없다. */
  delta: number | null
  /** 그 수의 **어느 쪽이 원화 채권 롱에 좋은가**. 안 주면 색이 없다. */
  good?: Good
  /** 넘칠 때 큰 것이 **먼저** 남는다 — 지표는 중요도, 운영은 금액의 절댓값. */
  rank: number
  /**
   * 둘째 줄 — **이미 쓰던 자리만** 선다(입찰의 응찰배수·결과). 없으면 `null`.
   *
   * ⚠ 새 자리를 만들지 않는다 [OWNER 2026-12-02 「A secondary line only where one is
   *   already used」]. 운영 카드의 「흡수 2.4」 둘째 줄은 **표식 칸으로 올라갔다** ⇒
   *   그 탭에서는 `null` 이다.
   */
  sub: {name: string; value: string; delta: number | null; good?: Good} | null
  /** 누르면 그 계열의 **과거 이력**이 선다. `null` 이면 안 눌린다(연설·운영). */
  seriesKey: string | null
  /** 흐리게 — **못 잰 값**(공고 전)과 가정값. 좋/나쁨 색을 쓰지 않는다. */
  isMuted: boolean
  /** 이미 치러진 회차 — 무게만 줄인다(색은 그대로, 끝난 것도 사실이다). */
  done?: boolean
  /** 말풍선 — **모든 줄에 있다** [`OWNER_RULES` §1]. 표식의 뜻도 여기 적는다. */
  tip: string
}

export type CalDay = {
  date: string
  /** `11-24` — 날 칸의 **왼쪽 위**. */
  md: string
  /** 오늘인가 — **세 탭이 같은 강조**를 쓴다. */
  isToday: boolean
  items: CalItem[]
}

export type CalWeek = {
  /** `이번 주` — 줄 이름표. **줄이 하나면 안 그린다**(아래 `LABEL_W` 의 ★). */
  rel: string
  days: CalDay[]
}

/** 요일 머리 — 월~금 닷새다. 국고·한은 운영과 국내 지표가 평일에만 선다. */
const DOW = ['월', '화', '수', '목', '금'] as const

/**
 * 줄 이름표 칸의 폭 — 목업의 그 수(`64px`).
 *
 * ★★★ **줄이 하나면 이 칸을 안 세운다** [OWNER 2026-12-02 3.1] 「Drop the row-label
 *   column if it is the only row.」 — 「이번 주」 한 줄짜리 격자에서 그 낱말은 **격자가
 *   이미 말하는 것**을 한 번 더 적는 것이고, 64px 은 날 칸 다섯이 나눠 갖는 편이 낫다
 *   (`OWNER_RULES` §1 「빈 자리를 낭비하지 않는다」).
 * ⚠ 자료 꼴은 그대로 `CalWeek[]` 다 — 줄이 둘로 돌아오면 이름표도 같이 돌아온다.
 */
const LABEL_W = 64
/** 시각 칸 · 표식 칸 — 글자에 맞춘 고정폭이라 줄끼리 세로로 선다. */
const TIME_W = 40
const MARK_W = 26
/**
 * 한 줄의 키(px).
 *
 * ★★★ **18 이 아니라 22 다 — 재서 고쳤다**(2026-12-02 브라우저 실측). 18 로 셈했더니
 *   `cal.moef.ops` 몸통이 **88px**, `cal.bok.ops` 가 **48px** 구르고 있었다
 *   (`tools/check_cal_tabs.py` 가 두 창에서 다 잡았다 — 구를 수 있는 판은 없다).
 *   유도: 한국은행 판이 몸통 180 에 내용 228 이었고 하루 **셋**이 섰다 ⇒
 *   `228 = 요일머리 + 틈 둘 + 2 x (여백 16 + 날짜줄 + 3 x 줄)` ⇒ 줄 ≈ 날짜줄 ≈ **22**.
 * ⚠ 「17~18」은 **옛 격자의 글자 키**를 적어 둔 수였다(`_Week.tsx` 의 그 주석). 줄이
 *   `HStack` 안에 서면 그만큼이 아니다 — 글자 키가 아니라 **줄 상자**를 재야 한다.
 */
const ITEM_H = 22
/** 날 칸의 테 — 위아래 여백(`--spacing-2` x 2 = 16) + **날짜 줄 22**. */
const CELL_CHROME = 38
/** 요일 머리 줄. */
const DOW_H = 22
/** 격자의 틈 — `gap={1}` = 4px. 요일 머리 아래와 주 사이에 **둘** 든다. */
const GAP = 4
/** 물이 들기 전에 쓰는 수 — **작은 창에서도 안 넘치는 쪽**이다. */
const SSR_PER_DAY = 3

/**
 * 이 달력이 **제 내용을 다 세우려면** 몸통이 얼마나 필요한가(px).
 *
 * ★★★ **부르는 쪽이 판 키를 여기서 받는다** [OWNER 2026-12-02 「Cell height sized to
 *   content, so empty cells are not big gray blocks and the reclaimed space returns to
 *   the panels below」]. 목업의 비(430:353)로 키를 박으면 내용이 적은 주에 **위가 비고
 *   아래가 모자란다** — `OWNER_RULES` §1 「빈 자리를 낭비하지 않는다」를 어기는 쪽이
 *   그 비다(`events/_Week.tsx` 의 같은 자리에 재 본 수가 적혀 있다).
 * ⚠ 산수를 **여기** 둔다 — 세 탭이 같은 수를 제각기 적으면 한 자리는 반드시 낡는다.
 */
export function weekCalNeed(weeks: readonly CalWeek[]): number {
  /*  ★ **주마다 따로 센다** — 한 주의 가장 붐비는 날로 두 줄을 다 재면, 한쪽 주가 한산할
      때 그만큼이 **판 바닥에 빈자리로** 남는다(실측 2026-12-02: `cal.bok.ops` 빈자리 92).
      `OWNER_RULES` §1 「빈 자리를 낭비하지 않는다」. */
  const perWeekRows = weeks.map((w) =>
    w.days.reduce((m, d) => Math.max(m, d.items.length), 0),
  )
  /*  ★ **한 줄을 더 받는다**(`+ ITEM_H`). 이 자와 `maxPerDay` 는 같은 상수를 쓰므로
      딱 맞게 주면 **반올림 한 번에 넘친다** — 그러면 판이 구르고(조용한 잘림보다는
      낫지만 금지다) 「+n」도 안 뜬다. 한 줄 여유를 주면 `maxPerDay` 가 필요한 수보다
      하나 크게 나와 **넘침이 구조적으로 못 생긴다**. */
  const rows = perWeekRows.reduce((n, m) => n + CELL_CHROME + m * ITEM_H, DOW_H + 2 * GAP)
  return rows + ITEM_H
}

const s = stylex.create({
  cell: {
    backgroundColor: 'var(--color-background-muted)',
    /*  ⚠ **`--border-radius-md` 는 없는 토큰이다** — 실측 2026-12-02: 깔린 CSS 변수
        537개 가운데 그 이름이 없고, Astryx 의 진짜 램프는 `--radius-{none,inner,element,
        container,full}` 다(4 · 8 · 12px). `_CardCal.tsx` 에서 그대로 베껴 왔는데 **거기서도
        안 먹고 있었다**(없는 var 는 선언을 무효로 만든다 — 모서리가 각이었다).
        같은 덫이 같은 파일 머리말에 `--color-background` 로 적혀 있다. */
    borderRadius: 'var(--radius-container)',
    padding: 'var(--spacing-2)',
  },
  /*  ★★★ **오늘 강조 — 세 탭이 같은 것을 쓴다** [OWNER 2026-12-02]. 테두리로 그리지
      않는다: `cal/events/_Week.tsx` 가 실측으로 적어 둔 대로 `.astryx-stack` 이 테두리를
      먼저 0 으로 깔아 StyleX 가 밀린다 ⇒ **바탕**으로 그리고(그 자리에서 멀쩡히 먹는다)
      날짜 글자를 강조색으로 두고 「오늘」을 **낱말로** 적는다. 신호가 셋이라 하나가 밀려도
      안 사라진다.
      ⚠⚠ 첫 판은 `--color-background-selected` 를 썼는데 **없는 토큰**이었다(실측: 깔린
        변수 537개에 그 이름이 없다) ⇒ 강조가 **조용히 사라졌을** 것이다. 진짜 이름은
        `--color-accent-muted` 이고 `_Tone.tsx` 의 `--color-{success,error}-muted` 와 같은
        갈래다. 이 덫을 세는 자를 `guards/cal-one-calendar.test.ts` 에 붙였다. */
  today: {backgroundColor: 'var(--color-accent-muted)'},
  done: {opacity: 0.7},
})

/**
 * 세 탭의 주간 달력.
 *
 * @param panelId 이 달력이 든 판의 `data-panel-id` — **몸통 키를 재는 열쇠**다.
 */
export function WeekCal({
  weeks,
  panelId,
  picked,
  onPick,
}: {
  weeks: readonly CalWeek[]
  panelId: string
  /** 지금 고른 계열 — 누른 줄이 강조된다. 고르개가 없는 탭은 안 준다. */
  picked?: string | null
  onPick?: (id: string) => void
}) {
  /*  ★ 한 칸에 드는 줄 수를 **잰 몸통 키**에서 낸다 — 서버는 창 크기를 모른다.
      몸통 − 요일 머리를 주 둘로 나누고, 칸 테를 뺀 나머지를 줄 키로 나눈다. */
  const bodyH = useBodyHeight(panelId)
  //   ★ 요일 머리와 **틈 둘**을 먼저 뺀다 — 앞 판은 틈을 안 뺐고 그만큼 넘쳤다.
  const perWeek =
    bodyH > 0 ? (bodyH - DOW_H - 2 * GAP) / Math.max(1, weeks.length) : 0
  /*  shortcut: 줄 키를 **한 줄**로 셈한다 — 이름이 접히면 그 줄은 36px 이라 셈이 모자란다.
      묶는 창(1920)에서 날 칸이 ≈350px 이고 이름 칸이 ≈215px 라 실측 자료의 가장 긴 이름
      (`ISM Manufacturing Prices` ≈150px)이 **접히지 않는다** ⇒ 지금은 안 샌다. 접힘이
      생기면(지표 이름이 길어지거나 창이 좁아지면) 판 몸통이 `dy > 0` 으로 구르고
      `tools/check_cal_tabs.py` 가 **그것을 잡는다** — 그때 두 패스로 재는 쪽으로 올린다. */
  const base =
    perWeek > 0 ? Math.max(1, Math.floor((perWeek - CELL_CHROME) / ITEM_H)) : SSR_PER_DAY
  /*  ★★★ **그래도 넘치면 줄인다.** 위 산수는 **모든 줄이 한 줄**이라고 본다 — 이름이
      접히면 그 줄만 키가 두 배라 가정이 깨진다. 시각 칸을 걷어 접힘을 줄였지만(위 ★★★)
      이름이 더 길어지면 다시 나므로, 넘친 만큼 **되먹임으로** 줄인다. 그래야 「판은 안
      구른다」가 **자료와 무관하게** 참이 된다. */
  const shrink = useShrinkToFit(panelId, `${bodyH}|${weeks.length}|${base}`)
  const maxPerDay = Math.max(1, base - shrink)

  /*  ★★★ **시각 칸은 쓸 때만 선다** — 운영 탭(기재부·한국은행)은 원천이 시각을 **안 준다**
   *   ⇒ 그 40px 이 통째로 빈다. 그리고 그 두 탭의 달력은 **1051px 판** 안이라 날 칸이
   *   ≈190px 뿐이다(경제지표는 1872px 판이라 ≈350px) — 실측 2026-12-02 의 나란히 스샷에서
   *   「국고 2년물 입찰」이 **두 줄로 접혔다**. 접힌 줄은 키가 두 배라 `weekCalNeed` 의
   *   셈을 무너뜨리고 판이 구른다.
   *  ⇒ 한 항목도 시각을 안 가진 달력에서는 그 칸을 **안 세운다**. 말줄임이 아니라
   *    **안 쓰는 칸을 걷는 것**이고, 되찾은 40px 이 이름 칸으로 간다. */
  const hasTime = weeks.some((w) => w.days.some((d) => d.items.some((x) => x.time !== '')))

  if (weeks.length === 0) return null
  //   ★ 줄이 하나면 **이름표 칸을 안 세운다**(`LABEL_W` 의 ★★★). 머리의 빈 칸도 같이 뺀다.
  const hasLabel = weeks.length > 1
  return (
    <VStack gap={1}>
      {/*  요일 머리 — 이름표 칸이 설 때만 그만큼 비우고 다섯을 센다. */}
      <HStack gap={1}>
        {hasLabel ? (
          <StackItem>
            <VStack width={LABEL_W} />
          </StackItem>
        ) : null}
        <StackItem size="fill">
          <Grid columns={DOW.length} gap={1}>
            {DOW.map((d) => (
              <Text key={d} type="supporting" color="secondary">
                {d}
              </Text>
            ))}
          </Grid>
        </StackItem>
      </HStack>
      {weeks.map((w) => (
        <HStack key={w.rel} gap={1} vAlign="stretch">
          {hasLabel ? (
            <StackItem>
              <VStack width={LABEL_W}>
                <Text>{w.rel}</Text>
              </VStack>
            </StackItem>
          ) : null}
          <StackItem size="fill">
            <Grid columns={DOW.length} gap={1}>
              {w.days.map((d) => (
                <DayCell
                  key={d.date}
                  day={d}
                  max={maxPerDay}
                  hasTime={hasTime}
                  picked={picked ?? null}
                  onPick={onPick}
                />
              ))}
            </Grid>
          </StackItem>
        </HStack>
      ))}
    </VStack>
  )
}

/** 넘칠 때 **남기는 차례** — 중요한 것이 먼저, 같으면 이른 시각이 먼저. */
function byImportance(a: CalItem, b: CalItem): number {
  return b.rank - a.rank || a.time.localeCompare(b.time)
}

function DayCell({
  day,
  max,
  hasTime,
  picked,
  onPick,
}: {
  day: CalDay
  max: number
  /** 이 달력에 시각을 가진 항목이 하나라도 있나 — 없으면 시각 칸을 **안 세운다**. */
  hasTime: boolean
  picked: string | null
  onPick?: (id: string) => void
}) {
  /*  ★ **중요한 것이 먼저 남는다** [OWNER 2026-12-02 「show the most important items
      first」]. 보이는 차례는 그대로 **시각 순**이어야 달력으로 읽히므로, 자르는 것만
      중요도로 하고 **세우는 것은 시각 순**으로 되돌린다. */
  const keep = [...day.items].sort(byImportance).slice(0, max)
  const keepIds = new Set(keep.map((x) => x.id))
  const shown = day.items.filter((x) => keepIds.has(x.id))
  const rest = day.items.filter((x) => !keepIds.has(x.id)).sort(byImportance)
  return (
    <VStack gap={0} xstyle={[s.cell, day.isToday ? s.today : null]}>
      <HStack gap={1} vAlign="center">
        <StackItem>
          <Text type="supporting" color={day.isToday ? 'accent' : 'secondary'}>
            {day.md}
          </Text>
        </StackItem>
        {day.isToday ? (
          <StackItem>
            <Tooltip content={`오늘 - ${day.date}`}>
              <Text type="supporting" color="accent">
                오늘
              </Text>
            </Tooltip>
          </StackItem>
        ) : null}
      </HStack>
      {shown.map((it) => (
        <ItemRow key={it.id} item={it} hasTime={hasTime} picked={picked} onPick={onPick} />
      ))}
      {rest.length === 0 ? null : (
        /*  ★ 조용히 자르지 않는다 — 수를 적고 말풍선이 **이름과 값**을 댄다. 값 글자는
            줄에 선 것과 **같은 `item.value`** 다(두 자리가 갈리면 같은 수가 두 꼴로 선다 —
            2026-12-01 에 「N more」 창과 칸의 극성이 갈린 그 사고다). */
        <Tooltip
          content={`${day.md} 남은 ${rest.length}건 - ${rest
            .map((x) => `${x.name} ${x.value}`)
            .join(' - ')}`}
        >
          <Text type="supporting" color="secondary">
            {`+${rest.length}`}
          </Text>
        </Tooltip>
      )}
    </VStack>
  )
}

/** 한 줄 — `시각 ‖ 표식 ‖ 이름 … 값`. **말풍선이 모든 줄에 붙는다**. */
function ItemRow({
  item: it,
  hasTime,
  picked,
  onPick,
}: {
  item: CalItem
  hasTime: boolean
  picked: string | null
  onPick?: (id: string) => void
}) {
  /*  ★★★ **이름은 접는다 — 말줄임이 아니다**(`CLAUDE.md` 「말줄임 금지」). 날 칸이
      좁아 긴 이름은 접힐 수밖에 없고, 접히면 그 줄만 두 줄이 된다 — 그 몫은 「+n」이
      받는다(잘림이 아니라 수로 센다). */
  /*  ⛔ **굵게 하지 않는다.** 첫 판은 `weight={it.rank >= 3 ? 'bold' : …}` 였는데
      `rank` 의 자가 탭마다 다르다 — 지표는 **중요도 1~3** 이고 운영은 **억원**이다
      ⇒ 운영 탭에서는 `rank >= 3` 이 **거의 모든 줄에 참**이라 한 칸이 통째로 굵어졌다.
      `rank` 는 **넘칠 때 남기는 순서**일 뿐이고 꾸밈의 자가 아니다. 중요도는 **표식
      낱말**이 진다(목업 `CAL_Week` 도 굵게 하지 않고 상/중/하 글자로 적는다). */
  const name = (
    <Text
      type="supporting"
      color={
        it.isMuted
          ? 'secondary'
          : it.seriesKey != null && it.seriesKey === picked
            ? 'accent'
            : undefined
      }
    >
      {it.name}
    </Text>
  )
  return (
    <Tooltip content={it.tip}>
      <VStack gap={0} xstyle={it.done === true ? s.done : null} data-cal-row>
        <HStack gap={1} vAlign="center">
          {hasTime ? (
            <StackItem>
              <VStack width={TIME_W}>
                <Text type="supporting" color="secondary" hasTabularNumbers textWrap="nowrap">
                  {it.time}
                </Text>
              </VStack>
            </StackItem>
          ) : null}
          <StackItem>
            {/*  ★ 표식 **하나** — 중요도(지표)이거나 유동성 방향(운영)이다. 뜻은 낱말이
                 지고 말풍선이 그 자를 적는다. 색을 안 입힌다(중요도는 방향이 없는 양이다). */}
            <VStack width={MARK_W}>
              <Text type="supporting" color="secondary" textWrap="nowrap">
                {it.mark}
              </Text>
            </VStack>
          </StackItem>
          <StackItem size="fill">
            {it.seriesKey == null || onPick == null ? (
              name
            ) : (
              /*  누르면 **그 계열의 과거 이력**이 아래 판에 선다 [OWNER 2026-11-04].
                  알약을 안 씌운다(투명) — 단추로 두면 줄 키가 25 로 올라 칸에 반밖에 안 든다. */
              <ClickableCard
                label={`${it.name} 과거 발표 보기`}
                onClick={() => onPick(it.seriesKey as string)}
                padding={0}
                variant="transparent"
              >
                {name}
              </ClickableCard>
            )}
          </StackItem>
          <StackItem>
            <ToneNum value={it.delta} good={it.good} text={it.value} isMuted={it.isMuted} />
          </StackItem>
        </HStack>
        {it.sub == null ? null : (
          /*  둘째 줄 — **이미 쓰던 자리만**(응찰배수·결과). 시각·표식 칸만큼 들여 쓴다. */
          <HStack gap={1} vAlign="center">
            <StackItem>
              <VStack width={(hasTime ? TIME_W + 4 : 0) + MARK_W} />
            </StackItem>
            <StackItem size="fill">
              <Text type="supporting" color="secondary">
                {it.sub.name}
              </Text>
            </StackItem>
            <StackItem>
              <ToneNum value={it.sub.delta} good={it.sub.good} text={it.sub.value} />
            </StackItem>
          </HStack>
        )}
      </VStack>
    </Tooltip>
  )
}
