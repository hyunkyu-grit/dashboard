# -*- coding: utf-8 -*-
"""가드의 경로 판독기(`readonly_hit`)를 못으로 박는다.

까닭: 7d62eff4 가 그 판독기를 고쳤는데 **가드에는 시험이 하나도 없었다**. 고친 구멍 둘은
전부 글자 맞추기의 빈틈이라 다음에 또 샌다 ⇒ 그 둘을 포함한 여덟 경우를 여기 적는다.
`apps/web-astryx` 가 `apps/web` 로 **안** 읽히는 것도 같이 본다(그것이 깨지면 재건을 못 쓴다).
"""
from __future__ import annotations

import importlib.util
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    'raven_scope', ROOT / '.claude' / 'hooks' / 'raven_scope.py')
assert _spec and _spec.loader
raven_scope = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(raven_scope)

#   (글자, 막아야 하나) — 막아야 하면 True.
CASES = [
    ('cp tmp apps/web', True),            # 샌 구멍 ⒜ — 꼬리 빗금이 없다
    ('cd apps/web && ls', True),          # 샌 구멍 ⒜ — 들어가서 고치는 길
    ('sed -i s/x/y/ apps/web/lib/../app/page.tsx', True),   # 샌 구멍 ⒝ — lib 를 지나 밖으로
    ('apps/web/components/Shell.tsx', True),
    ('tee landing/index.html', True),
    ('apps/web/lib/home.ts', False),      # 공유 자료 층 — 조건부로 열렸다
    ('apps/web/lib', False),
    ('apps/web-astryx/app/page.tsx', False),   # 재건 — `apps/web` 로 읽히면 안 된다
]


def test_readonly_hit():
    bad = []
    for text, blocked in CASES:
        hit = raven_scope.readonly_hit(text)
        if bool(hit) != blocked:
            bad.append((text, blocked, hit))
    assert not bad, bad


#   ── 셸 가지 — 오너가 2026-12-09 에 고치라 한 과잉 차단 둘 ───────────────────────
#   ⚠ 둘 다 **막던 것을 안 막게** 하는 고침이라, 시험은 「안 막는다」와 「그래도 막는다」를
#     **같이** 들어야 한다. 한쪽만 들면 가드를 통째로 꺼도 초록이 된다.
SHELL_CASES = [
    #   ⒜ 낱말 경계 — `'dd '` 가 `git add ` 안에 들어 있어 막혔다.
    ('git add apps/web/components/Shell.tsx', False),
    ('git stage apps/web/components/Shell.tsx', False),
    #   ⒝ 오너가 연 파일은 셸에서도 집을 수 있다(앞 판은 경로 가지에서만 열렸다).
    ('git stage apps/web/vitest.config.ts', False),
    ('sed -i s/5000/15000/ apps/web/vitest.config.ts', False),
    #   ★ 그래도 막혀야 하는 것들 — 고침이 가드를 넓게 열지 않았나.
    ('echo x > apps/web/components/Shell.tsx', True),
    ('rm apps/web/components/Shell.tsx', True),
    ('cp tmp apps/web/components/Shell.tsx', True),
    ('sed -i s/x/y/ apps/web/app/page.tsx', True),
    ('rm landing/index.html', True),
    #   ★ 연 파일 **옆**은 여전히 닫혀 있다 — 디렉터리를 연 것이 아니다.
    ('sed -i s/x/y/ apps/web/vitest.workspace.ts', True),
]


def test_shell_blocked():
    bad = []
    for text, blocked in SHELL_CASES:
        hit = raven_scope.shell_blocked(text)
        if bool(hit) != blocked:
            bad.append((text, blocked, hit))
    assert not bad, bad


#   ── 스크립트 가지 — 오너가 2026-12-09 에 고치라 한 거짓 양성 둘 ─────────────────
#   ★★★ 여기도 **양쪽을 같이** 든다. 「안 막는다」만 들면 `script_leak` 을 `return None`
#     으로 비워도 초록이 되고, 그러면 2026-12-08 에 실제로 샌 구멍이 **도로 열린다**.
import textwrap  # noqa: E402


def _write(tmp_path, name: str, body: str) -> str:
    p = tmp_path / name
    p.write_text(textwrap.dedent(body), encoding='utf-8')
    return str(p)


def test_script_leak_allows_owner_opened_file():
    """⒜ `ALLOW_FILES` 의 자를 `git add` 하는 것이 막히면 안 된다.

    실측 2026-12-09: `tools/raven_check.py` 는 오너가 **쓰기로 연** 파일인데, 그 안에
    `apps/web`(vitest 를 거기서 돌린다)과 `write_text`(보고서를 적는다)가 있다는 이유로
    `git add` 가 rc 2 였다. 열어 준 파일은 **부를 수도** 있어야 한다.
    """
    assert raven_scope.script_leak('git add tools/raven_check.py') is None
    assert raven_scope.script_leak('python tools/raven_check.py --list') is None


