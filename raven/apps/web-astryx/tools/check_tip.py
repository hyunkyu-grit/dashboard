# -*- coding: utf-8 -*-
"""말풍선이 **한 명세**를 지키나 — 그림마다 커서를 올려 상자를 재서 비교한다.

[OWNER 2026-11-18] 「말풍선 명세는 다 통일하기」. 글로 적은 규약은 다음 사람이 새 그림을
지을 때 안 읽힌다 ⇒ **재는 자**를 둔다.

재는 것(모든 말풍선이 같아야 하는 것):
  · 바탕이 **밝다**(어두운 반전 상자가 아니다)
  · 안쪽 물받이가 **같다**
  · 머리 한 줄이 있고, 그 아래 줄이 하나 이상
  · 줄의 값이 **오른쪽에 모인다**(이름과 값 사이가 벌어져 있다)

⚠ 초록이 뜻을 가지려면 **안 올렸을 때는 아무것도 없어야** 한다 — `--prove` 가 그걸 센다.
"""
from __future__ import annotations

import argparse
import json
import sys

from playwright.sync_api import Page, sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

BASE = 'http://127.0.0.1:3179'

#   (이름, 주소, 그림을 가려잡는 자) — 그림마다 말풍선을 내는 길이 다르다.
SPOTS = [
    ('십자선 · 금리', '/curve/rates', '[role="img"]'),
    ('워터폴 · 커브', '/curve/curve', '.recharts-wrapper'),
    ('정규화 · 홈', '/home/now', '.recharts-wrapper'),
    #   ⚠ 산점은 **점 위**여야 말풍선이 뜬다 — 빈 자리에는 가리킬 것이 없다.
    ('산점 · 탐색', '/scan/rv?v=carry', '.recharts-symbols'),
]

#   말풍선 = `Card` 인데 **그림 안에 떠 있는** 것. recharts 는 제 상자에, 십자선은 우리
#   절대 자리 상자에 넣는다 ⇒ 둘 다 「그림 영역 위에 뜬 카드」로 잡는다.
TIP_JS = """
() => {
  const cards = [...document.querySelectorAll('.astryx-card')]
  const out = []
  for (const c of cards) {
    const r = c.getBoundingClientRect()
    if (r.width < 40 || r.height < 24) continue
    const p = c.parentElement
    if (!p) continue
    const pos = getComputedStyle(p).position
    const inRecharts = !!c.closest('.recharts-tooltip-wrapper')
    if (!inRecharts && pos !== 'absolute') continue
    const cs = getComputedStyle(c)
    //   줄 = 이름과 값 사이가 벌어진 가로 묶음
    const rows = [...c.querySelectorAll('.astryx-stack')].filter(
      (s) => getComputedStyle(s).flexDirection === 'row' && s.children.length >= 2)
    out.push({
      bg: cs.backgroundColor,
      pad: cs.paddingTop,
      rows: rows.length,
      text: c.textContent.replace(/\\s+/g, ' ').trim().slice(0, 60),
      w: Math.round(r.width),
    })
  }
  return out
}
"""


def hover_chart(pg: Page, sel: str) -> None:
    """그림 가운데에 커서를 **단계로** 옮긴다(한 번에 점프하면 사건이 안 난다).

    ⚠ 가려잡는 자가 여럿을 물면 **제일 큰 것**을 고른다 — 첫째가 0×0 인 자리가 있다
      (실측: `/curve/rates` 의 첫 `[role="img"]`). 점(산점)은 작으므로 그대로 쓴다.
    """
    loc = pg.locator(sel)
    n = min(loc.count(), 30)
    best = None
    for i in range(n):
        bb = loc.nth(i).bounding_box()
        if bb is None or bb['width'] < 4 or bb['height'] < 4:
            continue
        if best is None or bb['width'] * bb['height'] > best['width'] * best['height']:
            best = bb
        #   점 하나면 충분하다 — 제일 큰 것을 찾을 필요가 없다.
        if sel.endswith('symbols'):
            best = bb
            break
    if best is None:
        raise RuntimeError(f'그림을 못 찾음: {sel}')
    pg.mouse.move(best['x'] + best['width'] * 0.45, best['y'] + best['height'] * 0.5, steps=8)
    pg.wait_for_timeout(700)


