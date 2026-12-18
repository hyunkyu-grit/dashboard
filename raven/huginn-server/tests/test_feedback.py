# -*- coding: utf-8 -*-
"""PASS 4 Step 1 — `POST /api/feedback`.

⚠ 모델도 DB 도 **안 부른다.** 가닥 파일 하나를 읽는 것이 전부라 돈이 안 든다.
"""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from huginn import app as app_mod
from huginn import intake, ledger, threads

#   ⚠ `TrustedHostMiddleware` 가 `Host:` 를 로컬로 묶는다 ⇒ TestClient 의 기본
#     `http://testserver` 는 400 이다. 그게 맞는 동작이고 여기서는 진짜 주소를 쓴다.
#   ★ [5.6 S4] 포트는 `config.toml` 하나다.
_PORT = ledger.CFG.server['port']
BASE = f'http://127.0.0.1:{_PORT}'
CT = {'content-type': 'application/json'}
ME = 'local'


@pytest.fixture()
def world(tmp_path, monkeypatch):
    """가닥 저장소와 장부를 **임시 폴더**로. 진짜 자료를 시험이 안 더럽힌다."""
    monkeypatch.setitem(ledger.CFG.raw['paths'], 'threads_dir', str(tmp_path / 'th'))
    monkeypatch.setitem(ledger.CFG.raw['paths'], 'ledger_dir', str(tmp_path / 'lg'))
    #   속도 제한도 새로 — 시험끼리 창을 나눠 쓰면 순서에 따라 빨개진다.
    monkeypatch.setattr(app_mod, '_FEEDBACK_RATE',
                        intake.RateLimit(limit=30, window_s=60.0))

    def make(thread_id: str, owner: str) -> dict:
        t = threads.create(thread_id, owner)
        threads.append_turn(t, {'role': 'user', 'text': '국고 3Y 어디까지 왔나'})
        threads.append_turn(t, {'role': 'assistant', 'text': '답'})
        threads.save(t)
        return t

    make('mine', ME)
    make('theirs', 'someone-else')
    return tmp_path


@pytest.fixture()
def client(world):
    with TestClient(app_mod.app, base_url=BASE) as c:
        yield c


def post(client, **body):
    return client.post('/api/feedback', json=body, headers=CT)


def rows(tmp):
    p = ledger._book('feedback')
    if not p.exists():
        return []
    return [json.loads(x) for x in p.read_text(encoding='utf-8').splitlines() if x.strip()]


# ── 되는 길 ───────────────────────────────────────────────────────────────────

def test_thumbs_up_is_written(client, world):
    r = post(client, threadId='mine', turn=1, vote=1)
    assert r.status_code == 200, r.text
    got = rows(world)
    assert len(got) == 1
    assert got[0]['vote'] == 1 and got[0]['user'] == ME and got[0]['turn'] == 1


def test_thumbs_down_with_reason(client, world):
    r = post(client, threadId='mine', turn=1, vote=-1, reason='  표가\tㅡ 하루 묵었다\n ')
    assert r.status_code == 200, r.text
    got = rows(world)[-1]
    assert got['vote'] == -1
    #   제어문자가 걷히고 다듬어진다 — 한 줄이라고 했으면 한 줄이어야 한다.
    assert got['reason'] == '표가 ㅡ 하루 묵었다'
    assert '\t' not in got['reason'] and '\n' not in got['reason']


def test_revote_appends_and_last_row_wins(client, world):
    """★ 덧붙이기만 한다. 「언제 생각이 바뀌었나」가 「지금 어떤가」보다 쓸모가 많다."""
    assert post(client, threadId='mine', turn=1, vote=1).status_code == 200
    assert post(client, threadId='mine', turn=1, vote=-1, reason='다시 보니').status_code == 200
    got = rows(world)
    assert [r['vote'] for r in got] == [1, -1], '고쳐 쓴 것이 아니라 덧붙여야 한다'
    last = {}
    for r in got:
        last[(r['threadId'], r['turn'])] = r
    assert last[('mine', 1)]['vote'] == -1, '읽는 쪽은 마지막 줄을 본다'


# ── 막는 길 ───────────────────────────────────────────────────────────────────

