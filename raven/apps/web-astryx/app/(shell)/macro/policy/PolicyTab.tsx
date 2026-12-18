'use client'

/* GLOBAL › Policy & Macro — 왼쪽 판 둘 · 오른쪽 판 둘.
 *
 * ★★★ **이 조각도 셈하지 않는다.** 표의 수는 전부 덤프의 열이고(`page.tsx` 가 글자로만
 *   바꿨다) 여기서 하는 일은 ① 「Policy Rates」 의 체크를 들고 ② 그것으로 「Policy Path」
 *   의 선을 고르고 ③ 자리가 되는 창에서 묶음 머리를 **더 세우는** 것뿐이다.
 *
 * ★★ **FF 달 줄은 2026-11-26 에 사라졌다** [OWNER B1]. 앞 판은 「Market Pricing」 에
 *   Fed 를 `FF +3M·+6M·+12M` 석 줄 + 가장 가까운 회의 한 줄로 적고 넓은 창에서 FF 달을
 *   더 세웠다. 이제 그 자리에 **회의별 표**가 서고(`_fedPath.ts` 가 사슬을 푼다) 아래 표에는
 *   **BOK 와 US 10Y 분해만** 남는다 — 같은 수를 두 모양으로 적지 않는다.
 */

import * as stylex from '@stylexjs/stylex'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {useEffect, useMemo, useState} from 'react'
import {ChartLegend, type ChartSeries, SeriesChart} from '@/src/ui/chart/SeriesChart'
import {type DenseGroup, DenseTable} from '@/src/ui/data/DenseTable'
import {PctCell} from '@/src/ui/data/PosBar'
import {denseWidth, labelWidth, numWidth} from '@/src/ui/data/cols'
import {FIT} from '@/src/ui/data/fit'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, type Good, level} from '@/lib/format'
import {D1W_SOURCE, type MeetingRow} from './_fedPath'
import {HEAD_H, ROW_H, colH} from '../_fit'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {deltaText} from '../../home/now/_fmt'

/*  ⛔ 폭으로 가르던 `GROUPS_AT`·`ROWS_AT_1920` 을 **버렸다** [OWNER 2026-11-24] —
    둘 다 1080 에서 잰 수였고 오너의 창(911)에서 152px 넘쳤다. 아래 `budget` 이
    **창 높이에서** 묶음 줄과 줄 수를 같이 정한다. 까닭·실측은 `../_fit.ts`. */
/** 「Market Pricing」 패널의 몸통 = 열 높이 − 스냅샷 − 틈 − 패널 머리. 전부 잰 수다.
 *
 *  ★ 스냅샷은 **줄 수만큼만** 서지만(아래 `snapHeight`) 이 자는 **최악(줄 다섯)**을
 *    전제로 센다. 실제 스냅샷이 작으면 몸통은 더 커지므로, 틀려도 **묶음 머리를 덜
 *    세우는 쪽**이라 안전하다 — 넘치는 쪽으로는 안 틀린다.
 *  ⚠ `snapHeight` 는 이 파일 아래에 있다. 모듈 맨 위에서 상수로 잡으면 TDZ 라
 *    **함수 몸통 안에서** 부른다(그때는 모듈이 다 평가돼 있다). */
const SNAP_MAX_ROWS = 5
const priceBodyH = (vh: number) =>
  Math.max(0, colH(vh) - snapHeight(SNAP_MAX_ROWS) - 8 - 54)

export type SnapCellView = {
  key: string
  valueText: string
  chg: number | null
  /** 둘째 원천이거나 한 주기보다 낡은 칸만 날짜를 보인다. */
  asof: string | null
  tip: string
  missing: boolean
}
export type SnapRowView = {
  key: string
  label: string
  unit: string
  /** `up-bad` — 오르면 빨강(물가·PMI) · `up-good` — 오르면 초록(실업률). */
  tone: 'up-bad' | 'up-good'
  cells: SnapCellView[]
}

export type PricingRowView = {
  key: string
  label: string
  group: string
  lastText: string
  vsPolicy: number | null
  d1: number | null
  d1m: number | null
  pct: number | null
  asof: string | null
  tip: string
}

export type BankRowView = {
  id: string
  cc: string
  label: string
  currentText: string
  lastMove: number | null
  lastMoveAt: string | null
  ytdBp: number | null
  tip: string
}

/** 계단 하나를 말로 — 확률 칸이 이 글자를 쓴다. 「+25bp」가 아니라 **동결/인상/인하**다. */
const stepWord = (bp: number) =>
  bp === 0 ? '동결' : bp > 0 ? `${bp}bp 인상` : `${-bp}bp 인하`

/** 「bp」 머리의 ⓘ — [OWNER] 가 적은 열 이름이 「bp at this meeting」 이다. */
const BP_HELP =
  'bp priced at this meeting: the implied post-meeting rate minus the previous meeting\u2019s post-meeting rate (for the first meeting, minus EFFR).'

/** 「1W」 머리의 ⓘ — [OWNER] 가 적은 열 이름이 「1W change」 이고 출처가 우리 셈이다. */
const D1W_HEAD = `1W change in the implied post-meeting rate. ${D1W_SOURCE}`

/** 물가·PMI 가 오르면 나쁘다(`down` 이 좋다) · 실업률은 오르면 좋다(채권에 좋다). */
const TONE: Record<SnapRowView['tone'], Good> = {'up-bad': 'down', 'up-good': 'up'}

