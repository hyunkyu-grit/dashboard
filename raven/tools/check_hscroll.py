# -*- coding: utf-8 -*-
"""**패널 안이 가로로 구르나** — 1920×911 에서 재서 하나라도 구르면 실패. 2026-11-26.

    uv run tools/check_hscroll.py                # 제품(apps/web-astryx)을 잰다
    RAVEN_SCROLL_BASE=http://127.0.0.1:3283 uv run tools/check_hscroll.py
    uv run tools/check_hscroll.py --plant        # 심은 결함에 빨개지는지 본다

★★★ **왜 생겼나** [OWNER 2026-11-26 A2]. 지금까지 가로를 재는 자가 둘 있었는데 둘 다
  이 자리를 못 봤다:
    · `check_scroll.py`        — **세로만** 본다(`overflowY`). 가로는 아예 안 센다.
    · `check_home_scroll.py`   — 가로를 보지만 **`home/now` 한 화면**만 돈다.
  그래서 「패널 안에서 가로로 구르는 칸」을 **전 화면에서** 묻는 자가 없었다.

★★★ **「표가 몸통보다 넓다」를 «무엇과» 견주느냐가 이 자의 전부다** — 레인 1 이 여기서
  틀렸다(2026-11-25). 거기서는 표(820px)를 `[data-panel-body]`(796px)와 견주고
  「24px 넘친다」고 적었는데, `[data-panel-body]` 는 **구르는 칸이 아니다** — 구르는 칸은
  그 위의 `.astryx-layout-content`(820px)이고 거기서는 `scrollWidth − clientWidth = 0`
  이다. 표 오른쪽 끝은 패널 오른쪽에서 **1px 안쪽**이고 잘리는 것이 없다.
  ⇒ 같은 자를 그대로 두면 **열세 화면이 늘 +24 로 빨갛고**, 늘 빨간 검사는 안 읽힌다.
  ⇒ 이 자는 **진짜 구르는 조상**(`overflow-x` 가 `auto`·`scroll` 인 가장 가까운 조상)을
    찾아 거기서 잰다. 조상이 없으면 그 표는 **구를 수가 없다** — 넘쳐도 잘리지 않는다.

── 무엇을 보나 ─────────────────────────────────────────────────────────────
  ① 패널 안 아무 칸이나 `overflow-x: auto|scroll` 인데 `scrollWidth > clientWidth + 1`
  ② 패널 안 `table` 이 **제 구르는 조상**보다 넓다(+1 초과)
⚠ 숨긴 이름표는 ①에 안 걸린다 — 그것들은 `overflow: hidden` 이라 고르개가 처음부터 뺀다
  (`astryx-field-label` 의 「… 그림에 올리기」가 그 꼴이다. 실측 2026-11-25 에 열두 자리).
⚠ 「못 쟀다」와 「통과」를 섞지 않는다 — 화면을 못 열면 **실패**이고, 패널이 0 개인 화면도
  **실패**다(고르개가 빗나간 것이지 깨끗한 것이 아니다).
"""

from __future__ import annotations

import argparse
import pathlib
import sys

#   ★ 관문 세션 — **한 자리**(`tools/gate_session.py`). 셈을 베껴 두지 않는다.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from gate_session import add_cookie_arg, cookies_for  # noqa: E402
import shard  # noqa: E402
import target  # noqa: E402
import json
import os

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'diag'

#   창은 **하나**다 — 오너의 실제 창([OWNER 2026-11-24 D1] 「hard target is 1920x911」).
#   좁은 창은 `check_scroll.py` 가 참고로 돌고, 가로는 이 창에서만 떨어뜨린다.
HARD = (1920, 911)

