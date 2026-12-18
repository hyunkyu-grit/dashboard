# -*- coding: utf-8 -*-
"""**공개 사이트와 게이트 과녁의 빌드는 「지울 것」에 설 수 없다**는 못. [OWNER 2026-12-02]

    python -m pytest tools/tests -q

왜 생겼나 (실측 2026-12-02, 그리고 **두 번째**다). `serving_paths()` 는 「서빙 중인가」를
**귀를 연 소켓 임자의 명령줄**로 센다. 그런데 **예약작업이 띄운 서버는 명령줄에 경로가
한 글자도 없다**(실측 pid 19736) ⇒ 건조실행이 이렇게 찍고 있었다:

    지울 것   0.29 GB  …\\argus-serve-tunnel\\apps\\web-astryx\\.next   ← 공개 Funnel (:3900)
    지울 것   2.00 GB  …\\argus-muninn-l2\\apps\\web-astryx\\.next      ← 게이트 과녁 (:3852)

지우면 공개 URL 은 다시 지을 때까지 죽고, 그 고장도 **원인을 안 말한다**. 2026-11-30 의
「캐시 때문에 C: 가 0 GB」가 이 자를 낳았는데, 그때 짠 판정이 **시험 불가능한 자리**
(`main()` 안)에 있어서 이 결함이 살아남았다 ⇒ 판정을 `keep_reason()` 순수 함수로 모으고
여기서 센다.

디스크를 **재지 않는다** — 크기 셈(`size_of`)을 안 부르므로 빠르고, 트리가 비어 있어도 선다.
"""

from __future__ import annotations

import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import clean_caches as C  # noqa: E402

ARGUS = HERE.parent.parent.parent
APPS = ARGUS.parent


def _reason_for(tree_name: str) -> str | None:
    """그 트리의 `apps/web-astryx/.next` 를 지울 까닭이 막혔나 — 실제 해석기로 묻는다."""
    tree = APPS / tree_name
    d = tree / 'apps' / 'web-astryx' / '.next'
    live = {(C.main_checkout() / rel).resolve() for rel in C.LIVE}
    #   명령줄은 **빈 목록**으로 준다 — 예약작업이 띄운 서버의 실제 모습이다.
    #   그 상태에서도 막혀야 한다는 것이 이 시험의 전부다.
    return C.keep_reason(d, tree, live, [], C.pinned_trees())


# ── ★ 오너가 요구한 그 못 ────────────────────────────────────────────────────

def test_public_tunnel_build_is_never_listed_for_deletion():
    """공개 Funnel(:3900)의 빌드 — 명령줄이 비어 있어도 막혀야 한다."""
    why = _reason_for('argus-serve-tunnel')
    assert why is not None, '공개 사이트의 .next 가 「지울 것」에 섰다'
    assert 'Funnel' in why


def test_gate_target_build_is_never_listed_for_deletion():
    """게이트 과녁(:3852) — 귀를 안 열고 있어도 관문이 그 빌드를 쓴다.

    ⚠ 그 트리가 **디스크에 없으면** 지킬 `.next` 도 없다. 2026-12-18 에 격리와 함께
      지웠다(:3852 리스너 0). 돌아오면 이 못은 다시 요구한다.
    """
    if not (APPS / 'argus-muninn-l2').exists():
        pytest.skip('02_apps/argus-muninn-l2 가 없다 — 2026-12-18 에 지웠다')
    why = _reason_for('argus-muninn-l2')
    assert why is not None, '게이트 과녁의 .next 가 「지울 것」에 섰다'
    assert '과녁' in why


def test_the_pin_does_not_depend_on_a_command_line():
    """★ 뿌리를 못으로 박는다 — 명령줄이 **비어도** 두 트리가 다 막힌다.

    옛 판은 명령줄에만 기댔고, 예약작업은 명령줄에 경로를 안 남긴다. 그 의존이
    되살아나면 여기가 빨개진다.
    """
    for name in ('argus-serve-tunnel', 'argus-muninn-l2'):
        if not (APPS / name).exists():
            continue        # 없는 트리는 지킬 `.next` 가 없다 (위 못의 까닭과 같다)
        assert _reason_for(name) is not None, name
    #   적어도 하나는 **실제로** 재야 한다 — 전부 없으면 이 못이 공허해진다.
    assert (APPS / 'argus-serve-tunnel').exists(), '공개 Funnel 의 워크트리가 없다'


