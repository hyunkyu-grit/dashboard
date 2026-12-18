'use client'

import {HStack, StackItem} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton'
import {VStack} from '@astryxdesign/core/VStack'
import {useMemo} from 'react'
import {regimeBands, regimeRuleText} from '@/lib/flowmonitor'
import {RangePlot, type RangePlotRow} from '@/src/ui/chart/RangePlot'
import {StackedLevelFlow} from '@/src/ui/chart/StackedLevelFlow'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {type DenseGroup, DenseTable} from '@/src/ui/data/DenseTable'
import {Absent} from '@/src/ui/shell/Absent'
import {Columns} from '@/src/ui/shell/Columns'
import {Panel} from '@/src/ui/shell/Panel'
import {PosBar} from '@/src/ui/data/PosBar'
import {useStickyList, useStickyOne} from '@/src/ui/shell/sticky'
import {MISSING, level, signed} from '@/lib/format'
import type {
  FlowFrgnView,
  FlowLendView,
  FlowSrcView,
  FrgnMixRow,
  FrgnMixView,
  HoldWindow,
  HoldingsView,
  LendRowView,
  SrcIssueRow,
} from '@/app/(shell)/flow/_data'
import {HOLD_COLUMNS, LEND_COLUMNS, srcColumns} from '../_columns'
import {More, RAIL_W, ROW_H, TABLE_CHROME, dotPanelH, rowCap, useAvail, useHeadH} from '../_fit'
import {flowDeltaText} from '../_fmt'
import {RangeRuler, RatioRuler, ScoreCell} from '../_viz'
import {LEND_WINDOWS, type LendWindow, lendSeries} from './_lend'

/* 보유 · 대차 — **승인 목업 `FLOW_Holdings.dc.html` 의 네 판** [conform(flow) · 2026-12-01].
 *
 * ── 목업의 판 넷, 그리고 어디에 섰나 ───────────────────────────────────────
 * ① 이름 없는 **고르개 띠** — 맨 위 한 줄 전폭. 종목군 고르개 + 「고른 종목군」 글.
 *    ⚠ 목업의 칩은 **여섯**(`국고 3Y/5Y/10Y/20Y/30Y · 통안`)이고 **둘이 켜진다**.
 *      창고의 종목군 축은 **셋뿐**이다 — `flow_monitor.lending.byType` = `전체·국고·통안`.
 *      테너별 국고(3Y/5Y/…) 축이 없으므로 **지어내지 않고** 있는 셋을 세운다(§6).
 * ② **Holdings by Holder** — 왼쪽, 줄 둘을 통째로. 「By Issue」가 **이 판 안의 보기
 *    토글**로 접혔다 [OWNER 2026-12-01 11:10 §7.1] ⇒ 보기 넷: `보유자 · 대차 · 잔고 ·
 *    순매수`. 따로 판을 세우지 않는다.
 * ③ **Share of Listed Amount - Dot Plot** — 오른쪽 위.
 *    ⚠ 목업은 **주체 일곱 줄**로 그렸지만 「상장잔액 대비 비중」은 **주체 축이 없다** —
 *      진짜 보유 스톡이 창고에 **외국인 하나**뿐이고(`ktb_lending_balance.frgn_balance`)
 *      그 축은 **종목군 셋**(합계·국고·통안)이다. 주체 아홉의 `잔고수량` 은 보유가 아니라
 *      상장 이후 **누적 순매수**라 상장잔액으로 나누면 거짓이다 ⇒ 있는 축으로 세운다.
 * ④ **Lending and Maturity Mix - Dot Plot** — 오른쪽 아래, **점 플롯 둘이 나란히**.
 *    왼쪽 = 대차 잔량 ÷ 발행잔액 %, 종목별 · 오른쪽 = **외국인 만기 구성 %**.
 *    ⛔ **만기 구성은 창고에 없다** ⇒ 오른쪽은 **없는 idiom**(`Absent`)이다. 아래 ★★★.
 *
 * ★★★ **「외국인 만기 구성」은 못 지었다 — 축이 창고에 없다**(실측 2026-12-01).
 * ✅ **2026-12-02 에 열렸다** [OWNER A.5] — 아래 글은 **기록**이다. 「축이 없다」가
 *   아니라 **두 표를 안 이었던 것**이었다: `infomax.국고통_외국인_잔고수량`(종목별 잔고,
 *   439종목 · 2005~2026-12-01)과 발행 원장(`ktb_issue_info` ∪ `msb_issue_info`)이
 *   마지막 날 **153/153 붙는다**(실측). 셈은 `dump_flow_monitor.py::frgn_mix_block`.
 *   아래는 그 전에 적어 둔 까닭이다 —
 *   가장 가까운 것이 `flow_monitor.maturity` 인데 그것은 구간별 **순매수 흐름**이다:
 *   억원 · 5·20거래일 **합** · `from 2026-11-02`(스무 날 남짓) · 주체 열하나 × 구간 여섯.
 *   **구성비가 아니다.** 같은 이름표를 붙이면 없는 양을 지어내는 것이다.
 *   열리는 길은 UI 가 아니라 **덤프**다 — `dump_flow_monitor.py::frgn_block()` 이 이미
 *   ISIN 마다 `frgn_balance` 를 읽고 같은 파일의 `bucket_of()` 가 `만기일` 을 쪼개므로
 *   **덤프 한 번**이면 열린다(= 별도 커밋 · 오너 결정).
 *
 * ★★★ **대차에는 보유자 축이 없다**(`spec/flow.md` Q-4 미결) — 네 표가 든 축은 **종목 ×
 *   유형**뿐이다. ⇒ ④ 의 왼쪽 점 플롯은 범주가 **종목**이고 「보유자별 대차」는 안 짓는다.
 *
 * ★ 왼쪽 판이 **제 줄만큼만** 선다 — 목업은 747px 로 그렸지만 「빈 흰 자리 없다」
 *   ([OWNER 2026-11-23] · `check_flow_hscroll` ⑤ 천장 40px)가 목업을 이긴다(§0 ③).
 *   ⚠ **이 선택에 값이 붙는다 — 독립 리뷰가 짚었다**(2026-12-01): 판을 줄 키로 줄이면
 *     판 «안»의 빈자리는 0 이 되지만 **판 밑 쪽의 빈자리**(실측 1920×911 에서 ~385px)가
 *     생기고, 그것은 `check_flow_hscroll` ⑤ 가 **안 보는 자리**다 — 잰 빈자리를 **못 재는
 *     빈자리로 옮긴** 셈이다. 그리고 안 드는 줄은 「외 N」 뒤로 간다(보유 보기 외 1 ·
 *     종목 보기 외 131).
 *   ⚠ 더 나은 길이 **규칙으로는 이미 열려 있다** — [OWNER 2026-11-03, 2026-12-01 10:06 에
 *     다시 적용] 「패널 «안»의 세로 스크롤은 **허용**」. 그러면 판이 목업의 키를 다 쓰고
 *     줄도 안 잃는다. **그런데 `check_flow_hscroll` ③ 이 안쪽 세로 넘침을 결함으로 센다**
 *     (그 자는 2026-11-23 판 규칙을 담고 있다) ⇒ 규칙과 자가 **서로 어긋난다.**
 *     자를 고치는 것은 이 울타리 밖이라 **대기줄에 올렸고** 지금은 자를 따랐다.
 */

