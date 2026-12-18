# -*- coding: utf-8 -*-
"""화면 전수 — **뜨나 · 콘솔이 조용하나**. 브리프의 단계별 검증 자.

    python tools/check_screens.py                      # 떠 있는 서버(:3179)
    python tools/check_screens.py --base http://127.0.0.1:3179 --only home
    python tools/check_screens.py --json ../../reports/screens_phase2.json

왜 둘을 한 자에서 보나 — 이 리포의 고장은 **`200 OK` 로 조용했다**(빈 자료·안 선 캔버스).
응답 코드만 보면 통과고, 콘솔만 보면 404 를 못 본다.

★ 서버가 안 떠 있으면 **그렇게 말하고 rc 2 로 죽는다** — 「검사를 못 돌렸다」와
  「검사가 통과했다」를 섞지 않는다.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys
import time

from playwright.sync_api import TimeoutError as PwTimeout
from playwright.sync_api import sync_playwright

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401
#   ★★★ **과녁은 사람이 안 고른다** — 자매 검사기(`check_scroll`·`shots1920`)와 같은
#     자를 쓴다. 이 파일만 `--base` 기본값에 `:3179` 를 **박아 두고 있었다**. 그래서
#     워크트리에서 돌린 `raven:check` 의 `screens` 단계가 **본 체크아웃**을 쟀다
#     (실측 2026-12-14: 포트 3419 짜리 트리에서 돌렸는데 `Page.goto:
#     ERR_CONNECTION_REFUSED at http://127.0.0.1:3179/` 로 죽었다 — 그 포트에 서버가
#     떠 있었으면 **남의 트리의 초록**을 내 결과로 적었을 것이다). `tools/target.py`
#     머리말이 적어 둔 바로 그 병이고, 고칠 자리는 기본값 한 줄이다.
import target  # noqa: E402

HERE = pathlib.Path(__file__).resolve().parent.parent
IA_TS = HERE.parent / 'web' / 'lib' / 'ia.ts'
#   이 앱이 **더한** 화면은 `ia.ts` 에 없다(옛 앱 내비에 죽은 주소를 안 세운다) ⇒
#   새 앱의 레이아웃이 들고 있는 `ADDED` 를 같이 읽는다. 목록을 또 적지 않는다.
LAYOUT_TSX = HERE / 'app' / '(shell)' / 'layout.tsx'
#   한 토막 주소(`/orderbook`·`/huginn`)는 셸이 들고 있다 — 저 둘을 여기 손으로
#   적지 않고 **그 파일에서 읽는다**(목록이 둘이면 한쪽은 반드시 낡는다).
SHELL_TSX = HERE / 'app' / '(shell)' / '_shell' / 'Shell.tsx'

#   라우트 정본은 `apps/web/lib/ia.ts` 다 — 두 번째 목록을 적지 않는다.
_TOP = re.compile(r"^    id: '([a-z-]+)',", re.M)
_SUB = re.compile(r"^        id: '([a-z0-9-]+)',", re.M)
_ADDED = re.compile(r"^const ADDED[^=]*=\s*\{(.*?)^\}", re.M | re.S)
#   열쇠는 한 줄에 서지만 **값은 여러 줄일 수 있다** — 그래서 괄호를 세어 읽는다.
_ADD_KEY = re.compile(r"^\s{2}([a-z]+):\s*\[", re.M)
_ADD_ID = re.compile(r"\{\s*id:\s*'([a-z0-9-]+)'")


def added() -> list[str]:
    """새 앱이 더한 `[{top}/{sub}]`.

    ⚠ 못 읽으면 **빈 손이 아니라 터진다** — 조용히 0 을 돌려주면 「목록이 줄었다」가
      초록으로 지나간다(2026-11-17 에 그렇게 하나를 잃었다).
    """
    src = LAYOUT_TSX.read_text(encoding='utf-8')
    block = _ADDED.search(src)
    if block is None:
        raise SystemExit(f'ADDED 를 못 찾았다: {LAYOUT_TSX}')
    body = block.group(1)
    out: list[str] = []
    for m in _ADD_KEY.finditer(body):
        top = m.group(1)
        #   `[` 부터 짝이 맞는 `]` 까지 — 설명이 여러 줄이어도 그 안을 다 읽는다.
        depth, end = 0, len(body)
        for k in range(m.end() - 1, len(body)):
            if body[k] == '[':
                depth += 1
            elif body[k] == ']':
                depth -= 1
                if depth == 0:
                    end = k
                    break
        ids = _ADD_ID.findall(body[m.end() : end])
        if not ids:
            raise SystemExit(f'ADDED 의 {top!r} 에서 화면을 하나도 못 읽었다 — 파서가 눈이 멀었다')
        out.extend(f'{top}/{sub}' for sub in ids)
    if not out:
        raise SystemExit('ADDED 가 비었다 — 더한 화면이 있는데 0 을 세면 검사가 거짓말을 한다')
    return out


#   ★★★ **내비에서 없앤 화면**은 안 돈다 — `layout.tsx` 의 `REMOVED` 가 정본이다.
#     `ia.ts` 는 옛 앱(:3177)의 내비 정본이라 **안 고치므로** 거기엔 그 화면이 남아 있고,
#     그대로 돌면 자가 **404 를 「고장」으로** 적는다. 없앤 화면과 고장난 화면은 다른 사실이다.
#   ⚠ 못 읽으면 **빈손으로 넘어가지 않는다** — 터뜨린다(「없앤 것이 0 개」를 조용히
#     통과시키면 다음에 하나를 없앴을 때 자가 빨개지고 사람이 자를 고친다).
_REMOVED = re.compile(r"^const REMOVED = new Set\(\[(.*?)\]\)", re.M | re.S)


def removed() -> set[str]:
    """`layout.tsx` 가 내비에서 **뺀** 화면(되보낼 곳이 없는 것)."""
    src = LAYOUT_TSX.read_text(encoding='utf-8')
    m = _REMOVED.search(src)
    if m is None:
        raise SystemExit(f'REMOVED 를 못 찾았다: {LAYOUT_TSX}')
    return set(re.findall(r"'([a-z0-9/-]+)'", m.group(1)))


#   한 토막 주소 — `href: '/x'`(layout 의 SWAP)과 `href="/x"`(Shell 의 꼬리표) 둘 꼴.
_ONE_SEG = re.compile(r"""href[:=]\s*["']/([a-z][a-z0-9-]*)["']""")


def single_segment() -> list[str]:
    """내비에 섰지만 `ia.ts` 에 **없는** 한 토막 화면 — `/orderbook`·`/huginn` 따위.

    ★ 손으로 적지 않는다. 셸 두 파일에서 **읽는다** — 꼬리표를 하나 더 달면 이 자가
      저절로 그 화면을 센다. 안 그러면 「내비에 있는데 아무도 안 재는 화면」이 생기고,
      이 리포의 고장은 늘 그 모양으로 조용했다.
    ⚠ 하나도 못 읽으면 **터진다** — 0 을 조용히 돌려주면 「없어졌다」가 초록으로 지난다.
    """
    out: list[str] = []
    for path in (LAYOUT_TSX, SHELL_TSX):
        out.extend(_ONE_SEG.findall(path.read_text(encoding='utf-8')))
    #   `/home/now` 같은 두 토막은 정규식이 애초에 안 집는다(첫 토막 뒤에 `/` 가 온다).
    out = sorted(set(out))
    if not out:
        raise SystemExit('한 토막 주소를 하나도 못 읽었다 — 파서가 눈이 멀었다')
    return out


#   대화 저장소 — 가닥 하나를 **읽어서** 잰다(손으로 주소를 적지 않는다).
THREADS_DIR = HERE.parent.parent / 'huginn-server' / 'data' / 'threads'


def huginn_thread() -> list[str]:
    """`/huginn/t/<가장 최근 가닥>` — 저장소에서 **읽는다.**

    ★ 이 화면은 내비에 **없다**(이 판에 대화 목록 화면을 안 지었다 — 들어가는 길이
      질문 하나뿐이다). 그래서 `single_segment()` 가 못 집는다. 안 재면 「내비에 없으니
      아무도 안 보는 화면」이 되고, 이 리포의 고장은 늘 그 옷을 입었다.
    ⚠ 저장소가 비면 **그렇게 말하고** 건너뛴다 — 조용히 0 을 돌려주면 「없어졌다」가
      초록으로 지나간다(`single_segment()` 가 터지는 그 까닭과 같다).
    """
    if not THREADS_DIR.is_dir():
        print(f'SKIP 대화 저장소가 없다({THREADS_DIR}) — `/huginn/t/<id>` 를 못 잰다')
        return []
    names = sorted(p.stem for p in THREADS_DIR.glob('*.json'))
    if not names:
        print('SKIP 저장된 대화가 0개다 — `/huginn/t/<id>` 를 못 잰다. '
              '한 번 물어 본 뒤 다시 돌려라')
        return []
    return [f'huginn/t/{names[-1]}']


def routes() -> list[str]:
    """`[{top}/{sub}]` — 들여쓰기로 top/sub 를 가른다(`ia.ts` 의 꼴이 그렇다)."""
    text = IA_TS.read_text(encoding='utf-8')
    out: list[str] = []
    tops: list[str] = []
    top: str | None = None
    for line in text.splitlines():
        m = _TOP.match(line)
        if m:
            top = m.group(1)
            tops.append(top)
            continue
        m = _SUB.match(line)
        if m and top:
            out.append(f'{top}/{m.group(1)}')
    out.extend(added())
    #   ★ 셸 **밖**의 화면도 센다 — 인수인계 문서(`/docs/<섹션>`)가 그렇다. 안 세면
    #     거기 샌 글자(별표 따위)를 아무도 못 본다(2026-11-18 에 실제로 샜다).
    #     주소가 `top/sub` 꼴이라 그대로 섞어도 된다.
    out.extend(f'docs/{t}' for t in tops)
    #   한 토막 화면(`orderbook`·`huginn`) — 셸에서 읽는다(`single_segment`).
    out.extend(single_segment())
    gone = removed()
    out = [r for r in out if r not in gone]
    return [r for base in out for r in (base, *inner_views(base))]


#   안쪽 보기(`?v=`)는 `ia.ts` 에 없다 — 주소가 하나라서다. 목록을 또 적지 않고
#   **그 화면의 `VIEWS`** 에서 읽는다(둘째부터가 쿼리를 받는다 · 첫째는 기본 보기).
_VIEWS = re.compile(r"const VIEWS = \[(.*?)\] as const", re.S)
_VIEW_ID = re.compile(r"\{id: '([a-z0-9-]+)'")


def inner_views(route: str) -> list[str]:
    f = HERE.parent / 'web-astryx' / 'app' / '(shell)' / route / 'page.tsx'
    try:
        text = f.read_text(encoding='utf-8')
    except OSError:
        return []
    m = _VIEWS.search(text)
    if not m:
        return []
    ids = _VIEW_ID.findall(m.group(1))
    return [f'{route}?v={i}' for i in ids[1:]]



#   글자를 담은 잎 원소만 본다 — 부모는 자식 때문에 넘칠 수 있어서 거짓 양성이 된다.
#   `title`/`aria-label` 로 전문을 들고 있는 자리도 **잘린 것은 잘린 것**이라 센다.
CUT_JS = '''() => {
  const out = []
  for (const el of document.querySelectorAll('td, th, span, p, a, button, div')) {
    if (el.children.length > 0) continue
    const txt = (el.textContent || '').trim()
    if (!txt) continue
    //   눈에 안 보이게 접어 둔 것(건너뛰기 링크 따위)은 **잘린 것이 아니다**.
    if (el.clientWidth <= 4 || el.clientHeight <= 2) continue
    if (el.scrollWidth > el.clientWidth + 1) {
      out.push(txt.slice(0, 40))
    }
  }
  return out.slice(0, 20)
}'''

#   ★★★ **상자 «안»의 가로 넘침** [OWNER 2026-11-20].
#
#   「창=금지 · 상자=허용」이 이 제품의 규약이라 지금까지 자가 **창만** 봤다. 그런데 허용된
#   상자 안에서도 **열이 잘려 안 보이면** 그건 읽기 결함이다 — 2026-11-20 에 규칙 화면의
#   거래 표가 왼쪽 칸(360px)을 넘어 **보유·손익·사유 세 열이 잘려** 있었는데 창은 안 굴렀고
#   글자도 상자 밖이라 `CUT_JS` 에 안 걸렸다. **눈으로만 보였다.**
#
#   ⇒ **표의 오른쪽 끝이 카드 밖으로 나갔는지**를 잰다. 얼마나(px) · 열 몇이고 끝 두 열이
#     무엇인지를 적는다. 1920 에서 재는 까닭은 그 폭이 이 데스크의 모니터라서다.
#
#   ⚠ **`scrollWidth` 로 재면 유령이 잡힌다** (2026-11-20 에 한 번 속았다). 세로 막대 자리를
#     잡아 두면(`scrollbar-gutter: stable`) 내용이 다 들어가도 `scrollWidth = clientWidth + 12`
#     가 된다 — 홈의 상자 일곱이 그렇게 「+12px」로 세어졌는데 표(404px)는 상자(414px) 안에
#     **다 들어가 있었다**(가로로 밀어도 2px). ⇒ 자는 **카드 가장자리**다: 눈에 보이는 선.
#
#   ⚠ **넘쳤다고 다 결함은 아니다.** 일부러 가로로 미는 표(수급 11분류 · 분봉 세션)가 있고,
#     그 자리는 「상자=허용」이 지키는 바로 그 자리다. 그래서 이 자는 **STOP 이 아니라 목록**을
#     낸다 — 고칠 것은 「열이 잘려 못 읽는 것」뿐이고, 사람이 보고 가른다.
INNER_JS = """() => {
  const out = []
  for (const panel of document.querySelectorAll('[data-panel]')) {
    const pr = panel.getBoundingClientRect()
    if (pr.width < 8) continue
    //   카드 안에서 **가장 오른쪽까지 그려진 표**. 네모(rect)는 조상이 잘라도 안 줄어든다.
    let need = 0
    let table = null
    for (const t of panel.querySelectorAll('table')) {
      const r = t.getBoundingClientRect()
      if (r.right > need) { need = r.right; table = t }
    }
    if (!table) continue
    const over = Math.round(need - pr.right)
    if (over <= 2) continue
    const head = panel.querySelector('[data-panel-head]')
    const cols = Array.from(table.querySelectorAll('thead th, [role=columnheader]'))
      .map((h) => (h.textContent || '').trim())
      .filter(Boolean)
    out.push({
      over,
      box: Math.round(pr.width),
      need: Math.round(pr.width + over),
      panel: head ? (head.textContent || '').trim().slice(0, 40) : panel.tagName.toLowerCase(),
      //   마지막 두 열이 「잘린 쪽」이다 — 어느 열을 못 보는지가 고칠 거리다.
      tail: cols.slice(-2),
      cols: cols.length,
    })
  }
  return out.slice(0, 12)
}"""

#   ★ **별표가 글자로 샌 자리.** 주석에서 쓰는 `**강조**` 를 화면 글에 그대로 옮기면
#     사용자에게는 그냥 별표다(실측 2026-11-17: 「예상·실제·반응이 **셋 다**」).
MD_JS = """() => {
  const out = []
  for (const el of document.querySelectorAll('span, p, a, button, td, th, li, h1, h2, h3, h4')) {
    if (el.children.length > 0) continue
    const txt = (el.textContent || '').trim()
    if (txt.includes('**') || /(^|\\s)__[^_]+__(\\s|$)/.test(txt)) out.push(txt.slice(0, 50))
  }
  return out.slice(0, 10)
}"""

#   ★★★ **가려서 못 닿는 자리** [OWNER 2026-11-23] — 「조용한 잘림」.
#
#   `INNER_JS` 는 **표의 오른쪽 끝이 카드 밖으로 나갔나**를 본다. 그 자가 못 보는 고장이
#   하나 더 있었다 — 실측 2026-11-23 `flow/recap` @1440×900: 왼쪽 표가 `overflow-y: hidden`
#   인 Astryx 의 가로 스크롤 칸에 걸려 **아래 71px(두어 줄)이 스크롤바도 없이 잘렸다.**
#   그 칸은 **플렉스 자식이라 스스로 줄어들며 자르므로** 조상 중 누구도 「넘쳤다」를 모른다
#   ⇒ 창 자(`scrollHeight − innerHeight`)도 0, `INNER_JS` 도 0, `CUT_JS` 도 0. **눈으로만 보였다.**
#
#   ⇒ 규칙: 계산된 `overflow-{y,x}` 가 `hidden`/`clip` 인데 `scroll{Height,Width}` 가
#     `client{Height,Width}` 보다 크면 **그만큼은 닿을 길이 없다**. `auto`/`scroll` 은 안 센다
#     (굴러서 닿으므로 이 리포의 허용 규약 — [OWNER 2026-11-03] 「상자 안 스크롤 유지」).
#
#   ⚠ 안 보이게 접어 둔 것은 **빼야 한다** — 「본문으로 건너뛰기」(1×1)와 Astryx
#     `CheckboxInput` 의 1×1 이름표가 상시 걸린다(실측: 한 화면에 스물 넘게). 상자가
#     그만큼 작으면 그건 가린 것이지 잘린 것이 아니다.
#   ⚠ `html`/`body` 는 **창 자의 몫**이라 뺀다(두 자가 같은 것을 두 번 세지 않는다).
CLIP_JS = """() => {
  const out = []
  const root = document.documentElement
  for (const el of document.querySelectorAll('*')) {
    if (el === root || el === document.body) continue
    //   안 보이게 접어 둔 자리 — 가린 것이고 잘린 것이 아니다.
    if (el.clientWidth <= 8 || el.clientHeight <= 8) continue
    const cs = getComputedStyle(el)
    const hidY = cs.overflowY === 'hidden' || cs.overflowY === 'clip'
    const hidX = cs.overflowX === 'hidden' || cs.overflowX === 'clip'
    const dy = el.scrollHeight - el.clientHeight
    const dx = el.scrollWidth - el.clientWidth
    if (!((hidY && dy > 1) || (hidX && dx > 1))) continue
    out.push({
      sel: el.tagName.toLowerCase()
        + (typeof el.className === 'string' && el.className
            ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
            : ''),
      y: hidY && dy > 1 ? dy : 0,
      x: hidX && dx > 1 ? dx : 0,
      box: el.clientHeight,
      need: el.scrollHeight,
      ovY: cs.overflowY,
      ovX: cs.overflowX,
      txt: (el.innerText || '').trim().slice(0, 44),
    })
  }
  //   ★★★ **천장을 60 으로 올렸다 — 2026-11-23.** 20 이던 동안 `home/now` 가 체크칸
  //     스물로 **천장을 꽉 채워서**, 같은 화면의 다른 잘림 둘(토큰 칩 2px · Global
  //     Yields 17px)이 **목록에서 밀려 안 보였다.** 스물을 고치고 나서야 나타났다.
  //     ⇒ 천장은 「보기 좋게 자르는 수」가 아니라 **못 보게 만드는 수**였다.
  //     화면 하나가 60 을 넘기면 그건 그 화면의 사정이고, 그때는 천장이 아니라
  //     화면을 봐야 한다.
  return out.slice(0, 60)
}"""


def scan(b, base: str, want: list[str], vw: int, vh: int) -> list[dict]:
    """크기 하나로 화면 전부를 본다. 줄마다 **어느 크기에서 봤나**를 적는다."""
    pg = b.new_page(viewport={'width': vw, 'height': vh})
    probe = pg.goto(base, wait_until='domcontentloaded')
    if probe is None:
        pg.close()
        raise RuntimeError(f'서버가 안 뜬다 — {base}')
    #   귀는 **한 번만** 단다 — 화면마다 달면 같은 말이 쌓여서 수가 거짓이 된다.
    heard: list[str] = []
    pg.on(
        'console',
        lambda m: heard.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None,
    )
    pg.on('pageerror', lambda e: heard.append(f'pageerror: {e}'))
    #   ★★★ **바깥 서체 요청** [OWNER 2026-11-23] — 이 제품은 원격이 없다. 서체를 구글에서
    #     받으면 사내망이 막히는 날 글자가 바뀌고, 그 실패는 조용하다. 테마가 실제로 그렇게
    #     하고 있었다(`theme-neutral/fonts.css` 의 `@import`) ⇒ 별칭으로 끊고 **여기서 센다**.
    outside: list[str] = []
    pg.on(
        'request',
        lambda r: outside.append(r.url)
        if ('fonts.googleapis.com' in r.url or 'fonts.gstatic.com' in r.url)
        else None,
    )
    out: list[dict] = []
    for r in want:
        heard.clear()
        #   ★ 걸린 시간을 **같은 열람에서** 센다 — 두 번째 바퀴로 재면 캐시가 섞인다.
        #     [OWNER] 「시간 오래걸리는건 딱 질색」이라 느림은 통과가 아니다(`check_routes` 와 같은 물음).
        t0 = time.time()
        #   ★★★ **쉬지 않는 화면이 있다** (실측 2026-12-08). `huginn/t/<가닥>` 은 흐름을
        #     열어 두므로 `networkidle` 이 **원리상 안 온다** — 깨운 뒤에도 30초에 터졌고,
        #     그 traceback 하나가 **나머지 쉰여덟 화면을 못 보게** 만들었다.
        #     ⇒ 시한이 걸리면 `domcontentloaded` 로 한 번 더 열고 **그 사실을 줄에 적는다**
        #       (조용히 넘기면 「쟀다」가 되고, 포기하면 그 화면이 영영 안 보인다).
        idle = True
        try:
            resp = pg.goto(f'{base}/{r}', wait_until='networkidle')
        except PwTimeout:
            idle = False
            resp = pg.goto(f'{base}/{r}', wait_until='domcontentloaded')
            pg.wait_for_timeout(1500)
        ms = int((time.time() - t0) * 1000)
        code = resp.status if resp else 0
        #   「창이 구르나」 — 이 제품의 수락 기준(옛 앱 가드와 같은 물음).
        over = pg.evaluate(
            'document.documentElement.scrollWidth > document.documentElement.clientWidth'
        )
        #   ★ **잘린 글자** — 가로로 넘쳐서 끊기거나 그냥 가려진 자리. 이 리포는 말줄임이
        #     금지고, 잘린 이름은 **그 이름이 거짓이 된다**.
        out.append({
            'route': r,
            #   ★ 어느 크기에서 본 줄인가 — 안 적으면 두 바퀴가 **뭉쳐서** 보인다.
            'size': f'{vw}x{vh}',
            'w': vw,
            'h': vh,
            'status': code,
            'ms': ms,
            #   거짓이면 `networkidle` 을 못 받고 `domcontentloaded` 로 열었다는 뜻이다.
            'idle': idle,
            'console': list(heard),
            'xoverflow': bool(over),
            'cut': pg.evaluate(CUT_JS),
            'md': pg.evaluate(MD_JS),
            #   ★ 상자 «안»의 가로 넘침 — 창이 안 굴러도 열이 잘릴 수 있다.
            'inner': pg.evaluate(INNER_JS),
            #   ★ 가려서 못 닿는 자리 — 굴릴 길이 없는 잘림(`CLIP_JS` 머리말).
            'clip': pg.evaluate(CLIP_JS),
            'outsideFont': list(outside),
        })
        outside.clear()
    pg.close()
    return out


def report(rows: list[dict]) -> bool:
    """한 크기의 결과를 찍고 **통과 여부**를 돌려준다."""
    bad_code = [x for x in rows if x['status'] != 200]
    noisy = [x for x in rows if x['console']]
    over = [x for x in rows if x['xoverflow']]
    cutted = [x for x in rows if x['cut']]
    marked = [x for x in rows if x['md']]
    inners = [x for x in rows if x['inner']]
    clipped = [x for x in rows if x['clip']]
    outsiders = [x for x in rows if x.get('outsideFont')]
    print(
        f'화면 {len(rows)} · 200 아님 {len(bad_code)} · 콘솔 시끄러움 {len(noisy)}'
        f' · 가로 넘침 {len(over)} · 잘린 글자 {sum(len(x["cut"]) for x in cutted)}'
        f' · 별표 샘 {sum(len(x["md"]) for x in marked)}'
        f' · 상자 안 넘침 {sum(len(x["inner"]) for x in inners)}'
        f' · 가려서 못 닿음 {sum(len(x["clip"]) for x in clipped)}'
        f' · 바깥 서체 요청 {sum(len(x["outsideFont"]) for x in outsiders)}'
    )
    #   STOP 이 아니라 **목록**이다(머리말 ⚠) — 사람이 「잘려 못 읽는 것」만 고른다.
    for x in inners:
        for b_ in x['inner']:
            tail = ' · '.join(b_['tail']) if b_['tail'] else '표 아님'
            print(
                f'  BOX  {x["route"]:24s} {b_["panel"][:24]:24s}'
                f' +{b_["over"]:>4}px (상자 {b_["box"]} ← {b_["need"]})'
                f' 열 {b_["cols"]:>2} 끝: {tail}'
            )
    #   ★ 가려서 못 닿는 자리 — 굴릴 길이 없으니 **목록이 아니라 고칠 것**이다.
    for x in clipped:
        for c in x['clip']:
            axis = (f'아래 {c["y"]}px' if c['y'] else '') + (' · ' if c['y'] and c['x'] else '') + (
                f'옆 {c["x"]}px' if c['x'] else '')
            print(
                f'  CLIP {x["route"]:24s} {c["sel"][:36]:36s}'
                f' {axis} 못 닿음 (상자 {c["box"]} ← {c["need"]}'
                f' · overflow {c["ovX"]}/{c["ovY"]}) {c["txt"][:28]}'
            )
    for x in marked[:10]:
        print(f'  STOP {x["route"]} 별표: ' + ' | '.join(x['md'][:3]))
    for x in cutted[:10]:
        print(f'  STOP {x["route"]} 잘림 {len(x["cut"])}: ' + ' | '.join(x['cut'][:4]))
    for x in bad_code:
        print(f'  STOP {x["route"]} → {x["status"]}')
    for x in noisy[:10]:
        print(f'  STOP {x["route"]} → {x["console"][:2]}')
    for x in over[:10]:
        print(f'  WARN {x["route"]} → 가로로 구른다')
    for x in outsiders[:6]:
        for u in x['outsideFont'][:2]:
            print(f'  STOP {x["route"]} 가 **바깥에서 서체를 받는다** → {u[:92]}')
    #   ★ 바깥 서체 요청은 **실패다** — 원격 없는 제품의 전제를 깨는 자리라 목록이 아니다.
    return not bad_code and not noisy and not cutted and not outsiders


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    #   ⚠ 기본값은 **이 워크트리의 한 수**다(`tools/target.py`). 박아 두면 워크트리에서
    #     남의 서버를 재고 그 수를 내 결과로 적는다 — 머리말의 그 실측.
    ap.add_argument('--base', default=target.resolve_base())
    #   ★ **여럿을 받는다** — `raven_check.py` 가 `--routes A B` 를 그대로 넘기는데 앞 판은
    #     하나만 받아 `error: unrecognized arguments: B` 로 **rc 2** 가 났다(실측 2026-12-08).
    #     즉 `.claude/rules/raven-ui.md:79` 에 적힌 두 화면 꼴이 `screens` 단계에서 **한 번도
    #     돈 적이 없다.** 자매인 `shots1920.py`·`check_scroll.py` 는 이미 여럿을 받는다.
    ap.add_argument('--only', nargs='*', help='탭(`home`)이나 화면(`home/now`) — 여럿 가능')
    ap.add_argument('--json', help='결과를 적을 파일')
    #   ★★★ **크기는 목록이다** [OWNER 2026-11-23]. 앞 판은 `--width` 하나였고 높이가
    #     `900` 으로 **박혀 있었다** ⇒ 「1920」판이 실은 1920×900 이고 **데스크의
    #     1920×1080 을 이 자가 한 번도 안 봤다.** 그 크기에서만 안 걸리는 잘림이 실제로
    #     있었다(`flow/recap` 71px 은 1440×900 에서만 났다) — 크기를 하나만 보는 자는
    #     「통과」를 **반만** 말한다.
    #   ⚠ `--width` 는 남겨 둔다(옛 명령이 리포 문서에 적혀 있다). 주면 그 폭 × 900 한 가지.
    ap.add_argument('--width', type=int, help='(옛 꼴) 이 폭 × 900 한 가지만')
    ap.add_argument('--sizes', default='1920x1080,1440x900',
                    help='볼 크기들 — `1920x1080,1440x900`')
    a = ap.parse_args(argv)
    #   ★ 그 서버가 **내 트리**를 서빙하나 — 아니면 rc 2 로 죽고 둘을 다 적는다.
    #     「못 쟀다」는 「통과」가 아니다. 자매 검사기들이 이미 이 줄을 들고 있다.
    target.require_target(a.base, who='check_screens')

    want = routes()
    #   대화 한 가닥도 센다 — 내비에 없어서 위 자들이 못 집는다(까닭은 그 함수에).
    want.extend(huginn_thread())
    if a.only:
        keep = set(a.only)
        want = [r for r in want if r in keep or r.split('/')[0] in keep]
    if not want:
        print('STOP 볼 화면이 0개다 — `--only` 가 틀렸나')
        return 2

    if a.width:
        sizes = [(a.width, 900)]
    else:
        sizes = []
        for tok in a.sizes.split(','):
            tok = tok.strip().lower()
            if 'x' not in tok:
                print(f'STOP 크기를 못 읽었다 — {tok!r} (`1920x1080` 꼴이어야 한다)')
                return 2
            w_s, h_s = tok.split('x', 1)
            sizes.append((int(w_s), int(h_s)))

    rows: list[dict] = []
    ok = True
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            for vw, vh in sizes:
                part = scan(b, a.base, want, vw, vh)
                rows += part
                #   ★ 크기마다 **따로** 센다 — 합치면 「어느 크기에서 걸렸나」를 잃는다.
                print(f'\n── {vw}×{vh} ' + '─' * 46)
                ok = report(part) and ok
        except RuntimeError as e:
            print(f'STOP {e}')
            return 2
        finally:
            b.close()

    if a.json:
        pathlib.Path(a.json).write_text(
            json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8'
        )
        print(f'\n적었다 → {a.json}')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
