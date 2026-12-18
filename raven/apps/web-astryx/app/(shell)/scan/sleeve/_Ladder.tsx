'use client'

import {Text} from '@astryxdesign/core/Text'
import {MISSING, level} from '@/lib/format'
import {Tooltip} from '@astryxdesign/core/Tooltip'

/* **전환 가격 사다리** — 한 가격 축에 문턱 셋과 오늘 종가.
 *
 * 띠는 「종가가 거기 있었다면 **매수 신호가 몇 개** 켜졌을까」로 칠한다. 문턱이 셋이므로
 * 축이 네 띠로 갈리고 0/3 → 3/3 으로 짙어진다.
 *
 * ★★★ **띠를 가르는 수는 `ladderThresholds` 다 — `flipPx` 가 아니다.** 둘은 다른 물음이고
 *   (`lib/trendsig.ts` 의 그 함수 머리) 섞으면 띠가 엉뚱한 자리에서 갈린다. 머리에 적는
 *   「가장 가까운 전환」은 **`flipPx`** 다(그쪽은 「내일」 물음이라 그게 맞다) — 패널 ⓘ 가
 *   어느 것이 어느 것인지 적는다.
 * ★ σ 거리가 3 아래면 **빨강** — 세 번의 평범한 날이면 뒤집힌다는 뜻이다.
 */

const W = 300

/*  ★★★ **9px 이 아니라 11px 이다** [F6 · 2026-11-30]. 램프에 9 가 있기는 하지만
 *  명세가 그 자리를 **「단위 꼬리 10(라틴 9)」**로 못박았고 **「축·끝 배지는 11」**이다 —
 *  이 글자들은 축 눈금이다. 글자 가드가 `scan/sleeve` 에서 **36 건**을 집었다(세 폭 × 12).
 *  ⚠ 11 로 키우면 이름표가 **더 넓어져** 겹침이 는다 ⇒ 아래 `lane` 이 같이 바뀐다. */
const FONT = 11
/** 한 눈금이 쓰는 두 줄(이름 + σ)의 키. */
const ROW = 26
/** 이름 줄의 기준선. 띠(y 4~16)와 안 닿는 첫 자리. */
const TOP = 26

export type Rung = {
  label: string
  /** 「오늘 종가가 X 였다면 켜진다」의 X. */
  threshold: number | null
  /** (종가 − 전환 가격) / σ20 — 부호는 지금 어느 쪽인가. */
  sigma: number | null
}

