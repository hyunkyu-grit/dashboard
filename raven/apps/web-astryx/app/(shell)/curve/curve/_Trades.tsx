'use client'

import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import * as stylex from '@stylexjs/stylex'
import type {TradeRow} from '@/lib/curvePcaModel'
import {MISSING, level, signed} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {FIT} from '@/src/ui/data/fit'
import {TONE_TEXT} from '@/src/ui/finance/semantics'
import {deltaText} from '../../home/now/_fmt'
import {ZStrip} from './_ZStrip'

/* 왼쪽 상자 — **커브 트레이드 · 싼 쪽 셋.**
 *
 * ★★★ **2026-12-02 — 「전부 보이기」에서 「싼 쪽 셋」으로** [OWNER 4.3]:
 *   「Universe: **every** 2-leg spread and 3-leg fly from the full tenor set … Show the
 *    **3 highest residual z (cheapest)** per table, sorted by z descending; **always 3 rows**」
 *   테너 열넷이면 후보가 스프레드 **91** · 플라이 **364** 다(C(14,2)·C(14,3)) ⇒ 다 보이면
 *   455줄이고 상자가 구른다([OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데」). 셋만 세운다.
 * ★ 자르는 것은 **`slice(0,3)` 하나**다 — 정렬·등수는 **모형이** 박아서 준다
 *   (`curvePcaModel::ranked`). 화면이 다시 세지 않는다(「화면은 셈하지 않는다」).
 * ★ 줄 말풍선이 **다리·현재·적정가·z·반감기·헤지·등수**를 한 번에 적는다 [OWNER 4.3]
 *   — 이름 칸에 업혔다(그 칸이 줄의 이름이다). 칸마다의 말풍선은 **그대로 남는다**
 *   ([OWNER 2026-11-30] 「모든 수에 말풍선」).
 * ★ 변화 열은 **공유 `ChgCell`** 을 지난다. 스프레드·플라이도 금리와 **같은 규칙**이다
 *   [OWNER] — 오르면 빨강 · 내리면 초록 ⇒ `good='down'`. bp 라 % 줄은 안 선다(`ofRate` 기본).
 * ⚠ **`적정가 대비`·`z` 에는 색을 안 입힌다** — 좋/나쁨이 없는 양이다(`good:'none'` 자리).
 *   판정은 **신호 열**이 글자로 적는다. 색을 두 자리에 주면 같은 뜻이 두 번 선다.
 * ⚠ 표는 `FIT.table` 로 **제 폭만** 쓴다 — 상자를 채우게 늘리면 `check_wrap` 의 여유가
 *   0 이 되고(인계받은 함정) 열이 비례 확대돼 칸이 접힌다(`_Levels.tsx` 머리말의 그 사고).
 */

/* 열 폭 — **한 자리**. 정의역이 폭을 정한다(§1).
 *
 * ★★★ **첫 판이 빨갰다 — 수만 보고 폭을 정했고 «열 머리»를 안 셌다**(실측 2026-12-01,
 *   `check_hscroll` 칸 열셋 × 두 주소 = 26). 내 자는 **패널**을 재서 774/774 초록이었는데
 *   저 자는 **칸**을 잰다: 「적정가 대비 bp」 머리가 **101px** 를 요구하는데 열이 64 였다
 *   (`th.적정가 대비 bp 64 ← 101`). ⇒ **열 폭의 정의역에는 머리글자와 칸 물받이(16px)도 든다.**
 * ★ 머리는 **오너가 적은 이름 그대로**로 되돌렸다 [OWNER 13:30] — 「1W 변화」·「적정가」·
 *   「적정가 대비」·「반감기」·「잔차 z」. 거기에 내가 붙였던 ` bp`·` 일`·σ 범례가 머리를
 *   넓혀 넘침을 만든 것이다. 단위는 **각주와 출처 줄**이 적는다.
 *   ⚠ §3 은 「단위는 열 머리에」라 적는다 — 그 둘이 부딪치는데 **가로 넘침이 금지**이고
 *     오너의 이름표가 더 늦고 더 구체적이라 이름표를 따랐다. 보고에 적었다.
 * ★ 잰 요구 폭(머리): 현재 bp 61 · 1W 변화 66 · 적정가 55 · 적정가 대비 83 · 반감기 57.
 *   합은 **732** 이고 패널 몸통 **750** 에 여유 18 이 남는다(여유 0 은 `check_wrap` 이 싫어한다). */
