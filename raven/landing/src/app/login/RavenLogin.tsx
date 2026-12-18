'use client';

import { useActionState, useEffect, useState, type CSSProperties } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Link } from '@astryxdesign/core/Link';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { authenticate } from '@/app/login/actions';
import { EMPTY_LOGIN_STATE } from '@/app/login/state';
import { LOGIN } from '@/content';

/* 로그인 — Astryx **`login-sso` 템플릿**(`astryx template login-sso`)의 **1단계만** 남긴 판.
 *
 * 템플릿의 틀을 그대로 쓴다: `Center axis="both" padding={6}` → `Card padding={8}
 * maxWidth={400}` → `VStack gap={4} hAlign="stretch"` → (인사 · 입력 둘 · 「Having trouble」
 * 링크 · 「Sign in」 단추 · 「Don't have an account?」 줄).
 *
 * ── 걷어낸 것과 **까닭** ──────────────────────────────────────────────────────
 * ⛔ **SSO 전부** [OWNER 2026-11-24]: `SSO_PROVIDERS` 다섯 · `getProvider` · 「Or sign in
 *   with」 `Divider` · 「Continue with SSO」 단추 · 2단계 `sso-confirm`(그래서 `Avatar` ·
 *   `Section` · `Icon` · `ShieldCheckIcon` 도 같이 나갔다) · 3단계 `password-fallback`.
 *   ⇒ 템플릿의 `Step` 상태 기계가 통째로 **없어진다**. 이 데스크의 인증은 허용목록
 *     하나이고(`src/auth.ts`) 도메인으로 갈라질 길이 아예 없다 — 두 걸음짜리 흐름은
 *     「고를 것이 없는 선택」을 한 번 더 묻는 일이다.
 * ⛔ **배경 그림** [OWNER]: `BG_URL`(템플릿의 자리표시자 data-URI)을 비웠다. `pageStyle` 은
 *   높이만 남는다.
 *
 * ── 더한 것 ──────────────────────────────────────────────────────────────────
 * ★ `raven.svg` **48px** — 인사 위. ⚠ 그 파일에 `width="512"` 가 박혀 있어
 *   `width`/`height` 를 **적어야** 한다(안 적으면 512px 로 선다).
 * ★ 「Sign in to Raven Trading System」 한 줄(`LOGIN.subheading`).
 *
 * ── 인증은 **한 글자도 안 바뀌었다** ─────────────────────────────────────────
 * ★★★ 같은 서버 액션 `authenticate`(`src/app/login/actions.ts`) · 같은 `signIn('credentials',
 *   {email, password, redirectTo: next})` · 같은 `ARGUS_USERS` 허용목록 · 같은 리다이렉트.
 *   이 파일이 하는 일은 **그 액션에 같은 FormData 를 넘기는 것**뿐이다.
 * ★★★ **왜 숨은 input 셋인가.** Astryx `TextInput` 에 `name` prop 이 **없다**(`BaseProps` 가
 *   `HTMLAttributes` 를 받고 거기엔 `name` 이 없다 — 실측). 서버 액션은 FormData 의 열쇠로
 *   읽으므로 보이는 칸의 값을 숨은 칸이 **거울처럼** 들고 간다. 그래서 `<form action={...}>`
 *   한 줄로 끝나고, Enter 로 보내는 것도 브라우저가 공짜로 해 준다.
 *   ⚠ 자동완성은 **보이는 칸**이 받는다(`autoComplete="username"`·`"current-password"`) —
 *     그 값이 `onChange` 로 상태에 들어오고 숨은 칸이 따라간다. 숨은 칸에 `autoComplete`
 *     를 달면 암호관리자가 **안 보이는 칸**을 채우려 한다.
 */

//   배경 그림 자리는 **비운다**. `100dvh` 인 까닭: 뿌리 레이아웃의 `<body>` 가 자동 높이라
//   `100%` 로 두면 `Center` 가 가둘 것이 없어 가운데 맞추기가 안 된다(그리고 창이 구른다).
const pageStyle: CSSProperties = { minHeight: '100dvh' };

