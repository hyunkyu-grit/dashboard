'use client'

import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, signed} from '@/lib/format'
import type {MomentumSleeve} from '@/lib/data'
import {BLEND_WEIGHT, rateWord} from './_blend'

/** 신호 판이 **쓰는 것만** — `perf`(연손익·샤프·낙폭)는 여기까지 **오지도 않는다**.
 *
 *  ★★★ 검토가 잡은 자리다. 부품이 `perf` 를 «안 읽는» 것만으로는 모자라다 —
 *  `page.tsx` 가 덤프를 **통째로** 넘기면 그 수가 RSC 페이로드에 실려 브라우저
 *  devtools 에서 **복구된다**. 이 리포의 기준이 이미 그렇게 적혀 있다:
 *  「『가린다』는 **질의도 안 한다**는 뜻이다 — 셈해 두고 UI 에서만 숨기면 다음
 *  사람이 그 칸을 찾아 켠다」(`guards/sleeve.test.ts`). ⇒ **경계에서 끊는다.** */
export type SleeveSignalData = Pick<MomentumSleeve, 'signals' | 'absent' | 'asof'>
import {DENSE} from '../_density'

/* **신호 판 둘** — 기계의 출력처럼 [OWNER 2026-12-01].
 *
 * ★★★ **왜 룩백 격자를 되살렸나.** 앞 판은 「룩백별 격자 표(10열)를 지웠다 — 그 내용은
 *   합성·동의 한 줄로 남고, 룩백별 신호를 줄줄이 적는 것은 「다 보여 주기」이지 답이 아니다」
 *   라 적고 한 줄만 남겼다. [OWNER 2026-12-01] 「Momentum must LOOK LIKE AN AUTOMATED
 *   ALGORITHM (a machine's output, not an analyst's note)」가 그 판단을 **뒤집는다** —
 *   합성 한 수만 적으면 그것은 **사람이 내린 결론**처럼 읽히고, 기계의 출력은 **부품이
 *   보이는 것**이다. 지운 글을 지우지 않고 까닭을 같이 남긴다.
 *
 * ★★★ **50/50 합성 — 2026-12-02 에 이 글이 갈렸다.** 여기 적혀 있던 것은
 *   「거시 다리가 동결(2026-09-08)이라 엔진이 혼합을 안 낸다(`absent['sleeve.signals.blend']`)
 *   ⇒ 그 줄은 `-` 다」였다. **그 근거가 오늘 성립하지 않는다**(실측):
 *     · `absent` 에 그 열쇠가 **없다**(한 줄뿐이고 원장 줄이다) · `macroLevel` = `current`
 *     · 덤프의 문은 `stale` 일 때만 닫히고(`dump_momentum_sleeve.py:192`) **열려 있다**
 *     · 상류가 `blend` 열쇠를 **애초에 안 낸다**(`sleeve.py::build_signals` 의 return)
 *     · 개정(`AMEND_sleeve_5050_2026-11-30` §1(3))이 혼합 신호를 **「보여 준다」로 올렸고**
 *       `guards/sleeve.test.ts:182-184` 가 「서 있다 → **수 있고** 까닭 없다」라 적는다
 *   ⇒ **막힌 것이 아니라 빈 것**이었다. 그래서 한동안 **화면이 두 다리로 유도**했다.
 *   ✅ **그 유도도 2026-12-02 에 걷었다** [OWNER 2026-12-02 1.2] 「the momentum engine
 *     publishes the blend key …; scan/sleeve reads it; **remove the UI-side computation**」.
 *     이제 `rows[].blendRate` 를 **읽기만** 한다 — 비중 0.5/0.5 는 등록된 파라미터이고
 *     규칙이 사는 자리(엔진)가 그 수를 쓴다. 「화면은 셈하지 않는다」가 **문자 그대로** 섰다.
 *   ⚠ **채점된 손익은 여전히 아무 데도 없다** — 실린 것은 **오늘의 신호**이고 성적이 아니다
 *     (그 둘을 이름이 같다고 섞은 사고가 2026-11-25 에 있었다 · `guards/sleeve.test.ts` ⑤).
 *
 * ⚠ **이 판의 다리는 IRS par 3Y · 10Y 다 — 국채선물 3선·10선이 아니다.**
 *   왼쪽 가격 판 둘이 3선·10선이고 이쪽은 `registry.instrument` 가 적는 IRS 북이다.
 *   테너는 둘 다 3년·10년이라 **테너는 같고 상품이 다르다** — 제목이 그것을 적는다.
 *
 * ⚠ **이 파일은 `'use client'` 다 — 서버 부품이면 안 된다.** `Table` 의 `columns` 는
 *   `renderCell` **함수**를 들고 있고 함수는 서버→클라이언트 경계를 **못 건넌다**
 *   (실측 2026-12-01: 「Functions cannot be passed directly to Client Components …
 *   {key: "bt", header: "10Y t값", … renderCell: function renderCell}」 로 화면이 터졌다).
 *   ⇒ 덤프는 **서버인 `page.tsx` 가 읽고** 여기는 **plain JSON 을 prop 으로** 받는다.
 *   `_Sleeve.tsx` 가 서버로 서 있는 까닭은 저쪽이 `Table` 을 안 쓰기 때문이다.
 *
 * ⛔ **채점된 슬리브 손익은 어디에도 안 적는다** [OWNER, 하드 룰]. 수도 그림도 말풍선도
 *   아니다. `perf`(연손익·샤프·낙폭)는 **읽지도 않는다** — 읽어 두면 다음 사람이 「이미
 *   들고 있으니 한 줄쯤」 한다.
 */

