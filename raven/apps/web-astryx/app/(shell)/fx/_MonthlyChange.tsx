'use client'

import {HStack, StackItem} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {useEffect, useMemo, useState} from 'react'
import {MISSING, unsignedDelta} from '@/lib/format'
import {TONE_TINT, toneOf} from '@/src/ui/finance/semantics'
import {SeriesDot} from '@/src/ui/chart/swatch'
import {DENSE_LABEL_CAP, labelWidth} from '@/src/ui/data/cols'
import {FIT} from '@/src/ui/data/fit'
import {Panel} from '@/src/ui/shell/Panel'
import type {FiccRow} from './_rows'

/* Monthly Change — 줄 × **지난 열두 달**. 탭 안에 사는 부품이다.
 *
 * ⬜ **공유 단계에서 `src/ui/data/HeatTable` 로 바꾼다.** 지금 못 쓰는 까닭은 하나다:
 *   `HeatTable` 은 좋/나쁨 축(`good`)을 **표 하나에 한 개** 받는데, 이 판은 **줄마다** 다르다
 *   (KRW 쌍·에너지·금속·곡물은 `down` · Majors·귀금속·지수·운임·차는 `none`).
 *   한 축으로 밀면 금 상승이 빨강이 되고 그건 캐논 위반이다.
 *   ⇒ 고치는 길은 `HeatCell`(또는 줄)에 **선택 `good`** 을 더하는 것 하나이고, 커브 네
 *     화면에는 더하기만 해서 아무 변화가 없다. 그 뒤 이 파일은 지운다.
 *
 * ★★★ **색은 `toneOf` 하나만 쓴다** [캐논]. `HeatTable` 처럼 분위로 농도를 쪼개지 않는다 —
 *   분위는 「이 표 안에서 몇 번째로 큰가」이고 줄마다 단위가 다른 이 표에서는 뜻이 없다
 *   (달러/배럴의 5% 와 bp 의 5 가 같은 칸에 선다).
 *
 * ⚠ **값은 전부 덤프의 `monthly[]` 다.** 여기서 빼거나 나누는 수가 없다.
 */

const MODES = [
  {id: 'heat', label: '히트맵'},
  {id: 'table', label: '표'},
] as const
type Mode = (typeof MODES)[number]['id']

/** 달 칸의 폭 — **못 박는다**(`pixel`).
 *
 * ★★★ 처음엔 `proportional(1, {minWidth})` 이었고 **두 번 틀렸다**(실측 2026-11-23):
 *   ① `minWidth 44` → 1440 에서 열 열셋이 몸통(544)을 넘어 표가 684px · 칸이 두 줄 · 줄 51px
 *   ② `minWidth 56` 에 「드는 칸 수」를 59·63 으로 세도 Astryx 가 **남는 폭을 나눠 주며**
 *      68.7px 씩 줘서 표가 568px — 또 24px 넘쳤다. `proportional` 은 **몸통이 아니라 더 넓은
 *      쪽**을 기준으로 나눈다(패널 570 대 몸통 544).
 * ⇒ 못 박으면 표 폭이 `이름 + n x 64` 로 **셈이 된다**. 남는 폭은 오른쪽에 빈 채로 둔다 —
 *   `FIT.table` 의 규율이 바로 그것이다(「표 폭 = 열의 합」).
 * ★ 64 는 `+13.6` 다섯 자 + 칸 여백이다. 1440 에서 **여섯 달** · 1920 에서 **열두 달**이 선다. */
const MONTH_W = 64

/** 「2026-11」 → 「11월」. 끝 달은 아직 안 끝났으므로 별표를 달고 ⓘ 가 까닭을 적는다.
 *
 *  ★ 달 이름은 **한글**이다 [`docs/LABEL_RULE.md` · 2026-12-01 S5]. §3 의 「영어로 남는
 *    낱말」에 달 이름이 **없고**(테너 `1M`·`3M` 은 기간이지 달 이름이 아니다) §4 도 안
 *    든다 ⇒ 규칙 ④ 「어디에도 없으면 옮긴다」에 걸린다.
 *  ⚠ 칸 폭은 **안 건드렸다** — `MONTH_W` 64px 에 「12월*」(네 글자)이 든다. 옮긴 뒤
 *    `check_wrap` 으로 다시 쟀다(머리말 §5 의 규율). */
