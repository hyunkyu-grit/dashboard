'use client'

import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {Selector} from '@astryxdesign/core/Selector'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import type {ReactFit} from '@/lib/data'
import {Panel} from '@/src/ui/shell/Panel'
import {PANEL_CHROME, TABLE_HEAD, TABLE_ROW, useFitRows, useUsableHeight} from '../_FitRows'
import {fitCaption} from '../_Scatter'
import {ReactDots} from '../_ReactDots'
import {Releases} from '../_Releases'
import type {ReactBucket, ReleaseRow} from '../_buckets'
import {FullSheet} from '../_Sheet'
import {MoreButton} from '../_More'
import {WeekCal, weekCalNeed, type CalWeek} from '../_WeekCal'

/* 캘린더 › **경제지표** — 주 달력이 먼저이고 가장 크다. 그 아래가 **지난 발표**와 **반응**이다.
 *
 * ★★★ **2026-12-02 — 격자를 제 손으로 안 짓는다.** 이 파일의 `DayColumn`·`GridRow` 가
 *   `cal/_CardCal.tsx` 와 **같은 어법을 두 번** 적고 있었다(한 주 ↔ 두 주 · 머리 낱말 ↔
 *   왼쪽 띠 · 구르기 ↔ 말풍선). 둘을 **`cal/_WeekCal.tsx` 하나**로 접었다
 *   [OWNER 2026-12-02 「Build ONE calendar component used by all three tabs」].
 *   같이 사라진 것: 「보통/민감」 머리 낱말과 민감한 날의 **위 테두리**(둘 다 중요도를
 *   **날**에 매긴 자였고, 이제 표식이 **항목**에 붙는다) · 날 칸의 **구르기**
 *   ([OWNER 2026-11-24] 「No panel may scroll inside」와 어긋나 있었다) · 날 칸의 뜨는 창
 *   (넘침은 **「+n」 + 말풍선**이 센다).
 * ★ **한은 운영과 국고 입찰이 이 격자에서 빠졌다** — MECE. 주인은 `cal/bok`·`cal/moef` 다
 *   (까닭은 `page.tsx` 의 ★★★).
 *
 * [OWNER 2026-11-23] 「Remove the top strip … Put the week calendar first, full width,
 * five day columns, about 268px tall at 1440x810 … Below it: the 해외 지표 table on the
 * left and the surprise-reaction scatter on the right」.
 *
 * ★★★ **2026-12-01 에 아래 두 판이 승인 목업으로 되돌아갔다** [OWNER 2026-12-01 11:10 ·
 *   `OWNER_RULES` §7.1]. 위의 11-23 글은 **기록**이고 지금 유효한 것은 이것이다:
 *     · 왼쪽 **1068px** — 「{지표} - Past Releases」 **쪼갠 판**(막대 579 + 여섯 열 표).
 *       있던 「Overseas Data」(이번 주 지표 목록 표)는 **없어졌다** — 그 목록은 주 달력이
 *       이미 그려서 한 화면에 같은 자료가 두 판에 섰다(MECE · `OWNER_RULES` §1).
 *     · 오른쪽 **791px** — 「Surprise Reaction - {대상}」 **점 플롯**(목업이 `aria-label
 *       ="dot plot"` 을 제 손으로 달았다 — 사이트의 **점 그림 본보기**다). 손으로 그린
 *       회귀 산점(`_Scatter.tsx`)이 그 자리에 있었다.
 *   ⚠ **폭 둘이 거꾸로였다**(676 ↔ 1188). 목업이 1068/791 이고 그 수가 배치를 정한다.
 *   ★ 고르개는 **주 달력의 줄**이다(목업 머리글 「일정을 누르면 왼쪽 아래에 과거 추이」) —
 *     그 길이 이미 있었으므로 목록 표를 걷어도 고르는 길이 안 사라진다.
 *
 * ── 뺀 셋 ────────────────────────────────────────────────────────────────────
 * 「이번 주 국고채 입찰」·「한은 흡수 잔액」·「요일 민감도」 세 판이 **없어졌다.** 셋 다
 * 같은 사실을 격자 옆에서 한 번 더 적고 있었다:
 *   · 입찰 요약 → 격자의 **입찰 줄**이 테너·물량·응찰을 그 날짜 칸에서 적는다
 *   · 흡수 잔액 → **한국은행 탭**의 「잔액과 순변화」가 주인이다(한 수 한 주인)
 *   · 요일 민감도 → 격자 **열 머리의 농도와 낱말**이 그것이다(띠가 같은 말을 두 번 했다)
 * ★ 뺀 만큼이 격자로 갔다 — 칸이 92px 에서 268px 로 커져 수요일 여섯 줄이 **다 선다**
 *   (앞 판은 넉 줄에서 끊고 「외 3건」을 적었다).
 *
 * ── 치수 ────────────────────────────────────────────────────────────────────
 * 실측 2026-11-24: 쓸 수 있는 높이가 **창 − 157** 이다(보드 위 133 · 아래 여백 24) ⇒
 * 1920×911 에서 **754**, 1440×810 에서 **653**.
 *
 * ★★★ **아래가 제 내용만큼 먼저 가져가고 격자가 나머지를 받는다** [OWNER 2026-11-24].
 *   앞 판은 아래를 340 으로 못박아 격자가 406 이 됐는데 그 안이 **174px 비었고**(이번 주
 *   사건이 적다) 지표는 그 대가로 여덟 줄만 섰다 — 자리가 거꾸로 갔다.
 *
 *     아래 = min(지표가 다 서는 높이, 쓸 수 있는 높이 − 8 − max(300, 격자가 필요한 높이))
 *     격자 = 나머지
 *
 *   ⇒ 1920×911: 아래 **384**(열 줄 다) · 격자 **362** · 1440×810: 아래 **345**(여덟 줄 +
 *     「2 more」) · 격자 **300**.
 * ★ 사건이 많은 주에는 `gridNeed` 가 300 을 넘어 **격자가 먼저** 받고 지표가 잘린다 —
 *   그때는 격자가 다시 가장 큰 판이 된다. 둘의 우선순위를 **자료가** 정한다.
 */