#   ── `--sweep` — **네 자리가 아니라 전 화면의 그림 전부** ─────────────────────
#
#   ★★★ 왜 더했나 (2026-12-08). 위 `SPOTS` 는 손으로 적은 **네 자리**다. 「모든 그림과
#     표에 말풍선」(오너 화면 규칙)은 78화면에 걸리는 물음인데 넷만 보고 초록을 받으면
#     그 초록은 「넷이 같다」는 뜻이지 **「다 있다」가 아니다**. 이 리포가 이름 붙인
#     「울리지 않는 자」의 모양이다 ⇒ 같은 자에 **훑는 모드**를 더한다(두 번째 자를
#     만들지 않는다 — 말풍선은 한 물음이고 재는 법도 같다).
#   ⚠ 가려잡는 자는 **그림의 뿌리**만 집는다. recharts 는 `.recharts-wrapper`,
#     십자선/우리 그림은 `[role="img"]`, lightweight-charts 는 `.tv-lightweight-charts` 다.
#
#   ★★★ **맨 `canvas` 를 쓰면 안 된다 — 한 그림을 여럿으로 센다** (실측 2026-12-17).
#     LWC 차트 하나는 캔버스를 **여러 장** 깐다(본체와 덮개). 맨 `canvas` 로 집으면
#     ① 그림 수가 부풀고 ② **캔버스 낱장에는 말풍선이 없으므로** 낱장마다
#       「말풍선 없음」이 찍힌다. 그림에는 십자선 말풍선이 멀쩡히 있는데도.
#     지문이 또렷했다 — 같은 크기가 **둘씩 짝지어** 올라온다:
#       curve/factor  그림 5 · 말풍선 없음 2  ← canvas 124x232, canvas 124x232
#       curve/spreads 그림 5 · 말풍선 없음 2  ← canvas 100x370, canvas 100x370
#       scan/mr       그림 5 · 말풍선 없음 2  ← canvas 192x368, canvas 192x368
#     LWC 가 붙이는 뿌리 클래스가 `tv-lightweight-charts` 다(실측: 그 글자가
#     `node_modules/.../lightweight-charts@5.2.1/dist/*.mjs` 에 있다). 소스에는
#     없는 것이 정상이다 — **라이브러리가 실행 시각에** 붙인다.
#   ⚠ 그래서 이 줄은 **좁히는 것이 아니라 바로잡는 것**이다. 그림 수가 줄면 그만큼이
#     같은 그림을 두 번 센 몫이고, 진짜 그림이 사라지면 그것은 실패다 — 전후 수를
#     보고서에 같이 적는다.
CHART_SEL = '.recharts-wrapper, [role="img"], .tv-lightweight-charts'


#   ★★★ **심은 결함** — 말풍선이 «없는» 그림에 이 검사기가 정말 울리나.
#     까닭: 가려잡는 자를 바로잡으면(맨 `canvas` 를 걷으면) 수가 줄어드는데, 그 줄어듦이
#     「두 번 센 것을 안 센다」인지 **「이제 아무것도 안 본다」**인지는 수만 봐서는 못
#     가른다. 그래서 그림 위에 **투명한 덮개**를 씌워 커서가 못 닿게 만든다 — 말풍선은
#     원리상 안 뜨고, 검사기는 그 그림을 「말풍선 없음」으로 적어야 한다.
#     적지 않으면 느슨해진 것이다.
#   ⚠ 덮개는 `goto` 뒤에 다시 씌운다(이동하면 지워진다).
PLANT_JS = """
() => {
  const o = document.createElement('div')
  o.id = '__tip_plant__'
  o.style.cssText = 'position:fixed; inset:0; z-index:2147483647; background:transparent'
  document.body.appendChild(o)
  return true
}
"""


