/* StyleX 의 CSS 를 **여기서 뽑는다.**
 *
 * [OWNER 2026-11-17] 「일단 컴파일러 들여오기」 — 템플릿 몇은 제 배치를 `stylex.create()`
 * 로 적는다(`filterable-table` 따위). 컴파일러가 없으면 그 템플릿은 **실행 때**
 * `Unexpected stylex.create call at runtime` 로 죽는다.
 *
 * ⚠ 터보팩은 webpack 플러그인을 안 받는다 ⇒ 로더는 **변환만** 하고 CSS 는 못 뽑는다.
 *   그래서 뽑는 일은 이 PostCSS 플러그인이 한다(플러그인 README 의 그 지시).
 * ⚠ 컴파일러를 **우리 소스에만** 겨눈다 — `node_modules/@astryxdesign` 은 **절대** 아니다.
 *   Astryx 의 스타일은 미리 지어진 `astryx.css` 에서 오고, 거기를 다시 컴파일하면
 *   같은 규칙이 두 벌이 된다(문서의 「Keep astryx.css」).
 */
module.exports = {
  plugins: {
    '@stylexswc/postcss-plugin': {
      //   우리 소스만. 경로는 PostCSS 가 도는 자리(앱 뿌리) 기준이다.
      include: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
      rsOptions: {
        dev: process.env.NODE_ENV === 'development',
      },
    },
    autoprefixer: {},
  },
}