/** 격자에 **반드시** 남겨 주는 높이 [OWNER 2026-11-24 「at least 300 px」]. */
const GRID_MIN = 300
/*  ⛔ `CARD_CHROME`·`GRID_LINE` 은 **지웠다** — 같은 산수를 부품(`_WeekCal`)과 여기
    둘에 적고 있었고 실제로 **갈렸다**(줄 키 18 ↔ 잰 값 22). 이제 `weekCalNeed` 하나다. */
/** 「… - Past Releases」 판의 폭.
 *
 * ★★★ **목업의 수다** [OWNER 2026-12-01 09:00 「승인 목업이 배치를 정한다」] —
 *   `CAL_Week` 의 둘째 줄은 `grid-template-columns: 1068px 791px` 다.
 * ⚠ 이 수는 **1920 의 수**다(`OWNER_RULES` §0). 1440 에서는 왼쪽이 588 이 되지만 1440 은
 *   **참고 창**이고 오른쪽 판이 `fill` 이라 창이 줄면 같이 줄어든다. */
const ECON_W = 1068
/** 쪼갠 판의 **막대 쪽 폭** — 목업의 `579px`. */
export const RELEASE_CHART_W = 579

/** 반응 판이 재는 **대상** 하나. 묶음은 고르개의 구역이 된다. */
export type DrivenTarget = {id: string; group: string; label: string; unit: string}

/** 고를 수 있는 지표 하나 — 이름 · 표본 전부의 회귀 · 판정 글자(고정 어휘 셋). */
export type FitOption = {
  id: string
  label: string
  fit: ReactFit
  verdict: string | null
  /** 서프라이즈 구간 넷 — 점 플롯이 쓴다. 셈은 **서버**가 끝낸다(`_buckets.ts`). */
  buckets: ReactBucket[]
  /** 그 지표의 **지난 발표들** — 왼쪽 아래 판이 쓴다. */
  releases: ReleaseRow[]
}

export type WeekBoardProps = {
  /** 두 주 × 닷새 — **세 탭이 쓰는 한 부품**의 자료(`cal/_weeks.ts` 와 같은 꼴). */
  weeks: CalWeek[]
  /** 지표마다 **표본 전부**의 회귀 — 셈은 `lib/calreact::reactFit` 이 서버에서 끝냈다. */
  options: FitOption[]
  /** 고를 수 있는 대상 — 국고 아웃라이트 여덟 + 스프레드(200영업일 이상 찬 것만). */
  targets: DrivenTarget[]
  /** 지금 대상. **주소가 기억한다**(`?t=`) — 새로 고쳐도 자리를 안 잃는다. */
  picked: string
  gridSource: string
  econSource: string
  /** 컨센서스 원천 이름 — **ⓘ 가 든다**(출처 줄에 두면 머리가 두 줄이 된다 · B3). */
  econConsensus: string
}

