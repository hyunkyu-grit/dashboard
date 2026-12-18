/* 「외 N」 — **제목 줄 오른쪽**에 선다 [OWNER 2026-11-23].
 *
 * 앞 판은 몸통 마지막에 **제 줄 하나**(20px + 간격 8 = 28)를 썼고, 1440 의 오른쪽 열에서
 * 그 셋이 **84px** 을 먹어 `Credit` 이 한 줄까지 눌렸다. 머리에는 이미 빈자리가 있으므로
 * 거기로 옮기면 **몸통 키를 한 픽셀도 안 쓴다**.
 *
 * ★ 쓰는 자리는 `Panel actions` 다 — 기준일 오른쪽, 같은 줄(머리 규약 2026-11-23).
 * ⚠ 수를 지어내지 않는다 — `n` 은 **안 그린 줄 수**이고 0 이면 아무것도 안 선다.
 */

import {Link} from '@astryxdesign/core/Link'

export function More({n, href}: {n: number; href: string}) {
  if (n <= 0) return null
  return (
    <Link href={href} data-more="">{`외 ${n}`}</Link>
  )
}
