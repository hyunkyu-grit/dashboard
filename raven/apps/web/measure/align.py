# -*- coding: utf-8 -*-
"""정렬 자 — **열·패널 가장자리·머리·수**가 어긋난 자리를 센다 (A~H 분류).

    python apps/web/measure/align.py                  # 50화면 × 1920·1440
    python apps/web/measure/align.py --route home/now
    python apps/web/measure/align.py --baseline        # diag/align_before.json
    python apps/web/measure/align.py --diff            # before 와 견준 화면별 표

왜 **또** 자를 두나 — `text_guard.py` 는 「글자가 잘렸나·겹쳤나」를 보고 `curve_widths.py` 는
커브 다섯 탭의 폭만 본다. [OWNER 2026-11-16] 「정렬이 전 화면에서 깨졌다(열·패널 가장자리·
머리·수)」는 **그 둘이 원리상 못 보는 것**이다: 열 폭이 내용대로 흐르거나 머리와 몸통의
왼쪽이 1px 다른 것은 글자가 안 잘려도, 폭이 안 넘쳐도 **눈에는 어긋나 보인다**.

★★★ **분류를 코드가 들고 있다.** 결함마다 뿌리를 A~H 로 붙여서 센다 — 「몇 건」이 아니라
  「**어느 뿌리가 몇 건**」이어야 고칠 자리가 나온다. 이 리포에서 980건이 CSS 한 줄이었다
  (`docs/audit_2026-11-12/CONFORMANCE_AUDIT.md` §0.2 #1) — 건수는 크고 자리는 하나였다.

  A  공유 간격 램프 없음 / 박은 수       (DOM 으로 안 보인다 — `--static` 이 CSS 를 센다)
  B  표 열 폭이 고정이 아니다            (`table-layout: auto`)
  C  수 칸이 오른쪽 정렬이 아니거나 tabular 가 아니다
  D  패널 머리와 몸통의 가로 여백이 다르다
  E  flex/grid 자식에 `min-width: 0` 이 없어 밀린다
  F  `box-sizing`·테두리 폭이 섞여 가장자리가 움직인다
  G  그림의 안쪽 여백이 패널 여백과 다르다
  H  그 밖 — 열 왼쪽이 줄마다 다르다 · 창이 구른다

⚠ **잎만·보이는 것만 센다.** 숨은 패널(`display:none`·너비 0)은 자가 재면 전부 0 으로 나와
  거짓 결함이 된다. 접힌 `<details>`(계보 패널)도 안 본다 — 닫힌 것은 어긋날 자리가 없다.
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from routes import ia_routes  # noqa: E402  — 화면 목록은 IA 한 곳에서만

WEB = pathlib.Path(__file__).resolve().parent.parent
REPO = WEB.parent.parent
DIAG = REPO / 'diag'
BASE = 'http://127.0.0.1:3177'
#   오너 명세가 못박은 둘. `text_guard` 의 1200 은 여기서 안 본다 — 명세가 말하는 폭이 아니다.
VIEWPORTS = [(1920, 1080), (1440, 900)]
ROUTES = ia_routes()

PROBE = r"""() => {
  const out = []
  const push = (cls, sel, what, got, want) => out.push({ cls, sel, what, got, want })

  /* 보이나 — 자가 0 을 재고 「어긋났다」고 적는 것을 막는다. */
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }

  function selOf(el) {
    const bits = []
    for (let n = el; n && n.nodeType === 1 && bits.length < 4; n = n.parentElement) {
      let s = n.tagName.toLowerCase()
      if (n.id) { bits.unshift(s + '#' + n.id); break }
      const cls = (n.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2)
      if (cls.length) s += '.' + cls.join('.')
      bits.unshift(s)
    }
    return bits.join('>')
  }

  /* 내용 상자의 왼쪽 — 테두리와 여백을 **빼고** 글자가 실제로 서는 x.
     ★ 가장자리를 `rect.left` 로만 재면 여백이 다른 둘이 「같다」로 나온다. */
  const contentLeft = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.left + parseFloat(cs.borderLeftWidth || 0) + parseFloat(cs.paddingLeft || 0)
  }

  /* ── H · 창 스크롤 ───────────────────────────────────────────────────── */
  const se = document.scrollingElement
  if (se && se.scrollHeight > window.innerHeight + 1) {
    push('H', 'document', 'page-scroll', se.scrollHeight, window.innerHeight)
  }

  /* ── 표 — B · C · H(열 왼쪽) ─────────────────────────────────────────── */
  for (const t of document.querySelectorAll('table')) {
    if (!shown(t)) continue
    const sel = selOf(t)
    const cs = getComputedStyle(t)

    // B — 머리가 있는 표만 본다. 머리 없는 한 줄 띠는 「열」이 없다.
    //     ⚠ `thead th` 로만 세면 **머리를 `thead` 없이 쓴 표를 못 본다**(실측: macro/global
    //       3표 중 1표). 범위가 좁은 가드는 고친 자리만 지킨다 ⇒ `th` 아무 데나로 센다.
    const heads = t.querySelectorAll('th')
    if (heads.length > 0 && cs.tableLayout !== 'fixed') {
      push('B', sel, 'table-layout', cs.tableLayout, 'fixed')
    }

    // C — 수 칸의 정렬과 tabular. **셀 하나마다** 세지 않고 «열»로 센다(같은 뿌리 한 건).
    const rows = [...t.querySelectorAll('tbody tr')].filter(shown)
    const numericCol = new Map()   // 열 index -> {num, cells}
    for (const tr of rows) {
      const cells = [...tr.children]
      cells.forEach((td, i) => {
        const txt = (td.textContent || '').trim()
        if (!txt) return
        // 수로 읽히는 칸 — 숫자가 있고 한글·라틴 낱말이 섞이지 않은 것.
        const isNum = /\d/.test(txt) && /^[\s+\-−–—]?[\d.,]+\s*(%|bp|원|억|조)?$/.test(txt)
        if (!isNum) return
        if (!numericCol.has(i)) numericCol.set(i, [])
        numericCol.get(i).push(td)
      })
    }
    /* ★★★ **줄 이름 열을 수 열로 세지 않는다.** 실측 2026-11-16: 앞 판이 낸 C 6건은 전부
       거짓이었다 — `cal/issuance` 의 만기 열(`30 · 3 · 2 · 5 · 10`)과 회차처럼 **이름이
       마침 숫자인 칸**이다. 그건 왼쪽 정렬이 맞다(코이핀도 첫 열은 줄 이름이다).
       ⇒ 조건 둘: ① **첫 열은 줄 이름**이라 본다 ② 그 열의 빈칸 아닌 것 중 **6할 이상**이
         수여야 수 열이다. 자가 과하게 울면 다음 사람이 자를 끈다 — 이 리포의 상시 병이다. */
    const bodyRowCount = rows.length
    for (const [i, cells] of [...numericCol].filter(([i, cs]) =>
           i > 0 && cs.length >= 2 && cs.length / Math.max(bodyRowCount, 1) >= 0.6)) {
      const td = cells[0]
      const c = getComputedStyle(td)
      // `start` 는 ltr 에서 left 다 — 계산값이 그대로 나오므로 둘 다 본다.
      const align = c.textAlign === 'start' ? 'left' : c.textAlign
      // 행렬 칸은 **가운데**가 명세다(동결 결정) — center 는 통과시킨다.
      if (align !== 'right' && align !== 'center') {
        push('C', sel + ' td:nth-child(' + (i + 1) + ')', 'text-align', c.textAlign, 'right')
      }
      if (!/tabular-nums/.test(c.fontVariantNumeric || '')) {
        push('C', sel + ' td:nth-child(' + (i + 1) + ')', 'font-variant-numeric',
             c.fontVariantNumeric || 'normal', 'tabular-nums')
      }
      // 머리와 몸통의 정렬이 다르면 열이 「어긋나 보인다」 — 값이 같은 쪽이어도 자로는 다르다.
      const th = t.querySelectorAll('thead tr:last-child > *')[i]
      if (th) {
        const ta = getComputedStyle(th).textAlign
        const thAlign = ta === 'start' ? 'left' : ta
        if (thAlign !== align) {
          push('H', sel + ' col' + (i + 1), 'th-vs-td-align', thAlign + ' vs ' + align, 'same')
        }
      }
    }

    // H — 열의 **왼쪽 x 가 줄마다 같은가**. 고정 폭이 아니면 여기가 흔들린다.
    if (rows.length > 1) {
      const xs = new Map()
      for (const tr of rows.slice(0, 40)) {
        [...tr.children].forEach((td, i) => {
          if (!shown(td)) return
          const x = Math.round(td.getBoundingClientRect().left * 100) / 100
          if (!xs.has(i)) xs.set(i, new Set())
          xs.get(i).add(x)
        })
      }
      for (const [i, set] of xs) {
        if (set.size > 1) {
          const v = [...set]
          const spread = Math.max(...v) - Math.min(...v)
          if (spread > 0.5) {
            push('H', sel + ' col' + (i + 1), 'col-left-spread', spread, 0)
          }
        }
      }
    }
  }

  /* ── 패널 — D · G ─────────────────────────────────────────────────────── */
  for (const p of document.querySelectorAll('.sr-panel')) {
    if (!shown(p)) continue
    // 접힌 `<details>` 는 몸통이 없다 — 어긋날 자리가 아니다.
    if (p.tagName === 'DETAILS' && !p.open) continue
    const sel = selOf(p)
    const head = p.querySelector(':scope > header, :scope > summary')
    /* ★★★ 몸통을 `.sr-panel-body` **로만** 찾으면 그 표를 안 쓰는 패널이 **조용히 안 재진다**
       — 실측 2026-11-16 `curve/curve` 는 패널 1개 중 `.sr-panel-body` **0개**(`.cv-root` 가
       제 몸통을 따로 짓는다). 이 리포의 「범위가 좁은 가드」 병이고, 그대로 두면 커브 섹션
       전체가 「결함 0」으로 보고된다. ⇒ 없으면 **머리 다음 형제**를 몸통으로 보고 재고,
       「공유 부품을 안 쓴다」 자체를 H 로 적는다(Phase 1 이 닫을 자리다). */
    let body = p.querySelector('.sr-panel-body')
    if (!body && head && head.nextElementSibling) {
      body = head.nextElementSibling
      push('H', sel, 'panel-body-unmarked', body.className || body.tagName, '.sr-panel-body')
    }
    if (head && body && shown(head) && shown(body)) {
      /* ── D — **글자의 선**으로 잰다 (2026-11-16 전면 수정) ───────────────────
         ⛔ 앞 판은 「머리 content-left ↔ 몸통 content-left」를 견뎠고 **56건을 냈는데
            전부 거짓이었다.** 이 리포의 표는 **일부러** 패널 가장자리까지 나간다
            (`globals.css:608` 이 `.sr-table` 을 −12px 로 밀어낸다) ⇒ 표를 몸통으로 쓰는
            패널은 상자로 재면 늘 12px 어긋나 보이는데, **글자로 재면 정상 패널과 똑같다**:
            실측에서 정상 `fx/fx` 와 「어긋났다」던 `curve/rates` 가 **둘 다** 제목 +13 ·
            칸 글자 +9 였다. 그리고 전 화면 **284패널의 제목 Δ 가 예외 없이 13** 이다.
         ⇒ 사람이 보는 것은 상자가 아니라 글자의 선이다. 기대값은 **토큰에서 읽는다**
            (수를 박으면 램프가 바뀔 때 자가 조용히 낡는다):
              제목 글자 = 테두리 + `--spacing-3` · 첫 열 칸 글자 = 테두리 + `--spacing-2`  */
      const rs = getComputedStyle(document.documentElement)
      const sp3 = parseFloat(rs.getPropertyValue('--spacing-3')) || 12
      const sp2 = parseFloat(rs.getPropertyValue('--spacing-2')) || 8
      const bw = parseFloat(getComputedStyle(p).borderLeftWidth) || 0
      const pr2 = p.getBoundingClientRect()
      const textLeft = (el) => {
        if (!el) return null
        const rg = document.createRange(); rg.selectNodeContents(el)
        const rr = [...rg.getClientRects()].filter(x => x.width > 0)
        return rr.length ? rr[0].left : null
      }
      const h2 = head.querySelector('h2')
      const hx = textLeft(h2)
      if (hx !== null) {
        const d = Math.round((hx - pr2.left - bw - sp3) * 10) / 10
        if (Math.abs(d) > 0.5) push('D', sel, 'head-text-left', d, 0)
      }
      const tbl = p.querySelector('table.sr-table')
      const cell0 = tbl ? tbl.querySelector('tbody tr > :first-child') : null
      /* ⚠ 두 가지는 **재면 안 된다**(실측 2026-11-16 — 앞 판이 둘 다 결함으로 셌다):
           ① `sr-only` — 눈에 안 보이는 읽기 전용 글(체크 열의 「그림에 올리기」). 보이지
              않는 글자의 왼쪽은 사람이 못 본다 ⇒ home/now 12건이 전부 이것이었다.
           ② 가운데 정렬 칸 — 글자가 여백 선에 설 **이유가 없다**(행렬 결정이 그렇게 시켰다).
              `curve/*` 의 Δ=1 이 이것이다. */
      const srOnly = !!(cell0 && cell0.querySelector('.sr-only')) ||
                     !!(cell0 && cell0.classList.contains('sr-only'))
      const c0a = cell0 ? getComputedStyle(cell0).textAlign : ''
      const centered = c0a === 'center'
      const cx = (srOnly || centered) ? null : textLeft(cell0)
      if (cx !== null) {
        const d = Math.round((cx - pr2.left - bw - sp2) * 10) / 10
        if (Math.abs(d) > 0.5) push('D', selOf(cell0), 'first-col-text-left', d, 0)
      }

      /* G — 그림의 왼쪽이 몸통 내용 왼쪽과 맞나. 표는 가장자리까지 쓰는 것이 설계라 뺀다.
         ★★★ **캔버스를 직접 재면 안 된다.** 실측 2026-11-16: 그림은 `lightweight-charts`
           캔버스이고 몸통에서 **깊이 8**에 있다(앞 판의 `:scope > svg` 는 **한 번도 안 맞았고**
           증명에서 G 만 조용했다). 게다가 LWC 는 가격축을 **제 판(pane)**으로 따로 두므로
           캔버스 왼쪽은 패널 여백과 **설계상** 안 맞는다 — 그걸 재면 전부 거짓 결함이다.
         ⇒ 재야 하는 것은 그림이 **얹힌 자리**(몸통의 직계 자식)다. 거기서 어긋나면 그림 띠가
           표·제목과 다른 선에서 시작한다. 작은 아이콘(lucide svg)은 120px 문턱으로 뺀다. */
      const mounts = new Set()
      for (const g of body.querySelectorAll('canvas, svg')) {
        if (!shown(g) || g.getBoundingClientRect().width < 120) continue
        let top = g
        for (let n = g; n && n.parentElement && n.parentElement !== body; n = n.parentElement) top = n.parentElement
        if (top !== g || g.parentElement === body) mounts.add(top)
      }
      /* ⚠ **몸통의 첫 자식만** 견준다. 실측 2026-11-16: `curve/curve` 의 몸통은 2열 격자이고
         둘째 칸의 왼쪽은 1054px — 몸통 왼쪽(189)과 **865px 달라야 맞다.** 앞 판은 그걸
         결함 2건으로 셌다(거짓). 격자 칸이 제 자리에서 시작하는 것은 어긋남이 아니다. */
      for (const m of mounts) {
        if (!shown(m) || m !== body.firstElementChild) continue
        const d = Math.abs(m.getBoundingClientRect().left - contentLeft(body))
        if (d > 1.5) push('G', selOf(m), 'chart-mount-vs-body-left', Math.round(d * 100) / 100, 0)
      }
    }
  }

  /* ── E · F — flex/grid 자식과 상자 셈 ──────────────────────────────────── */
  const seenE = new Set()
  for (const el of document.querySelectorAll('.sr-panel, .sr-panel *, main, main *')) {
    if (!shown(el)) continue
    const par = el.parentElement
    if (!par) continue
    const pcs = getComputedStyle(par)
    const isFG = /flex|grid/.test(pcs.display)
    const cs = getComputedStyle(el)

    // F — 상자 셈이 섞이면 같은 폭 선언이 다른 가장자리를 낸다.
    if (cs.boxSizing !== 'border-box') {
      push('F', selOf(el), 'box-sizing', cs.boxSizing, 'border-box')
    }

    // E — flex/grid 자식이 `min-width: auto` 인 채로 **실제로 넘칠 때**만 센다.
    //     선언이 없는 것 자체는 결함이 아니다(안 넘치면 안 밀린다) — 「울릴 때만 울린다」.
    if (isFG && cs.minWidth === 'auto' && el.scrollWidth > el.clientWidth + 1) {
      const s = selOf(el)
      if (!seenE.has(s)) { seenE.add(s); push('E', s, 'overflow-no-min-width', el.scrollWidth - el.clientWidth, 0) }
    }
  }

  return out
}"""


def measure(only: str | None) -> dict:
    routes = [r for r in ROUTES if not only or only in r]
    res: dict = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for w, h in VIEWPORTS:
            ctx = b.new_context(viewport={'width': w, 'height': h})
            pg = ctx.new_page()
            for r in routes:
                key = f'{r}@{w}x{h}'
                try:
                    resp = pg.goto(f'{BASE}/{r}', wait_until='networkidle', timeout=45_000)
                    status = resp.status if resp else 0
                except Exception as e:  # noqa: BLE001 — 안 뜨는 화면도 **적고** 넘어간다
                    res[key] = {'status': 0, 'error': str(e)[:160], 'defects': []}
                    continue
                pg.wait_for_timeout(450)  # 그림이 그려질 틈 — 캔버스는 레이아웃 뒤에 선다
                try:
                    d = pg.evaluate(PROBE)
                except Exception as e:  # noqa: BLE001
                    res[key] = {'status': status, 'error': str(e)[:160], 'defects': []}
                    continue
                res[key] = {'status': status, 'defects': d}
                print(f'  {key:44s} {status}  결함 {len(d)}')
            ctx.close()
        b.close()
    return res


CLASSES = 'ABCDEFGH'


def counts(res: dict) -> dict:
    out: dict = {c: 0 for c in CLASSES}
    for v in res.values():
        for d in v.get('defects', []):
            out[d['cls']] = out.get(d['cls'], 0) + 1
    return out


def per_screen(res: dict) -> dict:
    out: dict = {}
    for k, v in res.items():
        out[k] = len(v.get('defects', []))
    return out


def report(res: dict) -> None:
    c = counts(res)
    print('\n' + '=' * 72)
    print('뿌리별 건수')
    names = {
        'A': '간격 램프 없음(정적 자가 센다)', 'B': '표 열 폭 고정 아님',
        'C': '수 칸 정렬·tabular', 'D': '패널 머리↔몸통 여백',
        'E': 'min-width:0 없어 넘침', 'F': 'box-sizing 섞임',
        'G': '그림 여백 ≠ 패널 여백', 'H': '그 밖(열 왼쪽·창 스크롤·머리↔몸통 정렬)',
    }
    for k in CLASSES:
        print(f'  {k}  {c.get(k, 0):6d}  {names[k]}')
    print(f'  합  {sum(c.values()):6d}')
    top = sorted(((v, k) for k, v in c.items() if v), reverse=True)[:3]
    if top:
        print('\n가장 많은 뿌리 셋: ' + ' · '.join(f'{k}({v})' for v, k in top))
    bad = [(n, k) for k, n in per_screen(res).items() if n]
    bad.sort(reverse=True)
    print(f'\n결함 있는 화면 {len(bad)}/{len(res)} — 많은 쪽 12')
    for n, k in bad[:12]:
        print(f'  {n:5d}  {k}')


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--route', help='이 글자가 든 화면만')
    ap.add_argument('--baseline', action='store_true', help='diag/align_before.json 으로 저장')
    ap.add_argument('--out', help='저장할 파일 이름(기본 diag/align_after.json)')
    ap.add_argument('--diff', action='store_true', help='before 와 견준다')
    a = ap.parse_args(argv)

    res = measure(a.route)
    report(res)

    DIAG.mkdir(exist_ok=True)
    name = 'align_before.json' if a.baseline else (a.out or 'align_after.json')
    (DIAG / name).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'\n→ {DIAG / name}')

    if a.diff:
        before = json.loads((DIAG / 'align_before.json').read_text(encoding='utf-8'))
        b, n = counts(before), counts(res)
        print('\n뿌리   앞 → 뒤')
        for k in CLASSES:
            if b.get(k) or n.get(k):
                print(f'  {k}  {b.get(k, 0):6d} → {n.get(k, 0):6d}')
        print(f'  합  {sum(b.values()):6d} → {sum(n.values()):6d}')

    #   A~F 가 0 이어야 통과다. H 는 「열 왼쪽」처럼 B 가 닫히면 같이 닫히는 것과
    #   창 스크롤이 섞여 있어 **따로** 보고하고 게이트에는 창 스크롤만 넣는다.
    c = counts(res)
    hard = sum(c.get(k, 0) for k in 'BCDEF')
    scroll = sum(1 for v in res.values() for d in v.get('defects', []) if d['what'] == 'page-scroll')
    if hard or scroll:
        print(f'\n⛔ B~F {hard}건 · 창 스크롤 {scroll}화면')
        return 1
    print('\n초록 — B~F 0 · 창 스크롤 0')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
