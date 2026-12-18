# -*- coding: utf-8 -*-
"""판 꼬리표가 **일하는 판보다 뒤에 있나** — 돈이 남의 서랍에 들어가는 것을 막는 자. [5.3 S4]

    uv run tools/check_pass.py            # 관문이 이것을 부른다
    uv run tools/check_pass.py --json     # 기계가 읽는 한 줄
    uv run tools/check_pass.py --plant    # 심은 결함에 빨개지나 (꼬리표를 하나 내려 본다)

★★★ **왜 생겼나 (실측 2026-11-30).** 5.2 는 **판 꼬리표를 안 올리고 일했다**:
  커밋 아홉이 `(PASS 5.2)` 라 적혀 있는데 `huginn-server/config.toml` 의 `[meta] pass`
  는 `"5.1"` 그대로였다 ⇒ 그 판의 라이브 점검 **아홉 줄($0.0024)이 5.1 서랍에**
  들어갔다. 원장이 틀린 것을 적은 게 아니라 **꼬리표가 뒤에 있었다.** 그러면
  「이 판에 얼마 썼나」에 섞인 답이 나오고, 원장은 **사후에 못 고친다**(append-only).
  ⇒ 5.2 는 그 사실을 글로 적고 끝냈다. **글은 다음 판에 또 잊는다** — 그래서 못으로 박는다.

── 무엇을 재나 ────────────────────────────────────────────────────────────────
「일하는 판」의 정본은 **커밋 제목**이다 — 이 리포가 이미 거기에 적고 있고(두 꼴),
그래서 **새 파일을 안 만든다**(같은 수를 두 자리에 두면 한 자리는 반드시 낡는다):
    `[5.3 S1] …`            판으로 시작하는 꼴
    `머지 — … (PASS 5.3)`   꼬리에 적는 꼴
가장 **최근에 꼬리표가 붙은** 커밋을 찾아 `config.toml` 의 꼬리표와 견준다.

★★★ **한쪽으로만 본다 — 「꼬리표가 커밋보다 뒤면」 실패다.** 앞서면 **통과**다.
  까닭 둘, 둘 다 이 리포의 모양에서 나왔다:
  ① **판은 꼬리표를 올리는 것으로 시작한다**(이 판의 첫 커밋이 그것이다). 그 순간
     `config` 는 5.3 인데 HEAD 는 아직 `(PASS 5.2)` 다 — 양쪽을 같다고 요구하면
     **올바른 순서가 빨개진다**(그러면 다음 사람은 꼬리표를 **나중에** 올린다 —
     고치려는 바로 그 병이다).
  ② 옆 레인(`muninn-*`·`defs-lock`·…)은 이 판의 꼬리표를 **물려받는다.** 그 가지의
     최근 꼬리표는 갈라진 날의 것이라 늘 뒤에 있다 ⇒ 같음을 요구하면 **남의 레인이
     내 판 때문에 빨개진다.** 앞서는 것은 결함이 아니다.

⚠ `HUGINN_PASS` 가 환경에 있으면 **그쪽이 이긴다**(`config.toml` 머리의 규율). 그래서
  이 자도 그 값을 먼저 본다 — 서버가 보는 것과 다른 수를 재면 뜻이 없다.

★★★ **재는 것이 셋이다 — 파일 · 커밋 · «도는 서버»** [5.5 S1b].
  5.3 이 이 자를 만들 때는 둘이었다(`config.toml` ↔ 커밋 제목). 그 둘이 맞아도
  **돈은 틀린 서랍에 들어갈 수 있다**: `CFG` 는 import 때 한 번 읽히므로 **도는
  서버는 `config.toml` 의 변경을 모른다.**
  실측 2026-11-30: `Raven-huginn` 이 **08:19:24** 에 떴고, 판이 5.3·5.4 로 올라가는
  동안 그 프로세스는 계속 **`pass 5.2`** 를 썼다. 08:19 의 라이브 한 줄이 5.2 서랍에
  들어갔고 원장은 append-only 라 **사후에 못 고친다.** 5.3 은 그 사실을 글로 적고
  파일을 재는 자를 만들었다 — **글과 파일로는 그 프로세스를 못 본다.**
  ⇒ 서버가 떠 있으면 `/api/health` 의 `build.pass` 를 **같이** 견준다.

★★★ **서버가 꺼져 있으면 「못 쟀다」다 — 초록이 아니다.** 「안 돌아서 통과」는 이
  리포가 되풀이해 데인 자리(「못 돌렸다」와 「통과했다」를 섞지 않는다)이고, 여기서는
  더 고약하다: 서버가 꺼져 있다는 것은 **다음에 뜰 때 올바른 꼬리표를 들고 뜬다**는
  뜻이므로 **위험이 없는 상태**다. 그래서 rc 0 으로 지나가되 **글자로 「못 쟀다」**를
  적는다 — 초록이라 적으면 다음 사람이 「서버 꼬리표는 검사된다」고 믿는다.

⚠ 주소는 **제품이 쓰는 그 값**에서 온다(`RAVEN_HUGINN_BASE`). 그 열쇠는 환경에 없을
  때 `apps/web-astryx/.env.local` 에 있고, 마지막 폴백이 `config.toml [server]` 다.
  ⚠⚠ 그 셋이 **다른 수를 들고 있다**(실측 2026-11-30): `config.toml` 은 `8300` 이고
    도는 서버와 `.env.local` 은 **`8380`** 이다(`register_raven_tasks.ps1` 이 uvicorn
    명령줄에 `--port 8380` 을 준다 — `config.toml` 의 포트는 `start.ps1` 로 손수 띄울
    때만 쓰인다). 그래서 **config 의 포트를 먼저 보면 늘 「서버가 꺼졌다」가 나온다.**
⚠ DB 를 안 탄다. 망은 **루프백 한 번**뿐이고 2초에 포기한다 ⇒ 관문 앞자리에 둘 수 있다.
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'huginn-server' / 'config.toml'

#   꼬리표 두 꼴. **글자 그대로** — 꼴을 늘리려면 이 줄에 적고 까닭을 남긴다.
#   ⚠ **글자가 붙는 판이 있다** — 실측 2026-11-30: `argus-muninn-lane1` 의 꼬리표가
#     `4.2b` 다(한 판을 둘로 쪼갠 자리). `\d+\.\d+` 로만 받으면 그 레인에서 이 자가
#     **엉뚱한 옛 꼬리표**를 집고, 견주는 쪽은 터진다.
TAGS = (
    re.compile(r'^\[(\d+\.\d+[a-z]?)[\s\]]'),      # `[5.3 S1] …` · `[4.2b …] …`
    re.compile(r'\(PASS\s+(\d+\.\d+[a-z]?)\)'),    # `… (PASS 5.3)`
)
#   얼마나 거슬러 보나. 꼬리표 없는 커밋이 이보다 길게 이어지면 **못 쟀다**로 가른다.
DEPTH = 200


def ver(s: str) -> tuple[tuple[int, str], ...]:
    """`"5.10"` → `((5,""),(10,""))` · `"4.2b"` → `((4,""),(2,"b"))`.

    ★ 글자로 견주면 `5.10 < 5.9` 가 된다 ⇒ 수로 쪼갠다.
    ★ 토막에 글자가 붙으면(`2b`) **같은 수의 뒤**로 놓는다 — `4.2b` 는 `4.2` 를
      쪼갠 판이라 그것보다 뒤다(실측으로 그런 레인이 있다).
    """
    out = []
    for part in s.split('.'):
        m = re.match(r'^(\d*)([a-z]*)$', part.strip())
        if not m:
            raise SystemExit(f'✗ 판 꼬리표를 못 읽는다: {s!r} (토막 {part!r})')
        out.append((int(m.group(1) or 0), m.group(2)))
    return tuple(out)


def config_pass() -> str:
    """`[meta] pass` — `HUGINN_PASS` 가 있으면 그쪽이 이긴다."""
    env = os.environ.get('HUGINN_PASS')
    if env:
        return env.strip()
    if not CONFIG.exists():
        #   ★ 「못 쟀다」가 아니라 **재는 것이 없다.** huginn 서버가 없으면 원장도 없고
        #     돈이 서랍을 잘못 들어갈 자리가 없다(실측: `argus-defs-lock` 에 이 파일이
        #     없다). 그 둘을 섞으면 남의 레인이 내 못 때문에 빨개진다.
        return ''
    text = CONFIG.read_text(encoding='utf-8')
    #   ★ `[meta]` **안의** `pass` 만 본다 — 다른 묶음에 같은 열쇠가 생길 수 있다.
    body = text.split('[meta]', 1)
    if len(body) != 2:
        raise SystemExit(f'✗ {CONFIG} 에 [meta] 가 없다')
    m = re.search(r'^pass\s*=\s*"([^"]+)"', body[1], re.M)
    if not m:
        raise SystemExit(f'✗ {CONFIG} 의 [meta] 에 pass 가 없다')
    return m.group(1)


#   제품이 쓰는 열쇠. 값을 **베껴 적지 않는다** — 읽는 자리를 하나로 둔다.
HUGINN_BASE_KEY = 'RAVEN_HUGINN_BASE'
ENV_LOCAL = ROOT / 'apps' / 'web-astryx' / '.env.local'
HEALTH_TIMEOUT_S = 2.0


def huginn_base() -> tuple[str | None, str]:
    """`(주소, 어디서 왔나)`. 못 찾으면 `(None, 까닭)`."""
    env = os.environ.get(HUGINN_BASE_KEY)
    if env:
        return env.rstrip('/'), f'환경 {HUGINN_BASE_KEY}'
    if ENV_LOCAL.exists():
        #   ⚠ 값을 **찍지 않는다** — 이 파일에는 자격이 같이 산다. 주소만 집어 온다.
        for line in ENV_LOCAL.read_text(encoding='utf-8', errors='replace').splitlines():
            k, _, v = line.partition('=')
            if k.strip() == HUGINN_BASE_KEY and v.strip():
                return v.strip().rstrip('/'), f'{ENV_LOCAL.name} 의 {HUGINN_BASE_KEY}'
    #   마지막 폴백 — 손으로 띄울 때의 포트.
    if CONFIG.exists():
        body = CONFIG.read_text(encoding='utf-8').split('[server]', 1)
        if len(body) == 2:
            m = re.search(r'^port\s*=\s*(\d+)', body[1], re.M)
            if m:
                return (f'http://127.0.0.1:{m.group(1)}',
                        'config.toml [server] port (마지막 폴백)')
    return None, '주소를 못 찾았다'


def server_build() -> tuple[dict | None, str]:
    """`(build 칸, 어디서 왔나)` — 서버가 꺼져 있으면 `(None, 까닭)`.

    ⚠ `urllib` 만 쓴다(`requests` 는 이 리포의 의존성이 아니다). 2초에 포기한다 —
      관문이 꺼진 서버를 기다려 멈추면 다음 사람이 이 자를 뺀다.
    """
    base, where = huginn_base()
    if base is None:
        return None, where
    url = f'{base}/api/health'
    try:
        with urllib.request.urlopen(url, timeout=HEALTH_TIMEOUT_S) as r:
            doc = json.loads(r.read().decode('utf-8'))
    except Exception as exc:  # noqa: BLE001
        return None, f'{url} 에 못 닿았다 ({type(exc).__name__}) — {where}'
    build = doc.get('build')
    if not isinstance(build, dict) or not build.get('pass'):
        #   ★ 닿았는데 칸이 없다 = **그 서버가 이 칸을 모르는 옛 코드**다. 그것은
        #     「못 쟀다」가 아니라 **빨강**이다 — 옛 코드가 도는 것 자체가 이 자가
        #     잡으려는 상태이고, 조용히 넘기면 5.5 가 고친 것이 무의미해진다.
        return {'stale': True}, f'{url} 이 build 칸을 안 준다 — **5.5 앞의 코드**다'
    return build, where


def tag_in(subject: str) -> str | None:
    for rx in TAGS:
        m = rx.search(subject)
        if m:
            return m.group(1)
    return None


def newest_tagged(depth: int = DEPTH) -> tuple[str, str] | None:
    """`(판, 커밋 제목)` — 가장 최근에 꼬리표가 붙은 커밋. 없으면 None."""
    r = subprocess.run(['git', '-C', str(ROOT), 'log', '--format=%h %s', f'-n{depth}'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode != 0:
        raise SystemExit(f'✗ git log 가 실패했다: {(r.stderr or "").strip()[:160]}')
    for line in (r.stdout or '').splitlines():
        got = tag_in(line.split(' ', 1)[1] if ' ' in line else line)
        if got:
            return got, line.strip()
    return None


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--plant', action='store_true',
                    help='꼬리표를 한 단 내린 척하고 재서, 이 자가 빨개지나 본다')
    ap.add_argument('--depth', type=int, default=DEPTH)
    a = ap.parse_args(argv)

    cfg = config_pass()
    if not cfg:
        print(f'· {CONFIG.relative_to(ROOT)} 가 없다 — 이 리포엔 huginn 원장이 없으므로 '
              '재는 것이 없다(건너뜀이 아니라 과녁이 0 이다).')
        return 0
    found = newest_tagged(a.depth)
    if a.plant:
        #   ★ 심기는 **파일을 안 건드린다** — 꼬리표를 한 단 내린 수를 넣어 본다.
        #     (파일을 고쳤다 되돌리는 심기는 되돌림이 실패하면 리포를 더럽힌다)
        head = ver(cfg)
        n, suffix = head[-1]
        lowered = head[:-1] + ((max(0, n - 1), suffix),)
        cfg = '.'.join(f'{num}{suf}' for num, suf in lowered)
        if cfg == config_pass():
            raise SystemExit(f'✗ 심을 수가 없다 — 꼬리표가 {cfg} 라 한 단 내릴 자리가 없다')

    if found is None:
        print(f'? 못 쟀다 — 최근 {a.depth} 커밋에 판 꼬리표가 하나도 없다. '
              f'꼬리표 꼴: `[5.3 …]` 또는 `(PASS 5.3)`. (config: {cfg})')
        return 1

    tag, line = found
    behind = ver(cfg) < ver(tag)
    if a.json:
        print('PASS_TAG_JSON ' + json.dumps(
            {'config': cfg, 'commit': tag, 'behind': behind, 'subject': line},
            ensure_ascii=False))
    else:
        print(f'config.toml [meta] pass = {cfg}')
        print(f'커밋 꼬리표            = {tag}   ← {line[:110]}')
    if behind:
        print(f'\n✗ **꼬리표가 뒤에 있다** — 일하는 판은 {tag} 인데 `config.toml` 은 {cfg} 다.\n'
              f'  이대로 모델을 부르면 이 판의 돈이 **{cfg} 서랍에** 들어가고, 원장은\n'
              f'  사후에 못 고친다(append-only). `huginn-server/config.toml` 의\n'
              f'  `[meta] pass` 를 **{tag} 로** 올려라 — 그 커밋 하나로.')
        return 0 if a.plant else 1
    if a.plant:
        print('\n✗ 심었는데 조용하다 — 이 자가 눈멀었다')
        return 1

    #   ── 셋째 과녁: **도는 서버** ─────────────────────────────────────────
    build, where = server_build()
    if build is None:
        #   꺼져 있다 ⇒ 위험이 없다. 그래도 **「못 쟀다」라 적는다**(초록이 아니다).
        print(f'? 도는 서버의 꼬리표는 **못 쟀다** — {where}')
        print(f'  (서버가 꺼져 있으면 다음에 뜰 때 {cfg} 를 들고 뜬다 — 위험이 없다)')
        print(f'\n✓ 파일 꼬리표가 뒤에 있지 않다 ({cfg} ≥ {tag}) · 서버는 못 쟀다')
        return 0
    if build.get('stale'):
        print(f'\n✗ **도는 서버가 5.5 앞의 코드다** — {where}')
        print('  `build` 칸이 없으므로 그 프로세스가 무슨 꼬리표를 쓰는지 알 수 없고,')
        print('  알 수 없는 꼬리표로 모델을 부르면 돈이 어느 서랍에 가는지 모른다.')
        print('  ⇒ 예약 작업으로 **재기동**하라: '
              'Stop-ScheduledTask/Start-ScheduledTask -TaskName Raven-huginn')
        return 1
    srv = str(build.get('pass'))
    print(f'도는 서버 꼬리표        = {srv}   ← {where}')
    print(f'  그 프로세스의 커밋     = {build.get("commit")} · 기동 {build.get("startedAt")}')
    if srv != cfg:
        print(f'\n✗ **도는 서버가 다른 꼬리표를 쓴다** — 파일은 {cfg} 인데 서버는 {srv} 다.')
        print('  `CFG` 는 import 때 한 번 읽힌다 ⇒ `config.toml` 을 고쳐도 **도는 서버는**')
        print('  **모른다.** 이대로 라이브를 돌리면 돈이 서버의 서랍으로 가고 원장은')
        print(f'  사후에 못 고친다(실측 2026-11-30: 08:19 에 뜬 서버가 5.3 내내 5.2 를 썼다).')
        print('  ⇒ **재기동**하라: Stop-ScheduledTask/Start-ScheduledTask '
              '-TaskName Raven-huginn')
        return 0 if a.plant else 1
    print(f'\n✓ 꼬리표가 뒤에 있지 않다 ({cfg} ≥ {tag}) · 도는 서버도 {srv} 다')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
