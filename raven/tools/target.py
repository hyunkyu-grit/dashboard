# -*- coding: utf-8 -*-
"""**한 워크트리에 한 포트**, 그리고 **재는 자가 과녁을 대사한다**.

    import target
    base = target.resolve_base(a.base)        # 환경 → 이 워크트리의 한 수
    target.require_target(base, who='check_scroll')   # 아니면 **죽는다**

★★★ **왜 생겼나 (실측 2026-11-30, 하루에 세 번).** 워크트리에서 돌린 브라우저 검사가
  기본 포트 `:3179` 를 쟀다. 그 서버는 **본 체크아웃**을 서빙하므로 그 수는 「통과」도
  「실패」도 아닌 **딴 트리의 수**다. 이 리포는 같은 병을 2026-11-09 에도 앓았다
  (「404 를 104px 로 적은」 일). 뿌리가 둘이다:

    ① **포트를 사람이 고른다.** 도구 27개가 `127.0.0.1:3179`/`:3177` 을 기본값으로
       박아 두고 있어서, 워크트리에서 환경변수를 **빼먹으면 조용히 남의 서버로 간다.**
    ② **아무도 과녁을 안 물어본다.** 200 이 오면 통과다 — 어느 트리인지는 안 본다.

  ⇒ ① 포트를 **워크트리 경로에서 센다**(사람이 안 고른다 · 같은 트리는 늘 같은 수).
    ② 서버가 `/api/gate-target` 으로 **제 자리를 말하고**, 재는 자가 그것을 대사한다.
      머리말이 없거나 어긋나면 **rc 2 로 죽고 둘을 다 적는다.** 「못 쟀다」는 「통과」가
      아니다 — 이 리포의 상시 법이다.

⚠ **막힌 번호는 쓰지 않는다** — 공용·레거시·랜 서비스의 자리다(`BANNED`). 그 집합을
  늘릴 일이 생기면 **여기 한 줄**이고, 그러면 모든 도구가 같이 피한다.
⚠ 포트는 `[3400, 3990)` 에서 고른다 — 이 PC 에서 쓰이는 3100~3400 과 8000 대를 비껴간다.
"""

from __future__ import annotations

import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request

#   공용 dev(3177 레거시 · 3179 제품) · 로그인 앱(3080·3180) · 랜 서비스(3380·3381) ·
#   백엔드(8200 sauron-v2 · 8301 kbond · 8380 huginn)
#   ★ 3900 은 **공개 Funnel 판**이다(`serve/tunnel` 워크트리 · `tools/tunnel_up.ps1`).
#     이 수는 `[LOW, HIGH)` **안**이라 막아 두지 않으면 어떤 워크트리가 제 한 수로 3900 을
#     받고, 그 트리의 dev 서버가 **바깥에 나가 있는 서버와 부딪친다**(띄우는 자가 포트를
#     비우므로 공개 URL 이 조용히 죽는다). 3380·3381 을 막은 것과 같은 까닭이다.
BANNED: frozenset[int] = frozenset({3080, 3177, 3179, 3180, 3300, 3380, 3381, 3900,
                                    8200, 8301, 8380})
LOW, HIGH = 3400, 3990
MARKER = '/api/gate-target'


