# -*- coding: utf-8 -*-
"""**창이 구르나** — 화면마다 재서 하나라도 구르면 실패. 2026-11-09.

    uv run tools/check_scroll.py                 # **제품**(apps/web-astryx)을 잰다
    uv run tools/check_scroll.py --base http://127.0.0.1:3177   # 레거시는 이렇게만
    RAVEN_SCROLL_BASE=http://127.0.0.1:3191 uv run tools/check_scroll.py  # 워크트리
    uv run tools/check_scroll.py --plant         # 심은 결함에 빨개지는지 본다

★★★ **과녁은 제품 앱이다** [OWNER 2026-11-25]. 2026-11-25 까지 이 자의 기본값은
  레거시(:3177)였고, 그래서 **제품 화면이 이 관문에 한 번도 걸리지 않았다** — 같은 날
  둘을 나란히 재니 레거시는 `risk/backtest` 하나(179px)인데 제품은 **여섯**이었다
  (news 넷 · `admin/data-status?v=recon` · 8,403px 짜리가 그중 넷).

[OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
좌측탭에 **양을 늘리면 그만임**」 · 「창 스크롤만 — 상자 안은 그대로」.

── ★★★ 왜 생겼나 — 내가 «틀린 자»로 두 번 「0개」라고 보고했다 ────────────────
앞 점검은 `document.documentElement.scrollHeight - innerHeight` 만 봤다. 그런데 이 앱은
`Shell` 이 `h-dvh overflow-hidden` 으로 **뷰포트를 가두고** `<main>` 이
`flex-1 min-h-0 overflow-y-auto` 로 **구른다**. ⇒ 문서는 영원히 0 이고, 실제로 구르는 것은
**본문**이다. 그걸 「상자 안 스크롤(허용)」로 분류해 통과시켰고 오너가 **직접 보고** 잡았다.
   실측 2026-11-09: 문서 넘침 0 · 그런데 **본문이 구르는 화면 16/25**
   (최악 `cal/events` 6,814px ≈ 7스크롤).

⇒ 이 자가 재는 것은 **본문(`<main>`)의 넘침**이다. 「문서가 안 구른다」는 아무 뜻이 없다.

★★★ **이 자에게도 눈먼 자리가 둘 있었다 — 2026-11-09 에 막았다.** 둘 다 「못 쟀다」가
  「통과」로 세어지는 모양이고, 이 리포가 되풀이해 앓은 병이다. 그걸 재려고 지은 자가
  자기도 같은 병이었다:
    ① `<main>` 이 없으면 `-1` 이고 `-1 > SLACK` 이 거짓이라 **조용히 통과**했다
       (실측: `macro/mpc` 가 두 뷰포트 다). ⇒ 이제 **실패**다.
    ② 화면이 **빈 상태**로 뜨면 짧아서 당연히 0 이다 — **가짜 0**. `ARGUS_APPS_DIR`·
       `ARGUS_PROJECT_DIR` 을 안 준 dev 서버에서 `today/status` 가 그렇게 떴고 **두
       레인이 각각 그 0 을 믿었다**. ⇒ 패널이 전부 빈 상태인 칸은 **실패**다.
       ⚠ 그 판정을 **총수로** 세다가 같은 날 거짓 빨강을 냈다 — 한 패널에 `EmptyState` 가
         둘 들어가는 자리가 있어서(`fx/basishist`) 빈 상태 2 = 패널 2 가 됐다.
         ⇒ **패널마다** 묻는다(`emptyPanels`). 셀 대상을 틀리게 잡는 쪽이 이 리포의 단골이다.
  ⇒ 「구르지 않는다」와 「못 쟀다」는 다른 사실이다. 섞으면 자가 거짓말을 한다.

★★★ **세 번째 눈먼 자리 — `--plant` 가 여섯 칸에서 «안 울었다»** (2026-11-09 저녁).
  심은 블록을 `<main>` 에 붙이고 120ms 뒤에 쟀는데, **늦게 오는 React 재렌더가 그 블록을
  지웠다**(실측: `home/now` 120ms 뒤 넘침 4000 → 500ms 뒤 블록 0개·넘침 0).
  「심어도 안 빨개진다」는 **가드를 믿게 만드는 쪽으로** 틀린 것이라 더 나쁘다.
  ⇒ **첫 수정이 또 틀렸다.** 가라앉기를 기다리고 세 번까지 다시 심게 했더니 이번엔
    **34칸이 「계속 지워진다」**로 떨어졌고(110칸 중), 그 수가 `err` 로 가면서 메시지도
    「못 열었다」로 **잘못** 찍혔다 — 연결은 멀쩡했다(같은 주소를 curl 로 200·0.3초).
    ⇒ **고칠 자리는 횟수가 아니라 «틈»이었다.** 심기와 재기를 **같은 `evaluate` 한 호출**에
    넣으면 둘 사이에 다른 JS 작업이 못 끼어든다 ⇒ 기다림도, 재시도도, 「못 심었다」라는
    상태도 **없다**(`PLANT_AND_PROBE`).
  ⚠ 그 사이 판에서 **「심은 결함 0/0 — 자가 운다」로 rc 0** 을 낸 적이 있다(전부 `err` 가
    되자 `0 == 0` 이 참이 됐다). 바닥을 둬서 막았다 — 셀 대상이 비면 증명이 아니다.
  ★ 자를 세 번 고쳤고 세 번 다 **같은 병**이었다 — 「못 쟀다」와 「통과」를 섞거나,
    셀 대상을 틀리게 잡거나. 재는 자를 지을 때마다 그걸 먼저 물어라.

── 무엇을 허용하나 ───────────────────────────────────────────────────────────
· **패널 몸통(`.sr-panel` 안)의 스크롤은 허용**이다 — [OWNER 2026-11-03] 「상자 안 스크롤
  유지」가 살아 있고 코이핀도 긴 표를 그렇게 둔다.
· **패널 밖에서 구르는 상자**는 세서 적는다. 본문이 안 굴러도 그게 있으면 사람은
  「창이 구른다」로 느낀다 — 지금은 실패로 치지 않고 **수만 적는다**(다음 결정 자리).

── 못 재는 것 ───────────────────────────────────────────────────────────────
창 높이를 하나로 재면 「그 높이에서만」이다. 그래서 **두 높이**를 돈다(1080·900).
더 낮은 창(720)은 실패가 폭증할 것이 뻔해 지금은 안 돈다 — 열면 그때 적어라.
"""