#   면제 — 줄마다 **까닭과 날짜**를 적는다. 까닭 없는 줄은 항목이 아니다.
EXCUSED: dict[str, str] = {
    'news/feeds': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/watch': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/registry': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/live': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/archive': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    #   ⚠ 이 한 줄은 **「패널 0개」 면제**다 — 가로 넘침 면제가 아니다. `/huginn` 은
    #     일부러 빈 화면 한 장(`Absent kind="not-built"`)이고 판이 생기면 저절로 재어진다.
    #   ★★★ **까닭을 고쳤다** [PASS 5.0] — 옛 줄은 「아직 안 지은 화면」이었고
    #     그것은 **지금 거짓이다**(화면은 지어졌다). 면제를 떼고 재 보니 이 자가
    #     세는 **패널**(`[data-panel-id]`)이 대화 화면에 **설계상 없다**.
    'huginn': '2026-11-26 대화 화면 — 패널이 설계상 0 개다(실측). 판이 생기면 '
              '저절로 재어진다.',
    #   가닥판도 같다. ⚠ 첫 측정의 「판 0」은 **면제가 아니라 결함**이었다(임자가
    #   어긋나 턴이 안 그려졌다 — `make_eval_thread.py` 수리). 고친 뒤에도 0 이다.
    'huginn/t': '2026-11-26 대화 가닥판 — 턴은 그려지는데(실측) 패널이 설계상 '
                '0 개다. 판이 생기면 저절로 재어진다.',
}

def excuse(route: str) -> str | None:
    """이 주소의 면제 까닭 — 앞 두 토막(`huginn/t`)으로도 본다.

    ⚠ 가닥판은 주소에 **동적 id** 가 들어간다(`huginn/t/th_gate_thread`). 열쇠에
      그 id 를 적으면 id 가 두 자리에 살게 되고 한 자리가 낡는다 — 정본은
      `diag/eval_thread_id.txt` 다.
    """
    return (EXCUSED.get(route)
            or EXCUSED.get('/'.join(route.split('/')[:2])))


PROBE = r"""() => {
  const tx = (e) => (e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '');
  const uniq = [...document.querySelectorAll('[data-panel]')];
  const panels = uniq.filter((p) => !uniq.some((q) => q !== p && q.contains(p)));
  const name = (p) => tx(p.querySelector('[data-panel-head] h1,[data-panel-head] h2,[data-panel-head] h3'))
    || p.getAttribute('data-panel-id') || '(이름 없음)';
  /*  **진짜 구르는 조상** — 가로로 구를 수 있는 가장 가까운 조상. 없으면 null 이고,
      그러면 그 안의 내용은 넘쳐도 «잘리지 않는다»(조상이 clip 하지 않는다). */
  const scrollerOf = (el) => {
    let n = el.parentElement;
    while (n && n !== document.body) {
      const s = getComputedStyle(n);
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') return n;
      n = n.parentElement;
    }
    return null;
  };
  const bad = [];
  let seenPanels = 0;
  for (const p of panels) {
    seenPanels += 1;
    //   ① 구르는 칸
    for (const e of p.querySelectorAll('*')) {
      const s = getComputedStyle(e);
      if (s.overflowX !== 'auto' && s.overflowX !== 'scroll') continue;
      const d = e.scrollWidth - e.clientWidth;
      if (d > 1) {
        bad.push({kind: 'scroller', panel: name(p), tag: e.tagName.toLowerCase(),
          cls: String(e.className || '').split(' ').slice(0, 2).join('.').slice(0, 34),
          cw: e.clientWidth, sw: e.scrollWidth, d: Math.round(d)});
      }
    }
    //   ③ **제 상자가 글자를 자른 칸** — 스크롤바가 «안» 서는 잘림이다.
    //      [2026-11-26] 레인 1 B1 에서 실제로 난 결함이 이 모양이다: 열 머리가 제 칸
    //      밖으로 32px·23px 나갔는데 ①②(구르는 상자)와 접힘 자 셋 다 조용했다.
    //      `overflow: hidden` 이라 스크롤바가 없고, 글자는 그냥 **사라진다**.
    //      ⚠ 말줄임 금지(이 리포 규약)와 같은 등급의 읽기 결함이다.
    for (const e of p.querySelectorAll('th, td')) {
      const d = e.scrollWidth - e.clientWidth;
      if (d > 1) {
        bad.push({kind: 'clip', panel: name(p), tag: e.tagName.toLowerCase(),
          cls: tx(e).slice(0, 34), cw: e.clientWidth, sw: e.scrollWidth, d: Math.round(d)});
      }
    }
    //   ② 표가 제 구르는 조상보다 넓나
    for (const t of p.querySelectorAll('table')) {
      const box = scrollerOf(t);
      if (!box) continue;
      const d = Math.round(t.getBoundingClientRect().width) - box.clientWidth;
      if (d > 1) {
        bad.push({kind: 'table', panel: name(p), tag: 'table', cls: '',
          cw: box.clientWidth, sw: Math.round(t.getBoundingClientRect().width), d});
      }
    }
  }
  //   심기가 **닿을 수 있는** 화면인가 — 구르는 조상 안에 표가 있어야 넓힐 수 있다.
  //   ⚠ 이 수가 없으면 「표가 없어서 안 운 화면」과 「울어야 하는데 안 운 화면」이 섞인다.
  let plantable = 0;
  for (const p of panels) for (const t of p.querySelectorAll('table')) {
    //   ③ 이 생긴 뒤로는 **표가 있으면 닿는다**(머리 칸을 좁히는 심기는 구르는 조상이
    //      필요 없다). 그래서 조건이 `scrollerOf` 에서 「표가 있나」로 넓어졌다.
    if (t) { plantable += 1; break; }
  }
  return {panels: seenPanels, plantable, bad};
}"""