@pytest.mark.parametrize('body,want,code', [
    ({'threadId': 'mine', 'turn': 1, 'vote': 0}, 400, 'bad_vote'),
    ({'threadId': 'mine', 'turn': 1, 'vote': 2}, 400, 'bad_vote'),
    ({'threadId': 'mine', 'turn': 1, 'vote': '1'}, 400, 'bad_vote'),
    ({'threadId': 'mine', 'turn': 1}, 400, 'bad_vote'),
    #   ★ 0번 턴은 **사람의 질문**이다 — 제 질문에 엄지를 누르는 것은 뜻이 없다.
    ({'threadId': 'mine', 'turn': 0, 'vote': 1}, 400, 'bad_turn'),
    ({'threadId': 'mine', 'turn': 9, 'vote': 1}, 400, 'bad_turn'),
    ({'threadId': 'mine', 'turn': -1, 'vote': 1}, 400, 'bad_turn'),
    ({'threadId': 'mine', 'turn': 'x', 'vote': 1}, 400, 'bad_turn'),
    ({'threadId': 'mine', 'turn': True, 'vote': 1}, 400, 'bad_turn'),
    ({'threadId': '', 'turn': 1, 'vote': 1}, 400, 'bad_thread_id'),
    ({'threadId': '../../etc/passwd', 'turn': 1, 'vote': 1}, 400, 'bad_thread_id'),
    ({'threadId': 'nope', 'turn': 1, 'vote': 1}, 404, 'not_found'),
])
def test_rejections(client, world, body, want, code):
    r = post(client, **body)
    assert r.status_code == want, r.text
    assert r.json().get('error') == code, r.text
    assert rows(world) == [], '거절했는데 줄이 적혔다'


def test_reason_too_long(client, world):
    r = post(client, threadId='mine', turn=1, vote=-1, reason='가' * 281)
    assert r.status_code == 400
    assert r.json()['error'] == 'reason_too_long'
    #   ⚠ 다듬은 **뒤** 센다 — 공백으로 부풀린 것은 통과해야 한다.
    ok = post(client, threadId='mine', turn=1, vote=-1, reason='가' * 280 + '   \n')
    assert ok.status_code == 200, ok.text


def test_other_users_thread_is_rejected(client, world):
    """★★★ 남의 가닥. **「없다」와 같은 코드**로 답한다 — 있는지를 알려 주지 않는다."""
    r = post(client, threadId='theirs', turn=1, vote=1)
    assert r.status_code == 404
    assert r.json()['error'] == 'not_found'
    assert rows(world) == []
    #   같은 몸통으로 없는 가닥을 쳐도 **구별할 수 없어야** 한다.
    gone = post(client, threadId='nope', turn=1, vote=1)
    assert (gone.status_code, gone.json()) == (r.status_code, r.json())


def test_error_bodies_never_echo_input(client, world):
    """오류 글이 **들어온 값을 되비추지 않는다** — 응답이 거울이 되면 안 된다."""
    probe = 'ZZ-probe-value-9134'
    for body in ({'threadId': probe, 'turn': 1, 'vote': 1},
                 {'threadId': 'mine', 'turn': 1, 'vote': probe},
                 {'threadId': 'mine', 'turn': probe, 'vote': 1}):
        r = post(client, **body)
        assert probe not in r.text, r.text
        assert 'Traceback' not in r.text


def test_rate_limit(client, world, monkeypatch):
    monkeypatch.setattr(app_mod, '_FEEDBACK_RATE',
                        intake.RateLimit(limit=3, window_s=60.0))
    codes = [post(client, threadId='mine', turn=1, vote=1).status_code
             for _ in range(5)]
    assert codes == [200, 200, 200, 429, 429], codes
    assert len(rows(world)) == 3, '막힌 뒤에도 줄이 적혔다'


def test_rate_limit_is_per_user(world):
    rl = intake.RateLimit(limit=2, window_s=60.0)
    assert [rl.allow('a', now=0), rl.allow('a', now=1), rl.allow('a', now=2)] == \
        [True, True, False]
    assert rl.allow('b', now=2) is True, '다른 사람이 같이 막혔다'
    #   창이 지나면 다시 열린다.
    assert rl.allow('a', now=61) is True


def test_browser_cannot_name_itself(client, world):
    """★★★ 사용자는 **몸통에서 안 읽는다.** 몸통의 `user` 는 무시된다."""
    r = client.post('/api/feedback',
                    json={'threadId': 'theirs', 'turn': 1, 'vote': 1,
                          'user': 'someone-else'},
                    headers=CT)
    assert r.status_code == 404, '몸통의 user 를 믿었다'
    #   머리글로 남을 사칭하는 것은 **BFF 가** 막는다(브라우저 값을 안 넘긴다).
    #   서버만 두고 보면 머리글은 신뢰 경계 **안쪽**이다 — 그 사실을 적어 둔다.
    ok = client.post('/api/feedback', json={'threadId': 'theirs', 'turn': 1, 'vote': 1},
                     headers={**CT, 'x-raven-user': 'someone-else'})
    assert ok.status_code == 200, '머리글은 BFF 가 박는 값이라 서버는 믿는다'


# ── 판 꼬리표 ─────────────────────────────────────────────────────────────────

