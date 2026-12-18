import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { InternationalizationProvider } from '@astryxdesign/core/i18n'
import koKR from '@astryxdesign/core/locales/ko-KR.json'
import { Theme } from '@astryxdesign/core/theme'
/*  Astryx — **옛 층보다 «먼저»** 싣는다.
 *
 *  까닭: 재건 중에는 화면 57 중 56 이 아직 옛 층(`globals.css`·`.sr-*`)으로 서 있고,
 *  그 56 은 **한 글자도 안 바뀌어야** 한다(축 A). 나중에 싣는 쪽이 같은 선택자에서
 *  이기므로 옛 층을 뒤에 둔다. Astryx 부품은 제 클래스(StyleX)로 서서 영향을 안 받는다.
 *
 *  ⚠ `globals.css` 안에서 `@import` 하지 않는다 — Tailwind v4 는 **입구 CSS 파일 자신을
 *  훑어** 글자를 클래스 후보로 줍는다(그 파일 머리말의 사고 둘). 여기서 싣는 것은
 *  Next 가 번들에 넣을 뿐 Tailwind 의 훑기 대상이 아니다. */
import '@astryxdesign/core/reset.css'
import '@astryxdesign/core/astryx.css'
import { defaultThemeSlug, themes } from '../src/astryx-themes'
import './globals.css'

/* Paperlogy — 자체 호스팅. [OWNER 2026-11-02] Pretendard 에서 갈아탔다.
 *
 * 표에 쓸 수 있는지 먼저 쟀다(`tools/check_font.py`). 셋 다 통과:
 *  · **숫자 글립 폭이 원래 전부 같다**(600/900, 네 중량 모두). Paperlogy 에는 `tnum` 피처가
 *    아예 «없어서» `font-variant-numeric: tabular-nums` 가 무효인데, 숫자가 애초에 고정폭으로
 *    설계돼 있어 결과가 같다. 표에서 열이 안 떤다. ⚠ 이 사실이 깨지면(다른 서체로 갈면)
 *    `.sr-tnum` 이 조용히 아무것도 안 하게 된다 — 그래서 잰 뒤에 들였다.
 *  · 한글 완성형 **11,172자 전부**. 종목명에 무슨 글자가 올지 모르는 제품이라 서브셋을 못 쓴다.
 *  · 방향 글리프 **↗↘ 있음**. 없었다면 한 칸 안에서 폴백 서체로 그려져 베이스라인이 갈린다.
 *
 * 네 중량 합쳐 640KB 로, 앞서 쓰던 Pretendard Variable 한 장(2.0MB)보다 **가볍다.**
 *
 * 옵션은 앞 서체에서 그대로 물려받는다. 전부 실측에서 나온 것이고 취향이 아니다:
 *  · `local()` 을 안 쓴다 → next/font 는 파일만 번들한다. 이 데스크에 설치돼 있지 않은
 *    서체를 `local()` 로 부르면 전부 미스 나고 **조용히 Malgun 으로 렌더된** 전력이 있다.
 *    Malgun 은 중량이 셋뿐이라 550/600/650 이 같은 Bold 로 스냅되고 4단 위계가 2단이 된다.
 *  · `display: 'block'` — swap 이면 폴백으로 한 번 그린 뒤 바뀌면서 **열 폭이 튄다.**
 *  · `adjustFontFallback: false` — Next 가 폴백 메트릭을 끼워 넣으면 잰 열 폭과 달라진다.
 *
 * ⚠ 가변폭이 아니라 **중량 넷짜리 정적 가족**이다. 램프에 없는 중량(예: 650)을 적으면
 * 브라우저가 합성(faux bold)해서 획이 뭉갠다. `--font-weight-*` 밖의 수를 쓰지 않는다.
 */
const paperlogy = localFont({
  src: [
    { path: './fonts/Paperlogy-4Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Paperlogy-5Medium.woff2', weight: '500', style: 'normal' },
    { path: './fonts/Paperlogy-6SemiBold.woff2', weight: '600', style: 'normal' },
    { path: './fonts/Paperlogy-7Bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'block',
  variable: '--font-paperlogy',
  adjustFontFallback: false,
  preload: true,
})

export const metadata: Metadata = {
  title: 'Argus',
  description: '원화 FICC 데스크',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // 데스크 도구라 확대를 막지 않는다 — 막으면 접근성 위반이고, 숫자를 키워 보는 일이 실제로 있다.
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    /* ⬜ **라이트 고정이다. 다크를 켤 방법이 없다.**(2026-11-03 실측)
     *   이 주석은 「다크를 기본으로 둔다 · 테마 토글이 첫 페인트 전에 속성을 바꾼다」였는데
     *   **코드는 `light` 를 못박고 있고 토글은 리포 어디에도 없다** — 주석이 코드보다 낡았다.
     *   그런데 다크 토큰은 `globals.css` 에 한 벌 다 있고 가드도 둘 다 잰다(대비 64짝).
     *   ⇒ **지어는 놨는데 아무도 못 본다.** 켤지 지울지는 오너 결정이다.
     *   `data-scheme` 은 캐논과 가드가 읽는 이름이라 `class="dark"` 를 쓰지 않는다.
     *   `suppressHydrationWarning` 은 토글이 생기면 첫 페인트 전에 속성을 바꾸기 때문에 남겨 둔다.
     *
     * 관례 속성(`data-conv`)은 **없다.** [OWNER 2026-11-02] 「좋은 건 초록, 나쁜 건 빨강」
     * 이후 색이 「올랐나」가 아니라 「좋은가」에 묶였고, 좋은 것은 늘 초록이라 고를 것이
     * 남지 않았다. 어느 쪽이 좋은지는 칸마다 다르므로 `DeltaCell` 의 `good` 이 말한다. */
    <html lang="ko" data-scheme="light" suppressHydrationWarning>
      <body className={paperlogy.variable}>
        {/*  라이트 고정 — [OWNER 2026-11-16] 「Set the Astryx mode to light」.
             테마의 `mode` 다이얼도 `light-only` 다(`themes/argus/argus.settings.json`).
             토큰은 두 벌 다 들고 있어서 Core 가 다른 모드로 그리는 것(토스트·라이트박스)도
             읽힌다 — CLI 가 그렇게 적는다. */}
        {/*  ★★★ **Astryx 의 제 글자도 한국어로.** 안 감싸면 부품이 영어를 내보낸다 —
             실측 2026-11-16: 묶음 머리의 접기 단추가 `Collapse group 국고` 였다.
             값 명세가 그것을 「조작부 이름표가 바뀌었다」로 집었고, 그건 옳다 —
             **화면에 영어가 한 줄 선 것**이다. 카탈로그는 Core 가 들고 온다. */}
        <InternationalizationProvider locale="ko-KR" messages={{ 'ko-KR': koKR }}>
          <Theme theme={themes[defaultThemeSlug]} mode="light">
            {children}
          </Theme>
        </InternationalizationProvider>
      </body>
    </html>
  )
}
