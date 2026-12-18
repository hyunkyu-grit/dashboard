import { ALIAS_CC } from '@/lib/flag'

/* 국기 — **그림**이다.
 *
 * [OWNER 2026-11-04] 「국가 표시 시에는 **국기로** 표시해 주기, 유로존은 유럽연합기로」
 * 그리고 선택지에서 「**국기를 그림으로**」를 고르셨다 — 앞 판은 유니코드 이모지였고
 * 윈도우 기본 글꼴에 국기 글리프가 없어 `KR`·`US` **글자로** 보였다.
 *
 * ══ 어디서 왔나 — 안 그렸다 ══════════════════════════════════════════════════
 * `flag-icons` 7.6.0(MIT)의 `flags/4x3/*.svg` **여섯 장만** `public/flags/` 로 옮겼다.
 * 꾸러미 자체는 **지웠다**(`pnpm remove`) — 271장 중 여섯만 쓰는데 의존성을 들고 있을
 * 까닭이 없다. 합 **5.3KB**.
 *
 * ★ **직접 그리지 않은 까닭.** 16px 에서도 성조기는 줄이 열셋이어야 하고 태극기는 괘가
 *   넷이어야 한다. 「대충 그린 국기」는 `cal/_parts.tsx` 가 애초에 국기를 뺐던 바로 그
 *   까닭(「지어내면 나라가 틀린다」)에 그대로 걸린다. 옮겨 온 것은 지어낸 것이 아니다.
 *
 * ⚠ 나라가 늘면 **파일을 같이 옮겨야 한다.** 없는 나라는 `null` 을 돌려주고, 부르는 쪽이
 *   코드 글자로 떨어진다 — 빈 칸이나 물음표를 지어내지 않는다.
 * ⚠ `next/image` 를 안 쓴다. 이 그림들은 **이미 최적인 SVG** 이고 크기가 고정이라
 *   리사이즈·포맷 변환이 할 일이 없다. 평범한 `<img>` 가 맞다.
 */

/** 파일이 있는 나라. 늘리려면 `public/flags/` 에 파일을 같이 둔다. */
const HAVE = new Set(['us', 'kr', 'jp', 'eu', 'gb', 'au'])

export function Flag({ cc, className }: { cc: string | null | undefined; className?: string }) {
  if (cc == null) return null
  const raw = cc.trim().toUpperCase()
  const code = (ALIAS_CC[raw] ?? raw).toLowerCase()
  if (!HAVE.has(code)) return null
  return (
    <img
      src={`/flags/${code}.svg`}
      /* 이름은 **옆 글자가 말한다.** 기를 또 읽으면 스크린리더가 나라를 두 번 말한다. */
      alt=""
      aria-hidden
      width={16}
      height={12}
      className={className ?? 'inline-block align-[-0.1em]'}
    />
  )
}
