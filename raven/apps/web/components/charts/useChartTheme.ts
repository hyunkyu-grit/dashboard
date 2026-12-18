'use client'

import { useEffect, useState } from 'react'
import { readTokens, type ChartTokens } from './theme'

/* 그림 토큰 한 훅 — 프런트 규약 「테마는 `useChartTheme()` 한 훅이 CSS 변수를 풀어
 * 두 라이브러리에 같은 토큰을 넣는다」가 적힌 자리다.
 *
 * 두 가지를 같이 한다:
 *   ① CSS 변수를 **한 번 풀어** 준다 — 캔버스는 변수를 못 읽는다.
 *   ② `data-scheme` 이 바뀌면 **다시 풀어** 새 객체를 돌려준다. 부르는 쪽은 그 객체를
 *      effect 의존성에 두기만 하면 테마를 따라간다.
 *
 * ⚠ 함정 둘이 여기서 사라진다:
 *   · 앞판은 여섯 그림이 `MutationObserver` 열 줄을 **베껴** 들고 있었다. 베낀 코드는
 *     갈린다 — 하나에서 `attributeFilter` 를 빠뜨리면 그 그림만 테마를 안 따라가는데,
 *     그건 다크에서만 보이고 아무도 안 본다.
 *   · 「세는 값만 바꾸고 색은 그대로」 쓰던 판도 있었다. 토큰을 돌려주면 그 실수가
 *     **타입으로** 막힌다 — 색이 없으면 그릴 수가 없다.
 *
 * ⚠ 첫 렌더에는 `null` 이다(서버에는 `document` 가 없다). 부르는 쪽은 `if (!t) return` 으로
 *   받는다 — 서버에서는 빈 `div` 만 나가고 브라우저에서 한 번 그린다.
 */
export function useChartTheme(): ChartTokens | null {
  const [tokens, setTokens] = useState<ChartTokens | null>(null)

  useEffect(() => {
    const read = () => setTokens(readTokens())
    read()
    const mo = new MutationObserver(read)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-scheme'] })
    return () => mo.disconnect()
  }, [])

  return tokens
}
