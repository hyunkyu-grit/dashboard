import {ALIAS_CC} from '@/lib/flag'

/* 국기 — **그림**이다. [OWNER 2026-11-04] 「국가 표시 시에는 국기로, 유로존은 유럽연합기로」.
 *
 * ★ **옮겨 온 부품**(2026-11-18 · `apps/web/components/Flag.tsx`) — 그림 파일 여섯 장도
 *   같이 옮겼다(`public/flags/`, `flag-icons` 7.6.0 MIT 에서 추려 온 것). 꾸러미는 안 들인다.
 *
 * ⚠⚠ **`alt=""` + `aria-hidden` 이 값 관문의 계약이다.** 나라 코드를 **글자로** 찍으면
 *   칸의 `textContent` 가 「US미국」이 되고 관문이 줄 이름을 못 맞춘다(실측 2026-11-18:
 *   다섯 줄 전부 어긋났다). 옛 판이 처음부터 그림이었던 까닭이 이것과 같다 —
 *   이름은 **옆 글자가 말한다**(기를 또 읽으면 스크린리더가 나라를 두 번 말한다).
 * ⚠ `next/image` 를 안 쓴다 — 이미 최적인 SVG 이고 크기가 고정이다.
 * ⚠ 없는 나라는 `null` 이다. 빈 칸이나 물음표를 지어내지 않는다.
 */
const HAVE = new Set(['us', 'kr', 'jp', 'eu', 'gb', 'au'])

export function Flag({cc}: {cc: string | null | undefined}) {
  if (cc == null) return null
  const raw = cc.trim().toUpperCase()
  const code = (ALIAS_CC[raw] ?? raw).toLowerCase()
  if (!HAVE.has(code)) return null
  return <img src={`/flags/${code}.svg`} alt="" aria-hidden width={16} height={12} />
}
