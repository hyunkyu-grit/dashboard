
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { EmptyState } from '@/components/EmptyState'
import { UpstreamDown, type Universe, v2 } from '../_data'
import { readArchive, readLatestMorningView } from '@/lib/data'
import { todayStamp } from '@/lib/format'
import {
  clockLabel,
  factorRows,
  sessionOf,
  premarketLine,
  rangeEdges,
  readSnapshot,
  readingTime,
  snapHeadlines,
  tenorGrid,
} from '../_data'
import { Tabs, } from '../_tabs'
import { Archive } from '../_archive'

import {
  BriefShell,
  NotesColumn,
  TextColumn,
  type TextSection,
} from '../_brief'
import {
  PreSlopeChart,
  PreTenorBars,
  PreYieldChart,
} from '../_exhibits'
import {
  preScoreboard,
  readBriefIntraday,
} from '../_data'
import { SESSIONS } from '../_data'
import { Bullets, KeyNumbers, Numbered, RatesView, SnapGrid, snapCells } from '../_morning'

/* 오늘 — **장전 판 하나**. 하루를 한 장으로.
 *
 * ⛔ **장마감 판을 지웠다 — 2026-11-12** [OWNER] 「장마감 탭도 같이 제거해줘」.
 *   같이 간 것: `closeSections`·`close`(판) · 재료 여덟(`closeAsof`·`closeCard`·
 *   `closeScored`·`scored`·`tally`·`cLine`·`tone`·`_cRead`) · 전시물 셋
 *   (`CloseFuturesChart`·`CloseCurveBars`·`CloseMarketChart`) · `ReviewPane` 호출 ·
 *   `phaseOf`(고를 판이 하나면 15:30 을 물을 일이 없다).
 *   ★ 셈 층(`lib/today.ts::closeLine`·`closeTone`·`scoreCard`·`cardTally`)과 전시물
 *   부품은 **지우지 않았다** — 아카이브가 장마감 글을 그대로 쌓고(`ficc_post`), 되살릴
 *   때 다시 부르면 된다. 되살릴 자리는 `git log -- app/(shell)/today/home/page.tsx`.
 *
 * ── 어느 원시형인가(`.claude/rules/frontend.md` 규칙 1) ───────────────────────────
 * 이 화면은 원시형 **④ 내러티브**(글 묶음 → 수 → 문장마다 출처 인용)이고, 그 안의 근거
 * 층이 **① 열 고르는 표**다. 넷 중 하나라 다섯째를 늘리지 않는다. 표를 아직 손으로 쓰는
 * 까닭은 규칙 2 가 허락한 범위다 — 행마다 `good` 이 다르고(격자는 상품마다, 선물은 행마다)
 * 칸에 `DeltaCell`·`PctBar` 가 섞여서, 표 부품이 생기기 전에 열 정의만 배열로 빼면 오히려
 * 두 군데(열 정의·칸 그리기)가 갈린다. 부품이 생기면 **이 파일이 첫 손님**이다.
 *
 * ── 본보기에서 가져온 구조 ─────────────────────────────────────────────────────
 *   머리(판 · 톤 · 시각 · 읽는 시간) → 한 줄 → 큰 수 여섯 → 번호 넷 → 3열.
 *
 * ── 가져오지 않은 것 ───────────────────────────────────────────────────────────
 *   인과 헤드라인·전망 · 종목 랭킹 · 실시간 거래대금 · 「많이 찾는 종목」 ·
 *   전략 누적 수익률을 그냥 적기. 까닭은 `lib/today.ts` 머리와 DESIGN_onedesk §3.
 *
 * ── 세 층(`.claude/rules/frontend.md`) ────────────────────────────────────────
 *   답   — 머리 + 큰 수 여섯 + 번호 넷. 스크롤 없이 보인다.
 *   근거 — 탭 안의 표들.
 *   계보 — 맨 아래 접은 패널 하나(원천 · 못 그리는 것).
 *
 * ★ 판은 제 기준일을 머리에 적는다 — 밤사이 미국장이 원천이므로 아침에 봐도
 *   **간밤 종가**를 보여 주고, 그렇게 적는다.
 */

