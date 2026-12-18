# -*- coding: utf-8 -*-
"""묶는 창은 **둘뿐**이고 그 판정은 **한 자리**에서 온다 [OWNER 2026-12-01 10:58].

> 「binding viewports are 1920x911 and 1920x1080 only. 1440 and 1280 (any height) are
>  reference viewports: every checker reports findings there as warnings that never fail
>  the gate. Make the treatment identical across all checkers, one shared definition of
>  the binding set, with a test that fails if a checker fails the gate on a non-binding
>  viewport.」

★★★ **왜 이 자가 있나.** 2026-12-01 아침에 자마다 제 판단을 들고 있었다 — `check_scroll` 은
  1440 을 참고로 두고 **1920x1080 까지** 참고로 뒀고, `check_wrap` 은 1440x810·1280x911 에서
  **떨어뜨렸다.** 그래서 `scan/rv@1440x810` 의 접힌 칸 다섯이 한 자에서는 경고이고 다른 자에서는
  **관문을 멈추는 실패**였다. 같은 결함이 자에 따라 다른 뜻을 가지면 사람은 어느 쪽도 못 믿는다.

이 자가 세는 것 둘:
  ⒜ **공유 정의가 실제로 그 둘인가** — 그리고 열쇠를 읽는 함수가 창을 제대로 가르나.
  ⒝ **자들이 제 판단을 다시 들고 있지 않나** — 판정 자리에서 `(1920, 911)` 같은 창을 손으로
     비교하면 그것이 두 번째 정의이고, 두 번째 정의는 **반드시 낡는다**.

⚠ 이 자가 **못 보는 것**: 실제 브라우저를 띄워 1440 에서 접힌 칸을 만들고 관문이 초록인지는
  보지 않는다(그건 산 플랜트의 일이고 2026-12-01 에 손으로 돌려 보고서에 적었다). 이 자는
  **소스와 함수**를 본다 — 싸고, 관문에서 돌고, 두 번째 정의가 들어오는 날 빨개진다.
"""
from __future__ import annotations

import io
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))

import target  # noqa: E402


#: 판정을 공유 정의에서 받아야 하는 자들 — 경로와, 그 안에서 「실패」를 만드는 자리의 이름.
CHECKERS = (
    ('tools/check_scroll.py', 'check_scroll'),
    ('tools/check_hscroll.py', 'check_hscroll'),
    ('tools/check_wrap.py', 'check_wrap'),
    ('apps/web-astryx/tools/check_home_scroll.py', 'check_home_scroll'),
    ('apps/web/measure/text_guard.py', 'text_guard'),
)


def _src(rel: str) -> str:
    return io.open(ROOT / rel, encoding='utf-8').read()


def _code_lines(rel: str) -> list[tuple[int, str]]:
    """주석과 문서열을 뺀 줄 — 이 리포는 **규칙의 설명을 규칙 위반으로 읽는** 자에 한 번
    세션을 태웠다. 그래서 글은 안 센다."""
    out: list[tuple[int, str]] = []
    in_doc = False
    for i, raw in enumerate(_src(rel).splitlines(), 1):
        line = raw
        trip = line.count('"""') + line.count("'''")
        if in_doc:
            if trip:
                in_doc = False
            continue
        if trip == 1:
            in_doc = True
            continue
        code = line.split('#', 1)[0]
        if code.strip():
            out.append((i, code))
    return out


# ─────────────────────────────────────────────── ⒜ the shared definition itself

def test_binding_set_is_exactly_the_two_owner_viewports():
    assert target.BINDING_VIEWPORTS == ((1920, 911), (1920, 1080)), target.BINDING_VIEWPORTS


def test_is_binding():
    assert target.is_binding(1920, 911)
    assert target.is_binding(1920, 1080)
    for w, h in ((1440, 810), (1440, 900), (1440, 911), (1280, 911), (1200, 900)):
        assert not target.is_binding(w, h), (w, h)


def test_is_binding_width_for_width_only_checkers():
    assert target.is_binding_width(1920)
    assert not target.is_binding_width(1440)
    assert not target.is_binding_width(1280)
    assert not target.is_binding_width(1200)


def test_is_binding_key_reads_the_viewport_out_of_a_finding_key():
    assert target.is_binding_key('scan/rv@1920x911')
    assert target.is_binding_key('scan/rv@1920x1080')
    assert not target.is_binding_key('scan/rv@1440x810')
    assert not target.is_binding_key('fx/commodity@1280x911#0')
    assert not target.is_binding_key('fx/fx@1440x911#2')
    #   질의가 붙은 주소도 같이 — 변종마다 판이 다르므로 열쇠에 `?v=` 가 남는다.
    assert not target.is_binding_key('admin/data-status?v=recon@1440x900')
    assert target.is_binding_key('admin/data-status?v=recon@1920x911')


