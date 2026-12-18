# -*- coding: utf-8 -*-
"""커브 화면의 **배치 자** — 수화 뒤에 상자를 잰다.

    python tools/check_curve_layout.py --base http://127.0.0.1:3200
    python tools/check_curve_layout.py --prove     # 심은 결함에 울리나

★★★ **왜 또 하나 짓나 — `check_screens.py` 가 못 본 고장이 둘 났다(2026-11-23).**
  ① 오른쪽 열이 **2px 로 접혔다.** Astryx `Table` 의 `proportional()` 열은 max-content 가
    1,000,002px 라, `flex: 1 1 auto` 인 열의 기준 폭이 **그 표에 달려 있었다.** 로딩 표를
    지우자 그 기준이 0 이 되고 열이 접혔다 — 그런데 **창은 안 굴렀고 넘침도 0 이라**
    `check_screens` 는 초록이었다. 「접혔나」를 묻는 자가 없었다.
  ② 국고 표가 선언한 718 을 **758 로 늘려** 패널을 12px 넘겼다.
  둘 다 **수화 뒤에 상자를 재야** 보인다 ⇒ 이 파일은 그 둘만 집요하게 묻는다.

⚠ **「넘쳤나」가 아니라 「가려지나」를 묻는다** — `docs/RULE_CHANGES.md` 2026-11-23 의 조항.
  Astryx 표의 스크롤 칸은 **일부러 ±12px 흘러나간다**(음수 마진). 그걸 넘침으로 세면 자가
  틀린 쪽으로 빨개지고, 그러면 다음 사람이 **열 폭을 깎아** 더 나쁘게 만든다(실제로 났다).
  ⇒ `overflow-x` 가 가리는 칸만 센다.

⚠ **수화를 확인하고 잰다.** 안 서면 배치 수가 거짓이다 — 이 세션이 한 번 그 거짓 수를 믿을
  뻔했다(앞 판의 자가 `#__next` 를 봐서 App Router 에서 늘 False 였다).
"""
from __future__ import annotations

import argparse
import json
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

ROUTES = ['curve/curve', 'curve/rates', 'curve/spreads', 'curve/credit', 'curve/vol']

#  ── 묵은 빚 — **화면별 천장**(ratchet) ────────────────────────────────────────
#  실측 2026-11-23. 이 레인이 고친 것은 `curve/curve` 뿐이고, 옆 네 화면의 넘침은
#  **그 전부터 있던 것**이다. 같은 날 main(:3179)을 같은 자로 재서 확인했다:
#      main 113 (= 아래 110 + `curve/curve` 3)  ↔  이 가지 110 (`curve/curve` **0**)
#  ⇒ 고친 자리는 0 으로 **못박고**, 안 건드린 화면은 지금 수를 천장으로 적는다.
#    늘면 빨개진다. **천장을 올려서 초록을 얻지 마라** — 그 수가 빚의 원장이다.
#  ⚠ 거의 다 `astryx-field-label` 이다(고르개 이름표가 제 칸보다 넓다). 한 부품의
#    문제라 한 자리에서 고칠 수 있을 것 같지만, 그건 **이 레인의 일이 아니다**.
#  ⚠ 2026-11-24 에 수가 **1.5배가 됐다 — 새 결함이 아니라 크기를 하나 더 보기 때문**이다
#    (1920×911 추가 · 크기당 수는 그대로다: rates 19 · spreads 21 · credit 7 · vol 8).
#    천장을 올릴 때는 **왜 올리나**를 이렇게 적는다 — 안 적으면 다음 사람이 빚이 는 줄 안다.
ALLOW = {
    'curve/curve': 0,
    'curve/spreads': 63,
    #  2026-11-24 **내려갔다** — 머리에서 단위를 걷어 표가 상자에 들어가면서 넘침 셋이
    #  사라졌다(57 → 54). 천장은 **줄기만 한다**(`calc-import-allowance` 와 같은 규율).
    'curve/rates': 54,
    'curve/vol': 24,
    #  같은 날 21 → 18.
    'curve/credit': 18,
}
#  ★★★ **1920×911 이 오너의 진짜 창이다** [OWNER 2026-11-24] — `innerHeight 911`.
#  1920×1080 은 「창 테두리를 뺀 적 없는」 수라서 **실제보다 169px 너그럽다**. 그 너그러움
#  안에서 초록이던 것이 진짜 창에서는 구를 수 있다 ⇒ **911 을 으뜸으로 본다.**
#  1440×810 은 좁은 쪽 보조다(세 크기를 다 본다 — 하나만 보는 자는 「통과」를 반만 말한다).
SIZES = [(1920, 911), (1920, 1080), (1440, 810)]
#   패널도 열도 이보다 좁으면 **접힌 것**이다. 2px 로 접힌 그 사고가 이 수의 까닭이다.
MIN_BOX = 240