/** 그림에 서는 계열·점의 상한 — `DESIGN_SPEC` §11. */
const MAX_PICK = 8

/* ★★★ **줄 키가 한 가지가 됐다** [lane-c · 2026-12-02]. 여기 있던 `HOLD_ROW_H = 49` 는
 *   변화 칸(`ChgCell`)이 **한 칸에 두 줄**이라 생긴 수였고, 그것이 이 화면의 줄을 수급의
 *   **30** 과 다르게 만든 뿌리였다. 변화를 **열 둘**(변화 · %)로 가르고 한 줄로 적으니
 *   줄이 `_fit.ROW_H` 하나로 모인다 — 한 쌍의 두 화면이 같은 줄 키로 선다.
 *   ⚠ 「절대와 % 를 같이 적는다」는 **지켜진다** — 자리가 두 줄에서 두 열로 바뀌었을 뿐이다.
 *     색은 여전히 **한 칸에 하나**다(§2.2 — % 가 서면 % 가 받는다). */

/** ② 의 보기 넷 — 목업의 「By Issue」가 **판이 아니라 보기**로 접힌 자리. */
const VIEWS = [
  {id: 'holder', label: '보유자'},
  {id: 'lend', label: '대차'},
  {id: 'hold', label: '잔고'},
  {id: 'net', label: '순매수'},
] as const
type ViewId = (typeof VIEWS)[number]['id']

/** 만기 구성 줄의 **이름 칸** — 「10Y 초과」(여섯 글자)가 한 줄에 드는 폭. */
const MIX_LABEL_W = 72
/** 같은 줄의 **% 칸** — 정의역이 `100.0%` 다(오늘 값이 아니라 가장 넓은 값). */
const MIX_PCT_W = 52

