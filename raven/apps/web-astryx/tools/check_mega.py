# -*- coding: utf-8 -*-
"""메가 메뉴 **행동 시험** + 표지 그림 **결정성 시험**.

[OWNER 2026-11-17] 가 못 박은 검사들이다:
  · 머물면 지연 뒤 열린다 · 방아쇠 → 패널로 옮겨도 **안 닫힌다** · 둘 다 떠나면 닫힌다
  · 방아쇠끼리 옮기면 내용이 **바뀐다** · Esc 로 닫고 **초점이 방아쇠로 돌아온다**
  · 하위가 하나인 항목은 **패널이 없다**
  · 1440 과 1024 에서 패널이 **어디에도 안 잘린다** + 스샷
  · 표지 그림이 **메뉴마다 다른 파일**이고 그 파일이 **실제로 뜬다**(깨진 그림 0)
  · 문으로 줄인 섹션에서 **화면이 안 사라졌다** — 메뉴는 4~6, **탭 줄은 전부**

★ 초록이 아무것도 증명하지 않게 하려고 **심은 결함**을 같이 돌린다(`--prove`):
  지연을 0 으로 보고 「열렸나」를 재면 안 되는 것, 패널을 지우고 재면 빨개지는 것.
"""
from __future__ import annotations

import argparse
import os
import pathlib
import sys

from playwright.sync_api import Page, sync_playwright

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

#   ★ 베이스 주소를 **박지 않는다**(2026-11-24). :3179 로 박혀 있어서 워크트리의
#     서버(:3189)를 못 재고, 고치지 않으면 **옆 워크트리의 낡은 화면을 재서** 통과나
#     실패를 냈다 — 레인마다 제 포트를 쓰는 리포에서 박힌 포트는 「다른 것을 재는」 자다.
#   RAVEN_BASE 가 새 이름이고 ARGUS_BASE 도 **계속 읽는다**(check_home_scroll 과 같은 모양).
BASE = (os.environ.get('RAVEN_BASE')
        or os.environ.get('ARGUS_BASE')
        or 'http://127.0.0.1:3179')
HERE = pathlib.Path(__file__).resolve().parent.parent
SHOTS = HERE.parent.parent / 'diag' / 'mega'

#   방아쇠 — 메가 메뉴는 **단추**이고(패널을 연다) 하위가 하나인 항목은 `<a>` 다.
#   ⚠ `.astryx-top-nav-mega-menu` 는 **단추에도** 붙는다 — 패널을 그 글자로 찾으면
#     방아쇠를 패널로 착각해 「언제나 열려 있다」가 된다(2026-11-17 에 밟았다).
TRIGGER = 'button.astryx-top-nav-mega-menu'
#   패널 — 실측: `.astryx-popover`(1440 에서 960x398 · top 48 = 내비 바로 아래).
PANEL = '.astryx-popover'


def panel_text(pg: Page) -> str:
    """열려 있는 패널의 글. 안 열렸으면 빈 글자."""
    return pg.evaluate(
        """(sel) => {
          const els = [...document.querySelectorAll(sel)]
          const open = els.filter((e) => {
            const r = e.getBoundingClientRect()
            return r.width > 50 && r.height > 50 && getComputedStyle(e).visibility !== 'hidden'
          })
          return open.map((e) => e.textContent.replace(/\\s+/g, ' ').trim()).join(' | ')
        }""",
        PANEL,
    )


def clipped(pg: Page) -> list[dict]:
    """패널을 **자르는 조상**이 있나 — `overflow` 가 가시가 아니고 패널이 그 밖으로 나간다."""
    return pg.evaluate(
        """(sel) => {
          const el = [...document.querySelectorAll(sel)].find((e) => {
            const r = e.getBoundingClientRect()
            return r.width > 50 && r.height > 50
          })
          if (!el) return [{why: 'panel-not-open'}]
          const pr = el.getBoundingClientRect()
          const bad = []
          for (let p = el.parentElement; p; p = p.parentElement) {
            const cs = getComputedStyle(p)
            const hides = cs.overflow !== 'visible' || cs.overflowX !== 'visible' ||
              cs.overflowY !== 'visible'
            if (!hides) continue
            const r = p.getBoundingClientRect()
            if (pr.bottom > r.bottom + 1 || pr.right > r.right + 1 ||
                pr.top < r.top - 1 || pr.left < r.left - 1) {
              bad.push({tag: p.tagName, cls: String(p.className).slice(0, 40),
                        of: cs.overflow, panel: Math.round(pr.bottom), box: Math.round(r.bottom)})
            }
          }
          return bad
        }""",
        PANEL,
    )


