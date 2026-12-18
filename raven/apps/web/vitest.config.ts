import path from 'node:path'
import { defineConfig } from 'vitest/config'

/* 가드는 대부분 **소스 텍스트**를 읽는다. 「그려 봐야 아는 것」(16px SVG·반투명 틴트·
 * 배율)은 가드가 못 보고 measure 하네스 몫이다 — 둘을 섞으면 어느 쪽도 제대로 못 한다.
 *
 * ★ **기본은 `node` 지만 예외가 하나 생겼다 — 2026-11-09.** ECharts 를 떼고 visx 로 옮기면서
 *   그림이 **React 트리**가 됐다. `renderToStaticMarkup` 이 SVG 를 글자로 돌려주므로 배치
 *   엔진 없이 **칸 수·색·축 글자·격자를 DOM 으로 셀 수 있다**(`guards/chart-dom.test.ts`).
 *   그 파일 하나가 머리의 `// @vitest-environment jsdom` 으로 제 환경을 고르고, 나머지는
 *   그대로 node 다. ⚠ 앞 판의 이 주석은 「jsdom 도 쓰지 않는다」였고 그 날 낡았다. */
export default defineConfig({
  test: {
    environment: 'node',
    /* ★★★ **기본 5000ms 는 이 기계에 너무 빡빡하다** [OWNER 2026-12-09].
     *   가드는 대부분 소스를 읽어 정규식으로 맞추는 **동기 작업**이라 혼자 돌면 한 건에
     *   1초 안팎인데, 2,007개를 같이 돌리면 전환·적재가 겹쳐 5000ms 를 스친다. 2026-12-08
     *   저녁부터 **아홉 번** 빨개졌고 파일이 옮겨 다녔다 — `curve-section` 일곱 번
     *   (5067·5121·5171·5299·5639·5867·6039ms), 그 파일만 깁자 바로 `curve-koyfin`
     *   (혼자 돌면 13개 6.2초)으로 넘어갔다. ⇒ 파일마다 깁지 않고 **규칙 하나**로 간다.
     *   ⚠ **단언은 하나도 안 바꾼다** — 느린 기계에서 안 흔들리게 할 뿐이고, 진짜로 멈춘
     *     시험은 여전히 15초에 걸린다. 「느려서 빨갛다」와 「틀려서 빨갛다」를 가르는 수다. */
    testTimeout: 15_000,
    /* `components/` 가 더해진 까닭 — 차트 규약(`components/charts/theme.ts`)은 순수 함수라
     * 노드에서 잴 수 있고, 계열색 관문(ΔE·대비)은 **값이 바뀔 때 빨개져야** 한다.
     * 2026-11-03 에 계열색 다섯이 조용히 사라진 적이 있어 그 자리를 검사로 덮었다. */
    include: ['guards/**/*.test.ts', 'lib/**/*.test.ts', 'components/**/*.test.ts'],
    /* 홈의 스크롤·정렬 자는 **`pnpm verify` 에서만** 돈다(dev 서버가 필요하다) —
     * `tools/gate.py` 가 `ARGUS_HOME_GUARD=1` 로 켠다. 조용히 건너뛰는 게 아니라
     * **다른 자리에서 반드시 돈다**: 게이트에서 보고서가 없거나 묵으면 그대로 빨갛다. */
    exclude: process.env.ARGUS_HOME_GUARD ? [] : ['guards/home-no-hscroll.test.ts'],
    reporters: ['default'],
  },
  resolve: {
    /*  새 앱의 별칭을 **같이** 푼다 — 가드가 `web-astryx` 의 조각을 들여오고(키트 검사),
     *  그 조각은 `@/src/ui/*` 를 **제 앱의** `src/ui/*` 로 읽는다(그쪽 tsconfig paths).
     *  ⚠ 순서가 중요하다: `@/src/ui` 가 `@` 보다 **먼저** 와야 한다(앞선 것이 이긴다).
     *    2026-11-20 에 이 줄이 없어 `astryx-kit` 가 통째로 못 떴다(시험 12개가 조용히 사라졌다). */
    alias: [
      { find: '@/src/ui', replacement: path.resolve(import.meta.dirname, '../web-astryx/src/ui') },
      { find: '@/src/lib', replacement: path.resolve(import.meta.dirname, '../web-astryx/src/lib') },
      { find: '@', replacement: path.resolve(import.meta.dirname) },
    ],
  },
})
