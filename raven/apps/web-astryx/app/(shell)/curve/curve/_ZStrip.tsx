'use client'

/* z 띠 — **칸 안의 작은 자 하나.** 회색 ±1σ·±2σ 띠 + 회색 영선 + **오늘 점 하나**.
 *
 * ★★★ **왜 공유 `DotPlot` 이 아닌가** (네 가지가 안 맞는다 · 실측 2026-12-01).
 *   `src/ui/chart/DotPlot.tsx` 는 ⒈ **가로가 수 · 세로가 범주**이고(이 자리는 거꾸로다)
 *   ⒉ **σ 띠를 못 그린다**(`ReferenceLine x={0}` 하나뿐이다) ⒊ 점 색이 **부호**를 따르는데
 *   명세는 **±1.5 문턱**이다 ⒋ **모든 점에 이름표**를 단다(명세는 색 있는 점만).
 *   그리고 무엇보다 — `rules/frontend.md` 가 **「표 셀 안 스파크라인 → inline SVG `<path>`
 *   (라이브러리 인스턴스를 셀마다 만들지 않는다)」**라 적는다. 줄이 열이면 recharts
 *   인스턴스가 열이다. ⇒ **칸 안의 자는 inline SVG 가 이 리포의 관용구다.**
 * ⚠ 그래서 이것은 **「점 그림(dot plot)」이 아니다** — 한 수의 **자리**를 보이는 칸 장식이고,
 *   화면의 점 그림 자리는 공유 `DotPlot` 이 그대로 받는다([OWNER 2026-11-25] · §4).
 *   ⬜ 둘의 경계를 오너가 다시 그으면 이 파일이 지워질 자리다 — 보고에 적었다.
 *
 * ★ 회색은 **잰 토큰만** 쓴다(§2.3 · `guards/chart-reference-grey` 의 허용 목록):
 *     ±2σ `--color-background-muted` · ±1σ `--color-border-emphasized`
 *     영선 `--color-text-disabled`
 *   ⛔ **띠·선·영선에는 색을 주지 않는다** [OWNER 2026-12-01] 「Gray for bands, medians,
 *     axes. **No colored sigma or reference lines.**」 — 그 셋은 지금도 회색뿐이다.
 *
 * ★★★ **점은 «부르는 쪽»이 칠한다 — 2026-12-02** [OWNER 4.1] 「Cheap/Rich colors on
 *   잔차 z dots … factor-position dots」.
 *   실측 2026-12-02(브라우저에서 computed fill 을 셌다): 이 띠의 점은 **스물셋 전부**가
 *   `--color-text-primary`(rgb 0,0,0) 아니면 `--color-text-secondary`(rgb 71,71,71)였다 —
 *   곧 **색이 하나도 없었다.** 띠가 세기만 말하고 방향을 안 말한 것이다.
 *   ⇒ ⚠ **두 자리의 뜻이 다르므로 이 부품이 색을 «정하지» 않는다.**
 *     · 트레이드 표의 잔차 z — `z ≥ +1.5` 싸다(초록) · `z ≤ −1.5` 비싸다(빨강)
 *     · 팩터 상자의 1주 변화 z — **오르면 빨강 · 내리면 초록**(금리·스프레드·플라이 규약)
 *     한 부품이 둘을 다 알면 「어느 뜻으로 칠했나」를 부르는 쪽이 못 본다 ⇒ `ink` 를 받는다.
 *   ★ 세기(|z| ≥ 1.5)는 **반지름**이 아니라 색이 말하므로 굵기 구분을 뺐다 — 색과 굵기가
 *     같은 사실을 두 번 말하면 한쪽이 낡는다(이 리포의 상시 병).
 */

/** 자의 끝 — ±3σ. 점 반지름 몫으로 양끝에 6px 을 남긴다. */
const Z_MAX = 3
const DOT_R = 5
const PAD = DOT_R + 1

export function ZStrip({
  z,
  width = 150,
  height = 18,
  label,
  ink,
}: {
  /** 오늘의 z. `null` 이면 **점을 안 찍는다**(0 에 찍으면 「0 이다」가 되고 거짓이다). */
  z: number | null
  width?: number
  height?: number
  /** 읽는 기계에 주는 한 줄 — 칸마다 무엇의 자인지 말한다. */
  label: string
  /** 점 색 — **부르는 쪽이 뜻을 안다**(위 머리말). `null` 이면 중립 회색이다. */
  ink?: string | null
}) {
  const mid = width / 2
  //   1σ 가 몇 px 인가 — 폭이 바뀌어도 ±3σ 가 **늘 상자 안**에 든다.
  const unit = (mid - PAD) / Z_MAX
  const cy = height / 2
  const band = (sigma: number, token: string) => (
    <rect
      x={mid - sigma * unit}
      y={cy - 4}
      width={sigma * unit * 2}
      height={8}
      rx={2}
      fill={`var(${token})`}
    />
  )
  //   자 밖으로 나간 점은 **끝에 세운다** — 안 그리면 「없는 값」으로 읽힌다.
  const cx = z == null ? null : Math.max(PAD, Math.min(width - PAD, mid + z * unit))
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {band(2, '--color-background-muted')}
      {band(1, '--color-border-emphasized')}
      <line x1={mid} x2={mid} y1={2} y2={height - 2} stroke="var(--color-text-disabled)" />
      {cx == null ? null : (
        <circle cx={cx} cy={cy} r={DOT_R} fill={ink ?? 'var(--color-text-secondary)'} />
      )}
    </svg>
  )
}