def test_pinned_trees_resolves_the_tunnel_without_a_name():
    """터널은 **이름이 아니라** 지금 참인 것으로 짚는다 — 가지이거나 예약작업의 폴더다.

    ★★★ 왜 둘인가 [실측 2026-12-18]. 2026-12-17 밤에 그 워크트리를 내보낼 커밋으로
      옮기면서 **분리된 HEAD** 가 됐고, 그 순간 가지로는 못 찾아 공개 Funnel 의
      `.next` 가 「지울 것」에 섰다. 그래서 예약작업이 도는 폴더를 같이 묻는다.
    ⚠ 어느 한쪽이라도 참이면 통과다. 둘 다 거짓이면 **빨개져야 한다** — 그것이 이
      시험의 전부이고, 이름(`argus-serve-tunnel`)으로 짚는 길은 여전히 막아 둔다.
    """
    assert 'serve/tunnel' in C.LIVE_BRANCHES
    assert 'Raven-tunnel-web' in C.LIVE_TASKS
    pinned = C.pinned_trees()
    hit = [w for w, why in pinned.items() if 'Funnel' in why]
    assert hit, '공개 Funnel 의 워크트리를 못 찾았다'
    assert len(hit) == 1
    why = pinned[hit[0]]
    assert ('serve/tunnel' in why) or ('Raven-tunnel-web' in why), why
    #   이름으로 짚지 않았음을 못 박는다 — 트리 이름은 까닭에 안 들어간다.
    assert hit[0].name not in why, f'이름으로 짚었다: {why}'


def test_the_task_route_reads_the_real_task():
    """예약작업 경로가 **진짜 작업 정의**에서 나온다 — 박아 둔 글자가 아니다.

    ⚠ 작업이 없는 PC 에서는 `None` 이고, 그때는 가지가 유일한 못이다. 그 경우도
      조용히 지나가야지 터지면 안 된다(새 클론과 CI 가 그 경우다).
    """
    cwd = C.tree_from_task('Raven-tunnel-web')
    if cwd is None:
        import pytest
        pytest.skip('이 PC 에 Raven-tunnel-web 작업이 없다 — 가지만으로 짚는다')
    assert cwd.exists(), cwd
    #   그 폴더를 품는 워크트리가 핀에 들어 있어야 한다.
    trees = [w for w, _ in C.worktrees_with_branch() if w == cwd or w in cwd.parents]
    assert trees, f'그 폴더를 품는 워크트리가 없다: {cwd}'
    assert trees[0] in C.pinned_trees()

def test_gate_target_is_pinned_by_name_because_it_is_detached():
    """게이트 과녁은 **detached HEAD** 라 가지가 없다 ⇒ 이름으로 짚는 수밖에 없다."""
    assert 'argus-muninn-l2' in C.LIVE_TREE_NAMES
    branches = {t.name: b for t, b in C.worktrees_with_branch()}
    if 'argus-muninn-l2' in branches:
        assert branches['argus-muninn-l2'] == '', branches['argus-muninn-l2']


# ── 가드가 제 일만 하는지 ────────────────────────────────────────────────────

def test_an_ordinary_lane_worktree_is_still_collectable():
    """아무 레인 트리의 캐시는 **여전히 걷힌다** — 가드가 전부를 묶어 버리면 쓸모가 없다."""
    tree = APPS / 'argus-some-finished-lane'
    d = tree / 'apps' / 'web-astryx' / '.next'
    live = {(C.main_checkout() / rel).resolve() for rel in C.LIVE}
    assert C.keep_reason(d, tree, live, [], C.pinned_trees()) is None


def test_a_running_dev_server_is_still_detected_by_its_command_line():
    """명령줄로 잡는 옛 길도 **살아 있어야** 한다 — 새 길이 그것을 대체하지 않는다."""
    tree = APPS / 'argus-some-lane'
    d = tree / 'apps' / 'web-astryx' / '.next'
    live = {(C.main_checkout() / rel).resolve() for rel in C.LIVE}
    cmd = str(tree).replace(chr(92), '/').lower() + '/node_modules/next/dist/bin/next dev'
    why = C.keep_reason(d, tree, live, [cmd], C.pinned_trees())
    assert why == '이 워크트리가 지금 서빙 중이다'


def test_dump_guard_still_wins_over_everything():
    """덤프 자리는 **첫 판정**이다 — 트리가 무엇이든 거기부터 막힌다."""
    tree = APPS / 'argus-serve-tunnel'
    d = tree / 'apps' / 'web' / 'public' / 'data'
    live = {(C.main_checkout() / rel).resolve() for rel in C.LIVE}
    why = C.keep_reason(d, tree, live, [], C.pinned_trees())
    assert why is not None and '덤프' in why