export function PolicyTab({
  snap,
  snapCols,
  pricing,
  meetings,
  meetingNote,
  banks,
  path,
  snapSource,
  snapDropped,
  pricingSource,
  pathSource,
  bankSource,
  fedLimit,
  bokAbsent,
  pathNote,
}: {
  snap: readonly SnapRowView[]
  snapCols: readonly string[]
  pricing: readonly PricingRowView[]
  /** 회의별 사슬 — `page.tsx` 가 `_fedPath.ts` 로 푼 줄. 빈 배열이면 표 대신 `meetingNote`. */
  meetings: readonly MeetingRow[]
  /** 말풍선·대체 글자 — 1주치를 어떻게 냈나, 덤프와 맞나. */
  meetingNote: string
  banks: readonly BankRowView[]
  path: {
    dates: readonly string[]
    banks: readonly {id: string; label: string; values: readonly (number | null)[]}[]
    implied: {id: string; label: string; values: readonly (number | null)[]} | null
    note: string
    firstFuture: string | null
  }
  snapSource: string
  /** 칸이 비어 빠진 줄 — 머리줄이 아니라 **ⓘ** 가 든다. 빈 글자면 아무 말도 안 한다. */
  snapDropped: string
  pricingSource: string
  pathSource: string
  bankSource: string
  fedLimit: string
  bokAbsent: string
  pathNote: string
}) {
  const [checked, setChecked] = useState<string[]>(() => {
    const want = ['US', 'KR']
    return banks.filter((b) => want.includes(b.cc)).map((b) => b.id)
  })
  /** 창 높이 — 서버는 모른다. 첫 그림은 0(가장 좁은 쪽)이고 마운트 뒤에 잰다. */
  const [vh, setVh] = useState(0)
  useEffect(() => {
    const read = () => setVh(window.innerHeight)
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])

  /*  ★★★ **드는 만큼 세운다.** 묶음 머리를 세우고도 줄이 다 들면 세우고, 안 들면 **접는다**
      (줄이 먼저다).
      ⚠ **2026-11-26 에 몫이 줄었다** — 같은 몸통을 회의별 표와 나눠 쓴다. 앞 판은
        「FF 달을 가까운 쪽부터 더 세운다」였는데 그 줄들(`extraFf`)은 **회의별 표가
        대신하므로 사라졌다** ⇒ 더 세울 것이 없고 남은 선택은 묶음 머리뿐이다.
      실측 2026-11-26(1920x911 · `[data-panel-body]`): 몸통 **376px** 이고 두 표가 **480**
        (회의별 30+8x30=270 · 아래 표 30+6x30=210) ⇒ 묶음은 **안 서고** 몸통이 **110px**
        구른다([OWNER 2026-11-03] 「상자 안 스크롤 유지」 — 창은 안 구른다).
      ⚠ `priceBodyH` 의 셈(444)과 **잰 값(376)이 68px 다르다.** 2026-11-24 에 잰 뒤로
        패널 안쪽이 바뀐 자리이고, 지금은 `grouped` 가 어느 셈으로도 거짓이라 화면에
        안 보인다 — 고치는 것은 `../_fit.ts` 를 다시 재는 일이라 이 레인 밖이다. */
  const budget = useMemo(() => {
    const groups = new Set(pricing.map((r) => r.group)).size
    const meetingH = meetings.length ? HEAD_H + meetings.length * ROW_H : 0
    const body = priceBodyH(vh) - meetingH
    if (vh === 0) return {grouped: false}
    return {grouped: HEAD_H + (groups + pricing.length) * ROW_H <= body}
  }, [vh, pricing, meetings.length])
  const wide = budget.grouped

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  /* ── Macro Snapshot — 줄이 지표, 열이 지역. 한 줄 안에서 단위가 하나다. ─────── */
  type SnapRow = SnapRowView & {rowId: string}
  const snapData: SnapRow[] = snap.map((r) => ({...r, rowId: r.key}))
  const snapColumns: TableColumn<SnapRow>[] = [
    {
      key: 'label',
      header: '지표',
      //   이름 칸에 단위를 괄호로 붙이므로 **그 글자로** 폭을 잰다(「Services PMI (%)」).
      width: pixel(
        labelWidth(
          snap.map((r) => (r.unit ? `${r.label} (${r.unit})` : r.label)),
          {header: '지표'},
        ),
      ),
      renderCell: (r) => (
        <Text>{r.unit ? `${r.label} (${r.unit})` : r.label}</Text>
      ),
    },
    ...snapCols.map(
      (name, i): TableColumn<SnapRow> => ({
        key: name,
        header: name,
        align: 'end',
        //   ★ **132px 이다 — 88(램프 `bp`)이 아니다.** 실측 2026-11-23: 가장 넓은 칸이
        //     「4.70」(32) + 틈 6 + 「-」(10) + 틈 6 + 「2026-07」(56) + 여백 20 = **130px**
        //     이다(둘째 원천 칸은 직전 공표가 없어 변화가 `-` 이고 **기준일을 보인다**).
        //     91 에서는 **두 줄로 접혀** 줄 키가 30 → 49px 이 됐다. 램프의 `bp` 는
        //     «수 하나»의 폭이고 이 칸은 **수 둘 + 글리프 + 날짜**다.
        width: pixel(SNAP_CELL_W),
        renderCell: (r) => {
          const c = r.cells[i]
          if (!c) return <Text color="secondary">{MISSING}</Text>
          if (c.missing) {
            return (
              <Tooltip content={c.tip}>
                <Text color="secondary" aria-label={c.tip}>
                  {MISSING}
                </Text>
              </Tooltip>
            )
          }
          return (
            <Tooltip content={c.tip}>
              <HStack gap={1} vAlign="center" hAlign="end" aria-label={c.tip}>
                <Text hasTabularNumbers>{c.valueText}</Text>
                {/*  자리 한 자리 — 「+0.30」 은 「+0.3」 보다 8px 넓고 공표치의
                     유효자리를 넘는다(ISM 은 0.1 단위다). */}
                <ChgCell abs={c.chg} absText={deltaText(c.chg, 1)} good={TONE[r.tone]} split="abs" />
                {c.asof && (
                  <Text type="supporting" color="secondary">
                    {/*  ★★★ **달 자리까지만 그린다** [5.3 S3]. 이 판의 줄 다섯은 **전부
                         월간 공표**이고(`page.tsx` 의 `SNAP_ROWS` · `CYCLE_DAYS = 45`
                         「월간 지표는 45일」) 이 칸의 뜻은 「둘째 원천이거나 한 주기보다
                         낡았다」다 — 그 뜻에 **날 자리는 쓸 데가 없다.**
                         ⚠ 원천 셋이 **서로 다른 꼴을 보내고 있었다**: ECOS 는 기준월
                           (`2026-10`) · OECD 빈티지는 제 as-of · bbg 는 **거래일**
                           (`2026-10-14`). 그래서 같은 줄의 US 칸만 열 글자였고 그
                           **세 글자**가 칸을 두 줄로 접었다(실측 2026-11-30: 자연폭
                           142.3 > 내용폭 125.7 ⇒ 줄 키 30 → 49).
                         ★ 날은 **말풍선에 그대로 있다**(`latest 2026-10-14`) — 자리를
                           옮긴 것이고 버린 것이 아니다. 자르는 자리를 **여기 하나**로 둔
                           까닭: 원천마다 꼴을 맞추면 다음 원천이 또 어긋난다. */}
                    {c.asof.slice(0, 7)}
                  </Text>
                )}
              </HStack>
            </Tooltip>
          )
        },
      }),
    ),
  ]

  /* ── Market Pricing — 체크 없음. 자리가 되면 묶음 머리를 세운다. ─────────── */
  const rows = pricing

  const newest = rows.reduce<string>((m, r) => (r.asof && r.asof > m ? r.asof : m), '')

  /*  ★★★ **「Market Pricing」 은 `DenseTable` 이 아니라 Astryx `Table` 이다.**
      [OWNER] 가 적은 줄 이름 넷이 `DenseTable` 의 이름 열 천장(`DENSE_LABEL_CAP` = 136px)을
      넘어 **접힌다**(실측 2026-11-23): 「US 10Y expected path」 잉크 144 + 계열색 자리 24 +
      칸 여백 20 = **188px** 이 필요하다. 접히면 줄 키가 30 → 49·68px 이 되고 열 줄이
      **463px** 가 되어 몸통 357px 을 넘는다(1440) ⇒ 열 중 **여섯만** 설 수 있었다.
      그 천장은 `src/ui/data/cols.ts` 의 한 수이고 이 단계의 허용 파일이 아니다.
      ⇒ 이 표는 **고르는 표가 아니므로**(체크칸 없음) `DenseTable` 이 더하는 것이 묶음
        머리·꼬리·말풍선뿐이다. 그 셋은 여기서 **줄로** 짓는다:
          · 이름 열 폭을 **우리가** 정한다(200px — 가장 긴 이름이 안 접힌다)
          · 묶음 머리를 **보통 줄**로 세운다 ⇒ 37px 이 아니라 **30px** 이고, 1440 에서는
            아예 안 세운다([OWNER D4] 「at 1440 the tables have no group-header rows」를
            이 표에서는 **글자 그대로** 지킬 수 있다)
      ⚠ 「Rates」 는 그대로 `DenseTable` 이다 — 거기선 체크칸이 그림을 고르고 [OWNER] 가
        「built the same way as the CURVE tab checkbox table」이라 적었다. */
  type PriceRow = {
    rowId: string
    kind: 'group' | 'data'
    label: string
    lastText: string
    vsPolicy: number | null
    d1: number | null
    d1m: number | null
    pct: number | null
    asof: string | null
    tip: string
  }
  const priceData: PriceRow[] = useMemo(() => {
    const out: PriceRow[] = []
    const order = ['Fed', 'BOK', 'US 10Y decomposition']
    /** 묶음 열쇠 → 화면 글자. `Fed`·`BOK` 는 §3 이 영어로 남긴다. */
    const GROUP_LABEL: Record<string, string> = {'US 10Y decomposition': '미 10Y 분해'}
    const mk = (r: PricingRowView): PriceRow => ({
      rowId: r.key, kind: 'data', label: r.label, lastText: r.lastText,
      vsPolicy: r.vsPolicy, d1: r.d1, d1m: r.d1m, pct: r.pct, asof: r.asof, tip: r.tip,
    })
    if (!wide) return rows.map(mk)
    for (const g of order) {
      const mine = rows.filter((r) => r.group === g)
      if (!mine.length) continue
      //   ⚠ 기준일을 **이 줄에 안 적는다.** 처음엔 묶음 줄의 `Last` 칸(72px)에 적었는데
      //     「as of 2026-11-19 / 2026-11-20」 이 **세 줄로 접혀** 묶음 줄이 30 → 75px 이
      //     됐다(실측 2026-11-23 · 표가 45px 넘쳤다). 줄마다의 기준일은 **이름 옆 꼬리**가
      //     이미 적는다(가장 새 날과 다를 때) ⇒ 두 번 적지 않는다.
      out.push({
        //   ★★★ 열쇠를 **그대로 찍고 있었다**(2026-12-01 리뷰) — 「US 10Y decomposition」이
        //     화면에 영어로 섰다. `Fed`·`BOK` 는 `LABEL_RULE` §3 「기관과 회의」가 **영어로
        //     남기는** 글자라 그대로 둔다. 열쇠를 더하는 사람은 `GROUP_LABEL` 에도 더한다.
        rowId: `g:${g}`, kind: 'group', label: GROUP_LABEL[g] ?? g,
        lastText: '',
        vsPolicy: null, d1: null, d1m: null, pct: null, asof: null, tip: '',
      })
      out.push(...mine.map(mk))
    }
    return out
  }, [rows, wide])

  /* ── 회의별 표 [OWNER 2026-11-26 B1] ─────────────────────────────────────── */
  /*  ★ 사슬은 **서버**(`page.tsx`)가 `_fedPath.ts` 로 푼다 — 이 조각은 글자만 짓는다
      (「화면은 셈하지 않는다」). 덤프와 어긋나면 `page.tsx` 가 줄을 **안 준다**. */
  type MeetRow = MeetingRow & {rowId: string}
  const meetingData: MeetRow[] = meetings.map((r) => ({...r, rowId: r.meeting}))
  /*  ⚠ 폭 산수 — 몸통 **820** 에 맞춘다(`.astryx-layout-content` — `[data-panel-body]` 796 이
      아니다). 110+130+80+115+80 = **515** 이고 남는 **305** 를 확률 열이 받는다.
      ★★★ **머리가 잘려 있었다** — 첫 판은 92/86 이었고 「Implied post rate」(잉크 108)가
        **32px**, 「Cumulative bp」(93)가 **23px** 칸 밖으로 나갔다(`scrollWidth−clientWidth`).
        접히지도 않아 `split` 검사에는 안 걸렸다 ⇒ **잉크를 재야 보인다.** 확률 열의 여유
        (372 − 최악 잉크)를 두 머리에 나눠 줬다. 「bp at this meeting」·「1W change」는 이름이
        길어 **머리를 줄이고 뜻을 말풍선에** 뒀다 — 줄이기 전에 폭을 먼저 줬다. */
  const meetingColumns: TableColumn<MeetRow>[] = [
    {
      key: 'meeting',
      header: '회의',
      width: pixel(110),
      renderCell: (r) =>
        r.inStrip ? (
          <Text hasTabularNumbers>{r.meeting}</Text>
        ) : (
          /*  ★ 스트립 밖 회의는 **날짜만** 서고 나머지 칸은 `-` 다. 수를 지어내지 않는다. */
          <Tooltip content={`${r.meeting} · ${r.how}. FF 선물은 열두 달까지라 그 달 계약이 없다.`}>
            <Text hasTabularNumbers color="secondary" aria-label={r.how}>
              {r.meeting}
            </Text>
          </Tooltip>
        ),
    },
    {
      key: 'post',
      header: '반영 종착금리',
      align: 'end',
      width: pixel(130),
      renderCell: (r) =>
        r.post == null ? <Text color="secondary">{MISSING}</Text> : (
          <Tooltip content={`${r.how}. 회의전 ${level(r.pre, 3)} → 회의후 ${level(r.post, 5)}.`}>
            <Text hasTabularNumbers aria-label={r.how}>{level(r.post, 3)}</Text>
          </Tooltip>
        ),
    },
    {
      key: 'bp',
      //   ★ [OWNER] 이름은 「bp at this meeting」 인데 그 글자는 **100px** 이고 수 칸은 80 이면
      //     넉넉하다 ⇒ 머리를 줄이고 **뜻을 말풍선에** 뒀다(80px 짜리 칸에 100px 머리를
      //     얹으면 잘린다 — 바로 위 주석의 그 사고다).
      header: (
        <Tooltip content={BP_HELP}>
          <Text type="label" aria-label={BP_HELP}>
            bp
          </Text>
        </Tooltip>
      ),
      align: 'end',
      width: pixel(80),
      //   ★ 금리 변화라 색이 선다 — 오르면 채권에 나쁘다(`good='down'`, 이 리포의 축).
      renderCell: (r) => (r.bp == null ? <Text color="secondary">{MISSING}</Text>
        : <ChgCell abs={r.bp} absText={deltaText(r.bp, 1)} good="down" split="abs" />),
    },
    {
      key: 'cum',
      //   ★ ⓘ 가 없었다(2026-12-01 리뷰). 이 열의 뜻이 **가장 설명이 필요하다** —
      //     `bp` 는 직전 회의 대비인데 `누적 bp` 는 **닻**(EFFR 가 아니다) 대비다.
      header: (
        <Tooltip content={CUM_HELP}>
          <Text type="label" aria-label={CUM_HELP}>
            누적 bp
          </Text>
        </Tooltip>
      ),
      align: 'end',
      width: pixel(115),
      renderCell: (r) => (r.cumBp == null ? <Text color="secondary">{MISSING}</Text>
        : <ChgCell abs={r.cumBp} absText={deltaText(r.cumBp, 1)} good="down" split="abs" />),
    },
    {
      key: 'd1w',
      header: (
        <Tooltip content={D1W_HEAD}>
          <Text type="label" aria-label={D1W_HEAD}>
            1W
          </Text>
        </Tooltip>
      ),
      align: 'end',
      width: pixel(80),
      renderCell: (r) =>
        r.d1wBp == null ? <Text color="secondary">{MISSING}</Text> : (
          <Tooltip content={D1W_SOURCE}>
            <Text aria-label={D1W_SOURCE}>
              <ChgCell abs={r.d1wBp} absText={deltaText(r.d1wBp, 1)} good="down" split="abs" />
            </Text>
          </Tooltip>
        ),
    },
    {
      key: 'prob',
      header: (
        <Tooltip content={PROB_HELP}>
          <Text type="label" aria-label={PROB_HELP}>
            확률
          </Text>
        </Tooltip>
      ),
      width: proportional(1, {minWidth: 240}),
      renderCell: (r) =>
        r.steps == null ? <Text color="secondary">{MISSING}</Text> : (
          <Text type="supporting" hasTabularNumbers textWrap="nowrap">
            {r.steps.map(([bp, p]) => `${stepWord(bp)} ${p.toFixed(1)}%`).join(' · ')}
          </Text>
        ),
    },
  ]

  const priceColumns: TableColumn<PriceRow>[] = [
    {
      key: 'label',
      header: '계열',
      width: pixel(PRICE_LABEL_W),
      renderCell: (r) =>
        r.kind === 'group' ? (
          <HStack gap={2} vAlign="center">
            <Text type="label" weight="semibold">
              {r.label}
            </Text>
          </HStack>
        ) : (
          <Tooltip content={r.tip}>
            <HStack gap={1} vAlign="center" aria-label={r.tip}>
              <Text>{r.label}</Text>
              {r.asof && r.asof !== newest && (
                <Text type="supporting" color="secondary">
                  {r.asof}
                </Text>
              )}
            </HStack>
          </Tooltip>
        ),
    },
    {
      key: 'last',
      header: '종가',
      align: 'end',
      width: pixel(numWidth('rate', 'Last')),
      renderCell: (r) =>
        r.kind === 'group' ? (
          <Text type="supporting" color="secondary">
            {r.lastText}
          </Text>
        ) : (
          <Text hasTabularNumbers>{r.lastText}</Text>
        ),
    },
    {
      key: 'vs',
      //   ★ 열 머리의 ⓘ — `DenseTable` 의 `help` 프롭이 하던 일을 Table 에서 손으로 짓는다.
      //     [OWNER] 「column head tip: "기준금리와의 차 · 확률이 아니다"」가 이 글자다.
      header: (
        <Tooltip content={VS_POLICY_HELP}>
          <Text type="label" aria-label={VS_POLICY_HELP}>
            정책금리 대비
          </Text>
        </Tooltip>
      ),
      align: 'end',
      width: pixel(numWidth('bp', '정책금리 대비')),
      //   ★ 스프레드다 ⇒ 색이 없다(캐논: 수준·스프레드는 안 칠한다).
      renderCell: (r) =>
        r.kind === 'group' ? null
          : <ChgCell abs={r.vsPolicy} absText={deltaText(r.vsPolicy, 1)} good="none" split="abs" />,
    },
    {
      key: 'd1',
      header: '1D',
      align: 'end',
      width: pixel(numWidth('bp', '1D')),
      renderCell: (r) =>
        r.kind === 'group' ? null
          : <ChgCell abs={r.d1} absText={deltaText(r.d1, 1)} good="down" split="abs" />,
    },
    {
      key: 'd1m',
      header: '1M',
      align: 'end',
      width: pixel(numWidth('bp', '1M')),
      renderCell: (r) =>
        r.kind === 'group' ? null
          : <ChgCell abs={r.d1m} absText={deltaText(r.d1m, 1)} good="down" split="abs" />,
    },
    {
      key: 'pct',
      //   ★ 이 표의 열은 `help` 를 안 받는다(`TableColumn`) — 이웃 열과 **같은 꼴**로
      //     머리에 `Tooltip` 을 두른다. global 의 같은 칸은 ⓘ 가 있는데 여기만 없었다.
      header: (
        <Tooltip content={RANGE_HELP}>
          <Text type="label" aria-label={RANGE_HELP}>
            1년 자리
          </Text>
        </Tooltip>
      ),
      align: 'end',
      width: pixel(RANGE_W),
      renderCell: (r) =>
        r.kind === 'group' ? null : (
          <PctCell pct={r.pct} label={`${r.label} 1년 범위 안의 자리`} />
        ),
    },
  ]

  /* ── Policy Rates — 체크가 「Policy Path」 를 고른다. ───────────────────── */
  const bankCols = [
    {label: '현재', kind: 'rate' as const},
    //   ★ **160px** — 한 칸에 bp 와 날짜가 같이 선다(실측: 「+25.0」 40 + 화살표 14 +
    //     틈 6 + 「2026-09-16」 77 + 여백 20 = **157px**). 램프의 `date`(104)는 날짜만
    //     드는 칸의 수다. 열을 둘로 가르면 1440 의 오른쪽 열이 넘친다.
    {label: '직전 변경', width: 160, kind: 'date' as const},
    {label: 'YTD', kind: 'bp' as const},
  ]
  /*  표가 요구하는 폭 — **같은 식으로** 셈한다(`denseWidth`). `SLACK_MIN` 은
      `tools/check_wrap.py` 가 재는 최소 여유와 **같은 수**여야 그 검사가 초록이 된다. */
  const ratesMinW = denseWidth(banks.map((b) => b.label), bankCols) + SLACK_MIN

  const bankGroups: DenseGroup[] = [
    {
      id: 'banks',
      label: '중앙은행',
      note: `${banks.length} rows`,
      rows: banks.map((r) => ({
        id: r.id,
        label: r.label,
        tip: r.tip,
        cells: [
          <Text key="c" hasTabularNumbers>
            {r.currentText}
          </Text>,
          //   마지막 변경은 **bp 와 날짜 한 칸**이다 — 열을 둘로 가르면 1440 에서 넘친다.
          <HStack key="m" gap={1} vAlign="center" hAlign="end">
            <ChgCell abs={r.lastMove} absText={deltaText(r.lastMove, 1)} good="none" split="abs" />
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {r.lastMoveAt ?? MISSING}
            </Text>
          </HStack>,
          <ChgCell key="y" abs={r.ytdBp} absText={deltaText(r.ytdBp, 1)} good="none" split="abs" />,
        ],
      })),
    },
  ]

  /* ── Policy Path — 켠 은행의 계단 + 연준만 점선. ───────────────────────── */
  const lines: ChartSeries[] = useMemo(() => {
    const out: ChartSeries[] = path.banks
      .filter((b) => checked.includes(b.id))
      .map((b) => ({id: b.id, label: b.label, values: b.values, kind: 'step' as const}))
    //   ⚠ 점선은 **연준을 켰을 때만** 선다 — 안 켠 은행의 기대 경로를 그리면 그 선이
    //     누구 것인지 알 수 없다.
    const fedOn = checked.some((id) => path.banks.find((b) => b.id === id)?.label === 'Fed')
    if (fedOn && path.implied) {
      out.push({id: path.implied.id, label: path.implied.label, values: path.implied.values})
    }
    return out
  }, [checked, path])

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      <VStack gap={2} width={LEFT_W} height="100%">
        {/*  ★ **제 내용 높이로 못 박는다.** 안 박으면 flexbox 가 `flex: 0 1 auto` 로
             **줄여서**(실측 2026-11-23: 몸통 179 → 167) 마지막 줄이 반만 보였다.
             머리 30 + 줄 5x30 + 패널 머리 54 = **234px**. */}
        {/*  ⚠ 키만 주면 **안 된다** — 플렉스 자식이라 `flex-shrink: 1` 로 **줄어든다**
             (실측: 234 로 박았는데 221 로 줄어 마지막 줄이 12px 잘렸다). `FIT.noShrink`
             가 그 한 줄이고 까닭은 `src/ui/data/fit.ts` 머리에 적혀 있다. */}
        <VStack height={snapHeight(snapData.length)} xstyle={FIT.noShrink}>
        <Panel
          id="macro.snapshot"
          title="거시 한눈"
          source={snapSource}
          info={`Each cell is the latest print and the change against the prior print. CPI and PMI up is red, unemployment up is green. A date next to a value means that cell comes from a second source or is older than one release cycle.${snapDropped ? ` ${snapDropped}` : ''}`}
          /*  ★ `fill` 이 있어야 몸통이 **못 박은 키를 다 받는다**. 없으면 패널이 제 내용
               높이로 서는데 그 내용 높이를 `LayoutContent` 가 **스스로 167 로 깎아서**
               (키를 234 → 248 로 올려도 패널은 221 그대로였다 — 실측) 마지막 줄이 반만
               보였다. 키를 박는 것과 `fill` 은 **둘 다** 필요하다. */
          fill
        >
          <Table<SnapRow>
            data={snapData}
            columns={snapColumns}
            idKey="rowId"
            density="compact"
          />
        </Panel>
        </VStack>
        <StackItem size="fill">
          <Panel
            id="macro.pricing"
            title="시장 반영"
            source={pricingSource}
            info={`${fedLimit} ${bokAbsent} ${meetingNote}`}
            fill
          >
            {/*  ★★★ **회의별 표** [OWNER 2026-11-26 B1 · 목업 `GLOBAL_Policy`].
                 앞 판은 Fed 를 테너 줄 셋(+3M·+6M·+12M)과 가장 가까운 회의 한 줄로
                 적었다. 이제 **회의마다 한 줄**이고 사슬은 `_fedPath.ts` 가 푼다.
                 ⚠ 덤프와 **대조한 뒤에만** 세운다 — 어긋나면 `page.tsx` 가 줄을 안 주고
                   표 대신 그 사실이 글자로 선다(틀린 수를 내는 것보다 안 내는 쪽이다). */}
            {meetingData.length === 0 ? (
              <Text type="supporting" color="secondary">
                {meetingNote}
              </Text>
            ) : (
              <Table<MeetRow>
                data={meetingData}
                columns={meetingColumns}
                idKey="rowId"
                density="compact"
                dividers="rows"
              />
            )}
            <Table<PriceRow>
              data={priceData}
              columns={priceColumns}
              idKey="rowId"
              density="compact"
              dividers="rows"
            />
          </Panel>
        </StackItem>
      </VStack>

      {/*  ★★★ **고정폭 표를 늘어나는 칸에 두면 그 칸이 표보다 작아진다** [F3 · 2026-11-30].
           「Policy Rates」 는 열이 전부 `pixel()` 이라 **제 폭이 고정**(432px)인데 이 칸은
           `StackItem size="fill"` 이라 `min-width: 0` 이다 ⇒ 실측 @1280×911 에서 상자가
           **386** 으로 줄어 표가 **46px 패널 밖으로** 나갔다. 1440 에서는 +58 남으므로
           **좁은 폭에서만** 나는 결함이고, 1920 만 보던 눈에 안 걸렸다.
           ⇒ 표가 요구하는 폭을 **같은 식으로 셈해서**(`denseWidth`) 깔아 준다. 양보하는
             쪽은 왼쪽 열 — 저쪽 표 셋은 마지막 열이 `proportional` 이라 줄어들 줄 안다.
           ⚠ 수를 옮겨 적지 않는다. `bankCols` 를 고치면 이 수가 **따라 움직인다**. */}
      <StackItem size="fill" xstyle={RIGHT.min(ratesMinW)}>
        <VStack gap={2} height="100%">
          {/*  ★ **그림이 남는 자리를 받는다.** 안 감싸면 `VStack` 이 둘을 반씩 나눠
               「Policy Rates」(여섯 줄 = 217px)가 404px 를 받아 **빈자리 105px** 가 됐다
               (실측 2026-11-23 @1920 · 관문의 40px 천장을 넘었다). */}
          <StackItem size="fill">
          <Panel
            id="macro.policypath"
            title="정책 경로"
            source={pathSource}
            info={pathNote}
            fill
          >
            <ChartLegend series={lines.map((l) => ({id: l.id, label: l.label}))} />
            <SeriesChart
              dates={path.dates}
              series={lines}
              digits={2}
              height="fill"
              label={`Policy Path ${lines.length} series · ${path.dates[0] ?? MISSING} ~ ${path.dates.at(-1) ?? MISSING} · future from ${path.firstFuture ?? MISSING}`}
            />
          </Panel>
          </StackItem>
          {/*  ★ **제 내용 높이로 못 박는다.** `DenseTable` 은 늘 `Panel fill` 안이라
               감싸지 않으면 남는 자리를 받아 **빈자리 118px** 이 됐다(실측 2026-11-23).
               머리 30 + 묶음 머리 37 + 줄 다섯 150 + 패널 머리 54 = **271px**. */}
          <VStack height={POLICY_RATES_H} xstyle={FIT.noShrink}>
          <DenseTable
            id="macro.policyrates"
            noClip
            title="정책금리"
            source={bankSource}
            columns={bankCols}
            groups={bankGroups}
            checked={checked}
            onToggle={toggle}
          />
          </VStack>
        </VStack>
      </StackItem>
    </HStack>
  )
}


