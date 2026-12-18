/* ── 부품 ③ 변화 ──────────────────────────────────────────────────────────────
 *
 * 한 벌 = **부호 + 칠(좋/나쁨)**. 화살표 글리프는 **없다**.
 *
 * ★★★ **[OWNER 2026-11-05 C3] 화살표 글리프가 금지 목록에 들어왔다** — 「부호와 칠만
 *   남는다」. 그래서 2026-11-02 의 **두 축 설계**(「글리프는 수를, 색은 좋/나쁨을」)는
 *   끝났고 축이 하나가 된다: **부호가 수를 말하고 칠이 좋/나쁨을 말한다**
 *   (뺀 글의 원문과 까닭은 `docs/DECISIONS.md` 2026-11-05 항목).
 *   ⇒ 그러므로 이 부품은 **부호를 글자로 적는다.** 앞 판 `DeltaCell` 의 「무부호 +
 *     글리프」는 **그 전 규칙의 모양**이고, 그쪽 넷(`format::directionGlyph` ·
 *     `tools/check_font.py` MUST · `guards/missing-glyph.test.ts` · 펄 하나)을 **같이**
 *     고치는 일은 `docs/RULE_CHANGES.md` 에 따로 등록돼 있다.
 *   ⚠ **새 부품을 낡은 규칙으로 짓지 않는다.** 2026-11-05 에 이 파일을 한 번 글리프로
 *     지었고, 커브 화면에 꿰다가 `RULE_CHANGES` 의 표에서 C3 를 보고 되돌렸다 —
 *     「캐논이 그렇다」로 짓다가 **이미 뒤집힌 조항**을 되살릴 뻔한 자리다.
 *
 * ★ 이 부품은 **`good` 을 안 받는다.** 어느 쪽이 좋은지는 **레지스트리의 `direction`**
 *   이고(`down-good` · `up-good` · `none` · `magnitude`), 계열 id 를 알면 **고를 일이
 *   없다.** `guards/delta-good` 의 「반드시 적어라」가 필요했던 자리는 **적을 수 있는
 *   자리**였다 — 적을 수 없게 만드는 것이 가드보다 세다.
 *   - `none`/`magnitude` → **색을 안 입힌다.** 포지션을 알아야 말할 수 있는 것을 화면이
 *     지어내지 않는다(커브 기울기·z·저평가).
 * ★ 변화의 소수도 레지스트리가 정한다(`changeDecimals`) — UST 는 **정수 bp** 다.
 *
 * 못 잰 값(`null`)은 **0 이 아니다** — 색 없이 `-`. `+0.0` 으로 그리면 「안 움직였다」는
 * 틀린 말이 된다. 거꾸로 **참으로 0 이면 `+0.0`** 이다 — 그 둘을 갈라 적는 것이 전부다.
 */
import type { Reading } from '@/lib/data'
import { MISSING, toneClass } from '@/lib/format'
import { asGood, kindOf } from '@/lib/registry'
import { PENDING } from './Num'
import { Unit } from './Unit'

/** 변화분을 **그 계열의 변화 소수로**, **부호를 달아서**(C3). */
export function deltaText(r: Reading, delta: number | null | undefined): string {
  if (r.status === 'pending') return PENDING
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return MISSING
  const d = delta as number
  /*  크기를 반올림한 뒤 부호를 다시 붙인다 — 음수에서 자리가 달라지지 않게
      (`lib/format.ts::fixed` 가 같은 까닭으로 그렇게 한다: `-0.04` 가 한 자리에서
      `-0.0` 이 되어야 하고 `-0` 이 되면 안 된다). */
  const p = 10 ** r.changeDecimals
  const mag = Math.round(Math.abs(d) * p) / p
  const body = mag.toLocaleString('ko-KR', {
    minimumFractionDigits: r.changeDecimals,
    maximumFractionDigits: r.changeDecimals,
  })
  return mag !== 0 && d < 0 ? `-${body}` : `+${body}`
}

export function Delta({
  r,
  delta,
  unit = 'bp',
  className = '',
}: {
  /** 그 계열의 읽은 값 — **방향과 소수를 여기서 가져온다**(props 가 아니다). */
  r: Reading
  delta: number | null | undefined
  /** 변화의 단위. 금리는 bp 이고, 가격 계열은 제 단위다. 빈 문자열이면 안 그린다. */
  unit?: string
  className?: string
}) {
  //  방향은 **갈래(kind)의 성질**이다 — 계열마다 적지 않는다(레지스트리가 그렇게 섰다).
  const dir = kindOf(r.id).direction
  //  `none`·`magnitude` 는 좋/나쁨이 없다 ⇒ `asGood` 가 `'none'` 을 주고 색이 빈다.
  const good = asGood(dir)
  const none = delta === null || delta === undefined || !Number.isFinite(delta)
  return (
    <span
      className={`sr-tnum ${none ? 'text-[var(--color-fg-muted)]' : toneClass(delta, good)} ${className}`.trim()}
    >
      {deltaText(r, delta)}
      {!none && unit ? <Unit>{unit}</Unit> : null}
    </span>
  )
}