export function HoldingsBoard({
  lend,
  frgn,
  frgnMix,
  view,
  src,
  issues,
  unit,
  asof,
  windows,
}: {
  lend: FlowLendView
  frgn: FlowFrgnView
  frgnMix: FrgnMixView
  view: HoldingsView
  src: FlowSrcView | null
  /** 종목 줄 — **서버가 주체마다 미리 센다**(화면은 셈하지 않는다). */
  issues: Record<string, {hold: SrcIssueRow[]; net: SrcIssueRow[]}>
  unit: string
  asof: string
  windows: readonly {id: HoldWindow; label: string; days: number}[]
}) {
  const [win, setWin] = useStickyOne<HoldWindow>('flow.holdings.win', 'd1', windows.map((w) => w.id))
  const winLabel = windows.find((w) => w.id === win)?.label ?? ''

  /* ── ① 고르개 띠 — 종목군(있는 셋) ─────────────────────────────────────── */
  const types = lend.types.length > 0 ? lend.types : [{id: '전체', label: '전체'}]
  const [type, setType] = useStickyOne<string>(
    'flow.holdings.type',
    types[0]?.id ?? '전체',
    types.map((t) => t.id),
  )

  /* ── 왼쪽: 보유자 체크 표 ─────────────────────────────────────────────── */
  const cumRows = [...view.rows, view.total]
  const [checked, setChecked] = useStickyList('flow.holdings.rows', ['외국인'])
  const ids = [...cumRows.map((r) => r.subject), ...frgn.rows.map((r) => `frgn:${r.id}`)]
  const live = checked.filter((id) => ids.includes(id))
  const picked = live.length > 0 ? live : ids.slice(0, 1)
  const toggle = (id: string) =>
    setChecked(
      picked.includes(id)
        ? picked.filter((x) => x !== id)
        : picked.length >= MAX_PICK
          ? picked
          : [...picked, id],
    )

  /*  초점 주체 — **왼쪽 표에서 처음 체크한 줄**이다. 아홉 열을 한 표에 펴면 916px 라
      가로로 구른다(금지) ⇒ 한 사람씩 본다(Bloomberg HDS 의 `Holder Group`). */
  const focus = picked.find((id) => !id.startsWith('frgn:')) ?? null
  const can = {
    hold: focus != null && (src?.hold.includes(focus) ?? false),
    net: focus != null && (src?.net.includes(focus) ?? false),
  }
  const [wantView, setView] = useStickyOne<ViewId>('flow.holdings.view', 'holder', [
    'holder',
    'lend',
    'hold',
    'net',
  ])
  //   고른 보기가 이 주체에 없으면 **보유자로 돌아간다** — 빈 표를 세우지 않는다.
  const vw: ViewId =
    (wantView === 'hold' && !can.hold) || (wantView === 'net' && !can.net) ? 'holder' : wantView
  const srcRows = focus ? (issues[focus]?.[vw === 'net' ? 'net' : 'hold'] ?? []) : []

  /*  ★★★ 레일의 **키**는 잰 상자에서 나온다 — 열에 판이 **하나뿐**이라 `fullFit` 이다
      (`monitorFit` 은 아래 그림 자리로 300px 을 떼므로 여기선 줄을 덜 그린다).
      ★★★ 그리고 **판 머리도 잰다**(`useHeadH`) — 한 판을 보기 넷이 나눠 쓰므로 머리가
      보기마다 접혀 54 / 80 / 107 로 갈린다(실측). 상수로 박으면 그 차가 안쪽 스크롤이다. */
  const {avail, ref: availRef} = useAvail()
  const {headH, ref: headRef} = useHeadH()
  //   아직 못 쟀으면 **가장 큰 쪽**을 가정한다 — 모자라게 잡으면 그 칠에서 표가 구른다.
  const chrome = (headH ?? 152) + TABLE_CHROME
  //   ★ 줄 키는 **보기와 무관하게 하나**다 — 변화 칸을 두 열로 가른 뒤로 보유자 줄도 30 이다.
  const rowH = ROW_H
  /*  ★★★ **떼는 자리와 더하는 자리가 같아야 한다** — 2026-12-01 에 여기서 7px 이 샜다.
      앞 판은 묶음 머리를 **하나만 떼고**(`37 * extraHead`) 판 키에는 **둘을 더해서**
      (`37 * headsShown`) 판이 상자보다 커졌다 ⇒ `check_scroll` 이
      **`flow/holdings@1920x911 본문 7px 넘침`**(묶는 창 — 관문을 떨어뜨린다)으로 잡았다.
      ⇒ 그 보기가 **세울 수 있는 묶음 수**를 떼고, 판 키에는 **실제로 선 수**를 더한다
        (`headsShown ≤ groupHeads` 라 판은 상자를 넘을 수 없다). */
  const groupHeads = vw === 'holder' ? 2 : 1
  const total =
    vw === 'holder'
      ? cumRows.length + frgn.rows.length
      : vw === 'lend'
        ? (lend.byType[type]?.length ?? 0)
        : srcRows.length
  /*  ★★★ **줄 수는 두 화면이 같은 자로 센다** [OWNER 2026-12-02 5 「both screens share one
      height rule」]. 앞 판은 이 자리에서 **제 셈을 따로** 적고 있었고(`avail − chrome −
      37 * groupHeads`) 수급은 `fullFit` 을 불렀다 — 같은 물음을 두 꼴로 적으면 한 꼴이
      반드시 틀린다(2026-12-01 의 7px 이 그 꼴이었다).
      ⇒ `rowCap` 하나로 모았다. **테두리만 여기서 준다** — 이 판은 보기 넷이 나눠 써서
        머리가 54/80/107 로 갈리므로 상수가 아니라 **잰 수**여야 한다(`useHeadH`). */
  const {cap: show} = rowCap({total, avail, chrome, rowH, groupHeads})
  const cumShown = vw === 'holder' ? cumRows.slice(0, show) : []
  const frgnShown = vw === 'holder' ? frgn.rows.slice(0, Math.max(0, show - cumShown.length)) : []
  const shown = vw === 'holder' ? cumShown.length + frgnShown.length : Math.min(total, show)
  const hidden = Math.max(0, total - shown)
  /*  ★★★ **판 키를 안 짓는다** [lane-c · 2026-12-02]. 여기 있던 `leftH` 는 판을 **줄 수**에
      맞춰 세우던 수인데, 그러면 줄이 적은 날 판이 화면 중간에서 끝난다(수급이 그랬다).
      두 화면 다 `StackItem size="fill"` 로 **바닥까지** 세운다 ⇒ 키를 셈할 일이 없고,
      위의 `show`(잰 상자 ÷ 줄 키)가 **안쪽 스크롤을 막는 자**로 그대로 남는다.
      ⚠ 줄 키가 하나(30)가 된 뒤라 묶음별로 따로 셀 일도 없어졌다 — 2026-12-01 의
        「49 와 30 을 섞어 7px 이 샜다」는 자리가 **원인째** 사라졌다. */

  const holderGroups: DenseGroup[] = [
    {
      id: 'cum',
      label: `누적 순매수 (상장 이후) · 주체별 (${unit})`,
      note: asof,
      tip: '\'잔고수량\'은 보유가 아니라 상장 이후 누적 순매수다(은행 음수 행 50.9%). 상장잔액으로 나누지 않는다.',
      rows: cumShown.map((r) => ({
        id: r.subject,
        label: r.subject,
        cells: [
          r.level == null ? MISSING : signed(r.level),
          /*  변화는 **열 둘 · 한 줄 · 화살표 없음**. 글자는 옛 `_fmt::flowDeltaText` 그대로라
              수가 안 움직이고, 색 고르기만 공유 칸이 진다. */
          <ChgCell
            key="chg"
            abs={r.chg[win] ?? null}
            absText={flowDeltaText(r.chg[win])}
            pct={r.pct[win]}
            good="up"
            ofRate={false}
            split="abs"
          />,
          <ChgCell
            key="pct"
            abs={r.chg[win] ?? null}
            absText={flowDeltaText(r.chg[win])}
            pct={r.pct[win]}
            good="up"
            ofRate={false}
            split="pct"
          />,
          <RangeRuler
            key="p1y"
            pct={r.p1y}
            label={`${r.subject} 1년 자리 ${r.p1y == null ? MISSING : `${level(r.p1y, 1)}%`}`}
            tip={rangeTip(r.subject, r.p1y, r.band1y, unit)}
          />,
        ],
        tip: `${r.subject} · ${winLabel} ${signed(r.chg[win])} ${unit} · 1년 자리 ${r.p1y == null ? MISSING : `${level(r.p1y, 1)}%`} · 연속 ${r.streak === 0 ? MISSING : signed(r.streak)}`,
      })),
    },
    {
      id: 'frgn',
      label: '외국인 보유 비중 · 상장잔액 대비 (%)',
      note: frgn.tag,
      tip: `진짜 보유(ktb_lending_balance.frgn_balance) ÷ 상장잔액. ${frgn.note}`,
      rows: frgnShown.map((r) => ({
        id: `frgn:${r.id}`,
        label: r.label,
        cells: [
          r.shareText,
          /*  ⚠ 비중은 **그 자체가 비율**이라 % 줄을 안 세운다(`ChgCell.ofRate`) ⇒ 여기서는
              창 변화 대신 **창 점수**를 적는다(자료가 219관측이라 창 변화의 1년 자리가 없다). */
          <ScoreCell
            key="z"
            fill={r.wins[0]?.fill}
            text={r.wins[0]?.text ?? MISSING}
            tip={`${r.label} 1주 점수 ${r.wins[0]?.text ?? MISSING}σ`}
            good="none"
          />,
          //   % 열은 이 묶음에 **없다** — 비중의 % 변화는 %p 라 같은 열에 못 선다.
          null,
          /*  ★ 여기만 **자를 안 그린다.** 이 원천은 관측 219일이라 1년 창이 **안 찼고**
              `pctText` 가 `n/a` 다. 빈 자에 점을 안 찍으면 되지 않느냐 — 그러면 자는
              「0~100 자리 중 어디인지 모른다」가 아니라 **「띠는 있는데 값이 없다」**로
              읽힌다. 「0 과 아직 못 잰다를 섞지 않는다」 ⇒ 글자가 그대로 말한다. */
          r.pctText,
        ],
        tip: `${r.label} · 상장잔액 ${signed(r.listedEok)} 억원 · 외국인 ${signed(r.frgnEok)} 억원 · 종목 ${r.codes ?? MISSING} · 관측 ${frgn.obs}일`,
      })),
    },
  ]

  const table =
    vw === 'holder'
      ? {columns: HOLD_COLUMNS, groups: holderGroups}
      : vw === 'lend'
        ? lendTable(lend, type, show)
        : srcTable(vw, focus ?? MISSING, srcRows.slice(0, show), total, src)

  /*  ★★★ 레일 폭은 **두 화면이 같이 쓰는 상수**(`_fit.RAIL_W`)다 [lane-c · 2026-12-02].
      앞 판은 보기 넷 중 가장 넓은 것에 맞춰 **이 화면에서만** 폭을 냈고(실측: 대차 보기가
      가장 넓어 658), 수급은 914 였다 — 한 쌍의 왼쪽 판이 탭을 오갈 때마다 움직였다.
      ⚠ 「보기 넷 가운데 가장 넓은 것보다 좁으면 가로로 구른다」는 **여전히 참**이다 —
        그래서 `guards/flow-pair.test.ts` 가 `denseWidth` 를 불러 네 보기와 수급의 표를
        **다 재서** `RAIL_W` 와 댄다. 상수로 바꾼다고 그 조건이 사라지는 것이 아니다. */

  /* ── ③ Share of Listed Amount - 52주 범위 플롯(풋볼 필드) ─────────────────── */
  /*  ⚠ 줄은 **종목군 셋**이다(주체가 아니다 — 머리말 ③).
      ★★★ **점 하나에서 풋볼 필드로** [OWNER 2026-12-02 2.1]. 앞 판의 주석은 「빈
        동그라미와 1년 띠는 공유 부품을 고쳐야 열리고 그 파일은 울타리 밖」이었고,
        그 울타리가 2.1 로 열렸다(`src/ui/chart/RangePlot.tsx`).
      ⚠ **이 원천은 창이 짧다** — 2026-01-02 부터라 관측이 221일(실측)이고 52주(250일)에
        못 미친다. [OWNER 2.1] 「use the available window and state it in the panel meta
        and tooltip」 ⇒ 띠를 **있는 창**으로 재고 그 사실을 판 머리와 말풍선이 적는다.
        (그래서 `lib/flowmonitor.ts::shareRows` 가 바닥을 20 으로 내려 부른다.) */
  const shareDots: RangePlotRow[] = useMemo(() => {
    return frgn.rows.flatMap((r) => {
      const b = r.band5
      if (b == null) return []
      return [
        {
          id: r.id,
          label: r.label,
          lo: b.lo,
          hi: b.hi,
          q1: b.q1,
          q3: b.q3,
          med: b.med,
          now: b.now,
          prevM: b.prevM,
          /*  ★★★ **점 색은 «범위 안 자리»가 정한다** [OWNER 2026-12-02 2.1]
              「Filled dot = current, **green when favorable for a long-bond view**,
              red when unfavorable, **gray between the 40th and 60th percentile**.
              대차 reversed.」
              ⚠ **`CLAUDE.md` 의 「포지션 부호는 `good:'none'`」과 부딪치는 자리다.**
                그 규칙은 「수취냐 지급이냐」라는 **부호**를 말하고, 여기서 칠하는 것은
                부호가 아니라 **제 52주 범위의 어디쯤인가**다 — 높으면 그 주체의 수요가
                센 쪽이고 그것이 롱에 유리하다. 그리고 2.1 이 **더 늦고 이 판을 집어
                말한다**(`OWNER_RULES` §0 선후) ⇒ 칠한다.
              ★ 가운데 40~60% 는 **회색**이라 「애매한 자리」가 색을 안 얻는다. */
          good: 'up' as const,
          nowText: r.shareText,
          prevText: b.prevText,
          loText: b.loText,
          hiText: b.hiText,
          medText: b.medText,
          rank: b.rank,
          obs: b.obs,
          full: b.full,
          asof: frgn.tag,
          note: `1주 점수 ${r.wins[0]?.text ?? MISSING}σ · 상장잔액 ${signed(r.listedEok)} 억원 · 외국인 ${signed(r.frgnEok)} 억원`,
        },
      ]
    })
  }, [frgn.rows, frgn.tag])

  /* ── ④ 왼쪽 점 플롯 — 대차 잔량 ÷ 발행잔액 %, 종목별 ───────────────────── */
  /*  ★★★ **여섯 줄이다 — 여덟이 아니다.** 목업의 왼쪽 점 플롯이 **여섯 줄**이고, 그
      수가 이름표를 지킨다: 이 판의 그림은 1920×911 에서 **224px** 라 여덟이면 한 줄
      **28px** 이고 recharts 가 y 눈금을 건너뛴다 — 실측에서 **점 여덟에 이름표 넷**이었다
      (수급의 그 결함과 **같은 종류**이고, 같은 날 두 번째다). 여섯이면 37px 이다.
      ⚠ 줄 수를 늘리려면 **판 키부터** 늘려라 — 늘리지 않고 줄만 늘리면 이름표가 조용히
        사라진다(값 관문도 칠한-점 자도 그것을 못 본다 · 사람이 사진에서 잡았다). */
  const lendDots: RangePlotRow[] = useMemo(() => {
    return (lend.byType[type] ?? [])
      .slice(0, 6)
      .flatMap((r: LendRowView) => {
        const b = r.band5
        if (b == null) return []
        return [
          {
            id: r.code,
            label: r.short,
            lo: b.lo,
            hi: b.hi,
            q1: b.q1,
            q3: b.q3,
            med: b.med,
            now: b.now,
            prevM: b.prevM,
            /*  ★★★ **대차는 뒤집혀 있다** [OWNER 2026-12-02 색 문법 「대차 rising =
                red」 · 2.1 「대차 reversed」]. 대차 잔량이 늘면 **숏이 쌓인 것**이라
                원화 채권 롱에 불리하다 ⇒ 올라가면 빨강이다(`good:'down'`).
                ⚠ 뒤집는 일을 **부르는 쪽**이 말한다 — 부품이 줄 이름을 보고 추측하면
                  다음에 비슷한 줄이 생길 때 조용히 틀린다. */
            good: 'down' as const,
            nowText: r.ratioText,
            prevText: b.prevText,
            loText: b.loText,
            hiText: b.hiText,
            medText: b.medText,
            rank: b.rank,
            obs: b.obs,
            full: b.full,
            asof: lend.asof ?? MISSING,
            note: `일주일 전 ${r.prevText} · 1주 점수 ${r.wins[0]?.text ?? MISSING}σ`,
          },
        ]
      })
  }, [lend.byType, lend.asof, type])

  /* ── ④ 보기 토글 — 점 플롯(목업) ↔ 대차 시계열 ─────────────────────────── */
  /*  ★ 시계열을 **지우지 않는다** — Δ잔량과 신규·상환·순증의 어긋남(750일 중 426일만
      맞는다)은 이 화면에만 있는 사실이고, 그 자료를 아무도 안 읽으면 덤프가 고아가 된다
      (`check_dump_consumers`). 목업의 기본 꼴은 **점 플롯**이고 시계열은 그 뒤에 있다. */
  const [mix, setMix] = useStickyOne<'dots' | 'series'>('flow.holdings.mix', 'dots', [
    'dots',
    'series',
  ])
  const [lendWin, setLendWin] = useStickyOne<LendWindow>(
    'flow.holdings.lend',
    '1Y',
    LEND_WINDOWS.map((w) => w.id),
  )
  const chart = view.lending ? lendSeries(view.lending, lendWin, unit) : null

  /*  ★ 대차 시계열의 **국면 띠** [OWNER 2026-12-02 2.2]. Δ잔량 위에서 재고 **뒤집는다**
      — 잔량이 늘면 숏이 쌓인 것이라 매도 우위다. 셈은 `lib/flowmonitor.ts` 한 곳이다.
      ⚠ 훅이라 **조건 밖**에 둔다(보기 토글 안에 넣으면 훅 차례가 바뀐다). */
  const lendRegime = useMemo(
    () => (chart == null ? null : regimeBands(chart.dBalance, true)),
    [chart],
  )


  /* ── ① 고르개 띠 ───────────────────────────────────────────────────────── */
  /*  ★★★ **고르개는 한 부품이다** [lane-c · 2026-12-02]. 이 화면은 `SegmentedControl`
      (회색 통)을 셋, 수급은 `ToggleButtonGroup`(알약)을 썼다 — **같은 날 같은 커밋에서
      두 부품**이 갈렸고, 승인 목업은 두 화면 다 **알약 칩**을 그린다(SUMMARY.md ① ·
      「6 pill toggle chips」). ⇒ 둘 다 `ToggleButtonGroup size="sm"` 으로 모은다.
      ⚠ 한 번에 하나만 켜는 고르개는 `type` 을 안 준다(기본이 `single`). 그러면 켜진 것을
        다시 눌렀을 때 `null` 이 오므로 **직전 값을 지킨다** — 축이 비면 빈 화면이 된다. */
  const bar = (
    <HStack gap={3} vAlign="center" wrap="wrap">
      <ToggleButtonGroup
        label="종목군"
        value={type}
        onChange={(v) => {
          if (v != null) setType(v)
        }}
        size="sm"
      >
        {types.map((t) => (
          <ToggleButton key={t.id} value={t.id} label={t.label} />
        ))}
      </ToggleButtonGroup>
      <ToggleButtonGroup
        label="보기"
        value={vw}
        onChange={(v) => {
          if (v != null) setView(v as ViewId)
        }}
        size="sm"
      >
        {VIEWS.filter(
          (v) =>
            v.id === 'holder' ||
            v.id === 'lend' ||
            (v.id === 'hold' && can.hold) ||
            (v.id === 'net' && can.net),
        ).map((v) => (
          <ToggleButton key={v.id} value={v.id} label={v.label} />
        ))}
      </ToggleButtonGroup>
      <ToggleButtonGroup
        label="창"
        value={win}
        onChange={(v) => {
          if (v != null) setWin(v as HoldWindow)
        }}
        size="sm"
      >
        {windows.map((w) => (
          <ToggleButton key={w.id} value={w.id} label={w.label} />
        ))}
      </ToggleButtonGroup>
      <Text type="supporting" color="secondary">
        {`고른 종목군: ${types.find((t) => t.id === type)?.label ?? type} · 대차 점 플롯과 '대차' 보기가 이것을 따른다. 상장잔액 대비 비중은 오른쪽 위에 종목군별로 표시된다`}
      </Text>
    </HStack>
  )

  return (
    <VStack gap={2} height="100%">
      <StackItem size="static">{bar}</StackItem>
      <StackItem size="fill">
        <Columns
          gap={2}
          cols={[
            {
              key: 'rail',
              w: RAIL_W,
              body: (
                <VStack gap={2} height="100%" ref={availRef}>
                  {/*  `headRef` 가 이 안의 `[data-panel-head]` 를 잡아 **머리 키를 잰다** —
                       판 키를 못박지 않게 됐어도 **줄 수**(`show`)는 여전히 그 수에 달렸다. */}
                  <StackItem size="fill">
                    <VStack height="100%" ref={headRef}>
                      <DenseTable
                        id="flow.holders"
                        title="Holdings by Holder"
                        source={viewSource(vw, asof, lend, src, focus, type)}
                        info={holderInfo(vw, focus, can, src, frgn)}
                        columns={table.columns}
                        groups={table.groups}
                        checked={vw === 'holder' ? picked : []}
                        onToggle={vw === 'holder' ? toggle : () => undefined}
                        max={MAX_PICK}
                        /*  ★★★ 판 머리에는 **「외 N」만** 둔다 — 레일이 568px 이라
                            고르개 셋을 여기 세우면 머리가 **두세 줄로 접히고** 그만큼
                            몸통이 줄어 표가 안쪽에서 구른다(실측 2026-12-01: 잔고·순매수
                            보기에서 `반 줄 2 · 안쪽 스크롤 1`, 네 자리 × 두 창).
                            ⇒ 보기·창 고르개는 **전폭 띠**(①)로 올렸다. 「By Issue」는
                            그래도 **판이 아니라 보기**다 — 오너가 정한 것은 그것이다. */
                        actions={<More n={hidden} />}
                      />
                    </VStack>
                  </StackItem>
                </VStack>
              ),
            },
            {
              key: 'right',
              body: (
                <VStack gap={2} height="100%">
                  {/*  ★★★ 목업의 줄 키 그대로 — `grid-rows: 36px 400px 1fr`(수급은 420).
                       둘 다 `fill` 로 두면 자리가 **317 / 389** 로 갈려(실측 1920×911)
                       목업과 어긋나고, 범주가 늘면 y 눈금이 건너뛰기 시작한다
                       (수급에서 **점 일곱에 이름표 넷**이 그렇게 났다).
                       ★★★ [lane-c · 2026-12-02] **400 을 `dotPanelH` 가 대신한다.** 이 판의
                         줄은 **셋**인데 400px 이라 점 셋이 상자에 떠 있었다 — 못박은 수는
                         줄이 적을 때 틀리고 많을 때도 틀린다. 줄에서 키를 지으면 둘 다
                         안 난다. 남는 키는 아래 판이 받는다(그 판은 여섯 줄이다). */}
                  <StackItem size="static">
                    <VStack height={dotPanelH(shareDots.length)}>
                    <Panel
                      id="flow.holddot"
                      title="Share of Listed Amount - Dot Plot"
                      source={`${frgn.tag} · %`}
                      info={`줄마다 제 52주 범위를 0~100% 로 편 범위 그림이다. 옅은 회색 막대가 최저에서 최고까지, 짙은 띠가 25~75분위, 작은 눈금이 중앙값이고, 찬 동그라미가 지금 빈 동그라미가 한 달 전이다. 값은 진짜 보유(ktb_lending_balance.frgn_balance) 나누기 상장잔액이다. 범주는 종목군이고 주체가 아니다. DB 의 보유 스톡이 외국인 하나뿐이라 주체 축이 없다. 주체 아홉의 '잔고수량'은 상장 이후 누적 순매수라 상장잔액으로 나누면 거짓이다. 찬 동그라미 색은 그 줄의 범위 안 자리가 정한다 - 위쪽이면 초록 아래쪽이면 빨강이고 가운데 40에서 60퍼센트는 회색이다. ${frgn.note} 관측 ${frgn.obs}일, 52주(250일)에 못 미쳐 있는 창으로 구했고 툴팁이 줄마다 그 수를 적는다.`}
                      fill
                    >
                      {shareDots.length > 0 ? (
                        <RangePlot rows={shareDots} valueName="상장잔액 대비 비중" />
                      ) : (
                        <Text type="supporting" color="secondary">
                          점 0 · 비중을 구하지 못한다
                        </Text>
                      )}
                    </Panel>
                    </VStack>
                  </StackItem>
                  <StackItem size="fill">
                    <Panel
                      id="flow.lendchart"
                      title="Lending and Maturity Mix - Dot Plot"
                      source={`${lend.asof ?? MISSING} · ${lend.days}일`}
                      info={`왼쪽 = 대차 잔량 ÷ 발행잔액 %, 종목별(고른 종목군 ${type} · 그 종목군 ${(lend.byType[type] ?? []).length}개 가운데 비율 순 최대 여섯까지 그린다 - 판 높이가 그보다 더 받으면 이름표가 사라진다. 1년 띠를 못 구하는 종목은 띠 없이 못 그리므로 지금 표시되는 줄은 ${lendDots.length}개다). 대차가 늘면 숏이 쌓인 것이라 빨강이다. 오른쪽 = 외국인 만기 구성 · 종목별 외국인 잔고를 그 종목의 잔존만기로 묶은 구성비다. 원천은 infomax.국고통_외국인_잔고수량 과 발행 원장(ktb_issue_info · msb_issue_info)이고 잔존만기는 만기일에서 기준일을 뺀 수다. 줄마다 툴팁이 구간 정의와 기준일을 적는다. '대차 시계열' 보기는 잔량과 그 하루 변화 Δ잔량이고, 순증(신규−상환)은 Δ잔량과 750일 중 426일만 맞으므로 툴팁에 있다. 그 보기의 세로 띠가 국면이다 - Δ잔량의 20일 합이 제 1년 분포에서 위쪽이면 잔량이 느는 쪽이라 매도 우위(옅은 빨강)이고 아래쪽이면 매수 우위(옅은 초록)다.`}
                      actions={
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <ToggleButtonGroup
                            label="그림"
                            value={mix}
                            onChange={(v) => {
                              if (v != null) setMix(v as 'dots' | 'series')
                            }}
                            size="sm"
                          >
                            <ToggleButton value="dots" label="점 플롯" />
                            <ToggleButton value="series" label="대차 시계열" />
                          </ToggleButtonGroup>
                          {mix === 'series' ? (
                            <ToggleButtonGroup
                              label="기간"
                              value={lendWin}
                              onChange={(v) => {
                                if (v != null) setLendWin(v as LendWindow)
                              }}
                              size="sm"
                            >
                              {LEND_WINDOWS.map((w) => (
                                <ToggleButton key={w.id} value={w.id} label={w.label} />
                              ))}
                            </ToggleButtonGroup>
                          ) : null}
                        </HStack>
                      }
                      fill
                    >
                      {mix === 'dots' ? (
                        <Columns
                          gap={2}
                          cols={[
                            {
                              key: 'lend',
                              body: (
                                <VStack gap={1} height="100%">
                                  <Text type="supporting" color="secondary">
                                    대차 잔량 / 발행잔액 %, 종목별
                                  </Text>
                                  <StackItem size="fill">
                                    {lendDots.length > 0 ? (
                                      <RangePlot rows={lendDots} valueName="발행잔액 대비" />
                                    ) : (
                                      <Text type="supporting" color="secondary">
                                        점 0 · 대차 덤프 미수신
                                      </Text>
                                    )}
                                  </StackItem>
                                </VStack>
                              ),
                            },
                            {
                              /*  ★★★ **폭을 못 박는다 — 안 박으면 점 플롯이 사라진다.**
                                  실측 2026-12-01(리뷰어가 사진에서 먼저 잡았다): 둘 다
                                  `fill` 로 두면 이 쪽의 **글자가 min-content 로 버텨**
                                  왼쪽 그림이 **130px**(y 이름표 폭)까지 눌리고 **동그라미가
                                  0개**가 된다 — 패널은 1206px 인데. ⚠ 그때도
                                  `painted > 0` 이었다(자가 이름표를 셌다) ⇒ **초록이
                                  아무것도 증명하지 않은** 또 한 자리.
                                  ⇒ 없는 쪽은 **좁게 못 박고** 그림이 남는 폭을 먹는다. */
                              key: 'mty',
                              //   목업의 안쪽 쪽폭이 `386px 386px` 다 ⇒ 없는 쪽을 **386** 에
                              //   맞춘다. 그림 쪽은 `fill` 로 남는 폭을 먹는다(둘 다 `fill` 로
                              //   두면 이 쪽 글자가 min-content 로 버텨 그림이 130px 로 눌린다).
                              w: 386,
                              body: (
                                <VStack gap={1} height="100%">
                                  <Text type="supporting" color="secondary">
                                    외국인 만기 구성 %
                                  </Text>
                                  <StackItem size="fill">
                                    {/*  ★ 까닭을 **화면에 적지 않는다** — 「못 그린 것」은
                                         문서로만이다([OWNER 2026-11-09] · §1). 원천 파일
                                         이름과 셈의 사정은 `docs/SHARED_QUEUE.md` 의
                                         「외국인 만기 구성」 줄과 이 파일 머리말에 있다.
                                         §7.1 이 승인한 꼴은 **틀 + 「데이터 준비 중」**이다.
                                         ★ [lane-c · 2026-12-02] **자료 날짜를 붙였다.** 표준
                                           빈 상태(`Absent`)는 맞았는데 「언제 것이 없다는
                                           말인가」가 빠져 있었다 — 날짜 없는 빈 칸은 「이
                                           화면이 고장났다」로 읽힌다. 원천 이름은 **덤프가
                                           이미 읽는 표**이고(없는 것은 그 표가 아니라 만기
                                           구간별 «집계»다) 날짜는 대차 덤프의 기준일이다. */}
                                    {frgnMix == null ? (
                                      <Absent
                                        kind="not-computed"
                                        what="만기 구간별 외국인 보유 구성비"
                                        source="ktb_lending_balance"
                                        asof={lend.asof ?? MISSING}
                                      />
                                    ) : (
                                      /*  ★★★ **「창고에 없다」가 틀렸다** [OWNER 2026-12-02 A.5].
                                          이 칸은 「만기 구간별 외국인 보유 구성비 — 창고에 그
                                          축이 없다」로 닫혀 있었다. 실측: 종목별 잔고
                                          (`국고통_외국인_잔고수량`)와 발행 원장
                                          (`ktb_issue_info` ∪ `msb_issue_info`)이 **153/153
                                          붙는다** ⇒ 축이 없던 것이 아니라 **두 표를 안 이었던
                                          것**이다. 셈은 덤프가 한다(화면은 셈하지 않는다). */
                                      <VStack gap={1}>
                                        {frgnMix.rows.map((r: FrgnMixRow) => (
                                          <Tooltip
                                            key={r.id}
                                            content={`${r.label} · 외국인 보유 ${r.qtyText} · 구성비 ${r.pctText} · 종목 ${r.codes}. ${frgnMix.bucketDef}. 기준일 ${frgnMix.asof} · 원천 ${frgnMix.source}`}
                                          >
                                            <HStack gap={2} vAlign="center">
                                              <StackItem>
                                                <VStack width={MIX_LABEL_W}>
                                                  <Text type="supporting" textWrap="nowrap">
                                                    {r.label}
                                                  </Text>
                                                </VStack>
                                              </StackItem>
                                              <StackItem size="fill">
                                                {/*  ★ 막대는 **구성비**다 — 색을 안 입힌다
                                                     (구성비는 좋/나쁨이 없다 · `good:'none'`). */}
                                                <PosBar pct={r.pct} label={`${r.label} 구성비`} isDecorative />
                                              </StackItem>
                                              <StackItem>
                                                <VStack width={MIX_PCT_W}>
                                                  <Text
                                                    type="supporting"
                                                    hasTabularNumbers
                                                    textWrap="nowrap"
                                                  >
                                                    {r.pctText}
                                                  </Text>
                                                </VStack>
                                              </StackItem>
                                            </HStack>
                                          </Tooltip>
                                        ))}
                                        <Text type="supporting" color="secondary">
                                          {`${frgnMix.asof} · 종목 ${frgnMix.codes} · ${frgnMix.bucketDef}`}
                                        </Text>
                                      </VStack>
                                    )}
                                  </StackItem>
                                </VStack>
                              ),
                            },
                          ]}
                        />
                      ) : chart && chart.dates.length > 0 ? (
                        /*  ★ [OWNER 2026-12-02 2.2] 「rule in the tooltip and FLOW doc …
                            **Report the share of shaded days**」 — 수를 화면이 적는다.
                            글자는 `regimeRuleText` 한 자리에서 나온다(두 자리에 안 적는다). */
                        <VStack gap={1} height="100%">
                          <Text type="supporting" color="secondary">
                            {lendRegime == null ? '' : regimeRuleText(lendRegime)}
                          </Text>
                          <StackItem size="fill">
                        <StackedLevelFlow
                          dates={chart.dates}
                          level={{id: 'bal', label: `대차잔량 (${unit})`, values: chart.balance}}
                          bars={{id: 'dbal', label: `Δ잔량 (${unit})`, values: chart.dBalance}}
                          digits={0}
                          height="fill"
                          label={`시계열 2계열 · ${chart.dates[0] ?? MISSING} ~ ${chart.dates.at(-1) ?? MISSING} · 대차잔량 ${signed(chart.balance.at(-1) ?? null)} · Δ잔량 ${signed(chart.dBalance.at(-1) ?? null)}`}
                          /*  ★★★ **대차는 뒤집어서 센다** [OWNER 2026-12-02 2.2
                              「for 대차, **rising balance pressure = 매도 우위**」].
                              잰 것은 **Δ잔량**(잔량의 하루 변화)이다 — 수준이 아니라
                              **흐름**이어야 「20일 순매수」와 같은 물음이 된다. */
                          zones={lendRegime?.zones ?? null}
                          tipExtra={chart.tipAt}
                        />
                          </StackItem>
                        </VStack>
                      ) : (
                        <Text type="supporting" color="secondary">
                          대차 덤프 미수신
                        </Text>
                      )}
                    </Panel>
                  </StackItem>
                </VStack>
              ),
            },
          ]}
        />
      </StackItem>
    </VStack>
  )
}

