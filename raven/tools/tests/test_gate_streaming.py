# -*- coding: utf-8 -*-
"""관문이 **돌면서 읽히나** · 대사 탐침이 **감시되는 나무 밖인가** [5.5 S4].

    python -m pytest tools/tests -q

★★★ **왜 생겼나 (5.4 실측).** 둘 다 「검사를 못 돌렸다」와 「검사가 통과했다」를 섞는
  자리였다:
    · `tools/gate.py` 가 `capture_output=True` 로 **끝까지 모았다가** 한 번에 찍었다 ⇒
      브라우저 검사 셋이 10분을 넘기면 로그가 **끝까지 비어 있고**, 한도에 걸려 죽으면
      **어디까지 갔는지도** 안 남는다. 5.4 는 관문을 **조각으로** 돌렸고(네 토막)
      그것은 「관문을 한 번 돌렸다」가 아니다.
    · `check_registry_parity.py` 가 탐침을 `apps/web/lib/_parity_probe.test.ts` 로
      **감시되는 나무 안에** 쓰고 지웠다 ⇒ 그 사이에 `pnpm test` 가 돌면 그 파일을
      집어 들고 곧 사라져 **한 문항이 깨진다**(5.4 에서 106 중 1 실패). 코드와 무관한
      경합이라 다음 사람이 엉뚱한 자리를 뒤진다.

⚠ 망·DB·브라우저를 안 탄다. 관문을 **돌리지 않는다** — 글자와 작은 자식 하나만 본다.
"""

from __future__ import annotations



import pathlib
import subprocess
import sys

import pytest

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parent.parent.parent
sys.path.insert(0, str(ROOT / 'tools'))

import gate  # noqa: E402

WEB = ROOT / 'apps' / 'web'


@pytest.fixture(autouse=True)
def _isolate_gate_logs(tmp_path, monkeypatch):
    """★★★ **제 로그를 관문의 로그와 섞지 않는다** [5.5 실측].

    첫 판은 `gate.run` 을 그대로 불렀고, 그 자는 `diag/gate/_summary.log` 에 줄을
    **덧붙인다** ⇒ 관문이 `tools/tests pytest` 를 돌리는 동안 이 시험의 자식들이
    그 모음 파일에 `GATE_CHECK tick-probe rc=3` 을 적었다. 사람이 그 파일을 읽고
    **관문이 빨갰다**고 읽을 수 있다 — 그 파일의 유일한 쓸모가 「무엇이 돌았나」인데
    거기에 시험의 줄이 끼면 그 쓸모가 사라진다.
    ⇒ 시험은 **제 폴더**로 보낸다. `monkeypatch` 라 끝나면 저절로 되돌아간다.
    """
    monkeypatch.setattr(gate, 'GATE_LOG', tmp_path / 'gate')


# ══ ① 관문 — 검사마다 제 파일에 **흘려** 적는다 ═════════════════════════════
def test_run_streams_to_its_own_file_and_leaves_a_summary_line(tmp_path):
    """★★★ 자식이 **아직 돌고 있을 때** 그 파일이 자라는가 — 그게 전부다.

    모아서 한 번에 쓰면 이 못이 빨개진다(파일이 끝까지 비어 있다).
    """
    #   1초 동안 한 줄씩 찍는 자식 — 중간에 파일을 보려면 흘려 적어야 한다.
    script = tmp_path / 'tick.py'
    script.write_text(
        'import sys, time\n'
        'for i in range(6):\n'
        "    print('tick', i, flush=True)\n"
        '    time.sleep(0.25)\n'
        'sys.exit(3)\n', encoding='utf-8', newline='\n')

    rc, out = gate.run([sys.executable, str(script)], name='tick-probe')
    assert rc == 3, '자식의 종료코드가 그대로 와야 한다'
    log = gate.GATE_LOG / 'tick-probe.log'
    assert log.exists(), log
    body = log.read_text(encoding='utf-8', errors='replace')
    assert 'tick 0' in body and 'tick 5' in body, body[:300]
    #   ★ 기계가 읽는 요약 한 줄 — 꼴을 못으로 박는다.
    assert 'GATE_CHECK tick-probe rc=3' in body, body[-300:]
    #   모음 파일에도 같은 줄
    summary = (gate.GATE_LOG / '_summary.log').read_text(encoding='utf-8')
    assert 'GATE_CHECK tick-probe rc=3' in summary, summary[-300:]
    #   돌아온 글자도 **여전히 준다**(`_verify_plan` 이 그것을 읽는다)
    assert 'tick 3' in out


def test_run_writes_while_the_child_is_still_alive(tmp_path):
    """★★★ **흘려 적는지**를 직접 센다 — 자식이 사는 동안 파일이 자라나."""
    script = tmp_path / 'slow.py'
    script.write_text(
        'import time\n'
        "print('first', flush=True)\n"
        'time.sleep(3)\n'
        "print('last', flush=True)\n", encoding='utf-8', newline='\n')
    log = gate.GATE_LOG / 'slow-probe.log'
    log.unlink(missing_ok=True)

    import threading
    t = threading.Thread(target=gate.run,
                         args=([sys.executable, str(script)],),
                         kwargs={'name': 'slow-probe'}, daemon=True)
    t.start()
    seen = False
    import time as _t
    for _ in range(40):           # 최대 4초
        _t.sleep(0.1)
        if log.exists() and 'first' in log.read_text(encoding='utf-8',
                                                     errors='replace'):
            seen = True
            break
    assert seen, '자식이 사는 동안 `first` 가 파일에 안 보였다 — 모아서 쓰고 있다'
    assert 'last' not in log.read_text(encoding='utf-8', errors='replace'), (
        '자식이 아직 안 끝났는데 마지막 줄이 보인다 — 못이 뜻을 잃었다')
    t.join(timeout=20)