from __future__ import annotations

import argparse
import pathlib
import sys

#   ★ 관문 세션 — **한 자리**(`tools/gate_session.py`). 셈을 베껴 두지 않는다.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from gate_session import add_cookie_arg, cookies_for  # noqa: E402
from urllib.parse import urlparse
import json
import os
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from audit_name import audit_path  # noqa: E402
import shard  # noqa: E402
import target  # noqa: E402
#   ⚠ 경로 **목록**의 정본은 아직 레거시 내비다(`apps/web/lib/ia.ts`) — 이 리포의
#     규약이고 [OWNER 2026-11-25] 뒤로도 그 파일은 **자료층이 아니라서 안 고친다.**
#     제품에만 있는 화면은 아래 `single_segment()` 로 따로 들여온다.
IA = ROOT / 'apps' / 'web' / 'lib' / 'ia.ts'
PRODUCT_PKG = ROOT / 'apps' / 'web-astryx' / 'package.json'


def product_base() -> str:
    """제품 앱의 주소. **포트를 손으로 안 적는다.**

    ★★★ [OWNER 2026-11-25] 기본 과녁은 제품(`apps/web-astryx`)이다. 레거시(:3177)는
      `--base` 나 환경변수로만 닿는다 — 관문은 더 이상 그쪽을 재지 않는다.
    ★ 번호는 **그 앱의 `package.json` 의 `dev` 스크립트**에서 읽는다. 남의 세션이 쓰는
      번호를 코드에 박으면 그 번호가 바뀌는 날 이 자가 **엉뚱한 서버를 재고도 초록**이
      된다(실측 2026-11-09 에 404 를 104px 로 적은 적이 있다 — 그 모양이다).
    ⚠ 못 읽으면 **터진다.** 조용히 아무 번호로 떨어지면 「못 쟀다」가 통과로 지나간다.
    """
    try:
        dev = json.loads(PRODUCT_PKG.read_text(encoding='utf-8'))['scripts']['dev']
    except Exception as exc:  # noqa: BLE001
        raise SystemExit(f'제품 앱의 dev 스크립트를 못 읽었다 — {PRODUCT_PKG}: {exc}')
    m = re.search(r'--port\s+(\d+)', dev)
    if not m:
        raise SystemExit(f'제품 dev 스크립트에 --port 가 없다: {dev!r}')
    return f'http://127.0.0.1:{m.group(1)}'


