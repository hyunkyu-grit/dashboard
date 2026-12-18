import { LOGIN } from '@/content';

/*  「Request access」 와 「Having trouble signing in?」 가 갈 곳을 짓는 자 — **한 자리**.
 *
 *  이 앱에는 접근 요청 흐름이 없다. 그래서 둘 다 관리자에게 보내는 메일 한 통이 된다.
 *
 *  ★★★ **주소를 지어내지 않는다.** `ARGUS_ADMIN_EMAIL` 이 없으면 옛 기본값(`'#'`)으로
 *    돌아간다 — 그게 2026-11-24 전까지 로그인 화면이 하던 것이고, 「없는 주소로 메일을
 *    보내게 하는 것」보다 「아무 데도 안 가는 링크」가 낫다. 화면은 그 자리에 자리표시자
 *    (`LOGIN.adminPlaceholder`)를 **보이게** 적는다.
 *  ★ 랜딩과 로그인이 **같은 함수**를 부른다. PASS 2 에서 랜딩이 같은 링크를 쓰게 되면서
 *    `login/page.tsx` 안에 있던 그것을 여기로 올렸다 — 두 자리에 적으면 한 자리는
 *    반드시 낡는다.
 *  ⚠ env 값을 로그에 찍지 않는다. 이 함수는 받은 값을 **주소 안에만** 넣는다.
 */
export function mailto(address: string | null | undefined, subject: string): string {
  const to = address?.trim();
  if (!to) return LOGIN.forgotHref;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}`;
}