export function RavenLogin({
  next,
  admin,
  troubleHref,
  requestHref,
}: {
  /** 로그인 뒤 갈 곳. 서버가 `safeNext` 로 걸러 넘긴 값이다 — 여기서 다시 믿지 않는다. */
  next: string;
  /** 화면에 적는 관리자 주소. `ARGUS_ADMIN_EMAIL` 이 없으면 자리표시자 그대로다. */
  admin: string;
  /** 「Having trouble signing in?」 가 갈 곳. 주소가 없으면 옛 기본값(`#`). */
  troubleHref: string;
  /** 「Request access」 가 갈 곳. 〃 */
  requestHref: string;
}) {
  const [state, formAction, pending] = useActionState(authenticate, EMPTY_LOGIN_STATE);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  /* 실패하면 **비밀번호만** 지운다 — 이메일은 서버가 돌려준 것이 그대로 남는다.
   * 옛 판은 제어하지 않는 input 이라 React 가 노드를 새로 만들며 저절로 비워졌다.
   * 여기서는 값을 우리가 들고 있으므로 손으로 지운다. `state` 는 제출마다 새 객체라
   * 같은 까닭으로 두 번 실패해도 두 번 지운다. */
  useEffect(() => {
    if (state.error) setPassword('');
  }, [state]);

  return (
    <Center axis="both" padding={6} style={pageStyle}>
      <Card padding={8} width="100%" maxWidth={400}>
        <form action={formAction} noValidate>
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="password" value={password} />

          <VStack gap={4} hAlign="stretch">
            <VStack gap={1} hAlign="center">
              {/* 이름표 글자(「Welcome back」)가 바로 아래 서므로 마크는 말을 하지 않는다. */}
              {/*  `next/image` 가 아닌 까닭: 602바이트 SVG 다. 그 부품은 SVG 를 최적화하지
                   않고 로더만 한 겹 끼운다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/raven.svg" width={48} height={48} alt="" />
              <Text type="display-1" as="h2">
                {LOGIN.title}
              </Text>
              <Text type="body" color="secondary" size="sm">
                {LOGIN.subheading}
              </Text>
            </VStack>

            <VStack gap={2}>
              <TextInput
                label={LOGIN.emailLabel}
                isLabelHidden
                type="email"
                placeholder={LOGIN.emailLabel}
                value={email}
                onChange={setEmail}
                size="lg"
                autoComplete="username"
              />
              {/*  틀린 비밀번호는 **이 칸의 `status`** 가 말한다 — 템플릿의 그 자리다.
                   `FieldStatus` 가 `aria-live` 를 들고 있어(실측) 제출 뒤에 온 실패도
                   **읽힌다**. 그래서 따로 live 영역을 두지 않는다.
                   ⚠ 글은 어느 쪽이 틀렸는지 말하지 않는다(`LOGIN.errorCredentials`) —
                     그 규율은 `actions.ts` 가 들고 있고 여기서는 그 글자를 그냥 받는다. */}
              <TextInput
                label={LOGIN.passwordLabel}
                isLabelHidden
                type="password"
                placeholder={LOGIN.passwordLabel}
                value={password}
                onChange={setPassword}
                size="lg"
                autoComplete="current-password"
                status={state.error ? { type: 'error', message: state.error } : undefined}
              />
            </VStack>

            <VStack gap={1}>
              <Link href={troubleHref} size="sm" color="secondary" type="supporting">
                {LOGIN.forgot}
              </Link>
              {/* 셀프 리셋이 없다는 사실 — 메일을 보내기 **전에** 알아야 하는 것이다. */}
              <Text type="supporting" color="secondary">
                {LOGIN.forgotNote}
              </Text>
            </VStack>

            <Button
              type="submit"
              label={pending ? LOGIN.submitting : LOGIN.submit}
              variant="primary"
              size="lg"
              isLoading={pending}
            />

            <VStack gap={2} hAlign="center">
              <Text type="supporting" color="secondary">
                {LOGIN.noAccount}{' '}
                <Link href={requestHref} type="supporting">
                  {LOGIN.requestAccess}
                </Link>
              </Text>
              {/*  제한 시스템 고지 — 옛 화면에 있었고 e2e 가 세 토막을 다 센다
                   (「authorized users only」·「monitored and recorded」·「Access requests:」).
                   템플릿에 이 자리가 따로 없어 「Don't have an account?」 아래에 붙인다. */}
              <Text type="supporting" color="secondary">
                {LOGIN.noticePrefix}
                {admin}
              </Text>
            </VStack>
          </VStack>
        </form>
      </Card>
    </Center>
  );
}