CARD_JS = """
() => {
  const pop = [...document.querySelectorAll('.astryx-popover')].find((e) => {
    const r = e.getBoundingClientRect(); return r.width > 50 && r.height > 50
  })
  if (!pop) return null
  //   표지 그림은 **`img`** 다(오너가 준 파일). 패널 안의 `svg` 는 항목 타일의 아이콘이다.
  const svg = pop.querySelector('img')
  if (!svg) return null
  const card = svg.closest('.astryx-card') || svg.parentElement.parentElement.parentElement
  const grid = pop.querySelector('.astryx-grid')
  const link = [...pop.querySelectorAll('a')].find((a) => a.textContent.includes('Open'))
  const cr = card.getBoundingClientRect()
  const sr = svg.getBoundingClientRect()
  const gr = grid ? grid.getBoundingClientRect() : null
  const lr = link ? link.getBoundingClientRect() : null
  return {
    gapRight: Math.round(cr.right - sr.right),
    gapLeft: Math.round(sr.left - cr.left),
    artRatio: +(sr.width / sr.height).toFixed(3),
    cardH: Math.round(cr.height),
    gridH: gr ? Math.round(gr.height) : null,
    linkFromBottom: lr ? Math.round(cr.bottom - lr.bottom) : null,
  }
}
"""


def check_card(pg: Page, width: int, fail: list[str]) -> None:
    """표지 카드 — [OWNER 2026-11-17] 가 못 박은 넷을 **수로** 지킨다."""
    g = pg.evaluate(CARD_JS)
    if g is None:
        fail.append(f'[{width}] 표지 카드를 못 찾았다')
        return
    #   ① 그림이 카드 안쪽 폭을 **꽉** 채운다(오너가 본 「오른쪽 회색 틈」)
    if g['gapLeft'] != 0 or g['gapRight'] != 0:
        fail.append(f"[{width}] 그림 옆에 틈: 왼쪽 {g['gapLeft']} 오른쪽 {g['gapRight']}")
    #   ② 비율 — 받은 그림의 **제 비율**(336/240 = 1.4)이다. 4:3 을 강제하면 좌우가 잘린다.
    if abs(g['artRatio'] - 336 / 240) > 0.03:
        fail.append(f"[{width}] 그림 비율이 원본(1.4)과 다르다: {g['artRatio']}")
    #   ③ 카드 높이 = 왼쪽 격자 높이(오너가 본 「글 아래 빈 자리」)
    if g['gridH'] is not None and abs(g['cardH'] - g['gridH']) > 2:
        fail.append(f"[{width}] 카드 높이 {g['cardH']} ≠ 격자 높이 {g['gridH']}")
    #   ④ 링크가 **바닥**에 붙는다
    if g['linkFromBottom'] is None or g['linkFromBottom'] > 32:
        fail.append(f"[{width}] 링크가 바닥에서 {g['linkFromBottom']} 떨어져 있다")


ART_JS = """
() => {
  const pop = [...document.querySelectorAll('.astryx-popover')].find((e) => {
    const r = e.getBoundingClientRect(); return r.width > 50 && r.height > 50
  })
  if (!pop) return null
  const img = pop.querySelector('img')
  if (!img) return {src: null}
  return {
    src: img.getAttribute('src'),
    alt: img.getAttribute('alt'),
    //   **뜬 그림인가** — 못 받으면 둘 다 0 이다(깨진 그림은 조용하다).
    natural: img.naturalWidth + 'x' + img.naturalHeight,
    fit: getComputedStyle(img).objectFit,
  }
}
"""