/** 「1년 자리」 열의 ⓘ — `global/RatesTab.tsx` 와 **같은 글자**여야 한다. */
const RANGE_HELP =
  '최근 250 관측 안에서의 자리 · (종가 − 최저) / (최고 − 최저). 0% 가 최저, 100% 가 최고다.'

/** 「누적 bp」 열 머리의 ⓘ — **닻 대비**이지 직전 회의 대비가 아니다. */
const CUM_HELP =
  '처음(닻)부터 이 회의까지 쌓인 변화예요. 옆의 `bp` 는 직전 회의 대비라 서로 ' +
  '다른 수이고, 둘을 더하면 같은 움직임을 두 번 세게 돼요.'

/** 「확률」 열 머리의 ⓘ. */
const PROB_HELP =
  '회의후 금리가 25bp 계단 어디에 떨어지나를 나눈 것이에요. `k = 변화폭 / 0.25` 에서 ' +
  'floor(k) 에 (1−소수부), 그 다음 계단에 소수부. 선물이 보는 평균을 계단으로 ' +
  '푼 것이지 어느 한 결과의 참값이 아니에요.'

/** 「vs policy」 열 머리의 ⓘ. */
const VS_POLICY_HELP =
  'BOK 줄: CD 스왑에서 BOK 기준금리를 뺀 것 · 스프레드이지 확률이 아니다. ' +
  '분해 줄은 정책금리 다리가 없다. (Fed 는 위의 회의별 표로 갔고, 그 표에서는 다리가 ' +
  '지금 정책금리가 아니라 직전 회의다.)'