/** 물이 들기 전 지표 표의 줄 수 — **1440×810 에서도 안 넘치는 수**다.
 *  몸통 340 − 54 − 머리 30 = 256 ⇒ 여덟 줄이 들어가지만, 작은 창에서 아래 줄이 더
 *  줄어들 수 있으므로 **여섯**에서 시작해 재고 늘린다.
 *  ⚠ 재는 자(`useFitRows`)가 **몸통을** 보므로 머리가 한 줄인지 두 줄인지가 그대로 줄
 *    수로 들어온다 — 2026-11-26 까지 출처 줄이 머리를 두 줄로 밀어 1920x911 에서도
 *    **여덟 줄**이었다(B3 가 그 글자를 ⓘ 로 옮겨 **열 줄**이 됐다). */
const ECON_SSR = 6

export function WeekBoard({
  weeks,
  options,
  targets,
  picked: target,
  gridSource,
  econSource,
  econConsensus,
}: WeekBoardProps) {
  const router = useRouter()
  const [picked, setPicked] = useState<string | null>(options[0]?.id ?? null)
  const chosen = options.find((o) => o.id === picked) ?? null
  const cur = targets.find((t) => t.id === target) ?? null
  /*  ★ 「N more」가 여는 창 — 지난 회차 전체. */
  const [econAll, setEconAll] = useState(false)
  /*  고른 지표의 지난 회차. 비면 빈 판이 선다(고장이 아니다 — 이력이 없는 지표가 있다). */
  const relAll = chosen?.releases ?? []
  //   ★ 줄 수는 **잰 몸통 높이**에서 난다 — 창마다 다르다.
  const relFit = useFitRows('cal.week.releases', TABLE_ROW, ECON_SSR)
  /*  ⚠ **최근 쪽을 남긴다**(`slice(-n)`) — 지난 회차는 오래된 쪽이 먼저 잘려야 한다.
      앞에서 자르면 판에 **1년 전 회차만** 서고 어제 발표가 안 보인다. */
  const relShown = relAll.slice(-relFit)
  /*  ★ 높이를 **셈해서 나눈다** — 아래가 제 내용만큼, 격자가 나머지(위 ★★★).
   *
   *  ── 목업의 비(`430 : 1fr`)를 **안 쓴다 — 재 보고 되돌렸다** (2026-12-01) ──────
   *  검토가 「기재부·한국은행은 목업의 비를 쓰는데 이 화면만 안 쓴다」를 지적했고(§0 ①
   *  날짜로는 목업이 11-24 보다 늦다) 그대로 바꿔 **재 봤다**. 결과가 **더 나빴다**:
   *    · 바꾸기 전 — 격자 `1872×300`, **빈자리 45**(911)
   *    · 바꾼 뒤   — 격자 `1872×502`, **빈자리 247**(1080)
   *  까닭: 이 화면의 낭비는 **격자가 작아서**가 아니라 **그 주의 사건이 적어서** 안에서
   *  난다. 키를 늘리면 빈 칸이 같이 커진다 ⇒ `OWNER_RULES` §1 「빈 자리를 낭비하지
   *  않는다」를 **어기는 쪽**이 목업의 비였다. 기재부·한국은행은 두 줄 다 내용이 꽉 차는
   *  판이라 비가 맞고, 여기는 **내용이 주마다 변하는 격자**라 다르다.
   *  ⇒ 11-24 의 「아래가 제 내용만큼」을 **지킨다**. 어느 쪽이 이기는지는 **오너 결정**이고
   *    통합자 대기줄에 적었다 — 재 본 수를 같이 적었다.
   *  ★ 사건이 많은 주에는 `gridNeed` 가 300 을 넘어 **격자가 먼저** 받는다. */
  const usable = useUsableHeight()
  const econNeed = PANEL_CHROME + TABLE_HEAD + relAll.length * TABLE_ROW
  /*  격자가 **제 내용만큼** 바라는 키 — 산수는 `_WeekCal.tsx::weekCalNeed` **한 자리**다.
      ⚠ 앞 판은 이 파일에 `CARD_CHROME`·`GRID_LINE` 을 따로 적었고 그 두 수가 부품의
        수와 **갈렸다**(18 ↔ 22). 같은 산수를 두 자리에 적으면 한 자리는 반드시 낡는다. */
  const gridNeed = PANEL_CHROME + weekCalNeed(weeks)
  const rowBottom = Math.min(econNeed, usable - 8 - Math.max(GRID_MIN, gridNeed))

  return (
    <VStack gap={2} height="100%">
      <StackItem size="fill">
        <VStack height="100%">
          <Panel
            id="cal.week.grid"
            /*  ★ 판 제목은 **영어**다 — 목업 전수 48 중 46 이 영어이고, 하위 탭 이름만
                한국어다(`경제지표`). [OWNER 2026-12-02] 「The panel title goes in sibling
                style — e.g. "Economic Calendar"」. */
            title="Economic Calendar"
            source={gridSource}
            info="이번 주의 지표와 정책 회의다. 줄은 시각 - 표식 - 이름 - 값이고 값은 예상치다. 표식은 중요도이고 상 중 하 셋이다 - 원천에 중요도가 없는 줄은 표식이 비어 있다. 정책 회의는 그 날을 정하는 사건이라 상이고, 휴장은 그 날 전체가 쉰다는 뜻이다. 오늘 칸은 바탕과 날짜 글자로 강조한다. 칸에 다 안 들어가면 중요한 것부터 세우고 나머지는 플러스 n 으로 세며 툴팁이 그 이름과 값을 적는다 - 구르지 않는다. 지표 이름을 누르면 아래 왼쪽 판이 그 지표의 과거 회차로 표시된다. 국고 입찰과 한은 운영은 이 탭에 없다 - 각각 기재부 탭과 한국은행 탭이 주인이다. 원천 calendar.json - bok_schedule - holidays.csv."
            fill
          >
            <WeekCal weeks={weeks} panelId="cal.week.grid" picked={picked} onPick={setPicked} />
          </Panel>
        </VStack>
      </StackItem>

      <StackItem>
        <HStack gap={2} height={rowBottom} vAlign="stretch">
          <StackItem>
            <VStack width={ECON_W} height="100%">
              {/*  ★★★ **목업으로 되돌린 판** [OWNER 2026-12-01 11:10] — 「US Core PCE m/m
                   - Past Releases」는 **고른 지표의 지난 회차**이고(왼쪽 막대 + 오른쪽 표),
                   이 자리에 있던 「Overseas Data」(이번 주 지표 목록)가 아니다.
                   ★ 고르개는 **주 달력**이다(목업 머리글 「일정을 누르면 왼쪽 아래에 과거
                     추이」) — 그 길이 이미 있었다(`DayColumn onPick`). 그래서 목록 표를
                     걷어도 **고르는 길이 안 사라진다**.
                   ★ MECE — 이번 주 지표는 주 달력이 이미 그린다(`gridLines`). 목록 표를
                     같이 두면 같은 자료가 한 화면의 두 판에 선다(`OWNER_RULES` §1).
                   ⚠ 「N more」 단추는 **남는다** — 지난 회차가 판에 다 안 들어간다. */}
              <Panel
                id="cal.week.releases"
                title={`${chosen ? chosen.label : '지표'} - Past Releases`}
                actions={
                  <MoreButton
                    shown={Math.min(relShown.length, relAll.length)}
                    total={relAll.length}
                    what="Past Releases"
                    onOpen={() => setEconAll(true)}
                  />
                }
                source={econSource}
                info={`고른 지표의 지난 회차다. 막대가 실제, 검은 눈금이 예상이고 막대 색은 서프라이즈의 방향이다(위로 나오면 금리에 불리해 빨강). 축이 0 에서 시작하지 않는다 - 지표 수준이라 0 을 넣으면 막대가 전부 천장에 붙는다. 3Y bp 와 10Y bp 는 발표 뒤 첫 국내 거래일의 국고 두 테너 반응이고, 고른 반응 대상과는 다른 고정 열이다. 실제와 예상은 원천 글자 그대로라 단위가 칸 안에 있다. 컨센서스 원천 ${econConsensus} - 원천 calendar.json econ.`}
                status={relAll.length === 0 ? 'empty' : undefined}
                fill
              >
                <Releases rows={relShown} unit="" chartW={RELEASE_CHART_W} />
              </Panel>
            </VStack>
          </StackItem>
          <StackItem size="fill">
            <Panel
              id="cal.week.react"
              /*  ★ **제목이 「대상」을 적는다** — 목업의 「Surprise Reaction - KTB 10Y」가
                  고른 **대상**(`?t=`)이고 지표가 아니다. 지표는 왼쪽 판의 제목이 든다. */
              title={`Surprise Reaction${cur ? ` - ${cur.label}` : ''}`}
              /*  ★ 머리 오른쪽이 **결론**이다 — 글이 아니라 수 넷과 고정 어휘 하나. */
              source={chosen ? fitCaption(chosen.fit, chosen.verdict) : '발표 뒤 첫 국내 거래일'}
              info="서프라이즈(실제 − 예상 ÷ 이력 σ)를 네 구간으로 가르고, 구간마다 발표 뒤 첫 국내 거래일의 반응(bp)을 그린다. 찬 동그라미가 그 구간의 중앙값, 빈 동그라미가 직전 발표, 회색 띠가 사분위 범위다. 중앙값을 쓰는 이유는 반응 bp 의 꼬리가 두꺼워 한 회차가 평균을 끌고 가기 때문이다. 구간으로 가르면 반응이 선형이라는 가정 없이 센 쪽과 약한 쪽을 견줄 수 있다. 제목의 판정은 OLS 베타의 95% 구간이 0 을 품으면 관계 약함이고, 표본 30 미만이면 표본 부족이다."
              status={options.length === 0 ? 'empty' : undefined}
              /*  ★ 대상 고르개가 **판 머리**에 산다 — 몸통에 두면 그림이 그만큼 낮아진다.
                  바꾸면 **주소를 탄다**(`?t=`): 셈이 서버에 있고 대상이 바뀌면 지표 전부를
                  다시 돌려야 한다. 묶음이 다섯이라 **구역**으로 나누고 찾기를 켠다. */
              actions={
                targets.length === 0 ? null : (
                  <Selector
                    label="반응 대상"
                    isLabelHidden
                    size="sm"
                    variant="ghost"
                    hasSearch
                    value={target}
                    onChange={(v) => router.push(`/cal/events?t=${encodeURIComponent(v)}`)}
                    options={[...new Set(targets.map((t) => t.group))].map((g) => ({
                      type: 'section' as const,
                      title: g,
                      options: targets
                        .filter((t) => t.group === g)
                        .map((t) => ({value: t.id, label: `${t.label} (${t.unit})`})),
                    }))}
                  />
                )
              }
              fill
            >
              {chosen == null ? (
                <Text type="supporting" color="secondary">
                  {cur == null ? '대상 없음' : `${cur.label} - 회귀가 표시되는 지표 없음`}
                </Text>
              ) : (
                <ReactDots buckets={chosen.buckets} unit="bp" />
              )}
            </Panel>
          </StackItem>
        </HStack>
      </StackItem>
      {econAll ? (
        <FullSheet
          title={`${chosen ? chosen.label : '지표'} - Past Releases`}
          subtitle={`전체 ${relAll.length}줄`}
          onClose={() => setEconAll(false)}
        >
          <Releases rows={relAll} unit="" chartW={RELEASE_CHART_W} />
        </FullSheet>
      ) : null}
    </VStack>
  )
}

/*  ⛔ **`DayColumn` 과 `GridRow` 는 여기 없다 — 2026-12-02.** 둘이 `cal/_CardCal.tsx` 와
    같은 어법을 두 번 적고 있었고, 지금은 `cal/_WeekCal.tsx` **하나**가 세 탭의 격자를
    그린다. 같이 사라진 것: `DAY_LINES`(칸 안 줄 상한 — 이제 **잰 몸통 키**에서 난다) ·
    `senseProps`·`SENSE_LABEL`(중요도가 날에서 **항목**으로 옮겼다) · 날 칸 구르기 ·
    같은 시각 묶음의 왼쪽 선(탭마다 다른 띠를 안 쓴다는 결정에 걸렸다).
    ★ 되살리지 마라 — `apps/web/guards/cal-rebuild-one.test.ts` 가 세 탭이 **같은 부품**을
      쓰는지 센다. */
