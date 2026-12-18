'use client'

import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import * as stylex from '@stylexjs/stylex'
import {type ReactNode, useEffect, useState} from 'react'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, level, signed} from '@/lib/format'
import {PosBar} from '@/src/ui/data/PosBar'
import type {MomView} from '@/lib/data'
import {DENSE} from '../_density'
import {type Since, signalWord} from './_blend'
import {EventLog} from './_Log'
import type {RunEvent} from './_events'
import {DUMP_TIMES, nextRun, remainWord} from './_sched'

/* **Momentum — 승인된 목업의 배치**(`_overnight/mockups/raven_mockups/Main.dc.html`,
 * `canvas.json` 의 판 이름이 **「B - SCAN Momentum」** 이다 · 오너 승인 2026-11-24).
 *
 * ★★★ **이 목업을 늦게 받았다.** 앞 판(선물 카드 둘 + 큰 SMA 그림 + 시나리오 + 슬리브 주문)은
 *   목업을 **못 보고** 지은 것이고, [OWNER 2026-12-01] 「THE APPROVED MOCKUP IS THE LAYOUT
 *   TO BUILD … where YOUR OWN design already departs, MOVE IT BACK」 에 따라 **틀을 목업으로
 *   바꿨다**. 목업의 틀은 **상태 줄 + 2×2** 이고 **그림이 하나도 없다** — 이 화면이
 *   「기계의 출력처럼」 보이는 까닭이 바로 그 **실행 상태 줄과 표 넷**이다.
 *
 * ── 2026-12-02 (레인 B) 에 **닫힌 것 넷** ────────────────────────────────────
 * ✅ **Event Log → 「실행 기록」** — 「창고에 실행 로그가 없다」가 **맞았고**, 흉내 대신
 *   **원천을 만들었다**: `apps/web/scripts/dump_scan_ta.py::log_run` 이 한 바퀴 돌 때마다
 *   그 실행이 아는 사실만 `scan_ta_runs.json` 에 덧쓴다(RUN·WARN·DATA). `FLIP` 은 여전히
 *   **안 적는다** — 그 판정은 `lib/trendsig.ts` 쪽이고 작업이 다시 셈하면 같은 수가 두
 *   자리에 생긴다. 자리는 목업의 오른쪽 위가 아니라 **왼쪽 아래**다(아래 ⑤).
 * ✅ **점수 열** — `MomView.strength`(= (매수 − 매도) / 3)가 **이미 있었다.** 앞 판의
 *   「계약별 추세 점수가 창고에 없다」는 **내 열거가 모자랐던 것**이고 화면이 새로 셈하지
 *   않는다(셈은 `lib/trendsig.ts:127`).
 * ✅ **Since → 「국면 시작」** — `MomView.regime` 이 배열로 온다. 다만 「상태(매수 N/3)가
 *   시작된 날」은 **아니다**(SMA 60 이력이 없어 과거 상태를 복원 못 한다) ⇒ 머리글과
 *   말풍선이 「국면」이라 적어 무엇의 시작인지 틀리게 읽히지 않게 한다.
 * ✅ **Next run** — 창고에는 없지만 **리포가 그 스케줄을 등록하는 코드를 들고 있다**
 *   (`scripts/register_dump_tasks.ps1`). 지어내는 것과 적지 않는 것 사이에 길이 있었다.
 *
 * ── 아직 «안 세운» 것 ────────────────────────────────────────────────────────
 * ⛔ Signal Monitor 의 **Combined 50/50** 열 — 그 합성은 **IRS par** 에서 나므로 선물 표에
 *   섞으면 상품이 뒤섞인다. 오른쪽 판이 적는다.
 * ⛔ Pending Triggers 의 **Score change** · Macroeconomics Signal 의 **1W** — 창고에 없다.
 * ⚠ **판 제목을 한글로 옮겼다** — 목업은 `Signal Monitor`·`Pending Triggers`·`Event Log`
 *   라 영어로 적지만 `LABEL_RULE` §2(「패널 제목은 **한글**」, 2026-11-30)가 목업보다
 *   **뒤**다. §3 의 영어 보존 목록에 있는 것은 **`Macroeconomics Signal` 하나**뿐이라
 *   그것만 영어로 남는다(그 낱말은 [OWNER 2026-11-30] 이 그 판의 이름으로 정했다).
 *   ⇒ `신호 감시판` · `전환 대기` · `Macroeconomics Signal`.
 *
 * ⚠ **색 — 2026-12-01 에 규칙이 뒤집혔다.** 이 머리말에 적혀 있던 「[OWNER] 「**NO coloured
 *   text**」 가 목업보다 뒤다」는 **낡았다**: [OWNER 2026-12-01 09:27] 가 그 규칙을
 *   **철회했고**(`docs/OWNER_RULES.md` §2.1) 목업처럼 색이 글자에 선다.
 *   ⚠ 이 화면에 **변화 값 칸이 하나도 없다** ⇒ 공유 `ChgCell` 을 쓸 자리가 없다(§2.1 이
 *     「반드시 공유 변화 칸을 지난다」라 못 박는 그 대상이 없다).
 *   ⛔⛔ **그래서 이 화면에는 칠하는 자리가 하나도 없다** — 2026-12-02 에 닫혔다.
 *     레인 B 가 `20 / 60 / 200` 의 매수/매도 낱말에 초록·빨강을 입히고 그것이 §2.1 의
 *     대상인지를 **오너 판단**으로 남겼다(대기줄 Q-B2). 답이 왔다:
 *     [OWNER 2026-12-02 3] 「**color applies to change numbers only.** Verdict words
 *     (매수, 매도, 강한매수 …) stay **uncolored**, matching `CLAUDE.md` `good:'none'`.
 *     Remove any coloring tonight's lanes added.」 ⇒ 걷었다.
 *     ★ 까닭은 `CLAUDE.md` 가 적어 둔 그것이다 — 「수취냐 지급이냐」는 **좋/나쁨이 아니다**.
 *       뜻은 **낱말이** 진다(색은 거기 덧붙은 것이었고, 색칩 규칙은 이미 지켜져 있었다).
 *   ⛔ 점수·부호·거리·수준도 **안 칠한다**(같은 까닭 · §2.1 「`toneOf` 가 `null` 인 둘」).
 */