def repo_root(start: str | pathlib.Path | None = None) -> pathlib.Path:
    """이 트리의 뿌리. `git` 에게 묻고, 못 물으면 `.git` 을 찾아 올라간다."""
    here = pathlib.Path(start or pathlib.Path(__file__).resolve().parent)
    #   ★★★ **git 최상위가 이 앱의 뿌리라는 보장이 없다** [실측 2026-12-14].
    #     `raven/` 이 `dashboard` 리포의 **하위 폴더**로 실려 가면 git 은
    #     `…/dashboard` 를 돌려주고, 그러면 `apps/web-astryx` 가 거기 없어서
    #     `worktree_port` 가 엉뚱한 수를 세고 `require_target` 이 영영 어긋난다.
    #     `README.md` §7.3 이 그 증상을 적고 「포트를 손으로 고르고 직접 띄우라」는
    #     우회를 적어 뒀는데, 우회를 적는 대신 **뿌리를 제대로 찾는 것**이 고침이다.
    #   ⇒ 뿌리의 정의는 「`apps/web-astryx` 를 든 폴더」다. git 에게 먼저 묻되
    #     **그 답을 검산하고**, 틀리면 이 파일에서 걸어 올라가며 찾는다.
    def _is_root(p: pathlib.Path) -> bool:
        return (p / 'apps' / 'web-astryx').is_dir()

    cands: list[pathlib.Path] = []
    try:
        out = subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=str(here),
                             capture_output=True, text=True, timeout=20)
        if out.returncode == 0 and out.stdout.strip():
            cands.append(pathlib.Path(out.stdout.strip()).resolve())
    except (OSError, subprocess.SubprocessError):
        pass
    cands.extend([here, *here.parents])
    for p in cands:
        if _is_root(p):
            return p.resolve()
    #   못 찾으면 **앞 판 그대로** 군다 — 이 함수는 `apps/web-astryx` 가 없는 자리
    #   (예: 도구만 떼어 쓴 트리)에서도 불린 적이 있어서 거기서 터지면 안 된다.
    if cands and cands[0] != here:
        return cands[0]
    for p in [here, *here.parents]:
        if (p / '.git').exists():
            return p.resolve()
    return here.resolve()