def test_every_book_and_thread_carries_the_pass_tag(world, monkeypatch):
    """★★★ 돈을 **시각으로 추측해서** 귀속하지 않는다.

    PASS 4 보고에서 16:41 가닥 $0.0566 을 「PASS 3.1 인지 4 인지 못 가린다」고 적어야
    했다 — 장부에 **어느 판인지가 없었기** 때문이다. 하루에 판이 둘 돌면 시각은 답을
    못 준다. 꼬리표는 `_append` 한 곳에서 박으므로 **책 넷이 같이** 받아야 한다.
    """
    monkeypatch.setenv('HUGINN_PASS', 'test-tag')
    assert ledger.pass_tag() == 'test-tag'

    ledger.write(user=ME, thread_id='mine', node='specialist',
                 model='claude-haiku-5-5',
                 usage={'input_tokens': 10, 'output_tokens': 2})
    ledger.write_question(user=ME, thread_id='mine', question='국고 3Y',
                          tools_used=[], sqls=[], prompt_version='x',
                          escalated=False)
    ledger.write_feedback(user=ME, thread_id='mine', turn=1, vote=1)
    ledger.write_view(user=ME, thread_id='mine', source='chat',
                      instrument='KTB3Y', direction='up', horizon='1m',
                      rationale='시험')

    books = [ledger._file(), ledger._book('questions'), ledger._book('feedback'),
             ledger._book('views')]
    for b in books:
        assert b.exists(), f'{b.name} 이 안 적혔다'
        for line in b.read_text(encoding='utf-8').splitlines():
            if line.strip():
                assert json.loads(line).get('pass') == 'test-tag', b.name

    #   가닥 파일도 같은 꼬리표를 든다 — 「이 대화가 어느 판에서 났나」.
    t = threads.create('tagged', ME)
    assert t['pass'] == 'test-tag'


# ── 프롬프트 격리 ─────────────────────────────────────────────────────────────

def test_no_prompt_path_reads_feedback():
    """★★★ 프롬프트를 짓는 어느 길도 **피드백 장부를 안 읽는다.**

    되먹는 날이 오면 가장 먼저 물을 것은 「그 줄이 프롬프트로 가나」다. 지금은 **안
    간다** — 그 사실을 글자로 못 박아 두지 않으면, 「사람이 싫다고 한 답」을 모델에
    보여 주는 코드가 **조용히** 들어온다.
    ⚠ 「읽는 함수를 안 부른다」가 아니라 **「그 이름이 그 파일들에 없다」**로 센다 —
      한 다리 건너 부르는 길까지 막으려면 그쪽이 맞다.
    """
    import pathlib
    import re

    pkg = pathlib.Path(__file__).resolve().parent.parent / 'huginn'
    #   프롬프트·맥락을 짓는 자들. 원장 자신(`ledger.py`)은 쓰는 쪽이라 뺀다.
    builders = ['graph.py', 'llm.py', 'validate.py', 'aggregate.py', 'tools.py',
                'threads.py', 'mask.py']
    banned = re.compile(r'feedback|_book\s*\(\s*[\'"]feedback', re.I)
    for name in builders:
        p = pkg / name
        if not p.exists():
            continue
        src = p.read_text(encoding='utf-8')
        code = re.sub(r'""".*?"""', '', src, flags=re.S)
        code = re.sub(r'^\s*#.*$', '', code, flags=re.M)
        hit = banned.search(code)
        assert hit is None, f'{name} 이 피드백을 읽는다: {hit.group(0) if hit else ""}'

def test_no_prompt_path_reads_golden():
    """★★★ 골든 셋은 **평가 전용**이다. 프롬프트·기억 어느 길도 안 읽는다.

    읽기 시작하면 모델이 **정답지를 보고** 답하게 되고, 그 순간 이 셋은 채점표가 아니라
    **커닝 페이퍼**가 된다 — 점수는 오르는데 제품은 안 좋아지고, **그걸 알아챌 방법이
    없다.** 그래서 글자로 못 박는다.
    ⚠ `evals/` 쪽 코드는 당연히 읽는다 — 세는 것은 **`huginn/` 패키지**뿐이다.
    """
    import pathlib
    import re

    pkg = pathlib.Path(__file__).resolve().parent.parent / 'huginn'
    banned = re.compile(r'golden|evals', re.I)
    for f in sorted(pkg.glob('*.py')):
        src = f.read_text(encoding='utf-8')
        code = re.sub(r'""".*?"""', '', src, flags=re.S)
        code = re.sub(r'^\s*#.*$', '', code, flags=re.M)
        hit = banned.search(code)
        assert hit is None, f'{f.name} 이 골든 셋을 본다: {hit.group(0) if hit else ""}'