/*  ★★★ **긴 표 둘의 바닥 키** — 2026-12-02 에 **실측으로** 생겼다. 아래 수는 다 잰 것이다.
 *
 *  왼쪽 열이 판 **넷**이 됐다(5.2 의 띠가 붙었다). 플렉스에서 `fill` 은 **남는** 높이를
 *  나누는 것이라, 앞 셋이 상자를 다 쓰면 넷째가 **0** 이 된다. 세 판을 밟고 넷째에 섰다:
 *
 *    ① 전환 대기 고정 · 실행 기록만 `fill`      → 기록 몸통 **0px**(제목만 보인다)
 *    ② 기록에만 바닥(148)                       → 기록 94px 인데 **바닥이 911 을 넘어** 잘린다
 *                                                 (창이 안 구르므로 **조용히** 사라진다)
 *    ③ 둘 다 `fill` + 기록에만 바닥             → 이번엔 **전환 대기가 0px**
 *    ✅ **둘 다 `fill` + 둘 다 같은 바닥(155)**  → 대기 101 · 기록 114 · 바닥 874 < 911
 *
 *  ⇒ 줄어든 판은 제 상자 안에서 구른다 — [OWNER 2026-11-03] 「상자 안 스크롤 유지」가
 *    허락한 그것이고 **창은 여전히 안 구른다**(실측 `scrollHeight == clientHeight == 911`).
 *  ⚠ **대가를 적어 둔다**: 전환 대기가 여섯 줄 중 **셋쯤**만 한눈에 보인다. 판이 셋에서
 *    넷으로 늘었으니 어딘가는 줄어야 하고, 줄일 자리를 **긴 표 둘**로 골랐다(짧은 둘은
 *    줄여도 못 얻는다). 되살리려면 판 하나를 다른 화면으로 옮기는 **오너 결정**이다.
 *  ⚠ 수를 고칠 때는 **다시 재라.** 더 키우면 둘의 합이 상자를 넘어 ② 의 **조용한 잘림**
 *    으로 돌아간다 — 그 고장은 아무 검사도 안 울린다(창이 안 구르니까).
 */
/** 두 긴 표의 **바닥 키**(px) — 위 머리말의 실측에서 나온 수. 램프 밖이라 토큰이
 *  없고(간격 램프는 0·2·4·6·8·12·16), **이름 있는 상수 + 템플릿**으로 적는다 —
 *  `_Strip.tsx` 의 `CELL`·`GAP` 과 같은 손이다. 고칠 때는 **다시 재라**(머리말 ⚠). */
const FLOOR_H = 155
const FLOOR = stylex.create({both: {minHeight: `${FLOOR_H}px`}})

