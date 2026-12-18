# -*- coding: utf-8 -*-
"""**한 제품으로 읽히나** — 탭마다 글자 크기·굵기·틈·머리 높이·왼쪽 선·색·수 꼴을 센다.

    python tools/check_consistency.py                       # 전 화면 (묶는 창 첫째)
    python tools/check_consistency.py --only curve cal
    python tools/check_consistency.py --json ../../raven/reports/consistency.json
    python tools/check_consistency.py --fail arrows         # 그 팔에 걸리면 rc 1
    python tools/check_consistency.py --plant               # 심은 결함을 **값으로** 찾나

왜 생겼나 (2026-12-09 디자인 감사)
────────────────────────────────────────────────────────────────────────────────
[OWNER 2026-12-09] 「탭마다 **세어서** 보고한다 — 서로 다른 틈 값 · 글자 크기 · 굵기 ·
패널 머리 높이 · 왼쪽 정렬선 · 팔레트 밖 색 · 수 꼴.」 눈으로 보면 스무 번째 화면에서
놓치고, 놓친 자리가 「기계가 만든 것 같다」로 읽힌다.

★★★ **그린 쪽을 잰다.** 소스의 상수가 아니라 `getComputedStyle` 이다 —
  `.claude/rules/raven-ui.md` 「**상수를 재는 것은 재는 것이 아니다**」(2026-12-08 에 감사
  항목 둘이 그래서 죽었다: 열 합 750 인데 그려진 표는 1036).

★★★ **재는 것과 떨어뜨리는 것을 가른다.** 오너가 **수로** 정한 둘만 문다:
  ⒜ **글자 크기 램프** — 9/10/11/12/13/14/15/16/24/32 [OWNER 2026-11-04, 같은 날 정정]
     「the spec body is correct (title 15/700, body 13, ramp + 13 and 15)」.
  ⒝ **팔레트 밖 색** — [OWNER 2026-11-04] 「keep light-fixed, **no new hex**」.
     팔레트는 **글로 적지 않는다**. 깔린 테마(`themes/raven.css`)의 `--color-*` 를
     브라우저에서 **풀어서** 모은다 ⇒ 테마를 바꾸면 자가 따라온다(두 번째 진실이 없다).
  나머지 다섯(틈 값 · 굵기 · 머리 높이 · 왼쪽 선 · 수 꼴)은 **수만 적는다** — 오너가 정한
  문턱이 없고, 이 리포에서 자는 문턱이 **수가 된 날** 물기 시작한다(`check_gap` 이
  [OWNER 2026-12-08] 의 200px 로 그랬다). 내가 문턱을 지어내면 그것이 조용한 결정이다.

⚠ 방향색 초록·빨강은 팔레트의 예외가 **아니다** — 이 앱에서는 `--color-text-success`/
  `-error` 라는 **테마 토큰**이다(`src/ui/finance/semantics.ts`). 그래서 따로 봐주지 않는다.
  봐줄 자리가 생기면 그것은 토큰을 안 지난 색이고, 그것이 바로 이 자가 찾는 것이다.
"""
from __future__ import annotations

import argparse
import collections
import json
import pathlib
import sys

from playwright.sync_api import TimeoutError as PwTimeout
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from check_screens import routes  # noqa: E402

sys.path.insert(0, str(HERE.parents[2] / 'tools'))
import target  # noqa: E402
import gate_session  # noqa: E402,F401

#   램프 — [OWNER 2026-11-04]. 한 자리에만 적는다.
RAMP = (9, 10, 11, 12, 13, 14, 15, 16, 24, 32)
#   토큰이 `clamp()`/`rem` 로 풀리면 13 이 12.992 로 선다 — 반올림해서 램프에 댄다.
#   0.5px 보다 크게 벗어난 것만 「램프 밖」이다(소수점 셋째 자리의 떨림은 결함이 아니다).
RAMP_EPS = 0.5