/* ★★★ **셋째 판이 빨갰다 — 폭을 «로드된 웹폰트»로만 쟀다**(관문 ④ 2026-12-01 · 수리
 *   2026-12-02 레인 A). `check_hscroll` 이 두 창에서 같은 칸 셋을 집었다:
 *     `th.적정가 56 ← 58` · `th.적정가 대비 84 ← 90` · `th.반감기 56 ← 58`  (3열 × 2창 = 6)
 *   ⚠ **내 트리에서는 재현이 안 됐다**(같은 자 · 같은 덤프 · 두 창 모두 0). 까닭을 브라우저
 *     에서 쟀다 — 열 머리의 요구 폭은 **어느 서체가 한글을 그리느냐**에 따라 달라진다:
 *       서체 스택            적정가   적정가 대비   반감기   (+ 칸 물받이 16)
 *       Paperlogy(로드됨)      37         65         37   ⇒ 53 / 81 / 53  → 56/84/56 로 통과
 *       Figtree + 시스템 sans   42         74         42   ⇒ 58 / 90 / 58  → **관문이 적은 그 수**
 *       Noto Sans KR          42         75         42   ⇒ 58 / 91 / 58
 *     관문이 잰 창은 **Paperlogy 가 아직 안 붙은 창**이었다(`document.fonts` 는 Figtree 만
 *     로드돼 있었다). `c0f4e87f` 가 쟀을 때는 붙어 있었고 여유가 **1~2px** 뿐이라 서체가
 *     한 번 미끄러지면 바로 잘린다.
 *   ⇒ ★★★ **폭의 정의역에는 «서체 스택»도 든다** — 가장 넓은 폴백(Noto Sans KR)으로 잡는다.
 *     이 리포의 「정의역으로 재라」가 글자 수에만 걸린 줄 알았던 자리다.
 * ★ 늘린 다섯(폴백 요구 + 물받이 16): now 66→67 · chg 68→72 · fair 56→58 · gap 84→91 ·
 *   hl 56→58 (+16). 패널 몸통이 **750** 이므로 그만큼을 돌려받아야 한다 ⇒ `strip` 104→100
 *   (σ 띠 SVG 가 86→82 · 글자가 아니라 그림이라 폭이 뜻을 안 바꾼다). 합 **748 ≤ 750**. */
/* ★★★ **넷째 판 — 이름 칸이 «테너 열넷» 때문에 넓어졌다**(2026-12-02 · 4.2 의 결과).
 *   옛 이름은 `2s5s10s`(최장 8자)였고 새 짜임은 `1.5Y/10Y/30Y`(**12자**)다 — 옛 관용구가
 *   6M·9M·1.5Y 다리를 못 적어서 `A/B/C` 로 통일했기 때문이다(`curvePcaModel` 머리말).
 *   폭은 **정의역의 가장 넓은 값**으로 잡는다(§1) — 오늘 뜬 값이 아니라 **지을 수 있는
 *   가장 긴 이름**이다. 가장 긴 플라이가 `1.5Y/10Y/30Y`·`1.5Y/12Y/30Y` 꼴(12자)이고
 *   가장 넓은 폴백 서체(Noto Sans KR)에서 **86px** 를 요구한다 ⇒ 물받이 18 을 더해 **104**.
 *   ⚠ 서체 스택도 정의역에 든다 — 이 파일이 **세 판** 그 자리에서 빨갰다(위 주석들).
 * ★ 늘린 32px(72→104)를 **σ 띠에서 돌려받는다**(100→68 · 그림이라 폭이 뜻을 안 바꾼다).
 *   합이 그대로 **748** 이고 패널 몸통 750 에 여유 2 가 남는다 — 1.10 이 왼쪽을 1130 으로
 *   넓히면 띠가 제 폭을 되찾는다.
 */