export type MonInst = {
  id: string
  label: string
  short: string
  view: MomView
  /** 국면이 언제부터인가 — **서버가 셈해서 넘긴다**(`_blend.ts::regimeSince`). */
  since: Since | null
}

/*  ⛔ **칠하는 자리가 사라졌다** [OWNER 2026-12-02 3] — 판정어를 안 칠하므로 이 표에
    칠하는 수가 **하나도 없다**(변화 값 열이 없다). 그래서 `ink`·`TONE_TEXT`·`stylex` 를
    같이 걷었다(안 쓰는 임포트는 `biome` 가 관문에서 잡는다).
    되살릴 때는 `src/ui/finance/semantics.ts::TONE_TEXT` 에서 가져온다 — 탭이 hex 를 적지 않는다. */

/** 다음 실행까지 — **마운트 뒤에만** 센다.
 *
 * ★★★ 서버에서 셈하면 **수화가 어긋난다**(서버의 시계와 브라우저의 시계가 다른 분에
 *   있다). 그래서 첫 그림에는 아무것도 안 세우고 `useEffect` 뒤에 선다 — 1분마다 다시 센다.
 * ⚠ 예약 시각의 정본은 `apps/web/scripts/register_dump_tasks.ps1` 이고 상수는 `_sched.ts`
 *   한 곳에 있다. 지어낸 수가 아니다(까닭은 그 파일 머리말). */
function NextRun() {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    const tick = () => {
      const n = nextRun(new Date())
      setText(n == null ? null : `다음 실행 ${n.at} · ${remainWord(n.minutes)} 남음`)
    }
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])
  if (text == null) return null
  return (
    <Tooltip
      content={`예약은 월~금 ${DUMP_TIMES.join(' · ')} 이다(작업 스케줄러). 휴장일은 빼지 않는다. 작업이 깨어나는 때이고 자료가 차는 때가 아니다.`}
    >
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {text}
      </Text>
    </Tooltip>
  )
}

const WIN_WORD: Record<number, string> = {20: '단기 20일', 60: '중기 60일', 200: '장기 200일'}

/** 거시 테마의 한국어 이름 — 덤프가 영어 열쇠를 준다. */
const THEME_WORD: Record<string, string> = {
  cycle: '경기',
  policy: '정책',
  trade: '교역',
  risk: '위험',
}

type MonRow = Record<string, unknown> & {
  id: string
  contract: string
  state: string
  /** 추세 점수 — `lib/trendsig.ts` 가 셈한 `strength` ∈ [−1, +1]. 화면이 안 셈한다. */
  score: string
  /** 국면 시작 — `2026-10-13 · 34일`. */
  since: string
  sinceTip: string
  badges: {n: number; word: string; tip: string}[]
  near: string
  lvl: string
  dist: string
  cond: string
}

type TrigRow = Record<string, unknown> & {
  id: string
  no: number
  contract: string
  rule: string
  cond: string
  dist: string
  vol: string
  now: string
}

type ThemeRow = Record<string, unknown> & {
  id: string
  name: string
  score: number | null
  scoreText: string
  /** 리시브 / 페이 / 중립 — **신호 공간**이라 양수가 리시브다(`_blend.ts` 머리말). */
  word: string
  hold: string
}