/**
 * `1년 자리` 자의 말풍선 — **자리와 그 자리가 사는 범위를 같이** 적는다.
 *
 * ★ [lane-c · 2026-12-02] 자리만 적으면 「60%」가 몇 억원인지 못 읽는다. 범위를 못 셈한
 *   줄(1년 창이 안 찬 줄)에서는 **지어내지 않고** 그 사실을 적는다.
 */
function rangeTip(
  name: string,
  pct: number | null,
  band: {lo: number; hi: number} | null,
  unit: string,
): string {
  const where = pct == null ? `1년 자리 ${MISSING}` : `1년 자리 ${level(pct, 1)}%`
  const range =
    band == null
      ? '1년 최저·최고 · 창이 안 차 구하지 못한다'
      : `1년 최저 ${signed(band.lo)} ~ 최고 ${signed(band.hi)} ${unit}`
  return `${name} — ${where} · ${range}`
}

/* ── 보기마다 제 기준일 — **패널 하나가 보기 넷을 쓰므로 출처도 갈린다** ─────── */

function viewSource(
  vw: ViewId,
  asof: string,
  lend: FlowLendView,
  src: FlowSrcView | null,
  focus: string | null,
  type: string,
): string {
  if (vw === 'holder') return asof
  if (vw === 'lend') return `${lend.asof ?? MISSING} · ${type}`
  const day = vw === 'hold' ? (src?.asofHold ?? MISSING) : (src?.asofNet ?? MISSING)
  return `${day} · ${focus ?? MISSING}`
}

