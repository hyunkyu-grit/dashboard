# -*- coding: utf-8 -*-
"""홈의 **가로 넘침 0** · 1920 에서 **패널 안 세로 스크롤 0** · **열 오른쪽 끝 정렬**.

    python tools/check_home_scroll.py                 # 1440x810 + 1920x1080, rc 1 이면 실패
    python tools/check_home_scroll.py --sweep         # 다른 화면도 **보고만** 한다(안 막는다)
    python tools/check_home_scroll.py --json ../../reports/home_guard.json

── 왜 이 자가 있나 ───────────────────────────────────────────────────────────
지금까지의 관문은 **창 스크롤**만 쟀다(`document.scrollingElement.scrollHeight ===
clientHeight`). 패널 **안쪽** 넘침은 아무도 안 쟀고, 그래서 가로 막대가 세 판 연속으로
「통과」했다. 2026-11-23 실측: 창 스크롤 0 인 그 화면에서 패널 몸통 아홉 개가 각각
`clientWidth 414 ← scrollWidth 426` 이었다. **이 자가 그 자리를 본다.**

★ `<main>` 안의 **모든** 칸을 돈다 — 표·카드만 보면 래퍼가 빠진다.
⚠ **숨긴 글자는 뺀다**: `clientWidth <= 2 · overflow: hidden` 은 자가 읽는 이름표
  (`isLabelHidden` 의 sr-only)라 `scrollWidth` 가 늘 크다. 그걸 세면 영원히 빨갛다.
⚠ 하이드레이트된 뒤에 재야 한다 — `RowSnap` 이 `useEffect` 라 그 전에는 키가 안 맞는다.
  주소는 **`127.0.0.1`** 이고 `next.config.ts` 의 `allowedDevOrigins` 가 그 문을 연다.
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import subprocess
import sys

from playwright.sync_api import sync_playwright

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

HERE = pathlib.Path(__file__).resolve().parent.parent
REPO = HERE.parent.parent

MEASURE = r"""() => {
  const main = document.querySelector('main') || document.body
  const nameOf = (el) => {
    const p = el.closest('[data-panel]')
    return p ? (p.querySelector('[data-panel-head]')?.textContent || '').trim().slice(0, 24) : '(패널 밖)'
  }
  //   숨긴 이름표(sr-only)는 재지 않는다 — 폭 1px 에 overflow hidden 이 그 서명이다.
  const srOnly = (el, cs) => el.clientWidth <= 2 && cs.overflowX === 'hidden'
  /*  ★ `overflow-x: visible` 인 칸은 **구를 수가 없다** — 막대도 안 서고 글자도 안 잘린다.
      넘친 내용은 위로 전파되어 **가장 가까운 구르는 조상**에서 잡히고, 그 조상은 이 자가
      같이 돈다 ⇒ 여기서 빼도 느슨해지지 않는다.
      빼야 하는 까닭(실측 2026-11-23): recharts `ResponsiveContainer` 가 크기를 재려고
      **0×0 짜리 div** 를 두는데 그 안의 그림이 502px 라 `0 ← 502` 로 늘 빨갰다.
      그 칸은 아무것도 자르지 않는다 — 조상(`.recharts-responsive-container`)은 안 넘친다. */
  const canScrollX = (cs) => cs.overflowX !== 'visible'

  const hscroll = []
  const vscroll = []
  for (const el of [main, ...main.querySelectorAll('*')]) {
    const cs = getComputedStyle(el)
    if (srOnly(el, cs)) continue
    const dx = el.scrollWidth - el.clientWidth
    if (dx > 0 && canScrollX(cs)) {
      hscroll.push({panel: nameOf(el), tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().split(' ').slice(0, 2).join('.').slice(0, 30),
        cw: el.clientWidth, sw: el.scrollWidth, dx})
    }
  }
  /*  ★★★ **안쪽 스크롤러** [OWNER 2026-11-23 「no inner scroller in any HOME panel」].
      `overflow-y` 가 `auto`·`scroll` 인데 내용이 상자보다 길면 **거기에 막대가 선다** —
      홈은 그걸 버렸다(들어가는 만큼만 그리고 「외 N」으로 말한다). 2px 은 테두리 반올림. */
  const innerScroll = []
  for (const el of [main, ...main.querySelectorAll('*')]) {
    const cs = getComputedStyle(el)
    if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue
    const dy = el.scrollHeight - el.clientHeight
    if (dy > 2) {
      innerScroll.push({panel: nameOf(el), tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().split(' ').slice(0, 2).join('.').slice(0, 30),
        ch: el.clientHeight, sh: el.scrollHeight, dy})
    }
  }

  /*  ★ 패널마다 **자료 줄 수** — 구역 줄(`colSpan>1`)은 빼고 센다. 한 줄까지 눌린 표는
      「표」가 아니라 「표가 있었다는 흔적」이다 [OWNER 2026-11-23 「A panel with one row
      is not acceptable」]. 세는 쪽과 그리는 쪽이 **같은 DOM** 이라 어긋날 수가 없다. */
  const rowsPerPanel = []
  for (const p of document.querySelectorAll('[data-panel]')) {
    const body = p.querySelector('[data-panel-body]')
    if (!body) continue
    const trs = [...body.querySelectorAll('tbody tr')].filter((tr) => {
      const td = tr.querySelectorAll('td')
      return td.length > 0 && !(td.length === 1 && td[0].colSpan > 1)
    })
    if (trs.length === 0) continue
    rowsPerPanel.push({id: p.getAttribute('data-panel-id') || '', panel: nameOf(body), n: trs.length})
  }

  /*  ★ **마지막 수 열의 오른쪽 끝** [OWNER 2026-11-24]. 같은 격자 열에 쌓인 카드들은
      수의 끝이 **같은 자리**에서 끝나야 한다 — 실측 2026-11-24(1920×911) 에 오른쪽 열의
      네 카드가 13·27·23·23 으로 **세 자리**에서 끝났다. 열은 **카드 x** 로 묶는다. */
  const edges = []
  for (const p of document.querySelectorAll('[data-panel]')) {
    const body = p.querySelector('[data-panel-body]')
    const t = body ? body.querySelector('table') : null
    if (!t) continue
    const ths = [...t.querySelectorAll('thead th')]
    let last = null
    for (let i = ths.length - 1; i >= 0; i--) {
      const a = getComputedStyle(ths[i]).textAlign
      if (a === 'right' || a === 'end') { last = ths[i]; break }
    }
    if (!last) continue
    const pr = p.getBoundingClientRect()
    edges.push({id: p.getAttribute('data-panel-id') || '', panel: nameOf(body),
                col: Math.round(pr.x),
                offset: Math.round(pr.right - last.getBoundingClientRect().right)})
  }

  /*  ★ **오른쪽에 남는 폭** [OWNER 2026-11-23 「more than 40px blank … make the table
      span the card」]. 표(없으면 몸통 안에서 가장 넓은 잎)가 카드 안쪽보다 많이 좁으면
      그만큼이 **빈 터**다 — 1920 의 `Global Yields` 가 982 안에 696 이라 286px 이 비었다.
      ⚠ 40px 까지는 봐 준다 — 고정 폭 표의 마지막 열 여백이 10~14px 이고 그건 빈 터가 아니다. */
  const blanks = []
  for (const p of document.querySelectorAll('[data-panel]')) {
    const body = p.querySelector('[data-panel-body]')
    if (!body) continue
    const inner = body.clientWidth
    const t = body.querySelector('table')
    let w = 0
    if (t) {
      w = Math.round(t.getBoundingClientRect().width)
    } else {
      for (const el of body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect()
        if (r.width > w) w = Math.round(r.width)
      }
    }
    blanks.push({id: p.getAttribute('data-panel-id') || '', panel: nameOf(body),
                 inner, w, blank: inner - w})
  }

  const halfrows = []
  for (const b of document.querySelectorAll('[data-panel-body]')) {
    const dy = b.scrollHeight - b.clientHeight
    if (dy > 0) vscroll.push({panel: nameOf(b), ch: b.clientHeight, sh: b.scrollHeight, dy})
    /*  **반 줄** — 몸통 밑변이 자료 줄의 몸통을 가로지르나. 1px 은 테두리 반올림이라 봐 준다.
        위쪽(머리에 가려 반쯤 들어간 줄)도 같이 센다 — 구른 뒤에도 반 줄이면 안 된다. */
    const bb = b.getBoundingClientRect()
    for (const tr of b.querySelectorAll('tbody tr')) {
      if (tr.querySelectorAll('td').length === 0) continue
      const r = tr.getBoundingClientRect()
      const cutBottom = r.top < bb.bottom - 1 && r.bottom > bb.bottom + 1
      if (cutBottom) {
        halfrows.push({panel: nameOf(b), row: (tr.textContent || '').trim().slice(0, 18),
          rowTop: Math.round(r.top - bb.top), rowBottom: Math.round(r.bottom - bb.top),
          boxH: Math.round(bb.height)})
      }
    }
  }

  //   열 오른쪽 «글자» 끝 — 칸이 아니라 잉크를 잰다.
  const inkR = (el) => {
    const r = document.createRange(); r.selectNodeContents(el)
    const rs = [...r.getClientRects()]
    return rs.length ? Math.round(Math.max(...rs.map((x) => x.right))) : null
  }
  const tables = []
  for (const p of document.querySelectorAll('[data-panel]')) {
    const t = p.querySelector('table'); if (!t) continue
    const ths = [...t.querySelectorAll('thead th')]
    const rows = [...t.querySelectorAll('tbody tr')].filter(
      (tr) => tr.querySelectorAll('td').length === ths.length)
    tables.push({
      panel: (p.querySelector('[data-panel-head]')?.textContent || '').trim().slice(0, 24),
      cols: ths.map((th, i) => {
        const vals = rows.map((tr) => inkR(tr.children[i])).filter((v) => v != null)
        return {
          h: (th.textContent || '').trim(),
          align: getComputedStyle(th).textAlign,
          w: Math.round(th.getBoundingClientRect().width),
          headR: inkR(th),
          valR: vals.length ? [...new Set(vals)] : [],
        }
      }),
    })
  }

  /*  ★★★ **좋/나쁨 색이 «정말로» 떴나** [2026-11-25].
      토큰을 바로 읽으면 안 된다 — `var(--color-success)` 는 글자이고 **그 글자가 규칙에
      닿았는지**가 물음이다. 그래서 같은 토큰을 건 **견본 칸**을 띄워 계산색을 받고,
      화면의 `[data-tone]` 칸이 그 색과 같은지 본다. 평범한 글자색(`--color-text-primary`)
      이면 **색이 안 떴다**는 뜻이다.
      ⚠ 까닭이 실측이다: `app/globals.css` 에 `@stylex;` 가 없어 우리 StyleX CSS 가
        **한 줄도 안 나왔고**, 칸은 클래스를 달고도 rgb(0,0,0) 으로 섰다. 클래스가 붙었나만
        보면 영원히 초록이다 — **계산색**을 봐야 운다. */
  const swatch = (v) => {
    const el = document.createElement('span')
    el.style.color = v
    el.style.position = 'absolute'
    el.style.visibility = 'hidden'
    document.body.appendChild(el)
    const c = getComputedStyle(el).color
    el.remove()
    return c
  }
  const want = {good: swatch('var(--color-success)'), bad: swatch('var(--color-error)')}
  const neutral = swatch('var(--color-text-primary)')
  const tones = []
  for (const el of document.querySelectorAll('[data-tone]')) {
    const k = el.getAttribute('data-tone')
    if (k !== 'good' && k !== 'bad') continue
    tones.push({panel: nameOf(el), tone: k, text: (el.textContent || '').trim().slice(0, 12),
      got: getComputedStyle(el).color, want: want[k], neutral})
  }

  const de = document.scrollingElement
  return {hscroll, vscroll, innerScroll, halfrows, rowsPerPanel, blanks, edges, tables, tones,
    win: {sh: de.scrollHeight, ch: de.clientHeight, sw: de.scrollWidth, cw: de.clientWidth}}
}"""


def head_sha() -> str:
    """지금 HEAD. 시험이 이 글자로 **보고서가 묵었나**를 본다.

    ⚠ 못 읽으면 빈 글자다 — 그러면 시험이 **실패**한다(「모르겠다」를 통과로 안 읽는다).
    """
    try:
        r = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=REPO, capture_output=True, timeout=20)
        return r.stdout.decode().strip() if r.returncode == 0 else ''
    except Exception:
        return ''


def measure(pg, base: str, route: str) -> dict:
    pg.goto(f'{base}/{route}', wait_until='networkidle')
    pg.wait_for_timeout(1600)
    return pg.evaluate(MEASURE)


#: 1440×810 에서 **안쪽 세로 스크롤을 허용한** 패널 [OWNER 2026-11-23].
#  이 목록 밖의 패널이 구르면 실패다 — 「어딘가는 구르겠지」를 막는다.
SCROLL_OK_1440 = ('Curve and Fly', 'Spread', 'Credit', 'Currency', 'Commodities')

#: 표가 선 패널이 그려야 하는 **최소 자료 줄 수** [OWNER 2026-11-23].
#  한 줄까지 눌리면 그건 표가 아니라 흔적이다 — 그렇게 되면 자리 배분을 다시 짜야 한다.
MIN_ROWS = 2

#: 표 오른쪽에 **봐 주는** 빈 폭(px) [OWNER 2026-11-23].
#  고정 폭 표의 마지막 열 여백이 10~14px 이라 그 아래는 빈 터가 아니다.
MAX_BLANK = 40

#: 같은 열에서 **마지막 수 열의 끝**이 벌어져도 되는 폭(px). 반올림 몫만 봐 준다.
EDGE_TOL = 1


def check(d: dict, strict_vscroll: bool) -> list[str]:
    """실패 사유. 빈 목록이면 통과."""
    bad: list[str] = []
    for o in d['hscroll']:
        bad.append('가로 넘침 %s %s.%s  %d ← %d (+%d)'
                   % (o['panel'], o['tag'], o['cls'], o['cw'], o['sw'], o['dx']))
    #   ⚠ 「1440 에서는 다섯만 구른다」는 **2026-11-23 에 지워졌다** — 이제 **아무도 안 구른다**
    #     (들어가는 만큼만 그리고 「외 N」이 나머지를 말한다). 위의 안쪽 스크롤러 검사가
    #     두 폭 모두에서 그것을 센다. `vscroll` 은 보고용으로만 남긴다.
    _ = strict_vscroll
    #   여섯째 — 같은 격자 열의 표 카드는 **마지막 수 열이 같은 자리에서 끝난다**.
    by_col: dict[int, list[dict]] = {}
    for o in d.get('edges', []):
        by_col.setdefault(o['col'], []).append(o)
    for col, items in sorted(by_col.items()):
        if len(items) < 2:
            continue  #   혼자 선 카드는 맞출 상대가 없다
        offs = {i['offset'] for i in items}
        if max(offs) - min(offs) > EDGE_TOL:
            bad.append('마지막 수 열의 끝이 열(x=%d) 안에서 갈린다 — %s'
                       % (col, ' · '.join('%s %dpx' % (i['id'] or i['panel'], i['offset'])
                                          for i in items)))
    for o in d.get('blanks', []):
        if o['blank'] > MAX_BLANK:
            bad.append('표가 카드를 못 채운다 — %s 안쪽 %d ← 표 %d (빈 터 %dpx, 허용 %d)'
                       % (o['panel'], o['inner'], o['w'], o['blank'], MAX_BLANK))
    for o in d.get('rowsPerPanel', []):
        if o['n'] < MIN_ROWS:
            bad.append('줄이 %d 개뿐인 표 — %s (최소 %d) · 한 줄짜리 표는 표가 아니다'
                       % (o['n'], o['panel'], MIN_ROWS))
    for o in d.get('innerScroll', []):
        bad.append('안쪽 스크롤러 — %s %s.%s  %d ← %d (+%d)'
                   % (o['panel'], o['tag'], o['cls'], o['ch'], o['sh'], o['dy']))
    for o in d.get('halfrows', []):
        bad.append('반 줄 — %s 「%s」 줄 %d~%d 인데 상자가 %d 에서 끝난다'
                   % (o['panel'], o['row'], o['rowTop'], o['rowBottom'], o['boxH']))
    if d['win']['sh'] > d['win']['ch']:
        bad.append('창이 세로로 구른다 %d ← %d' % (d['win']['ch'], d['win']['sh']))
    if d['win']['sw'] > d['win']['cw']:
        bad.append('창이 가로로 구른다 %d ← %d' % (d['win']['cw'], d['win']['sw']))

    #   좋/나쁨 칸이 **평범한 글자색**이면 색이 한 번도 안 떴다는 뜻이다(규칙이 안 닿았다).
    #   바닥도 둔다 — 칸이 0 개면 「통과」가 아니라 「못 쟀다」이고, 그건 이 리포가 되풀이한 병이다.
    tones = d.get('tones', [])
    if not tones:
        bad.append('좋/나쁨 칸(`[data-tone]`)이 0 개다 — 못 쟀다(통과가 아니다)')
    for o in tones:
        if o['got'] == o['neutral']:
            bad.append('좋/나쁨 색이 안 떴다 — %s 「%s」 %s 인데 평범한 글자색 %s'
                       % (o['panel'], o['text'], o['tone'], o['got']))
        elif o['got'] != o['want']:
            bad.append('좋/나쁨 색이 토큰과 다르다 — %s 「%s」 %s: %s ≠ %s'
                       % (o['panel'], o['text'], o['tone'], o['got'], o['want']))

    #   열 오른쪽 끝 — 오른쪽 정렬 열만 본다(왼쪽 정렬 이름 열은 끝이 안 맞는 게 정상).
    width_by_head: dict[str, int] = {}
    for t in d['tables']:
        for c in t['cols']:
            if c['align'] not in ('right', 'end'):
                continue
            if len(c['valR']) > 1:
                bad.append('%s · %s 열의 값 오른쪽 끝이 갈린다 %s' % (t['panel'], c['h'], c['valR']))
            if c['valR'] and c['headR'] is not None and abs(c['valR'][0] - c['headR']) > 1:
                bad.append('%s · %s 머리↔값 오른쪽 끝 %dpx 어긋남'
                           % (t['panel'], c['h'], c['valR'][0] - c['headR']))
            prev = width_by_head.get(c['h'])
            if prev is not None and prev != c['w']:
                bad.append('같은 열 `%s` 폭이 패널마다 다르다 %d vs %d' % (c['h'], prev, c['w']))
            width_by_head[c['h']] = c['w']
    return bad


#   ★★★ 묶는 창 / 참고 창의 판정은 **`tools/target.py` 한 자리**에서 온다
#     [OWNER 2026-12-01 10:58]. 이 파일은 제 판단을 안 든다.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import target as _vp  # noqa: E402


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    #   주소는 **환경변수 한 자리**에서 — 워크트리에서 돌릴 때 여기만 바꾼다
    #   (`check_scroll.py::ARGUS_SCROLL_BASE` 와 같은 모양).
    #   RAVEN_HOME_BASE 가 새 이름이고 ARGUS_HOME_BASE 도 **계속 읽는다** — 옛 이름으로
    #   띄워 둔 셸이 조용히 기본값으로 돌아가면 「엉뚱한 서버를 쟀다」가 된다.
    #   ★★★ 기본값은 **이 트리의 한 수**다 [S2a] — `:3179` 는 본 체크아웃이고,
    #     워크트리에서 그것을 재면 **그 트리의 홈**이 초록을 준다.
    sys.path.insert(0, str(REPO / 'tools'))
    import target as _t  # noqa: PLC0415
    _base = _t.resolve_base(env_names=('RAVEN_HOME_BASE', 'ARGUS_HOME_BASE',
                                       'RAVEN_SCROLL_BASE', 'ARGUS_SCROLL_BASE'))
    ap.add_argument('--base', default=_base)
    ap.add_argument('--json', default=str(REPO / 'reports' / 'home_guard.json'))
    ap.add_argument('--sweep', action='store_true', help='다른 화면도 **보고만** 한다')
    ap.add_argument('--plant', action='store_true',
                    help='결함을 **심어** 안쪽 스크롤러 검사가 우는지 본다(초록은 아무것도 증명하지 않는다)')
    a = ap.parse_args(argv)
    #   ★★★ 과녁 대사 [S2b] — 이 자는 `home/now` 한 화면을 재므로 남의 트리를
    #     재면 **그 트리의 홈**이 초록을 준다.
    sys.path.insert(0, str(REPO / 'tools'))
    import target  # noqa: PLC0415
    target.require_target(a.base, who='check_home_scroll')

    out: dict = {'head': head_sha(), 'base': a.base}
    rc = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        if a.plant:
            #   ★ **초록은 아무것도 증명하지 않는다.** 한 패널 몸통을 일부러 짧게 눌러
            #     안쪽 스크롤러를 만들고, 검사가 그걸 집는지 본다.
            pg = b.new_page(viewport={'width': 1440, 'height': 810})
            d0 = measure(pg, a.base, 'home/now')
            clean = len(check(d0, strict_vscroll=False))

            #   ① 안쪽 스크롤러 — ⚠ `!important` 다. `RowFit` 이 키를 **인라인으로** 박으므로
            #      그냥 규칙은 진다(처음에 그래서 심은 결함이 아무 일도 안 했다).
            pg.add_style_tag(
                content='[data-panel-id="cr"] [data-panel-body]{max-height:40px!important}')
            pg.wait_for_timeout(300)
            p1 = [m for m in check(pg.evaluate(MEASURE), strict_vscroll=False)
                  if m.startswith('안쪽 스크롤러')]
            pg.close()

            #   ② 한 줄짜리 표 — 줄을 **지워서** 만든다(CSS 로는 못 만든다).
            pg = b.new_page(viewport={'width': 1440, 'height': 810})
            measure(pg, a.base, 'home/now')
            pg.evaluate('''() => {
              const p = document.querySelector('[data-panel-id="cr"]')
              const trs = [...p.querySelectorAll('tbody tr')]
              for (const tr of trs.slice(1)) tr.remove()
            }''')
            pg.wait_for_timeout(200)
            p2 = [m for m in check(pg.evaluate(MEASURE), strict_vscroll=False)
                  if m.startswith('줄이 ')]
            pg.close()

            #   ③ 카드를 못 채우는 표 — 폭을 **못 박아** 만든다.
            pg = b.new_page(viewport={'width': 1920, 'height': 1080})
            measure(pg, a.base, 'home/now')
            pg.add_style_tag(content='[data-panel-id="gy"] table{width:200px!important}')
            pg.wait_for_timeout(300)
            p3 = [m for m in check(pg.evaluate(MEASURE), strict_vscroll=False)
                  if m.startswith('표가 카드를')]
            pg.close()

            #   ④ 한 카드의 **마지막 수 열만** 당겨 끝을 어긋나게 한다.
            pg = b.new_page(viewport={'width': 1920, 'height': 911})
            measure(pg, a.base, 'home/now')
            pg.add_style_tag(content='[data-panel-id="fx"] table{width:300px!important}')
            pg.wait_for_timeout(300)
            p4 = [m for m in check(pg.evaluate(MEASURE), strict_vscroll=False)
                  if m.startswith('마지막 수 열의 끝')]
            pg.close()
            b.close()

            sys.stdout.write('심기 전 실패 %d\n' % clean)
            sys.stdout.write('① 안쪽 스크롤러 심음 → 잡은 것 %d\n' % len(p1))
            for m in p1[:2]:
                sys.stdout.write('   ✗ %s\n' % m)
            sys.stdout.write('② 한 줄짜리 표 심음 → 잡은 것 %d\n' % len(p2))
            for m in p2[:2]:
                sys.stdout.write('   ✗ %s\n' % m)
            sys.stdout.write('③ 카드를 못 채우는 표 심음 → 잡은 것 %d\n' % len(p3))
            for m in p3[:2]:
                sys.stdout.write('   ✗ %s\n' % m)
            sys.stdout.write('④ 끝이 어긋난 표 심음 → 잡은 것 %d\n' % len(p4))
            for m in p4[:2]:
                sys.stdout.write('   ✗ %s\n' % m)
            ok = clean == 0 and all(len(x) > 0 for x in (p1, p2, p3, p4))
            sys.stdout.write('%s — 검사가 %s\n' % ('PASS' if ok else 'FAIL',
                                                   '넷 다 운다' if ok else '안 운다'))
            return 0 if ok else 1
        #   ★ **주인의 실제 창이 1920×911** 이다(innerHeight 911 · DPR 1 · 2026-11-24).
        #     그 폭이 **첫 자리**이고 1440×810 은 둘째다 — 못 보는 쪽을 먼저 재면
        #     보는 쪽이 조용히 깨진다.
        for w, h in ((1920, 911), (1440, 810)):
            pg = b.new_page(viewport={'width': w, 'height': h})
            d = measure(pg, a.base, 'home/now')
            bad = check(d, strict_vscroll=(w == 1920))
            out[f'{w}x{h}'] = {'route': 'home/now', 'fail': bad, 'raw': d}
            thin = sum(1 for o in d.get('rowsPerPanel', []) if o['n'] < MIN_ROWS)
            wide = sum(1 for o in d.get('blanks', []) if o['blank'] > MAX_BLANK)
            edge = sum(1 for m in bad if m.startswith('마지막 수 열의 끝'))
            sys.stdout.write('── %dx%d ─ 가로 넘침 %d · 안쪽 스크롤러 %d · 반 줄 %d · '
                             '줄 %d개 미만 %d · 빈 터 %d · 끝 어긋남 %d · 실패 %d\n'
                             % (w, h, len(d['hscroll']), len(d.get('innerScroll', [])),
                                len(d.get('halfrows', [])), MIN_ROWS, thin, wide, edge, len(bad)))
            for m in bad:
                sys.stdout.write('   ✗ %s\n' % m)
            #   ★★★ 참고 창(1440)의 결함은 **적되 안 떨어뜨린다** [OWNER 2026-12-01 10:58].
            #     수와 목록은 위에 그대로 찍혔다 — rc 만 안 움직인다.
            if bad:
                if _vp.is_binding(w, h):
                    rc = 1
                else:
                    sys.stdout.write('   ⚠ 위 %d 건은 %s\n' % (len(bad), _vp.REFERENCE_NOTE))
            pg.close()

        if a.sweep:
            sys.path.insert(0, str(HERE / 'tools'))
            from check_screens import routes  # noqa: E402
            sweep = []
            pg = b.new_page(viewport={'width': 1440, 'height': 810})
            for r in routes():
                if r.startswith('docs/') or r == 'home/now':
                    continue
                try:
                    d = measure(pg, a.base, r)
                except Exception as e:  # 화면이 안 뜨는 것은 이 자의 물음이 아니다
                    sweep.append({'route': r, 'error': str(e)[:80]})
                    continue
                if d['hscroll']:
                    worst = max(d['hscroll'], key=lambda o: o['dx'])
                    sweep.append({'route': r, 'n': len(d['hscroll']), 'worst': worst})
            pg.close()
            out['sweep'] = sweep
            sys.stdout.write('\n── 다른 화면(보고만) · 가로 넘침이 있는 화면 %d\n' % len(sweep))
            for s in sweep:
                if 'error' in s:
                    sys.stdout.write('   ?  %-24s %s\n' % (s['route'], s['error']))
                else:
                    sys.stdout.write('   ·  %-24s 칸 %2d · 가장 큰 것 %s +%dpx\n'
                                     % (s['route'], s['n'], s['worst']['panel'][:18], s['worst']['dx']))
        b.close()

    p = pathlib.Path(a.json)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    sys.stdout.write('\n%s\n' % p)
    return rc


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
