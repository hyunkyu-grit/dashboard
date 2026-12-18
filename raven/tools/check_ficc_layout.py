# -*- coding: utf-8 -*-
"""**FICC 두 하위 탭의 자리** — 다섯을 한 번에 센다. 2026-11-23.

    uv run tools/check_ficc_layout.py
    uv run tools/check_ficc_layout.py --base http://127.0.0.1:3181
    uv run tools/check_ficc_layout.py --plant        # 심은 결함 다섯에 전부 우나

[OWNER 2026-11-23] 「No window scroll, no inner scroll, no half rows, no wrapped cells,
at 1440x810 and 1920x1080. No panel with more than 40px blank at either size.」

── 왜 또 하나 짓나 ────────────────────────────────────────────────────────────
지금 있는 자 둘이 **이 다섯 중 둘만** 센다:
  `tools/check_scroll.py`  창 넘침 + 구르는 상자 — **반 줄과 빈 자리를 모른다**
  `tools/check_wrap.py`    접히는 칸 — 세 화면(CALENDAR)에 **박혀** 있다
그리고 **D4 가 2026-11-03 결정을 이 탭에서 덮었다** — 저 둘은 「패널 몸통의 스크롤은
허용」을 전제로 쓰였으므로 이 탭에는 그대로 못 쓴다. 그래서 **같은 probe 를 가져와**
(베끼지 않고 import 한다) 판정만 이 탭의 것으로 바꾼다.

★★★ **probe 를 베끼지 않는다.** 베끼면 어느 날 두 자가 다른 수를 내고, 그게 이 리포의
  단골 결함이다(`check_scroll.py` 머리말의 세 번). `cs.PROBE`·`cw.PROBE` 를 **그 파일에서
  읽어** 쓰고, 이 파일이 더하는 것은 **반 줄 · 빈 자리** 두 probe 뿐이다.

★★★ **「못 쟀다」는 「통과」가 아니다.** 화면을 못 열었으면 실패 · 패널이 0개면 실패 ·
  표가 0개면 실패 · 줄이 0개면 실패. 이 리포가 되풀이해 앓은 병이고, 그걸 재려고 지은
  자가 세 번 같은 병이었다(`check_scroll.py`).

⬜ **`tools/gate.py` 에 안 물렸다** — 공유 단계에서 물린다. 지금 물리면 FICC 밖 화면이
  이 탭의 더 센 자(상자 스크롤 금지)에 걸려 **남의 레인이 빨개진다**.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import pathlib
import sys

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'diag' / 'ficc_layout.json'

ROUTES = ['fx/fx', 'fx/commodity']
#   ★★★ **오너의 실제 창은 1920x911 이다** [OWNER 2026-11-24] — 실측 `innerHeight 911`.
#     1080 은 **틀린 상수**였고, 그걸로 통과한 자는 오너 화면에서 169px 을 더 가진 척
#     한다. 1920x911 이 **주 기준**이고 1440x810 은 곁에서 한 번 더 보는 자리다.
#   ⚠ 맞춤 규칙은 상수가 아니라 **잰 상자 키**에서 나온다(`_FiccTab` 이 재서 줄을 센다) —
#     그래서 이 자가 창을 바꿔도 화면이 저절로 따라온다. 못 따라오면 여기가 빨개진다.
PRIMARY = (1920, 911)
VIEWPORTS = [PRIMARY, (1440, 810)]

#   패널 바닥의 빈 자리 천장(px). [OWNER 2026-11-23] 「at most 40px blank」.
BLANK_MAX = 40
#   그림 칸의 바닥(px) — [명세 §1920 fill] 「while the Chart panel keeps at least 360px」.
#   ⚠ **주 기준 창에서만** 본다. 1440x810 은 그 조건의 자리가 아니다(열에 월간까지
#     들어가야 하고, 거기서 세면 월간을 넷까지 깎아 D5 를 더 크게 깬다).
CHART_MIN = 360
CHART_MIN_AT = PRIMARY
#   본문 넘침의 봐주는 폭 — `check_scroll.py::SLACK` 과 같은 2(테두리·반올림).
SLACK = 2


def _load(name: str, path: pathlib.Path):
    """`tools/` 의 자를 **파일에서** 읽는다 — probe 를 베끼지 않으려고."""
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise SystemExit(f'못 읽었다: {path}')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cs = _load('_cs', ROOT / 'tools' / 'check_scroll.py')
cw = _load('_cw', ROOT / 'tools' / 'check_wrap.py')

#   ── 이 파일이 더하는 probe 둘 ────────────────────────────────────────────────
#   ① 반 줄 — `<tr>` 의 밑변이 제 **구르는 조상**의 보이는 바닥을 넘는가.
#      ⚠ 조상을 안 찾고 패널 몸통만 보면, 상자가 구르지 않는 판에서 **늘 0** 이 되어
#        「통과」로 세어진다. 그래서 `clip` 되는 조상을 올라가며 찾는다.
#   ② 빈 자리 — 패널 몸통이 받은 키에서 **내용이 쓴 키**를 뺀 나머지.
EXTRA = """() => {
  const clipper = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowY !== 'visible' || s.overflowX !== 'visible') return p;
    }
    return null;
  };
  const half = [];
  for (const tr of document.querySelectorAll('tr')) {
    const box = clipper(tr);
    if (!box) continue;
    const r = tr.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.height < 1) continue;
    /*  줄이 상자의 보이는 칸을 **걸치고** 있나 — 0.5px 는 반올림이라 봐준다.
        위로 걸친 것(스크롤된 자리)도 반 줄이다. */
    const over = (r.bottom > b.bottom + 0.5 && r.top < b.bottom - 0.5)
              || (r.top < b.top - 0.5 && r.bottom > b.top + 0.5);
    if (over) half.push({t: (tr.textContent || '').trim().slice(0, 40),
                         rowBottom: Math.round(r.bottom), boxBottom: Math.round(b.bottom)});
  }
  const panels = [];
  for (const p of document.querySelectorAll('.sr-panel:not(.sr-panel-body)')) {
    const body = p.querySelector('[data-panel-body]');
    if (!body) continue;
    /*  내용이 쓴 키 — 마지막 자식의 밑변까지. `scrollHeight` 는 자식 여백을 안 세어
        늘 몸통과 같아지는 자리가 있다(실측). */
    const kids = [...body.children];
    const last = kids[kids.length - 1];
    const bb = body.getBoundingClientRect();
    /*  ★★★ **상자 밖으로 그려지는 내용을 세어야 한다.** `DenseTable noClip` 은 표를
        `overflow: visible` 인 `StackItem` 에 담으므로 그 상자의 키(825)가 내용의 키(837)
        보다 작을 수 있다 — 그걸 그대로 쓰면 **빈 자리를 12px 더 세고**(44 대 32) 멀쩡한
        화면이 빨개진다(2026-11-23 에 이 자가 그렇게 한 번 틀렸다). */
    const used = last
      ? Math.round(Math.max(last.getBoundingClientRect().bottom - bb.top,
                            (last.getBoundingClientRect().top - bb.top) + last.scrollHeight))
      : Math.round(body.scrollHeight);
    panels.push({
      id: p.getAttribute('data-panel-id'),
      bodyH: Math.round(bb.height),
      used: used,
      blank: Math.max(0, Math.round(bb.height) - used),
      innerScroll: body.scrollHeight > body.clientHeight + 2,
    });
  }
  const tables = document.querySelectorAll('table').length;
  const rows = document.querySelectorAll('tbody tr').length;
  return {half: half, panels: panels, tables: tables, rows: rows};
}"""

#   심기 — **다섯을 하나씩** 심고 그 자가 우는지 본다. 심기와 재기는 **한 호출**이다
#   (`check_scroll.py` 머리말 ★★★ — 늦은 React 재렌더가 심은 것을 지운다).
PLANTS: dict[str, str] = {
    '창 넘침': " const m=document.getElementById('astryx-app-shell-main')||document.querySelector('main');"
               " if(m){const d=document.createElement('div'); d.style.height='4000px'; m.appendChild(d);}",
    '상자 스크롤': " const b=document.querySelector('[data-panel-body]');"
                   " if(b){b.style.height='40px'; b.style.overflowY='auto';"
                   " const d=document.createElement('div'); d.style.height='900px'; b.appendChild(d);}",
    '반 줄': " const b=document.querySelector('[data-panel-body]');"
             " if(b){b.style.height='57px'; b.style.overflow='hidden';}",
    #   ⚠ **글자가 있는 칸**을 골라야 한다. 첫 `td` 는 체크칸이고 글자가 없어서
    #     `check_wrap` 의 probe 가 「잎 글자」를 못 찾고 **조용히 통과**했다(실측
    #     2026-11-23: 0/4 에서 울었다). 「못 쟀다」가 「통과」로 세어진 그 모양이다.
    #   ⚠⚠⚠ **세 번 틀렸다**(실측 2026-11-23 · 셋 다 0/4 로 조용했다):
    #     ① 첫 `td` 를 집었다 — 체크칸이라 **글자가 없어서** probe 가 잎 글자를 못 찾았다.
    #     ② `maxWidth` 만 줬다 — Astryx `Table` 은 열 폭을 못 박으면 `table-layout: fixed`
    #        이라 칸의 `maxWidth` 가 **아무 일도 안 한다**.
    #     ③ 「글자가 셋 넘는 첫 `td`」를 집었더니 그건 **묶음 머리 줄**의 칸이었고
    #        `colspan` 으로 표 전폭(760px)을 쓰고 있었다 — 20px 을 줘도 760 이었다.
    #   ⇒ **자료 줄**(td 가 넷 이상인 `tr`)의 이름 칸에 **긴 글자만** 넣는다. 폭은
    #     건드리지 않는다 — 136px 짜리 칸에 열여덟 자를 넣으면 그것으로 접힌다.
    #   ★ 세 번 다 「못 쟀다」가 「통과」로 세어진 모양이다. 심기가 **울기까지** 자를
    #     믿지 않는다는 규율이 정확히 이 자리에서 값을 했다.
    '접히는 칸': " const tr=[...document.querySelectorAll('tbody tr')]"
                 ".find((r)=>r.querySelectorAll('td').length>=4);"
                 " const td=tr&&tr.querySelectorAll('td')[1];"
                 " if(td){td.textContent='접히는 아주 긴 글자 열두 자 이상이고 더 길다';}",
    '빈 자리': " const b=document.querySelector('[data-panel-body]');"
               " if(b){b.style.height=(b.getBoundingClientRect().height+400)+'px';}",
}


def judge(key: str, scroll: dict, wrap: dict, extra: dict) -> list[str]:
    """한 칸의 실패들. **빈 목록이면 통과**다."""
    bad: list[str] = []
    #   못 쟀다 → 실패(머리 ★★★)
    if not scroll.get('hasMain', True):
        bad.append('`<main>` 이 없다 — 못 쟀다')
    if extra['tables'] == 0:
        bad.append('표가 0개다 — 못 쟀다')
    if extra['rows'] == 0:
        bad.append('줄이 0개다 — 못 쟀다')
    if not extra['panels']:
        bad.append('패널이 0개다 — 못 쟀다')
    if wrap['seen'] == 0:
        bad.append('본 칸이 0개다 — 고르개가 빗나갔다')
    if scroll.get('panels', 0) > 0 and scroll.get('emptyPanels', -1) == scroll.get('panels'):
        bad.append('패널이 **전부** 빈 상태 — 가짜 0')

    #   ① 창 스크롤
    if scroll['main'] > SLACK:
        bad.append(f"창 넘침 {scroll['main']:,}px")
    #   ② 상자 스크롤 — **이 탭은 하나도 안 된다**(D4 가 2026-11-03 결정을 덮었다)
    inner = [p['id'] for p in extra['panels'] if p['innerScroll']]
    if inner or scroll['inPanel'] or scroll['outPanel']:
        bad.append(f"구르는 상자 — 패널 안 {scroll['inPanel']} · 밖 {scroll['outPanel']}"
                   f" · 몸통 {inner}")
    #   ③ 반 줄
    if extra['half']:
        bad.append(f"반 줄 {len(extra['half'])}개 — {extra['half'][0]['t']}")
    #   ④ 접히는 칸
    if wrap['bad']:
        b = wrap['bad'][0]
        bad.append(f"접히는 칸 {len(wrap['bad'])}개 — {b['kind']} {b['lines']}줄 {b['text']!r}")
    #   ⑤ 빈 자리
    over = [(p['id'], p['blank']) for p in extra['panels'] if p['blank'] > BLANK_MAX]
    if over:
        bad.append(f"빈 자리 > {BLANK_MAX}px — " + ' · '.join(f'{i} {n}px' for i, n in over))
    #   ⑥ 그림 칸의 바닥 — **1920 에서만**(머리 CHART_MIN).
    if f'@{CHART_MIN_AT[0]}x{CHART_MIN_AT[1]}' in key:
        ch = next((p for p in extra['panels'] if p['id'] == 'fx.chart'), None)
        #   판 키 = 몸통 + 테두리. 몸통만 세면 테두리(58px)를 빼먹고 늘 빨개진다.
        if ch is not None and ch['bodyH'] + 58 < CHART_MIN:
            bad.append(f"그림 칸이 {ch['bodyH'] + 58}px — 바닥 {CHART_MIN}px 밑이다")
    return bad


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3181')
    ap.add_argument('--plant', action='store_true', help='심은 결함 다섯에 전부 우나')
    a = ap.parse_args(argv)

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('✗ playwright 가 없다 — **못 쟀다**(통과가 아니다)')
        return 1

    wrap_probe = cw.PROBE.replace(
        '__ALLOW__', json.dumps([x['sel'] for x in cw.ALLOW], ensure_ascii=False))
    plants = PLANTS if a.plant else {'': ''}

    out: dict[str, dict] = {}
    #   심은 이름 → 그 심기에서 **울었나**
    rang: dict[str, int] = {k: 0 for k in PLANTS}
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        for w, h in VIEWPORTS:
            ctx = br.new_context(viewport={'width': w, 'height': h})
            for r in ROUTES:
                for pname, body in plants.items():
                    key = f'{r}@{w}x{h}' + (f' [{pname}]' if pname else '')
                    pg = ctx.new_page()
                    try:
                        pg.goto(f'{a.base}/{r}', wait_until='domcontentloaded', timeout=120_000)
                        #   ★★★ 하이드레이트와 **잰 키로 다시 그리기**를 기다린다 —
                        #     `_FiccTab` 이 rAF 두 번 + 400ms 뒤에 줄 수를 고친다.
                        #     ⚠ 2,600ms 로는 **모자랐다**(실측 2026-11-24): 첫 요청이
                        #       26초 컴파일이라 그 화면만 **1440 묶음인 채로** 재여
                        #       「빈 자리 110px」이라는 **가짜 빨강**이 났다. 「못 쟀다」를
                        #       「쟀다」로 센 모양이다 ⇒ 줄 수가 **멎을 때까지** 기다린다.
                        pg.wait_for_timeout(1200)
                        prev, same = -1, 0
                        for _ in range(40):
                            got = pg.evaluate(
                                "() => document.querySelectorAll("
                                "'[data-panel-id=\"fx.table\"] tbody tr').length")
                            same = same + 1 if got == prev else 0
                            prev = got
                            if same >= 3 and got > 0:
                                break
                            pg.wait_for_timeout(250)
                        pg.wait_for_timeout(300)
                        #   심기와 재기를 **한 호출**에(머리 ★★★ · 틈이 없다)
                        res = pg.evaluate(
                            '() => {' + body + ' return {s: (' + cs.PROBE + ')(), '
                            'w: (' + wrap_probe + ')(), x: (' + EXTRA + ')()}; }')
                        bad = judge(key, res['s'], res['w'], res['x'])
                        out[key] = {'bad': bad, 'panels': res['x']['panels'],
                                    'rows': res['x']['rows'], 'main': res['s']['main'],
                                    'seen': res['w']['seen']}
                        if pname and bad:
                            rang[pname] += 1
                    except Exception as e:  # noqa: BLE001 — 못 연 것은 **실패**다
                        out[key] = {'bad': [f'못 열었다: {type(e).__name__} {str(e)[:60]}']}
                    pg.close()
            ctx.close()
        br.close()

    print('=' * 78)
    print(f'  FICC 자리 — 화면 {len(ROUTES)} × 창 {len(VIEWPORTS)}'
          + (f' × 심기 {len(PLANTS)}' if a.plant else '') + f' = {len(out)}칸')
    print('=' * 78)
    fails = 0
    for key, v in out.items():
        if v['bad']:
            fails += 1
            print(f'  ⛔ {key}')
            for b in v['bad']:
                print(f'       {b}')
        else:
            blanks = ' · '.join(f"{p['id']} {p['blank']}px" for p in v['panels'])
            print(f"  ✓  {key:26s} 줄 {v['rows']:2d} · 칸 {v['seen']:3d} · 창 {v['main']}px"
                  f' · 빈 자리 {blanks}')

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')

    if a.plant:
        print()
        #   ★★★ 심은 결함은 **전부** 잡혀야 한다. 하나라도 조용하면 자가 눈이 먼 것이다.
        silent = [k for k, n in rang.items() if n == 0]
        for k, n in rang.items():
            print(f"  {'✓' if n else '✗'} 심은 결함 「{k}」 — {n}/{len(ROUTES) * len(VIEWPORTS)}칸에서 울었다")
        if silent:
            print(f'\n✗ 조용한 심기 {len(silent)}: {", ".join(silent)}')
            return 1
        print('\n✓ 심은 결함 다섯에 전부 운다')
        return 0

    print(f"\n  {'✓ 다섯 다 통과' if fails == 0 else f'✗ 빨간 칸 {fails}'}")
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