def main_checkout(root: str | pathlib.Path | None = None) -> pathlib.Path | None:
    """`git worktree list` 의 **첫 줄**이 본 체크아웃이다. 여기가 그것이면 `None`."""
    r = pathlib.Path(root) if root else repo_root()
    try:
        out = subprocess.run(['git', 'worktree', 'list', '--porcelain'], cwd=str(r),
                             capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return None
    for ln in (out.stdout or '').splitlines():
        if ln.startswith('worktree '):
            p = pathlib.Path(ln[9:].strip()).resolve()
            return None if p == r.resolve() else p
    return None


def product_port(root: str | pathlib.Path | None = None) -> int | None:
    """제품 앱의 `package.json` 의 `dev` 에 적힌 포트. **본 체크아웃의 공용 수**다."""
    r = pathlib.Path(root) if root else repo_root()
    try:
        dev = json.loads((r / 'apps' / 'web-astryx' / 'package.json')
                         .read_text(encoding='utf-8'))['scripts']['dev']
    except (OSError, KeyError, ValueError):
        return None
    m = re.search(r'--port\s+(\d+)', dev)
    return int(m.group(1)) if m else None


def worktree_port(root: str | pathlib.Path | None = None) -> int:
    """그 트리의 **한 수**. 같은 경로는 늘 같은 수이고 막힌 번호는 비껴간다.

    ★★★ **본 체크아웃은 예외다 — 거기서는 제품 `package.json` 의 수(`:3179`)다.**
      그 포트에 공용 dev 서버가 늘 떠 있고 사람이 그 주소를 외우고 있다. 거기까지
      해싱한 수로 바꾸면 **이 리포의 모든 문서와 습관이 한꺼번에 낡는다** — 고치려는
      것은 「워크트리가 남의 서버를 잰다」이고, 본 체크아웃은 그 남이 아니다.
    ⚠ 경로를 소문자로 낮춰 센다 — 윈도에서 같은 폴더가 `C:` 와 `c:` 로 오고
      그러면 **같은 트리가 두 포트**를 갖는다(그게 고치려는 병의 반쪽이다).
    """
    r = pathlib.Path(root) if root else repo_root()
    if main_checkout(r) is None:
        p = product_port(r)
        if p is not None:
            return p
    h = hashlib.sha256(str(r).replace('\\', '/').lower().encode('utf-8')).hexdigest()
    span = HIGH - LOW
    base = int(h[:8], 16) % span
    for i in range(span):
        p = LOW + (base + i) % span
        if p not in BANNED:
            return p
    raise RuntimeError('빈 포트가 없다 — BANNED 가 구간을 다 덮었다')


def base_url(root: str | pathlib.Path | None = None) -> str:
    return f'http://127.0.0.1:{worktree_port(root)}'


#   재는 자들이 **이미 쓰던** 이름. 새 이름을 하나 더 만들면 옛 이름으로 띄워 둔 셸이
#   조용히 기본값으로 돌아간다(`check_scroll.py` 가 둘을 읽는 그 까닭).
ENV_NAMES = ('RAVEN_MEASURE_BASE', 'RAVEN_SCROLL_BASE', 'ARGUS_SCROLL_BASE',
             'RAVEN_HOME_BASE', 'ARGUS_HOME_BASE')


def resolve_base(cli: str | None = None, *, env_names: tuple[str, ...] = ENV_NAMES,
                 root: str | pathlib.Path | None = None) -> str:
    """주소 하나 — 손으로 준 것 → 환경 → **이 워크트리의 한 수**."""
    if cli:
        return cli.rstrip('/')
    for n in env_names:
        v = os.environ.get(n)
        if v:
            return v.rstrip('/')
    return base_url(root)


#   ── 「못 열었다」의 두 갈래 — 재기 전에 깨우고, 실패하면 어느 갈래인지 적는다 ──────
#
#   ★★★ **왜 생겼나 (실측 2026-12-01 아침).** 조각 넷으로 돌린 `check_scroll` 이 화면
#     **열여섯**을 「못 열었다」로 적었다. 전부 **첫 창(1920x911)**뿐이었고, 90초 뒤에
#     같은 서버에서 돈 `check_hscroll` 은 같은 화면 53개를 **다 열었다**. 까닭은 코드가
#     아니라 **차가운 `.next`** 였다 — 브라우저 넷이 컴파일 안 된 라우트 열넷을 한꺼번에
#     달라고 하면 페이지당 시간초과를 넘긴다. 같은 자를 **통짜로 · 깨운 뒤**에 돌리니
#     rc 0 이고 기준선과 **수가 같았다**(구르는 화면 0 · 못 잰 칸 0 · 경고 20 · 상자 26).
#   ⇒ 고칠 것은 기다림이 아니라 **순서**다: 재기 전에 한 번 깨운다.
#   ⚠ **둘 다 여전히 실패다.** 갈래를 적는 것이 「하나를 통과로 내리는 것」이 아니다 —
#     「못 쟀다」는 「통과」가 아니다(그 규율이 이 리포의 뼈다). 적는 까닭은 다음 사람이
#     **고칠 자리**를 알게 하는 것이다: 컴파일이면 배관, 안 서면 화면.

def warm(base: str, routes, timeout: float = 180.0) -> dict[str, int]:
    """재기 전에 라우트를 **한 번씩** 깨운다(브라우저 없이 · 순차).

    돌려주는 것은 `{route: HTTP 코드}` 이고 0 은 「응답 자체를 못 받았다」다.
    순차인 까닭: 한꺼번에 때리면 깨우려던 그 혼잡을 그대로 만든다.
    """
    out: dict[str, int] = {}
    for r in routes:
        url = base.rstrip(chr(47)) + chr(47) + str(r).lstrip(chr(47))
        try:
            with urllib.request.urlopen(url, timeout=timeout) as resp:
                out[str(r)] = resp.status
        except urllib.error.HTTPError as e:
            out[str(r)] = e.code
        except (urllib.error.URLError, TimeoutError, OSError):
            out[str(r)] = 0
    return out


def why_closed(base: str, route: str, timeout: float = 30.0) -> str:
    """브라우저가 못 연 뒤에 **HTTP 로 다시 물어** 갈래를 가른다.

    `compile` — 주소는 **선다**(2xx/3xx) ⇒ 브라우저 쪽 시간초과였다(첫 컴파일·혼잡).
    `down`    — 주소가 **안 선다**(4xx/5xx) ⇒ 화면이나 배선 문제다.
    `unknown` — 물어보는 것조차 실패했다 ⇒ 서버가 없거나 네트워크가 끊겼다.
    """
    url = base.rstrip(chr(47)) + chr(47) + str(route).lstrip(chr(47))
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return "compile" if 200 <= resp.status < 400 else "down"
    except urllib.error.HTTPError as e:
        return "compile" if 200 <= e.code < 400 else "down"
    except (urllib.error.URLError, TimeoutError, OSError):
        return "unknown"


CLOSED_WHY = {
    "compile": "서버는 응답한다 — **첫 컴파일/혼잡 시간초과**로 보인다(배관)",
    "down": "주소가 **안 선다** — 화면이나 배선이다",
    "unknown": "서버에 **닿지도 못했다** — 안 떠 있거나 포트가 다르다",
}


#   ── 묶는 창과 참고 창 — **한 자리에만 적는다** [OWNER 2026-12-01 10:58] ──────────
#
#   「binding viewports are 1920x911 and 1920x1080 only. 1440 and 1280 (any height) are
#    reference viewports: every checker reports findings there as warnings that never fail
#    the gate. Make the treatment identical across all checkers, one shared definition.」
#
#   ★★★ **왜 한 자리인가.** 2026-12-01 아침에 자마다 제 판단을 들고 있었다 —
#     `check_scroll` 은 1440 을 참고로 두고 **1920x1080 도 참고**로 뒀고, `check_wrap` 은
#     1440x810 과 1280x911 에서 **떨어뜨렸다**. 그래서 같은 창의 같은 결함이 한 자에서는
#     경고이고 다른 자에서는 실패였다(실측: `scan/rv@1440x810` 의 접힌 칸 다섯이
#     `check_wrap` 을 붉혔는데 `check_scroll` 은 같은 창을 경고로 적었다).
#   ⚠ 이 결정은 **1080 을 묶는 쪽으로 조인다**. [OWNER 2026-11-24 D1] 은 「hard target is
#     1920x911」이라 1080 을 참고로 뒀다(창 높이 911 이 실측이라서). 오늘의 결정이 **둘 다**
#     묶으므로 1920x1080 의 결함은 이제 **관문을 떨어뜨린다**. 늦은 결정이 이긴다.
#   ⚠ 경고를 **지우지 않는다** — 참고 창의 결함은 줄마다 ⚠ 로 서고 수도 그대로 적힌다.
#     「안 보이게 한다」가 아니라 「관문을 멈추지 않는다」는 뜻이다.

BINDING_VIEWPORTS: tuple[tuple[int, int], ...] = ((1920, 911), (1920, 1080))

#: 참고 창의 결함에 붙이는 꼬리말 — 자마다 다른 문구를 쓰지 않는다.
REFERENCE_NOTE = '참고 창 — 관문은 안 멈춘다'


def is_binding(w: int, h: int) -> bool:
    """이 창이 **관문을 떨어뜨릴 수 있는** 창인가."""
    return (int(w), int(h)) in BINDING_VIEWPORTS


def is_binding_width(w: int) -> bool:
    """높이를 모르고 폭만 도는 자(글자 가드)를 위해 — 묶는 창이 둘 다 1920 이다."""
    return any(int(w) == bw for bw, _bh in BINDING_VIEWPORTS)


def is_binding_key(key: str) -> bool:
    """`route@1920x911` · `route@1440x911#0` 에서 창을 떼어 본다.

    ⚠ 창을 **못 읽으면 묶는 쪽으로** 센다(`True`). 못 읽은 것을 느슨하게 받으면 열쇠 꼴이
      바뀌는 날 자가 **조용히 전부 통과**시킨다 — 이 리포가 여러 번 앓은 바로 그 병이다.
    """
    if '@' not in key:
        return True
    tag = key.rsplit('@', 1)[1].split('#')[0].strip()
    if 'x' not in tag:
        return True
    a, _, b = tag.partition('x')
    try:
        return is_binding(int(a), int(b))
    except ValueError:
        return True

class WrongTarget(SystemExit):
    """남의 트리를 재고 있었다. **못 쟀다**이고 통과가 아니다.

    ★★★ **출구 코드는 2 다** [실측 2026-12-14]. 앞 판은 `raise WrongTarget(<글>)`
      이었고, `SystemExit` 에 **문자열**을 주면 파이썬은 그것을 stderr 에 찍고
      **1 로** 나간다 — 즉 이 리포가 「빨강」이라 부르는 그 수다. 그런데
      `raven_check.py:367` 은 **rc 2 = 「못 쟀다」 · rc 1 = 「빨강」**으로 가르고,
      이 클래스의 독스트링 자신이 「못 쟀다이고 통과가 아니다」라 적고 있었다.
      ⇒ 과녁이 어긋난 바퀴가 **「재서 실패했다」로 보고되고 있었다**. 둘을 섞지
      않는 것이 이 리포의 법이고, 그 법을 지키라고 만든 모듈이 스스로 어겼다.
    ⚠ 글은 **그대로 찍는다** — 다음 사람이 고칠 자리를 알아야 한다. 찍는 쪽과
      나가는 수를 갈라 두는 것이 `raise WrongTarget(<글>)` 의 함정을 없앤다.
    """

    def __init__(self, message: str) -> None:
        print(message, file=sys.stderr)
        super().__init__(2)


def served_cwd(base: str, timeout: float = 10.0) -> str | None:
    try:
        with urllib.request.urlopen(base.rstrip('/') + MARKER, timeout=timeout) as r:
            if r.status != 200:
                return None
            return json.loads(r.read().decode('utf-8')).get('cwd')
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def _norm(p: str | pathlib.Path) -> str:
    return str(p).replace('\\', '/').rstrip('/').lower()


def require_target(base: str, *, who: str = '재는 자',
                   root: str | pathlib.Path | None = None) -> str:
    """그 서버가 **내 트리**를 서빙하나. 아니면 rc 2 로 죽고 **둘을 다 적는다.**"""
    r = pathlib.Path(root) if root else repo_root()
    want = r / 'apps' / 'web-astryx'
    got = served_cwd(base)
    if got is None:
        raise WrongTarget(
            f'⛔ {who}: {base} 가 과녁 머리말({MARKER})을 안 준다 — **못 쟀다**(통과가 아니다).\n'
            f'   내 트리: {want}\n'
            f'   ⚠ 그 포트에 **묵은 서버**가 떠 있을 수 있다(그 판에는 이 길이 없었다).\n'
            f'   ⚠ 이 트리의 한 수는 **{worktree_port(r)}** 다:\n'
            f'     cd apps/web-astryx && node ./node_modules/next/dist/bin/next dev '
            f'--hostname 127.0.0.1 --port {worktree_port(r)}')
    if _norm(got) != _norm(want):
        raise WrongTarget(
            f'⛔ {who}: {base} 는 **남의 트리**를 서빙한다 — **못 쟀다**(통과가 아니다).\n'
            f'   서버가 서빙하는 것: {got}\n'
            f'   내가 재야 하는 것:   {want}\n'
            f'   ⚠ 이 트리의 한 수는 **{worktree_port(r)}** 다.')
    return got


def main() -> int:
    """`python tools/target.py` — 이 트리의 포트와 과녁을 적는다."""
    r = repo_root()
    print(f'워크트리   {r}')
    print(f'한 포트    {worktree_port(r)}')
    base = resolve_base()
    print(f'잴 주소    {base}')
    got = served_cwd(base)
    print(f'서버가 말하는 자리  {got or "(없다 — 안 떠 있거나 묵은 서버다)"}')
    if got is None:
        return 1
    ok = _norm(got) == _norm(r / 'apps' / 'web-astryx')
    print('과녁 대사  ' + ('맞다' if ok else '⛔ 어긋난다'))
    return 0 if ok else 2


if __name__ == '__main__':
    raise SystemExit(main())
