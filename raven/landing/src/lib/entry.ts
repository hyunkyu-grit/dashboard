import { headers } from 'next/headers';

/*  랜딩의 「들어가기」가 가리키는 자리 — **한 함수**다. [OWNER S1 · 2026-11-26]
 *
 *  ★★★ 로그인을 끈 판(`RAVEN_OPEN_ACCESS=1`)에서는 로그인 화면이 **길을 막는 문**이
 *    된다 — 눌러도 아무것도 요구하지 않고 바로 앱으로 튕기거나, 더 나쁘게는 폼을
 *    보여 주고 사람이 암호를 찾는다. ⇒ 그때는 **앱으로 바로** 보낸다.
 *  ★ 끄면(`0` 또는 없음) `'/login'` 으로 **그대로** 돌아온다. 이 함수가 그 되돌림의
 *    자리이고, 그래서 세 군데(내비·히어로·마감)가 **각자 짓지 않고** 이것을 받는다.
 *
 *  ⚠ 주소는 **요청의 `Host`** 에서 짓는다 — 상수로 박으면 랜 주소로 들어온 사람이
 *    `localhost` 로 튕긴다(이 데스크가 그 사고를 두 번 겪었다: `landing` 미들웨어와
 *    web-astryx 의 `loginUrl`).
 *  ⚠ 포트는 **앱의 포트**다(`RAVEN_APP_PORT`, 기본 3380) — 랜딩과 앱은 다른 서버다.
 *    기본값을 코드에 두는 까닭: 설정이 없을 때도 **어딘가를 가리켜야** 한다(빈 주소를
 *    주면 버튼이 제 페이지로 돌아오고 사람은 「고장났다」로 읽는다).
 */

/** `Host:` 의 이름 부분. `[::1]:3381` 처럼 대괄호가 섞인 꼴까지 읽는다. */
function hostName(host: string): string {
  const m = /^(\[[^\]]*\]|[^:]*)/.exec(host);
  return (m?.[1] ?? host).toLowerCase();
}

export async function entryHref(): Promise<string> {
  if (process.env.RAVEN_OPEN_ACCESS !== '1') {
    return '/login';
  }
  const name = hostName((await headers()).get('host') ?? '');
  if (!name) {
    /* `Host` 가 없으면 **지어내지 않는다** — 로그인 화면이 그때도 제 할 일을 한다. */
    return '/login';
  }
  const port = process.env.RAVEN_APP_PORT ?? '3380';
  return `http://${name}:${port}/huginn`;
}