/** 거시 테마의 **한국어 이름** — 덤프가 영어 열쇠를 준다(`signals.themes[].theme`). */
const THEME_WORD: Record<string, string> = {
  cycle: '경기',
  policy: '정책',
  trade: '교역',
  risk: '위험',
}

/** 부호 줄의 뜻 — **금리 공간**이다(`rate` = −`signal`).
 *
 * ★★★ **앞 판의 이 글자가 틀렸다** — 「부호는 금리 방향이고 **+1 이 리시브**다」라 적고
 *   있었는데 금리 방향 +1 은 **금리 상승 = 페이**다. 뒤집힌 글자였고 실측으로 잡았다
 *   (대사표는 `_blend.ts` 머리말). 아래 테마 표는 **신호 공간**이라 거기서는 +1 이
 *   리시브가 **맞다** — 같은 머리글 아래 다른 공간이 서 있었던 것이 사고의 모양이다. */
const SIGN_TIP =
  '금리 공간의 부호다. 음수가 금리 하락이라 리시브, 양수가 금리 상승이라 페이다. 수취·지급의 방향이고 좋/나쁨이 아니므로 색을 안 입힌다.'

/** 부호 한 칸 — **낱말이 서고 수는 말풍선이 말한다** [레인 B 2026-12-02].
 *
 *  까닭: 날 `-1.000` / `+0.500` 은 **부호 공간을 모르면 못 읽는다**(이 화면에 공간이 둘
 *  서 있었고 말풍선이 하나를 뒤집어 적고 있었다). 낱말은 공간을 지난 **결론**이라 틀릴
 *  길이 없고, 수는 사라지지 않고 말풍선에 선다. */
type SignCell = {
  word: string
  num: string
  tip: string
  /** 수를 **칸에도** 적나 — 50/50 합성 줄만 참이다 [OWNER 2026-12-02 5.4]. */
  showNum?: boolean
}

type SigRow = Record<string, unknown> & {
  id: string
  step: string
  tip: string
  /** 테너마다 부호와 t값 — 합성·거시·혼합 줄은 t값이 **없다**(`-`). */
  a: SignCell
  at: string
  b: SignCell
  bt: string
}

/** 금리 공간의 수 → 칸. `what` 은 말풍선 머리에 서는 그 칸의 이름이다. */
function rateCell(
  v: number | null | undefined,
  what: string,
  extra = '',
  showNum = false,
): SignCell {
  const num = signed(v, 3)
  return {
    word: rateWord(v),
    num,
    tip: `${what} · 부호 ${num}. ${SIGN_TIP}${extra ? ` ${extra}` : ''}`,
    showNum,
  }
}

