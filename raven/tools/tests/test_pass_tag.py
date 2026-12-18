# -*- coding: utf-8 -*-
"""`check_pass.py` 의 **순수 판정** — 꼬리표 읽기와 견주기. [5.3 S4]

왜 못으로 박나: 이 자는 **다른 레인의 관문도** 돌게 된다(가지가 머지하면 따라간다).
한 번 틀리면 남의 레인이 내 판 때문에 빨개지고, 그러면 다음 사람은 **검사를 끈다** —
이 리포가 「첫날부터 빨간 검사는 안 읽힌다」로 적어 둔 그 자리다.
실제로 여기서 하나 잡았다: **글자가 붙는 판**(`4.2b`)에서 터졌다(실측 2026-11-30).
"""

from __future__ import annotations

import importlib.util
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools' / 'check_pass.py'

spec = importlib.util.spec_from_file_location('check_pass_under_test', SRC)
assert spec and spec.loader
cp = importlib.util.module_from_spec(spec)
sys.modules['check_pass_under_test'] = cp
spec.loader.exec_module(cp)


def test_이_리포가_쓰는_꼬리표_두_꼴을_읽는다():
    #   실제 커밋 제목에서 가져왔다 — 지어낸 글자로 시험하면 꼴이 바뀐 것을 못 본다.
    assert cp.tag_in('[5.3 S1] 덤프는 **안 고장났었다** — 주말이었다') == '5.3'
    assert cp.tag_in('머지 — [보안 둘째] Host 검사를 화면에도 건다 (PASS 5.2)') == '5.2'
    assert cp.tag_in('[5.2 마감] 판 꼬리표를 **5.2 로** 올리고') == '5.2'
    #   글자가 붙는 판 — `argus-muninn-lane1` 이 그렇다
    assert cp.tag_in('머지 — 판마다 제 가닥 이름 · 54문항 기준선 완성 (PASS 4.2b)') == '4.2b'


def test_꼬리표가_없는_제목은_None_이다():
    """★ 「못 읽었다」와 「0 이다」를 섞지 않는다 — 부르는 쪽이 그 둘을 다르게 다룬다."""
    for subject in ('[Step 7] 재는 자가 **다른 나무의 원장**을 보고 있었다 — `--server-root`',
                    '[보안 검토 2026-11-26] 열린 판의 **옆 `/api/*` 에 문지기가 없었다**',
                    'fix: 오타',
                    ''):
        assert cp.tag_in(subject) is None, subject


def test_꼬리표를_수로_견준다():
    """★ 글자로 견주면 `5.10 < 5.9` 가 된다 — 판이 열을 넘기는 날 조용히 뒤집힌다."""
    assert cp.ver('5.10') > cp.ver('5.9')
    assert cp.ver('5.3') > cp.ver('5.2')
    assert cp.ver('5.3') == cp.ver('5.3')
    #   글자가 붙은 판은 **같은 수의 뒤**다(`4.2b` 는 `4.2` 를 쪼갠 판이다)
    assert cp.ver('4.2b') > cp.ver('4.2')
    assert cp.ver('4.3') > cp.ver('4.2b')


def test_앞서는_것은_결함이_아니다():
    """★★★ 한쪽으로만 본다 — **판은 꼬리표를 올리는 것으로 시작한다.**

    그 순간 config 는 5.3 이고 HEAD 는 아직 `(PASS 5.2)` 다. 같음을 요구하면
    **올바른 순서가 빨개지고** 다음 사람은 꼬리표를 나중에 올린다 — 고치려는 그 병이다.
    옆 레인도 같다: 갈라진 날의 꼬리표를 물려받으므로 늘 앞선다.
    """
    behind = cp.ver('5.2') < cp.ver('5.3')      # 5.2 를 들고 5.3 을 일한다 → 빨강
    ahead = cp.ver('5.3') < cp.ver('5.2')       # 5.3 을 들고 5.2 커밋 위에 선다 → 초록
    assert behind is True
    assert ahead is False
