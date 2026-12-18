# -*- coding: utf-8 -*-
"""GLOBAL 두 화면의 **배치**를 잰다 — 창 스크롤 · 상자 스크롤 · 반 줄 · 접힌 칸 · 빈자리.

    python tools/check_global_layout.py
    python tools/check_global_layout.py --base http://127.0.0.1:3189
    python tools/check_global_layout.py --plant       # 심은 결함에 빨개지나 (5/5)
    python tools/check_global_layout.py --json <path>

[OWNER 2026-11-23] 「No window scroll, no inner scroll, no half rows, no wrapped cells」
[OWNER 2026-11-24] 실제 창은 **1920×911** 이다 — 1080 이 아니다. No panel with more than 40px blank at either size.」

── 왜 또 하나 짓나 ───────────────────────────────────────────────────────────────
지금 있는 자 셋이 **이 다섯을 같이 못 본다**:
  · `tools/check_scroll.py`  — 창(본문)만. 게이트에서 **`:3177`(옛 앱)** 을 본다.
  · `tools/check_wrap.py`    — 접힌 칸만. 라우트가 CALENDAR 셋으로 못박혀 있다.
  · `apps/web-astryx/tools/check_screens.py` — 상자 넘침은 보지만 **반 줄과 빈자리**를
    안 본다. 그 둘이 이 탭의 수락 기준이다(줄 하나가 반만 보이면 그 수는 못 읽는다).

★★★ **재는 셈을 두 벌로 베끼지 않는다** — `check_scroll.PROBE` 와 `check_wrap.PROBE` 를
  **그대로 불러서** 쓴다(머리 ★ 가 그 둘에도 적혀 있다). 여기서 더하는 것은 둘뿐이다:
    · **반 줄** — 줄의 아래쪽이 구르는 칸의 밑변을 넘으면 그 줄은 반만 보인다.
      `check_screens` 의 「상자 안 넘침」은 **가로**만 보고 세로 반 줄을 안 센다.
    · **빈자리** — 패널 몸통에서 마지막 내용 아래로 남는 px. 40 을 넘으면 결함이다
      (판이 제 자리를 못 채우면 「한 화면」이 거짓이 된다).

⚠ **「못 쟀다」는 「통과」가 아니다** — 화면을 못 열었으면 실패이고, 본 패널이 0 개여도
  실패다(고르개가 빗나간 것이지 깨끗한 것이 아니다). 이 리포가 되풀이해 앓은 병이다.
⚠ 이 자는 `tools/gate.py` 에 **안 걸려 있다** — 공유 단계의 숙제다(인계문 H).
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
ROUTES = ['macro/global', 'macro/policy']
#   ★★★ **오너의 실제 창은 1920×911 이다** [OWNER 2026-11-24 실측: innerHeight 911 ·
#   outerWidth 1920 · DPR 1]. 1080 은 **틀린 상수**였다 — 창 틀·탭줄·작업표시줄이 169px 를
#   먹는다. 1080 으로 맞춘 자리는 오너 화면에서 **169px 만큼 넘친다** ⇒ 맞춤 규칙은
#   상수가 아니라 **잰 컨테이너 높이**에서 나와야 한다.
#   ⚠ 1440×810 은 **둘째** 창이다(좁은 쪽 확인용). 첫째가 1920×911 이다.
VIEWPORTS = [(1920, 911), (1440, 810)]

#   창이 이만큼 넘으면 결함 — `check_scroll.SLACK` 과 같은 뜻이라 그 수를 쓴다.
#   패널 몸통의 **빈자리** 천장은 오너가 준 수다.
BLANK_MAX = 40
#   반 줄 — 줄의 밑변이 구르는 칸의 밑변을 이만큼 넘으면 「반만 보인다」로 센다.
#   0 이 아니라 1 인 까닭은 테두리·반올림이다(`check_scroll` 의 `SLACK` 과 같은 까닭).
HALF_SLACK = 1


def load(name: str):
    """`tools/<name>.py` 를 모듈로 — 그 파일의 `PROBE` 를 **그대로** 쓰려고."""
    p = ROOT / 'tools' / f'{name}.py'
    spec = importlib.util.spec_from_file_location(name, p)
    if spec is None or spec.loader is None:
        raise SystemExit(f'✗ {p} 를 못 읽었다 — 못 쟀다(통과가 아니다)')
    m = importlib.util.module_from_spec(spec)
    sys.modules[name] = m
    spec.loader.exec_module(m)
    return m


#   ── 이 자가 **더하는** 둘 ───────────────────────────────────────────────────
EXTRA = """() => {
  const r = (e) => e.getBoundingClientRect();
  const panels = [...document.querySelectorAll('.sr-panel:not(.sr-panel-body)')];
  const out = [];
  for (const p of panels) {
    const id = p.getAttribute('data-panel-id');
    /*  몸통 — `Panel` 이 `LayoutContent` 로 세우는 구르는 칸. 손잡이가 `data-panel-body` 다
        (`src/ui/shell/Panel.tsx` 의 측정 계약). 없으면 **못 쟀다**로 적는다. */
    const body = p.querySelector('[data-panel-body]');
    if (!body) { out.push({id, err: 'no-body'}); continue; }
    const bb = r(body);
    /*  빈자리 — 마지막 «내용»의 밑변부터 몸통 밑변까지.
        ★★★ **자손 전부를 본다 — 직계 자식만 보면 안 된다**(2026-11-24 수리).
        직계 자식만 재니 Rates 판이 「빈자리 46px」로 빨개졌는데 실제 빈자리는 33px
        이었다: `FIT.table` 의 flex 가 표를 감싼 칸을 **표보다 13px 짧게** 잡아서
        그 칸의 밑변이 표 밑변보다 위에 있었다. 자가 그 13px 을 빈자리로 세어
        **화면이 아니라 자가 틀린 자리에서 줄을 빼게** 만들던 것이다.
        ⇒ 가장 깊은 자손까지 훑어 **가장 아래 밑변**을 쓴다. 넘치는 자손도 그대로
          세므로 상자 스크롤 검사와 같은 것을 본다. */
    let lastBottom = bb.top;
    const walk = (e) => {
      for (const k of e.children) {
        const kb = r(k);
        if (kb.height > 0) lastBottom = Math.max(lastBottom, kb.bottom);
        walk(k);
      }
    };
    walk(body);
    const blank = Math.round(bb.bottom - lastBottom);
    /*  반 줄 — 표의 몸통 줄 가운데 밑변이 몸통 밑변을 넘는 것. 「아예 안 보이는 줄」과
        「반만 보이는 줄」을 가른다: 윗변이 몸통 안이면 **반 줄**이다. */
    const half = [];
    for (const tr of p.querySelectorAll('tbody tr')) {
      const tb = r(tr);
      if (tb.top < bb.bottom - 1 && tb.bottom > bb.bottom + 1) {
        half.push({ text: (tr.textContent || '').trim().slice(0, 28),
                    cut: Math.round(tb.bottom - bb.bottom) });
      }
    }
    out.push({
      id,
      panelH: Math.round(r(p).height),
      bodyH: Math.round(bb.height),
      bodyScroll: body.scrollHeight,
      innerScroll: body.scrollHeight > body.clientHeight + 2,
      blank,
      half,
      rows: p.querySelectorAll('tbody tr').length,
    });
  }
  return { panels: out };
}"""

#   심기 — 다섯. 줄 둘째 칸이 **그 심기가 울려야 하는 검사의 글자**다 — 「아무 글이나
#   새로 떴다」로 세면 한 심기가 **다른 검사**를 울린 것을 통과로 읽는다(실제로 그랬다:
#   `half` 가 「상자 스크롤」만 울리고 「반 줄」은 안 울렸는데 ✓ 로 찍혔다).
PLANTS = {
    #   본문에 긴 블록 — 창이 구른다.
    'window': ('창 넘침',
               " const m=document.querySelector('main')"
               "||document.getElementById('astryx-app-shell-main');"
               " if(m){const d=document.createElement('div');"
               " d.style.minHeight='4000px'; d.style.flexShrink='0';"
               " m.appendChild(d);}"),
    #   패널 몸통에 긴 블록 — 상자가 구른다.
    #   ⚠ **`flex-shrink: 0` 과 `min-height` 가 둘 다 필요하다.** 몸통은 플렉스 칸이라
    #     `height` 만 준 블록은 **줄어들어** 아무 일도 안 났다(첫 판에서 이 심기가 조용했다).
    'inner': ('상자 스크롤',
              " const b=document.querySelector('[data-panel-body]');"
              " if(b){const d=document.createElement('div');"
              " d.style.minHeight='4000px'; d.style.flexShrink='0';"
              " b.appendChild(d);}"),
    #   몸통을 **줄 반 칸만큼** 줄인다 — 마지막 줄이 반만 보인다.
    'half': ('반 줄',
             " const b=document.querySelector('[data-panel-body]');"
             " if(b){b.style.height=(b.clientHeight-15)+'px'; b.style.overflowY='auto';}"),
    #   좁은 칸에 긴 글자 — 접힌다.
    'wrap': ('접힘',
             " const td=document.querySelector('td');"
             " if(td){td.style.maxWidth='24px';"
             " td.textContent='접히는 아주 긴 글자 열두 자 이상';}"),
    #   몸통을 크게 — 빈자리가 생긴다.
    'blank': ('빈자리',
              " const b=document.querySelector('[data-panel-body]');"
              " if(b){b.style.height='900px';}"),
}


def judge(route: str, vw: int, vh: int, scroll: dict, wrap: dict, extra: dict) -> list[str]:
    """그 한 칸의 **결함 줄들**. 빈 목록이면 깨끗하다."""
    bad: list[str] = []
    tag = f'{route}@{vw}x{vh}'

    #   ① 창
    if not scroll.get('hasMain', True):
        bad.append(f'{tag} `<main>` 이 없다 — **못 쟀다**(통과가 아니다)')
    elif scroll['main'] > 2:
        bad.append(f'{tag} 창 넘침 {scroll["main"]:,}px')
    #   가짜 0 — 패널이 전부 빈 상태면 짧아서 당연히 0 이다.
    if scroll.get('panels', 0) > 0 and scroll.get('emptyPanels', -1) == scroll.get('panels'):
        bad.append(f'{tag} 패널 {scroll["panels"]}개가 **전부** 빈 상태 — 가짜 0')

    #   ② 접힌 칸
    if wrap['seen'] == 0:
        bad.append(f'{tag} 본 칸이 0 개다 — 고르개가 빗나갔다(통과가 아니다)')
    for b in wrap['bad']:
        bad.append(f'{tag} 접힘 {b["kind"]} {b["panel"] or "-"} {b["lines"]}줄 「{b["text"]}」')

    #   ③ 패널마다 — 상자 스크롤 · 반 줄 · 빈자리
    ps = extra['panels']
    if not ps:
        bad.append(f'{tag} 본 패널이 0 개다 — 고르개가 빗나갔다(통과가 아니다)')
    for p in ps:
        if p.get('err'):
            bad.append(f'{tag} {p["id"]} 몸통을 못 찾았다({p["err"]}) — 못 쟀다')
            continue
        if p['innerScroll']:
            bad.append(f'{tag} {p["id"]} 상자 스크롤 {p["bodyScroll"]}>{p["bodyH"]}'
                       f' (+{p["bodyScroll"] - p["bodyH"]}px)')
        for h in p['half']:
            bad.append(f'{tag} {p["id"]} 반 줄 {h["cut"]}px 「{h["text"]}」')
        if p['blank'] > BLANK_MAX:
            bad.append(f'{tag} {p["id"]} 빈자리 {p["blank"]}px > {BLANK_MAX}px')
    return bad


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3189')
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--json', help='결과를 적을 파일')
    a = ap.parse_args(argv)

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('✗ playwright 가 없다 — **못 쟀다**(통과가 아니다)')
        return 2

    scroll = load('check_scroll')
    wrapm = load('check_wrap')
    wrap_probe = wrapm.PROBE.replace(
        '__ALLOW__', json.dumps([x['sel'] for x in wrapm.ALLOW], ensure_ascii=False))

    def run_probes(pg, plant: str | None) -> tuple[dict, dict, dict]:
        """**심고 바로 재는 한 호출** — 틈이 있으면 늦은 재렌더가 심은 것을 지운다
        (`check_scroll.py` 머리의 그 까닭 · 2026-11-09 에 두 번 틀렸다)."""
        pre = plant or ''
        return (
            pg.evaluate('() => {' + pre + ' return (' + scroll.PROBE + ')(); }'),
            pg.evaluate('() => {' + pre + ' return (' + wrap_probe + ')(); }'),
            pg.evaluate('() => {' + pre + ' return (' + EXTRA + ')(); }'),
        )

    rows: dict = {}
    errs: list[str] = []
    bad: list[str] = []
    rang: dict[str, list[str]] = {k: [] for k in PLANTS}

    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        for vw, vh in VIEWPORTS:
            ctx = br.new_context(viewport={'width': vw, 'height': vh})
            for route in ROUTES:
                key = f'{route}@{vw}x{vh}'
                pg = ctx.new_page()
                try:
                    pg.goto(f'{a.base}/{route}', wait_until='domcontentloaded', timeout=120_000)
                    pg.wait_for_timeout(2500)
                    s, w, e = run_probes(pg, None)
                    rows[key] = {'scroll': s, 'wrap': w, 'extra': e}
                    bad += judge(route, vw, vh, s, w, e)
                    if a.plant:
                        for name, (want, js) in PLANTS.items():
                            ps, pw, pe = run_probes(pg, js)
                            hit = judge(route, vw, vh, ps, pw, pe)
                            #   심기 전에 이미 있던 결함은 빼고 센다 — 「새로 운 것」만.
                            #   ★ **그 심기의 검사가** 울렸나 — 글자로 가린다.
                            fresh = [x for x in hit if x not in bad and want in x]
                            if fresh:
                                rang[name].append(f'{key}: {fresh[0]}')
                            #   심은 것을 **되돌린다** — 다시 불러서 다음 심기가
                            #   앞 심기 위에 쌓이지 않게 한다.
                            pg.reload(wait_until='domcontentloaded', timeout=120_000)
                            pg.wait_for_timeout(1500)
                except Exception as ex:   # noqa: BLE001 — 못 연 것은 **실패**다
                    errs.append(f'{key}: {type(ex).__name__} {str(ex)[:70]}')
                pg.close()
            ctx.close()
        br.close()

    print('=' * 78)
    print(f'  GLOBAL 배치 — 화면 {len(ROUTES)} × 창 {len(VIEWPORTS)} = {len(rows)}칸')
    print('=' * 78)
    for key, v in rows.items():
        s, e = v['scroll'], v['extra']
        print(f'  {key:26s} 창 {s["main"]:>5}px · 패널 {len(e["panels"])}'
              f' · 접힘 {len(v["wrap"]["bad"])} · 본 칸 {v["wrap"]["seen"]}')
        for q in e['panels']:
            if q.get('err'):
                print(f'      {q["id"]:22s} 몸통 없음({q["err"]})')
                continue
            print(f'      {str(q["id"]):22s} 판 {q["panelH"]:>4} 몸통 {q["bodyH"]:>4}'
                  f' 내용 {q["bodyScroll"]:>4} 빈자리 {q["blank"]:>4} 줄 {q["rows"]:>3}'
                  f' 반줄 {len(q["half"])}')
    if a.json:
        out = pathlib.Path(a.json)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps({'rows': rows, 'bad': bad, 'errs': errs},
                                  ensure_ascii=False, indent=1), encoding='utf-8')

    print()
    for x in errs:
        print(f'  ✗ {x}')
    for x in bad:
        print(f'  ⛔ {x}')

    if a.plant:
        print()
        print('=' * 78)
        print('  심은 결함에 울리나 — 다섯')
        print('=' * 78)
        for name, (want, _js) in PLANTS.items():
            ok = bool(rang[name])
            print(f'  {"✓ 운다  " if ok else "✗ 조용함"} {name:<8} ({want}) {rang[name][:1]}')
        silent = [k for k in PLANTS if not rang[k]]
        if silent:
            print(f'  ✗ 조용한 심기 {silent} — 자가 눈먼 것이다')
            return 1

    if errs or bad:
        print(f'\n  ✗ 실패 — 못 쟀다 {len(errs)} · 결함 {len(bad)}')
        return 1
    print('\n  ✓ 통과 — 창 0 · 상자 0 · 반 줄 0 · 접힘 0 · 빈자리 ≤ '
          f'{BLANK_MAX}px')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