#   ★★★ 내비에서 **내린** 화면 — 주소만 살려 뒀고 **관리하지 않는다**
#     [OWNER 2026-11-24]. 그래서 길이를 재어 빨개지는 것이 뜻이 없다. 까닭을 줄마다
#     적는다 — 까닭 없는 면제는 항목이 아니다(`check_dump_consumers.py` 와 같은 규율).
#   ⚠ **이 다섯뿐이다.** 다른 빨강은 면제가 아니라 고칠 것이다.
EXCUSED: dict[str, str] = {
    'news/feeds':    '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/watch':    '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/registry': '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/live':     '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    'news/archive':  '2026-11-24 내비에서 내렸다 — 주소만 살려 둠, 관리 안 함 [OWNER]',
    #   ── 2026-11-26 [OWNER C3 「either make it green or add a named, dated exemption
    #      inside the check so the gate returns 0 while NEW failures still fail」] ────────
    #   ⚠ **이 칸은 이 레인 전부터 빨갰다**(오너가 적은 8,403px · 실측 2026-11-26 에
    #     8,476px — 자료가 차면서 움직인다). 고치는 길은 「탭을 늘린다」이고 그것은
    #     **판 18개짜리 운영 화면을 다시 짜는 일**이라 이 닫기 레인의 몫이 아니다.
    #   ★ 면제는 **`?v=recon` 한 변종뿐**이다. 기본 보기(`admin/data-status`)는 과녁 창에서
    #     안 구르고(참고 창 1440x810 에서만 75px) 그 줄은 **면제에 없다** — 그 보기가
    #     과녁 창에서 구르기 시작하면 이 자가 빨개진다.
    'admin/data-status?v=recon':
        '2026-11-26 운영 화면의 한 변종 — 대사 표 판 18개가 한 장에 선다(실측 8,476px). '
        '데스크가 매일 보는 화면이 아니라 「수를 의심할 때 여는 자리」이고, 고치는 길은 '
        '[OWNER] 「양이 많으면 탭을 늘린다」대로 **IA 를 늘리는 것**이라 화면 닫기 레인이 '
        '손댈 자리가 아니다. ⚠ 기본 보기는 면제가 아니다 [OWNER 2026-11-26 C3].',
}
#   ⛔ **`diag/scroll_audit.json` 이라는 이름을 버렸다** [OWNER 2026-11-26 C2] — 그 이름이
#     **어느 앱을 쟀는지 말하지 않았다**. 이 리포에는 화면 앱이 둘이고(`apps/web` 레거시 ·
#     `apps/web-astryx` 제품) 레인마다 제 포트에 dev 서버를 띄운다. 실측 2026-11-26: 본
#     체크아웃의 그 파일이 **레거시(:3177) 측정**인데 제품의 것으로 읽혀 「`risk/backtest`
#     가 179px 구른다」가 제품 결함으로 한 번 보고됐다 — 제품에는 그 화면이 **없다**.
#     ⇒ 이름을 **쓰는 자가** 짓는다(`tools/audit_name.py`): `scroll_{앱}_{포트}.json`.
#       포트는 주소에서 재고, 앱은 포트 지도에서 고르고, 모르면 `app-unknown` 이라 **적는다**.

#   창 높이 셋. 가로는 데스크 실측에서 가장 흔한 둘.
#
#   ★★★ **1920×911 이 오너의 진짜 창이다** [OWNER 2026-11-24 실측: innerHeight 911 ·
#     outerWidth 1920 · DPR 1]. 1080 은 모니터의 수이지 **창**의 수가 아니다 — 크롬의
#     탭·주소줄·북마크가 169px 을 먹는다. 1080 으로만 재면 **오너 화면에서 구르는 것이
#     여기서는 초록**이다. ⇒ 911 을 **정본**으로 두고 1080 은 참고로 남긴다.
#   ★ 1440×810 을 더했다 [OWNER 2026-11-24] — 좁은 창의 둘째 자다(900 은 그대로 둔다).
VIEWPORTS = [(1920, 911), (1920, 1080), (1440, 900), (1440, 810)]

#   본문이 이만큼 넘으면 **결함**이다. 0 이 아니라 2 인 까닭은 테두리·반올림이다.
SLACK = 2

#   ★★★ **떨어뜨리는 창은 하나다** [OWNER 2026-11-24 D1] — 「The console's hard target
#     is 1920x911. 1440x810 stays in the scroll checks as a reported warning, not a
#     failing gate.」
#   ⇒ 네 창을 **그대로 재고 그대로 찍되**, rc 를 가르는 것은 **묶는 창**뿐이다.
#   ★★★ [OWNER 2026-12-01 10:58] 묶는 창이 **둘**이다 — `1920x911` **과 `1920x1080`**.
#     판정은 `tools/target.py::is_binding_key` 한 자리에서 오고 이 파일은 제 판단을
#     안 든다(`HARD` 는 이제 **심기**의 과녁 이름으로만 남는다).
#   ⚠ 경고를 **지우지 않는다.** 1440x810 에서 구르는 화면은 여전히 줄마다 ⚠ 로 서고
#     수도 적힌다 — 「안 보이게 한다」가 아니라 「관문을 멈추지 않는다」는 뜻이다.
#   ⚠ 심기(`--plant`)는 **네 창 전부**를 센다. 거기서까지 느슨해지면 자가 눈멀었는지를
#     못 본다(이 파일 머리의 「0/0 으로 통과」가 그 병이다).
HARD = (1920, 911)
HARD_TAG = f'{HARD[0]}x{HARD[1]}'