/** 「신호 — 추세 · 거시 50/50」 — 엔진의 **걸음**이 줄이고 테너가 열이다. */
export function SignalBlock({d}: {d: SleeveSignalData | null}) {
  if (!d) return null
  const s = d.signals
  const r3 = s.rows.find((x) => x.tenor === '3Y')
  const r10 = s.rows.find((x) => x.tenor === '10Y')
  const blendWhy = d.absent.find((a) => a.id === 'sleeve.signals.blend')?.reason

  const cell = (tenor: typeof r3, lb: number) => tenor?.cells.find((c) => c.lookback === lb)

  /*  ── 50/50 — **엔진이 낸 수를 읽는다** [OWNER 2026-12-02 1.2] ────────────────
   *  ★★★ 2026-12-02 에 화면 쪽 셈(`_blend.ts::blend5050`)을 **지웠다.** 혼합은 등록된
   *    규칙(W4 비중 0.5/0.5)의 산술이고 규칙이 사는 자리가 엔진이다 — 두 자리에 두면
   *    한 자리가 낡는다. 까닭 전부는 `_blend.ts` 머리말.
   *  ⚠ 두 다리의 기준일이 다를 수 있다 — 가리지 않고 말풍선에 **둘을 같이** 적는다.
   *  ⚠ 묵은 덤프 사본에는 이 칸이 **없다**(덤프는 git 이 무시하는 산출물이라 코드보다
   *    늦다) ⇒ 없으면 「아직 안 돌았다」를 적는다. 유도로 되돌리지 않는다. */
  const trendAsOf = r3?.asof ?? d.asof
  const macroAsOf = s.themes[0]?.asof ?? MISSING
  const b3 = r3?.blendRate ?? null
  const b10 = r10?.blendRate ?? null
  const blendNote =
    b3 != null || b10 != null
      ? `엔진이 종가에서 센 수다. 추세 다리와 거시 다리를 ${BLEND_WEIGHT} / ${BLEND_WEIGHT} 로 묶는다(비중은 사전등록 W4). 기준일이 다르다. 추세 ${trendAsOf} · 거시 ${macroAsOf}.`
      : (blendWhy ??
        '엔진이 혼합 칸을 안 실었다. 덤프가 그 칸을 들고 오기 전 판이다(python scripts/dump_momentum_sleeve.py --write). 화면이 두 다리로 유도하지 않는다.')

  const rows: SigRow[] = [
    ...s.lookbacks.map((lb) => {
      const tip = `되돌아보기 ${lb}영업일의 이동평균 교차 신호. t값은 그 구간 기울기의 t 통계량이다.`
      return {
        id: `lb${lb}`,
        step: `룩백 ${lb}일`,
        tip: `${tip} ${SIGN_TIP}`,
        a: rateCell(cell(r3, lb)?.rate, `3Y 룩백 ${lb}일`, tip),
        at: signed(cell(r3, lb)?.tstat, 2),
        b: rateCell(cell(r10, lb)?.rate, `10Y 룩백 ${lb}일`, tip),
        bt: signed(cell(r10, lb)?.tstat, 2),
      }
    }),
    {
      id: 'trend',
      step: '추세 합성',
      tip: `룩백 ${s.lookbacks.length}개를 등가중으로 묶은 추세 다리. 합성에는 t값이 없다. 기준일 ${trendAsOf}.`,
      a: rateCell(r3?.compositeRate, '3Y 추세 합성', `룩백 ${s.lookbacks.length}개 등가중 · 기준일 ${trendAsOf}.`),
      at: MISSING,
      b: rateCell(r10?.compositeRate, '10Y 추세 합성', `룩백 ${s.lookbacks.length}개 등가중 · 기준일 ${trendAsOf}.`),
      bt: MISSING,
    },
    {
      id: 'macro',
      step: 'Macroeconomics Signal',
      tip: `거시 다리 · 테마 넷의 부호를 묶은 한 수. 두 테너에 같은 값이 걸린다(테너별이 아니다). 내용 기준일 ${macroAsOf}.`,
      a: rateCell(s.macroRate, '3Y 거시 다리', `두 테너에 같은 값이 걸린다 · 내용 기준일 ${macroAsOf}.`),
      at: MISSING,
      b: rateCell(s.macroRate, '10Y 거시 다리', `두 테너에 같은 값이 걸린다 · 내용 기준일 ${macroAsOf}.`),
      bt: MISSING,
    },
    {
      id: 'blend',
      step: '50/50 합성',
      tip: blendNote,
      /*  ★ **이 줄만 수를 칸에 같이 적는다** [OWNER 2026-12-02 5.4] 「The 50/50 합성 row
          shows its numeric value next to the 리시브/페이 word.」 나머지 줄은 낱말만이고
          수는 말풍선에 선다(그 규율은 그대로다 — `_blend.ts` 머리말). */
      a: rateCell(b3, '3Y 50/50 합성', blendNote, true),
      at: MISSING,
      b: rateCell(b10, '10Y 50/50 합성', blendNote, true),
      bt: MISSING,
    },
  ]

  const num = (v: string) => <Text hasTabularNumbers>{v}</Text>
  /*  부호 칸 — 낱말이 서고 **수는 말풍선**이다. 방향은 좋/나쁨이 아니라 색을 안 입힌다.
      ★ 예외 하나: 50/50 합성 줄은 **수를 낱말 옆에 같이** 적는다 [OWNER 2026-12-02 5.4].
        그 줄이 이 판의 결론이고, 결론만은 말풍선을 열지 않고 읽혀야 한다. */
  const sign = (c: SignCell) => (
    <Tooltip content={c.tip}>
      <Text textWrap="nowrap" hasTabularNumbers={c.showNum}>
        {c.showNum ? `${c.word} ${c.num}` : c.word}
      </Text>
    </Tooltip>
  )
  const cols: TableColumn<SigRow>[] = [
    {
      key: 'step',
      header: '걸음',
      /*  ★ **고정 폭이다.** 이 판은 폭 715 의 **고정 칸** 안에 있어 세 폭에서 상자가
          같다 — 비례로 두면 표 = 상자라 여유가 **정확히 0** 이고 `check_wrap` 이 빨개진다
          (실측: 표 713 / 상자 713). 고정으로 두면 576 이라 여유가 넉넉하다. */
      width: pixel(280),
      renderCell: (r) => (
        <Tooltip content={r.tip}>
          <Text>{r.step}</Text>
        </Tooltip>
      ),
    },
    /*  ★ 폭은 **정의역**이다. 앞 판의 76·80 은 낱말 넷(`리시브`·`페이`·`중립`·`-`)만 들던
        폭이고, 2026-12-02 에 정의역이 **늘었다** — 50/50 줄이 「리시브 +0.023」처럼 낱말과
        수를 같이 적는다(5.4) ⇒ 세 글자 + 틈 + 여섯 자. 그 줄만 넓으므로 **두 열을 같이**
        112 로 둔다(한 열만 넓히면 두 테너가 안 맞는다). 표는 280+112+68+112+72 = **644** 라
        고정 상자 715 안에 71px 여유가 남는다. */
    {key: 'a', header: '3Y 부호', width: pixel(112), align: 'end', renderCell: (r) => sign(r.a)},
    {key: 'at', header: '3Y t값', width: pixel(68), align: 'end', renderCell: (r) => num(r.at)},
    {key: 'b', header: '10Y 부호', width: pixel(112), align: 'end', renderCell: (r) => sign(r.b)},
    {key: 'bt', header: '10Y t값', width: pixel(72), align: 'end', renderCell: (r) => num(r.bt)},
  ]

  /*  동의·유지는 **출처 줄**이다 — 표의 칸으로 만들면 룩백 줄에서 빈 칸이 다섯 생긴다. */
  const agree = (x: typeof r3) => (x == null ? MISSING : `${signed(x.agree)} / ${signed(x.of)}`)
  const hold = (x: typeof r3) => (x?.holdDays == null ? MISSING : `${signed(x.holdDays)}일`)

  return (
    <Panel
      title="신호 · 추세 · 거시 50/50"
      source={`${s.signal ?? '-'} · IRS par 3Y · 10Y · 종가 기준 · 추세 기준일 ${trendAsOf} · 거시 기준일 ${macroAsOf} · 동의 3Y ${agree(
        r3,
      )} · 10Y ${agree(r10)} · 부호 유지 3Y ${hold(r3)} · 10Y ${hold(r10)}`}
      info={`추세 다리(룩백 ${s.lookbacks.join(' / ')})와 거시 다리를 ${BLEND_WEIGHT} / ${BLEND_WEIGHT} 로 묶는 엔진의 걸음. 부호는 금리 공간이라 음수가 리시브, 양수가 페이다. 수는 칸의 툴팁에 표시된다. 모든 판정은 종가에서 난다. ${blendNote}`}
    >
      <Table
        data={rows}
        columns={cols}
        idKey="id"
        density="compact"
        dividers="rows"
        hasHover
        xstyle={DENSE.table}
      />
    </Panel>
  )
}