def test_unreadable_key_counts_as_binding():
    """★ 못 읽으면 **묶는 쪽**이다. 느슨하게 받으면 열쇠 꼴이 바뀌는 날 자가 조용히 전부
    통과시킨다 — 이 리포가 여러 번 앓은 병(「못 쟀다」를 「통과」로 센 것)의 같은 모양이다."""
    for k in ('home/now', 'x@bogus', 'y@', 'z@1920x', 'w@xx1080'):
        assert target.is_binding_key(k), k


# ─────────────────────────────────────────────── ⒝ no checker may hold a second definition

#   손으로 창을 비교하는 꼴 — `(1920, 911)`·`(1440, 810)` 같은 묶음을 **판정에** 쓰는 자리.
_VIEWPORT_TUPLE = re.compile(r'\(\s*(1920|1440|1280|1200)\s*,\s*\d{3,4}\s*\)')
#   그 줄이 **판정**인가(비교·분기·rc) — 재는 창 **목록**은 당연히 창을 적는다.
_IS_DECISION = re.compile(r'(==|!=|\bin\b|\bnot in\b)')
#   창 목록을 세우는 자리는 봐준다 — 그건 「무엇을 재나」이고 「무엇이 떨어뜨리나」가 아니다.
_IS_LIST = re.compile(r'(VIEWPORTS?|SLACK_VIEWPORTS|HEIGHT|new_page|new_context|viewport\s*=)')


def test_no_checker_decides_binding_on_its_own():
    offenders: list[str] = []
    for rel, name in CHECKERS:
        for ln, code in _code_lines(rel):
            if not _VIEWPORT_TUPLE.search(code):
                continue
            #   ★ `for w, h in ((1920, 911), (1440, 810)):` 는 **재는 목록**이다 —
            #     `for ... in` 의 `in` 을 비교로 세면 거짓 양성이 된다(이 자가 처음
            #     돌 때 바로 그걸 잡았고, 잡힌 것은 코드가 아니라 이 정규식이었다).
            if re.match(r'\s*for\b', code):
                continue
            if _IS_LIST.search(code):
                continue
            if _IS_DECISION.search(code):
                offenders.append(f'{rel}:{ln}  {code.strip()[:90]}')
    assert not offenders, (
        '판정 자리에서 창을 손으로 비교한다 — 그것이 **두 번째 정의**이고 반드시 낡는다. '
        '`target.is_binding*` 를 쓰라:' + chr(10) + chr(10).join('  ' + o for o in offenders)
    )


def test_every_checker_reaches_the_shared_definition():
    """판정을 공유 정의에서 받는다는 것을 **글자로** 확인한다.

    ⚠ `check_hscroll` 은 예외로 둔다 — **묶는 창 하나(1920x911)에서만 재므로** 참고 창의
      결함이 애초에 생기지 않는다. 그 사실을 여기 적어 두지 않으면 다음 사람이 「빠뜨렸다」로
      읽는다. 그 자가 창을 늘리는 날 위의 `test_no_checker_decides_binding_on_its_own` 이
      그 줄을 잡는다.
    """
    need = ('tools/check_scroll.py', 'tools/check_wrap.py',
            'apps/web-astryx/tools/check_home_scroll.py',
            'apps/web/measure/text_guard.py')
    missing = [r for r in need
               if 'is_binding' not in _src(r) and 'BINDING_VIEWPORTS' not in _src(r)]
    assert not missing, missing


def test_hscroll_only_measures_a_binding_viewport():
    """위 예외가 **참인지** 센다 — 글로 적고 끝내지 않는다."""
    src = _src('tools/check_hscroll.py')
    m = re.search(r'HARD\s*=\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)', src)
    assert m, 'check_hscroll 의 과녁 창을 못 찾았다'
    assert target.is_binding(int(m.group(1)), int(m.group(2))), m.groups()


def test_reference_note_is_shared_not_retyped():
    """참고 창 꼬리말도 한 자리에서 온다 — 자마다 다른 문구면 같은 뜻이 달라 보인다."""
    assert target.REFERENCE_NOTE
    for rel in ('tools/check_scroll.py', 'tools/check_wrap.py',
                'apps/web-astryx/tools/check_home_scroll.py',
                'apps/web/measure/text_guard.py'):
        assert 'REFERENCE_NOTE' in _src(rel), rel