#   심기(`--plant`) — 본문에 긴 블록을 넣는다. 이 자가 **빨개져야** 한다.
#   ★★★ **심기와 재기를 한 호출에 넣는다**(아래 `PLANT_AND_PROBE`). 둘 사이에 기다리면
#     늦은 React 재렌더가 그 블록을 지운다 — 2026-11-09 에 그걸로 두 번 틀렸다:
#       ⓐ 120ms 뒤에 재니 **여섯 칸이 안 울었다**(자가 눈먼 것)
#       ⓑ 가라앉기를 기다리고 세 번까지 다시 심으니 **34칸이 「계속 지워진다」**로 떨어졌다
#     ⇒ 고칠 자리는 **횟수가 아니라 틈**이다. 자바스크립트는 한 작업이 끝날 때까지 안
#       양보하므로, 같은 `evaluate` 안에서 심고 바로 재면 **끼어들 틈이 없다.**
#   ★ 「재시도를 늘려 고친다」는 유혹이었고 틀렸다. 경쟁은 횟수로 못 고친다.
PLANT_BODY = (
    " const m=document.querySelector('main')||document.getElementById('astryx-app-shell-main'); if(m){"
    " const d=document.createElement('div'); d.style.height='4000px'; m.appendChild(d); }"
)

PROBE = """() => {
  const de = document.documentElement, b = document.body;
  const doc = Math.max(de.scrollHeight, b.scrollHeight) - window.innerHeight;
  /* ★★★ 본문은 앱마다 다른 자로 선다. 옇 앱(`:3177`)은 `<main>` 이고,
     Astryx 앱(`:3179`)은 `div[role="main"]#astryx-app-shell-main` 이다 — 셀이 그리는
     자라 화면이 정할 수 없다. 한 쪽만 찾으면 다른 앱에서 **전 화면이 「못 재다」**가
     되고, 그것은 앞 판에서 **「통과」로 세어졌다(이 파일 머리말 ①). */
  const main = document.querySelector('main') || document.getElementById('astryx-app-shell-main');
  const mainOver = main ? main.scrollHeight - main.clientHeight : -1;
  /* ★★★ **「못 쟀다」를 「통과」로 세지 않으려고 둘을 더 가져온다** (2026-11-09).
     `hasMain` — `<main>` 이 없으면 위 `-1` 이 `-1 > SLACK` 거짓으로 **조용히 통과**했다.
     `empty`  — 화면이 빈 상태로 뜨면 짧아서 당연히 0 이다(**가짜 0**). 손잡이는
                `components/EmptyState.tsx` 가 붙이는 `data-empty-kind` 다. */
  const empties = [...document.querySelectorAll('[data-empty-kind]')];
  /* ★ **패널마다** 센다. 총수를 견주면 거짓 빨강이 난다 — 한 패널에 `EmptyState` 가
     둘 들어가는 자리가 있고(`fx/basishist` 의 「이 수가 낡았다」: 낡음 + 이력 없음),
     그러면 빈 상태 2 = 패널 2 가 되어 **멀쩡한 그림이 선 화면**을 가짜 0 으로 붉혔다. */
  const panelEls = [...document.querySelectorAll('.sr-panel:not(.sr-panel-body)')];
  const panels = panelEls.length;
  const emptyPanels = panelEls.filter((p) => p.querySelector('[data-empty-kind]')).length;
  const boxes = [...document.querySelectorAll('*')].filter((e) => {
    const s = getComputedStyle(e);
    return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 2;
  });
  return {
    doc: Math.round(doc),
    main: Math.round(mainOver),
    hasMain: !!main,
    /* 빈 상태의 종류들 — 한 패널만 비어도 수가 선다. 「화면 전체가 비었나」는 아래에서
       `panels` 와 견줘 판정한다(패널 하나짜리 화면이 비면 그게 전부다). */
    empty: empties.map((e) => e.getAttribute('data-empty-kind')),
    panels: panels,
    emptyPanels: emptyPanels,
    inPanel: boxes.filter((e) => e.closest('.sr-panel')).length,
    outPanel: boxes.filter((e) => !e.closest('.sr-panel')).length,
  };
}"""


#   ★ `PROBE` 를 **그대로 불러서** 쓴다 — 재는 셈을 두 벌로 베끼지 않는다(베끼면 어느
#     날 심은 판과 안 심은 판이 다른 수를 낸다. 이 리포의 단골 결함이다).
PLANT_AND_PROBE = '() => {' + PLANT_BODY + ' return (' + PROBE + ')(); }'