def run(pg: Page, width: int, fail: list[str]) -> None:
    pg.set_viewport_size({'width': width, 'height': 900})
    pg.goto(f'{BASE}/home/now', wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(2500)

    trig = pg.locator(TRIGGER)
    n = trig.count()
    if n < 2:
        fail.append(f'[{width}] 방아쇠가 {n}개 — 메가 메뉴가 안 섰다')
        return

    #   ① 머물면 열린다(지연 뒤). 80ms 라 0.4초면 넉넉하다.
    trig.nth(1).hover()
    pg.wait_for_timeout(400)
    first = panel_text(pg)
    if not first:
        fail.append(f'[{width}] 머물렀는데 패널이 안 열렸다')
        return

    #   ② 방아쇠 → 패널로 커서를 옮겨도 **안 닫힌다**(사이의 틈을 건너간다).
    pan = pg.locator(PANEL).first
    bb = pan.bounding_box()
    if bb:
        pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=8)
        pg.wait_for_timeout(400)
        if not panel_text(pg):
            fail.append(f'[{width}] 패널로 커서를 옮기니 닫혔다')

    #   ②-b 표지 카드 기하
    check_card(pg, width, fail)

    #   ③ 안 잘리나 + 스샷
    bad = clipped(pg)
    if bad:
        fail.append(f'[{width}] 패널을 자르는 조상: {bad[:2]}')
    SHOTS.mkdir(parents=True, exist_ok=True)
    pg.screenshot(path=str(SHOTS / f'panel_{width}.png'))

    #   ④ 방아쇠끼리 옮기면 내용이 바뀐다.
    trig.nth(2).hover()
    pg.wait_for_timeout(400)
    second = panel_text(pg)
    if not second:
        fail.append(f'[{width}] 옆 방아쇠로 옮기니 패널이 사라졌다')
    elif second == first:
        fail.append(f'[{width}] 방아쇠를 바꿨는데 패널 내용이 같다')
    else:
        pg.screenshot(path=str(SHOTS / f'panel_{width}_second.png'))

    #   ⑤ Esc — 닫히고 **초점이 방아쇠로** 돌아온다.
    trig.nth(2).focus()
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(400)
    if not panel_text(pg):
        fail.append(f'[{width}] Enter 로 안 열렸다(글쇠 길)')
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(400)
    if panel_text(pg):
        fail.append(f'[{width}] Esc 를 눌렀는데 패널이 남았다')
    focused = pg.evaluate(
        "() => document.activeElement?.textContent?.trim().slice(0, 20) ?? ''"
    )
    want = trig.nth(2).text_content() or ''
    if focused and want and focused not in want.strip():
        fail.append(f'[{width}] Esc 뒤 초점이 방아쇠가 아니다: {focused!r} vs {want.strip()!r}')

    #   ⑥ 떠나면 닫힌다.
    #   ⚠ 커서를 **한 번에 점프**시키면 떠나는 사건이 안 난다(실측 2026-11-17: 패널이
    #     안 닫혔다고 빨개졌는데 제품이 아니라 **이 시험**이 틀렸다). 단계로 옮긴다.
    trig.nth(1).hover()
    pg.wait_for_timeout(300)
    pg.mouse.move(width // 2, 860, steps=8)
    pg.wait_for_timeout(800)
    if panel_text(pg):
        fail.append(f'[{width}] 둘 다 떠났는데 패널이 안 닫혔다')

    #   ⑥-b 표지 그림 — 메뉴마다 **다른 파일**이고 **실제로 뜬다**
    if width == 1440:
        seen: dict[str, str] = {}
        #   그림을 **안 적은** 섹션 — 실패가 아니라 적어만 둔다(끝에 한 줄).
        noart: list[str] = []
        for i in range(trig.count()):
            name = (trig.nth(i).text_content() or '').strip()
            trig.nth(i).hover()
            pg.wait_for_timeout(400)
            art = pg.evaluate(ART_JS)
            #   ★★★ **안 적은 것은 결함이 아니다** [OWNER 2026-11-24].
            #     그림 여덟은 **오너가 손으로 그린 것**이고 TODAY·ORDERBOOK 몫은 아직
            #     없다. `meta.ts` 의 `art` 는 선택이고(`art?: string`), 안 적으면
            #     `MegaPanel` 이 `img` 를 아예 안 그린다 ⇒ 자가 「없다」로 울리면
            #     **그리지도 않은 그림을 내놓으라**는 말이 된다.
            #   ⇒ 규칙: **적었으면 떠야 한다.** 안 적었으면 지나간다.
            #   ⚠ 「적었는데 404」는 여전히 잡힌다 — 그때도 `img` 는 서고 `src` 가
            #     있으며 `naturalWidth` 만 0 이다(아래 `natural == '0x0'`).
            if art is None or art.get('src') is None:
                noart.append(name)
                print(f'    {name:<10s} → (표지 그림 없음 — 적지 않았다)')
                continue
            if art['natural'] == '0x0':
                fail.append(f'[{width}] {name}: 그림을 못 받았다({art["src"]})')
            if art['fit'] != 'cover':
                fail.append(f'[{width}] {name}: object-fit 이 {art["fit"]} 다')
            if name and name not in art['alt']:
                fail.append(f'[{width}] {name}: alt 가 {art["alt"]!r} 다')
            if art['src'] in seen.values():
                fail.append(f'[{width}] {name}: {art["src"]} 를 이미 {seen} 가 쓴다')
            seen[name] = art['src']
            print(f'    {name:<10s} → {art["src"]}  {art["natural"]}')
        if noart:
            print(f'    (표지 그림 없는 섹션 {len(noart)}: {" · ".join(noart)} '
                  '— 오너가 그리면 `meta.ts` 에 한 줄)')
        #   ★ 2026-11-24: **여덟에서 일곱**이 됐다. [OWNER] 가 NEWS 자리에 ORDERBOOK 을
        #     세웠고(`(shell)/layout.tsx::SWAP`) ORDERBOOK 은 **하위 탭이 없다** ⇒ 메가
        #     메뉴가 아니라 그냥 링크다 ⇒ 표지 그림을 받을 자리도 없다.
        #     NEWS 의 `meta.ts` 줄(그림 포함)은 **남아 있다** — `/news/live`·`/news/archive`
        #     주소가 살아 있어서다. 그래서 「그림 파일 수」로 세면 여덟이 나오고 틀린다.
        #     ⇒ 세는 것은 **실제로 뜨는 메가 메뉴**다.
        if len(seen) != 7:
            fail.append(f'[{width}] 메가 메뉴가 {len(seen)}개 — 일곱이어야 한다')

    #   ⑦ 하위가 하나인 항목은 **패널이 없다** — 그런 항목은 `<a>` 로 선다.
    plain = pg.evaluate(
        """() => [...document.querySelectorAll('.astryx-top-nav a.astryx-top-nav-item')]
             .map((a) => a.textContent.trim())"""
    )
    for name in plain:
        a = pg.locator('.astryx-top-nav a.astryx-top-nav-item', has_text=name).first
        a.hover()
        pg.wait_for_timeout(500)
        if panel_text(pg):
            fail.append(f'[{width}] 그냥 링크 {name!r} 에 패널이 떴다')
        break


def prove() -> int:
    """심은 결함에 **빨개지나** — 초록이 뜻을 가지려면 이게 먼저다."""
    bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        pg = br.new_context(viewport={'width': 1440, 'height': 900}).new_page()
        pg.goto(f'{BASE}/home/now', wait_until='domcontentloaded', timeout=60000)
        pg.wait_for_timeout(2500)
        trig = pg.locator(TRIGGER)
        #   ① 머물지 **않고** 재면 「안 열렸다」가 나와야 한다
        if panel_text(pg):
            print('  심은 결함 ①: 커서를 안 올렸는데 패널이 열려 있다 — 검사가 못 쓴다')
            bad += 1
        else:
            print('  심은 결함 ① 통과: 안 올리면 안 열린다')
        #   ② 열고 **바로** 재면 열려 있어야 한다(검사기가 실제로 뭔가를 본다)
        trig.nth(1).hover()
        pg.wait_for_timeout(400)
        if not panel_text(pg):
            print('  심은 결함 ②: 올렸는데도 못 읽는다 — 가려잡는 자가 틀렸다')
            bad += 1
        else:
            print('  심은 결함 ② 통과: 올리면 읽힌다')
        #   ③ 표지 그림을 **실제로 읽고 있나** — 못 읽으면 ⑥-b 가 늘 초록이다
        art = pg.evaluate(ART_JS)
        if art is None or art.get('src') is None:
            print('  심은 결함 ③: 열린 패널에서 그림을 못 읽는다 — 가려잡는 자가 틀렸다')
            bad += 1
        else:
            print(f'  심은 결함 ③ 통과: 그림을 읽는다({art["src"]})')
        #   ④ **적었는데 없는 파일**이면 빨개지나 — 새 규칙이 지켜야 하는 바로 그것.
        #      살아 있는 `img` 의 `src` 를 없는 파일로 바꾸고 다시 읽는다.
        if art and art.get('src'):
            pg.evaluate("""() => {
              const pop = [...document.querySelectorAll('.astryx-popover')].find((e) => {
                const r = e.getBoundingClientRect(); return r.width > 50 && r.height > 50
              });
              const img = pop && pop.querySelector('img');
              if (img) img.setAttribute('src', '/menu-art/__없는파일__.svg');
            }""")
            pg.wait_for_timeout(600)
            after = pg.evaluate(ART_JS)
            if after and after.get('src') and after.get('natural') == '0x0':
                print('  심은 결함 ④ 통과: 없는 파일을 적으면 `0x0` 로 잡힌다')
            else:
                print(f'  심은 결함 ④: 없는 파일인데 안 잡힌다 — {after}')
                bad += 1
        else:
            print('  심은 결함 ④: 바꿀 그림이 없어 **못 심었다** — 증명이 아니다')
            bad += 1
        br.close()
    return bad


#   문으로 줄인 섹션 — (주소, 메뉴에 설 문 수, 탭 줄에 설 화면 수). 수는 **실측으로** 맞춘다.
#   ★ FICC 는 2026-11-23 에 **문 둘 · 탭 둘**이 됐다 [OWNER D7] — 다섯 화면이 둘로
#     합쳐지고 셋은 리다이렉트로 산다(내비에서는 `MERGED_INTO` 가 가린다).
#   ⚠ GLOBAL 도 같은 날 **하위 탭이 둘**이 됐다(Rates · Policy & Macro). 열둘 가운데
#     지운 화면은 0 이고 나머지 열은 리다이렉트로 사는데, **탭 줄에는 안 선다**
#     (`layout.tsx::MERGED_INTO`) ⇒ 문 2 · 탭 2 다. 「못 닿는 화면」은 안 생긴다 —
#     옛 주소가 전부 이 둘 중 하나로 떨어진다.
#   ⚠ GLOBAL 의 주소를 `/macro/dash`(이제 리다이렉트)에서 **살아 있는 화면**으로 옮겼다
#     — 메가 메뉴를 리다이렉트 위에서 열면 무엇을 재는지 알 수 없다.
DOORS = [('GLOBAL', '/macro/global', 2, 2), ('FICC', '/fx/fx', 2, 2)]

#: 문 수가 **오너 결정**이라 4~6 띠를 안 재는 섹션. 수는 위 `DOORS` 가 못으로 박는다.
DOOR_BAND_EXEMPT = {'GLOBAL', 'FICC'}


def check_doors(pg: Page, fail: list[str]) -> None:
    """메뉴는 추려도 **탭 줄은 전부**여야 한다 — 아니면 못 닿는 화면이 생긴다."""
    for name, url, doors, screens in DOORS:
        pg.goto(BASE + url, wait_until='domcontentloaded', timeout=60000)
        pg.wait_for_timeout(2000)
        tabs = pg.evaluate(
            "() => [...document.querySelectorAll('.astryx-tab')].map((e) => e.textContent.trim())"
        )
        if len(tabs) != screens:
            fail.append(f'{name}: 탭 줄이 {len(tabs)}개 — {screens} 여야 한다(화면이 사라졌다)')
        trig = pg.locator('button.astryx-top-nav-mega-menu', has_text=name).first
        trig.hover()
        pg.wait_for_timeout(500)
        got = pg.evaluate(
            """() => {
              const pop = [...document.querySelectorAll('.astryx-popover')].find((e) => {
                const r = e.getBoundingClientRect(); return r.width > 50 && r.height > 50})
              return pop ? pop.querySelectorAll('.astryx-top-nav-mega-menu-item').length : -1
            }"""
        )
        if got != doors:
            fail.append(f'{name}: 메뉴 문이 {got}개 — {doors} 여야 한다')
        #   [OWNER 2026-11-24] **GLOBAL·FICC 는 문이 둘인 것이 오너 결정**이라 이 띠에서
        #     뺀다. 띠(4~6)는 「문으로 줄였는데 화면이 사라졌다」를 잡으려고 둔 것이고,
        #     여기서는 사라진 화면이 **0** 이다 — 옛 주소 열이 전부 둘 중 하나로 떨어진다.
        #     ⚠ 그 「안 사라졌나」는 띠가 아니라 **바로 위 `탭 줄` 검사**가 본다. 띠를
        #       빼도 못 닿는 화면이 생기면 거기서 여전히 빨개진다.
        elif name not in DOOR_BAND_EXEMPT and not 4 <= got <= 6:
            fail.append(f'{name}: 문이 {got}개 — 4~6 밖이다')
        print(f'    {name:<8s} 문 {got} · 탭 줄 {len(tabs)} · {" ".join(tabs)}')


def main(argv: list[str]) -> int:
    global BASE
    ap = argparse.ArgumentParser()
    ap.add_argument('--prove', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--base', default=BASE, help=f'잴 서버 (기본 {BASE})')
    a = ap.parse_args(argv)
    BASE = a.base
    if a.prove:
        bad = prove()
        print(f'심은 결함 {4 - bad}/4')
        return 1 if bad else 0

    fail: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        ctx = br.new_context(viewport={'width': 1440, 'height': 900})
        pg = ctx.new_page()
        errs: list[str] = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        for w in (1440, 1024):
            run(pg, w, fail)
        pg.set_viewport_size({'width': 1440, 'height': 900})
        check_doors(pg, fail)
        if errs:
            fail.append(f'화면 오류: {errs[:2]}')
        br.close()

    for f in fail:
        print(f'  ✗ {f}')
    print(f'메가 메뉴 검사 — 어긴 자리 {len(fail)} · 스샷 {SHOTS}')
    return 1 if fail else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