const MON = ['1월', '2월', '3월', '4월', '5월', '6월',
  '7월', '8월', '9월', '10월', '11월', '12월'] as const
function monthLabel(m: string, partial: boolean): string {
  const i = Number(m.slice(5, 7)) - 1
  return `${MON[i] ?? m}${partial ? '*' : ''}`
}

const INFO =
  '달마다 월말(그 달의 마지막 관측)끼리의 변화다. '
  + '별표(*)는 이 달이 아직 안 끝났다는 뜻이다. 색은 줄마다의 좋/나쁨 축을 따른다. '
  + '원화 약세와 에너지·금속·곡물 상승이 빨강이고, 주요 통화·귀금속·지수·운임·'
  + '스프레드는 색이 없다. 단위는 줄마다 다르다. 가격 줄은 %, 금리와 스프레드는 '
  + 'bp 이며 줄의 ⓘ 가 적는다. 이 표는 소수 한 자리, 왼쪽 표는 두 자리다.'

type Line = {
  key: string
  label: string
  unit: string
  digits: number
  changeUnit: '%' | 'bp'
  good: FiccRow['good']
  pickIndex: number
  tip: string | null
  by: Map<string, {v: number | null; partial: boolean}>
}

export function MonthlyChange({
  rows,
  ids,
  checked,
  source,
  hiddenNote,
}: {
  /** 탭의 **모든** 줄. 아래 `ids` 가 그중 어느 줄을 세울지 고른다. */
  rows: readonly FiccRow[]
  /** 세울 줄 — **못 박은 목록**이다(D5). 차례도 그대로. */
  ids: readonly string[]
  /** 그림에 켜진 줄 — 여기서는 **표시만** 한다(줄을 바꾸지 않는다). */
  checked: readonly string[]
  source?: string
  /** 「외 N」 — 자리에 안 들어간 줄 수를 제목 줄이 적는다. */
  hiddenNote?: string
}) {
  const [mode, setMode] = useState<Mode>('heat')
  /*  ★★★ **달 칸 수는 폭이 정한다** — 1440 에서 열둘이 **원리상** 안 들어간다(실측
        2026-11-23): 왼쪽 표가 760px 을 요구하므로 오른쪽 열은 570 → 몸통 544 이고,
        이름 칸이 156 이라 달에 남는 폭이 388 = **여섯 칸**(64px 씩). 열둘을 밀어 넣으면
        표가 684px 이 되어 칸이 두 줄로 접히고 줄이 30 → 51px 이 된다.
      ⇒ D4 의 「안 들어가는 줄은 안 그린다」를 **열에도** 적용한다. 1920 에서는 몸통이
        1024 라 **열두 칸이 다 선다**. 몇 칸을 세웠는지는 **제목 줄이 적는다**(「· 6m」).
      ⚠ 명세는 1440 에서도 열둘을 적었다 — 못 지킨 자리이고 보고서 §E 에 수와 같이 적었다. */
  /*  ★★★ **처음 값은 열둘이 아니라 여섯이다** (실측 2026-11-24). 서버는 창 폭을 모르고
        이 수는 `useEffect` 가 재야 알 수 있는데, **수화(hydration)까지 1.5~3.5초**
        동안 서버가 그린 표가 그대로 서 있다. 열둘로 그리면 1440 에서 그 사이 표가
        904px 이 되어 몸통(544)을 **335px 넘고** 그 틈에 재는 자(`check_screens`)가
        「상자 안 넘침」으로 울었다 — 「잠깐 넘친다」도 넘치는 것이다.
      ⇒ **좁은 쪽을 기본으로 둔다.** 1440 의 몸통 544 − 이름 136 = 408 = 여섯 칸이라
        어느 창에서도 안 넘치고, 1920 에서는 재자마자 열둘로 **넓어진다**(줄이 안 는다). */
  const [fitMonths, setFitMonths] = useState<number>(6)
  useEffect(() => {
    const run = () => {
      const body = document.querySelector<HTMLElement>(
        '[data-panel-id="fx.monthly"] [data-panel-body]')
      const head = body?.querySelector<HTMLElement>('thead th')
      if (!body) return
      const avail = body.clientWidth - (head ? Math.ceil(head.getBoundingClientRect().width) : 0)
      //   바닥 넷 — 그 밑으로는 「월간 변화」라고 부를 수 없다.
      setFitMonths(Math.max(4, Math.min(12, Math.floor(avail / MONTH_W))))
    }
    const id = requestAnimationFrame(run)
    document.fonts?.ready.then(run)
    window.addEventListener('resize', run)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('resize', run)
    }
  }, [])

  /*  ★★★ **단위를 화면에 적는다** [목업 복원 · 2026-12-01 리뷰 B3].
   *
   *  이 판은 `%`(가격·환율)와 `bp`(금리·스프레드)를 **한 격자에** 담는다 —
   *  `USD/KRW +5.5`(퍼센트)와 `MSB 1Y - UST 1Y +13.4`(bp)가 같은 열에 선다.
   *  앞 판은 `Line.unit`·`Line.changeUnit` 을 **셈해 놓고 한 번도 안 그렸고**, 단위는
   *  판 ⓘ 안에만 있었다 ⇒ **안 눌러 보면 수를 틀리게 읽는다.**
   *  ★ 승인 목업이 이미 풀어 둔 자리다 — `FICC_FX` 는 줄 이름에 꼬리를 달고
   *    (`USD/KRW %` · `MSB 1Y - UST 1Y bp`), `FICC_Commodity` 는 줄이 전부 `%` 라
   *    **모퉁이 칸에 한 번**(`Monthly %`) 적는다. 그 둘을 그대로 가져온다:
   *      · 섞여 있으면 → **줄마다 꼬리**
   *      · 한 가지면  → **열 머리에 한 번**(이름 칸이 안 넓어진다)
   *  ⚠ 꼬리는 **섞인 판에서만** 붙으므로 원자재 쪽 이름 칸 폭은 한 글자도 안 는다.
   */
  /*  ⛔ **줄 이름에 꼬리를 못 단다 — 재 봤다**(2026-12-01). 목업처럼
      `MSB 1Y - UST 1Y bp` 로 적으니 이름 천장 **136**(`DENSE_LABEL_CAP`)에서 **두 줄로
      접혔다**(`check_ficc_layout`: 「접히는 칸 1개 — cell 2줄」 · 1920×911 과 1440×810 둘 다).
      `LABEL_RULE` §5 의 「글자를 줄여 통과시키지 않는다」가 여기도 걸린다 ⇒ **되돌리고**
      단위를 **칸 말풍선**으로 옮겼다. 화면 규칙이 「칸에 읽을 수 있는 값 **또는** 말풍선」을
      허락하고, 말풍선은 **폭을 한 px 도 안 쓴다**. 덤으로 **자리수도 되살린다**(칸은 한 자리). */
  /** 한 가지일 때 열 머리가 적는 글자 — 「계열」 대신 「월간 %」(목업 `Monthly %` 의 자리). */
  const soleUnit = useMemo(() => {
    const us = new Set(
      ids.map((id) => rows.find((r) => r.id === id)?.changeUnit).filter(Boolean))
    return us.size === 1 ? [...us][0] : null
  }, [ids, rows])

  const lines: Line[] = useMemo(
    () =>
      ids
        .map((id) => rows.find((r) => r.id === id))
        .filter((r): r is FiccRow => !!r)
        .map((r) => ({
          key: r.id,
          label: r.label,
          unit: r.unit,
          /*  ★★★ **자리수가 하나다** — 왼쪽 표에서는 둘인데 여기서는 하나다. 까닭은 폭이다:
              `+13.57`(여섯 자)이 좁은 칸에서 **두 줄로 접혀**(실측 2026-11-23) 줄이
              30 → 40px 이 됐고 판이 열을 넘었다. `+13.6`(다섯 자)은 64px 칸에 든다.
              ⚠ 등록된 규칙 변경이다(`docs/RULE_CHANGES.md` 2026-11-23) — 덤프의 수는
                그대로이고 **찍는 자리수만** 다르다. 두 자리는 왼쪽 표가 들고 있다. */
          digits: 1,
          changeUnit: r.changeUnit,
          good: r.good,
          pickIndex: checked.indexOf(r.id),
          tip: r.tip,
          by: new Map(r.monthly.map((m) => [m.m, {v: m.v, partial: m.partial}])),
        })),
    [rows, ids, checked],
  )

  /*  달 축 — 줄마다 달 목록이 같을 **까닭이 없으므로** 합집합의 마지막 열둘을 쓴다
      (bbg 열둘과 funding 열둘이 같은 달인 것은 실측이고 보장이 아니다). */
  const months = useMemo(() => {
    const set = new Set<string>()
    for (const l of lines) for (const m of l.by.keys()) set.add(m)
    return [...set].sort().slice(-fitMonths)
  }, [lines, fitMonths])

  const partial = useMemo(
    () => new Set(months.filter((m) => lines.some((l) => l.by.get(m)?.partial))),
    [months, lines],
  )

  const columns: TableColumn<Line>[] = useMemo(
    () => [
      {
        key: 'label',
        /*  한 가지 단위면 **머리가 단위를 적는다**(목업 `Monthly %` 의 자리). 섞여 있으면
            줄마다 꼬리가 적으므로 머리는 「계열」로 둔다. */
        header: soleUnit ? `월간 ${soleUnit}` : '계열',
        /*  ★ 이름 칸에 **천장**을 둔다(`DENSE_LABEL_CAP` 과 같은 136). 안 두면 긴
            이름(`Natural gas (HH)`)이 칸을 넓혀 **달 칸이 하나 줄고**, 같은 1440 에서
            FX 는 여섯 달 · Commodity 는 다섯 달이 서서 두 탭이 어긋난다(실측 2026-11-24).
            [OWNER 2026-11-24] 「6 months at 1440, 12 at 1920」 — 탭이 달라도 같은 수다. */
        width: pixel(Math.min(
          DENSE_LABEL_CAP,
          labelWidth(lines.map((l) => l.label),
            {chip: true, header: soleUnit ? `월간 ${soleUnit}` : '계열'}))),
        renderCell: (l) => {
          const body = (
            <HStack gap={2} vAlign="center">
              {/*  켜진 줄의 **계열색 점** — 그림과 이 표를 잇는 단서다(줄을 안 바꾼다). */}
              {l.pickIndex >= 0 && (
                <SeriesDot index={l.pickIndex} />
              )}
              {/*  ★ 단위를 **이름 칸에 안 적는다** — 열셋이 672px 을 나눠 쓰는 자리라
                   한 글자가 칸 하나를 먹는다. 단위는 ⓘ 와 판 ⓘ 가 적는다. */}
              <Text type="label">{l.label}</Text>
            </HStack>
          )
          return l.tip == null ? body : <Tooltip content={l.tip}>{body}</Tooltip>
        },
      },
      ...months.map((m, ci) => ({
        key: `m${ci}`,
        header: monthLabel(m, partial.has(m)),
        //   칸은 **고르게** 나눠 갖는다 — 행렬이라 같은 폭이어야 눈이 읽는다.
        //   못 박은 폭(머리 ★★★) — `proportional` 은 몸통보다 넓은 쪽을 나눈다.
        width: pixel(MONTH_W),
        align: 'center' as const,
        renderCell: (l: Line) => {
          const cell = l.by.get(m)
          const v = cell?.v ?? null
          const body = unsignedDelta(v, l.digits)
          const text = v == null || !body
            ? MISSING
            : `${v < 0 && Number(body.replace(/,/g, '')) !== 0 ? '-' : '+'}${body}`
          const tone = toneOf(v, l.good)
          /*  ★ 뜻은 **틴트**가 진다 — Table 보기는 평문이고 색이 필요하면 Heatmap 으로 바꾼다.
              ⚠ **까닭이 바뀌었다** [OWNER 2026-12-01]: 앞 줄은 「no coloured text」를 근거로
                적혀 있었는데 그 규칙이 **걷혔다**(변화 값은 좋/나쁨 색을 **입는다**).
                그래도 **이 판은 안 바꿨다** — 색을 입히는 일은 **공유 변화 칸 부품에서 한 번**
                하기로 했고(통합자 몫) 이 판은 그 부품을 안 쓴다(머리 ⬜: 공유 `HeatTable`
                로 옮길 자리다). 여기서 손으로 칠하면 **탭 전용 색**이 하나 더 생긴다.
              ⇒ 칸은 지금도 **값이 글자로** 서고 말풍선이 단위까지 적으므로 「색만으로 뜻을
                지지 않는다」는 지켜진다. 색을 더하는 것은 **그 부품이 올 때** 같이 한다. */
          const bg = mode === 'heat' && tone && tone !== 'flat' ? TONE_TINT[tone] : undefined
          /*  ★★★ **칸마다 말풍선** [2026-12-01 리뷰 B3]. 이 격자는 `%`(가격·환율)와
              `bp`(금리·스프레드)를 **한 자리에** 담는데 앞 판은 단위를 **판 ⓘ 안에만**
              두었다 — `USD/KRW +5.5`(퍼센트)와 `MSB 1Y - UST 1Y +13.4`(bp)가 같은 열에
              서는데 화면이 그 차이를 **한 글자도 안 말했다**.
              ⇒ 말풍선이 **계열 · 달 · 단위 붙은 값**을 적는다. 폭을 안 쓰고,
                칸이 한 자리로 깎은 **둘째 자리까지** 여기서 돌려준다.
              ⚠ 집의 `HeatTable` 도 칸 말풍선을 싣는다(커브·캘린더가 그걸 쓴다) — 같은 어법이다. */
          const full = v == null
            ? '값 없음'
            : `${v > 0 ? '+' : ''}${v.toFixed(2)}${l.changeUnit === 'bp' ? 'bp' : '%'}`
          const tip = `${l.label} · ${monthLabel(m, partial.has(m))}`
            + ` · ${full}${cell?.partial ? ' (이 달은 아직 안 끝났다)' : ''}`
          return (
            <Tooltip content={tip}>
              <StackItem
                // astryx-ok: 칸 틴트 — Astryx 에 임의 토큰 색의 칸 배경이 없다 (GAPS G2b)
                style={{background: bg, width: '100%', textAlign: 'center'}}
                data-month-cell=""
              >
                <Text type="label" hasTabularNumbers color={v == null ? 'secondary' : 'primary'}>
                  {text}
                </Text>
              </StackItem>
            </Tooltip>
          )
        },
      })),
    ],
    [lines, months, partial, mode],
  )

  return (
    <Panel
      id="fx.monthly"
      /*  제목 줄이 **몇 달 · 몇 줄**을 적는다 — 그 글자는 몸통 키를 안 쓴다(HOME 의 「외 N」). */
      title={`월간 변화 · ${months.length}개월${hiddenNote ? ` · ${hiddenNote}` : ''}`}
      source={source}
      info={INFO}
      /*  ★★★ `fill` **이다 — 그림도 `fill` 이라 둘이 열을 나눈다.**
       *
       *  세 판을 거쳤다(실측 2026-11-23):
       *   ① `fill` + 월간이 먼저 자리를 먹음 ⇒ 월간 465px · 그림 **180px**(바닥 360의 반)
       *   ② `fill` 없이 제 키 ⇒ 판이 **제 내용보다 작은 키에 고정**됐다. `Panel` 안쪽
       *      사슬이 `minHeight: 100%` 여서 부모가 주는 키를 넘지 못한다 — 내용 270px 인데
       *      판 315px · 몸통 257px 이고 그 12px 이 **몸통 스크롤**로 남았다. 바깥에
       *      `flexShrink: 0` 을 줘도 그 fixpoint 는 안 바뀐다.
       *   ③ **둘 다 `fill`** ⇒ split 이 **내용과 무관하게** 먼저 정해지고, 그 키에 맞춰
       *      줄 수를 센다(`_FiccTab::monthlyRows` → `planMonthly`). 한 방향이라 안 흔들린다.
       */
      fill
      actions={
        <SegmentedControl label="보기" value={mode} onChange={(v) => setMode(v as Mode)}>
          {MODES.map((x) => (
            <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
          ))}
        </SegmentedControl>
      }
    >
      {/*  ★★★ `FIT.table` — **표 폭 = 열의 합**이다. 없으면 Astryx 가 그릇을 채우려고
           못 박은 폭을 **늘려** 버린다(실측 2026-11-23: `pixel(64)` 가 76px 로 서고 표가
           568px 이 되어 못통 544 를 넘었다 · 그 가로 마대가 **세로 넘침**을 만들었다).
           남는 폭은 오른쪡에 믈 채로 둔다 — `src/ui/data/fit.ts` 의 규률 그대로다. */}
      <Table
        data={lines}
        columns={columns}
        idKey="key"
        density="compact"
        dividers="grid"
        xstyle={FIT.table}
      />
    </Panel>
  )
}