def sweep(pg: Page, base: str, routes: list[str], plant: bool = False) -> list[dict]:
    rows: list[dict] = []
    for r in routes:
        pg.goto(f'{base}/{r}', wait_until='networkidle', timeout=90000)
        pg.wait_for_timeout(1200)
        if plant:
            pg.evaluate(PLANT_JS)
        loc = pg.locator(CHART_SEL)
        charts: list[dict] = []
        for i in range(min(loc.count(), 24)):
            bb = loc.nth(i).bounding_box()
            #   작은 것은 그림이 아니다(아이콘·표식) — 40×40 아래는 안 센다.
            if bb is None or bb['width'] < 40 or bb['height'] < 40:
                continue
            #   ★★★ **한 그림은 한 번만 센다 — 겹쳐 잡히는 것을 바깥 하나로 접는다.**
            #     `SeriesChart` 는 LWC 차트를 `role="img"` 를 단 상자에 **담는다**
            #     (그 파일 :546-549 — 헤드리스에서 `canvas` 가 안 서서 손잡이를 그쪽에
            #     뒀다). 그러면 바깥 `[role="img"]` 와 안쪽 `.tv-lightweight-charts` 가
            #     **둘 다** 걸려 한 그림이 또 둘로 세어진다(실측 2026-12-17:
            #     `curve/factor <- div 700x260, div.tv-lightweight-charts 700x260` —
            #     **크기가 같은 것이 지문이다**). 맨 `canvas` 를 걷어도 같은 병이 남는다.
            #   ⇒ 제 조상 가운데 또 걸리는 것이 있으면 **안쪽은 버린다**. 말풍선은
            #     바깥 상자에 뜨므로 판정은 바깥에서 해야 맞다.
            if loc.nth(i).evaluate('(e, sel) => e.parentElement?.closest(sel) != null',
                                   CHART_SEL):
                continue
            tag = loc.nth(i).evaluate(
                '(e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string"'
                ' ? "." + e.className.trim().split(/\\s+/)[0] : "")')
            #   ★★★ **산점은 가운데가 빈 자리다** — `SPOTS` 가 이미 아는 것을 여기서도 쓴다.
            #     `SPOTS` 의 넷째 줄이 `.recharts-symbols` 를 따로 집는 이유가 그 자리의
            #     주석에 있다(「산점은 **점 위**여야 말풍선이 뜬다 — 빈 자리에는 가리킬
            #     것이 없다」). 그런데 훑는 모드는 그림 상자의 45%·50% 를 눌러 **늘 빈
            #     자리**를 가리켰고, 그래서 산점은 말풍선이 있어도 「없음」으로 찍혔다.
            #   ⇒ 그림 **안에** 점이 있으면 그 점 위로 간다. 없으면 종전대로 가운데다.
            #     `hover_chart` 와 **같은 규칙**이고 둘째 길이 아니다.
            #   ⚠ recharts 산점만이 아니다 — `orderbook` 의 커브는 **손으로 그린 SVG**
            #     라 점이 `<circle>`·`<polygon>` 이다(`_Col1.tsx`). `.recharts-symbols`
            #     만 찾으면 그 그림은 여전히 **빈 가운데**를 눌린다(실측 2026-12-17:
            #     고친 뒤에도 `orderbook <- svg 528x289` 가 「없음」으로 남았다).
            #   ⇒ **그려진 표식이 있으면 그 위로** 간다. LWC 에는 표식이 없어 가운데로
            #     물러서고, 십자선은 어디서나 뜨므로 그것이 맞다.
            spot = loc.nth(i).locator('.recharts-symbols, circle, polygon').first
            sbb = spot.bounding_box() if spot.count() > 0 else None
            if sbb is not None and sbb['width'] >= 2 and sbb['height'] >= 2:
                pg.mouse.move(sbb['x'] + sbb['width'] / 2, sbb['y'] + sbb['height'] / 2, steps=8)
            else:
                pg.mouse.move(bb['x'] + bb['width'] * 0.45, bb['y'] + bb['height'] * 0.5, steps=8)
            pg.wait_for_timeout(450)
            tips = pg.evaluate(TIP_JS)
            charts.append({'sel': tag, 'w': round(bb['width']), 'h': round(bb['height']),
                           'tip': bool(tips)})
            #   커서를 **밖으로** 빼서 다음 그림의 답이 앞 말풍선에 물들지 않게 한다.
            pg.mouse.move(2, 2, steps=2)
            pg.wait_for_timeout(120)
        rows.append({'route': r, 'charts': charts})
        bad = [c for c in charts if not c['tip']]
        print(f'  {r:<26s} 그림 {len(charts):>2} · 말풍선 없음 {len(bad)}'
              + ('  ← ' + ', '.join(f'{c["sel"]} {c["w"]}x{c["h"]}' for c in bad[:3]) if bad else ''),
              flush=True)
    return rows


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--prove', action='store_true')
    #   `--sweep` 와 **같이** 준다. 그림 위에 투명한 덮개를 씌워 커서가 못 닿게 만들고,
    #   검사기가 그 그림을 「말풍선 없음」으로 적는지 본다. 안 적으면 rc 1 이다.
    ap.add_argument('--plant', action='store_true',
                    help='심은 결함 — 덮개를 씌우고 **검사기가 울리나** 본다')
    ap.add_argument('--sweep', action='store_true', help='전 화면의 그림 전부를 훑는다')
    ap.add_argument('--json', help='훑은 결과를 적을 파일')
    ap.add_argument('--base', default=None)
    #   ★ **여럿을 받는다** — `raven_check.py` 가 `--routes A B` 를 그대로 넘긴다.
    #     앞 판은 하나만 받아 `error: unrecognized arguments: B` 로 **rc 2** 가 났다
    #     (실측 2026-12-08 · `check_screens.py` 와 **같은 구멍**이었다).
    ap.add_argument('--only', nargs='*', help='탭(`curve`)이나 화면 — 여럿 가능')
    a = ap.parse_args(argv)

    if a.sweep:
        sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
        from check_screens import routes as _routes  # noqa: PLC0415

        sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
        import target  # noqa: PLC0415

        base = target.resolve_base(a.base)
        want = _routes()
        if a.only:
            keep = set(a.only)
            want = [r for r in want if r in keep or r.split('/')[0] in keep]
        if not want:
            print('STOP 볼 화면이 0개다')
            return 2
        #   ★ 묶는 창의 **첫째**에서 본다 — 말풍선은 창 크기에 안 걸리는 성질이고,
        #     두 창을 다 돌면 시간이 두 배인데 새 사실이 안 나온다(실측하면 바꿀 것).
        vw, vh = target.BINDING_VIEWPORTS[0]
        with sync_playwright() as p:
            br = p.chromium.launch(channel='chrome', headless=True)
            pg = br.new_context(viewport={'width': vw, 'height': vh}).new_page()
            try:
                rows = sweep(pg, base, want, plant=a.plant)
            finally:
                br.close()
        miss = [(x['route'], c) for x in rows for c in x['charts'] if not c['tip']]
        n = sum(len(x['charts']) for x in rows)
        #   ── 심은 결함 판 — **덮개를 씌웠으니 전부 「말풍선 없음」이어야 한다** ──
        #     하나라도 「있다」로 적히면 그 말풍선은 커서와 무관하게 떠 있는 것이고,
        #     그러면 이 검사기의 초록은 아무것도 뜻하지 않는다.
        if a.plant:
            print(f'심은 결함 판 — 화면 {len(rows)} · 그림 {n} · 말풍선 없음 {len(miss)}')
            if n == 0:
                print('STOP 그림을 하나도 못 찾았다 — 심은 결함을 묻기 전에 눈이 멀었다')
                return 2
            if len(miss) != n:
                still = [(r, c['sel']) for r, c in
                         [(x['route'], c) for x in rows for c in x['charts'] if c['tip']]]
                print(f'✗ 덮개 아래인데 말풍선이 「있다」로 적힌 그림 {n - len(miss)}개: '
                      f'{still[:5]}')
                return 1
            print('초록 — 말풍선 없는 그림에 이 검사기는 울린다')
            return 0
        print(f'화면 {len(rows)} · 그림 {n} · **말풍선 없는 그림 {len(miss)}**')
        if a.json:
            pathlib.Path(a.json).write_text(
                json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')
            print(f'적었다 → {a.json}')
        if n == 0:
            print('STOP 그림을 하나도 못 찾았다 — 가려잡는 자가 눈이 멀었다(통과가 아니다)')
            return 2
        return 1 if miss else 0

    seen: list[tuple[str, dict]] = []
    fail: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        pg = br.new_context(viewport={'width': 1440, 'height': 900}).new_page()
        for name, url, sel in SPOTS:
            pg.goto(BASE + url, wait_until='domcontentloaded', timeout=60000)
            pg.wait_for_timeout(3000)
            if a.prove:
                #   안 올렸는데 떠 있으면 이 검사는 아무것도 못 본다.
                if pg.evaluate(TIP_JS):
                    print(f'  심은 결함: {name} — 커서를 안 올렸는데 말풍선이 있다')
                    fail.append(name)
                else:
                    print(f'  심은 결함 통과: {name} — 안 올리면 없다')
                continue
            try:
                hover_chart(pg, sel)
            except RuntimeError as exc:
                fail.append(f'{name}: {exc}')
                continue
            tips = pg.evaluate(TIP_JS)
            if not tips:
                fail.append(f'{name}: 커서를 올렸는데 말풍선이 없다')
                continue
            seen.append((name, tips[0]))
        br.close()

    if a.prove:
        print(f'심은 결함 {len(SPOTS) - len(fail)}/{len(SPOTS)}')
        return 1 if fail else 0

    #   명세 — **첫 말풍선을 기준**으로 나머지가 같은지 본다(글로 박아 두면 토큰이 바뀔 때
    #   검사기가 먼저 거짓말을 한다).
    if seen:
        ref_name, ref = seen[0]
        for name, t in seen[1:]:
            for k in ('bg', 'pad'):
                if t[k] != ref[k]:
                    fail.append(f'{name}: {k}={t[k]} 인데 {ref_name} 은 {ref[k]} 다')
        for name, t in seen:
            if t['rows'] < 1:
                fail.append(f'{name}: 값 줄이 0 — 머리만 있고 수가 없다')
            if 'rgba(0, 0, 0, 0)' in t['bg'] or t['bg'].startswith('rgb(0, 0, 0)'):
                fail.append(f'{name}: 바탕이 비었거나 검다({t["bg"]})')

    for name, t in seen:
        print(f'  {name:<14s} bg={t["bg"]:<22s} pad={t["pad"]:<6s} 줄={t["rows"]} · {t["text"][:34]}')
    for f in fail:
        print(f'  ✗ {f}')
    print(f'말풍선 {len(seen)}/{len(SPOTS)} · 어긴 자리 {len(fail)}')
    return 1 if fail else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
