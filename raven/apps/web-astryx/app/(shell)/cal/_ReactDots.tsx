'use client'

import {
  CartesianGrid,
  Cell,
  ErrorBar,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {toneInk} from '@/src/ui/finance/semantics'
import {level} from '@/lib/format'
import {cellText} from '@/lib/calfmt'
import {type ReactBucket, type ReactRow, pickReactRow} from './_buckets'

/* **서프라이즈 구간별 반응 — 점 플롯** (승인 목업 `CAL_Week` 「Surprise Reaction - KTB 10Y」).
 *
 * ★★★ [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 이 판이 **승인된 점 플롯의 본보기**다 —
 *   목업의 markup 이 `aria-label="dot plot"` 을 제 손으로 달고 있다. 사이트 규칙은
 *   **점 그림이 한 가지**(`OWNER_RULES` §4)이고 이 판이 그 한 가지의 기준 구현이다.
 *
 * ── 네 마크 ────────────────────────────────────────────────────────────────
 *  ① **회색 범위 띠** — 사분위 범위(IQR). `ErrorBar direction="x"` 다.
 *  ② **빈 동그라미** — 직전 발표. 흰 채움 + 회색 테두리.
 *  ③ **찬 동그라미** — 중앙값. **여기만 색을 가진다**(좋/나쁨).
 *  ④ **부호 있는 값 이름표** — 점 오른쪽.
 *  ⑤ **말풍선 콜아웃** — 회차 수 · 중앙값 · 범위 · 직전 발표.
 *
 * ⛔⛔ **말풍선이 «그리지 않은 자료»를 읽고 있었다** (고침 2026-12-02 · [OWNER 3.4]).
 *   이 그림에는 `Scatter` 가 **셋**이다(중앙값 · 직전 점 · 이름표 닻). recharts 의
 *   한 `Tooltip` 이 셋을 나눠 쓰고 `payload[0]` 은 **커서가 걸린 계열**의 레코드다 ⇒
 *   직전 점이나 이름표 닻이 걸리면 그 레코드에 `n`·`iqrLo`·`iqrHi` 가 **없다**:
 *   화면에 「`≥ +1σ` 서프라이즈 **undefined회** · 중앙값 **0**bp · 사분위 **-**」가 떴고
 *   **같은 줄의 그림은 +1.3 과 범위를 멀쩡히 그리고 있었다**.
 *   ⇒ 말풍선은 이제 **그린 줄 목록(`rows`)** 에서 **이름으로 찾는다**(`pickReactRow`).
 *   지키는 자: `apps/web/guards/cal-react-tip.test.ts` — 세 계열의 payload 를 다 넣어
 *   보고 **구간마다 말풍선이 그린 수와 같은지**, `undefined` 가 안 섞이는지 센다.
 *
 * ★★★ **①②는 회색이다** [`OWNER_RULES` §2.3 · 가드 `chart-reference-grey.test.ts`]:
 *   「기준선과 띠는 회색이다 … **자료 선만 색을 가진다**」. 목업도 범위 띠를 `#F1F1F1`,
 *   빈 동그라미 테두리를 `#8A8A8A` 로 그렸다 ⇒ 목업과 규칙이 **여기서는 안 부딪친다**.
 *   색을 가진 것은 ③ 하나뿐이다.
 * ⚠ 가드는 **제 닻 낱말 밖의 손으로 그린 SVG 를 못 본다**(그 자의 머리말이 그렇게 적는다)
 *   ⇒ 여기서는 손으로 그리지 않고 **recharts 부품**에 토큰을 건다. 침묵이 증거가 아니라
 *     토큰이 증거다.
 *
 * ── 왜 공유 `DotPlot` 을 그대로 안 부르나 ───────────────────────────────────
 * `src/ui/chart/DotPlot.tsx` 는 줄마다 **점 하나**다 — 「직전」을 담을 자리(빈 동그라미)와
 * 범위 띠가 **프롭에 없다**. 그 파일은 이 일꾼의 것이 아니라 **문법만 물려받았다**:
 * 같은 `dotTicks` · 같은 토큰 · 같은 말풍선 부품 · 가로가 수 · 세로가 범주 · 영선 회색.
 * **같은 프롭을 공유 부품에 올리는 일을 통합자에게 큐에 넣었다**(목업 셋이 그것을 요구한다 —
 * `CAL_Week` · `FLOW` · `FLOW_Holdings`).
 *
 * ★ **반응 bp 의 좋/나쁨은 `'down'`** 이다 — 금리가 내리면 롱이 유리하다
 *   (`OWNER_RULES` §2.4 「금리·스프레드는 오르면 나쁨」 · 목업 머리글 「초록 = 롱 유리」).
 */

/** 반응 bp 의 좋/나쁨 짝 — 내리면 좋다. */
const REACT_GOOD = 'down' as const


export function ReactDots({buckets, unit = 'bp'}: {buckets: readonly ReactBucket[]; unit?: string}) {
  /*  ⚠ 중앙값이 없는 줄(회차 0)은 **점을 안 찍는다** — 0 에 찍으면 「안 움직였다」가 되고
      그것은 거짓이다. 줄 이름표는 축에 남으므로 「그 구간이 비었다」는 사실은 안 사라진다.
      ★★★ **줄 차례를 뒤집는다** — recharts 의 범주 축은 **첫 줄을 맨 아래**에 둔다. 그대로
        넘기면 `≥ +1σ` 가 맨 위에 서서 목업과 **거꾸로**다(2026-12-01 검토가 잡았다).
        목업은 `≤ -1σ` 가 맨 위다 — 서프라이즈가 **작은 쪽에서 큰 쪽으로** 내려 읽는다. */
  const rows: ReactRow[] = [...buckets]
    .reverse()
    .filter((b) => b.median != null)
    .map((b) => {
      const m = b.median as number
      return {
        id: b.id,
        label: b.label,
        x: m,
        err: [
          b.iqrLo == null ? 0 : Math.max(0, m - b.iqrLo),
          b.iqrHi == null ? 0 : Math.max(0, b.iqrHi - m),
        ],
        //   ④ 이름표 — 중앙값, 그리고 작은 글자로 **직전 대비**(목업의 tspan 이 그 수다).
        /*  ★ `cellText(…, true)` 를 쓴다 — `signed()` 는 **양수에 `+` 를 안 붙여서**
            같은 화면의 표(`+3.0`)와 꼴이 갈렸다(2026-12-01 검토 8번). 자가 `lib/format`
            에 있고 그 파일은 이 일꾼의 것이 아니라 **부르는 자를 바꿨다**. */
        text:
          b.prior == null
            ? cellText(m, 1, true)
            : `${cellText(m, 1, true)} (직전 대비 ${cellText(m - b.prior, 1, true)})`,
        n: b.n,
        prior: b.prior,
        priorDate: b.priorDate,
        iqrLo: b.iqrLo,
        iqrHi: b.iqrHi,
      }
    })
  if (rows.length === 0) return null
  /*  ② 빈 동그라미의 자료 — **같은 범주 축**에 서야 하므로 가로값의 이름(`x`)을 같게 둔다.
      직전이 없는 줄은 빠진다(없는 점을 그리지 않는다). */
  const priors = rows
    .filter((r) => r.prior != null)
    .map((r) => ({id: r.id, label: r.label, x: r.prior as number}))

  //   ★ 눈금이 축의 두 끝을 정한다 — 그 반대가 아니다(`dotTicks` 머리말). 띠의 끝과
  //     직전 점까지 **다 품어야** 마크가 축 밖으로 안 나간다.
  const all = [
    0,
    ...rows.flatMap((r) => [r.x, r.x - r.err[0], r.x + r.err[1]]),
    ...priors.map((p) => p.x),
  ]
  const {ticks, digits} = dotTicks(Math.min(...all), Math.max(...all))
  /*  ④ 이름표를 걸 **보이지 않는 점** — 줄마다 축의 오른쪽 끝에 하나(아래 ④ 의 까닭). */
  const labelAnchors = rows.map((r) => ({
    id: r.id,
    label: r.label,
    x: ticks[ticks.length - 1],
    text: r.text,
  }))

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{top: 8, right: 118, bottom: 18, left: 2}}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 3" horizontal={false} />
        <XAxis
          type="number"
          dataKey="x"
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={(v: number) => level(v, digits)}
          name="반응"
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          stroke="var(--color-border-emphasized)"
        />
        <YAxis
          type="category"
          dataKey="label"
          //   이름이 「-1σ ~ 0」까지라 글자를 안 자르려면 이만큼 쓴다(말줄임 금지).
          width={72}
          tick={{fontSize: 11, fill: 'var(--color-text-primary)'}}
          stroke="var(--color-border-emphasized)"
        />
        {/*  영선 — 부호가 있는 축에서 0 이 어디인지가 그림의 절반이다. **회색**(§2.3). */}
        <ReferenceLine x={0} stroke="var(--color-border-emphasized)" strokeWidth={1.5} />
        {/*  ⚠ 네 계열이 **한 말풍선**을 나눠 쓴다 — `payload[0]` 은 커서가 걸린
             계열의 것이라 「직전 점」이나 「이름표 닻」이 올 수 있다. 그 둘에는
             `n`·`iqrLo` 가 **없어서** 「undefined회 · 중앙값 0 · 범위 -」가 떴다.
             ⇒ 말풍선은 **그린 줄 목록**에서 이름으로 찾는다(아래 `pickReactRow`). */}
        <Tooltip
          cursor={false}
          isAnimationActive={false}
          content={<DotsTip unit={unit} rows={rows} />}
        />
        {/*  ② **직전 발표** — 빈 동그라미. 흰 채움 + 회색 테두리, 중앙값 점보다 작다.
             말풍선을 안 가로채게 먼저 그린다(뒤에 그린 것이 위에 온다).
             ⛔⛔ **`shape="circle"` + `fill` 프롭으로는 «빈» 동그라미가 안 나온다.**
               2026-12-01 검토가 스크린샷에서 잡았다 — 네 줄 전부 **찬 검은 점**으로 섰다
               (recharts 의 기성 `Symbols` 가 제 채움을 먹인다). 그러면 ① 목업의 열림/채움
               짝이 깨지고 ② 자료가 아닌 마크가 **검정**으로 서서 §2.3 을 어기고 ③ 말풍선의
               「빈 동그라미가 직전 발표」가 **거짓말**이 된다.
             ⇒ 제 모양을 그린다 — 열림은 **그려서** 보장한다. */}
        <Scatter data={priors} isAnimationActive={false} shape={<PriorRing />} legendType="none" />
        {/*  ③ **중앙값** — 찬 동그라미. ① 범위 띠를 제 안에 달고 다닌다. */}
        <Scatter data={rows} isAnimationActive={false} shape="circle">
          {/*  ① IQR — **회색**이다(§2.3). `direction="x"` 가 가로 띠를 만든다. */}
          <ErrorBar
            dataKey="err"
            direction="x"
            width={5}
            strokeWidth={1.5}
            stroke="var(--color-border-emphasized)"
          />
          {rows.map((r) => (
            <Cell key={r.id} fill={toneInk(r.x, REACT_GOOD)} />
          ))}
        </Scatter>
        {/*  ④ **값 이름표** — 줄마다 **축의 오른쪽 끝**에 세운다(목업의 `x="749"
             text-anchor="end"` 가 그 꼴이다).
             ⛔ 앞 판은 중앙값 점에 `position="right"` 로 붙였고 **겹쳤다** — 직전 점이
               중앙값보다 오른쪽에 있으면 그 점이 글자 위에 앉는다(2026-12-01 검토가
               스크린샷에서 「`0.5 (직전 대비 -2●)`」를 잡았다). 점에 매달면 **겹침을
               원리상 못 막는다** — 자리가 자료에 따라 움직이기 때문이다.
             ⇒ **눈금의 끝값**에 보이지 않는 점을 하나 깔고 거기에 이름표를 건다. 오른쪽
               여백 118px 이 그 자리이고, 줄마다 x 가 같으므로 **글자가 세로로 선다**. */}
        <Scatter data={labelAnchors} isAnimationActive={false} shape={() => null} legendType="none">
          {/*  ⚠ 글자 모양은 `style` 이 아니라 **프롭**으로 — `astryx-check` 의 `inline-style`
               이 막고, recharts 는 `fill`·`fontSize` 를 프롭으로 받는다(`DotPlot` 과 같다). */}
          <LabelList
            dataKey="text"
            position="right"
            offset={8}
            fontSize={11}
            fill="var(--color-text-secondary)"
          />
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  )
}

