import * as stylex from '@stylexjs/stylex'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {NA, cellText} from '@/lib/calfmt'
import {CellTipBody} from '@/src/ui/chart/ChartTip'

/* **표 칸 안의 작은 추이** — 최근 여덟 회의 모양 하나.
 *
 * [OWNER 2026-11-23] 「응모율 최근 8회 (sparkline) … 금리 최근 8회 (sparkline)」.
 *
 * ★ 수는 **옆 칸**이 적는다(`응모율 %` · `금리 %`). 여기 있는 것은 **모양**뿐이고, 그래서
 *   축도 눈금도 없다 — 칸 안에서 그걸 읽을 수가 없다.
 * ★ 자는 **그 줄의 최소~최대**다. 줄끼리 길이를 견주는 그림이 아니라 「올랐나 내렸나」를
 *   보는 그림이고, 그 사실을 판 ⓘ 가 적는다. ⚠ 여기만 자가 줄마다 다르다 — 막대는
 *   절대 그러면 안 된다(`_DivergingBar.tsx` 의 ★★★). 둘의 차이는 **길이가 뜻을 갖나**다.
 * ★ 라이브러리 인스턴스를 칸마다 만들지 않는다 — `rules/frontend.md` 「표 셀 안
 *   스파크라인 → inline SVG `<path>`」가 이 자리다.
 */
const W = 96
const H = 18
/** 선이 상자 벽에 닿지 않게 두는 여백. 꼭짓점이 잘리면 「거기서 멈췄다」로 읽힌다. */
const PAD = 3

const s = stylex.create({
  svg: {display: 'block'},
})

export function Spark({
  values,
  label,
  unit,
  digits,
}: {
  /** 오래된 것부터. 빈 칸(`null`)은 **선을 끊는다** — 이어 그으면 없는 값을 지어낸다. */
  values: readonly (number | null)[]
  label: string
  unit: string
  digits: number
}) {
  const got = values.filter((v): v is number => v != null)
  if (got.length < 2) {
    return (
      <Text type="supporting" color="secondary" textWrap="nowrap">
        {NA}
      </Text>
    )
  }
  const lo = Math.min(...got)
  const hi = Math.max(...got)
  //   평평한 계열은 **가운데 선**이다. 0 으로 나누면 선이 사라진다.
  const span = hi - lo === 0 ? 1 : hi - lo
  const x = (i: number) => PAD + (i / Math.max(values.length - 1, 1)) * (W - 2 * PAD)
  const y = (v: number) => H - PAD - ((v - lo) / span) * (H - 2 * PAD)

  /*  빈 칸에서 **끊는다** — `polyline` 하나로는 못 하므로 이어진 토막마다 하나씩 그린다. */
  const runs: string[][] = []
  let cur: string[] = []
  values.forEach((v, i) => {
    if (v == null) {
      if (cur.length > 0) runs.push(cur)
      cur = []
      return
    }
    cur.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`)
  })
  if (cur.length > 0) runs.push(cur)

  const tip = `${label} - ${values.map((v) => cellText(v, digits, false, unit)).join(' - ')}`
  /*  ★ **말풍선은 키트 것 하나다** [OWNER 2026-11-25 2.3]. 앞 판은 `<title>` 이었다 —
      브라우저 기본 상자라 꾸밈이 다르고, 여덟 회차를 한 줄로 이어 붙여 길었다.
      ⚠ 더 중요한 것: `<title>` 글자는 칸의 `textContent` 에 **든다**. 그림만 있는 칸이라
        지금은 해가 없지만, 수 칸에 같은 꼴을 쓰면 값 관문이 깨진다(`PosBar` 머리말).
      ⇒ 읽어 주는 이름은 `aria-label` 에 남기고 보이는 말풍선은 키트로 옮긴다.
      머리는 계열 이름, 줄은 **마지막 회차**와 그 줄의 **최저·최고**(자가 줄마다 달라서
      그 사실이 수로 보여야 한다 · 머리말 ★). */
  const lastV = got[got.length - 1] as number
  const body = (
    <CellTipBody
      tip={{
        head: label,
        rows: [
          {name: '마지막', value: cellText(lastV, digits, false, unit)},
          {name: '최저', value: cellText(lo, digits, false, unit)},
          {name: '최고', value: cellText(hi, digits, false, unit)},
        ],
        //   ⚠ 구분자는 `-` **하나**다 [OWNER 2026-11-23] — 가운뎃점은 금지이고
        //     `tools/check_cal_copy.py` 가 **렌더된 글자**에서 센다(소스 훑기로는
        //     `${}` 가 낀 템플릿이라 안 걸렸다 — 그래서 브라우저가 필요하다).
        note: `최근 ${values.length}회 - 자는 이 줄의 최저~최고`,
      }}
    />
  )
  return (
    <Tooltip content={body}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tip} {...stylex.props(s.svg)}>
      {runs.map((pts) => (
        <polyline
          key={pts[0]}
          points={pts.join(' ')}
          fill="none"
          stroke="var(--color-text-primary)"
          strokeWidth={1.3}
        />
      ))}
      {/*  마지막 회차에 점 하나 — 「어디가 지금인지」가 모양만으로는 안 보인다. */}
      {runs.length > 0 ? (
        <circle
          cx={Number((runs[runs.length - 1] as string[])[(runs[runs.length - 1] as string[]).length - 1]?.split(',')[0])}
          cy={Number((runs[runs.length - 1] as string[])[(runs[runs.length - 1] as string[]).length - 1]?.split(',')[1])}
          r={1.8}
          fill="var(--color-text-primary)"
        />
      ) : null}
    </svg>
    </Tooltip>
  )
}