type ThemeRow = Record<string, unknown> & {id: string; name: string; sign: string; hold: string}

/** 「Macroeconomics Signal」 — 거시 다리의 **부품**(테마 넷). 합성은 위 판의 한 줄이다. */
export function MacroBlock({d}: {d: SleeveSignalData | null}) {
  if (!d) return null
  const themes = d.signals.themes ?? []
  const rows: ThemeRow[] = themes.map((t) => ({
    id: t.theme,
    name: THEME_WORD[t.theme] ?? t.theme,
    sign: signed(t.sign),
    hold: t.holdDays == null ? MISSING : signed(t.holdDays),
  }))

  const cols: TableColumn<ThemeRow>[] = [
    {
      key: 'name',
      header: '테마',
      /*  ★ **고정 폭이다 — 비례가 아니다.** 비례 열은 상자를 꽉 채워 표 여유가
          **정확히 0** 이 되고 `check_wrap` 의 「여유 ≥ 8px」 규칙이 빨개진다
          (실측 2026-12-01: 표 470 / 상자 470, 세 폭 전부). 가장 긴 값은 「경기」
          두 자이고 머리글 「테마」도 두 자라 **240 이면 넉넉하다.** */
      width: pixel(240),
      renderCell: (r) => (
        <Tooltip content={`거시 테마 '${r.name}' 의 부호와 그 부호가 안 바뀌고 이어진 날 수. ${SIGN_TIP}`}>
          <Text>{r.name}</Text>
        </Tooltip>
      ),
    },
    {
      key: 'sign',
      header: '부호',
      width: pixel(76),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.sign}</Text>,
    },
    {
      key: 'hold',
      header: '유지 (일)',
      width: pixel(84),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.hold}</Text>,
    },
  ]

  return (
    <Panel
      title="Macroeconomics Signal"
      /*  ★ 제목이 영어로 남는 자리다 — `docs/LABEL_RULE.md` §3 이 이 한 낱말을 적어 두고
          있고 [OWNER 2026-11-30] 이 그 판의 이름으로 정했다. */
      source={`테마 ${themes.length} · 부호 +1 = 리시브 · 내용 기준일 ${
        themes[0]?.asof ?? MISSING
      } · 종가 기준`}
      info="거시 다리를 이루는 테마의 부호와 유지 일수. 사전등록으로 동결된 다리라 내용 기준일이 화면의 기준일보다 앞선다. 묵은 것이 아니라 동결이다."
    >
      {rows.length === 0 ? (
        <Text type="supporting" color="secondary">
          받은 테마가 없다
        </Text>
      ) : (
        <Table
          data={rows}
          columns={cols}
          idKey="id"
          density="compact"
          dividers="rows"
          hasHover
          xstyle={DENSE.table}
        />
      )}
    </Panel>
  )
}
