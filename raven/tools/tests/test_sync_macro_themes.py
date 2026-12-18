# -*- coding: utf-8 -*-
"""거시 테마 복사기의 **판정**을 못으로 박는다. [OWNER 2026-12-02 결정 A]

    python -m pytest tools/tests -q

★ 이 자가 지키는 두 가름:
  ① **왕복 잡음**(같은 수를 다른 자리수로 적은 것) 대 **값 변경**.
     첫 판은 `float(a)==float(b)` 로 댔고 **5,536칸이 「다르다」**고 나왔다 — 전부
     `neer` 의 마지막 1~2자리(상대차 1e-16)였다. 그대로 두면 복사기가 **영영 멈춘다**.
  ② 그러나 **값 변경은 한 칸이라도 복사를 막는다**(오너 규율 ①). 잡음 때문에 선을
     그었다가 그 선이 값 변경까지 삼키면, 이 자는 지키려던 것을 **거꾸로** 지운다.

파일을 쓰지만 **임시 폴더에만** 쓴다 — 리포도 `sauron-v2` 도 안 건드린다.
"""

from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import sync_macro_themes as S  # noqa: E402


# ── ① 잡음과 값 변경을 가르는 선 ──────────────────────────────────────────────

def test_roundtrip_noise_counts_as_same():
    """`99.2146580921786` 과 `99.21465809217862` 는 **같은 수**다(상대차 3e-16)."""
    same, rel = S.num_diff('99.2146580921786', '99.21465809217862')
    assert same is False          # 글자로는 다르다
    assert rel <= S.TOL_REL       # 그러나 선 안이다 — 잡음이다


def test_a_real_revision_is_beyond_the_line():
    """실측한 그 수 — NEER 이 2026-04-01 부터 **고쳐졌다**(상대차 5e-08)."""
    same, rel = S.num_diff('84.81743908253372', '84.81744321961338')
    assert same is False
    assert rel > S.TOL_REL        # 선 밖이다 — 사람이 봐야 한다


def test_a_rate_revision_is_far_beyond_the_line():
    """실측: 2026-09-07 `ktb_1y` 3.475(레인) 대 3.46(엔진) — **1.5bp**."""
    same, rel = S.num_diff('3.475', '3.46')
    assert same is False
    assert rel > 1e-4


def test_formatting_only_is_same():
    """`3.4` 와 `3.40` 은 같은 수다 — 글자 비교는 여기서 속는다."""
    assert S.num_diff('3.4', '3.40')[0] is True


def test_empty_against_a_number_is_never_noise():
    """「없다」와 「0 이다」를 섞지 않는다 — 빈 칸은 **무한 상대차**다."""
    same, rel = S.num_diff('', '3.4')
    assert same is False
    assert rel == float('inf')


def test_unreadable_text_is_never_noise():
    assert S.num_diff('n/a', '3.4') == (False, float('inf'))


# ── ② 비교기 전체 — 겹치는 날만, 모든 칸 ─────────────────────────────────────

def _write(p: pathlib.Path, rows: list[str]) -> pathlib.Path:
    p.write_text('date,a,b\n' + '\n'.join(rows) + '\n', encoding='utf-8-sig')
    return p


def test_overlap_is_cut_at_the_frozen_date(tmp_path):
    """동결일 **뒤**의 날은 비교하지 않는다 — 거기가 새로 들어오는 자리다."""
    src = _write(tmp_path / 's.csv',
                 ['2026-09-07,1,2', '2026-09-08,9,9', '2026-12-01,3,4'])
    dst = _write(tmp_path / 'd.csv', ['2026-09-07,1,2', '2026-09-08,5,5'])
    r = S.compare(src, dst, through='2026-09-07')
    assert r['overlapDays'] == 1
    assert r['diffCount'] == 0          # 09-08 이 갈렸지만 창 밖이다


def test_a_single_changed_cell_in_the_window_is_reported(tmp_path):
    """★ 한 칸이라도 갈리면 **센다** — 그것이 복사를 막는 수다."""
    src = _write(tmp_path / 's.csv', ['2026-09-07,1,2'])
    dst = _write(tmp_path / 'd.csv', ['2026-09-07,1,2.5'])
    r = S.compare(src, dst, through='2026-09-07')
    assert r['diffCount'] == 1
    assert r['diffs'][0]['col'] == 'b'


def test_noise_is_counted_separately_not_erased(tmp_path):
    """잡음은 **지우지 않고 따로 센다** — 「0이다」와 「작다」는 다른 말이다."""
    src = _write(tmp_path / 's.csv', ['2026-09-07,99.2146580921786,2'])
    dst = _write(tmp_path / 'd.csv', ['2026-09-07,99.21465809217862,2'])
    r = S.compare(src, dst, through='2026-09-07')
    assert r['diffCount'] == 0
    assert r['noiseCount'] == 1
    assert r['noiseByCol'] == {'a': 1}
    assert 0 < r['noiseWorstRel'] <= S.TOL_REL


def test_columns_present_in_only_one_file_are_named(tmp_path):
    """열이 갈리면 **그 이름을 적는다** — 조용히 안 비교하고 넘어가지 않는다."""
    src = _write(tmp_path / 's.csv', ['2026-09-07,1,2'])
    dst = (tmp_path / 'd.csv')
    dst.write_text('date,a\n2026-09-07,1\n', encoding='utf-8-sig')
    r = S.compare(src, dst, through='2026-09-07')
    assert r['colsOnlyInLane'] == ['b']
    assert r['sharedCols'] == 1


def test_the_two_real_paths_are_the_ones_the_engine_and_lane_use():
    """과녁이 `momentum.py:96` 의 그 자리여야 한다 — 거기가 아니면 고치는 게 아니다."""
    assert S.DST.parts[-4:] == ('sauron-v2', 'backend', 'data',
                                'macro_themes_daily.csv')
    assert S.SRC.parts[-3:] == ('krw-macro-vintage', 'out',
                                'macro_themes_daily.csv')
    assert S.SRC.parts[-4] == '03_data'
