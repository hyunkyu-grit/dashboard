# -*- coding: utf-8 -*-
"""재는 도구가 **공용 포트를 기본값으로** 들고 있나 — 들고 있으면 남의 트리를 채점한다.

왜 이 자가 있나 (실측 2026-11-30, 하룻밤에 **두 번**)
────────────────────────────────────────────────────────────────────────────────
워크트리에서 도구를 손으로 부르면 `--base` 가 비고, 기본값이 `:3179`(본 체크아웃)이면
**제 코드가 아니라 남의 코드를 재고 초록을 돌려준다.** 그 초록은 통과도 실패도 아니다.

  ① `apps/web-astryx/tools/check_flow_hscroll.py` — 내가 FLOW 래칫을 채우려고 불렀다.
  ② `apps/web-astryx/tools/check_cal_tabs.py` — CALENDAR 일꾼이 불렀고, 자가
     `cal.bok.price 1872x486` 이라 답했다. **그 트리의 그 판은 980 이고 판이 다섯이다.**
     한 자리도 안 맞는 수를 받고도 초록이었다 — 둘은 서로 다른 서버였다.

★★★ **S2a 가 이 결함을 알고도 절반만 고쳤다.** `tools/target.py` 머리말이 그날 「도구
  27개가 기본값으로 공용 포트를 든다」라 적어 뒀는데, 고친 것은 **관문이 부르는 길**
  뿐이었다(`shots1920.py` · `apps/web/measure/base.py` · `gate.py` 의 `--base` 제거).
  관문은 제 주소를 넘기니 안전해졌고, **손으로 부르는 쪽은 그대로 남았다.**
  ⇒ 남은 쪽이 바로 사람이 쓰는 쪽이다. 그래서 그날 두 번 밟혔다.

★ 「27개」는 **글로 적힌 수**였고 아무도 세지 않았다. 이 자가 센다.

무엇을 보나
────────────────────────────────────────────────────────────────────────────────
`argparse` 기본값 · 모듈 전역 `BASE = …` · `os.environ.get(…, '…:3179')` 의 **대체값**
안에 `target.BANNED` 의 포트가 박혀 있으면 실패다. 소스만 읽으므로 서버가 필요 없다.

★ 어기는 자리가 **둘로 갈린다** — 과녁이 다른 앱이기 때문이다.
  ⒜ **web-astryx 를 재는 자**(`:3179` 기본값) — 워크트리마다 제 포트가 있으므로
     **전부 변환한다.** 열다섯 자리.
  ⒝ **레거시 `apps/web` 을 재는 자**(`:3177` 기본값) — 그 앱은 **얼어붙었고 본
     체크아웃에서만** 돈다. 여기에 `resolve_base` 를 끼우면 워크트리의
     **web-astryx 포트**를 받아 **다른 앱을 재게 된다** ⇒ 「변환하라」가 **틀린 조언**이다.
     그 자리는 ① 레거시를 아는 해결(`measure/base.py` 가 그렇게 한다 — 레거시 포트
     검사를 `require_target` **앞에** 둔다) 또는 ② `port-default-ok:` + 까닭.
     일곱 자리.

★★★ **맞게 잡고 틀리게 일러 주는 자는 안 잡는 자보다 나쁘다** — 다음 사람이 엉뚱한
  수리를 하고 결함은 살아남는다. 그래서 머리글과 조언을 과녁별로 가른다.
  (같은 실수를 이 밤에 `check_dyn_style` 에서 한 번 했다.)

고치는 법 (한 자리 · 세 줄) — ⒜ 의 경우
────────────────────────────────────────────────────────────────────────────────
    ap.add_argument('--base', default=None)          # 기본값을 **비운다**
    a.base = target.resolve_base(a.base)             # 손 → 환경 → 이 워크트리의 한 수
    target.require_target(a.base, who='<이 자의 이름>')   # 재기 **전에** 서버와 대사한다

`resolve_base` 가 환경변수도 먼저 보므로 `CAL_BASE` 같은 기존 길은 **안 끊긴다**
(`env_names=` 로 그 이름을 넘기면 된다).

⚠ **관문에 아직 안 물렸다.** 지금 어기는 자리가 **스물둘**(astryx 15 · 레거시 7)이고,
  첫날부터 빨간 검사는 아무도
  안 읽는다 — 이 리포가 `check_label_rule` 에서 같은 판단을 했다(글자 103개를 옮기기
  전에는 일부러 안 물렸다). 변환이 끝나는 커밋에서 `gate.py` 에 넣는다.
"""
from __future__ import annotations

import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import target  # noqa: E402

