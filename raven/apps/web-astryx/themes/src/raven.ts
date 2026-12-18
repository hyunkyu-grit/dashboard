import {defineTheme} from '@astryxdesign/core/theme'
import {neutralTheme} from '@astryxdesign/theme-neutral/built'

/* **Raven 테마 — 미리 지은 판** [OWNER 2026-12-02 PART 6].
 *
 * ── 무엇을 고치나 ───────────────────────────────────────────────────────────
 * 앞 판은 `app/layout.tsx` 가 **런타임에** `defineTheme(...)` 을 불렀고, Astryx 가 그때마다
 * 콘솔에 적었다:
 *     Theme: "raven" is using runtime style injection. For better performance,
 *     use the pre-built theme: import {ravenTheme} from '@astryxdesign/theme-raven/built';
 * 실측 2026-12-02: **라우트 53개에 53개**(한 길에 하나). 그 경고가 콘솔의 유일한 경고라
 * 진짜 경고가 생겨도 **그 틈에 묻힌다** — 이 리포가 `TintCell` 에서 한 번 겪은 그 모양이다.
 *
 * ── 왜 토큰이 둘뿐인가 ──────────────────────────────────────────────────────
 * 이 테마가 바꾸는 것은 **글자 집안 하나**다. Astryx 기본 묶음에 **한글 집안이 없어서**
 * 모든 한글이 OS 폴백(Malgun Gothic)으로 그려지고 있었다 [OWNER 2026-11-23] —
 * 까닭과 실측은 `app/fonts.css` 머리말. 색·치수·모서리는 **neutral 그대로**다.
 *
 * ★ 한자는 Paperlogy **뒤**다 — 한글은 Paperlogy 가, 한자는 Noto 가 받는다. KR 을 SC 보다
 *   앞에 둔다(한국 한자 모양이 먼저). 둘 다 `unicode-range` 로 갈라져 있어 **글자마다**
 *   알맞은 조각만 내려온다.
 * ⚠ Astryx 는 **서체 파일을 안 싣는다** — 토큰만 세운다. `@font-face` 는 그대로
 *   `app/fonts.css`·`app/fonts-hanja.css` 가 진다(이 파일이 그 자리를 안 가져간다).
 *
 * ── 고치는 법 ───────────────────────────────────────────────────────────────
 *     pnpm exec astryx theme build ./themes/src/raven.ts --out ./themes/raven.css
 * 가 `themes/` 에 `raven.css`·`raven.js`·`raven.d.ts` 를 짓는다. `app/layout.tsx` 는
 * **지은 것**을 들여온다.
 * ⚠⚠ 소스가 `themes/src/` 에 있는 까닭: 산출 이름이 **테마 이름**이라 소스를 같은 자리에
 *   두면 `import … from '../themes/raven'` 이 **`.ts`(소스)** 로 풀린다 — 그러면
 *   `defineTheme` 이 다시 런타임에 돌고 **경고가 그대로다**(실측: 고친 줄 알았는데
 *   53 → 53 이었다). ⚠ 이 파일을 고치면 **다시 지어야** 한다 — 안 지으면 소스와 산출이 갈리고,
 * `astryx theme build --check` 가 그것을 센다.
 */
export const ravenTheme = defineTheme({
  name: 'raven',
  extends: neutralTheme,
  tokens: {
    '--font-family-body':
      'Figtree, Paperlogy, "Noto Sans KR", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    '--font-family-heading':
      'Figtree, Paperlogy, "Noto Sans KR", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
})