export function Monitor({
  insts,
  asof,
  generated,
  freshWord,
  themes,
  themeAsOf,
  signal,
  strip,
  action,
  runEvents,
  runSource,
  runHow,
}: {
  insts: readonly MonInst[]
  asof: string
  generated: string
  freshWord: string
  themes: readonly {theme: string; sign: number | null; holdDays: number | null}[]
  themeAsOf: string
  /** 「신호 — 추세 · 거시 50/50」 판 — 서버가 덤프를 읽어 **노드**로 넘긴다. */
  signal: ReactNode
  /** 「신호 이력」 띠 — 되셈한 60거래일 [OWNER 2026-12-02 5.2]. 자리는 신호 감시판 **아래**다. */
  strip: ReactNode
  /** 「오늘 칠 것」 — 혼합·변화·사이징 [OWNER 2026-12-02 5.3]. 자리는 거시 판 **아래**다. */
  action: ReactNode
  /** 실행 기록 — 작업이 덧쓴 사건들. 아직 없으면 `null` 이고 판이 빈 상태를 세운다. */
  runEvents: readonly RunEvent[] | null
  runSource: string
  runHow: string
}) {
  /* ── Signal Monitor ─────────────────────────────────────────────────── */
  const monRows: MonRow[] = insts.map((x) => {
    const buys = x.view.signals.filter((s) => s.signal === '매수').length
    const near = [...x.view.signals]
      .filter((s) => s.sigmaDist != null)
      .sort((a, b) => Math.abs(a.sigmaDist as number) - Math.abs(b.sigmaDist as number))[0]
    const lvlText = x.view.close == null ? MISSING : level(x.view.close, 2)
    return {
      id: x.id,
      contract: x.short,
      state: `매수 ${buys} / ${x.view.signals.length}`,
      /*  ★ **화면이 셈하지 않는다** — `strength` 는 `lib/trendsig.ts:127` 이 낸 수다
          (`(매수 − 매도) / 3` ∈ [−1, +1]). 폭은 정의역 `-1.000` 이 드는 폭이다. */
      score: signed(x.view.strength, 3),
      since: x.since == null ? MISSING : `${x.since.day} · ${x.since.days}일`,
      sinceTip:
        x.since == null
          ? `${x.short} · 창(250거래일) 안에서 국면이 한 번도 안 바뀌었다. 창이 짧아 못 보는 것이고 '오늘 시작했다'가 아니다.`
          : `${x.short} · 추세 국면(SMA 20일 ↔ SMA 200일)의 시작이다. SMA 20일이 SMA 200일 ${
              x.since.word === 'buy' ? '위로' : '아래로'
            } 올라선 날이 ${x.since.day} 이고 그 뒤 ${x.since.days}거래일(달력일이 아니다) 그대로다. '매수 ${buys} / ${
              x.view.signals.length
            }' 상태가 시작된 날이 아니다 · 기간 셋의 과거 신호는 DB 에 없다.`,
      badges: x.view.signals.map((s) => ({
        n: s.n,
        word: s.signal ?? MISSING,
        /*  말풍선이 **규칙과 수준**을 같이 적는다 [레인 B 2026-12-02]. 색만으로 뜻을
            지지 않게 낱말이 칸에 서고, 그 낱말이 어떤 비교에서 나왔는지를 여기서 적는다. */
        tip: `${WIN_WORD[s.n] ?? `${s.n}일`} · 규칙은 '종가 > SMA ${s.n}일 이면 매수'이고 지금 ${
          s.signal ?? MISSING
        }다. 수준: 종가 ${lvlText} · 전환 가격 ${s.flipPx == null ? MISSING : level(s.flipPx, 2)} · 차 ${signed(
          s.vsFlip,
          2,
        )}.`,
      })),
      near: near ? (WIN_WORD[near.n] ?? `${near.n}일`) : MISSING,
      lvl: lvlText,
      dist:
        near == null
          ? MISSING
          : `${signed(near.vsFlip, 2)} · ${near.sigmaDist == null ? MISSING : `${level(Math.abs(near.sigmaDist), 1)}일치`}`,
      cond:
        near?.flipPx == null
          ? MISSING
          : `종가 ${level(near.flipPx, 2)} ${near.signal === '매수' ? '아래면 매도로' : '위면 매수로'} 뒤집힌다`,
    }
  })

  const monCols: TableColumn<MonRow>[] = [
    {
      key: 'contract',
      header: '계약',
      width: pixel(72),
      renderCell: (r) => (
        <Tooltip content={`${r.contract} · 국채선물 일봉 종가와 SMA 20 / 60 / 200 의 교차 신호. 모든 판정은 장마감 종가에서 난다.`}>
          <Text weight="bold">{r.contract}</Text>
        </Tooltip>
      ),
    },
    {
      /*  ★★★ **점수 열을 접어 이 칸의 말풍선으로 넣었다** [OWNER 2026-12-02 7.8]
          「`점수`/`상태`: keep the 상태 pill (as in the mockup); move 점수 into the pill's
          tooltip. **One column, no duplicate fact.**」
          까닭: 둘이 **같은 사실**이다 — `상태`(「매수 3/3」)는 세 기간의 매수 수를 세고
          `점수`(`strength`)는 **(매수 − 매도) / 3** 이라 같은 셈에서 나온다(3/3 ⇔ +1.000).
          MECE 규칙이 「한 화면에 같은 수가 두 번 안 선다」이고 이 둘이 그 자리였다.
          ⛔ **안 칠한다** — 「매수 3/3」은 판정어이고 변화 값이 아니다(§2.4 · `good:'none'`,
            [OWNER 2026-12-02 3]). 색은 변화 **수**에만 간다. */
      key: 'state',
      header: '상태',
      width: pixel(104),
      renderCell: (r) => (
        <Tooltip
          content={`${r.contract} · ${r.state}. 추세 점수 ${r.score} = (매수 수 − 매도 수) / 3 이라 정의역이 −1.000 ~ +1.000 이고 +1 이 세 기간 모두 매수다. 셈은 추세 모듈이 한다.`}
        >
          <Text hasTabularNumbers>{r.state}</Text>
        </Tooltip>
      ),
    },
    {
      /*  ★ 폭은 **정의역**이다 — `2026-10-13 · 250일`(창이 250거래일이라 세 자리). 실측으로
          고쳤다: 130 은 `2026-11-11 · 14일`(138px)에서 `check_hscroll` 이 **+8 로 빨갰다**. */
      /*  ★★★ **이름을 고쳤다 — `국면 시작` → `추세 국면 시작`** [OWNER 2026-12-02 7.8].
          까닭: 그 날짜는 **SMA20/200 국면이 시작된 날**이고 **그 줄의 `상태`(매수 N/3)가
          시작된 날이 아니다** — 기간 셋(20·60·200)의 과거 신호는 창고에 없어
          (SMA 60 이력이 없다) 과거 상태를 복원할 수 없다. 앞 이름은 **어느 국면인지**를
          말하지 않아 트레이더가 「매수 3/3 이 34일째」로 읽을 수 있었다. */
      key: 'since',
      header: '추세 국면 시작',
      width: pixel(152),
      renderCell: (r) => (
        <Tooltip content={r.sinceTip}>
          <Text hasTabularNumbers textWrap="nowrap">
            {r.since}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'badges',
      header: '20 / 60 / 200',
      /*  ★ 폭: 낱말 셋(`매수`·`매도`·`-`) × 2글자 + 틈 둘. 앞 판의 176 은 비어 있었다. */
      width: pixel(120),
      renderCell: (r) => (
        <HStack gap={2}>
          {r.badges.map((b) => (
            /*  ⛔⛔ **판정어는 안 칠한다** [OWNER 2026-12-02 3] 「color applies to change
                numbers only. Verdict words (매수, 매도, 강한매수 …) stay uncolored, matching
                CLAUDE.md `good:'none'`. **Remove any coloring tonight's lanes added.**」
                ⇒ 2026-12-02 밤에 내가 넣은 초록/빨강을 **걷었다**. 까닭은 `CLAUDE.md` 가
                  적어 둔 그것이다: 「수취냐 지급이냐」는 **좋/나쁨이 아니다** —
                  `good:'none'` 이라 색을 안 입힌다. 색은 **변화 수**에만 간다(§2.1).
                ★ 뜻은 **낱말 그대로** 진다(「색칩 하나로 뜻을 지지 않는다」는 이미 참이었다 —
                  낱말이 칸에 서 있었고 색은 거기 **덧붙은** 것이었다). 못 잼은 `-` 다.
                ⚠ 되살리려면 이 자리에 `xstyle` 한 줄이다 — 그때는 오너 결정이다. */
            <Tooltip key={b.n} content={b.tip}>
              <Text type="supporting" textWrap="nowrap">
                {b.word}
              </Text>
            </Tooltip>
          ))}
        </HStack>
      ),
    },
    {
      key: 'near',
      header: '가장 가까운 전환',
      width: pixel(132),
      renderCell: (r) => <Text>{r.near}</Text>,
    },
    {key: 'lvl', header: '수준', width: pixel(84), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.lvl}</Text>},
    {
      key: 'dist',
      header: '거리',
      width: pixel(148),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.dist}</Text>,
    },
    {
      key: 'cond',
      header: '다음 조건',
      /*  ★★★ **비례 열이 하나는 있어야 한다.** `check_wrap` 의 여유 규칙은 「세 폭에서
          표 폭이 같은가」로 가른다 — 열이 **전부 고정**이면 표가 1280 에서도 1076 이라
          상자(503)를 **573px 넘친다**(실측). 비례 열이 있으면 표가 상자를 따라가므로
          「늘어나는 표」로 규칙 밖이고 **넘칠 수가 없다**. 이 칸이 가장 긴 글이라 임자다. */
      width: proportional(1, {minWidth: 200}),
      renderCell: (r) => <Text type="supporting">{r.cond}</Text>,
    },
  ]

  /* ── Pending Triggers — 계약 × 기간을 **가까운 순**으로 ─────────────── */
  const flat = insts.flatMap((x) =>
    x.view.signals.map((s) => ({x, s, abs: s.sigmaDist == null ? Number.POSITIVE_INFINITY : Math.abs(s.sigmaDist)})),
  )
  flat.sort((a, b) => a.abs - b.abs)
  const trigRows: TrigRow[] = flat.map((f, i) => ({
    id: `${f.x.id}-${f.s.n}`,
    no: i + 1,
    contract: f.x.short,
    rule: WIN_WORD[f.s.n] ?? `${f.s.n}일`,
    cond: f.s.flipPx == null ? MISSING : `종가 ${f.s.signal === '매수' ? '≤' : '≥'} ${level(f.s.flipPx, 2)}`,
    dist: signed(f.s.vsFlip, 2),
    vol: f.s.sigmaDist == null ? MISSING : `${level(Math.abs(f.s.sigmaDist), 1)}일치`,
    now: f.s.signal ?? MISSING,
  }))

  const trigCols: TableColumn<TrigRow>[] = [
    {key: 'no', header: '#', width: pixel(40), align: 'end', renderCell: (r) => <Text type="supporting" color="secondary" hasTabularNumbers>{r.no}</Text>},
    {
      key: 'contract',
      header: '계약',
      width: pixel(72),
      renderCell: (r) => (
        <Tooltip content={`${r.contract} · ${r.rule} · 지금 신호는 ${r.now}. 조건을 넘으면 다음 장마감 평가에서 뒤집힌다.`}>
          <Text>{r.contract}</Text>
        </Tooltip>
      ),
    },
    {key: 'rule', header: '규칙', width: pixel(120), renderCell: (r) => <Text>{r.rule}</Text>},
    {key: 'cond', header: '조건', width: proportional(1, {minWidth: 150}), renderCell: (r) => <Text hasTabularNumbers>{r.cond}</Text>},
    {key: 'dist', header: '거리', width: pixel(100), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.dist}</Text>},
    {key: 'vol', header: '변동폭', width: pixel(104), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.vol}</Text>},
    {key: 'now', header: '지금 신호', width: pixel(120), renderCell: (r) => <Text>{r.now}</Text>},
  ]

  /* ── Macroeconomics Signal — 테마 × 부호 ────────────────────────────── */
  const themeRows: ThemeRow[] = themes.map((t) => ({
    id: t.theme,
    name: THEME_WORD[t.theme] ?? t.theme,
    score: t.sign,
    scoreText: signed(t.sign),
    word: signalWord(t.sign),
    hold: t.holdDays == null ? MISSING : `${signed(t.holdDays)}일`,
  }))
  const themeCols: TableColumn<ThemeRow>[] = [
    {
      key: 'name',
      header: '테마',
      width: pixel(148),
      renderCell: (r) => (
        <Tooltip content={`거시 테마 '${r.name}' · 부호 ${r.scoreText}, 판정 ${r.word}. 신호 공간이라 양수가 리시브다. 그 부호가 안 바뀌고 이어진 날 ${r.hold}.`}>
          <Text>{r.name}</Text>
        </Tooltip>
      ),
    },
    {
      /*  ★ 날 수가 아니라 **낱말**이다 [레인 B 2026-12-02] — 이 표는 **신호 공간**이고
          오른쪽 위 신호 표는 **금리 공간**인데 머리글이 둘 다 「부호」였다. 낱말로 적으면
          공간을 틀리게 읽을 수가 없고, 수는 말풍선에 그대로 선다(`_blend.ts` 머리말). */
      key: 'word',
      header: '부호',
      width: pixel(84),
      align: 'end',
      renderCell: (r) => (
        <Tooltip content={`${r.name} · 부호 ${r.scoreText}, 판정 ${r.word}. 신호 공간이라 양수가 리시브다.`}>
          <Text textWrap="nowrap">{r.word}</Text>
        </Tooltip>
      ),
    },
    {
      key: 'bar',
      /*  ★ 머리글이 **한글**이다 — 목업은 `−1 ~ +1` 이라 수식으로 적지만 그 글자가
          용어집에 없어 `check_label_rule` 이 「규칙에 없다」로 잡는다. 이 리포는 같은
          물음(「자 위 어디쯤인가」)을 이미 **`z 자리`**(MR)로 적고 있다 — 목업의
          `−3σ ~ +3σ` 를 그렇게 옮긴 자리다. 같은 꼴로 **`부호 자리`**. 자의 양끝은
          출처 줄과 말풍선이 적는다. */
      header: '부호 자리',
      width: pixel(200),
      /*  ★ 공유 부품 `PosBar` 를 쓴다 — **새 글리프를 안 만든다**([OWNER] 「do not build a new
          shared primitive」). 자가 0~100 이라 부호를 `(sign + 1) / 2` 로 옮기고 **가운데 눈금**
          을 `mark` 로 박는다. 수는 **왼쪽 「부호」 칸**에 글자로 서므로 띠는 `isDecorative` 다
          (`PosBar` 머리말: 옆에 같은 수가 글자로 있으면 이름을 DOM 에 또 남기지 않는다). */
      renderCell: (r) => (
        <PosBar
          pct={r.score == null ? null : ((r.score + 1) / 2) * 100}
          label={`${r.name} 부호 ${r.scoreText} (${r.word}) · −1 ~ +1 자 위의 자리`}
          mark={{pct: 50, label: '0'}}
          isDecorative
        />
      ),
    },
    {key: 'hold', header: '유지 (일)', width: pixel(96), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.hold}</Text>},
  ]

  return (
    <VStack gap={3} height="100%">
      {/*  ── 상태 줄 — 이 화면이 「기계의 출력」으로 읽히는 자리다 ───────── */}
      <StackItem>
        <Panel
          title="자동 실행"
          source={`3선 · 10선 + Macroeconomics Signal · 예측 신호 아님`}
          info="국채선물 추세 신호를 장마감 종가에서 매일 평가한다. 다음 실행은 예약 스케줄(월~금 08:45 · 16:10 · 22:45)에서 세고, 그 시각의 정본은 작업을 등록하는 스크립트다. DB 의 값이 아니다."
        >
          <HStack gap={4} wrap="wrap" vAlign="center">
            <Text weight="bold">{freshWord}</Text>
            <Text type="supporting" color="secondary">{`마지막 실행 ${generated}`}</Text>
            <NextRun />
            <Text type="supporting" color="secondary">{`자료 기준 ${asof} 종가`}</Text>
            <Text type="supporting">{'모형 추세 20 / 60 / 200일 + Macroeconomics Signal · 50 / 50'}</Text>
          </HStack>
        </Panel>
      </StackItem>

      <StackItem size="fill">
        <HStack gap={3} height="100%" vAlign="stretch">
          <StackItem size="fill">
            <VStack gap={3} height="100%">
              <StackItem>
                <Panel
                  title="신호 감시판"
                  source={`국채선물 · 장마감 종가 기준 매일 평가 · 기준일 ${asof}`}
                  info="계약마다 세 기간(20 / 60 / 200일)의 신호와, 가장 가까운 전환까지의 거리. 거리는 전환 가격까지의 차와 평소 하루 변동폭의 몇 배인지다. 점수는 (매수 − 매도) / 3 이고 국면 시작은 SMA 20일이 SMA 200일을 가로지른 날이다. Combined 50/50 은 이 표에 없다. 그 합성은 IRS par 에서 나므로 오른쪽 판이 적는다(상품을 섞지 않는다)."
                >
                  <Table data={monRows} columns={monCols} idKey="id" density="compact" dividers="rows" hasHover xstyle={DENSE.table} />
                </Panel>
              </StackItem>
              {/*  ★★★ **신호 이력 띠 — 신호 감시판 «아래»** [OWNER 2026-12-02 5.2]
                  「Signal history strip **under** 신호 감시판」. 표가 아니라 띠인 까닭과
                  색 규약은 `_Strip.tsx` 머리말에 있다(열 60개짜리 표는 설 자리가 없다).
                  ★ `fill` 을 **안 준다** — 키가 계약 수로 정해진다(계약당 30px). */}
              <StackItem>{strip}</StackItem>
              {/*  ★★★ **`fill` 로 바뀌었다 — 2026-12-02 실측.** 앞 판은 「줄이 늘 여섯이라
                  안 늘린다」였고 그때는 왼쪽 열이 판 **셋**이었다. 5.2 의 띠가 붙어 **넷**이
                  되면서 고정 판들이 상자를 다 써 버렸고, 아래 실행 기록의 몸통이 **0px** 로
                  눌렸다(실측). ⇒ 긴 표 둘이 남는 높이를 **나눠 갖고** 각자 제 상자 안에서
                  구른다 — [OWNER 2026-11-03] 「상자 안 스크롤 유지」가 허락한 그것이다.
                  ⚠ 「늘리지 마라」의 뜻은 **작은 표를 넓은 카드에 늘이지 마라**이고(가로),
                    세로로 상자를 나눠 갖는 것은 그 말이 막는 것이 아니다. 그래도 **대가가
                    있다**: 여섯 줄 중 셋쯤만 한눈에 보이고 나머지는 굴려야 한다. */}
              <StackItem size="fill" xstyle={FLOOR.both}>
                <Panel
                  title="전환 대기"
                  source="가까운 순 · 조건을 넘으면 다음 장마감 평가에서 상태가 바뀐다"
                  info="계약 × 기간마다 '종가가 얼마를 넘으면 신호가 뒤집히나'. 변동폭은 그 거리가 평소 하루 움직임의 몇 배인지다. 줄은 늘 여섯(계약 둘 × 기간 셋)이고, 상자가 모자라면 상자 안에서 구른다. 설계안의 'Score change' 열은 계약별 점수가 DB 에 없어 만들지 않았다."
                  fill
                >
                  <Table data={trigRows} columns={trigCols} idKey="id" density="compact" dividers="rows" hasHover xstyle={DENSE.table} />
                </Panel>
              </StackItem>
              {/*  ★ **실행 기록이 왼쪽 열의 남는 높이를 받는다** — 그 자리가 비어 있었다
                  ([OWNER 2026-11-18] 「빈 자리를 낭비하지 않는다」). 목업은 이 판을
                  **오른쪽 위**에 두는데 그 자리는 「신호 — 추세·거시 50/50」이 쓴다
                  (브리프가 반드시 보이라 한 판이고, 목업은 그 수를 Signal Monitor 의 열로
                  뒀지만 우리 엔진은 그 셋을 **IRS par** 에서 낸다) ⇒ 자리만 옮겼다. */}
              <StackItem size="fill" xstyle={FLOOR.both}>
                <EventLog events={runEvents} source={runSource} how={runHow} />
              </StackItem>
            </VStack>
          </StackItem>

          <StackItem>
            <VStack gap={3} width={715} height="100%">
              <StackItem>{signal}</StackItem>
              {/*  ★ 오른쪽 열도 **모자람을 나눠 진다** [실측 2026-12-02]. 판이 셋이 되면서
                  합이 911 을 **정확히** 채웠고, 마지막 판(오늘 칠 것)의 10Y 줄이 창 밑에서
                  반쯤 잘렸다. 이 판을  로 두면 모자람을 **이쪽이** 먹고 제 상자 안에서
                  구른다 — 오늘 칠 것은 **온전히** 선다. 줄일 자리를 이 판으로 고른 까닭:
                  테마 넷의 부호는 오른쪽 위 판의 「Macroeconomics Signal」 줄에도 **요약돼
                  있고**, 「오늘 칠 것」은 이 화면에서 유일하게 **행동을 적는 판**이다. */}
              <StackItem size="fill">
                <Panel
                  title="Macroeconomics Signal"
                  source={`테마 ${themes.length} · 신호 공간 · 내용 기준일 ${themeAsOf} · 종가 기준`}
                  info="거시 다리를 이루는 테마의 부호와 유지 일수. 부호는 신호 공간이라 양수가 리시브이고, 칸에는 용어를 표시하고 수는 툴팁에 표시된다. 오른쪽 위 신호 표는 금리 공간이라 부호가 반대다. 사전등록으로 동결된 다리라 내용 기준일이 화면의 기준일보다 앞선다. 묵은 것이 아니라 동결이다. 상자가 모자라면 상자 안에서 구른다. 설계안의 '1W' 열은 주간 변화가 DB 에 없어 만들지 않았다."
                  fill
                >
                  {themeRows.length === 0 ? (
                    <Text type="supporting" color="secondary">
                      받은 테마가 없다
                    </Text>
                  ) : (
                    <Table data={themeRows} columns={themeCols} idKey="id" density="compact" dividers="rows" hasHover xstyle={DENSE.table} />
                  )}
                </Panel>
              </StackItem>
              {/*  ★★★ **오늘 칠 것 — Macroeconomics Signal «아래»** [OWNER 2026-12-02 5.3]
                  「Action panel **under** Macroeconomics Signal, per 3Y and 10Y」.
                  이 판은 **IRS par** 의 북이다(선물 판 둘과 다른 상품) — 그래서 오른쪽
                  열에 서고, 위 두 판과 같은 상품끼리 모인다. */}
              <StackItem>{action}</StackItem>
            </VStack>
          </StackItem>
        </HStack>
      </StackItem>
    </VStack>
  )
}