export const dynamic = 'force-dynamic'

/** 지난 판 표에 몇 줄까지 — 쌓이면 계보 쪽으로 내린다. */
const _TALLY_ROWS = 10

export default async function TodayHomePage() {
  const now = new Date()
  const { iso } = todayStamp(now)
  const _session = sessionOf(now)

  /* 파일 넷 — 서버에서만 읽는다. 하나가 없어도 나머지 패널은 산다. */
  const snap = readSnapshot()
  /* 브리핑 전시물 전용 계열 — 장중 선물 + 일별 아홉. **표와 그림이 같은 블록을 읽는다.** */
  const ex = readBriefIntraday()

  /* ★ **답 층은 국고 하나만 기다린다.** 실측(2026-11-03): `/api/universe` 0.06초 대
     `/api/lab/creditdts` 1.0~1.4초. 둘을 같이 await 하면 한 줄짜리 머리를 1초 뒤에 그린다.
     크레딧 섹터는 `Suspense` 안에서 제 발로 늦게 온다(`_parts.tsx::SectorAsyncPanel`).
     ⚠ 실패를 삼키지 않는다 — 국고가 죽으면 화면이 「모름」을 그려야 하므로 try 로 받는다. */
  let u: Universe | null = null
  let _down: string | null = null
  try {
    u = await v2<Universe>('universe')
  } catch (e) {
    _down = e instanceof UpstreamDown ? '백엔드 무응답' : null
  }

  /* 장전 판이 읽는 **칸별 글** — 오늘 것이 없으면 며칠 거슬러 찾고, 찾은 날을 적는다.
     ⚠ 주말·휴일 아침에 빈 화면이 뜨는 것을 막는 자리다. 어제 글을 **어제 글이라고**
       적으면 거짓이 아니다 — 날짜를 숨기고 보여주는 것이 거짓이다. */
  const mv = await readLatestMorningView(iso)
  const preHeads = snap ? snapHeadlines(snap) : []

  /* ⛔ **옛 브리프 경로를 지웠다 — 2026-11-12.** 장전 판이 `view.json`(치환이 끝난
     칸별 글)으로 갈아타면서 `parseBrief`·`premarketLedes`·`yesterdayKr` 가 그리던
     칸 넷(한눈에 보기·시간대별 흐름·마감 결과·원화 시장)이 **전부 사라졌다**:
       · 말투가 해요체였고 [OWNER 2026-11-11 결정 4] 가 평서체를 못박았다
       · 「원화 시장」은 한국 레벨이라 [결정 1] 「밤사이 미국만」과 부딪친다
     ★ 셈과 부품은 **안 지웠다** — 아카이브 탭이 그 글자를 그대로 쌓고 있고,
       되살릴 때 다시 부른다(`lib/today.ts` · `_parts.tsx`). */
  /* ── 장전 판의 재료 ──────────────────────────────────────────────────────── */
  const preLine = premarketLine(snap, u)
  /* 읽는 시간은 **읽을 글**만 센다 — 수는 안 센다(수를 글자 수로 세면 읽는 시간이
     늘어난 것처럼 보인다). 세는 대상이 `view.json` 의 문단들로 바뀌었다. */
  const _preRead = readingTime(
    mv ? [mv.summary, mv.krYesterday, ...mv.top4, ...mv.macro, ...mv.fixedIncome] : [preLine],
  )

  const _grid = u ? tenorGrid(u) : null
  const _edges = u ? rangeEdges(u, 8) : []
  const _factors = u ? factorRows(u) : []
  const _futures = u ? u.rows.filter((r) => r.kind === 'futures') : []

  /* ★ 「못 그리는 것」 목록은 **더 이상 화면이 모으지 않는다**(2026-11-03 레인 4).
     항목이 사는 자리를 여기 적어 둔다 — 글로 베끼면 수가 두 자리에서 갈린다:
       `grid.dropped`(오너 결정으로 안 그리는 크레딧) · `cal.absent` · `u.absent` ·
       `snap.absent` · `flow.absent` · `lib/today.ts::FACTOR_GAPS` · `CAL_GAPS`.
     전문은 `docs/removed-panels/sweep4-scan-risk-fx-today.md`.
     모으는 자리는 `docs/GAPS.md`([OWNER 2026-11-09] 「화면에서 빼고 문서로만」) —
     앞 판이 적어 둔 `today/status` 는 임시였고 그 결정이 닫았다. */

  /*  ⛔ **죽은 탭 둘을 지웠다 — 2026-11-11.** `prePanes`(160줄)·`closePanes`(199줄)은
      「판 안에서 또 탭으로 근거를 가르던」 앞 판의 것이고, 2026-11-04 에 **3열 틀**로 바뀌며
      부르는 자리가 없어졌다(아래 ══ 머리말이 그 전환을 적어 둔 그 자리다). 357줄이 **계산되고
      버려지고** 있었다 — 린트가 `noUnusedVariables` 로 집었다(2026-11-11 B1).
      ★ 되살릴 일이 있으면 `git log -- app/(shell)/today/home/page.tsx` 에 그대로 있다. */


  /* ══ 그리기 — 3열 틀 (2026-11-04 명세) ═══════════════════════════════════════
   *
   * 앞 판은 **탭 둘**로 판을 가르고 판 안에서 또 탭으로 근거를 갈랐다. 안 고른 탭은
   * `hidden` 이라 문서 높이에 안 더해져서 길이 검사를 그렇게 통과시켰다.
   * 새 틀은 **접지 않고 한 화면에** 세운다 — 그래서 열 셋에 무엇을 넣을지가 설계 전부다.
   *
   * ⚠ 명세가 열마다 넣을 것을 못박았고(Col A 글 · Col B 수 · Col C 그림 셋), 명세 목록에
   *   없는 기존 패널은 **Col B 아래쪽**(「other existing short sections」)으로 간다.
   *   상자 안 스크롤은 [OWNER 2026-11-03] 「유지」라 거기서 구른다.
   */

  const clock = clockLabel(now)

  /* 칩 — 보낸 시각 · 그 장의 마감 시각. 되돌린 입력이 있을 때만 호박색 칩이 하나 더 선다. */
  function Chips({ sessionId }: { sessionId: 'us' | 'ktb' | 'ktbFutures' }) {
    const se = SESSIONS[sessionId]
    return (
      <>
        {/*  ★ **흔들리는 값을 선언한다**(`data-volatile`). 벽시계는 run 마다 바뀌고,
             그걸 안 적어 두면 수 대사가 **분 자리 하나 때문에** 빨개진다 —
             2026-11-05 에 실제로 그랬다. 자 둘(`numbers.py`·`text_guard.py`)이
             같은 속성을 읽어 **따로 적고 대사에서 뺀다**(지우지는 않는다). */}
        <span
          data-volatile="벽시계 — 분 자리가 run 마다 바뀐다 (lib/today.ts::clockLabel)"
          className="sr-mono text-[var(--color-fg-muted)]"
        >
          KST {clock}
        </span>
        <span className="sr-mono text-[var(--color-fg-muted)]">
          {se.label} 마감 {se.close}
        </span>
      </>
    )
  }

  /* ── 장전 판 — **목업 v8 을 뜬다** ───────────────────────────────────────
   *
   * 글은 전부 `view.json`(치환이 끝난 칸별 글)에서 온다. 그 파일이 없으면 `mv` 가
   * `null` 이고 **칸이 통째로 안 선다** — [결정 11] 「자료 없으면 그 칸을 그날 통째로
   * 뺀다. 「입력에 없다」 줄 금지」.
   * ⚠ 옛 브리프(`brief_final.txt`)는 더 이상 장전 판에 안 선다 — 해요체에 한국 레벨이
   *   섞여 있어 [결정 1·4] 와 정면으로 부딪친다. 아카이브 탭이 그 글자를 계속 쌓는다.
   */
  const preSections: TextSection[] = []
  if (mv) {
    /* 순서가 곧 명세의 틀이다 — Summary → Macro → Fixed Income.
       FX·Commodity·Equity 는 오른쪽 열로 간다(한 열에 여덟을 쌓으면 아무도 안 읽는다). */
    if (mv.top4.length > 0)
      preSections.push({
        id: 'top4',
        title: '장 시작 전에 알아야 할 네 가지',
        body: <Numbered items={mv.top4} />,
      })
    if (mv.summary)
      preSections.push({ id: 'summary', title: 'Summary', body: <p className="text-body">{mv.summary}</p> })
    if (mv.krYesterday)
      preSections.push({
        id: 'kr',
        /* 장전에서 **한국을 말하는 유일한 칸**이다(결정 1). */
        title: '어제 국고',
        body: <p className="text-body">{mv.krYesterday}</p>,
      })
    if (mv.macro.length > 0)
      preSections.push({ id: 'macro', title: 'Macroeconomics', body: <Bullets items={mv.macro} /> })
    if (mv.fixedIncome.length > 0)
      preSections.push({ id: 'fi', title: 'Fixed Income', body: <Bullets items={mv.fixedIncome} /> })
  }

  const premarket = (
    <BriefShell
      title="장전"
      /* 머리 한 줄은 **브리프의 헤드라인**이다 — 화면이 따로 짓지 않는다. */
      headline={mv?.headline || preLine}
      chips={<Chips sessionId="us" />}
      /* 「밤사이」 띠 — [결정 3] Key Numbers 일곱. 코드가 찍은 줄을 그대로 세운다. */
      cards={mv ? <KeyNumbers lines={mv.keyNumbers} /> : <HeadlineStrip items={preHeads.slice(0, 3)} wrap />}
      colA={
        preSections.length > 0 ? (
          <TextColumn sections={preSections} />
        ) : (
          <EmptyState
            kind="no-data"
            what="장전 브리프 없음"
            source="imx-brief/data/<YYYYMMDD>/view.json"
          />
        )
      }
      /* 오른쪽 열 — 목업: 지표 판 위, **Rates View** 아래(남색).
         FX·원자재·지수는 왼쪽에 쌓으면 여덟 칸이 되어 아무도 안 읽는다 ⇒ 이쪽으로. */
      colB={
        <>
          {/* 목업: 「야간 시장 스냅샷」 2×4. 앞서는 같은 수를 **표로 한 번 더** 적어
              위 「밤사이」 띠와 겹쳤다 — 한 화면에서 같은 수를 두 번 말하지 않는다. */}
          <NotesColumn title="야간 시장 스냅샷">
            <SnapGrid cells={snapCells(preScoreboard())} />
          </NotesColumn>
          {mv && (mv.fx.length > 0 || mv.commodity.length > 0 || mv.equity.length > 0) && (
            <NotesColumn title="FX · 원자재 · 지수">
              <Bullets items={[...mv.fx, ...mv.commodity, ...mv.equity]} />
            </NotesColumn>
          )}
          {mv && <RatesView pitch={mv.pitch} />}
        </>
      }
      colC={
        <>
          <PreYieldChart data={ex} />
          <PreSlopeChart data={ex} />
          <PreTenorBars data={ex} />
        </>
      }
    />
  )

  /* 아카이브는 파일을 읽으므로 **서버에서** 읽어 넘긴다. */
  const archive = await readArchive()

  /* 판 전환 — **장전과 아카이브 둘**이다.
     ★ 시각으로 기본값을 고르던 `phaseOf` 가 없어졌다 — 고를 판이 하나뿐이면 15:30 을
     물을 일이 없다. 아카이브는 손으로 고른다. */
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs
        fill
        label="오늘 — 어느 판을 보나"
        initial="pre"
        panes={[
          { id: 'pre', label: '장전', node: premarket },
          /* 아카이브 — 그날 텔레그램으로 나간 **그 글자**를 그대로 쌓는다.
             [OWNER 2026-11-10] 「상단탭이 장전, 장마감, 아카이브 >> 이게 끝임」 */
          { id: 'archive', label: '아카이브', node: <Archive entries={archive} /> },
        ]}
      />
    </div>
  )
}