#   ★★★ 팔레트가 **덜 풀린 채로** 재면 멀쩡한 토큰이 「팔레트 밖」으로 선다.
#     실측 2026-12-09: 전수에서 색 15개가 그렇게 섰고 **전부 테마 토큰**이었다
#     (`--color-text-secondary` · `-background-body` · `-text-success` …). 같은 화면을
#     두 번 재면 **98개와 115개**가 나온다 — 적재 시점에 달렸다.
#   ⇒ 둘로 막는다: ⒜ 팔레트는 **한 번** 풀어 모든 화면이 그것을 쓴다 ·
#     ⒝ **파수 토큰**이 다 풀릴 때까지 다시 묻고 **합집합**을 쓴다. 수(바닥)로 막으면
#     그 수가 또 하나의 지어낸 문턱이다 — 파수는 「테마가 깔렸나」를 직접 묻는다.
PALETTE_TRIES = 6
#   이 여섯이 풀리면 테마 CSS 가 붙은 것이다. 값은 안 적는다(테마가 정한다) — 이름만.
SENTINELS = ('--color-text-primary', '--color-text-secondary', '--color-background-card',
             '--color-accent', '--color-text-success', '--color-text-error')

#   ★★★ **심은 결함** — 「초록은 아무것도 증명하지 않는다」(CLAUDE.md §5 ·
#     `.claude/rules/backend.md` 「새 검사는 **심은 결함에 빨개지는지 먼저** 본다」).
#     첫 판은 이것을 소스에 손으로 심었는데 `scripts/astryx-check.mjs` 가 **막았다**
#     (raw-hex · raw-px · inline-style 넷) — 그 자가 **소스**를 이미 지키고 있다는 증거다.
#     이 자가 지키는 것은 **그려진 쪽**이므로 심기도 그려진 쪽에 한다: 판 하나에 램프 밖
#     글자(17px) · 팔레트 밖 색 · 화살표 아이콘을 **런타임에** 꽂는다. 소스는 안 건드린다.
#   심는 값 — **이 수와 이 색이 결과에 그대로 나와야** 심기가 증명된다.
PLANT_PX = 17.0
PLANT_RGB = 'rgb(179, 106, 226)'
PLANT_JS = """
() => {
  const p = document.querySelector('.sr-panel, [data-panel]')
  if (!p) return 0
  const s = document.createElement('span')
  s.textContent = 'PLANT'
  s.style.fontSize = '17px'
  s.style.color = 'rgb(179, 106, 226)'
  p.appendChild(s)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'lucide lucide-arrow-up')
  p.appendChild(svg)
  return 1
}
"""

#   파수 토큰이 다 풀리나 — 「테마 CSS 가 붙었나」를 직접 묻는다.
SENTINEL_JS = """
(names) => {
  const probe = document.createElement('span')
  probe.style.position = 'absolute'
  probe.style.opacity = '0'
  document.body.appendChild(probe)
  const out = {}
  for (const n of names) {
    probe.style.color = ''
    probe.style.color = `var(${n})`
    out[n] = getComputedStyle(probe).color
  }
  probe.remove()
  return out
}
"""