/* ── 종목 표 — 대차(비율 순) ─────────────────────────────────────────────── */

/*  ⚠ **열 정의는 `../_columns.ts` 로 옮겼다** [lane-c · 2026-12-02] — 레일 폭이 두 화면이
    같이 쓰는 상수가 되면서, 그 상수가 **네 보기와 수급의 표를 다 덮는지** 재는 자가
    필요해졌다. 열이 조각 안에 있으면 그 자는 소스 글자를 정규식으로 긁는 수밖에 없다. */

function lendTable(lend: FlowLendView, type: string, cap: number) {
  const rows = (lend.byType[type] ?? []).slice(0, cap)
  const columns = LEND_COLUMNS
  const groups: DenseGroup[] = [
    {
      id: 'lend',
      label: `대차 비율 · ${type} · 비율 순 (${lend.days}일)`,
      note: lend.asof ?? undefined,
      hideHeaderPick: true,
      rows: rows.map((r: LendRowView) => ({
        id: r.code,
        label: r.short,
        pickable: false,
        cells: [
          <RatioRuler
            key="ratio"
            now={r.ratio}
            prev={r.ratioPrev}
            band={r.band}
            max={r.rulerMax}
            label={`${r.short} 발행잔액 대비 ${r.ratioText}`}
            tip={`오늘 ${r.ratioText} · 일주일 전 ${r.prevText} · 1년 ${r.bandText}`}
          />,
          <RangeRuler
            key="p1y"
            pct={r.pct}
            label={`${r.short} 1년 자리 ${r.pctText}`}
            //   ★ 여기는 1년 최저~최고가 **자료에 있다**(`bandText`) ⇒ 말풍선이 그대로 적는다.
            tip={`${r.short} 1년 자리 ${r.pctText} · 1년 ${r.bandText} · 오늘 ${r.ratioText}`}
          />,
          <ScoreCell
            key="z"
            fill={r.wins[0]?.fill}
            text={r.wins[0]?.text ?? MISSING}
            tip={`${r.short} 1주 변화 ${r.wins[0]?.text ?? MISSING}σ · ${r.wins[0]?.chgText ?? MISSING}%p`}
            good="down"
          />,
          r.verdict,
        ],
        tip: `${r.name} · ${r.code} · 대차잔량 ${signed(r.balance)} 억원 · 발행액 ${signed(r.issue)} 억원 · 관측 ${r.obs}일`,
      })),
    },
  ]
  return {columns, groups}
}