ROOT = HERE.parent
#   재는 도구가 사는 자리들. `tools/` 자신도 본다(`target.py` 는 스스로를 뺀다).
DIRS = (
    ROOT / 'tools',
    ROOT / 'apps' / 'web-astryx' / 'tools',
    ROOT / 'apps' / 'web' / 'measure',
)
#   제 설명으로 포트를 적는 자들 — 이 자와 포트를 정하는 자. 글이 코드로 읽히면 안 된다.
SKIP = {'target.py', 'check_port_default.py', 'audit_name.py', 'worktree_bootstrap.py',
        'devstart.py'}
ALLOW = 'port-default-ok:'

PORTS = '|'.join(str(p) for p in sorted(target.BANNED))
#   `default='…:3179'` · `BASE = '…:3179'` · `os.environ.get('X', '…:3179')`
HARD = re.compile(r'''(?x)
    (?P<q>["'])              # 여는 따옴표
    [^"']*                   # scheme·host
    : (?P<port> ''' + PORTS + r''' )
    \b [^"']*
    (?P=q)
''')


def offenders(path: pathlib.Path) -> list[tuple[int, str, str]]:
    """(줄번호, 포트, 그 줄) — 주석은 세지 않는다."""
    out: list[tuple[int, str, str]] = []
    for n, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        code = line.split('#', 1)[0]
        if ALLOW in line or not code.strip():
            continue
        #   ★ 「기본값으로 들고 있나」만 본다 — 쓰라고 적힌 예시(`--base http://…:3179`)는
        #     주석이라 위에서 이미 빠졌고, 여기서는 **값을 정하는 자리**만 센다.
        if not re.search(r'default\s*=|BASE\s*=|environ\.get\(|getenv\(', code):
            continue
        m = HARD.search(code)
        if m:
            out.append((n, m.group('port'), code.strip()[:96]))
    return out


def scan() -> list[tuple[pathlib.Path, int, str, str]]:
    bad: list[tuple[pathlib.Path, int, str, str]] = []
    for d in DIRS:
        if not d.is_dir():
            continue
        for p in sorted(d.rglob('*.py')):
            if p.name in SKIP or '__pycache__' in p.parts:
                continue
            for n, port, line in offenders(p):
                bad.append((p, n, port, line))
    return bad


def main(argv: list[str]) -> int:
    if '--plant' in argv:
        #   초록은 아무것도 증명하지 않는다. 심은 줄에 우나?
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            f = pathlib.Path(td) / 'check_planted.py'
            f.write_text(
                "ap.add_argument('--base', default='http://127.0.0.1:3179')\n"
                "SAFE = 'http://127.0.0.1:3852'\n"
                "#   default='http://127.0.0.1:3179' 는 주석이라 안 세야 한다\n",
                encoding='utf-8')
            hits = offenders(f)
            print('심기 — 기본값에 `:3179` 를 넣었다:', '✓ 잡았다' if len(hits) == 1 else '✗ 못 잡았다')
            print('  (워크트리 포트 `:3852` 와 주석 속 같은 글자는 안 셌다:',
                  '✓' if len(hits) == 1 and hits[0][0] == 1 else '✗', ')')
            return 0 if len(hits) == 1 and hits[0][0] == 1 else 1

    bad = scan()
    if bad:
        #   ★ 과녁이 다른 앱이면 수리도 다르다 — 섞어 찍으면 일곱 자리가 틀린 조언을 받는다.
        astryx = [b for b in bad if b[2] != '3177']
        legacy = [b for b in bad if b[2] == '3177']

        def show(rows):
            for p, n, port, line in rows:
                print(f'    {p.relative_to(ROOT).as_posix()}:{n}  :{port}  {line}')

        if astryx:
            print('✗ **web-astryx 를 재는 자**가 공용 `:3179` 를 기본값으로 든다 — '
                  '워크트리에서 부르면 **본 체크아웃을 채점한다**')
            show(astryx)
            print(f'  어기는 자리 {len(astryx)}개')
            print('  ⇒ 기본값을 `None` 으로 비우고 `target.resolve_base` + '
                  '`target.require_target` (머리말 ⒜).')
        if legacy:
            print('✗ **레거시 `apps/web` 을 재는 자**가 `:3177` 을 기본값으로 든다')
            show(legacy)
            print(f'  어기는 자리 {len(legacy)}개')
            print('  ⚠ 여기에 `resolve_base` 를 **그냥 끼우지 마라** — 워크트리의 '
                  'web-astryx 포트를 받아 **다른 앱을 잰다**.')
            print('  ⇒ 레거시를 아는 해결(`apps/web/measure/base.py` 를 본다) 또는 '
                  '`port-default-ok: <까닭>` (머리말 ⒝).')
        print('  정말 필요하면 그 줄에 `port-default-ok: <까닭>` 을 적는다.')
        return 1
    print('✓ 재는 도구의 기본 포트 — `:3179` 0 · `:3177` 0')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