#   심기 — 패널 안 첫 표를 **억지로 넓혀** 구르게 만든다. 이 자가 빨개져야 한다.
#   ★ 심기와 재기를 **한 호출**에 둔다(`check_scroll.py` 의 그 까닭 — 늦은 재렌더가 지운다).
#   ⚠ **첫 패널만 심으면 안 된다** — 그 판에 표가 없는 화면이 있다(실측 2026-11-26:
#     `scan/sleeve`·`cal/events` 의 첫 판이 그림이라 「안 울었다」로 나왔다). 판을 다 돈다.
PLANT = (
    " for (const p of document.querySelectorAll('[data-panel]')) {"
    " { const t = p.querySelector('table');"
    "   const box = t && (() => { let n = t.parentElement;"
    "     while (n && n !== document.body) { const s = getComputedStyle(n);"
    "       if (s.overflowX === 'auto' || s.overflowX === 'scroll') return n; n = n.parentElement; } return null; })();"
    "   if (box) { box.style.overflowX = 'auto';"
    "     t.style.setProperty('max-width', 'none', 'important');"
    "     t.style.setProperty('min-width', (box.clientWidth + 400) + 'px', 'important');"
    "     t.style.setProperty('width', (box.clientWidth + 400) + 'px', 'important'); } }"
    #   규칙 ③ 의 심기 — 머리 칸 하나를 **좁히고 긴 글자**를 넣는다. 스크롤바는 안 선다.
    "   { const th = p.querySelector('th');"
    "     if (th) { th.style.setProperty('overflow', 'hidden', 'important');"
    "       th.style.setProperty('width', '18px', 'important');"
    "       th.style.setProperty('max-width', '18px', 'important');"
    "       th.textContent = '자르는 아주 긴 머리 글자 스물'; } } }"
)
#   ⚠ `max-width` 를 같이 풀어야 한다 — 표에 `FIT.table`(`width: fit-content; max-width: 100%`)
#     이 걸려 있어 인라인 `width` 만 주면 **100% 에서 잘린다.** 실측 2026-11-26: 그 바람에
#     `curve/{spreads,credit,vol}` 셋이 「심었는데 안 울었다」로 나왔고, 자가 아니라
#     **심기가** 안 닿은 것이었다.


def routes() -> list[str]:
    """`check_scroll.py::routes()` 를 **그대로** 쓴다 — 목록을 두 벌로 적지 않는다."""
    sys.path.insert(0, str(ROOT / 'tools'))
    from check_scroll import routes as r  # noqa: PLC0415

    return r()