export function FlipLadder({
  close,
  rungs,
}: {
  close: number | null
  rungs: readonly Rung[]
}) {
  const xs = rungs.map((r) => r.threshold).filter((v): v is number => v != null)
  if (close == null || xs.length === 0) {
    return (
      <Text type="supporting" color="secondary">
        {MISSING}
      </Text>
    )
  }
  /*  축의 끝 — 문턱과 종가를 다 담고 양쪽에 숨구멍을 둔다. */
  const all = [...xs, close]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = (hi - lo) * 0.18 || 0.05
  const a = lo - pad
  const b = hi + pad
  const px = (v: number) => ((v - a) / (b - a)) * W

  /*  ★ 이름표가 **겹친다** — 문턱 둘이 가까우면 「200D」와 「20D」가 포개져 읽을 수 없다
      (실측 2026-11-23 3Y: 20D 와 200D 가 4px 차이였다). 가까운 쪽을 **아래 줄로 내린다** —
      지우거나 줄이면 「그 문턱이 없다」로 읽히고, 그건 겹침보다 나쁘다.

      ★★★ **「한 줄」로는 모자랐다** [F6 · 2026-11-30]. 앞 판은 가까운 것이 있으면 무조건
        10px 내렸는데, **셋이 몰리면 둘이 같은 줄로 내려가** 거기서 또 겹쳤다 — 글자 가드가
        `scan/sleeve` 에서 **18 건**을 집었다(세 폭 × 6). ⇒ 줄을 **비어 있는 데까지** 찾는다.
      ⚠ 그래서 그림 키가 **문턱이 얼마나 몰렸나에 따라 는다** — 못 박으면 또 잘린다. */
  const GAP = 32
  const lanes: number[] = []
  rungs.forEach((r, i) => {
    if (r.threshold == null) {
      lanes[i] = 0
      return
    }
    const taken = new Set<number>()
    for (let j = 0; j < i; j++) {
      const v = rungs[j]?.threshold
      if (v != null && Math.abs(px(v) - px(r.threshold as number)) < GAP) taken.add(lanes[j] as number)
    }
    let k = 0
    while (taken.has(k)) k += 1
    lanes[i] = k
  })
  const dy = (i: number) => (lanes[i] ?? 0) * ROW
  //   키는 **가장 아래 줄**이 정한다 — 상수로 박으면 몰린 날에 σ 줄이 잘린다.
  const H = TOP + Math.max(...lanes, 0) * ROW + 19

  /*  띠의 경계는 **정렬한 문턱**이다. 한 띠 안에서는 켜진 신호 수가 안 바뀐다. */
  const edges = [a, ...[...xs].sort((p, q) => p - q), b]
  const bands = edges.slice(0, -1).map((left, i) => {
    const right = edges[i + 1] as number
    const mid = (left + right) / 2
    const on = xs.filter((t) => mid > t).length
    return {left: px(left), width: px(right) - px(left), on}
  })

  /*  ★ **말풍선** [2.3] — 그림만 있는 칸은 수를 말할 자리가 없다.
      그림이 **무엇을 보여 주는가**를 한 줄로 적는다(수를 되풀이하지 않는다). */
  const tip = `사다리 · 가격 축 위의 띠 넷(구간마다 농도가 다르다)과 눈금 넷`

  return (
    <Tooltip content={tip}>
      {/*  astryx-ok: 가격 축 한 줄에 띠 넷과 눈금 넷 — Astryx 에 「구간마다 농도가 다른
          막대」 부품이 없다(`ProgressBar` 는 한 값이다). 색은 테마 토큰이다. */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        {bands.map((bd) => (
          <rect
            key={bd.left}
            x={bd.left}
            y={4}
            width={bd.width}
            height={12}
            /*  ★ **중립이다** [OWNER §2.3 — 기준 띠는 회색]. 앞 판은
                `--color-success-muted`(초록)였다. 띠의 경계는 **문턱**이라 자료가 아니라
                기준이고, 「몇 개가 켜졌나」는 **색이 아니라 농도**가 말한다(바로 아래
                `opacity`, 그리고 말풍선의 「구간마다 농도가 다르다」) ⇒ 초록을 걷어도
                잃는 뜻이 없다. 같은 토큰을 `_Strip`·`_Ruler` 의 띠가 이미 쓴다. */
            fill="var(--color-background-muted)"
            opacity={bd.on / 3}
          />
        ))}
        {rungs.map((r, i) =>
          r.threshold == null ? null : (
            <g key={r.label}>
              <line
                x1={px(r.threshold)}
                y1={2}
                x2={px(r.threshold)}
                y2={18}
                /*  ★ **눈금은 늘 회색이다** [OWNER §2.3]. 앞 판은 |σ|<3 이면
                    `--color-text-error`(빨강)였다 — 문턱은 **기준선**이라 색을 안 가진다.
                    「가깝다」는 바로 아래 **σ 수가 그대로 적어** 주므로(「meaning never
                    rests on colour alone」) 빨강을 걷어도 잃는 뜻이 없다. */
                stroke="var(--color-border-emphasized)"
                strokeWidth={1.5}
              />
              <text
                x={px(r.threshold)}
                y={TOP + dy(i)}
                textAnchor="middle"
                fontSize={FONT}
                fill="var(--color-text-secondary)"
              >
                {r.label}
              </text>
              <text
                x={px(r.threshold)}
                y={TOP + 13 + dy(i)}
                textAnchor="middle"
                fontSize={FONT}
                /*  ★ **σ 에는 색이 없다** — 규칙이 둘 겹친다: §2.3(기준 표시는 회색)과
                    §2.4(「z·저평가·DV01 은 **색 없음**」 — 좋/나쁨이 아닌 양). 앞 판의
                    빨강은 둘 다에 걸렸다. 위 눈금선과 **같이** 걷는다. */
                fill="var(--color-text-secondary)"
              >
                {r.sigma == null ? '-' : `${level(r.sigma, 1)}σ`}
              </text>
            </g>
          ),
        )}
        {/* 오늘 종가 — 찬 점 */}
        <circle cx={px(close)} cy={10} r={4} fill="var(--color-text-primary)" />
      </svg>
    </Tooltip>
  )
}