/* ── 종목 표 — `flow_src` 잔고 · 순매수 (TAB_WIRING ⬜1·⬜3) ───────────────── */

function srcTable(
  ax: 'hold' | 'net',
  focus: string,
  rows: readonly SrcIssueRow[],
  total: number,
  src: FlowSrcView | null,
) {
  const columns = srcColumns(ax, focus)
  const groups: DenseGroup[] = [
    {
      id: ax,
      label:
        ax === 'hold'
          ? `종목별 잔고 · ${focus} · 비중 순 (억원)`
          : `종목별 순매수 · ${focus} · |값| 순 (억원)`,
      note: `${total}종목 / ${src?.codes ?? MISSING}`,
      hideHeaderPick: true,
      rows: rows.map((r) => ({
        id: r.code,
        /*  ★ 이름은 **짧은 꼴**이다(`30Y 21-2`) — 대차 보기와 같은 어법이고, 온전한
            채권명과 코드는 말풍선이 그대로 든다. 긴 이름을 그대로 쓰면 136px 칸에서
            접혀 줄 키가 커지고 표가 상자를 **114px** 넘긴다(실측 2026-11-30 @1440).
            ⚠ 조각에서 `shortIssue` 를 부르면 셈 입구가 `node:fs` 를 끌고 와 빌드가
            터진다 ⇒ `short` 는 **서버**(`srcIssueRows`)가 같이 낸다. */
        label: r.short,
        pickable: false,
        cells:
          ax === 'hold'
            ? [
                r.issued == null ? MISSING : signed(r.issued),
                signed(r.value),
                r.share == null ? MISSING : `${level(r.share, 1)}%`,
              ]
            : [signed(r.value), signed(r.total), signed(r.other)],
        tip: `${r.label} · ${r.code} · 발행액 ${r.issued == null ? MISSING : signed(r.issued)} 억원`,
      })),
    },
  ]
  return {columns, groups}
}

