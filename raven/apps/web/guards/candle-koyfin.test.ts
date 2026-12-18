import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/**
 * 캔들이 **코이핀 자리로 되돌아가는 것**과 **한 번 졌던 기본값으로 되돌아가는 것**을 막는다.
 *
 * ── ① 코이핀 자리 (2026-11-09 오전) ──────────────────────────────────────────
 * [OWNER] 「그래프 너무 밤티인데」. 재 보니 **오너가 2026-11-04 에 F12 로 이미 센 차이를
 * 그대로 다시 지었다** — 첫 판 캔들이 `span={1}` · 약 250px 라
 * `guards/curve-koyfin.test.ts` 머리의 그 **35%** 였다(저쪽은 57% · 캔버스 435px).
 *
 * ── ② 한 번 뺐던 라이브러리 (2026-11-09 오후) ────────────────────────────────
 * [OWNER] 「차팅은 앞으로 Chart by TradingView 로 고정」 ⇒ `lightweight-charts` 로 옮겼다.
 * 그런데 이 리포는 2026-11-03 에 **그 라이브러리를 뺀 적이 있고**, 까닭이 「투박해서」가
 * 아니라 **기본값과 싸워서**였다. 규약(`rules/frontend.md` §그림 ⛔)이 그 넷을 적어 뒀고
 * 부품이 하나씩 껐다 — **이 가드가 그 넷이 다시 켜지는 것을 막는다.**
 *
 * ⚠ 재는 것은 「되돌아가지 않았다」까지다. 「코이핀과 같다」는 그려 봐야 알고
 *   `app/mock/home`(자가 측정)과 `tools/check_routes.py --layout` 몫이다.
 */

const CANDLES = 'components/charts/Candles.tsx'
/* ⚠ **캔들이 `scan/ta` → `scan/bars` 로 이사했다 — 2026-11-09.** [OWNER] 「창에서 스크롤하는거
   싫은데 … 탭에 양을 늘리면 그만임」으로 `scan/ta` 가 1,107px 넘치던 것을 둘로 갈랐다:
   전폭 캔들 패널 둘과 지표 30종 표가 한 뷰포트에 안 들어간다.
   ★ 이 가드가 과녁을 **놓치지 않았다** — 길을 안 고쳤더니 「전폭이 아니다」로 빨개져서
     이사를 알렸다. 길이 틀렸을 때 **조용히 통과하지 않는** 가드의 모양이다
     (`src()` 가 파일을 못 찾으면 거기서 먼저 죽는다). */
/*  ★ 2026-11-12 [OWNER §0 ③] 탐색 10 → 4 — 일봉은 Rule Test 탭의 안쪽 보기(`scan/ta/_Bars.tsx`)가
    됐다. 옛 `scan/bars/page.tsx` 는 307 뿐이라 거기엔 캔들이 없다. */
const SCAN_BARS = 'app/(shell)/scan/ta/_Bars.tsx'

function src(rel: string): string {
  const f = sources(['.tsx']).find((s) => s.rel === rel)
  expect(f, `${rel} 를 못 찾음 — 파일이 옮겨졌으면 이 가드가 **조용히 빈다**`).toBeTruthy()
  return (f as { code: string }).code
}

describe('캔들 — 코이핀 자리', () => {
  it('그림이 전폭이다 — `span={1}` 로 되돌아가면 빨개진다', () => {
    const code = src(SCAN_BARS)
    const block = /(<Panel[^>]*?-candle[\s\S]*?>)/.exec(code)?.[1] ?? code
    expect(block, '캔들 패널이 전폭이 아니다 — 1/3 폭이 오너가 센 35% 였다').toMatch(
      /span="full"/,
    )
  })

  it('높이를 수로 박지 않는다 — 상자가 준다', () => {
    const code = src(CANDLES)
    /* LWC 는 `autoSize` 가 상자를 따라간다. 수를 박으면 뷰포트마다 바닥이 비거나 잘린다
       (「밑에 비어서도 안 되고 창을 굴려서도 안 된다」[OWNER 2026-11-04]). */
    expect(code, 'autoSize 가 꺼졌다 — 상자가 높이를 못 준다').toMatch(/autoSize:\s*true/)
    expect(code, '높이를 px 로 박았다').not.toMatch(/height:\s*\d+/)
  })
})

describe('캔들 — 한 번 졌던 기본값 넷', () => {
  it('① 축 눈금의 수를 **우리 서식기**가 짓는다', () => {
    /* 긴 단위를 축 꼬리로 붙이니 눈금이 폭 160px 를 먹던 자리. 단위는 축에 안 붙인다. */
    const code = src(CANDLES)
    expect(code, 'priceFormatter 가 없다 — 라이브러리 기본 서식으로 돌아갔다').toMatch(
      /priceFormatter:/,
    )
    expect(code, '우리 서식기(lib/format)를 안 지난다').toMatch(/level\(/)
  })

  it('② x축 눈금 글자를 **로캘에 안 맡긴다**', () => {
    /* 한국어 로캘이 `일/2026년/3월/11` 로 섞어 내던 자리. */
    expect(src(CANDLES), 'tickMarkFormatter 가 없다').toMatch(/tickMarkFormatter:/)
  })

  it('③ 양 끝 라벨이 잘리지 않게 끝을 고정한다', () => {
    const code = src(CANDLES)
    expect(code).toMatch(/fixLeftEdge:\s*true/)
    expect(code).toMatch(/fixRightEdge:\s*true/)
  })

  it('④ 격자 잉크를 **토큰에서** 주고 ECharts 쪽과 맞춘다', () => {
    /* 가로 격자가 거의 안 보이던 자리. `GRID_INK` 는 코이핀 19.0/255 를 재서 정한 값이다. */
    const code = src(CANDLES)
    /* ★ 2026-11-09 — 색 섞는 셈을 `theme.ts::gridInk` **한 벌**로 옮겼다(부품마다 베껴
       두면 어느 날 한쪽만 고쳐진다). 이름이 바뀌었을 뿐 지키는 사실은 같다. */
    expect(code, '격자 색이 토큰에서 오지 않는다').toMatch(/gridInk\(t\)/)
  })
})

describe('캔들 — 색은 좋/나쁨 축이다', () => {
  it('TradingView 기본색을 베끼지 않는다 — 토큰만 쓴다', () => {
    /* ⛔ `rules/frontend.md` 「상승 초록/하락 빨강(우리는 좋/나쁨 축)은 안 가져온다」.
       오른 봉이 초록인 까닭은 **가격이 오르면 금리가 내려 우리에게 좋기** 때문이다. */
    const code = src(CANDLES)
    /* 주석은 걷고 본다 — 금지색을 «설명한» 글이 걸리면 다음 사람이 설명을 지운다
       (이 코퍼스에서 실제로 난 사고). 검사는 «사용의 모양»을 집는다. */
    const live = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    expect(live, '캔들이 색을 hex 로 박았다').not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    for (const k of ['upColor', 'downColor', 'borderUpColor', 'wickUpColor']) {
      expect(live, `${k} 가 토큰이 아니다`).toMatch(new RegExp(`${k}:\\s*t\\.(good|bad)`))
    }
  })

  it('가드가 **울 수 있나** — 심은 결함 하나', () => {
    const code = src(CANDLES)
    const live = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const planted = live.replace('upColor: t.good', 'upColor: #26a69a')
    expect(planted, '주석 걷기가 코드까지 걷었다 — 가드가 못 운다').toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })
})
