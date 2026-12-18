# -*- coding: utf-8 -*-
"""**접히는 칸을 센다** — 창 스크롤·넘침·말줄임 셋이 다 통과하는 자리. 2026-11-23.

    uv run tools/check_wrap.py                      # CALENDAR 세 화면
    uv run tools/check_wrap.py --base http://127.0.0.1:3179
    uv run tools/check_wrap.py --plant              # 심은 결함에 빨개지나

── ★★★ 왜 또 하나 짓나 ──────────────────────────────────────────────────────
지금 있는 자 셋이 **같은 눈먼 자리**를 공유한다:
  · `check_scroll.py`  — 본문이 구르나. 칸이 접히면 **줄이 길어질 뿐** 안 구를 수 있다.
  · `scrollHeight` 넘침 — 접힌 칸은 상자 **안에서** 커지므로 상자는 안 넘친다.
  · 말줄임 세기        — 접히는 것은 자르는 것이 **아니라서** 0 으로 센다.
실측 2026-11-23: 「해외 지표」 열 줄 중 **셋만** 보였는데(이름이 세 줄로 접혔다) 셋 다
초록이었다. 「입찰일」이 두 줄로 접혀 줄 키가 50px 이 된 것도 마찬가지로 조용했다.

⇒ 이 자는 **줄 상자(line box)를 센다**. 한 글자 마디가 두 줄 이상에 걸치면 접힌 것이다.
   `getClientRects()` 가 그 수를 주므로 글꼴·자간·언어와 무관하게 참이다.

── 무엇을 보나 ──────────────────────────────────────────────────────────────
표의 칸(`td`·`th`) · 알약(`.astryx-token`) · 탭 이름표 · 판 제목(`h2`).
**허용목록**은 아래 `ALLOW` 하나이고, 줄마다 **왜 봐주는지**를 적는다.

⚠ 「못 쟀다」와 「통과」를 섞지 않는다 — 화면을 못 열었으면 **실패**이고, 본 칸이 0 개여도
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
from urllib.parse import urlparse
import os
import datetime as dt
import json

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'diag' / 'wrap_audit.json'

#   CALENDAR 세 화면. 공유 단계가 리포 전체로 넓힐 때 이 목록만 늘린다.
#   ★ SCAN 세 화면을 **같은 자에 더했다** [SCAN 레인 2026-11-23] — 두 번째 판본을 짓지
#     않는다. 통합 단계는 이 줄 하나를 합치면 된다.
#   ⚠ SCAN 은 `?v=` 속보기가 **아직 남아 있다**(MR 의 보드/계획은 이 레인이 합치는 중이고
#     RV 의 싼쪽/버티는폭도 그렇다) — 기본 보기만 재면 접히는 칸을 놓친다.
#   ★★★ **2026-11-26 에 여섯에서 열둘로 늘렸다** [OWNER 「extend its route list to
#     fx/*, today/*, macro/*, cal/*」]. 늘린 까닭이 실측이다: 2026-11-25 에 `fx/commodity`
#     의 「USD/MMBtu」와 「+14.23」이 두 줄로 쪼개졌는데 **이 자가 그 화면을 안 돌아서**
#     못 봤고, 레인의 제 대조기가 우연히 잡았다. 자가 안 보는 화면은 자가 없는 것과 같다.
#   ⚠ 목록은 **제품 내비의 하위 탭**과 같은 글자다(`layout.tsx`). 화면이 늘면 여기도 는다.
ROUTES = [
    'cal/events', 'cal/moef', 'cal/bok',
    'scan/rv', 'scan/mr', 'scan/sleeve',
    'fx/fx', 'fx/commodity',
    'today/home', 'today/archive',
    'macro/global', 'macro/policy',
]
#   ★★★ **과녁 창에서는 제품 라우트 «전부»를 돈다** [OWNER 2026-11-26 레인2 0.2].
#     아래 `ROUTES` 열둘은 **참고 창 둘**(1440x810 · 1920x1080)에만 남는다 — 그 둘은
#     떨어뜨리는 창이 아니고(`check_scroll.py` 의 D1 과 같은 선), 전 라우트 x 세 창은
#     한 번에 159화면이라 관문이 너무 느려진다.
#   ★ 과녁 창의 목록은 **`check_scroll.py::routes()` 를 그대로** 쓴다 — 목록을 두 벌로
#     적으면 화면이 늘 때 한쪽이 낡는다(`check_hscroll.py` 가 이미 같은 길이다).


#   ★ [OWNER 2026-12-08] 항목 하나를 고친 뒤의 확인은 **그 화면만** 잰다. `routes_for()` 가
#     창마다 불리므로 거르개를 **한 자리**에 둔다(두 자리에 적으면 한쪽이 낡는다).
ONLY: list[str] | None = None


def _narrow(rs: list[str]) -> list[str]:
    return rs if not ONLY else [r for r in rs if any(r.startswith(o) for o in ONLY)]


def routes_for(w: int, h: int) -> list[str]:
    """그 창에서 돌 라우트. 과녁 창이면 **제품 전부**, 아니면 손으로 고른 열둘."""
    if (w, h) != HARD:
        return _narrow(ROUTES)
    import sys as _sys  # noqa: PLC0415
    _sys.path.insert(0, str(ROOT / 'tools'))
    from check_scroll import routes as product_routes  # noqa: PLC0415

    return _narrow(product_routes())


#   ★ 맨 앞이 **오너의 실제 창**이다(실측 2026-11-24 · innerHeight 911).
VIEWPORTS = [(1920, 911), (1440, 810), (1920, 1080)]
#   떨어뜨리는 창 하나 [OWNER 2026-11-24 D1] — 이 창에서만 라우트 전부를 돈다.
HARD = (1920, 911)

#   ★★★ **여유 규칙** [OWNER 2026-11-30 · 대기줄 #21]. 「표 카드는 **여유 8px 이상**을
#     지키고, 폭은 **열의 정의역이 허락하는 가장 넓은 값**으로 잡는다. 카드마다 따로
#     고치지 말고 **한 규칙**으로.」
#   왜 생겼나(실측 2026-11-30): `curve/rates` 의 표가 492 상자에 **492** 로, `curve/credit`
#     이 1280 에서 471 상자에 **471** 로 — 여유가 **0px** 이었다. 넘치지는 않지만 열 하나만
#     넓혀도 **그날 접힌다**. D7 이 백분위 열에 7px 을 주려고 이름 열 천장을 내려야 했던
#     까닭이 그것이고, 그런 거래를 다음 사람이 또 하게 된다.
#   ⚠ **늘어나는 표는 규칙 밖**이다 — 상자를 꽉 채우는 표(행렬 꼴)는 여유가 구조상 0 이고
#     열이 남는 폭을 나눠 가지므로 **넘칠 수가 없다**. 가르는 자는 **세 폭에서 표 폭이
#     같은가**다: 같으면 내용이 폭을 정하는 표(규칙 안), 따라 변하면 늘어나는 표(밖).
SLACK_MIN = 8

#: 톱니와 견줄 때 **못 본 체하는 흔들림**(px).
#
#   ★★★ 같은 표가 같은 서버에서 **상자 1230 과 1232 를 오간다**(실측 2026-11-30 @1280x911:
#     `news/watch`·`admin/data-status` 는 1232 · `news/feeds`·`news/registry` 는 1230 —
#     **같은 패널의 같은 표**다). 세로 스크롤바가 섰다 안 섰다 하는 2px 이고 자료가 아니다.
#   ⇒ 그 2px 때문에 톱니가 매 판 「−264 → −266 더 나빠졌다」로 빨개졌다. **흔들림으로
#     빨개지는 자는 다음 사람이 끈다** — 그게 이 리포가 제일 경계하는 모양이다.
#   ⚠ **문턱(`SLACK_MIN`)에는 안 쓴다.** 이 수는 「톱니보다 나빠졌나」 한 곳에만 든다 —
#     거기 쓰면 여유 6px 짜리가 8 을 통과한다.
#   ⚠ 3px 이상 나빠지면 **그대로 빨갛다.** 흔들림을 봐주는 것이지 퇴행을 봐주는 것이 아니다.
SLACK_JITTER = 2.0
#   ★★★ **톱니.** 규칙을 켠 날 이미 어긋나 있던 자리가 **27화면 67건**이었고 그중 스물은
#     여유가 **음수**(표가 상자를 넘친다). 한 판에 다 고치는 것은 이 판의 일이 아니고,
#     규칙을 **끄는 것**은 더 나쁘다 ⇒ 이 리포가 이미 쓰는 톱니로 묶는다:
#     **여기 적힌 것만** 봐주고 **새로 생기면 빨강**, **적힌 것이 더 나빠져도 빨강**이다.
#     고친 자리는 줄에서 **지운다** — 지우는 것이 그 수리의 마지막 일이다.
SLACK_ALLOW = ROOT / 'tools' / 'wrap-slack-allowance.json'
SLACK_VIEWPORTS = [(1280, 911), (1440, 911), (1920, 911)]

#   ── 화면 면제 — **본 칸이 0 인 것이 «맞는»** 화면. 줄마다 까닭과 날짜.
#     ⚠ 기본은 **실패**다(고르개가 빗나간 것과 구별이 안 되므로). 여기 적힌 것만 봐준다.
EXCUSED: dict[str, str] = {
    #   ★★★ **까닭을 고쳤다, 면제를 되살린 것이 아니다** [PASS 5.0].
    #     옛 줄은 「2026-11-26 아직 안 지은 화면 — `Absent` 한 장」이었다. 그때는
    #     참이었고 **지금은 거짓이다**(작성칸·제안 카드·`@`멘션·대화판·접힌 증거
    #     줄이 선 화면이다). 틀린 까닭을 남기면 다음 사람이 그 글을 믿는다 —
    #     이 리포가 여섯 번 밟은 병이다.
    #   ⇒ 면제를 떼고 **실제로 재 봤다**(2026-11-26 · 로그인 뒤 `--cookie`):
    #     「본 칸이 0 개다 — 고르개가 빗나갔다」. 빗나간 것이 맞다 — 이 자가 세는
    #     것은 **표·알약·탭 칸**이고 대화 화면에는 그런 칸이 **설계상 없다**
    #     (`ChatComposer`·`ClickableCard`·`ChatMessageBubble`·`Collapsible`).
    #   ⚠ 글줄이 안 재어진다는 뜻은 아니다 — 가로 넘침은 `check_hscroll`,
    #     창 구르기는 `check_scroll` 이 이 화면에서 **실제로** 재고 둘 다 초록이다.
    #   ⬜ 대화 거품의 줄바꿈을 재려면 이 자에 **거품 고르개를 더해야** 한다 —
    #     그것은 가드를 넓히는 일이고 **오너 결정**이다. 지금은 그 사실을 적는다.
    'huginn': '2026-11-26 대화 화면 — 표·알약·탭 칸이 **설계상 0 개**다(실측). '
              '거품 줄바꿈을 재려면 고르개를 더해야 하고 그건 오너 결정이다.',
    #   가닥판(`huginn/t/<id>`)도 같은 화면이다 — 다만 **공짜로 적지 않았다**:
    #   처음 쟀을 때 「본 칸 0」이 났고 그것은 **면제할 일이 아니라 결함**이었다
    #   (가닥 임자가 평가 사용자라 임자 확인이 403 을 주고 화면이 턴을 **조용히**
    #   안 그렸다 — `make_eval_thread.py` 를 고쳤다). 고친 뒤 다시 재니 턴 둘과
    #   긴 글이 **그려지고** 그래도 표·알약·탭 칸은 0 이다 ⇒ 이제 설계다.
    #   ⚠ 열쇠에 **가닥 id 를 적지 않는다** — id 의 정본은 `diag/eval_thread_id.txt`
    #     한 자리다. 아래 찾는 자가 앞 두 토막(`huginn/t`)으로도 본다.
    'huginn/t': '2026-11-26 대화 가닥판 — 턴은 그려지는데(실측) 표·알약·탭 칸이 '
                '**설계상 0 개**다. 거품 줄바꿈은 오너 결정이다.',
}


#   ── 허용목록 — **고르개와 까닭을 같이 적는다.** 까닭 없는 줄은 두지 않는다.
ALLOW: list[dict[str, str]] = [
    {
        'sel': '[data-panel-source]',
        'why': '판 머리의 출처 줄은 **문장**이다(기준일·원천·규칙). 한 줄로 못 줄이고, '
               '접혀도 칸이 아니라 머리라 표가 안 밀린다.',
    },
    {
        'sel': '[data-panel-info]',
        'why': 'ⓘ 뒤의 글은 말풍선이고 화면 흐름에 없다.',
    },
    {
        'sel': '[data-empty-kind]',
        'why': '빈 상태의 설명 한 줄은 **없을 때만** 선다 — 자료가 차면 사라진다.',
    },
]

PROBE = """() => {
  const ALLOW = __ALLOW__;
  const inAllow = (el) => ALLOW.some((s) => el.closest(s));
  /*  한 글자 마디가 **몇 줄에 걸쳤나**. 글꼴·언어와 무관한 유일한 자다. */
  const lineCount = (node) => {
    const r = document.createRange();
    r.selectNodeContents(node);
    return r.getClientRects().length;
  };
  const targets = [
    ['cell', 'td, th'],
    ['token', '.astryx-token'],
    ['tab', '.astryx-tab-list a, .astryx-tab-list button'],
    ['title', '[data-panel] h2'],
  ];
  const bad = [];
  let seen = 0;
  for (const [kind, sel] of targets) {
    for (const el of document.querySelectorAll(sel)) {
      if (inAllow(el)) continue;
      if (el.offsetParent === null && el.getClientRects().length === 0) continue;
      seen += 1;
      //   잎 글자마다 센다 — 상자에 여러 자식이 있으면 상자 높이로는 못 가른다.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (!n.textContent || !n.textContent.trim()) continue;
        const lines = lineCount(n);
        if (lines > 1) {
          bad.push({
            kind,
            text: n.textContent.trim().slice(0, 40),
            lines,
            panel: el.closest('[data-panel]')?.getAttribute('data-panel-id') ?? null,
          });
          break;
        }
      }
    }
  }
  /*  ★ 표마다 «폭»과 «담는 상자의 안쪽 폭». 여유 규칙이 쓴다(아래 `SLACK_MIN`).
      상자는 표의 조상 중 **폭을 정하는 자리** — 패널 몸통이나 가로로 구르는 칸이다. */
  const tables = [];
  for (const tb of document.querySelectorAll('table')) {
    const r = tb.getBoundingClientRect();
    if (r.width < 120) continue;
    let box = tb.parentElement;
    while (box && box !== document.body) {
      const cs = getComputedStyle(box);
      if (box.classList.contains('sr-panel') || box.hasAttribute('data-panel-id')) break;
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') break;
      box = box.parentElement;
    }
    const head = [...tb.querySelectorAll('thead th')]
      .map((t) => (t.innerText || '').trim()).filter(Boolean).slice(0, 6).join('|');
    tables.push({w: Math.round(r.width * 10) / 10,
                 box: box ? box.clientWidth : null, head});
  }
  return {seen, bad, tables};
}"""

#   심기 — 좁은 칸에 긴 글자를 넣는다. 이 자가 **빨개져야** 한다.
#   ★ 심기와 재기를 **한 호출**에 둔다(`check_scroll.py` 의 그 까닭 — 늦은 재렌더가 지운다).
PLANT = (
    " const td = document.querySelector('td');"
    " if (td) { td.style.maxWidth = '24px'; td.textContent = '접히는 아주 긴 글자 열두 자 이상'; }"
)




def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    #   (아래 `SLACK_JITTER` 는 모듈 상수 — `SLACK_MIN` 옆에 있다)
#   ★★★ **환경변수를 «이 자»가 읽는다** [2026-11-30]. 종전 기본값은 `:3179` 한 수였고
    #     그것은 **메인 체크아웃**의 서버다. 관문은 `RAVEN_SCROLL_BASE` 를 `--base` 로 넘겨
    #     주는데(`tools/gate.py`) **손으로 부르면 그 env 를 아무도 안 읽어** 조용히 :3179 를
    #     쟀다 — 이 레인의 규칙은 「:3179 에서 재지 마라」이고, 나는 이 자로 **두 번** 어겼다.
    #     워크트리의 고친 코드가 안 보이니 **「안 고쳐졌다」는 거짓 빨강**이 나온다.
    #   ⇒ `check_scroll.py` 와 **같은 env 를 같은 차례로** 읽는다. 자리마다 다르면 또 어긋난다.
    #   ★★★ **기본값이 `:3179` 였다 — 그것은 본 체크아웃의 서버다** [S2a · 2026-11-30].
    #     워크트리에서 환경변수를 빼먹으면 **조용히 남의 트리를 쟀고**, 그 일이 하루에
    #     세 번 났다. 이제 기본값은 `tools/target.py` 가 **경로에서 센 이 트리의 한 수**
    #     (본 체크아웃이면 제품 `package.json` 의 `:3179` 그대로)다. 띄우는 자
    #     (`tools/devstart.py`)와 **같은 함수**를 부르므로 어긋날 자리가 없다.
    ap.add_argument('--base', default=target.resolve_base())
    add_cookie_arg(ap)
    ap.add_argument('--bless-slack', action='store_true',
                    help='오늘의 여유 위반을 허용목록으로 굳힌다 (늘리는 것은 오너 결정)')
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--only', nargs='*', default=None,
                    help='이 화면들만 잰다(앞글자 맞추기) — 항목별 확인용 '
                         '[OWNER 2026-12-08]')
    shard.add_arg(ap)
    args = ap.parse_args(argv)
    target.require_target(args.base, who='check_wrap')
    if args.only:
        global ONLY  # noqa: PLW0603
        ONLY = list(args.only)
        #   ⚠ 0개를 집으면 **rc 2** — 「훑을 것이 0 이면 rc 2」(`tools/scope.py` 와 같은 규율).
        if not routes_for(*HARD):
            print(f'✗ `--only {" ".join(args.only)}` 가 **0개**를 집었다 — 못 쟀다(통과가 아니다)')
            return 2
        print(f'· 화면을 좁혔다: {", ".join(routes_for(*HARD))}')

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('playwright 가 없다 — `pip install playwright` 뒤 `playwright install chromium`')
        return 2

    probe = PROBE.replace('__ALLOW__', json.dumps([a['sel'] for a in ALLOW], ensure_ascii=False))
    run = '() => {' + PLANT + ' return (' + probe + ')(); }' if args.plant else probe

    rows: dict[str, dict] = {}
    slack_rows: dict[str, dict] = {}
    with_tables: list[str] = []
    errs: list[str] = []
    planned = 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        planned = 0
        for w, h in VIEWPORTS:
            ctx = br.new_context(viewport={'width': w, 'height': h})
            cookies_for(ctx, args.base, args.cookie)
            pg = ctx.new_page()
            want = shard.slice_of(routes_for(w, h), args.shard)
            #   ★ [close-2] 재기 전에 한 번 깨운다(`target.warm` 머리말).
            target.warm(args.base, want)
            planned += len(want)
            for route in want:
                key = f'{route}@{w}x{h}'
                try:
                    pg.goto(f'{args.base}/{route}', wait_until='domcontentloaded', timeout=90000)
                    pg.wait_for_timeout(700)
                    rows[key] = pg.evaluate(run)
                except Exception as e:  # noqa: BLE001 — 못 연 것은 **실패**로 적는다
                    #   ★ [close-2] 갈래까지 적는다(둘 다 실패 · 고칠 자리가 다르다).
                    errs.append(f'{key}: {type(e).__name__} [{target.CLOSED_WHY.get(target.why_closed(args.base, route), chr(63))}]')
            if (w, h) == HARD:
                with_tables = sorted(
                    r for r in want
                    if (rows.get(f'{r}@{w}x{h}') or {}).get('tables')
                )
            pg.close()

        #   ── 여유 규칙의 둘째 패스 ──────────────────────────────────────
        #   ★ **표가 있는 라우트만** 1280·1440 에서 다시 연다. 전체(77)를 세 폭에서
        #     돌면 관문이 세 배로 느려지는데, 여유는 **표가 있는 화면의 물음**이다.
        #     1920×911 은 위 패스가 이미 쟀으므로 그 수를 그대로 쓴다.
        for w, h in SLACK_VIEWPORTS:
            if (w, h) == HARD:
                continue
            ctx = br.new_context(viewport={'width': w, 'height': h})
            cookies_for(ctx, args.base, args.cookie)
            pg = ctx.new_page()
            for route in with_tables:
                key = f'{route}@{w}x{h}'
                try:
                    pg.goto(f'{args.base}/{route}', wait_until='domcontentloaded', timeout=90000)
                    pg.wait_for_timeout(700)
                    slack_rows[key] = pg.evaluate(run)
                except Exception as e:  # noqa: BLE001
                    errs.append(f'{key}: {type(e).__name__} (여유) [{target.CLOSED_WHY.get(target.why_closed(args.base, route), chr(63))}]')
            pg.close()
        br.close()

    offenders = 0
    print()
    for key, r in rows.items():
        if r['seen'] == 0:
            route = key.split('@')[0]
            why = (EXCUSED.get(route) or EXCUSED.get(route.split('?')[0])
                   or EXCUSED.get('/'.join(route.split('/')[:2])))
            #   ★ 「본 칸 0」은 보통 **고르개가 빗나간 것**이라 실패다. 다만 일부러 빈
            #     화면은 0 이 맞다 — 까닭이 `EXCUSED` 에 적힌 것만 봐준다.
            if why:
                print(f'  ·  {key} — 본 칸 0 (면제 — {why})')
            else:
                errs.append(f'{key}: 본 칸이 0 개다 — 고르개가 빗나갔다')
            continue
        #   ★★★ [OWNER 2026-12-01 10:58] 참고 창(1440·1280)의 접힘은 **적되 안 떨어뜨린다**.
        #     판정은 `target.is_binding_key` 한 자리에서 온다 — 이 파일은 제 판단을 안 든다.
        _binding = target.is_binding_key(key)
        _mark = chr(9940) if _binding else chr(9888)
        _tail = '' if _binding else f'  ({target.REFERENCE_NOTE})'
        for b in r['bad']:
            if _binding:
                offenders += 1
            print(f"  {_mark} {key:28s} {b['kind']:6s} {b['panel'] or '-':20s} {b['lines']}줄  {b['text']}{_tail}")
    #   ── 여유 규칙 판정 ────────────────────────────────────────────────
    #   세 폭에서 **표 폭이 같으면** 내용이 폭을 정하는 표다 ⇒ 여유 ≥ SLACK_MIN 을 묻는다.
    #   폭이 따라 변하면 **늘어나는 표**라 여유가 구조상 0 이고 넘칠 수 없다 ⇒ 건너뛴다.
    slack_all = {**rows, **slack_rows}
    slack_bad = 0
    slack_old = 0
    seen_slack: dict[str, dict] = {}
    slack_allow: dict[str, dict] = {}
    if SLACK_ALLOW.exists():
        slack_allow = json.loads(SLACK_ALLOW.read_text(encoding='utf-8')).get('allow', {})
    slack_skipped = 0
    for route in with_tables:
        per = {}
        for w, h in SLACK_VIEWPORTS:
            r = slack_all.get(f'{route}@{w}x{h}')
            if r and r.get('tables'):
                per[w] = r['tables']
        if len(per) != len(SLACK_VIEWPORTS):
            continue
        n = min(len(v) for v in per.values())
        for i in range(n):
            widths = {w: per[w][i]['w'] for w in per}
            stretches = len(set(widths.values())) > 1
            if stretches:
                slack_skipped += 1
                continue
            head = per[HARD[0]][i]['head'] or '-'
            for w in sorted(per):
                t = per[w][i]
                if t['box'] is None:
                    continue
                slack = round(t['box'] - t['w'], 1)
                if slack >= SLACK_MIN:
                    continue
                key = f'{route}@{w}x911#{i}'
                seen_slack[key] = {'slack': slack, 'table': t['w'],
                                   'box': t['box'], 'head': head}
                prev = slack_allow.get(key)
                if prev is None:
                    #   ★ 참고 창이면 **경고**다 [OWNER 2026-12-01 10:58].
                    if not target.is_binding_key(key):
                        print(f'  ⚠ {key}: 표 여유 {slack}px ({target.REFERENCE_NOTE})')
                        slack_old += 1
                        continue
                    slack_bad += 1
                    errs.append(
                        f'{key}: 표 여유 {slack}px < {SLACK_MIN} '
                        f'(표 {t["w"]} / 상자 {t["box"]}) — {head}  ← **새로 생겼다**'
                    )
                elif slack < prev['slack'] - SLACK_JITTER:
                    if not target.is_binding_key(key):
                        print(f'  ⚠ {key}: 표 여유가 더 나빠졌다 ({target.REFERENCE_NOTE})')
                        slack_old += 1
                        continue
                    slack_bad += 1
                    errs.append(
                        f'{key}: 표 여유가 더 나빠졌다 {prev["slack"]} → {slack}px — {head}'
                    )
                else:
                    slack_old += 1

    stale_allow = sorted(set(slack_allow) - set(seen_slack))
    if stale_allow:
        print(f'  ★ 여유 허용목록에서 **지울 수 있는 줄 {len(stale_allow)}개** — 이미 고쳐졌다:')
        #   ⚠ **다 적는다.** 열둘에서 자르고 있었고(2026-12-02) 「지우는 것이 그 수리의
        #     마지막 일이다」를 할 수가 없었다 — 열셋째 줄은 자가 알면서 말하지 않았다.
        for k in stale_allow:
            print(f'      {k}')

    if args.bless_slack:
        SLACK_ALLOW.write_text(json.dumps({
            '_': '표 카드의 **여유 8px** 규칙 — 오늘 이미 어긋나 있던 자리. 수는 «줄기만» 한다.',
            '_왜': ('[OWNER 2026-11-30] 가 규칙을 세웠고(대기줄 #21) 과녁은 '
                   '`curve/credit`·`curve/rates` 였다. 켜 보니 **27화면**이 이미 어긋나 '
                   '있었고 그중 스물은 여유가 **음수**(표가 상자를 넘친다). 한 판에 다 '
                   '고치는 것은 이 판의 일이 아니고 규칙을 **끄는 것**은 더 나쁘다.'),
            '_읽는법': ('열쇠는 `라우트@너비x높이#표번호`. `slack` 은 그날 잰 여유(음수 = 넘침)이고 '
                      '지금 여유가 **이 수보다 0.5px 넘게 작아지면** 빨개진다. 새 열쇠도 빨강. '
                      '고친 자리는 줄에서 **지운다** — 지우는 것이 그 수리의 마지막 일이다.'),
            '_음수': sorted(k for k, v in seen_slack.items() if v['slack'] < 0),
            'updated': dt.date.today().isoformat(),
            'allow': dict(sorted(seen_slack.items())),
        }, ensure_ascii=False, indent=1), encoding='utf-8')
        print(f'  ★ 여유 허용목록을 굳혔다 — {len(seen_slack)}줄 → {SLACK_ALLOW.name}')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    #   ★★★ **조각마다 제 파일**이다 [S2c 수리]. 안 나누면 네 프로세스가 **한 파일을
    #     덮어써** 마지막에 끝난 조각의 자료만 남는다 — 판정(rc)은 조각마다 제 몫을 보므로
    #     맞는데 **진단서가 거짓**이 된다(「왜 이 화면이 진단서에 없나」를 묻게 된다).
    #     읽는 자는 네 파일을 **합쳐** 읽는다. 쪼개지 않은 판의 이름은 그대로다.
    out = OUT.with_name(OUT.stem + shard.tag(args.shard) + OUT.suffix)
    out.write_text(json.dumps({'rows': rows, 'errs': errs, 'allow': ALLOW}, ensure_ascii=False, indent=1), encoding='utf-8')

    total = sum(r['seen'] for r in rows.values())
    print(f'\n  본 칸 {total} · 허용 {len(ALLOW)}줄 · 화면 {len(rows)}/{planned}')
    print(f'  여유 규칙 — 표 있는 화면 {len(with_tables)} · **새 빨강 {slack_bad}** · 톱니로 봐준 것 {slack_old} · 늘어나는 표 {slack_skipped} 건너뜀 (문턱 {SLACK_MIN}px)')
    if errs:
        for e in errs:
            print(f'  ✗ {e}')
    if args.plant:
        #   심었으면 **울려야** 한다 — 조용하면 이 자가 눈먼 것이다.
        print(f'\n{"✓ 심은 결함에 운다" if offenders else "✗ 심었는데 조용하다 — 자가 눈멀었다"} ({offenders})')
        return 0 if offenders else 1
    if errs:
        return 1
    print(f'\n{"✗ 접힌 칸 " + str(offenders) if offenders else "✓ 접힌 칸 0"}')
    return 1 if offenders else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