function holderInfo(
  vw: ViewId,
  focus: string | null,
  can: {hold: boolean; net: boolean},
  src: FlowSrcView | null,
  frgn: FlowFrgnView,
): string {
  if (vw === 'holder') {
    return `'잔고수량'은 보유가 아니라 상장 이후 누적 순매수다(은행 음수 행 50.9%). 상장잔액으로 나누지 않는다. 외국인 비중 묶음만 진짜 보유 ÷ 상장잔액이고 ${frgn.note} 관측 ${frgn.obs}일이라 그 묶음의 1년 자리는 n/a 다. 체크한 줄이 '잔고'·'순매수' 보기의 초점 주체가 된다. 'By Issue'는 따로 판이 아니라 이 판의 보기 토글이다.`
  }
  if (vw === 'lend') {
    return '대차잔량 ÷ 발행액이 큰 순이다. 절대 잔량 순으로 되돌리면 눈금(0-50%)과 1년 띠와 변화 점수가 전부 비율 위에 서 있어 뜻을 잃는다. 대차가 늘면 숏이 쌓인 것이라 빨강이다. 대차에는 보유자 축이 원천에 없다(종목 × 유형뿐). 그래서 이 보기의 범주는 종목이다. 종목군은 위 띠에서 고른다.'
  }
  const miss =
    focus == null
      ? '위 \'보유자\' 보기에서 주체를 하나 고르면 표시된다.'
      : !can.hold
        ? `잔고 표에 ${focus} 가 없다.`
        : !can.net
          ? `순매수 표에 ${focus} 가 없다. 운용사공모와 운용사사모가 그 자리처럼 보이지만 같은 묶음이라는 증거가 없다.`
          : ''
  const unpaired = src
    ? `두 축의 주체가 다르다. 짝이 되는 여섯은 ${src.paired.join('·')} 이고, 잔고에만 있는 셋은 ${src.holdOnly.join('·')}, 순매수에만 있는 셋은 ${src.netOnly.join('·')} 다. 나란히 세우면 없는 짝을 지어낸다. 그래서 보기가 갈린다.`
    : ''
  const recon = src?.reconNote ?? ''
  /*  ★★★ 잔여를 「표가 다르다」로 적었던 것은 **틀렸다** — 리뷰(2026-11-30)가 테너 × 주체로
      다시 재서 짚었다: 같은 날 국고 칸은 **전부 1억원 안에서 맞는다**(2Y 외국인 1149.10 ↔
      1149 · 10Y 은행 930.00 ↔ 930 …). 남는 2.75억은 **이 덤프가 국고만 든다**는 것
      (276종목)이고 현물 덤프의 그날 합은 **4,331종목**을 든다 — 비국고 몫이다. */
  const units =
    '단위를 구해서 맞췄다. 잔고는 원천이 만원이고(10,000 으로 나누면 주체 합이 보유 덤프와 소수 첫째 자리까지 같다) 순매수는 원이다(100,000,000 으로 나누면 그날 국고 칸이 현물 덤프와 테너마다 1억원 안에서 같다). 둘 다 억원으로 표시한다. 이 표는 국고만 들고(276종목) 현물 덤프의 그날 합은 4,331종목이라 둘의 전체 합은 비국고 몫만큼 다르다.'
  return [miss, unpaired, recon, units].filter(Boolean).join(' ')
}
