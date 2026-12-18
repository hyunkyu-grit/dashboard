import path from 'node:path'
import withStylexTurbopack from '@stylexswc/nextjs-plugin/turbopack'
import type {NextConfig} from 'next'

/* 자료·셈은 `apps/web` 것을 **그대로** 쓴다(브리프). 그래서 모듈 그래프가 이 앱 밖으로
 * 나간다 ⇒ 추적 뿌리를 리포 뿌리로 올려 둔다. 안 올리면 `next build` 가 앱 밖 파일을
 * 산출물 추적에서 빼고, 그 고장은 **빌드가 아니라 실행 때** 난다.
 *
 * ★ 윈도에서 `new URL('../..', import.meta.url).pathname` 은 `/C:/…` 를 내고
 *   Turbopack 이 **os error 123** 으로 죽는다(실측). 경로는 `node:path` 로 짓는다. */
const config: NextConfig = {
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  /*  ★★★ **재는 자가 `127.0.0.1` 로 들어온다 — 그 문을 열어 둔다** (실측 2026-11-23).
   *
   *  Next 16 은 개발 자원(`/_next/hmr`)에 **다른 오리진을 기본으로 막는다.** 서버는
   *  `localhost` 로 뜨는데 `tools/measure_home.py`·`check_screens.py`·`shots1920.py` 는
   *  **`127.0.0.1`** 로 들어오므로 HMR 소켓이 101 을 못 받고, 그러면 **개발 런타임이
   *  멈춰 화면이 하이드레이트되지 않는다** — 서버 HTML 은 200 이라 자는 전부 초록인데
   *  `RowSnap`(useEffect)이 한 번도 안 돌아 **키 맞추기가 통째로 빠진 화면을 쟀다.**
   *  2026-11-23 에 한 바퀴를 그렇게 버렸다. 「200 OK 로 조용한 고장」의 한 종류다.
   *  ⚠ 자 쪽 주소를 고치는 길도 있지만 자가 셋이고 앞으로 더 는다 ⇒ **문을 연다**(개발 전용). */
  allowedDevOrigins: ['127.0.0.1'],
  /* 보안 권고로 16.4.3 → 16.4.6 을 올리면서 `next upgrade` 가 켜라고 한 자리다
     (2026-11-17). 올린 판이 **보안 때문**이었다는 것을 코드가 들고 있는다. */
  /*  ★★★ **테마가 구글에서 서체를 받던 것을 끊는다** — [OWNER 2026-11-23].
   *
   *  `@astryxdesign/theme-neutral/fonts.css` 는 한 줄짜리
   *  `@import url('https://fonts.googleapis.com/css2?family=Figtree:…')` 다.
   *  [OWNER 2026-11-04] 「구글 폰트 안 쓴다」와 어긋나고, **원격 없는 사내 도구**에서
   *  첫 그림이 바깥 요청을 기다리게 한다(`@import` 는 렌더를 막는다).
   *  영문은 이미 `app/fonts.css` 가 자급하므로 그 얼굴은 **한 번도 안 쓰인다.**
   *
   *  ★ 들여오는 자리는 생성 파일 `astryx-themes.ts` 이고 「do not edit manually」다 ⇒
   *    **별칭으로** 돌린다. 손으로 고치면 다음 `astryx theme add` 가 되돌리는데,
   *    별칭은 다시 생성해도 살아 있다. (그 명령에 서체를 빼는 플래그는 **없다** — 확인했다.)
   *  ⚠ 지키는 자가 있다 — `tools/check_screens.py` 가 화면 전수에서 `fonts.googleapis.com`
   *    / `fonts.gstatic.com` 요청을 세고 **하나라도 있으면 실패**한다. */
  turbopack: {
    resolveAlias: {
      '@astryxdesign/theme-neutral/fonts.css': './app/fonts-noop.css',
    },
  },
  experimental: {agentUpgrade: 'security'},
}

/*  StyleX 컴파일러 — [OWNER 2026-11-17] 「일단 컴파일러 들여오기」.
    템플릿 몇은 제 배치를 `stylex.create()` 로 적는데, 컴파일러가 없으면 그 자리가
    **실행 때** 죽는다(`Unexpected stylex.create call at runtime`). CSS 를 뽑는 일은
    터보팩에서 PostCSS 가 한다 — `postcss.config.js` 의 머리말 참조. */
export default withStylexTurbopack({
  rsOptions: {dev: process.env.NODE_ENV === 'development'},
})(config)
