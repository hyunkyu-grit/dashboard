import { Theme, defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import './astryx.css';

/* 로그인 라우트의 테마 — **이 화면만** Astryx 다(까닭은 `astryx.css` 머리말).
 *
 * ★ `mode="dark"` 인 까닭: 이 앱은 다크다(`src/app/layout.tsx` 의 `colorScheme: 'dark'`,
 *   `themeColor: '#121315'`). 기본값(`system`)으로 두면 보는 사람 OS 설정에 따라 로그인만
 *   밝아지고 그 뒤 화면은 그대로여서 **한 제품이 두 얼굴**이 된다.
 *   ⚠ 로그인 뒤에 뜨는 콘솔(:3179)은 **라이트 고정**이다 — 거기까지 맞추는 것은 이 판의
 *     범위가 아니고 오너 결정이다.
 *
 * ★★★ **면과 강조색을 토큰으로 덮어쓴다** [OWNER 2026-11-24 · D1]. 랜딩과 로그인이 한
 *   면을 쓰고, 그 값은 `globals.css` 한 자리에 있다.
 *   · `defineTheme` 이 받는 공식 통로다(문서의 `'--color-accent': [light, dark]` 예시).
 *     그래서 **루트 레이아웃을 안 건드렸다** — 다른 라우트는 영향이 없다.
 *   · 값을 적지 않고 **`var(--…)` 로 가리킨다.** 이 파일에 hex 를 적으면 팔레트가 두
 *     자리에 살고, `scripts/verify-handover.mjs` 의 「colour lives in one place」가
 *     가리키는 바로 그 사고가 된다. (그 검사는 파일 이름이 `layout.tsx` 면 건너뛰는데,
 *     건너뛴다는 것이 적어도 된다는 뜻은 아니다.)
 *   · `mode="dark"` 로 못 박았으므로 한 값으로 준다 — 라이트 쪽을 적을 자리가 없다.
 *
 * ★ 서체는 **이 앱이 이미 싣는 Paperlogy** 를 쓴다. `--font-paperlogy` 는 뿌리 레이아웃이
 *   `<html>` 에 걸어 둔 자이고, 토큰 안의 `var()` 는 쓰는 자리에서 풀리므로 그대로 받는다.
 *   ⚠ 토큰을 `:root` 에 덮어쓰지 않는다 — 공식 통로는 `extends` 다
 *   (`astryx docs author-a-theme extending-a-theme`). web-astryx 와 같은 길이다.
 */
const STACK =
  'var(--font-paperlogy), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const theme = defineTheme({
  name: 'raven-login',
  extends: neutralTheme,
  tokens: {
    '--font-family-body': STACK,
    '--font-family-heading': STACK,

    //   면 — 바탕은 ground, 카드와 묶음은 tile.
    '--color-background-body': 'var(--ground)',
    '--color-background-surface': 'var(--raised)',
    '--color-background-card': 'var(--raised)',
    '--color-background-popover': 'var(--raised)',
    '--color-background-muted': 'var(--raised)',

    //   잉크 — D1 의 세 단계.
    '--color-text-primary': 'var(--text)',
    '--color-text-secondary': 'var(--body)',

    //   머리카락 — 카드 테두리와 칸 사이의 선.
    '--color-border': 'var(--hairline)',
    '--color-border-emphasized': 'var(--hairline)',

    //   강조 — 「Sign in」 단추의 바탕과 그 위의 글자. 7.17:1.
    '--color-accent': 'var(--accent)',
    '--color-on-accent': 'var(--on-accent)',
    '--color-text-accent': 'var(--accent)',
    '--color-icon-accent': 'var(--accent)',
  },
});

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={theme} mode="dark">
      {children}
    </Theme>
  );
}
