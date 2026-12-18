# -*- coding: utf-8 -*-
"""PASS 5.0 — [Q3] 증거 사건 · [보안] 가닥의 **임자**.

    .venv/Scripts/python -m pytest tests/test_pass50.py -q

모델을 안 부른다. 몇 못은 DB 를 읽는다.
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest
from fastapi.testclient import TestClient

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import threads, tools                               # noqa: E402
from huginn.app import app                                      # noqa: E402
from huginn.graph import _evidence                              # noqa: E402

W = dict(start='2026-09-01', end='2026-11-20')
A, B = 'ann@desk.local', 'bob@desk.local'
LOCAL = {'host': '127.0.0.1'}
#   POST 문지기가 `Origin` 을 허용목록과 견준다 — 서버가 아는 오리진을 쓴다.
from huginn.app import ALLOWED_ORIGINS                          # noqa: E402
POST_H = {**LOCAL, 'content-type': 'application/json',
          'origin': sorted(ALLOWED_ORIGINS)[0]}


# ══ Q3 — 증거 사건 ════════════════════════════════════════════════════════
def test_a_holiday_turn_carries_the_condition():
    """[Q3 · 오너] 접어 보일 칸들 — 사정이 **칸으로** 나간다."""
    r = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    ev = _evidence([{'name': 'curve_level', 'result': r}])
    assert ev['type'] == 'evidence'
    c = ev['calls'][0]
    assert c['conditions']['nonTradingDay']['reason'] == 'holiday'
    assert '휴장' in c['conditions']['nonTradingDay']['what']
    #   접힌 한 줄이 쓸 것 — **기준일과 읽은 표**
    #   ★ [5.6 S3 에서 바뀌었다] 앞 판은 깃발만 달고 **휴장일로 찍힌 줄**을 줬으므로
    #     기준일도 2026-01-01 이었다. 5.6 S3 부터 도구가 **직전 영업일로 옮겨 묻고**
    #     물은 날은 `asofRequested` 가 들고 있다 ⇒ 답이 **선 날**은 2025-12-31 이다.
    #     `threads.remember_asof` 의 글이 이미 그 쪽을 요구한다(「사람이 물은 날이
    #     아니라 답이 선 날이 이어져야 맞다」).
    assert ev['asofDates'] == ['2025-12-31']
    assert r['asofRequested'] == '2026-01-01', '물은 날을 잃어버리면 안 된다'
    assert ev['tables'] == ['sim_portfolio.mkt_irs_close']


def test_an_msb_turn_carries_the_omitted_tenors():
    r = tools.curve_level(curve='MSB', asof='2026-11-20')
    c = _evidence([{'name': 'curve_level', 'result': r}])['calls'][0]
    assert '10Y' in c['tenorsOmitted']['tenors']
    assert '0.0' in c['tenorsOmitted']['reason']
    #   ★ 사정은 **없다** — 없는 것을 지어내지 않는다
    assert 'conditions' not in c


def test_a_range_refusal_and_an_assumed_default_also_travel():
    rng = tools.curve_level(curve='KTB', asof='2010-05-03', tenors=['3Y'])
    c = _evidence([{'name': 'curve_level', 'result': rng}])['calls'][0]
    assert c['ok'] is False
    assert c['conditions']['rangeRefused']['seriesRange']
    st = tools.curve_level(curve='IRS', asof='2026-11-20', stat='max', **W)
    c2 = _evidence([{'name': 'curve_level', 'result': st}])['calls'][0]
    assert 'tenors' in c2['assumed']


def test_the_event_invents_nothing():
    """★★★ **사건에 없는 것은 화면에도 없다.** 그 반대도 참이어야 한다 —
    이 자는 도구 결과의 칸을 **옮기기만** 하고 새로 셈하지 않는다."""
    plain = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    c = _evidence([{'name': 'curve_level', 'result': plain}])['calls'][0]
    assert set(c) == {'name', 'ok', 'table', 'asof', 'rows'}, sorted(c)
    #   빈 결과에도 터지지 않고 **빈 목록**이다
    assert _evidence([])['calls'] == []
    assert _evidence([{'name': 'x', 'result': None}])['calls'] == []


def test_the_screen_reads_only_event_fields():
    """화면이 **사건 밖의 것**을 그리지 않는다 — 글자로 지킨다."""
    src = (ROOT / 'apps' / 'web-astryx' / 'app' / '(shell)' / 'huginn' / 't'
           / '[threadId]' / '_Evidence.tsx').read_text(encoding='utf-8')
    code = '\n'.join(ln for ln in src.splitlines()
                     if not ln.strip().startswith(('*', '/*', '//')))
    #   [Q3] 칸과 돈은 **화면에 없다**
    for banned in ('rung', 'usd', 'haiku', 'sonnet'):
        assert banned not in code, f'{banned} 가 화면에 올라갔다 — 원장에 남는다'
    #   접개는 Astryx 의 것(키보드로 닿는다) · 칩마다 툴팁
    assert 'Collapsible' in code and 'Tooltip' in code


# ══ 보안 — 가닥의 임자 ════════════════════════════════════════════════════
@pytest.fixture
def two_threads(tmp_path, monkeypatch):
    """임자가 다른 가닥 둘. **저장소를 임시 폴더로** 돌린다."""
    monkeypatch.setitem(threads.CFG.raw['paths'], 'threads_dir', str(tmp_path))
    a = threads.create('th_ann', A)
    threads.append_turn(a, {'role': 'user', 'text': 'ann 의 물음'})
    threads.append_turn(a, {'role': 'assistant', 'text': 'ann 의 답'})
    threads.save(a)
    b = threads.create('th_bob', B)
    threads.append_turn(b, {'role': 'user', 'text': 'bob 의 물음'})
    threads.save(b)
    threads.rebuild_index()
    return tmp_path


def test_the_thread_list_is_mine_only(two_threads):
    """★★★ [보안 · 5.0] 앞 판까지 모두가 `'local'` 한 사람이라 「남의 가닥」이라는
    말이 없었다. [Q1] 이 신원을 들이자 **처음으로 닿는 구멍**이 됐다."""
    with TestClient(app) as cl:
        r = cl.get('/api/threads', headers={**LOCAL, 'x-raven-user': A})
        ids = {x['threadId'] for x in r.json()}
        assert 'th_ann' in ids and 'th_bob' not in ids, ids


def test_someone_elses_thread_reads_as_not_found(two_threads):
    with TestClient(app) as cl:
        mine = cl.get('/api/threads/th_ann', headers={**LOCAL, 'x-raven-user': A})
        assert mine.status_code == 200 and mine.json()['user'] == A
        theirs = cl.get('/api/threads/th_bob',
                        headers={**LOCAL, 'x-raven-user': A})
        #   ★ 「없다」와 **같은 코드** — 남의 가닥이 있는지를 알려 주지 않는다
        assert theirs.status_code == 404
        #   ⚠ 몸통에 `threadId` 가 메아리로 들어간다 — 그건 **부른 사람이 준
        #     글자**이고 새는 것이 아니다. 새면 안 되는 것은 **그 가닥의 내용**이다.
        body = json.dumps(theirs.json(), ensure_ascii=False)
        assert 'bob 의 물음' not in body and theirs.json()['error'] == 'not_found'


def test_asking_on_someone_elses_thread_is_refused_before_history(
        two_threads, monkeypatch):
    """★★★ 가장 무거운 구멍 — 막지 않으면 **그 사람의 이력이 모델에 실려** 가고
    내 턴이 그 가닥에 **덧붙는다.** 확인은 `history_messages` **앞**이어야 한다.

    ⚠ 상한 검사가 임자 검사보다 **먼저** 온다(돈을 쓰기 전에 보는 것이 맞다) ⇒
      오늘 측정 트래픽이 하루 상한을 넘겨 놓으면 이 못이 429 를 받고 **구멍을 못
      본다.** 그래서 예산을 **넉넉한 값으로 흉내** 낸다 — 이 못의 과녁은 임자다.
    """
    from huginn import ledger as _L
    full = _L.Budget(spentUsd=0.0, capUsd=190.0, totalUsd=200.0,
                     questionsToday=0, questionsCap=300,
                     exhausted=False, dayCapHit=False)
    monkeypatch.setattr('huginn.app.ledger.budget', lambda *a, **k: full)
    before = (two_threads / 'th_bob.json').read_text(encoding='utf-8')
    with TestClient(app) as cl:
        r = cl.post('/api/ask', headers={**POST_H, 'x-raven-user': A},
                    json={'question': '남의 가닥에 묻는다',
                          'threadId': 'th_bob'})
    assert r.status_code == 404, r.text
    #   ★ 그 가닥이 **한 글자도 안 바뀌었다**(턴이 안 붙었다)
    assert (two_threads / 'th_bob.json').read_text(encoding='utf-8') == before


def test_feedback_already_had_that_line(two_threads):
    """[기록] 이 길에는 그 줄이 **이미** 있었다 — 그 글이 「그날 고치려면 늦다」고
    적어 뒀고, 오늘이 그 날이었다. 나머지 셋에만 없었다."""
    with TestClient(app) as cl:
        r = cl.post('/api/feedback', headers={**POST_H, 'x-raven-user': A},
                    json={'threadId': 'th_bob', 'turn': 0, 'vote': 1})
    assert r.status_code == 404