def routes() -> list[str]:
    """**제품 내비가 들고 있는 화면 전부.** 손으로 적지 않는다 — 화면이 늘면 따라온다.

    목록의 뿌리는 셋이고 전부 **읽어서** 짓는다(어느 것도 여기 글자로 적지 않는다):
      ① 레거시 `apps/web/lib/ia.ts` 의 `top/sub` — 제품도 같은 자료층을 쓴다
      ② `layout.tsx::ADDED` — **제품이 더한 화면**(`today/archive`)
      ③ `layout.tsx::SWAP`·`Shell.tsx` 의 한 토막 주소(`/orderbook`·`/huginn`)
    빼는 것은 `layout.tsx::REMOVED` 하나다(`scan/ta`).

    ★★★ **②가 2026-11-25 까지 빠져 있었다** [OWNER]. 제품에만 있는 화면을 ③으로만
      들여왔고 `ADDED` 는 아무도 안 읽어서 **`today/archive` 가 한 번도 안 재어졌다** —
      내비에 서는 화면인데 관문에서는 존재하지 않았다. 실측 2026-11-25: 그 화면은
      1920×911 에서 본문 0px 이라 **고쳐도 수는 안 바뀌지만**, 「안 걸렸다」와
      「없다」가 같은 얼굴이었던 것이 결함이다.
    ⚠ **합쳐진 주소(`layout.tsx::MERGED_INTO`)는 거르지 않는다.** 내비에는 안 서지만
      주소는 리다이렉트로 살아 있고, 면제 다섯 중 셋(`news/{feeds,watch,registry}`)이
      바로 거기 있다 — 거르면 그 셋이 **측정 자체에서 사라져** 면제가 뜻을 잃는다.

    ★★★ **`?v=` 속보기도 같이 돈다** [SCAN 레인 2026-11-23]. 그 전까지 이 자는
      `top/sub` 만 봤고, 속보기는 **한 번도 재어진 적이 없다** — 실측 2026-11-23:
      `scan/rv?v=carry` 가 1920 에서 본문 1,032px 에 내용 2,522px(+1,490)이고
      `scan/ta?v=ta` 가 +1,676 인데 **둘 다 초록이었다**. 기본 보기만 짧으면 통과하는
      자였다. 속보기를 뜨는 셈은 `apps/web-astryx/tools/check_screens.py::inner_views`
      에 이미 있으므로 **두 번째 판본을 짓지 않고 그것을 부른다.**
    ⚠ 못 들여오면 **빈손으로 넘어가지 않는다** — 속보기가 0 이면 그 사실을 적고 실패로
      센다(`main` 의 바닥 검사). 「못 쟀다」와 「통과」를 섞지 않는다.
    """
    src = IA.read_text(encoding='utf-8')
    out: list[str] = []
    top = None
    for m in re.finditer(r"id:\s*'([a-z0-9-]+)'", src):
        tok = m.group(1)
        #   위 묶음의 `id` 와 아래 화면의 `id` 가 같은 꼴이라 **들여쓰기**로 가른다.
        line_start = src.rfind('\n', 0, m.start()) + 1
        indent = len(src[line_start:m.start()]) - len(src[line_start:m.start()].lstrip())
        if indent <= 4:
            top = tok
        elif top:
            out.append(f'{top}/{tok}')
    gone = removed_screens()
    out = [r for r in out if r not in gone]
    #   ★ 제품이 **더한** 화면(`layout.tsx::ADDED` → `today/archive`)과 제품에만 있는
    #     한 토막 화면(`/orderbook`·`/huginn`). 둘 다 `check_screens.py` 가 **셸 파일에서
    #     읽으므로** 목록을 또 적지 않는다(둘이면 한쪽은 반드시 낡는다).
    for r in product_added() + product_only():
        if r not in gone and r not in out:
            out.append(r)
    return out + inner_views_of(out) + thread_route()



#   ── 대화판 [R1 · PASS 5.1] ─────────────────────────────────────────────────
#
#   ★★★ `/huginn/t/<id>` 는 동적 주소라 내비에 없다 ⇒ 목록이 내비에서 나오는 동안
#     이 화면은 **한 번도 안 재어졌다.** 「안 걸렸다」와 「없다」가 같은 얼굴이다.
#   ⚠ 가닥이 **없으면** 그 화면은 빈 자리를 그린다 ⇒ 재는 뜻이 없다. 그래서
#     `tools/make_eval_thread.py` 가 **평가 사용자의 가닥 하나**를 만들어 그 id 를
#     파일에 적어 두고, 이 자는 그 파일을 **읽는다**(이름을 글자로 안 박는다).
THREAD_ID_FILE = ROOT / 'diag' / 'eval_thread_id.txt'


def thread_route() -> list[str]:
    """대화판 주소 하나. 가닥 id 가 없으면 **빈 목록**(없는 화면을 지어내지 않는다)."""
    try:
        tid = THREAD_ID_FILE.read_text(encoding='utf-8').strip()
    except Exception:  # noqa: BLE001
        return []
    return [f'huginn/t/{tid}'] if tid else []