def base_url() -> str:
    """제품 주소. 포트를 손으로 안 적는다 — `check_scroll.py` 와 **같은 자리**에서 읽는다."""
    sys.path.insert(0, str(ROOT / 'tools'))
    from check_scroll import product_base  # noqa: PLC0415

    #   ★★★ 기본값은 **이 트리의 한 수**다 [S2a] — `:3179` 는 본 체크아웃이다.
    return target.resolve_base()


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=None)
    add_cookie_arg(ap)
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--json', default=None)
    shard.add_arg(ap)
    a = ap.parse_args(argv)
    base = a.base or base_url()
    target.require_target(base, who='check_hscroll')

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('✗ playwright 가 없다 — **못 쟀다**(통과가 아니다)')
        return 2

    allr = routes()
    want = shard.slice_of(allr, a.shard)
    shard.say(a.shard, len(allr), len(want))
    probe = '() => {' + PLANT + ' return (' + PROBE + ')(); }' if a.plant else PROBE
    rows: dict[str, dict] = {}
    w, h = HARD
    with sync_playwright() as pw:
        br = pw.chromium.launch(channel='chrome', headless=True)
        ctx = br.new_context(viewport={'width': w, 'height': h})
        #   ★ [PASS 5.0] 로그인 뒤를 긁는다. 이 세 줄이 없어서 이 자가
        #     **로그인 화면을 재고** 「가로 넘침 47」을 적었다(실측).
        cookies_for(ctx, base, a.cookie)
        #   ★ [close-2] 재기 전에 한 번 깨운다(`target.warm` 머리말의 그 사고).
        target.warm(base, want)
        pg = ctx.new_page()
        for r in want:
            try:
                pg.goto(f'{base}/{r}', wait_until='domcontentloaded', timeout=120_000)
                pg.wait_for_timeout(2200)
                #   ★ 로그인으로 튕기면 **못 잰 것**이다 — 판이 0 개라 그냥 두면 초록이 된다.
                if '/login' in pg.url or 'next=' in pg.url:
                    rows[r] = {'err': f'로그인으로 튕겼다 ({pg.url[:60]}) — 쿠키가 필요하다'}
                    continue
                rows[r] = pg.evaluate(probe)
            except Exception as exc:  # noqa: BLE001
                rows[r] = {'err': str(exc)[:160], 'why': target.why_closed(base, r)}
        br.close()

    if a.json:
        pathlib.Path(a.json).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')

    fails: list[str] = []
    excused: list[str] = []
    for r, v in rows.items():
        if 'err' in v:
            _w = target.CLOSED_WHY.get(v.get('why', 'unknown'), '')
            fails.append(f'{r} — 못 열었다 [{_w}]: {v["err"]}')
            continue
        if v['panels'] == 0:
            msg = f'{r} — 패널이 0개다(못 쟀다, 통과가 아니다)'
            (excused if excuse(r) else fails).append(msg)
            continue
        for b in v['bad']:
            line = ('%s — %s %s%s  %d ← %d (+%d)'
                    % (r, b['panel'], b['tag'], (('.' + b['cls']) if b['cls'] else ''),
                       b['cw'], b['sw'], b['d']))
            (excused if excuse(r) else fails).append(line)

    if a.plant:
        #   ★★★ **「표가 없어서 안 운 화면」을 「안 운 화면」으로 세지 않는다.** 심기는
        #     구르는 조상 안의 표를 넓히는 것이라 그런 표가 없는 화면(그림만 선 판 ·
        #     아직 안 지은 `/huginn`)은 애초에 닿지 않는다. 바닥은 **닿는 화면 전부**다.
        plantable = [r for r, v in rows.items() if 'err' not in v and v.get('plantable')]
        rang_ = [r for r in plantable if rows[r]['bad']]
        quiet = [r for r in plantable if not rows[r]['bad']]
        sys.stdout.write('심기가 닿는 화면 %d · 운 화면 %d\n' % (len(plantable), len(rang_)))
        for r in quiet[:6]:
            sys.stdout.write('   ✗ 안 울었다 — %s\n' % r)
        ok2 = len(plantable) >= 10 and not quiet
        sys.stdout.write('%s — 자가 %s\n' % ('PASS' if ok2 else 'FAIL',
                                             '닿는 화면 전부에서 운다' if ok2 else '안 운다'))
        return 0 if ok2 else 1

    for m in excused:
        sys.stdout.write('  ·  %s  (면제 — %s)\n' % (m, excuse(m.split(' — ')[0])))
    for m in fails:
        sys.stdout.write('  ✗  %s\n' % m)
    sys.stdout.write('\n%s %dx%d 에서 패널 안 가로 넘침 %d (면제 %d · 화면 %d)\n'
                     % ('✗' if fails else '✓', w, h, len(fails), len(excused), len(rows)))
    return 1 if fails else 0


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    raise SystemExit(main(sys.argv[1:]))
