import {InternationalizationProvider} from '@astryxdesign/core/i18n'
import {Theme} from '@astryxdesign/core/theme'
import type {Metadata} from 'next'
import koKR from '@astryxdesign/core/locales/ko-KR.json'
//   ★ **미리 지은 테마** — `pnpm exec astryx theme build ./themes/raven.ts` 의 산출이다.
//     까닭은 소스 파일(`themes/src/raven.ts`) 머리말(런타임 주입 경고 53건).
//   ⚠ 소스를 `themes/src/` 에 둔 까닭: 산출이 테마 **이름**으로 나오므로 소스와 같은
//     자리에 두면 `../themes/raven` 이 **`.ts`(소스)** 로 풀려 런타임 주입이 그대로다.
import {ravenTheme} from '../themes/raven'
import '../themes/raven.css'
import './globals.css'
//   한글 서체 등록(`@font-face` 만) — 까닭은 그 파일 머리말.
import './fonts.css'
//   한자 조각(Noto KR/SC) — 까닭은 그 파일 머리말. 한자 없는 화면은 안 받는다.
import './fonts-hanja.css'

/* 앱 뿌리 — **테마를 거는 자리는 이 파일 하나다**(브리프).
 *
 * · 테마는 `astryx theme add neutral` 이 만든 모듈에서 온다. 그 모듈이 테마 CSS·서체 CSS
 *   까지 가져오므로 **여기서 CSS 를 손으로 걸지 않는다**(`astryx docs getting-started`).
 * · 한국어 — 안 감싸면 Astryx 부품이 **영어를 내보낸다**(묶음 접기 단추가 `Collapse group`).
 *   화면에 영어 한 줄이 서는 것은 이 제품에서 결함이다.
 */
export const metadata: Metadata = {
  title: 'Raven',
  description: '원화 FICC 데스크',
}

/*  한글 집안을 **글자 묶음에 끼운다** — [OWNER 2026-11-23].
 *
 *  Astryx 기본 묶음에 한글 집안이 **없어서** 모든 한글이 OS 폴백(Malgun Gothic)으로
 *  그려지고 있었다(실측은 `app/fonts.css` 머리말). 고치는 자리는 **테마**다 —
 *  `:root` 를 덮어쓰지 않는다(그 금지는 `app/globals.css` 머리말).
 *
 *  ★ `extends` 가 공식 통로다(`astryx docs author-a-theme extending-a-theme`):
 *    「tokens — 기본 토큰을 먼저 복사하고 그 위에 자식 토큰을 덮는다」. 바꾸는 것은
 *    **두 토큰**이고 나머지는 그대로 내려온다.
 *  ★ **Figtree 를 앞에 둔다** — 라틴은 Figtree 가 그리고, Paperlogy 는 Figtree 에 없는
 *    글자(한글)만 받는다. 순서를 뒤집으면 라틴 생김새가 전부 바뀐다.
 *  ⚠ 생성 파일(`astryx-themes.ts`)은 **안 고친다**(「@generated — do not edit manually」)
 *    — 거기서 온 테마를 여기서 **덮어 입힌다**. 테마를 거는 자리는 이 파일 하나다.
 */
/*  ★★★ **테마를 런타임에 안 짓는다 — 미리 지은 것을 들여온다** [OWNER 2026-12-02 PART 6].
 *
 *  앞 판은 여기서 `defineTheme({name:'raven', extends: themes[…], tokens:{…}})` 를 **모듈
 *  차례에** 불렀고, Astryx 가 라우트마다 콘솔에 적었다:
 *      Theme: "raven" is using runtime style injection. For better performance,
 *      use the pre-built theme: import {ravenTheme} from '@astryxdesign/theme-raven/built';
 *  실측 2026-12-02: **라우트 53개 · 경고 53개**(한 길에 하나). 콘솔의 **유일한** 경고라
 *  진짜 경고가 생기면 그 틈에 묻힌다 — 이 리포가 `TintCell` 에서 한 번 겪은 모양이다.
 *
 *  ⇒ 글자 집안 둘은 그대로이고 **짓는 때**만 바뀐다: 소스는 `themes/raven.ts`,
 *    산출은 그 옆의 `raven.css`·`raven.js`(`astryx theme build`).
 *  ⚠ `themes/raven.ts` 를 고치면 **다시 지어야 한다** — `astryx theme build --check` 가
 *    소스와 산출이 갈렸는지 센다.
 *  ⚠ 서체 **파일**은 여전히 `app/fonts.css`·`fonts-hanja.css` 가 싣는다(Astryx 는 토큰만
 *    세운다) — 그 둘을 지우면 한글이 OS 폴백으로 떨어진다.
 */

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="ko">
      <body>
        <InternationalizationProvider locale="ko-KR" messages={{'ko-KR': koKR}}>
          {/* [OWNER 2026-11-20] **라이트 고정** — 2026-11-04 결정(「라이트 고정 · 다크 없음 ·
            토글 없음」)과 같다. `mode` 를 안 주면 Astryx 기본이 `system` 이라 보는 사람
            OS 설정에 따라 화면이 바뀐다(제출용 제품에서는 그것이 결함이다). */}
        <Theme theme={ravenTheme} mode="light">
          {children}
        </Theme>
        </InternationalizationProvider>
      </body>
    </html>
  )
}