/**
 * ② **빈 동그라미** 하나 — 직전 발표.
 *
 * 흰 채움 + **회색** 테두리 1.5px, 반지름 5(중앙값 점 6.5 보다 작다) — 목업의 그 수다
 * (`r="5" fill="#FFFFFF" stroke="#8A8A8A" stroke-width="1.5"`).
 * ★ 자료가 아니라 **견주는 기준**이라 회색이다(`OWNER_RULES` §2.3) — 색을 가진 것은
 *   중앙값 점 하나뿐이다.
 */
function PriorRing(props: {cx?: number; cy?: number}) {
  const {cx, cy} = props
  if (cx == null || cy == null) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={5}
      /*  ⛔⛔ **`--color-background` 는 «없는 토큰»이다 — 2026-12-01 에 픽셀로 잡았다.**
           실측: 그 이름은 `(없음)` 으로 풀리고, CSS 속성에서는 선언이 **무효**가 되어
           조용히 투명해지지만 **SVG `fill` 에서는 초기값인 «검정»이 된다** ⇒ 빈
           동그라미가 네 줄 전부 **찬 검은 점**으로 섰다(테두리는 회색으로 멀쩡히
           풀렸는데 검은 채움에 묻혔다). 섀도 DOM 검사는 **속성만** 보므로 못 잡았고
           **확대한 스크린샷**이 잡았다 — 이 리포의 「토큰이 안 풀리면 검정」(§11.6).
           ⇒ 흰 카드 바탕의 **진짜 이름은 `--color-background-card`** 다. */
      fill="var(--color-background-card)"
      stroke="var(--color-border-emphasized)"
      strokeWidth={1.5}
    />
  )
}