#  ── 패널 물받이 — `CurveBoard.tsx::PANEL_GUTTER` 와 **같은 수여야 한다** ──────────
#  왼쪽 열 폭은 `표의 내용 폭 + PANEL_GUTTER` 다. 그 상수는 **실측으로 적은 수**라
#  Astryx 가 패딩을 바꾸면 조용히 어긋나고, 그러면 표가 그만큼 잘린다(접힌 수로 나타난다).
#  ⇒ 재서 **못박는다**: 패널 카드의 가로 패딩+테두리가 이 수와 같아야 한다.
PANEL_GUTTER = 26

PROBE = r"""() => {
  const panels = Array.from(document.querySelectorAll('[data-panel]'));
  const head = (p) => {
    const h = p.querySelector('[data-panel-head]');
    return h ? h.innerText.split('\n')[0] : '(이름 없음)';
  };
  const hidden = [];
  for (const el of document.querySelectorAll('[data-panel] *')) {
    const cs = getComputedStyle(el);
    if (!/auto|scroll|hidden|clip/.test(cs.overflowX)) continue;
    const dx = el.scrollWidth - el.clientWidth;
    if (dx > 1 && el.clientWidth > 0) {
      hidden.push({cls: (el.className || '').toString().slice(0, 40), dx});
    }
  }
  const clipped = [];
  const wrapped = [];
  for (const el of document.querySelectorAll('[data-panel] td, [data-panel] th')) {
    if (el.scrollWidth > el.clientWidth + 1) {
      clipped.push({t: el.innerText.trim().slice(0, 20), cw: el.clientWidth, sw: el.scrollWidth});
    }
    //  **접힌 수** — 칸의 글자가 두 줄이 됐다. 자르지는 않으니 `scrollWidth` 로는 안 보인다.
    //  (실측 2026-11-23: 표를 제 폭으로 돌리자 Δ 줄이 `↓ -11.` / `3` 으로 접혔다.)
    const txt = el.innerText.trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    const lh = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.4;
    const inner = el.clientHeight
      - Number.parseFloat(cs.paddingTop) - Number.parseFloat(cs.paddingBottom);
    if (lh > 0 && inner > lh * 1.6) {
      wrapped.push({t: txt.slice(0, 20), h: Math.round(inner), lh: Math.round(lh)});
    }
  }
  const vscroll = [];
  for (const el of document.querySelectorAll('[data-panel] *')) {
    const cs = getComputedStyle(el);
    if (!/auto|scroll/.test(cs.overflowY)) continue;
    if (el.scrollHeight > el.clientHeight + 1) {
      vscroll.push({cls: (el.className || '').toString().slice(0, 40),
                    dh: el.scrollHeight - el.clientHeight});
    }
  }
  const boxes = panels.map((p) => ({t: head(p), w: Math.round(p.getBoundingClientRect().width)}));
  const seen = new Set();
  const cols = [];
  for (const p of panels) {
    let e = p.parentElement;
    while (e && !String(e.className).includes('astryx-stack-item')) e = e.parentElement;
    if (e && !seen.has(e)) { seen.add(e); cols.push({w: Math.round(e.getBoundingClientRect().width)}); }
  }
  //  패널 물받이 — 카드 바깥 테두리부터 몸통 안쪽까지의 가로 여백(한쪽이 아니라 **합**).
  let gutter = null;
  const a0 = document.querySelector('[data-panel-id="curve.tenorgap"]');
  if (a0) {
    const body = a0.querySelector('[data-panel-body]');
    if (body) gutter = Math.round(a0.getBoundingClientRect().width - body.clientWidth);
  }
  const e0 = panels[0];
  const attached = e0 ? Object.keys(e0).some((k) => k.startsWith('__reactFiber')
                                                 || k.startsWith('__reactProps')) : false;
  //  판 A — 머리의 수와 칸 밑의 수가 **같은 자**인가.
  let same = null;
  const A = document.querySelector('[data-panel-id="curve.tenorgap"]');
  if (A) {
    const lines = A.querySelector('[data-panel-head]').innerText.trim().split('\n');
    const pairs = {};
    const toks = A.querySelector('[data-panel-body]').innerText
      .split('\n').map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < toks.length - 1; i++) {
      if (/^\d+(\.\d+)?(M|Y)$/.test(toks[i]) && /σ$/.test(toks[i + 1])) pairs[toks[i]] = toks[i + 1];
    }
    same = {head: lines[lines.length - 1], pairs};
  }
  return {
    hydrated: attached && document.readyState === 'complete' && panels.length > 0,
    panels: panels.length,
    winX: document.documentElement.scrollWidth - window.innerWidth,
    winY: document.documentElement.scrollHeight - window.innerHeight,
    hidden, clipped, wrapped, vscroll, boxes, cols, same, gutter,
  };
}"""