def test_every_check_gets_a_name_so_every_log_is_findable():
    """검사 이름이 **파일 이름이 된다** — 겹치면 하나가 덮인다."""
    names = [c[0] for c in gate.CHECKS]
    slugs = [gate._slug(n) for n in names]
    assert len(set(slugs)) == len(slugs), [s for s in slugs if slugs.count(s) > 1]
    assert all(slugs), names


def test_python_children_run_unbuffered():
    """`-u` 가 없으면 파이썬 자식이 **끝에 한꺼번에** 쓴다 ⇒ 흘려 적기가 뜻을 잃는다."""
    src = (ROOT / 'tools' / 'gate.py').read_text(encoding='utf-8')
    assert "'-u'" in src and 'cmd.insert(1' in src, src[:200]


# ══ ② 대사 탐침 — 감시되는 나무 **밖**이다 ══════════════════════════════════
def test_the_parity_probe_is_written_outside_the_repo():
    src = (ROOT / 'tools' / 'check_registry_parity.py').read_text(encoding='utf-8')
    assert 'tempfile.mkdtemp' in src, '탐침이 아직 리포 안에 쓰인다'
    #   앞 판의 **경로를 짓는 코드**가 남아 있으면 안 된다.
    #   ⚠ 이름이 글에 나오는 것은 **괜찮다** — 그 파일 머리말이 「왜 옮겼나」를 적고
    #     있고, 그 글이 다음 사람의 자료다. 첫 판은 이 줄을 「이름이 어디에도 없다」로
    #     적었다가 **내 설명문에** 걸렸다(검사가 제 까닭을 금지한 꼴).
    #     ⇒ 과녁은 **짓는 자리**다: `WEB / 'lib' / …` 꼴과 `t = ` 가 가리키는 폴더.
    assert "'lib' / '_parity_probe.test.ts'" not in src, src[:200]
    code = [ln for ln in src.splitlines()
            if not ln.lstrip().startswith('#') and 'tmp /' in ln]
    assert code, '탐침 경로를 짓는 줄을 못 찾았다'
    assert all('tmp /' in ln for ln in code), code
    #   `WEB / ... .test.ts` 로 테스트 파일을 앱 안에 쓰는 줄이 **없다**
    assert not [ln for ln in src.splitlines()
                if 'WEB /' in ln and '.test.ts' in ln], '앱 안에 테스트 파일을 쓴다'


def test_the_parity_config_is_committed_and_not_a_test_file():
    """★ config 가 **앱 안**이어야 한다(밖에서는 vite 가 `vitest` 를 못 찾는다) —
    그리고 이름이 `*.test.ts` 가 **아니어야** `pnpm test` 가 못 집는다."""
    cfg = WEB / 'vitest.parity.config.mts'
    assert cfg.exists(), cfg
    assert not cfg.name.endswith('.test.ts'), cfg.name
    body = cfg.read_text(encoding='utf-8')
    #   별칭을 베끼지 않고 **앱 config 를 들여온다**
    assert "from './vitest.config'" in body, body[:300]
    #   탐침 경로가 없으면 **터진다**(0 파일의 대사는 늘 통과다)
    assert 'ARGUS_PARITY_PROBE' in body and 'throw new Error' in body


def test_the_probe_path_cannot_match_the_apps_include_globs():
    """★★★ 임시 폴더가 `include` 글롭에 **걸릴 수 없나** — 그게 경합의 뿌리였다."""
    cfg = (WEB / 'vitest.config.ts').read_text(encoding='utf-8')
    #   앱의 include 는 전부 **상대 글롭**이다 ⇒ 리포 밖 절대 경로는 안 걸린다.
    assert "include: ['guards/**/*.test.ts', 'lib/**/*.test.ts'" in cfg, cfg[:400]
    import tempfile
    probe = pathlib.Path(tempfile.gettempdir()).resolve()
    assert ROOT.resolve() not in probe.parents and probe != ROOT.resolve(), (
        f'임시 폴더가 리포 안이다: {probe}')


def test_the_parity_check_still_passes_and_leaves_nothing_behind():
    """돌려 본다 — 초록이고, **리포에 새 파일이 0** 인가."""
    before = {p for p in WEB.rglob('*parity*')}
    r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'check_registry_parity.py')],
                       cwd=str(ROOT), capture_output=True, text=True,
                       encoding='utf-8', errors='replace', timeout=600)
    assert r.returncode == 0, (r.stdout or '')[-800:]
    assert '같은 답' in (r.stdout or ''), (r.stdout or '')[-400:]
    after = {p for p in WEB.rglob('*parity*')}
    assert after == before, sorted(str(p) for p in after - before)
    #   탐침 이름의 파일이 **어디에도** 안 남았다
    assert not list(WEB.rglob('_parity_probe.test.ts'))
    assert not list(WEB.rglob('_parity_ts.json'))