/* ★★★ **다섯째 판 — 왼쪽 열이 1130 이 됐다**(1.10 · 2026-12-02). 패널 몸통이 750 → **1104**
 *   이므로 열이 그 폭을 나눠 쓴다. 앞 판에서 **σ 띠에서 꺼내 쓴 32px 을 돌려줬다** —
 *   띠는 `1130 이면 넉넉하다`라 적어 둔 바로 그 자리다(아래 240px).
 * ★ 글자 칸은 **폴백 서체 요구 + 물받이 18** 위로만 올린다(정의역이 폭을 정한다 · §1):
 *     name 104→120 (가장 긴 `1.5Y/10Y/30Y` 86 + 18 = 104 가 바닥 · 여유 16)
 *     now 67→80 · chg 72→86 · fair 58→70 · gap 91→100 · z 60→70 · hl 58→70 ·
 *     hedge 108→130 (`0.50 : 1 : 0.62` 87 + 18 = 105 가 바닥) · signal 62→70
 *   합 **1036** · 몸통 **1104** ⇒ 여유 **68**(`SLACK_MIN` 8 을 넉넉히 넘는다).
 * ⚠ 여유를 0 으로 꽉 채우지 않는다 — 서체가 한 번 미끄러지면 그날 접힌다(위 셋째 판). */
const W = {
  name: 120,
  now: 80,
  chg: 86,
  fair: 70,
  gap: 100,
  strip: 240,
  z: 70,
  hl: 70,
  hedge: 130,
  signal: 70,
} as const

/* ★★★ **둘째 판도 빨갰다 — 이번엔 «접힘»이다**(실측 2026-12-01 `check_wrap` 칸 여덟).
 *   `check_hscroll` 은 **초록**이었다: 칸이 넘치는 대신 **줄을 바꿔** 버리기 때문이다.
 *   그래서 자가 둘이어야 한다 — 「넘쳤나」와 「접혔나」는 **다른 물음**이다.
 *   접힌 것: `-0.8σ`·`-0.3σ`(z 열) · `0.50 : 1 : 0.62`(헤지 열) · 묶음 머리 둘.
 *   ⚠ 수가 두 줄로 쪼개지는 것은 **말줄임과 같은 등급의 읽기 결함**이다(`_Levels.tsx` 가
 *     적어 둔 `↓ -11.` / `3` 사고와 같은 꼴이다).
 * ★★★ **「신호」 열은 오늘 값이 아니라 «정의역»으로 잰다**(§1). 오늘은 전부 `-`(6px)라
 *   50px 로도 조용했지만, 이 열이 담을 가장 넓은 값은 **`Cheap`(굵게 42px)** 이고
 *   물받이 16 을 더하면 **58** 이다 ⇒ 50 이면 신호가 뜨는 날 **그날 처음 접힌다.**
 *   「며칠 초록이었다」가 그 사고의 모양이고 이 리포에 이미 적혀 있다.
 * ★ 전부 **브라우저에서 잰 수**다(`Range` 는 접힌 폭을 주므로 **nowrap 탐침**으로 쟀다):
 *     머리 트레이드 50 · 현재 bp 45 · 1W 변화 48 · 적정가 37 · 적정가 대비 65 ·
 *     잔차 z 35 · z 7 · 반감기 37 · 헤지 비율 53 · 신호 25   (+ 물받이 16)
 *     칸  `Cheap` **42** · `0.50 : 1 : 0.62` **87** · `+2.0σ` **39**
 *   합 **736** · 패널 몸통 **750** ⇒ 여유 **14**. ⚠ 왼쪽 열이 **776**(목업의 1130 이 아니다 —
 *     그 캐논은 머지 안 된 `conform-curve` 것이다)라 띠가 86px 로 좁다. 1130 이면 넉넉하다.
 */
/** 칸 물받이 — `sr-table` 의 좌우 여백 합(실측: td 150 에 svg 142 를 넣으니 158 을 요구했다). */
const CELL_PAD = 18

export const TRADES_W = Object.values(W).reduce((a, b) => a + b, 0)

type Row = Record<string, unknown> & {key: string; t: TradeRow}

const ink = stylex.create({
  v: (c: string | null) => ({color: c}),
  group: {fontWeight: 600},
})

function num(v: number | null, digits: number): string {
  return v == null ? MISSING : level(v, digits)
}