/** 지역 칸의 폭 — **치역으로 잡는다.**
 *
 *  ★★★ 「오늘 가장 긴 수」로 맞추면 **드문 날에만** 접힌다. 이 리포가 같은 자리를 세 번
 *  밟았다(`1Y Range` 80 → 120 → 132 · `f1d944d9` 「분위의 치역은 0.0~100.0 이고 그 양
 *  끝이 가장 드물게 나온다」). 이 칸도 같았다: **132 는 2026-11-23 에 「4.70 + `-` +
 *  2026-07」로 쟀고 그 날짜가 «일곱 글자»였다.** 열 글자짜리 날짜가 오는 날 그 칸만
 *  접힌다 — 그게 2026-11-30 이다(위 ① 에서 날짜를 달까지로 줄인 까닭이 이것이고,
 *  폭도 같이 다시 잰다 — 둘 중 하나만 하면 자리 하나 늘 때 또 접힌다).
 *  ⇒ 실측 2026-11-30 @1920x911 · @1440x810:
 *     값 `3.70`(29.1) + 틈 4 + Δ 글리프·수(42.2) + 틈 4 + 달 `2026-10`(44.8) = **124.1**
 *     이 내용이 요구하는 폭이고, 146 을 주면 내용폭이 **139.9~149.9** 로 돌아온다
 *     (그릇이 남는 폭을 열들에 나눠 준다) ⇒ **자리 하나가 더 늘어도 안 접힌다.**
 *  shortcut: Δ 와 값이 **동시에** 한 자리씩 더 늘면(`+10.3` 과 `100.00`) 다시 모자란다.
 *    그때는 폭이 아니라 **칸을 둘로 가르는 것**이 답이다 — 아래 천장 때문에 더 넓힐
 *    자리가 없다. */