JS = r"""
(given) => {
  //   ── 팔레트: 깔린 테마가 실제로 들고 있는 `--color-*` 를 **풀어서** 모은다.
  //      목록을 손으로 적지 않는다 — 테마가 정본이다.
  const probe = document.createElement('span')
  //   ⚠ `display:none` 으로 두지 마라 — `light-dark()` 는 쓰이는 자리의 `color-scheme` 으로
  //     풀리고, 토막난 원소에서는 날 글자가 그대로 돌아온다(실측 2026-12-09: 팔레트 안의
  //     검정·흰색·회색 넷이 「팔레트 밖」으로 섰다). 문서 안에 세우고 안 보이게만 한다.
  probe.style.position = 'absolute'
  probe.style.opacity = '0'
  probe.style.pointerEvents = 'none'
  document.body.appendChild(probe)
  const palette = new Set()
  const names = []
  //   ★★★ **규칙은 겹쳐 있다** — `@layer`/`@media`/`@supports` 안에 또 규칙이 산다
  //     (실측 2026-12-09: 겹친 묶음 3,141개 · 한 겹만 보면 `--color-*` 를 **하나도** 못 찾고
  //     그러면 「팔레트 밖 색 0」이라는 거짓 초록이 선다). 그래서 **내려가며** 훑는다.
  const walk = (rules) => {
    for (const rule of rules || []) {
      if (rule.cssRules) walk(rule.cssRules)
      if (!rule.style) continue
      //   `for..of` 로 돌면 브라우저에 따라 undefined 가 섞인다 — `item(i)` 가 규약이다.
      for (let i = 0; i < rule.style.length; i++) {
        const prop = rule.style.item(i)
        if (prop && (prop.startsWith('--color-') || prop.startsWith('--sr-'))) names.push(prop)
      }
    }
  }
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch (e) { continue }
    walk(rules)
  }
  //   ★ 토큰은 **`var()` 로** 푼다 — 날 글자(`light-dark(#000,#fff)`)를 복사해 넣으면
  //     그 자리의 `color-scheme` 이 없어 안 풀린다(실측 2026-12-09: 팔레트가 통째로 비었다).
  //     `var()` 는 상속 사슬 안에서 풀리므로 깔린 테마가 그대로 돌아온다.
  for (const n of new Set(names)) {
    for (const prop of ['color', 'backgroundColor']) {
      probe.style[prop] = ''
      probe.style[prop] = `var(${n})`
      const v = getComputedStyle(probe)[prop]
      if (v && v !== 'rgba(0, 0, 0, 0)') palette.add(v)
    }
  }
  probe.remove()
  //   한 번 푼 팔레트를 받았으면 그것이 정본이다 — 화면마다 다시 풀면 느린 적재가
  //   거짓 결함을 만든다(위 `PALETTE_TRIES` 머리말).
  if (given && given.length) { palette.clear(); for (const v of given) palette.add(v) }

  //   ★ 색은 **글자로 대지 않는다** — 같은 토큰이 `rgba(0,0,0,0.06)` 과
  //     `rgba(0,0,0,0.0588235)` 로 갈려 직렬화만 다른 둘이 「팔레트 밖」으로 선다
  //     (실측 2026-12-09: `--color-neutral`). 수로 풀어 **알파에 여유**를 둔다.
  const rgbOf = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s || '')
    if (!m) return null
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number)
    if (p.length < 3 || p.slice(0, 3).some(Number.isNaN)) return null
    return [p[0], p[1], p[2], p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1]
  }
  const paletteRgb = [...palette].map(rgbOf).filter(Boolean)
  const inPalette = (s) => {
    const c = rgbOf(s)
    if (!c) return true   // 못 읽은 꼴은 결함으로 세지 않는다 (아래 `TRANSPARENT` 와 같은 뜻)
    return paletteRgb.some((q) =>
      q[0] === c[0] && q[1] === c[1] && q[2] === c[2] && Math.abs(q[3] - c[3]) < 0.01)
  }

  const TRANSPARENT = new Set(['rgba(0, 0, 0, 0)', 'transparent'])
  /*  ★★★ **`[data-panel-id]` 로 집지 않는다.** `Panel.tsx` 는 `id` 를 **안 주면** 그 속성을
      아예 안 단다(React 가 undefined 를 지운다) — 실측 2026-12-09 `curve/credit`:
      그려진 판 셋 중 `data-panel-id` 를 단 것은 **하나**였다. 늘 서 있는 손잡이는
      `className="sr-panel"` 과 `data-panel` 이다. 이름은 `data-panel-id` → 제목 순으로 떨어진다.
      ⚠ 같은 눈먼 자리가 `tools/check_gap.py` 에도 있다(빈자리 200px 관문) — 이 세션의 항목. */
  const panels = [...document.querySelectorAll('.sr-panel, [data-panel]')]
  const out = {
    palette: [...palette],
    fonts: {},        // "13px|700" -> count
    sizes: {},        // "13" -> count
    weights: {},      // "700" -> count
    offPalette: [],   // {panel, prop, value, sample}
    headHeights: {},  // "40" -> count
    gaps: {},         // "8" -> count  (gap / column-gap / row-gap / padding)
    leftLines: {},    // route-level: "24" -> count of panels whose ink starts there
    numberShapes: {}, // "-#,##0.0" -> count
    arrows: [],       // {panel, text} — 화살표 글리프 (§3 「화살표 없음」)
    decimals: [],     // {panel, col, text, dec, want} — bp 한 자리 · 금리 셋 (§3)
    panels: [],
  }
  const bump = (o, k) => { o[k] = (o[k] || 0) + 1 }

  //   수 꼴 — 자릿수 구분 · 소수 자리 · 부호 · 꼬리 단위. 값이 아니라 **모양**을 센다.
  const NUMRE = /^([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(%|bp|원|억원|만원|조원)?$/
  const shapeOf = (t) => {
    const m = NUMRE.exec(t)
    if (!m) return null
    const sign = m[1] === '+' ? '+' : m[1] === '-' ? '-' : ''
    const grouped = m[2].includes(',')
    const dec = m[3] ? m[3].length : 0
    return `${sign}${grouped ? '#,##0' : '0'}${dec ? '.' + '0'.repeat(dec) : ''}${m[4] || ''}`
  }

  /*  ── §3 「한 줄 · **화살표 없음**」이 겨누는 **바로 그 글리프**를 집는다.
      실측 2026-12-09: `ChgCell` 의 비-`split` 가지가 `<Icon icon='arrowUp'|'arrowDown'>`
      을 그리고, DOM 에서 그것은 `<svg class="lucide lucide-arrow-down">` 이다.
      ⚠ **글자 화살표를 세지 않는다.** 첫 판은 글자에서 `→` 를 찾아 88개를 집었는데
        그중 대부분이 「매수 → 매도」 같은 **전이 표기**와 기사 본문이었다 — 규칙이
        말하는 「변화 칸의 화살표」가 아니다. 규칙의 과녁은 이 아이콘이다. */
  const arrowIcons = [...document.querySelectorAll(
    'svg[class*="lucide-arrow-up"], svg[class*="lucide-arrow-down"]')]
  //   그 칸이 선 **열 머리**를 찾는다 — 단위는 열 머리에 있다(§3, 2026-11-30 S3).
  const headOf = (el) => {
    const td = el.closest('td, th')
    if (!td) return null
    const tr = td.closest('tr')
    const table = td.closest('table')
    if (!tr || !table) return null
    const i = [...tr.children].indexOf(td)
    const hr = table.querySelector('thead tr') || table.querySelector('tr')
    if (!hr || hr === tr) return null
    const h = hr.children[i]
    return h ? (h.textContent || '').trim() : null
  }

  const leftEdges = new Set()
  for (const p of panels) {
    const pid = (p.getAttribute('data-panel-id') || '').slice(0, 40)
    const head = p.querySelector('[data-panel-head]')
    if (head) {
      const h = Math.round(head.getBoundingClientRect().height)
      if (h > 0) bump(out.headHeights, String(h))
    }
    const pbox = p.getBoundingClientRect()
    if (pbox.width < 40 || pbox.height < 40) continue

    let panelLeft = Infinity
    for (const el of p.querySelectorAll('*')) {
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const box = el.getBoundingClientRect()
      if (box.width <= 0 || box.height <= 0) continue

      //   틈 — 부품이 실제로 그린 간격. 0 은 안 센다(대부분의 원소가 0 이다).
      for (const prop of ['columnGap', 'rowGap', 'paddingLeft', 'paddingTop']) {
        const v = parseFloat(cs[prop])
        if (v > 0) bump(out.gaps, String(Math.round(v)))
      }

      //   색 — 글자색·바탕·테두리가 팔레트에 있나. 투명과 상속된 기본은 넘긴다.
      for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
        const v = cs[prop]
        if (!v || TRANSPARENT.has(v)) continue
        if (prop === 'borderTopColor' && parseFloat(cs.borderTopWidth) === 0) continue
        if (!inPalette(v)) {
          out.offPalette.push({
            panel: pid, prop, value: v,
            sample: (el.textContent || '').trim().slice(0, 24),
            tag: el.tagName.toLowerCase(),
          })
        }
      }

      //   잎(글자를 든 자식 없는 원소)만 글자·수·왼쪽선을 센다.
      if (el.children.length > 0) continue
      const txt = (el.textContent || '').trim()
      if (!txt) continue
      const px = Math.round(parseFloat(cs.fontSize) * 100) / 100
      const w = cs.fontWeight
      bump(out.sizes, String(px))
      bump(out.weights, String(w))
      bump(out.fonts, `${px}px|${w}`)
      const sh = shapeOf(txt)
      if (sh) bump(out.numberShapes, sh)
      //   소수 자리 — 열 머리가 단위를 말할 때만 묻는다. 머리가 없으면 **안 센다**
      //   (못 잰 것을 통과로 내리지 않게, 아래 `noHead` 로 따로 적는다).
      const m = NUMRE.exec(txt)
      if (m) {
        const col = headOf(el)
        const dec = m[3] ? m[3].length : 0
        if (col != null) {
          const unit = m[4] || ''
          const isBp = /\bbp\b/i.test(col) || unit === 'bp'
          const isPct = (/%/.test(col) || unit === '%') && !isBp
          if (isBp && dec > 1) out.decimals.push({panel: pid, col, text: txt, dec, want: 1})
          if (isPct && dec > 3) out.decimals.push({panel: pid, col, text: txt, dec, want: 3})
        }
      }
      if (box.left < panelLeft) panelLeft = box.left
    }
    if (panelLeft < Infinity) {
      const x = Math.round(panelLeft)
      leftEdges.add(x)
      out.panels.push({panel: pid, left: x,
                       w: Math.round(pbox.width), h: Math.round(pbox.height)})
    }
  }
  for (const x of leftEdges) bump(out.leftLines, String(x))
  /*  화살표는 판마다 세어 **어느 판이 들고 있나**를 적는다(고칠 자리가 거기다).
      ★★★ **판 «안»의 것만 센다** [2026-12-09 — 전수가 잡았다]. 규칙 §3 이 말하는 것은
        **변화 칸**의 글리프이고, 판 밖의 화살표는 **조작부**다 — 실측: `huginn` 이 1 을
        냈는데 그 화면은 판이 **0개**이고 그 아이콘은 입력창의 보내기 단추였다.
        그것을 세면 「고쳐도 0 이 안 되는 빨강」이 되어 관문이 영영 못 닫힌다.
      ⚠ 좁히는 것이지 **봐주는 것이 아니다** — 자료가 서는 자리는 전부 판 안이다. */
  for (const s of arrowIcons) {
    const p = s.closest('.sr-panel, [data-panel]')
    if (!p) continue
    const cell = s.closest('td, th')
    out.arrows.push({
      panel: p.getAttribute('data-panel-id') || '-',
      text: (cell ? cell.textContent || '' : '').trim().slice(0, 24) || '(칸 밖)',
    })
  }
  return out
}
"""