/* 잔차 z 점의 색 — **싸냐 비싸냐**다 [OWNER 2026-12-01] 「Cheap = green, Rich = red,
 * neither = gray」 · [OWNER 2026-12-02 4.1] 「Cheap/Rich colors on 잔차 z dots」.
 *
 * ⚠ **부호가 아니라 문턱**이다. `z = +0.4` 는 싼 것이 아니라 **평소 범위**다 — 부호로
 *   칠하면 잡음이 전부 초록·빨강이 되고 그러면 색이 아무 말도 안 한다(명세의 ±1.5 가
 *   거기서 온다). 「0」과 「아직 못 잰다」를 안 섞는 그 규율의 색 판이다.
 * ⚠ 못 센 z 는 **색이 없다** — 모르는 것에 색을 입히면 거짓말이다(`lib/format` 머리말). */
function cheapInk(z: number | null): string | null {
  if (z == null) return null
  if (z >= 1.5) return TONE_TEXT.good
  if (z <= -1.5) return TONE_TEXT.bad
  return null
}

/* 줄 말풍선 — [OWNER 2026-12-02 4.3] 「Row tooltip: **legs, current, fair value, z,
 *   half-life, hedge ratio, rank among all candidates** (e.g. "3 / 120")」.
 *
 * ★ 한 문장에 일곱을 담는다. 이름 칸에 업히는 까닭: 그 칸이 **줄의 이름**이고, 표에 줄
 *   전체를 받는 자리가 없다(Astryx `Table` 에 행 말풍선이 없다 — 칸마다다).
 * ⚠ 수는 **모형이 준 그대로** 적는다. 여기서 다시 세면 칸의 수와 말풍선의 수가 갈리고,
 *   갈린 둘이 한 줄에 서면 어느 쪽이 참인지 알 길이 없다.
 */
function rowTip(t: TradeRow): string {
  const legs = t.kind === 'fly' ? '2×벨리 − 양끝' : '장기 − 단기'
  return [
    `${t.name} (${legs})`,
    `현재 ${num(t.nowBp, 1)}bp`,
    `적정가 ${num(t.fairBp, 1)}bp`,
    `적정가 대비 ${t.gapBp == null ? MISSING : signed(t.gapBp, 1)}bp`,
    `z ${t.z == null ? MISSING : signed(t.z, 1)}σ`,
    `반감기 ${t.halfLifeBd == null ? MISSING : `${level(t.halfLifeBd, 0)}일`}`,
    `헤지 ${t.hedge ?? MISSING}`,
    //   등수의 분모가 **후보 전체**다 — 보이는 셋이 아니다.
    `싼 쪽 등수 ${t.rank} / ${t.nCandidates}`,
  ].join(' · ')
}

/** 말풍선 한 줄을 업은 수 — [OWNER 2026-11-30] 「모든 수에 말풍선」. */
function Tip({tip, children}: {tip: string; children: React.ReactNode}) {
  return <Tooltip content={tip}>{children}</Tooltip>
}

/** 묶음마다 보이는 줄 수 [OWNER 4.3] 「always 3 rows」. */
const TOP = 3