def product_added() -> list[str]:
    """제품 내비가 **더한** `top/sub` — `check_screens.py::added()` 를 그대로 쓴다."""
    sys.path.insert(0, str(ROOT / 'apps' / 'web-astryx' / 'tools'))
    from check_screens import added  # noqa: PLC0415

    return added()


def product_only() -> list[str]:
    """제품 셸이 들고 있는 한 토막 주소 — `check_screens.py` 를 그대로 쓴다."""
    sys.path.insert(0, str(ROOT / 'apps' / 'web-astryx' / 'tools'))
    from check_screens import single_segment  # noqa: PLC0415

    return single_segment()


def removed_screens() -> set[str]:
    """내비에서 **없앤** 화면 — `check_screens.py::removed` 를 그대로 쓴다.

    ⚠ `ia.ts` 는 옛 앱의 내비 정본이라 **안 고치므로** 없앤 화면이 거기 남아 있다.
      그대로 돌면 이 자가 404 를 「본문을 못 쟀다」로 적고, 그건 거짓이다.
    """
    sys.path.insert(0, str(ROOT / 'apps' / 'web-astryx' / 'tools'))
    from check_screens import removed  # noqa: PLC0415

    return removed()


def inner_views_of(base: list[str]) -> list[str]:
    """`?v=` 속보기 전부 — `check_screens.py::inner_views` 를 그대로 쓴다.

    ⚠ 그 모듈은 `apps/web-astryx/tools/` 에 있고 이 자는 리포 뿌리에 있다 ⇒ 경로를
      넣어 들여온다. **조용히 빈손으로 돌아가지 않는다** — 못 들여오면 터뜨린다.
    """
    sys.path.insert(0, str(ROOT / 'apps' / 'web-astryx' / 'tools'))
    from check_screens import inner_views  # noqa: PLC0415

    out: list[str] = []
    for r in base:
        out.extend(inner_views(r))
    return out