const SNAP_CELL_W = 146
/** 왼쪽 열의 폭 — Market Pricing 이 **안 잘리는** 폭과 Snapshot 중 **넓은 쪽**.
 *    · Market Pricing — 체크 36 + 이름 200 + Last 72 + bp 88x3 + Range 120 = **692**
 *    · Macro Snapshot — 이름 136 + 지역 146x5 = **866** (옛 영어 이름 기준)
 *  ⇒ 866 + 물받이 26 = **892** 였다.
 *  ⚠⚠ **S4c [LABEL_RULE 2026-11-30]** — 「Indicator」 행 이름이 한글로 바뀌며
 *    (「CPI y/y」6자 → 「소비자물가 전년비」9자) `labelWidth()` 가 돌려주는 이름 칸이
 *    **136 보다 넓어졌다**(실측 `check_wrap.py`: 표 902 / 상자 890, 여유 **−12px**).
 *    Market Pricing 의 두 표도 같은 상자(890)에서 **여유 0px**(「반영 종착금리」·
 *    「1년 자리」 등이 길어진 몫)이었다 ⇒ 셋 다 들도록 **+20** 올렸다(892→**912**).
 *    글자를 줄이지 않고 **상자를 다시 쟀다** — 이것은 「줄이기」가 아니라 그 반대다.
 *  ⇒ 1440 에서 오른쪽 열은 1440-912-8 = **520px** 이고 「Policy Rates」 가 요구하는
 *    492px 보다 넓다(여유 28).
 *  ⚠⚠ **1440 의 천장은 940 이다**(1440 − 8 − 492). 이 수를 더 올리려면 오른쪽 열이
 *    먼저 깨진다 — 넓히기 전에 그 492 를 다시 재라. */
