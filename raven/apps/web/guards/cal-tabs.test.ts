import { describe, expect, it } from 'vitest'

/* 캘린더 두 탭(기재부 · 한국은행)이 **서버에서 터지지 않는다**.
 *
 * ── 왜 이 모양인가 ───────────────────────────────────────────────────────────
 * 새 라우트는 **도는 dev 서버가 집지 않는다**(실측 2026-11-12: 파일이 있고 `tsc` 가
 * 초록인데 `:3177/cal/moef` 가 404 였다 — 윈도에서 새 «디렉터리»의 감시가 안 걸린다).
 * 그런데 [OWNER 상시] **「`:3177` 을 죽이지 않는다」**(`tools/devserver.py` 머리)라서
 * 재시작으로 확인할 수 없다. ⇒ 브라우저 확인은 **오너가 서버를 다시 띄울 때**이고,
 * 그 사이를 이 자가 메운다.
 *
 * 재는 것은 「그려졌나」가 아니라 **「서버 쪽이 던지지 않나」**다. 두 화면의 위험은 거의
 * 전부 `auctionView` 와 그 뒤의 자리계산에 있고(표 내부는 `DataTable` 의 시험이 지킨다),
 * 던지면 Next 가 500 을 주고 **화면이 통째로 빈다**.
 *
 * ⚠ **`renderToStaticMarkup` 을 안 쓴다.** 두 화면이 끌어 쓰는 `DataTable` 은
 *   `'use client'` + Radix 라 DOM 이 없으면 저쪽이 던지고, 그 빨강은 **내 화면의 결함이
 *   아니다.** 남의 결함으로 빨개지는 검사는 다음 사람이 끈다.
 */
describe('캘린더 › 기재부 · 한국은행 — 서버에서 서나', () => {
  for (const [name, mod] of [
    ['기재부', () => import('../app/(shell)/cal/moef/page')],
    ['한국은행', () => import('../app/(shell)/cal/bok/page')],
  ] as const) {
    /*  ★ 15초 — 기본 5초에서 **간헐로 빨갰다**(실측 2026-11-23: 홀로 1,229ms 인데
        90개 파일이 함께 도는 전수 실행에서 4,065ms). 값이 느린 것이 아니라
        (`auctionView` 는 79ms) **이 줄이 부르는 동적 import 의 모듈 변환**이 그렇다.
        문턱만 올린다 — 셈도 화면도 안 고친다. */
    it(`${name} 화면이 요소 트리를 돌려준다 — 던지지 않는다`, { timeout: 15000 }, async () => {
      const page = (await mod()).default
      const tree = await page()
      /*  요소 하나(=`PanelGrid`)가 돌아와야 한다. `null` 이면 화면이 통째로 빈 것이고
          그건 500 과 같은 등급의 결함이다.                                        */
      expect(tree).toBeTruthy()
      expect(typeof tree).toBe('object')
    })

    it(`${name} 화면이 패널 **넷**을 세운다 — 2×2 가 깨지면 빈 칸이 생긴다`, async () => {
      const page = (await mod()).default
      const tree = (await page()) as { props?: { children?: unknown } }
      const kids = tree.props?.children
      expect(Array.isArray(kids), 'PanelGrid 의 자식이 배열이 아니다').toBe(true)
      /*  2×2 — 넷이 아니면 `PanelGrid rows={2}` 의 줄 하나가 반만 차거나 넘친다.
          수를 못 박는 까닭: 이 화면의 **설계가 2×2** 라서다(내용의 수가 아니다).   */
      expect((kids as unknown[]).length).toBe(4)
    })
  }
})