def main() -> int:
    ap = argparse.ArgumentParser()
    #   ★★★ [OWNER 2026-11-25] **기본 과녁은 제품**이다. 레거시(:3177)는 `--base` 로만.
    #   ⚠ 워크트리에서 돌릴 때는 환경변수로 **제 서버**를 가리켜라 — 공용 포트는 다른
    #     체크아웃을 서빙하고, 그러면 제 코드가 없는 서버를 재므로 결과가 뜻이 없다
    #     (실측 2026-11-09: 새 주소가 404 로 떠서 104px 로 찍혔다).
    #   ★ 환경변수 이름은 **이미 쓰던 것**을 그대로 읽는다(새 이름을 하나 더 만들면
    #     옛 이름으로 띄워 둔 셸이 조용히 기본값으로 돌아간다 — `check_home_scroll.py`
    #     가 같은 까닭으로 둘을 읽는다).
    #   ★★★ **기본값이 `:3179` 였다 — 그것은 본 체크아웃의 서버다** [S2a · 2026-11-30].
    #     워크트리에서 환경변수를 빼먹으면 **조용히 남의 트리를 쟀고**, 그 일이 하루에
    #     세 번 났다. 이제 기본값은 `tools/target.py` 가 **경로에서 센 이 트리의 한 수**
    #     (본 체크아웃이면 제품 `package.json` 의 `:3179` 그대로)다. 띄우는 자
    #     (`tools/devstart.py`)와 **같은 함수**를 부르므로 어긋날 자리가 없다.
    ap.add_argument('--base', default=target.resolve_base())
    ap.add_argument('--app', default=None,
                    help='진단 파일 이름에 박을 앱 이름. 생략하면 포트 지도에서 고른다 '
                         '(`tools/audit_name.py::PORT_APP`)')
    add_cookie_arg(ap)
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    #   ★ [OWNER 2026-12-08] 항목 하나를 고친 뒤의 확인은 **그 화면만** 잰다 —
    #     전수(열두 분)는 묶음 끝에 한 번이다. 거르개가 0개를 집으면 **rc 2**
    #     (「훑을 것이 0 이면 rc 2」 · `tools/scope.py` 와 같은 규율).
    ap.add_argument('--only', nargs='*', default=None,
                    help='이 화면들만 잰다(앞글자 맞추기) — 항목별 확인용')
    shard.add_arg(ap)
    a = ap.parse_args()
    #   ★★★ **잴 서버가 내 트리를 서빙하나** [S2b]. 틀리면 여기서 죽는다 —
    #     「못 쟀다」는 「통과」가 아니다(2026-11-30 에 세 번 남의 트리를 쟀다).
    target.require_target(a.base, who='check_scroll')

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        #   ⚠ 「없으면 통과」가 아니다 — 이 리포가 그걸로 몇 달 조용했다.
        print('✗ playwright 가 없다 — **못 쟀다**(통과가 아니다)')
        return 1

    allr = routes()
    if len(allr) < 10:
        print(f'✗ `lib/ia.ts` 에서 화면을 {len(allr)}개밖에 못 떴다 — 세는 쪽이 깨졌다')
        return 1
    #   ★ 화면을 좁힌 바퀴 — **바닥 검사(10개)는 좁히기 «전»의 수로** 이미 했다.
    if a.only:
        allr = [r for r in allr if any(r.startswith(o) for o in a.only)]
        if not allr:
            print(f'✗ `--only {" ".join(a.only)}` 가 **0개**를 집었다 — 못 쟀다(통과가 아니다)')
            return 2
        print(f'· 화면을 좁혔다: {", ".join(allr)}')
    #   ⚠ **바닥 검사는 쪼개기 «전»의 수로 한다** — 조각은 당연히 적다.
    rs = shard.slice_of(allr, a.shard)
    shard.say(a.shard, len(allr), len(rs))

    out: dict[str, dict] = {}
    #   ★ [close-2] 재기 전에 **한 번 깨운다** — 차가운 `.next` 에서 조각 넷이 화면 16개를
    #     「못 열었다」로 적은 그 사고(실측 2026-12-01 · `target.warm` 머리말).
    _warm = target.warm(a.base, rs)
    _cold = [r for r, c in _warm.items() if c == 0 or c >= 400]
    if _cold:
        print(f'  ⚠ 깨우기에서 이미 안 선 주소 {len(_cold)}개: {_cold[:6]}')

    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        for w, h in VIEWPORTS:
            ctx = br.new_context(viewport={'width': w, 'height': h})
            cookies_for(ctx, a.base, a.cookie)
            for r in rs:
                pg = ctx.new_page()
                try:
                    pg.goto(f'{a.base}/{r}', wait_until='domcontentloaded', timeout=120_000)
                    pg.wait_for_timeout(2200)
                    #   심을 때는 **심고 바로 재는 한 호출**이다(머리 ★★★ · 틈이 없다).
                    out[f'{r}@{w}x{h}'] = pg.evaluate(PLANT_AND_PROBE if a.plant else PROBE)
                except Exception as e:  # noqa: BLE001
                    #   ★ [close-2] 갈래를 적는다 — 둘 다 **실패**이고, 다른 것은 고칠 자리다.
                    _why = target.why_closed(a.base, r)
                    out[f'{r}@{w}x{h}'] = {'err': str(e)[:60], 'why': _why}
                pg.close()
            ctx.close()
        br.close()

    ok_rows = {k: v for k, v in out.items() if 'err' not in v}
    bad = [(k, v['main']) for k, v in ok_rows.items() if v['main'] > SLACK]
    errs = [k for k, v in out.items() if 'err' in v]
    bad.sort(key=lambda x: -x[1])

    #   ★★★ **「못 쟀다」는 「통과」가 아니다** (2026-11-09 · 머리 ①②).
    #     `hasMain` 이 없던 판에서는 `-1 > SLACK` 이 거짓이라 조용히 통과했다.
    #     옛 자료에 그 열이 없으면 `.get` 이 `True` 를 주므로 **낡은 덤프가 새 판정을
    #     약화시키지 않는다** — 다시 재면 열이 들어온다.
    no_main = [k for k, v in ok_rows.items() if not v.get('hasMain', True)]
    #   화면이 **통째로** 빈 상태인 칸 — 짧아서 0 인 것이지 「안 구른다」가 아니다.
    #   판정: 빈 상태 수가 패널 수와 같고 하나 이상(패널 하나짜리 화면이 비면 그게 전부다).
    #   ⚠ **패널마다** 센 수를 쓴다(`emptyPanels`). 옛 자료에 그 열이 없으면 `-1` 이라
    #     판정에서 빠진다 — 낡은 덤프가 새 판정을 약화시키지 않는다(다시 재면 들어온다).
    fake0 = [
        k for k, v in ok_rows.items()
        if v['main'] <= SLACK and v.get('panels', 0) > 0
        and v.get('emptyPanels', -1) == v.get('panels', 0)
    ]

    print('=' * 70)
    print(f'  창 스크롤 — 화면 {len(rs)} × 창 {len(VIEWPORTS)} = {len(out)}칸')
    print('=' * 70)
    #   ★ `HARD` 창의 것만 ⛔(떨어뜨림) · 나머지 창은 ⚠(적기만) [OWNER D1].
    #   ★ 면제된 화면은 **적되 안 떨어뜨린다** — 까닭이 `EXCUSED` 에 줄마다 있다.
    #     ⚠ 조용히 빼지 않는다. 안 보이면 다음 사람이 「없는 화면」으로 읽는다.
    def excuse(key: str) -> str | None:
        #   ★★★ **온 주소를 먼저 찾는다** [2026-11-26] — 질의를 떼고만 찾으면 `?v=` 변종
        #     하나를 면제할 길이 없고, 적으면 **기본 보기까지** 같이 빠진다. 변종마다
        #     판이 다르므로(같은 화면의 `?v=recon` 은 판 18개, 기본은 넷) 면제도 변종
        #     단위여야 한다. 질의 없는 줄(`news/*`)은 아래 떨어짐으로 그대로 걸린다.
        route = key.split('@')[0]
        return EXCUSED.get(route) or EXCUSED.get(route.split('?')[0])

    hard = [(k, n) for k, n in bad
            if target.is_binding_key(k) and not excuse(k)]
    free = [(k, n) for k, n in bad
            if target.is_binding_key(k) and excuse(k)]
    warn = [(k, n) for k, n in bad if not target.is_binding_key(k)]
    for k, n in hard[:20]:
        print(f'  ⛔ {k:34s} 본문 {n:,}px 넘침  (묶는 창 — 떨어뜨린다)')
    for k, n in free[:20]:
        print(f'  ·  {k:34s} 본문 {n:,}px 넘침  (면제 — {excuse(k)})')
    for k, n in warn[:20]:
        print(f'  ⚠  {k:34s} 본문 {n:,}px 넘침  ({target.REFERENCE_NOTE})')
    if errs:
        for k in errs:
            _w = out[k].get('why', 'unknown')
            print(f'  ✗ {k} — 못 열었다 ({target.CLOSED_WHY.get(_w, _w)})')
    for k in no_main:
        print(f'  ✗ {k:34s} `<main>` 이 없다 — **못 쟀다**(통과가 아니다)')
    for k in fake0[:12]:
        v = ok_rows[k]
        print(f'  ✗ {k:34s} 패널 {v.get("panels")}개가 **전부** 빈 상태 — **가짜 0**')
    out_panel = sum(v.get('outPanel', 0) for v in out.values() if 'err' not in v)
    print()
    print(f'  패널 밖에서 구르는 상자 {out_panel}개 (지금은 수만 적는다)')

    out_path = audit_path('scroll' + shard.tag(a.shard), a.base, a.app)
    out_path.parent.mkdir(exist_ok=True)
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'  진단 {out_path.relative_to(ROOT).as_posix()}')

    if a.plant:
        #   심은 결함이 **전부** 잡혀야 한다. 하나라도 통과하면 자가 눈이 먼 것이다.
        counted = len(out) - len(errs)
        #   ★★★ **「0/0 으로 통과」를 막는다 — 2026-11-09 에 실제로 그렇게 통과했다.**
        #     경쟁을 고치면서 못 심은 칸을 `err` 로 돌렸는데, 전부 `err` 가 되자
        #     `0 == 0` 이 참이 되어 **「자가 운다」를 찍고 rc 0** 을 냈다.
        #     이 리포가 되풀이해 앓는 그 병을, 그 병을 재려고 지은 자가 **세 번째로** 보였다.
        #   ⇒ 셀 대상이 비면 **증명이 아니다.** 바닥을 둔다 — 화면 수의 절반은 세야 한다.
        floor = max(10, len(rs))
        if counted < floor:
            print(f'{chr(10)}⛔ 심어서 «센» 칸이 {counted}개뿐이다(바닥 {floor}) — **증명이 아니다.**')
            print(f'   못 쟀거나 못 연 칸 {len(errs)}개를 먼저 보라 — 0/0 은 통과가 아니다.')
            return 1
        ok = len(bad) == counted
        print(f'\n심은 결함 {len(bad)}/{counted}' + (' — 자가 운다' if ok else ' — ⛔ 자가 눈멀었다'))
        return 0 if ok else 1

    if errs:
        print(f'\n✗ 못 연 화면 {len(errs)}')
        return 1
    if no_main:
        print(f'\n✗ `<main>` 이 없어 **못 잰** 칸 {len(no_main)} — 통과가 아니다. '
              '셸 밖에서 렌더되는 화면이면 그 사실을 여기 적고 건너뛰게 고쳐라')
        return 1
    if fake0:
        print(f'\n✗ **가짜 0** {len(fake0)}칸 — 화면이 빈 상태로 떴다. '
              '`ARGUS_APPS_DIR`·`ARGUS_PROJECT_DIR` 을 준 dev 서버에서 다시 재라')
        return 1
    if warn:
        print(f'\n⚠ 참고 창에서 구르는 칸 {len(warn)} — {target.REFERENCE_NOTE} [OWNER 2026-12-01 10:58]')
    if hard:
        print(f'\n✗ {HARD_TAG} 에서 본문이 구르는 칸 {len(hard)} — '
              '[OWNER] 「양이 많으면 **탭을 늘린다**」')
        return 1
    print(f'\n✓ {HARD_TAG} 에서 창이 구르는 화면 0 · 못 잰 칸 0 · 가짜 0 없음'
          + (f' (참고 창 경고 {len(warn)})' if warn else ''))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
