'use client'

/* 농도 범례 — **범례가 곧 눈금이다.**
 *
 * 앞판은 ECharts `visualMap` 의 이어진 띠 하나에 양 끝 수만 적었다. 그러면 가운데 어디쯤의
 * 농도를 보고 「이게 몇이냐」를 눈으로 보간해야 하는데, 사람은 농도를 그렇게 못 읽는다.
 *
 * Valley 실측(2026-11-03)이 이 문제를 이렇게 푼다: **색 조각을 끊어 놓고 조각 «안»에 그 값을
 * 적는다**(56×24 조각 아홉에 흰 글씨). 그러면 「이 색이 몇이냐」를 아예 안 묻게 된다.
 *
 * ⚠ 왜 캔버스가 아니라 HTML 인가 — `visualMap: { type: 'piecewise' }` 로 먼저 지어 봤는데
 *   라벨이 조각 **아래**에 그려지고 그 자리가 캔버스 밖이라 **잘렸다**(실측: 조각 다섯만
 *   뜨고 수가 하나도 안 보였다). 캔버스 안에서 자리를 늘리면 그림이 그만큼 줄고, 그림은
 *   줄일 자리가 없다. 범례는 캔버스 밖에 사는 것이 맞다 — `ChartKey` 와 같은 까닭이다.
 *
 * ★ 글자색은 **조각마다 다르고, 재서 고른다**(`theme.ts::readableOn`).
 *   ⛔ 첫 판은 「농도가 0.55 를 넘으면 패널색」이라고 **자리로** 골랐다가 조각 열 중
 *     **넷이 대비 4.5 미만**이었다(최악 1.87 — 라이트 램프가 끝까지 밝아서 흰 글씨가
 *     안 읽혔다). 「어디쯤인가」가 아니라 「실제로 읽히나」를 물어야 한다.
 */

export type RampPiece = {
  /** 조각 색 — 이미 풀린 값(캔버스와 **같은** 색이어야 한다). */
  color: string
  /** 그 조각 위에서 읽히는 글자색. 부르는 쪽이 `readableOn()` 으로 **재서** 넣는다. */
  fg: string
  /** 조각 안에 적을 글자. 보통 그 구간의 아래 끝. */
  label: string
}

export function RampKey({
  pieces,
  unit,
  caption,
}: {
  pieces: RampPiece[]
  /** 단위는 **줄 끝에 한 번.** 조각마다 붙이면 범례가 그림보다 넓어진다. */
  unit: string
  /** 색이 무엇을 말하는지 한 마디 — 「수준」·「|변화|」. */
  caption?: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      {caption && <span className="text-legal text-[var(--color-fg-muted)]">{caption}</span>}
      <div className="flex items-center">
        {pieces.map((p) => (
          <span
            key={p.label}
            /* 11px — 램프 조각의 수는 단위·코드가 아니라 **값**이라 8 을 못 쓴다(2026-11-11 글자 가드). */
            className="text-legal sr-tnum inline-flex h-4 items-center justify-center px-1"
            style={{ background: p.color, color: p.fg }}
          >
            {p.label}
          </span>
        ))}
      </div>
      <span className="text-legal text-[var(--color-fg-muted)]">{unit}</span>
    </div>
  )
}
