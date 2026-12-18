import { MISSING } from '@/lib/format'

/* 크레딧 세 화면이 같이 쓰는 조각.
 *
 * `cal/_parts.tsx` 와 **같은 모양이고 같은 까닭으로 따로 있다.** 그 파일 머리말이 적은 규율을
 * 그대로 따른다: 「원천을 이름으로 말한다」와 「못 그리는 것을 이름으로 말한다」는 캐논이지만
 * 어떤 글자로 쓰는지는 탭마다 다를 수 있어서, 공용으로 올리면 한 탭 사정에 맞춰 고칠 때
 * 남의 화면이 조용히 바뀐다. 셋째 탭이 이 넷을 쓰게 되면 그때 `components/` 로 올린다.
 *
 * ⚠ 베낀 것이 아니라 **다시 쓴 것**이다. 다른 점 하나:
 *   · `Recon` 이 더 있다 — 이 탭은 엔진이 센 수와 우리가 센 수를 맞대 보고, **그 결과를
 *     화면에 적는다.** 대사를 주석에만 적으면 화면 보는 사람에게는 없는 말이다.
 *
 * App Router 에서 `page`·`route`·`layout` 이 아닌 파일은 라우트가 아니다 — 밑줄은 읽는
 * 사람에게 「여기 들어올 길은 없다」를 말하는 표지다.
 *
 * ── 2026-11-03 「코이핀을 복제한다」 — 조각 셋이 빠졌다 ─────────────────────────
 * `Note`(설명 문단) · `Gaps`(못 그리는 것) · `Sources`(원천 목록) 셋을 **지웠다.**
 * 셋 다 계보를 화면에 세우는 부품이고, 코이핀 `corp`·`sprd`·`fi` 어디에도 그 칸이 없다.
 * 남는 계보는 패널 머리 오른쪽 한 줄(`Panel source`)뿐이다 — 이미 있었다.
 * ⚠ 할 일 목록 자체는 안 버렸다: `lib/credit.ts::ISSUER_GAPS` 와 덤프의 `absent` 가 그대로
 *   있고, 모으는 자리는 `docs/GAPS.md` 다([OWNER 2026-11-09] 「화면에서 빼고 문서로만」). 뺀 글은
 *   `docs/removed-panels/sweep2-news-credit.md`.
 * ⚠ `Facts`·`Recon` 둘은 남았다 — **수를 적는** 부품이라 계보가 아니고, `credit/ladder` 가
 *   쓴다(이 레인의 범위 밖이므로 시그니처를 안 바꿨다).
 */

/* ══ 사실 띠 ══════════════════════════════════════════════════════════════════
 * 원천이 몇 행인지 · 어디까지인지 · 몇 개가 비었는지. 패널 머리의 출처 배지는 한 줄짜리라
 * 이 수들이 안 들어간다. ★ `null` 은 **0 이 아니다** — 못 잰 칸은 `MISSING`(`-`)으로 비운다.
 */
export function Facts({ items }: { items: { k: string; v: string | number | null }[] }) {
  return (
    <dl className="flex flex-wrap items-baseline gap-3">
      {items.map((f) => (
        <div key={f.k} className="flex items-baseline gap-1">
          <dt className="text-label text-[var(--color-fg-muted)]">{f.k}</dt>
          <dd className="text-strong sr-tnum">
            {f.v == null ? <span className="text-[var(--color-fg-muted)]">{MISSING}</span> : f.v}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/* ══ 메타 줄 ══════════════════════════════════════════════════════════════════
 *
 * 코이핀의 `Displaying 1-9 out of 101 charts` 자리. **명사로 끝낸다.**
 * 앞판의 `Note` 자리이고, 들어가는 글자가 **문장이 아니라 수와 이름**인 것이 다르다.
 * 긴 까닭은 쓰는 자리의 주석으로 내려갔다 — 버린 것이 아니라 읽을 사람을 바꾼 것이다.
 */
export function MetaRow({ items }: { items: (string | null)[] }) {
  const shown = items.filter((t): t is string => !!t)
  return (
    <p className="text-legal flex flex-wrap gap-x-3 gap-y-0.5 text-[var(--color-fg-muted)]">
      {shown.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </p>
  )
}

/* ══ 대사 ═════════════════════════════════════════════════════════════════════
 *
 * 「우리가 센 수가 엔진이 센 수와 같나」를 **화면이** 말한다. 맞으면 한 줄, 틀리면 어긋난
 * 자리를 이름으로 전부 적는다 — 몇 개 어긋났다고만 말하면 어디를 봐야 할지 모른다.
 */
export function Recon({
  label,
  checked,
  mismatch,
  detail,
}: {
  label: string
  checked: number
  mismatch: { key: string; mine: number; server: number }[]
  detail?: string
}) {
  const ok = mismatch.length === 0
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-label text-[var(--color-fg-secondary)]">
        {label} — {checked}칸 중 {ok ? `${checked}칸 일치` : `${mismatch.length}칸 어긋남`}
        {detail ? ` · ${detail}` : ''}
      </p>
      {!ok && (
        <ul className="flex flex-col gap-0.5">
          {mismatch.map((m) => (
            <li key={m.key} className="text-label">
              <span className="sr-mono">{m.key}</span>
              <span className="sr-tnum text-[var(--color-fg-muted)]">
                {' '}
                우리 {m.mine} · 엔진 {m.server}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