/**
 * ⑤ **콜아웃** — 목업의 어두운 상자 세 줄을 공유 말풍선 부품으로 옮긴 것.
 *
 * 「{구간} 서프라이즈 {n}회 / 중앙값 {v}bp, 범위 {lo} ~ {hi} / 직전 발표 {MM}월 {v}bp」
 * ⚠ 수를 **글자로 박지 않는다** — 셋 다 자료에서 온다.
 */

function DotsTip({
  active,
  payload,
  unit,
  rows,
}: {
  active?: boolean
  payload?: readonly {payload?: {label?: string} & Record<string, unknown>}[]
  unit?: string
  rows: readonly ReactRow[]
}) {
  const r = pickReactRow(rows, payload)
  if (!active || r == null) return null
  const u = unit ? ` ${unit}` : ''
  const range =
    r.iqrLo == null || r.iqrHi == null
      ? null
      : `${cellText(r.iqrLo, 1, true)} ~ ${cellText(r.iqrHi, 1, true)}${u}`
  return (
    <TipBox head={`${r.label} 서프라이즈 ${r.n}회`}>
      <TipRow name="중앙값" value={`${cellText(r.x, 1, true)}${u}`} />
      <TipRow name="사분위 범위" value={range} />
      <TipRow
        name="직전 발표"
        value={
          r.prior == null || r.priorDate == null
            ? null
            : `${r.priorDate} ${cellText(r.prior, 1, true)}${u}`
        }
      />
      <TipNote>찬 동그라미가 중앙값 - 빈 동그라미가 직전 발표 - 회색 띠가 사분위 범위</TipNote>
    </TipBox>
  )
}