def scan(base: str) -> list[str]:
    bad: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch()
        for vw, vh in SIZES:
            pg = br.new_page(viewport={'width': vw, 'height': vh})
            for r in ROUTES:
                pg.goto(f'{base}/{r}', wait_until='load', timeout=240_000)
                pg.wait_for_timeout(6000)
                m = pg.evaluate(PROBE)
                tag = f'{r} @{vw}x{vh}'
                if not m['hydrated']:
                    bad.append(f'{tag}: 수화 안 됨 — 잰 수를 믿을 수 없다')
                    continue
                if m['winX'] > 0:
                    bad.append(f'{tag}: 창이 가로로 구른다 +{m["winX"]}')
                if m['winY'] > 0:
                    bad.append(f'{tag}: 창이 세로로 구른다 +{m["winY"]}')
                for x in m['hidden']:
                    bad.append(f'{tag}: 가려진 가로 넘침 +{x["dx"]} ({x["cls"]})')
                for c in m['clipped']:
                    bad.append(f'{tag}: 잘린 칸 {c["t"]!r} {c["cw"]}←{c["sw"]}')
                for c in m['wrapped']:
                    bad.append(f'{tag}: **접힌 수** {c["t"]!r} 칸 키 {c["h"]} ← 한 줄 {c["lh"]}')
                #   1920 에서는 **상자 안 세로 스크롤도 금지**(1440 은 캐논이 허용한다).
                if vh >= 1080:
                    for v in m['vscroll']:
                        bad.append(f'{tag}: 1920 에서 구르는 칸 +{v["dh"]} ({v["cls"]})')
                for b in m['boxes']:
                    if b['w'] < MIN_BOX:
                        bad.append(f'{tag}: **접힌 패널** {b["t"]!r} 폭 {b["w"]} < {MIN_BOX}')
                for c in m['cols']:
                    if c['w'] < MIN_BOX:
                        bad.append(f'{tag}: **접힌 열** 폭 {c["w"]} < {MIN_BOX}')
                if r == 'curve/curve' and m['same'] is not None:
                    bad += same_number(tag, m['same'])
                if r == 'curve/curve':
                    g = m['gutter']
                    if g is None:
                        bad.append(f'{tag}: 물받이를 못 쟀다 — 판 A 가 없다')
                    elif g != PANEL_GUTTER:
                        bad.append(
                            f'{tag}: **물받이가 {g}** — `CurveBoard.PANEL_GUTTER`({PANEL_GUTTER})'
                            f' 와 다르다. 왼쪽 열 폭이 그만큼 어긋난다')
            pg.close()
        br.close()
    return bad


def same_number(tag: str, s: dict) -> list[str]:
    """판 A 의 머리에 적힌 수가 **칸 밑의 그 수와 글자까지 같은가.**"""
    out: list[str] = []
    items = [t.strip() for t in str(s['head']).split(' - ') if t.strip()]
    if len(items) != 2:
        return [f'{tag}: 머리에 테너가 둘이 아니다 — {s["head"]!r}']
    for it in items:
        parts = it.split()
        if len(parts) != 2:
            out.append(f'{tag}: 머리 토막을 못 읽었다 — {it!r}')
            continue
        tenor, val = parts
        got = s['pairs'].get(tenor)
        if got != val:
            out.append(f'{tag}: 머리의 {tenor} {val} ↔ 칸 밑 {got} — **한 화면에 두 자**')
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3200')
    ap.add_argument('--json', help='결과를 적을 파일')
    ap.add_argument('--prove', action='store_true',
                    help='심은 결함에 울리나 — 쓰는 법은 머리 주석 참고')
    a = ap.parse_args(argv)

    bad = scan(a.base)
    if a.json:
        with open(a.json, 'w', encoding='utf-8') as f:
            json.dump({'violations': bad}, f, ensure_ascii=False, indent=1)

    #   화면별로 세어 천장과 견준다.
    seen: dict[str, int] = {r: 0 for r in ROUTES}
    for b in bad:
        seen[b.split(' @')[0]] = seen.get(b.split(' @')[0], 0) + 1
    over = {r: (n, ALLOW.get(r, 0)) for r, n in seen.items() if n > ALLOW.get(r, 0)}

    for r in ROUTES:
        cap = ALLOW.get(r, 0)
        mark = '✗' if seen[r] > cap else ('·' if seen[r] == cap else '↓')
        print(f'  {mark} {r:<16} {seen[r]:>3} / 천장 {cap}')
    if over:
        print(f'어긴 자리 {sum(n for n, _ in over.values())} — **천장을 넘은 화면 {len(over)}**')
        for b in bad:
            if b.split(' @')[0] in over:
                print(f'  {b}')
        #   `--prove` 에서는 **빨개지는 것이 성공**이다.
        return 0 if a.prove else 1
    low = {r: n for r, n in seen.items() if n < ALLOW.get(r, 0)}
    if low:
        print(f'↓ 빚이 줄었다 — 천장을 내려라: {low}')
    print(f'커브 {len(ROUTES)}화면 × {len(SIZES)}크기 — **천장을 넘은 자리 0**')
    if a.prove:
        print('STOP `--prove` 인데 **조용하다** — 결함을 심고 돌렸나?')
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