const LEFT_W = 912
/** 「Policy Rates」 패널의 키 — 머리 30 + 묶음 머리 37 + 줄 5x30 + 패널 머리 54. */
const POLICY_RATES_H = 271
/** 「Macro Snapshot」 패널의 키 — **그린 줄 수에서 뽑는다**.
 *
 *  ★★★ 앞 판은 `248` 한 수였고 그것은 **줄 다섯**을 전제로 잰 값이다. 그런데 이 표는
 *    오는 지표만큼만 서고 보통 **둘**이다(판 머리가 「줄 2 × 지역 5」라 적는다)
 *    ⇒ 늘 90~130px 을 비워 들고 있었고, **바로 아래 `Market Pricing` 은 몸통이 110px
 *    구르고 있었다** — 빈자리와 넘침이 같은 열에 위아래로 있었다(실측 2026-11-26).
 *    이제 남는 것은 아래 `StackItem size="fill"` 이 받는다.
 *  ★ 상수는 그 자리에 적혀 있던 **실측 그대로**다: 머리 30 + 줄 n×30 + 패널 머리 54 +
 *    상자 14. (앞 주석: 셈 234 를 주면 패널이 221 로 서서 13px 모자랐다 — `Card` 의
 *    테두리와 물받이다. 셈이 아니라 재서 적은 수다.)
 *  ⚠ 줄이 0 이면 머리만 서는 판이 된다 — 그래도 **빈 판을 안 만든다**(표가 「없음」을
 *    적는다). 바닥을 두지 않는 까닭이 그것이다. */