def test_script_leak_allows_sanctioned_script():
    """⒝ `ALLOW_SCRIPTS` 의 자(`clean_caches.py`)를 돌리는 것이 막히면 안 된다."""
    assert raven_scope.script_leak('python tools/clean_caches.py') is None
    assert raven_scope.script_leak('python tools/clean_caches.py --apply') is None


def test_script_leak_ignores_paths_only_in_prose(tmp_path):
    """⒞ 주석·문서문자열에만 있는 경로는 **쓰기 과녁이 아니다**."""
    f = _write(tmp_path, 'prose.py', '''
        """이 자는 apps/web/public/data 를 **안 건드린다**."""
        #   apps/web/components 는 읽기 전용이다.
        import pathlib
        pathlib.Path('raven/out.json').write_text('{}')
    ''')
    assert raven_scope.script_leak(f'python {f}') is None


def test_script_leak_ignores_guard_constants(tmp_path):
    """⒞-2 「막는 목록」 상수에 적힌 경로도 과녁이 아니다 — 지키려고 적은 것이다."""
    f = _write(tmp_path, 'guard.py', '''
        import shutil
        PROTECTED = ('apps/web/public/data',)
        shutil.rmtree('raven/_tmp')
    ''')
    assert raven_scope.script_leak(f'python {f}') is None


#   ★★★ 여기부터는 **여전히 막혀야 한다**. 위 셋이 가드를 끄지 않았나를 묻는다.
def test_script_leak_still_blocks_real_python_write(tmp_path):
    """살아 있는 코드가 읽기 전용 자리에 **쓰면** 막는다 — 2026-12-08 에 샌 그 모양."""
    f = _write(tmp_path, 'leak.py', '''
        import pathlib
        p = pathlib.Path('apps/web/components/Shell.tsx')
        p.write_text('x')
    ''')
    assert raven_scope.script_leak(f'python {f}') is not None


#   ★★★ **토막을 걸치는 쓰기 표시** — 2026-12-09 보안 검토가 잡은 그 구멍.
#     `code_only()` 가 토막을 줄바꿈으로 이어 붙이는 바람에 `shutil.` · `os.remove` ·
#     `.write(` · `rename(` · `replace(` 다섯이 **사라졌고**,
#     `shutil.rmtree('apps/web/components')` 가 **안 막혔다**(실측).
#     ⚠ 앞 판의 시험이 이것을 놓친 까닭: `write_text` 는 **한 토막**이라 살아남았다.
#       ⇒ 시험은 **깨지는 꼴**을 골라 들어야 한다.
SPANNING_WRITES = [
    "import shutil\nshutil.rmtree('apps/web/components')",
    "import shutil\nshutil.copy('x', 'apps/web/components/Shell.tsx')",
    "import os\nos.remove('apps/web/components/Shell.tsx')",
    "open('apps/web/components/Shell.tsx', 'x').write('y')",
    "import os\nos.rename('a', 'apps/web/components/Shell.tsx')",
    "import pathlib\npathlib.Path('a').replace('apps/web/components/Shell.tsx')",
]


def test_script_leak_blocks_writes_whose_marker_spans_tokens(tmp_path):
    bad = []
    for i, body in enumerate(SPANNING_WRITES):
        f = tmp_path / f'span{i}.py'
        f.write_text(body, encoding='utf-8')
        if raven_scope.script_leak(f'python {f}') is None:
            bad.append(body)
    assert not bad, bad


def test_script_leak_still_blocks_write_next_to_opened_file(tmp_path):
    """연 **파일** 옆은 안 열렸다 — `vitest.config.ts` 를 열었다고 그 폴더가 열리지 않는다."""
    f = _write(tmp_path, 'leak2.py', '''
        import pathlib
        pathlib.Path('apps/web/vitest.workspace.ts').write_text('x')
    ''')
    assert raven_scope.script_leak(f'python {f}') is not None


def test_shell_write_into_protected_still_blocked():
    """셸로 쓰는 길은 고침과 **무관하게** 그대로 막힌다."""
    for cmd in ('echo x > apps/web/components/Shell.tsx',
                'rm -rf apps/web/app',
                'cp tmp apps/web/public/data/fx_bbg.json',
                'sed -i s/a/b/ landing/index.html'):
        assert raven_scope.shell_blocked(cmd), cmd


if __name__ == '__main__':
    test_readonly_hit()
    test_shell_blocked()
    print(f'ok — {len(CASES)} + {len(SHELL_CASES)} cases')
