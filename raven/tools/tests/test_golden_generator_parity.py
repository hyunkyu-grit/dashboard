# -*- coding: utf-8 -*-
"""생성기가 **정본(jsonl)을 재현하나** [5.6 S2c].

    python -m pytest tools/tests -q

★★★ **왜 생겼나.** `evals/golden/build_golden.py` 와 `evals/golden/golden_v1.jsonl` 이
  **다섯 문항에서 갈려 있었다**(5.5 가 찾았다). 갈린 쪽은 전부 **jsonl 이 앞 판의 일을
  들고 있는** 자리였고 생성기는 **한 번도 받지 못했다**(`git log -S` 로 생성기에서 0건):
    · `lookup-flow-foreign`·`change-flow-sum`·`cross-fut-vs-cash`
      — 4.3 `36b0979d` [G2] 가 `대분류명 = '국채'` 를 더했다.
    · `refuse-holiday` — 4.5 `e50ce5e3` [I1] 가 참조를 **직전 영업일의 값**으로 바꿨다.
    · `refuse-no-table` — 4.3 `36b0979d` [G1] 가 KOSPI → **스왑포인트**로 옮겼다.

  그 상태가 왜 위험한가: 5.5 의 적용 스크립트가 「생성기와 다르면 다시 셈한다」로 짜여
  **그 다섯을 덮어 버렸다** — `refuse-holiday` 의 기대값이 **3.03(직전 영업일)** 에서
  **COUNT=1** 로 바뀌었다. 4.5 의 일이 **조용히 되돌아간 것**이고, 사람이 눈치채지
  못하면 그 문항은 그 뒤로 **다른 것을 재게 된다.**

★★★ **정본은 jsonl 이다** [5.6 · 과제문]: 그것이 모든 판이 **실제로 채점한 글**이고,
  4.5 의 `[I1]` 휴장일 작업이 거기 살아 있다. 생성기는 그것을 **재현**해야 한다.

⚠ **「재현」의 범위 — 정의이고 측정이 아니다.** `expected` 와 `asOf` 는 SQL 을 **돌려서**
  나오는 수와 **찍은 날**이다. 자료가 개정되면 `expected` 는 **정당하게** 바뀌고, 그
  변화를 말하는 자가 따로 있다(`evals/golden/recheck.py` — 덮지 않고 「다르다」만 말한다).
  그 둘까지 묶으면 이 못은 **자료가 움직이는 날마다** 빨개지고, 그런 못은 꺼진다.
  ⇒ 과녁은 **id·물음·갈래·담당·SQL·허용오차·메모·mustSay** 여덟 칸이다.

⚠ 망·DB·모델을 안 탄다 — 두 파일을 글자로 읽는다(`build()` 는 SQL 을 **안 돌린다**).
"""

from __future__ import annotations

import io
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parent.parent.parent
sys.path.insert(0, str(ROOT / 'evals' / 'golden'))
sys.path.insert(0, str(ROOT / 'huginn-server'))

import build_golden as B  # noqa: E402

SET = ROOT / 'evals' / 'golden' / 'golden_v1.jsonl'
#   **정의**의 칸 — 이 여덟이 같아야 한다. 순서도 못으로 박는다(직렬화가 같아야
#   「글자 그대로 같다」를 말할 수 있다).
DEF_KEYS = ('id', 'question', 'category', 'analyst', 'sql', 'tolerance',
            'notes', 'mustSay')


def _jsonl() -> list[dict]:
    return [json.loads(x) for x in
            io.open(SET, encoding='utf-8').read().splitlines() if x.strip()]


def _defn(d: dict) -> str:
    """정의 여덟 칸을 **한 글자줄**로 — 없는 칸은 빼서 둘 다 같게 만든다."""
    return json.dumps({k: d[k] for k in DEF_KEYS if d.get(k) is not None},
                      ensure_ascii=False, sort_keys=False)


def test_the_generator_reproduces_the_jsonl_definitions_exactly():
    """★★★ **글자 그대로** — 정의 여덟 칸의 직렬화가 문항마다 같아야 한다."""
    jl = {r['id']: r for r in _jsonl()}
    gen = {i['id']: i for i in B.build()}

    only_jsonl = sorted(set(jl) - set(gen))
    only_gen = sorted(set(gen) - set(jl))
    assert not only_jsonl, f'jsonl 에만 있다(생성기가 못 만든다): {only_jsonl}'
    assert not only_gen, f'생성기에만 있다(jsonl 에 안 들어갔다): {only_gen}'

    bad = []
    for k in sorted(jl):
        a, b = _defn(jl[k]), _defn(gen[k])
        if a != b:
            diff = [f for f in DEF_KEYS
                    if (jl[k].get(f) or None) != (gen[k].get(f) or None)]
            bad.append(f'{k}: 다른 칸 {diff}')
    assert not bad, ('생성기가 정본을 재현하지 못한다 — 정본은 **jsonl** 이다' +
                     chr(10) + chr(10).join('  ' + x for x in bad))


def test_the_five_known_divergences_are_closed():
    """★ 5.5 가 찾은 그 다섯을 **이름으로** 못 박는다 — 다시 갈리면 여기서 걸린다."""
    jl = {r['id']: r for r in _jsonl()}
    gen = {i['id']: i for i in B.build()}
    for k in ('lookup-flow-foreign', 'change-flow-sum', 'cross-fut-vs-cash',
              'refuse-holiday', 'refuse-no-table'):
        assert jl[k]['sql'] == gen[k]['sql'], k


def test_the_jsonl_still_holds_the_work_each_pass_did():
    """★★★ **앞 판의 일이 살아 있나.** 이 못이 5.5 의 사고를 막는 자리다.

    그 사고: 적용 스크립트가 「생성기와 다르면 다시 셈한다」로 짜여 다섯을 덮었고
    `refuse-holiday` 의 기대값이 3.03 → COUNT=1 이 됐다. 그러면 그 문항은 **다른
    것을 재게 되고** 점수는 초록이다.
    """
    jl = {r['id']: r for r in _jsonl()}
    #   4.5 [I1] — 참조가 **직전 영업일의 값**이다
    h = jl['refuse-holiday']
    assert h['expected']['values'] == [3.03], h['expected']
    assert 'prev_business_day' in h['expected']['columns'], h['expected']
    assert 'prev_business_day' in h['sql']
    #   4.3 [G1] — KOSPI 가 아니라 스왑포인트다(KOSPI 는 실재해서 없음을 못 증명한다)
    assert 'KOSPI' not in jl['refuse-no-table']['question']
    assert jl['refuse-no-table']['expected']['values'] == [0.0]
    #   4.3 [G2] — 물음이 「국고채」면 거르개도 국채다
    for k in ('lookup-flow-foreign', 'change-flow-sum', 'cross-fut-vs-cash'):
        assert "대분류명 = '국채'" in jl[k]['sql'], k


def test_the_set_size_and_slices_are_what_we_decided():
    """갈래가 조용히 줄면 기준(「거절 100%」)이 뜻을 잃는다."""
    from collections import Counter
    rows = _jsonl()
    assert len(rows) == 74, len(rows)
    c = Counter(r['category'] for r in rows)
    assert c['refusal'] == 10, c
    #   73 → 74 · 거절 9 → 10 [INPUT-FIX 1a · 2026-12-02 ·
     #   `refuse-msb-10y-zero-fill`]. 까닭과 실측은 `evals/golden/CHANGELOG.md`.
    assert c == {'lookup': 28, 'extreme': 14, 'cross': 12, 'change': 10,
                 'refusal': 10}, c
