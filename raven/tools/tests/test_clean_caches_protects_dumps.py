# -*- coding: utf-8 -*-
"""**캐시 청소가 덤프 자리에 닿지 못한다**는 못. [OWNER 2026-12-02]

    python -m pytest tools/tests -q

왜 생겼나: `apps/web/public/data` 가 덤프의 정본이고, 그 안의 `gdp.json`·`econ_gmd.json`
은 **산출 스크립트가 없다** — 세션이 손으로 심었으므로 지우면 되살릴 길이 없다. 그리고
`apps/web-astryx/public/data` 는 그 자리를 가리키는 **정션**이라 `shutil.rmtree` 가
따라가면 **원본**을 지운다.

★ 오늘 그 자는 `.next*`·`.turbo` **이름만** 지우므로 거기 닿지 않는다. 이 시험이 지키는
  것은 **범위를 넓히는 다음 사람**이다 — `PATTERNS` 에 한 줄을 더하거나 `dirs_of` 가
  훑는 자리를 늘리면 조용히 닿고, 그때 이 파일이 빨개진다.

파일도 DB 도 안 만진다 — `protected_reason()` 이 순수 함수라서 경로만 넣어 판정을 못으로
박는다. (이 리포의 상시 규율: 판정을 시험할 수 없으면 그 판정은 언젠가 조용히 참이 된다.)
"""

from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import clean_caches as C  # noqa: E402

TREE = pathlib.Path('C:/x/argus')


# ── 막아야 하는 것 ────────────────────────────────────────────────────────────

def test_dump_dir_itself_is_refused():
    assert C.protected_reason(TREE / 'apps/web/public/data', TREE) is not None


def test_dir_inside_the_dump_is_refused():
    """과녁이 덤프 **안**일 때."""
    assert C.protected_reason(TREE / 'apps/web/public/data/diag', TREE) is not None


def test_dir_that_contains_the_dump_is_refused():
    """과녁이 덤프를 **품을** 때 — 이쪽이 더 위험하다(`public` 을 지우면 `data` 가 간다)."""
    assert C.protected_reason(TREE / 'apps/web/public', TREE) is not None


def test_the_junction_side_is_refused_too():
    """`apps/web-astryx/public/data` 는 정션이다 — rmtree 가 따라가면 원본을 지운다."""
    assert C.protected_reason(TREE / 'apps/web-astryx/public/data', TREE) is not None


def test_refusal_says_which_path_it_protected():
    """까닭에 **어느 자리**를 지켰는지가 들어 있어야 한다 — 로그만 보고 알 수 있게."""
    why = C.protected_reason(TREE / 'apps/web/public/data', TREE)
    assert why is not None
    assert 'apps/web/public/data' in why


# ── 막으면 안 되는 것 (가드가 제 일만 하는지) ─────────────────────────────────

def test_build_caches_are_still_deletable():
    for rel in ('.next', '.turbo', 'apps/web/.next', 'apps/web-astryx/.next',
                'apps/web-astryx/.next-prod', 'landing/.next'):
        assert C.protected_reason(TREE / rel, TREE) is None, rel


def test_another_tree_does_not_shield_this_tree():
    """판정은 **그 트리에 상대**다 — 남의 트리 경로가 내 과녁을 지켜 주지 않는다."""
    other = pathlib.Path('C:/x/argus-lane')
    assert C.protected_reason(other / 'apps/web/.next', TREE) is None


# ── 목록 자체의 못 ───────────────────────────────────────────────────────────

def test_both_dump_paths_are_listed():
    """둘 중 하나를 지우면 나머지 하나로는 안 지켜진다 — 정션과 원본이 **둘 다** 있어야 한다."""
    assert set(C.PROTECTED) == {'apps/web/public/data', 'apps/web-astryx/public/data'}


def test_patterns_do_not_already_reach_the_dump():
    """지금은 이름으로도 닿지 않는다 — 그 사실을 못으로 박아, 넓히면 여기가 울게 한다."""
    assert 'public' not in ' '.join(C.PATTERNS)