export function Trades({
  trades,
  basis,
  skipped,
  absentTenors,
}: {
  trades: readonly TradeRow[]
  /** 변화 열이 **1D 냐 1W 냐** — 고르개가 이 열 하나만 바꾼다. */
  basis: '1D' | '1W'
  /** 테너가 없어 못 지은 트레이드 — 표 아래 한 줄로 적는다(지어내지 않는다). */
  skipped: readonly string[]
  /** 명세에 있으나 **창고에 없는** 테너(3M · 50Y). 못 지은 까닭이 이것뿐이면 이 줄만 선다. */
  absentTenors: readonly string[]
}) {
  /*  모형이 이미 z 내림차순으로 줬다 — 머리에서 셋을 뗀다(다시 세지 않는다). */
  const spreads = trades.filter((t) => t.kind === 'spread').slice(0, TOP)
  const flies = trades.filter((t) => t.kind === 'fly').slice(0, TOP)


  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: '트레이드',
      width: pixel(W.name),
      renderCell: (r) => (
        <Tip tip={rowTip(r.t)}>
          <Text>{r.t.name}</Text>
        </Tip>
      ),
    },
    {
      key: 'now',
      header: '현재 bp',
      align: 'end',
      width: pixel(W.now),
      renderCell: (r) => (
        <Tip tip="오늘 종가로 셈한 그 조합의 값이다.">
          <Text hasTabularNumbers>{num(r.t.nowBp, 1)}</Text>
        </Tip>
      ),
    },
    {
      key: 'chg',
      header: `${basis} 변화`,
      align: 'end',
      width: pixel(W.chg),
      renderCell: (r) => {
        const v = basis === '1W' ? r.t.chg1wBp : r.t.chg1dBp
        return (
          <Tip tip={`${basis === '1W' ? '영업일 다섯' : '하루'} 전과의 차이다. 오르면 불리, 내리면 유리.`}>
            {/*  금리와 **같은 규칙**이다 [OWNER] — 공유 칸을 지나므로 색이 한 자리에서 난다. */}
            <ChgCell abs={v} absText={deltaText(v, 1)} good="down" split="abs" />
          </Tip>
        )
      },
    },
    {
      key: 'fair',
      header: '적정가',
      align: 'end',
      width: pixel(W.fair),
      renderCell: (r) => (
        <Tip tip="오늘 레벨·커브·플라이 점수로 커브를 다시 만든 뒤 같은 조합으로 묶은 값이다.">
          <Text color="secondary" hasTabularNumbers>
            {num(r.t.fairBp, 1)}
          </Text>
        </Tip>
      ),
    },
    {
      key: 'gap',
      header: '적정가 대비',
      align: 'end',
      width: pixel(W.gap),
      renderCell: (r) => (
        <Tip tip="현재 − 적정가다. 양수면 적정가보다 높다(싸다).">
          {/*  ⚠ 좋/나쁨이 없는 양이라 **색이 없다** — 판정은 신호 열이 적는다. */}
          <Text hasTabularNumbers>{r.t.gapBp == null ? MISSING : signed(r.t.gapBp, 1)}</Text>
        </Tip>
      ),
    },
    {
      key: 'strip',
      header: '잔차 z',
      align: 'center',
      width: pixel(W.strip),
      renderCell: (r) => (
        <Tip tip="지난 1년 잔차 분포 위의 오늘 자리다. 회색 띠가 ±1σ·±2σ, 가운데 선이 0 이다.">
          <ZStrip
            z={r.t.z}
            width={W.strip - CELL_PAD}
            label={`${r.t.name} 잔차 z 자리`}
            ink={cheapInk(r.t.z)}
          />
        </Tip>
      ),
    },
    {
      key: 'z',
      header: 'z',
      align: 'end',
      width: pixel(W.z),
      renderCell: (r) => (
        <Tip tip="적정가 대비를 지난 1년 잔차의 σ 로 나눈 수다. 평균을 빼지 않는다.">
          <Text hasTabularNumbers weight={(r.t.z ?? 0) >= 1.5 || (r.t.z ?? 0) <= -1.5 ? 'bold' : undefined}>
            {r.t.z == null ? MISSING : `${signed(r.t.z, 1)}σ`}
          </Text>
        </Tip>
      ),
    },
    {
      key: 'hl',
      header: '반감기',
      align: 'end',
      width: pixel(W.hl),
      renderCell: (r) => (
        <Tip
          tip={r.t.halfLifeBd == null ? '평균회귀 추정 안 됨' : '잔차가 절반 돌아오는 데 걸리는 평균 영업일이다.'}
        >
          <Text color="secondary" hasTabularNumbers>
            {r.t.halfLifeBd == null ? MISSING : `${level(r.t.halfLifeBd, 0)}일`}
          </Text>
        </Tip>
      ),
    },
    {
      key: 'hedge',
      header: '헤지 비율',
      align: 'end',
      width: pixel(W.hedge),
      renderCell: (r) => (
        <Tip
          tip={
            r.t.kind === 'fly'
              ? '날개 : 벨리 : 날개 DV01 비율이다. 레벨(PC1)과 커브(PC2) 노출이 0 이 되게 풀었다.'
              : '장기 1단위 DV01 당 단기 DV01 비율이다. 레벨(PC1) 노출이 0 이 되게 풀었다.'
          }
        >
          <Text color="secondary" hasTabularNumbers>
            {r.t.hedge ?? MISSING}
          </Text>
        </Tip>
      ),
    },
    {
      key: 'signal',
      header: '신호',
      align: 'end',
      width: pixel(W.signal),
      renderCell: (r) => (
        <Tip tip="z 가 +1.5 이상이면 Cheap 이고, 아니면 빈 칸이다.">
          {/*  ★★★ **판정어에는 색을 안 입힌다** [OWNER 2026-12-01] 「Verdict words (매수,
               매도, Cheap/Rich as a *word*) stay **uncolored**」. 옛 판은 이 글자에
               초록/빨강을 줬다 — 색은 **변화분과 싸냐 비싸냐의 점**이 들고, 낱말은 안 든다.
               ⚠ 그래서 `TONE_TEXT` 가 이 파일에서 **더 안 쓰인다**(수입을 지웠다). */}
          <Text hasTabularNumbers weight={r.t.signal == null ? undefined : 'bold'}>
            {r.t.signal ?? MISSING}
          </Text>
        </Tip>
      ),
    },
  ]

  /*  ★★★ **묶음 머리를 표 «밖»으로 꺼냈다.** Astryx `Table` 에 칸 합치기가 없어서 첫 판은
      머리를 **`name` 열(72px) 안에** 넣었고, 「플라이 - 레벨, 커브(PC1, PC2) 중립 비율」이
      거기서 **네 줄로 접혔다**(실측 `check_wrap`). 표 둘로 가르면 머리가 **제 줄 전체**를
      쓰고 열 폭은 둘이 같아 눈이 한 자로 읽는다. */
  const group = (label: string, rows: readonly TradeRow[]) => (
    <>
      <Text type="supporting" color="secondary" xstyle={ink.group}>
        {label}
      </Text>
      <Table<Row>
        xstyle={FIT.table}
        data={rows.map((t) => ({key: `${t.kind}-${t.name}`, t}))}
        columns={columns}
        idKey="key"
        density="compact"
        dividers="rows"
        hasHover
      />
    </>
  )

  return (
    <>
      {/*  머리가 **분모를 적는다** — 「셋」이 어디서 온 셋인지 모르면 표가 거짓말을 한다. */}
      {group(
        `스프레드 - 싼 쪽 ${spreads.length} / 후보 ${spreads[0]?.nCandidates ?? 0} · 레벨(PC1) 중립 비율`,
        spreads,
      )}
      {group(
        `플라이 - 싼 쪽 ${flies.length} / 후보 ${flies[0]?.nCandidates ?? 0} · 레벨, 커브(PC1, PC2) 중립 비율`,
        flies,
      )}
      {/*  한 줄 각주 — 뜻을 적는다(수를 적지 않는다). */}
      <Text type="supporting" color="secondary">
        {'값은 모두 bp · 적정가 = 레벨·커브·플라이 점수로 다시 만든 값 · ' +
          '적정가 대비 = 현재 − 적정가 · 잔차 z 띠의 회색은 ±1σ·±2σ, 가운데 선이 0 · ' +
          'z 는 지난 1년 잔차의 σ 기준 · 반감기 = 잔차가 절반 돌아오는 평균 영업일 · ' +
          'Cheap = z +1.5 이상 · 묶음마다 z 큰(싼) 순으로 셋'}
      </Text>
      {/*  ★★★ **「못 지은 트레이드」 줄은 지을 게 없을 때만 선다** [OWNER 4.3] 「Remove the
           "못 지은 트레이드" note if all are buildable; else list only what is missing and why」.
           테너 열넷이 다 들어와서 후보 455 가 **전부** 지어진다 ⇒ 오늘은 이 줄이 **없다**.
           ⚠ 지우지 않고 **조건부로** 둔다 — 덤프가 테너를 잃는 날 그 사실이 글자로 서야 한다. */}
      {skipped.length > 0 ? (
        <Text type="supporting" color="secondary">
          {`만들지 못한 트레이드 ${skipped.join(' · ')} · 그 테너의 일별 이력이 없다`}
        </Text>
      ) : null}
      {/*  창고에 **없는** 테너는 「못 지었다」와 **다른 사실**이라 줄을 따로 둔다. */}
      {absentTenors.length > 0 ? (
        <Text type="supporting" color="secondary">
          {`${absentTenors.join(' · ')} 는 DB 의 어느 표에도 없어 테너에 표시되지 않는다. 지어내지 않는다`}
        </Text>
      ) : null}
    </>
  )
}
