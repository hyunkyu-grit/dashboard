import type { Metadata } from 'next';
import Link from 'next/link';
import { LANDING, LOGIN } from '@/content';
import { Mark } from '@/components/Mark';
import { safeNext } from '@/lib/next-param';
import { mailto } from '@/lib/request-access';
import { RavenLogin } from './RavenLogin';

/* 로그인 — 서버 쪽. 하는 일은 **셋뿐**이다: `next` 를 걸러 내리고, 관리자 주소를
 * 환경에서 읽고, mailto 를 짓는다. 모양은 `RavenLogin.tsx`(Astryx `login-sso` 틀)가 든다.
 *
 * ⚠ 옛 판에 있던 상단 띠(분류 표시)와 바닥글은 **걷어냈다** — 템플릿은 `Center` 하나에
 *   `Card` 하나이고 [OWNER 2026-11-24] 가 「템플릿 구조를 그대로」라 못 박았다.
 *
 * ★★★ **돌아가는 길 하나** [OWNER 2026-11-24 · 3.3]: 왼쪽 위에 꺾쇠 28px + `RAVEN`.
 *   카드 **밖**이고 그것 말고는 카드 밖에 아무것도 없다. PASS 1 에서 「/ 로 돌아가는 길이
 *   없어졌다」고 적어 둔 자리가 이것이다.
 *   ⚠ 글자는 `LANDING.nav.wordmark` 를 받는다 — 랜딩의 워드마크와 **같은 한 자리**다.
 *     여기 `'RAVEN'` 을 또 적으면 한쪽이 낡는다.
 */
export const metadata: Metadata = {
  title: 'Sign in / Raven',
  robots: { index: false, follow: false, nocache: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);

  /* No invented address. If ARGUS_ADMIN_EMAIL is unset the page shows the
   * placeholder, visibly, rather than guessing. */
  const configured = process.env.ARGUS_ADMIN_EMAIL?.trim() || null;
  const admin = configured ?? LOGIN.adminPlaceholder;

  return (
    <div className="relative">
      <Link
        href="/"
        className="absolute top-6 left-6 z-10 flex items-center gap-3 md:top-8 md:left-8"
      >
        <Mark name="raven" size={28} />
        <strong className="text-[16px] tracking-[0.24em]">{LANDING.nav.wordmark}</strong>
      </Link>
      <RavenLogin
        next={next}
        admin={admin}
        troubleHref={mailto(configured, 'Raven — trouble signing in')}
        requestHref={mailto(configured, 'Raven — access request')}
      />
    </div>
  );
}
