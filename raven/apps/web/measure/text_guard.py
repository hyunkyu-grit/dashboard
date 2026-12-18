# -*- coding: utf-8 -*-
"""글자 가드 — **모든 화면 × 세 폭**에서 글자가 잘리거나 겹치거나 작거나 흐린지 잰다.

    uv run apps/web/measure/text_guard.py                  # 34화면 × 1200·1440·1920
    uv run apps/web/measure/text_guard.py --w 1200
    uv run apps/web/measure/text_guard.py --route curve/rates
    uv run apps/web/measure/text_guard.py --baseline        # diag/text_guard_before.json 으로 저장

왜 있나 — 이 리포에서 되풀이된 사고가 **「자가 전부 초록인데 눈으로는 글자가 잘려 있었다」**
다(2026-11-04 브리핑 점수판: 「공사채」→「용사채」·「0.6bp」→「0.6b」). 그때 측정기가 보던
수(열 바닥·창 스크롤·그림 늘림)에는 그 결함이 **안 잡혔다** — 12px 는 글자 한 자가 아니라
**반 자**라서 「글꼴이 좀 이상하다」로 보인다. ⇒ 글자를 **글자로** 재는 자를 따로 둔다.

규칙 넷. 전부 **「틀려도 오류가 안 나는」** 것들이다.

  ① 잘림   **자르는 상자**(`overflow: hidden|clip`)가 있고 글자가 그 밖으로 나갔나.
           제 상자가 자르는 경우와 **조상**이 자르는 경우를 둘 다 본다. 구르는 상자
           (`auto|scroll`)는 안 자른다 — 사람이 굴려서 본다.
           예외는 **말줄임 + 설명이 달린 글자**이고, 그마저 **수에는 허용되지 않는다**.
           ⚠ 「`scrollWidth` 가 `clientWidth` 보다 크다」만으로는 **못 센다** — SVG 글자와
             비어져 나온 큰 수가 전부 걸린다(기준선 5,063건 중 2,939건이 그 둘이었다).
           ⚠ 조상을 걷다가 **구르는 상자가 나오면 멈춘다** — 거기 있는 글자는 굴려서
             닿는다. 이 줄이 없을 때 **29,126건 중 26,727건이 셸 뿌리 하나**에서 났다.
  ② 치수   **11px 이 하한**이다 — 한글이든 라틴이든. **8px 은 「선언된」 라틴 단위·
           코드 배지 전용**(`[data-unit]`·`[data-code]`, `Unit` 부품이 단다)이고
           **선언이 면제의 유일한 근거**다. **단위 안의 한글은 그래도 빨강**이다
           (`unit-not-latin`) — 면제를 글자가 아니라 **역할에** 준다.
           ⚠ 앞 판은 하한이 9 여서 9~10px 한글을 통과시켰다 — 윈도 100% 배율에서
             뭉개진다(오너 명세 §7). 램프가 닫힌 날 이 자도 11 로 올렸다.
  ③ 겹침   패널 안에서 **글리프 사각형**(`Range.getClientRects`)끼리 **1px 넘게**
           겹치면 실패. 글자가 **패널 밖**으로 나가도 실패(이것도 글리프로 잰다).
           ⚠ 요소 상자로 재면 패딩·인라인 여백이 겹침으로 잡힌다 — 그래서 **369건**이
             나왔고, 수가 커서 아무도 안 봤다. 줄바꿈이 있으면 사각형이 여러 개라
             **쌍쌍**으로 본다. (조상-자손 짝은 당연히 겹치므로 뺀다 — 잎만 본다.)
  ④ 대비   글자색 대 **합성한** 바탕이 4.5:1 미만이면 실패(틴트 칸은 알파라 합성해야 한다).

산출은 `diag/text_guard.json`(화면·폭·선택자·규칙·잰 값)이고 **한 줄이라도 있으면 1 로
죽는다**. 뒤 세션(탐색·호가)도 이 자에 매인다.

⚠ **잎만 본다.** 조상 요소는 자손의 글자를 제 `textContent` 로 들고 있어서, 그대로 세면
  한 글자를 열 번 세고 겹침이 전부 거짓 양성이 된다. 이 리포의 「가드가 빨개지면 다음
  사람이 가드를 끈다」를 피하는 것이 설계의 반이다.
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from routes import ia_routes  # noqa: E402  — 화면 목록은 IA 한 곳에서만
from dumpid import stamp  # noqa: E402  — 기준선은 제 덤프를 들고 다닌다
from volatile import live_screens  # noqa: E402  — 선언은 자 둘이 **같은 자리**를 읽는다
from base import measure_base  # noqa: E402  — 과녁 주소는 **한 자리**에서

WEB = pathlib.Path(__file__).resolve().parent.parent
REPO = WEB.parent.parent
DIAG = REPO / 'diag'
#   ★★★ [5.4 S4] 과녁이 **제품**이다 — 주소는 `measure/base.py` 한 자리에서 온다.
#     앞 판의 기본값은 레거시 `:3177` 이었고 그 번호는 이제 **거절된다.**
BASE = measure_base()
WIDTHS = [1200, 1440, 1920]
HEIGHT = {1200: 900, 1440: 900, 1920: 1080}

#   ★★★ **화면 목록을 손으로 적지 않는다.** 세션 1 에서 이 자리가 박힌 목록이었고
#     **`risk/paper` 가 빠져서 35화면 중 34만 쟀다** — `check_routes.py` 출력을 `head` 로
#     잘라서 베꼈기 때문이다. 손으로 적은 목록은 적는 순간부터 낡고, 자는 「전부 쟀다」고
#     보고한다. ⇒ `lib/ia.ts`(라우트 정본)에서 읽는다(`measure/routes.py`).
ROUTES = ia_routes()

PROBE = r"""() => {
  const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/
  const NUMLIKE = /^[\s\d.,+\-%–—()/xbp]*$/i          // 수와 단위만으로 된 글자
  const LATIN_ONLY = /^[\s\w.,%+\-/]*$/               // 라틴·숫자만 (한글 없음)
  const out = []

  const push = (el, rule, got, want, extra) => out.push({
    rule, got, want, text: (el.textContent || '').trim().slice(0, 40),
    sel: selOf(el), ...(extra || {}),
  })

  function selOf(el) {
    const bits = []
    for (let n = el; n && n.nodeType === 1 && bits.length < 4; n = n.parentElement) {
      let s = n.tagName.toLowerCase()
      if (n.id) { bits.unshift(s + '#' + n.id); break }
      const cls = (n.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2)
      if (cls.length) s += '.' + cls.join('.')
      for (const a of ['data-unit', 'data-code', 'data-axis', 'data-badge']) if (n.hasAttribute(a)) s += '[' + a + ']'
      bits.unshift(s)
    }
    return bits.join(' > ')
  }

  /* ── 조상 걷기 — **한 자리에만 적는다** ────────────────────────────────
      ★★★ 「구르는 상자에서 멈춘다」를 **조상을 걷는 모든 검사**가 써야 한다.
        2026-11-04 에 이 규칙을 ①(잘림)에만 넣었더니 ③(패널 밖)이 같은 까닭으로
        **26,727 건**을 냈다 — 원인이 하나인데 고친 자리가 하나였다.
        ⇒ 오너 규칙: **원인을 공유하는 검사는 같이 고친다.** 그래서 걷기를
          `walkUp` 하나로 모았고, 새 검사는 이것을 쓰지 않으면 조상을 못 본다.
      구르는 상자(`auto|scroll|overlay`)는 **경계가 아니다** — 사람이 굴려서 본다.
      `stop` 까지(배타) 걷고, 구르는 상자를 만나면 그 사실을 알린다. */
  function walkUp(el, stop) {
    const seen = []
    let scroller = null
    for (let n = el.parentElement; n && n !== stop; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (scrolls(cs.overflowX) || scrolls(cs.overflowY)) { scroller = n; break }
      seen.push({ el: n, cs })
    }
    return { seen, scroller }
  }

  /*  ── 글리프 사각형 ─────────────────────────────────────────────────────
      ★★★ **겹침은 글자가 겹칠 때만 겹침이다.** 요소 상자로 재면 패딩·인라인
        여백·`position` 겹침이 전부 걸려서 **369 건**이 나왔고, 그 수가 커서
        아무도 안 봤다. `Range.getClientRects` 는 **줄 단위 글자 상자**를 준다 —
        줄바꿈이 있으면 여러 개다(그래서 합집합이 아니라 **쌍쌍**으로 본다).
      ⚠ 글자 노드가 없거나(SVG 에서 못 주면) 빈 배열이면 요소 상자로 떨어진다 —
        **조용히 0 건이 되지 않게** 한다. */
  const glyphRects = (el, fallback) => {
    const rs = []
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue
      const rng = document.createRange()
      rng.selectNodeContents(n)
      for (const r of rng.getClientRects()) if (r.width > 0.5 && r.height > 0.5) rs.push(r)
    }
    return rs.length ? rs : [fallback]
  }

  /* ── 잎 모으기 ────────────────────────────────────────────────────────────
     «직접» 글자 노드를 든 보이는 요소만. 조상은 뺀다(자손 글자를 들고 있다). */
  const vis = (el, cs, r) => {
    if (cs.display === 'none' || cs.visibility === 'hidden') return false
    if (Number.parseFloat(cs.opacity) === 0) return false
    /*  ★ **보조기기 전용 글자는 「보이는 글자」가 아니다.** `.sr-only` 는 1px 상자에
        `clip-path: inset(50%)` 로 가려 두는 관용구인데, 그걸 그대로 세면 「그림에
        올리기」같은 숨은 라벨이 **줄마다 잘림으로 걸린다**(실측: `home/now` 한 화면에서
        62건). 거짓 양성이 수십 건이면 다음 사람은 자를 끈다 — 그게 이 리포의 병이다. */
    if (r.width <= 1.5 || r.height <= 1.5) return false
    if (cs.clipPath && cs.clipPath !== 'none') return false
    if (cs.position === 'absolute' && cs.clip && cs.clip !== 'auto') return false
    /*  ★ **0×0 짜리 SVG 뿌리 안의 글자는 보이는 글자가 아니다** — 2026-11-11 실측 24건.
        `@visx/text` 가 글자 폭을 재려고 `<body>` 밑에 `aria-hidden` · `width:0;height:0` ·
        `top:-100%` 인 `<svg id="__react_svg_text_measurement_id">` 를 두고 거기서 `<text>` 를
        잰다(`getStringWidth.js`). 글자 자신은 폭 38px 이라 위 검사를 다 지나는데, 그걸 담은
        뿌리가 0×0 이라 **사람 눈엔 아무것도 없다.** 그런데 `clip-x 38` 로 걸려 「축 글자가
        잘린다」처럼 읽혔다 — 거짓 양성 24건이면 다음 사람은 자를 끈다.
        ⇒ 이름(`__react_…`)으로 빼지 않고 **모양**으로 뺀다: 뿌리 `<svg>` 의 상자가 0×0 이면
        그 안은 어차피 안 보인다. 다른 라이브러리의 측정 노드도 같은 꼴이다. */
    const root = el.closest('svg')
    if (root && root !== el) {
      const rr = root.getBoundingClientRect()
      if (rr.width <= 1.5 && rr.height <= 1.5) return false
    }
    /*  ★★★ **닫힌 `<details>` 안의 글자는 안 보인다 — 그런데 상자는 갖는다.** 2026-11-11 실측
        (`today/home` 1200 · 탐침 51개 중 **18개**가 닫힌 details 안인데 글리프 상자 ≥1):
        크롬은 닫힌 details 의 내용을 `display:none` 이 아니라 `content-visibility` 로 접어
        두므로 `getComputedStyle().display` 는 `block` 이고 `getClientRects()` 도 상자를 준다 —
        그 상자들이 접힌 자리에 **겹쳐 쌓여** 「dt 가 dd 와 12px 겹친다」로 세어졌다(84건).
        `<summary>` 는 보이므로 뺀다. */
    const det = el.closest('details:not([open])')
    if (det && !(el.closest('summary') && det.contains(el.closest('summary')))) return false
    return true
  }
  const leaves = []
  for (const el of document.querySelectorAll('body *')) {
    let direct = ''
    for (const n of el.childNodes) if (n.nodeType === 3) direct += n.nodeValue
    if (!direct.trim()) continue
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    if (!vis(el, cs, r)) continue
    leaves.push({ el, cs, r, txt: direct.trim(), g: glyphRects(el, r) })
  }

  /* ── ① 잘림 ────────────────────────────────────────────────────────────
     ★★★ **정정 2026-11-05 — 「넘쳤나」가 아니라 「잘렸나」를 묻는다.**
     앞판은 `scrollWidth > clientWidth` 만 봤고 거짓 양성이 둘 났다:
       · **SVG 글자**는 CSS 상자가 없어 크롬이 `clientWidth` 를 0 으로 준다 ⇒ 차이가 늘
         양수. 기준선 5,063건 중 **2,712건**(54%)이 그것이었다.
       · `overflow: visible` 인 글자가 제 줄 상자를 넘치는 것은 **잘린 게 아니라 비어져
         나온 것**이다(큰 수 24px 글자가 28px 줄 상자를 2px 넘는 것 — 눈에는 멀쩡하다).
         227건이 그것이었다.
     ⇒ 잘림은 **자르는 상자**가 있을 때만 생긴다. 둘만 센다:
       ① 제 상자가 자르고(`overflow: hidden|clip`) 제 내용이 넘친다
       ② **조상 중 자르는 상자**가 있고 글자 칸이 그 상자의 안쪽 칸을 넘는다
          — 2026-11-04 의 그 사고가 이 꼴이었다(셸 뿌리가 `overflow-hidden` 이고
            점수판 표가 음수 마진으로 그 밖으로 나가 좌우 12px 씩 잘렸다).
     구르는 상자(`auto|scroll`)는 **안 자른다** — 사람이 굴려서 볼 수 있다.
     예외는 **말줄임 + 설명이 달린 글자**이고, 그마저 **수에는 허용되지 않는다**. */
  const clips = (v) => v === 'hidden' || v === 'clip'
  const scrolls = (v) => v === 'auto' || v === 'scroll' || v === 'overlay'
  for (const L of leaves) {
    const { el, cs, txt, r } = L
    const ell = cs.textOverflow === 'ellipsis'
    const tipped = !!(el.getAttribute('title') || el.getAttribute('aria-label')
      || el.closest('[title]') || el.getAttribute('data-tip'))
    const num = NUMLIKE.test(txt)
    const excused = ell && tipped && !num
    const html = el.namespaceURI === 'http://www.w3.org/1999/xhtml'

    //  ① 제 상자가 자른다
    if (html) {
      const wOver = el.scrollWidth - el.clientWidth
      const hOver = el.scrollHeight - el.clientHeight
      if (clips(cs.overflowX) && wOver > 1 && !excused) push(el, 'clip-x', wOver, '<=1', { ell, tipped, num })
      if (clips(cs.overflowY) && hOver > 1 && !excused) push(el, 'clip-y', hOver, '<=1', { ell, tipped, num })
    }

    //  ② 조상이 자른다 — 글자 칸이 그 안쪽 칸을 넘는가
    if (excused) continue
    /*  ★★★ **구르는 조상이 나오면 멈춘다** — 걷기는 `walkUp` **하나**다.
        사람이 굴려서 닿는 글자는 잘린 것이 아니다. 이 멈춤이 없을 때 실측이
        이랬다(2026-11-05): **29,126건 중 26,727건(92%)이 조상 «하나»** — 셸 뿌리
        (`div.flex.h-dvh`, `overflow-hidden`)가 냈다.
        ⚠ 그 사고는 `outside-panel` 의 거짓 양성과 **원인이 같았고**, 그때 패널
          쪽만 고치고 이 규칙에 안 옮겼다. ⇒ 오너 규칙대로 **걷기를 한 함수로
          모았다**: 이제 새 검사는 `walkUp` 을 쓰지 않으면 조상을 못 보고,
          멈춤 규칙을 **잊을 자리가 없다**. */
    for (const { el: p, cs: pcs } of walkUp(el, null).seen) {
      const cutX = clips(pcs.overflowX)
      const cutY = clips(pcs.overflowY)
      if (!cutX && !cutY) continue
      const pr = p.getBoundingClientRect()
      if (cutX) {
        const over = Math.max(pr.left - r.left, r.right - pr.right)
        if (over > 1) push(el, 'clip-x', Math.round(over), '<=1', { by: selOf(p) })
      }
      if (cutY) {
        const over = Math.max(pr.top - r.top, r.bottom - pr.bottom)
        if (over > 1) push(el, 'clip-y', Math.round(over), '<=1', { by: selOf(p) })
      }
      break   //  가장 가까운 자르는 조상 하나만 — 그 밖은 그것이 이미 잘랐다
    }
  }

  /* ── ② 치수 ────────────────────────────────────────────────────────────
      [OWNER 2026-11-05 명세 §7] 램프가 **20/15/14/12/11/8 여섯**으로 닫혔다.
        · **11px 이 하한**이다 — 한글이든 라틴이든.
        · **8px 은 「선언된」 라틴 단위·코드 배지 전용**이다(`Unit` 부품이
          `data-unit`/`data-code` 를 단다). 선언이 **면제의 유일한 근거**다.
        · **단위 안의 한글은 그래도 빨강**이다 — 「bp」는 8 이어도 되지만
          「영업일」은 안 된다. 면제를 글자에 안 주고 **역할에** 준다.
      ⚠ 앞 판은 하한이 **9** 였고 9~10px 한글을 통과시켰다 — 윈도 100% 배율에서
        뭉개진다(오너 명세). 그 통과가 가드 구멍이었고, 토큰이 램프를 닫은 뒤
        이 자를 **11 로 올려야** 둘이 같은 말을 한다. */
  const MICRO = 8
  /*  ★★★ **이름 있고 날짜 있는 면제** — [F6 · 2026-11-30]. 하나뿐이고, 늘리려면 여기에
   *  **무엇이 · 몇 px 이 · 왜 · 언제 풀리나**를 같이 적는다. 적지 않으면 빨갛다.
   *
   *  `astryx-step-indicator` — SCENARIO 의 마법사 단계 번호(「1」~「4」)가 **10px** 이다.
   *    · **우리 글자가 아니다.** Astryx `Stepper` 가 그리고, 그 치수는 부품 안의
   *      테마 과녁(`themeProps('step-indicator', …)`)이다 — 화면 코드에서 못 준다.
   *    · 역할은 **라틴 코드 배지**(동그라미 안의 한 자리 수)다. 우리가 그렸다면
   *      `data-code` 를 달아 바닥이 **8** 이었을 자리이고, 10 은 그 바닥 위다.
   *    · 한 자리 라틴 숫자라 **뭉개지는 글자가 아니다**(이 자가 막으려는 것은
   *      「공사채」→「용사채」 같은 한글 뭉갬이다 — 이 파일 머리).
   *  ⇒ 푸는 길은 **테마에서 `step-indicator` 를 11 로** 올리는 것이고 그건 디자인 층의
   *    결정이다(Astryx CLAUDE.md 「palettes and custom colors go through the theme」).
   *    그 테마가 서는 커밋에서 **이 줄을 지운다.**
   *  ⚠ `px` 를 못 박았다 — 치수가 **10 이 아닌 다른 수로 바뀌면 다시 빨개진다**
   *    (면제가 「이 자리는 영원히 안 본다」가 되지 않게). */
  const SIZE_EXEMPT = [
    {sel: '.astryx-step-indicator, .astryx-step-indicator *', px: 10},
  ]
  for (const L of leaves) {
    const { el, cs, txt } = L
    const px = Number.parseFloat(cs.fontSize)
    /*  선언이 **셋**이다 [OWNER 2026-11-05]:
          `data-unit`     라틴 단위 → 바닥 8
          `data-code`     라틴 코드 배지 → 바닥 8
          `data-unit-ko`  **한글 단위 → 바닥 11**
        셋 다 선언이고 셋 다 면제다. 다른 것은 **면제의 바닥**뿐이다. */
    const latin = el.hasAttribute('data-unit') || el.hasAttribute('data-code')
    const ko = el.hasAttribute('data-unit-ko')
    const hangul = HANGUL.test(txt)
    //  **라틴으로 선언한 자리의 한글은 여전히 실패한다** — 한글 단위는 제 역할이 있다.
    if (latin && (hangul || !LATIN_ONLY.test(txt))) {
      push(el, 'unit-not-latin', px, 'latin-only')
      continue
    }
    //  거꾸로, 한글 역할인데 **한글이 없으면** 그것도 잘못 붙인 것이다.
    if (ko && !hangul) {
      push(el, 'unit-ko-not-hangul', px, 'hangul')
      continue
    }
    const floor = latin ? MICRO : 11
    if (px >= floor) continue
    //  **이름 있고 날짜 있는 면제** — 목록은 위 `SIZE_EXEMPT` 머리에 까닭까지 적혀 있다.
    if (SIZE_EXEMPT.some((x) => el.matches(x.sel) && x.px === Math.round(px))) continue
    push(el, hangul ? 'size-hangul' : 'size-min', px, '>=' + floor)
  }

  /* ── ③ 겹침 ──────────────────────────────────────────────────────────── */
  const panels = [...document.querySelectorAll('.sr-panel, [data-panel]')]
  for (const p of panels) {
    const pr = p.getBoundingClientRect()
    const mine = leaves.filter((L) => p.contains(L.el))
    /*  ★ **구르는 상자 안에서 밀려난 글자는 「패널 밖」이 아니다.**
        넓은 표는 `ScrollPort`(overflow: auto) 안에서 구르는데, 굴러 나간 칸의
        `getBoundingClientRect` 는 **패널 밖 좌표**를 그대로 준다 ⇒ 그대로 세면
        「글자가 패널을 뚫었다」가 된다(실측 `macro/global` 7건, 19px). 사람은 굴려서
        그 칸을 본다 — 잘린 것도, 뚫은 것도 아니다. ⇒ 구르는 조상이 있으면 건너뛴다. */
    //  구르는 상자 안에서 밀려난 글자는 패널 밖이 아니다 — 걷기는 `walkUp` 하나뿐이다.
    const inScroller = (el) => walkUp(el, p).scroller !== null
    for (const L of mine) {
      if (inScroller(L.el)) continue
      //  패널 밖으로 나갔나 — **글리프**로 잰다. 1px 는 둥근 테두리·반픽셀에 준다.
      for (const r of L.g) {
        const outBy = Math.max(pr.left - r.left, r.right - pr.right, pr.top - r.top, r.bottom - pr.bottom)
        if (outBy > 1) { push(L.el, 'outside-panel', Math.round(outBy), '<=1'); break }
      }
    }
    /*  ★★★ **구르는 상자 안의 글리프는 «보이는 부분»만 센다** — 2026-11-11 실측 14건.
        `ChartKey` 의 칩 줄은 `overflow-x: auto` 라 안 접히면 **오른쪽으로 밀려 숨는데**,
        밀려난 칩 글자의 사각형은 좌표를 그대로 들고 있어 그 너머에 선 「억원」 단위와
        **2px 겹친 것으로** 세어졌다(`flow/daily`·`period`·`holdings`). 사람 눈엔 상자 끝에서
        잘려 보이고 굴려서 읽는다 — 위 「패널 밖」 규칙이 이미 그렇게 판정하는데 **겹침만
        몰랐다.** ⇒ 사각형을 **구르는 조상의 안쪽 칸으로 잘라서** 본다. 완전히 밀려난 것은
        비교에서 빠지고, 반쯤 걸친 것은 **보이는 반쪽**만 센다. */
    const visibleGlyphs = (L) => {
      const s = walkUp(L.el, p).scroller
      if (!s) return L.g
      const sr = s.getBoundingClientRect()
      const out = []
      for (const r of L.g) {
        const left = Math.max(r.left, sr.left), right = Math.min(r.right, sr.right)
        const top = Math.max(r.top, sr.top), bottom = Math.min(r.bottom, sr.bottom)
        if (right - left > 0.5 && bottom - top > 0.5) out.push({ left, right, top, bottom })
      }
      return out
    }
    const vg = mine.map(visibleGlyphs)
    for (let i = 0; i < mine.length; i++) {
      for (let j = i + 1; j < mine.length; j++) {
        const A = mine[i], B = mine[j]
        if (A.el.contains(B.el) || B.el.contains(A.el)) continue
        /*  ★★★ **글리프 사각형끼리** 본다(명세 「overlap on glyph rectangles」).
            요소 상자로 재면 패딩·인라인 여백이 겹침으로 잡혀 369 건이 됐다 —
            글자는 안 겹쳤다. 줄바꿈이 있으면 사각형이 여러 개라 **쌍쌍**으로 본다. */
        let worst = 0
        let pair = null
        for (const a of vg[i]) {
          for (const b of vg[j]) {
            const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left)
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
            if (ox > 1 && oy > 1 && Math.min(ox, oy) > worst) { worst = Math.min(ox, oy); pair = [ox, oy] }
          }
        }
        if (pair) {
          push(A.el, 'overlap', Math.round(worst), '<=1', { with: selOf(B.el), withText: B.txt.slice(0, 24) })
        }
      }
    }
  }

  /* ── ④ 대비 ──────────────────────────────────────────────────────────── */
  const parse = (s) => {
    const m = (s || '').match(/-?[\d.]+/g)
    if (!m) return null
    let n = m.slice(0, 3).map(Number)
    const a = m.length > 3 ? Number(m[3]) : 1
    /*  ★ `color-mix()` 를 쓰면 브라우저가 `color(srgb 0.12 0.34 0.56)` 로 돌려준다 —
        **0~255 가 아니라 0~1** 이다. 그대로 재면 모든 틴트 칸이 1.4:1 로 나오고
        (실측 `home/now` 9건) 「대비가 무너졌다」는 거짓 경보가 된다.
        `measure/shot.py` 는 이미 이 자리를 알고 있었다 — 베끼지 않고 다시 틀렸다. */
    if (/^color\(/.test((s || '').trim())) n = n.map((v) => Math.round(v * 255))
    return [n[0], n[1], n[2], a]
  }
  const over = (fg, bg) => {       // fg 를 bg 위에 합성
    const a = fg[3]
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]
  }
  const bgOf = (el) => {
    const stack = []
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (!c || c[3] === 0) continue
      stack.push(c)
      if (c[3] >= 0.999) break
    }
    if (!stack.length) return [255, 255, 255, 1]
    let base = stack[stack.length - 1]
    if (base[3] < 0.999) base = over(base, [255, 255, 255, 1])
    for (let k = stack.length - 2; k >= 0; k--) base = over(stack[k], base)
    return base
  }
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const ratio = (x, y) => {
    const a = lum(x), b = lum(y)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }
  const self = ratio([255, 255, 255], [0, 0, 0])
  if (Math.abs(self - 21) > 0.05) return { selftest: self, rows: [], panels: 0, leaves: 0 }
  /*  ★★★ **꺼진 조작부의 글자는 대비 기준이 «없다»** — WCAG 2.2 §1.4.3 Contrast
      (Minimum) 의 「Incidental」 예외다: 「Text ... that is part of an inactive user
      interface component ... has no contrast requirement」. 꺼진 것이 켜진 것과 같은
      진하기면 **꺼졌다는 것이 안 보인다** ⇒ 진하게 고치는 것이 오히려 결함이다.
      ⚠ 좁게 끊는다 — `disabled` / `aria-disabled="true"` **조상이 있는 글자만**이고,
        나머지는 하나도 안 봐준다. [F6 · 2026-11-30] */
  const inactive = (el) => {
    if (el.closest('[disabled],[aria-disabled="true"]') != null) return true
    /*  ⚠ **이름표는 조작부의 «형제»다** — Astryx `CheckboxInput` 은 `aria-disabled` 를
        `<input>` 에 붙이고 `<label>` 은 그 옆에 둔다 ⇒ `closest` 로는 안 잡힌다
        (실측 2026-11-30 `flow/recap` 「전부 켜기」). 같은 **입력 묶음** 안에 꺼진
        조작부가 있으면 그 묶음의 글자도 꺼진 것이다. */
    //  ⚠ **제 자신부터 찾으면 안 된다** — `label.astryx-field-label` 은 이름에
    //    `-field` 가 들어서 `closest` 가 **자기를 돌려준다**(그 안엔 조작부가 없다).
    //    한 칸 위에서 찾는다(실측 2026-11-30: 이 한 줄 때문에 면제가 안 먹었다).
    const field = el.parentElement?.closest('[class*="-input"],[class*="-field"]')
    return (
      field != null &&
      field.querySelector('[disabled],[aria-disabled="true"]') != null
    )
  }
  for (const L of leaves) {
    const fg = parse(L.cs.color)
    if (!fg) continue
    if (inactive(L.el)) continue
    const bg = bgOf(L.el)
    const painted = fg[3] >= 0.999 ? fg : over(fg, bg)
    const r = +ratio(painted, bg).toFixed(2)
    if (r < 4.5) push(L.el, 'contrast', r, '>=4.5')
  }

  return { selftest: +self.toFixed(3), rows: out, panels: panels.length, leaves: leaves.length }
}"""


#   한 번에 몇 장을 열까. 넷이면 크롬 네 벌이고 이 PC 에서 넉넉하다.
#   ⚠ 너무 올리면 dev 서버가 **제가 병목**이 되어 `Execution context was destroyed` 가
#     는다(2026-11-05 에 그 꼴을 봤다). 속도보다 **늘 같은 답**이 먼저다.
PARALLEL = int(os.environ.get('ARGUS_TG_PARALLEL', '1'))
#   ★★★ **기본이 1 이다 — 나란히 돌리면 답이 바뀐다.** [실측 2026-11-05]
#     나란히 돌리는 것 자체는 된다(2.2배 빨랐다). 문제는 **수가 달라진다**는 것이다:
#       · 넷 · 고정 1.5초  → 1,456 (한 줄 1,585 와 105칸 중 7칸이 다름 — 전부 ECharts 화면)
#       · 둘 · 고정 1.5초  → 1,504 (여전히 다름)
#       · 조건 정착으로 바꿔도 **넷 vs 한 줄이 10칸 다르다**(`today/home` 76 vs 49 …)
#     까닭은 하네스가 아니라 **화면이다**: `today/home`(시계) · `flow/intraday` ·
#     `fx/basis` 처럼 **영영 안 멎는 화면**이 있어서, 재는 순간이 밀리면 내용이 달라진다.
#     ⇒ **빠르게 만드는 일이 재는 것을 바꾸면 그건 다른 자다.** 속도보다 「같은 답」이
#       먼저다. 한 줄로 두면 두 번 떠서 1,645 · 1,645 로 **글자까지 같았다**.
#     ⚠ 그래도 기계는 남겨 둔다 — 라이브가 아닌 화면만 고르는 날 `ARGUS_TG_PARALLEL`
#       을 올리면 된다. 지우면 다음 사람이 같은 실험을 처음부터 다시 한다.


#   그림이 다 서면 더 안 변한다 — 그걸 **세어서** 기다린다.
_SIG = """() => {
  let n = 0
  for (const el of document.querySelectorAll('body *')) {
    for (const c of el.childNodes) if (c.nodeType === 3 && c.nodeValue.trim()) { n++; break }
  }
  return n + ':' + document.querySelectorAll('svg text').length
}"""


def _settle(pg, tries: int = 24, step: int = 250) -> None:
    """⛔ **지금 안 쓴다.** 글자 잎 수가 두 번 연달아 같을 때까지 기다린다(최대 6초).

    왜 남겨 두나: 이 길이 **옳아 보이지만 답을 바꾼다**(아래 실측). 지우면 다음 사람이
    같은 생각을 하고 다시 짓는다. 쓰려면 **기준선을 다시 뜨고 RULE_CHANGES 에 적는**
    별도의 일로 해야 한다 — 빠르게 만드는 일과 섞지 않는다.

    ★★★ 앞 판은 `wait_for_timeout(1500)` 이었다. 한 줄로 돌 때는 맞았지만 넷을
      나란히 돌리자 dev 서버가 느려져 **그림이 아직 안 선 채로** 쟀다 — 실측
      2026-11-05: 105칸 중 **7칸**이 달라졌고 전부 ECharts 화면이었다
      (`fx/fx@1440` 35→0 · `home/now@1200` 36→0 · `macro/global` 32→5).
      ⇒ **고정 시간은 기계의 바쁨에 따라 답을 바꾼다.** 시간이 아니라 **조건**이어야
        나란히 돌려도, 느린 날에도 같은 답이 나온다.
    ⚠ 끝없이 안 기다린다(6초). 그 안에 안 서면 **그 상태로** 재고, 라이브 화면처럼
      영영 안 멎는 것은 `load-failed` 가 아니라 **있는 그대로**가 답이다.
    """
    prev = None
    for _ in range(tries):
        try:
            cur = pg.evaluate(_SIG)
        except Exception:  # noqa: BLE001 — 옮겨 가는 중이면 다음 바퀴에 다시 본다
            cur = None
        if cur is not None and cur == prev:
            return
        prev = cur
        pg.wait_for_timeout(step)


def _one(ctx, route: str) -> dict:
    """화면 하나를 재서 프로브 결과를 돌려준다. 못 쟀으면 `{'error': …}`."""
    pg = ctx.new_page()
    try:
        #   ⚠ `networkidle` 을 쓰지 않는다 — **라이브 화면은 영영 조용해지지 않는다**.
        #     `domcontentloaded` 뒤 1.5초 정착이 라이브·정적 둘 다에 맞는다.
        #   ⚠ **문턱 60초** — `quotes/bonds` 가 HTML 을 주는 데 42초가 걸린다(실측 두 번).
        #     30초로 두면 그 화면이 세 폭 모두 「못 쟀다」가 되고 기준선에 **구멍**이 생긴다.
        pg.goto(f'{BASE}/{route}', wait_until='domcontentloaded', timeout=60000)
        #   ⚠ **정착은 고정 1.5초 그대로다.** 「조건으로 기다리기」를 넣어 봤더니
        #     재는 상태가 **달라져서** 수가 바뀌었다(실측: overlap 338→156). 빠르게
        #     만드는 일이 **재는 것을 바꾸면 안 된다** — 그건 다른 자가 된다.
        #     조건 정착은 그 자체로 옳을 수 있으나, 그 변경은 「기준선을 다시 뜨고
        #     RULE_CHANGES 에 적는」 별도의 일이다. 여기서는 **속도만** 바꾼다.
        _settle(pg) if os.environ.get('ARGUS_TG_SETTLE') == 'cond' else pg.wait_for_timeout(1500)
        try:
            return pg.evaluate(PROBE)
        except Exception as first:  # noqa: BLE001
            #   **옮겨 가다 죽은 것**은 흔들림이다 — 한 번 더. (HMR 이 밀어내면 난다.)
            #   ⚠ 두 번까지다. 될 때까지 돌면 **안 되는 것이 안 보인다**.
            if 'context was destroyed' not in str(first):
                raise
            pg.wait_for_timeout(2500)
            return pg.evaluate(PROBE)
    except Exception as e:  # noqa: BLE001 — 한 화면이 죽어도 나머지를 잰다
        return {'error': str(e)}
    finally:
        pg.close()


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--w', type=int, action='append')
    ap.add_argument('--route', action='append')
    ap.add_argument('--baseline', action='store_true', help='diag/text_guard_before.json 으로 저장')
    ap.add_argument('--out')
    a = ap.parse_args(argv)
    widths = a.w or WIDTHS
    routes = a.route or ROUTES
    DIAG.mkdir(exist_ok=True)
    out_path = pathlib.Path(a.out) if a.out else (
        DIAG / ('text_guard_before.json' if a.baseline else 'text_guard.json'))

    #   ★ 재기 **전**의 덤프 id — 뒤에서 맞춰 본다(`numbers.py` 와 같은 규율).
    before = stamp()
    entries: list[dict] = []
    leaves_seen = 0
    per: dict[tuple[str, int], int] = {}
    #   ── 나란히 ────────────────────────────────────────────────────────────
    #   [OWNER 2026-11-05] 「훑기는 읽기만 하니 화면을 나란히 돌려라.」
    #   앞 판은 한 줄로 돌았다: 35화면 × 3폭 = **105번**이 한 번에 2.1초씩 ⇒ **3분 44초**.
    #   하루에 서너 번 다시 뜨고 세션이 여덟~열 남았으니 그 기다림만 몇 시간이다.
    #
    #   ⚠ **Playwright 동기 API 는 스레드를 넘나들 수 없다** — 그래서 일꾼마다 제
    #     `sync_playwright()` 와 제 브라우저를 연다. 창을 나눠 쓰려다 「가끔」 깨지는
    #     자보다 네 벌을 띄우고 **늘 같은 답**을 받는 쪽이 낫다.
    #   ★★★ **산출의 순서는 고정이다.** 기준선 파일의 줄 순서가 run 마다 달라지면 그
    #     자체가 「차이」로 보고된다 — 자가 제 꼬리를 무는 꼴이다. ⇒ 일꾼이 돌려준 것을
    #     **(폭, 화면 차례)로 다시 세워** 담는다. 나란히 도는 것은 **속도뿐**이고 답은
    #     한 줄로 돌 때와 글자까지 같다.
    #   ★ **화면째 라이브**인 것은 안 잰다 — 그리고 **안 쟀다고 적는다**
    #     (`measure/live_screens.json`). `numbers.py` 와 **같은 선언**을 읽는다.
    live = live_screens()
    skipped = [r for r in routes if r in live]
    routes = [r for r in routes if r not in live]
    for r in skipped:
        print(f'  {r:18s} — 라이브(대사 안 함): {live[r]["why"][:46]}')
    jobs = [(w, i, route) for w in widths for i, route in enumerate(routes)]
    workers = max(1, min(PARALLEL, len(jobs)))
    buckets: list[list[tuple[int, int, str, dict]]] = [[] for _ in range(workers)]

    def work(k: int) -> None:
        mine = [j for n, j in enumerate(jobs) if n % workers == k]
        if not mine:
            return
        with sync_playwright() as p:
            br = p.chromium.launch(channel='chrome', headless=True)
            by_w: dict[int, object] = {}
            try:
                for w, i, route in mine:
                    if w not in by_w:
                        by_w[w] = br.new_context(
                            viewport={'width': w, 'height': HEIGHT.get(w, 900)})
                    buckets[k].append((w, i, route, _one(by_w[w], route)))
            finally:
                for ctx in by_w.values():
                    ctx.close()
                br.close()

    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for _ in ex.map(work, range(workers)):
            pass

    last_w = None
    for w, _i, route, res in sorted(
        (x for bucket in buckets for x in bucket),
        key=lambda t: (widths.index(t[0]), t[1]),
    ):
        if w != last_w:
            print(f'\n── {w} × {HEIGHT.get(w, 900)} ' + '─' * 46)
            last_w = w
        if 'error' in res:
            print(f'  {route:18s} ⛔ 못 쟀다: {res["error"][:70]}')
            entries.append({'route': route, 'width': w, 'rule': 'load-failed',
                            'sel': '-', 'got': res['error'][:120], 'want': 'loads'})
            per[(route, w)] = per.get((route, w), 0) + 1
            continue
        if res.get('selftest') and abs(res['selftest'] - 21) > 0.05:
            print(f'  {route:18s} ⛔ 자기검사 {res["selftest"]} — 아래 수를 믿지 않는다')
        rows = res.get('rows', [])
        for r in rows:
            r['route'] = route
            r['width'] = w
            entries.append(r)
        per[(route, w)] = len(rows)
        by: dict[str, int] = {}
        for r in rows:
            by[r['rule']] = by.get(r['rule'], 0) + 1
        tag = ' · '.join(f'{k} {v}' for k, v in sorted(by.items())) or '없음'
        print(f'  {route:18s} 잎 {res.get("leaves", 0):4d} · 패널 {res.get("panels", 0):2d} · {tag}')
        leaves_seen += int(res.get('leaves', 0))

    #   ★★★ 재기 **뒤**의 덤프 id. 재는 동안 자료가 바뀌었으면 이 판은 버린다.
    after = stamp()
    if after['dumpId'] != before['dumpId']:
        print()
        print('⛔ **재는 동안 자료가 바뀌었다 — 이 판은 버린다**(rc 2)')
        print(f'   앞 {before["dumpId"]} · 뒤 {after["dumpId"]}')
        print('   앞 화면과 뒤 화면이 **다른 자료**를 보고 있다. 파일로 남기지 않는다.')
        return 2

    #   기준선은 제가 나온 덤프를 들고 다닌다 — `measure/dumpid.py` 머리말.
    out_path.write_text(json.dumps({
        '_dump': after,
        '_live': {r: live[r] for r in sorted(skipped)},
        '_screens': {'all': len(routes) + len(skipped), 'measured': len(routes), 'live': len(skipped)},
        'widths': widths, 'routes': routes, 'total': len(entries),
        'per_route': {f'{r}@{w}': n for (r, w), n in sorted(per.items())},
        'entries': entries,
    }, ensure_ascii=False, indent=1), encoding='utf-8')

    shown = out_path if REPO not in out_path.parents else out_path.relative_to(REPO)
    #   ★★★ **못 잰 것은 「걸린 것」이 아니다** [OWNER 2026-11-05 ④].
    #     앞 판은 `load-failed` 를 **규칙 하나로** 섞어 세서, 33화면이 안 뜬 판이
    #     「걸린 것 480」으로 보고됐다 — 그 480 안에서 **「결함 414 + 못 잼 66」**이
    #     구별되지 않았고, 더 나쁜 것은 **못 잰 화면의 결함이 0 으로 세졌다**는 것이다.
    #     (실측 2026-11-05: 펄 전수 실행이 159파일을 건드린 직후라 Next 가 다시
    #      컴파일하며 `Execution context was destroyed` 가 났다. 서버는 200 이었다.)
    #   ⇒ 셋을 가른다: rc 0 깨끗 · rc 1 **결함** · rc 2 **못 쟀다**.
    failed = [e for e in entries if e['rule'] == 'load-failed']
    found = [e for e in entries if e['rule'] != 'load-failed']

    print(f'\n걸린 것 **{len(found)}** -> {shown}')
    if found:
        by: dict[str, int] = {}
        for e in found:
            by[e['rule']] = by.get(e['rule'], 0) + 1
        for k, v in sorted(by.items(), key=lambda x: -x[1]):
            print(f'   {k:14s} {v}')

    if failed:
        bad = sorted({e['route'] for e in failed})
        print(f'\n⛔ **못 쟀다** — 화면 {len(bad)}개 · 재기 {len(failed)}번 실패')
        for r in bad[:8]:
            print(f'   · {r}')
        if len(bad) > 8:
            print(f'   … 그리고 {len(bad) - 8}개 더')
        print('   맨 처음 까닭:', failed[0]['got'][:90])
        print('   ⇒ 이것은 **판정이 아니다**(rc 2). 위의 수는 **덜 센 수**다 —')
        print('     안 뜬 화면의 결함은 0 으로 세졌지 없는 것이 아니다. dev 서버가 다시')
        print('     컴파일 중이면 가라앉기를 기다렸다가 **다시 재라**.')
        return 2

    #   ★ 훑을 것이 0 이어도 통과가 아니다 — 잎을 한 장도 못 봤으면 못 잰 것이다.
    if not leaves_seen:
        print(f'\n⛔ **글자 잎을 한 장도 못 봤다** — 화면은 떴는데 글자가 없다?')
        print('   ⇒ 판정이 아니다(rc 2). 선택자·프로브부터 보라.')
        return 2

    #   ★★★ [OWNER 2026-12-01 10:58] 참고 폭(1200·1440)의 지적은 **경고**다 — 묶는 창은
    #     1920 둘뿐이다. 판정은 `tools/target.py` 한 자리에서 온다(자마다 안 적는다).
    #   ⚠ 경고를 지우지 않는다: 위의 수와 목록은 그대로 찍히고 **rc 만** 안 움직인다.
    import sys as _sys  # noqa: PLC0415
    from base import ROOT as _ROOT  # noqa: PLC0415
    _sys.path.insert(0, str(_ROOT / 'tools'))
    import target as _tg  # noqa: PLC0415
    _bind = [e for e in found if _tg.is_binding_width(e.get('width', 1920))]
    _ref = len(found) - len(_bind)
    if _ref:
        print(f'  ⚠ 참고 폭의 지적 {_ref}건 — {_tg.REFERENCE_NOTE}')
    return 0 if not _bind else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