def off_ramp(px: float) -> bool:
    return all(abs(px - r) > RAMP_EPS for r in RAMP)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=None)
    ap.add_argument('--only', nargs='*',
                    help='이 화면 또는 이 탭만 (`curve` 는 `curve/*` 를 다 집는다)')
    ap.add_argument('--json')
    #   ★★★ **무는 팔을 고른다** [OWNER 2026-12-09]. 하나로 묶으면 쓸 수가 없다 —
    #     `ramp` 는 `Panel` 제목(20px)이 **모든 화면**에 있어 늘 빨갛고, 그 램프가 앱
    #     전체에 걸리는지는 **아직 오너 물음**이다(`panel-title-20px-off-ramp-1`).
    #     그 한 팔이 늘 빨가면 나머지 팔의 빨강을 아무도 못 본다 — 이 리포가 `pnpm lint`
    #     로 그 일을 겪었다(「첫날부터 빨간 검사는 아무도 안 읽는다」).
    #   ⇒ `--fail arrows` 처럼 **골라서** 문다. 관문은 오너가 **절대로** 정한 팔만 문다.
    ap.add_argument('--fail', nargs='*', choices=['arrows', 'ramp', 'palette'],
                    default=None, metavar='ARM',
                    help='이 팔에 걸리면 rc 1 (arrows · ramp · palette · 없으면 셋 다)')
    ap.add_argument('--plant', action='store_true',
                    help='화면마다 결함을 **심는다** — 이 자가 눈멀지 않았나를 본다. '
                         '심고도 초록이면 rc 2(자가 못 보는 것이다)')
    a = ap.parse_args(argv)

    base = target.resolve_base(a.base)
    want = [r for r in routes() if not r.startswith('docs/')]
    if a.only:
        want = [r for r in want if r in a.only or r.split('/')[0] in a.only]
    if not want:
        #   「훑을 것이 0 이면 rc 2」 — `tools/scope.py` 와 같은 규율. 0 을 통과로 읽지 않는다.
        print('STOP 볼 화면이 0개다')
        return 2

    #   ★★★ **묶는 창 둘 다** [OWNER 2026-12-01 10:58] — 「심기는 창을 안 가린다: 자가
    #     눈멀었는지는 **모든 창**에서 물어야 한다」(§1.1). `check_gap` 이 첫 창만 보는 것은
    #     오너가 문턱을 **911 에서** 못 박았기 때문이고, 글자·색·수 꼴에는 그런 줄이 없다.
    per_route: dict[str, dict] = {}
    palette: list[str] = []
    planted = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            for vw, vh in target.BINDING_VIEWPORTS:
                pg = b.new_page(viewport={'width': vw, 'height': vh})
                try:
                    for r in want:
                        try:
                            pg.goto(f'{base}/{r}', wait_until='networkidle', timeout=45000)
                        except PwTimeout:
                            pg.goto(f'{base}/{r}', wait_until='domcontentloaded', timeout=45000)
                            pg.wait_for_timeout(1500)
                        if not palette:
                            #   테마는 화면마다 같다 ⇒ **한 번** 단단히 풀어 고정한다.
                            #   ⚠ 파수가 풀렸다고 **바로 멈추지 않는다** — 첫 바퀴에
                            #     파수 여섯이 다 풀리고도 토큰은 98개뿐일 수 있고(실측
                            #     2026-12-09: 98 ↔ 115), 그 98로 재면 거짓 결함 일곱이
                            #     선다. **합집합이 안 자랄 때**까지 묻는다.
                            got: set[str] = set()
                            bad: list[str] = list(SENTINELS)
                            before = -1
                            settled = False
                            for _ in range(PALETTE_TRIES):
                                sent = pg.evaluate(SENTINEL_JS, list(SENTINELS))
                                bad = [n for n, v in sent.items()
                                       if not v or v == 'rgba(0, 0, 0, 0)']
                                before = len(got)
                                got |= set(pg.evaluate(JS, [])['palette'])
                                if not bad and got and len(got) == before:
                                    settled = True
                                    break
                                pg.wait_for_timeout(400)
                            if bad:
                                print(f'STOP {r} — 파수 토큰이 안 풀린다({bad}). '
                                      '테마 없이 센 「팔레트 밖 색」은 거짓 결함이다')
                                return 2
                            #   ★★★ **안 가라앉았으면 죽는다** [보안·품질 검토 2026-12-09].
                            #     앞 판은 `if bad:` 하나만 보고 **그냥 흘러갔다** ⇒ 여섯
                            #     바퀴를 다 쓰고도 팔레트가 **아직 자라는 중**이면 그 반쪽
                            #     팔레트가 조용히 받아들여지고, 그것을 **90번 측정 전부에**
                            #     박는다(아래 `palette` 고정). 98색이냐 115색이냐로 「거짓
                            #     결함 일곱」이 갈렸던 그 자리다 — 「못 쟀다」이지 「0」이 아니다.
                            if not settled:
                                print(f'STOP {r} — 팔레트가 {PALETTE_TRIES}바퀴 뒤에도 '
                                      f'자라는 중이다({before} → {len(got)}색). '
                                      '덜 푼 팔레트로 센 「팔레트 밖 색」은 거짓 결함이다')
                                return 2
                            palette = sorted(got)
                            print(f'팔레트 {len(palette)}색 고정 (파수 {len(SENTINELS)}/'
                                  f'{len(SENTINELS)} 풀림) — 모든 화면이 이것을 쓴다')
                        if a.plant:
                            #   심지 못했으면(판이 없는 화면) **그렇게 말한다** — 앞 판은
                            #   이 0 을 버렸고, 그래서 아무것도 안 심고도 「눈멀지 않았다」가
                            #   나올 수 있었다.
                            planted += pg.evaluate(PLANT_JS)
                        d = pg.evaluate(JS, palette)
                        d['viewport'] = f'{vw}x{vh}'
                        per_route[f'{r}@{vw}x{vh}'] = d
                finally:
                    pg.close()
        finally:
            b.close()

    #   ── 탭으로 모은다. 탭 = 주소의 첫 토막(`cal/bok` → `cal`) — 상단 탭 하나가 그것이다.
    tabs: dict[str, dict] = collections.defaultdict(
        lambda: {'routes': [], 'sizes': collections.Counter(), 'weights': collections.Counter(),
                 'gaps': collections.Counter(), 'heads': collections.Counter(),
                 'lefts': collections.Counter(), 'shapes': collections.Counter(),
                 'offPalette': [], 'arrows': [], 'decimals': []})
    for key, d in per_route.items():
        r = key.split('@')[0]
        t = tabs[r.split('/')[0]]
        t['routes'].append(key)
        for src, dst in (('sizes', 'sizes'), ('weights', 'weights'), ('gaps', 'gaps'),
                         ('headHeights', 'heads'), ('leftLines', 'lefts'),
                         ('numberShapes', 'shapes')):
            #   ⚠ 이 안에서 `key` 를 다시 쓰지 마라 — 바깥 `key`(주소)를 덮어
            #     아래 결함 줄이 **엉뚱한 주소**를 단다(실측 2026-12-09: 「0.0」이 찍혔다).
            for bucket, n in d[src].items():
                t[dst][bucket] += n
        for fld in ('offPalette', 'arrows', 'decimals'):
            for x in d[fld]:
                x['route'] = key
                t[fld].append(x)

    bad_size: list[tuple[str, float, int]] = []
    sizes = ','.join(f'{w}x{h}' for w, h in target.BINDING_VIEWPORTS)
    print(f'창 {sizes} · 화면 {len(want)} · 잰 것 {len(per_route)} · 탭 {len(tabs)}')
    print(f'{"탭":<8}{"화면":>4}{"크기":>5}{"굵기":>5}{"틈":>5}{"머리높이":>7}'
          f'{"왼쪽선":>7}{"수꼴":>6}{"팔레트밖":>8}')
    for name in sorted(tabs):
        t = tabs[name]
        offs = {x['value'] for x in t['offPalette']}
        print(f'{name:<8}{len(t["routes"]):>4}{len(t["sizes"]):>5}{len(t["weights"]):>5}'
              f'{len(t["gaps"]):>5}{len(t["heads"]):>7}{len(t["lefts"]):>7}'
              f'{len(t["shapes"]):>6}{len(offs):>8}')
        for s, n in sorted(t['sizes'].items(), key=lambda z: -z[1]):
            if off_ramp(float(s)):
                bad_size.append((name, float(s), n))

    if bad_size:
        print(f'{chr(10)}램프 밖 글자 크기 — 램프는 {RAMP}')
        for name, px, n in sorted(bad_size, key=lambda z: -z[2]):
            print(f'  {name:<8} {px:>7}px × {n}')
    off_total = sum(len({x["value"] for x in t["offPalette"]}) for t in tabs.values())
    if off_total:
        print(f'{chr(10)}팔레트 밖 색')
        for name in sorted(tabs):
            first: dict[str, dict] = {}
            for x in tabs[name]['offPalette']:
                first.setdefault(x['value'], x)
            for v, x in first.items():
                print(f'  {name:<8} {v:<22} {x["prop"]:<16} {x["route"]:<18} '
                      f'{x["panel"][:20]:<20} {x["sample"][:20]}')

    arrows = [x for t in tabs.values() for x in t['arrows']]
    decs = [x for t in tabs.values() for x in t['decimals']]
    if arrows:
        print(f'{chr(10)}화살표 글리프 — §3 「한 줄 · 화살표 없음」')
        seen = set()
        for x in arrows:
            k = (x['route'], x['panel'], x['text'])
            if k in seen:
                continue
            seen.add(k)
            print(f'  {x["route"]:<24} {x["panel"][:24]:<24} {x["text"]}')
    if decs:
        print(f'{chr(10)}소수 자리 — §3 「bp 는 한 자리 · 금리는 셋까지」')
        seen2 = set()
        for x in decs:
            k = (x['route'], x['panel'], x['col'], x['dec'])
            if k in seen2:
                continue
            seen2.add(k)
            print(f'  {x["route"]:<24} {x["panel"][:20]:<20} 열「{x["col"][:14]}」 '
                  f'{x["text"]} ⇒ {x["dec"]}자리 (최대 {x["want"]})')

    print(f'{chr(10)}램프 밖 크기 **{len(bad_size)}** · 팔레트 밖 색 **{off_total}** · '
          f'화살표 **{len(arrows)}** · 소수 자리 **{len(decs)}**')
    if a.json:
        pathlib.Path(a.json).write_text(json.dumps(
            {'viewports': [list(v) for v in target.BINDING_VIEWPORTS],
             'ramp': list(RAMP),
             'routes': per_route,
             'tabs': {k: {'routes': v['routes'],
                          'sizes': dict(v['sizes']), 'weights': dict(v['weights']),
                          'gaps': dict(v['gaps']), 'heads': dict(v['heads']),
                          'lefts': dict(v['lefts']), 'shapes': dict(v['shapes']),
                          'offPalette': v['offPalette'],
                          'arrows': v['arrows'], 'decimals': v['decimals']}
                      for k, v in tabs.items()},
             'off_ramp': bad_size, 'off_palette_total': off_total},
            ensure_ascii=False, indent=1), encoding='utf-8')
        print(f'적었다 → {a.json}')
    if a.plant:
        #   ★★★ **심은 바로 그것이 나왔나**를 묻는다 [품질 검토 2026-12-09].
        #     앞 판은 세 목록이 **비어 있지 않은지**만 봤다 — 전수로 돌리면 세 목록이
        #     **진짜 결함만으로도** 차므로, `PLANT_JS` 가 아무것도 안 심어도(판이 없는
        #     화면에서 0 을 돌려준다) 「눈멀지 않았다」가 찍혔다. 램프 팔은 더 심한데,
        #     20px 제목이 **모든 화면**에 있어 애초에 가려낼 힘이 없었다.
        #   ⇒ 심은 **값**으로 센다: 17px · 보라 · 심은 수만큼의 화살표.
        if not planted:
            print(f'{chr(10)}✗ 아무 화면에도 **못 심었다**(판이 없다) — 심기 자체가 안 됐다')
            return 2
        want_px = sum(n for _tab, px, n in bad_size if abs(px - PLANT_PX) < 0.01)
        want_col = sum(1 for t in tabs.values() for x in t['offPalette']
                       if x['value'] == PLANT_RGB)
        want_arrow = sum(1 for t in tabs.values() for x in t['arrows']
                         if x['text'] == '(칸 밖)')
        miss = [n for n, got in (
            (f'램프 밖 {PLANT_PX}px', want_px),
            (f'팔레트 밖 {PLANT_RGB}', want_col),
            ('심은 화살표', want_arrow)) if got < planted]
        if miss:
            print(f'{chr(10)}✗ {planted}곳에 심었는데 그 가운데 **못 본 것**: {miss}')
            return 2
        print(f'{chr(10)}✓ {planted}곳에 심은 셋을 **값으로** 다 찾았다 '
              f'({PLANT_PX}px {want_px} · {PLANT_RGB} {want_col} · 화살표 {want_arrow})')
        return 1
    #   ★ **화살표도 문다** [OWNER 2026-12-09]. §3 「화살표 없음」은 오너가 **절대로**
    #     정한 줄이고, 이 세션이 그것을 몰아냈다. 물지 않으면 `split` 없는 호출이 하나
    #     돌아와도 **아무도 안 운다** — 「고친 결함이 되돌아오면 관문이 떨어진다」
    #     (`.claude/rules/raven-ui.md` 울타리 1b)가 글로만 남는다.
    if a.fail is None:
        return 0
    arms = set(a.fail) or {'arrows', 'ramp', 'palette'}
    red = {'arrows': len(arrows), 'ramp': len(bad_size), 'palette': off_total}
    bit = {k: v for k, v in red.items() if k in arms and v}
    if bit:
        print(f'{chr(10)}✗ 무는 팔에 걸렸다 — '
              + ' · '.join(f'{k} {v}' for k, v in bit.items()))
        return 1
    print(f'{chr(10)}✓ 무는 팔 {sorted(arms)} 전부 0')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