const SNAP_HEAD = 30
const SNAP_ROW = 30
const SNAP_CHROME = 54 + 14
const snapHeight = (rows: number) => SNAP_HEAD + rows * SNAP_ROW + SNAP_CHROME
/** 「Market Pricing」 이름 열 — 가장 긴 이름(「US 10Y expected path」 잉크 144)이 안 접히는 폭. */
const PRICE_LABEL_W = 200
/** 늘어나는 칸에 든 **고정폭 표**가 가져야 할 최소 여유 [F3].
 *  `tools/check_wrap.py` 의 `SLACK_MIN` 과 **같은 수**다 — 저쪽이 이보다 큰 여유를
 *  요구하게 되면 이 수도 같이 올린다(두 자리에 적힌 같은 수이고, 그래서 둘 다 까닭을
 *  적어 뒀다 — 저쪽을 고치는 사람이 이 자리를 찾을 수 있게). */
const SLACK_MIN = 8

/** 고정폭 표가 든 칸의 하한 — `StackItem` 의 `min-width: 0` 을 덮는다(`xstyle` 뿐이다). */
const RIGHT = stylex.create({min: (px: number) => ({minWidth: px})})

/** 띠가 든 1년 범위 칸 — 까닭은 `global/RatesTab.tsx` 의 같은 칸.
 *
 *  ★★★ **120 이었다 — 가리키는 그 칸은 132 다**(2026-12-01 리뷰). 저쪽 주석이
 *  「120 은 `100.0%` 가 뜬 날 줄을 30→49px 로 접었다」를 **실측으로** 적어 두었는데
 *  이 칸만 옛 수로 남아 있었다. 오늘 이 표의 최대가 98.3% 라 **안 접혀서 안 보였다** —
 *  정확히 그 주석이 경고한 꼴이다. 폭은 「오늘 가장 긴 수」가 아니라 **치역**(`100.0%`). */
const RANGE_W = 132

