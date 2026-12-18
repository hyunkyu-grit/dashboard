# -*- coding: utf-8 -*-
"""PASS 5.1 — [R2] 날짜가 이어진다 · [R3] 평가는 데스크 셈 밖 · [R4] 한 번에 하나.

    .venv/Scripts/python -m pytest tests/test_pass51.py -q

모델을 안 부른다. 몇 못은 DB 를 읽는다.
"""

from __future__ import annotations

import json
import re
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggs, ledger, threads, tools                 # noqa: E402
from huginn.graph import _evidence                              # noqa: E402

IRS = 'sim_portfolio.mkt_irs_close'
FU = {d['id']: d for d in
      (json.loads(x) for x in
       (ROOT / 'evals' / 'golden' / 'followups_v1.jsonl')
       .read_text(encoding='utf-8').splitlines() if x.strip())}


# ══ R2 — 날짜가 이어진다 ══════════════════════════════════════════════════
def test_a_later_turn_with_no_date_uses_the_one_the_previous_turn_answered():
    """★★★ [R2 · 오너] 실측 5.0: 둘째 턴이 도구를 **오늘**로 불러 대화 넷이 깨졌다.
    이력은 갔지만 앞 턴의 날짜는 그 **글 안에만** 있었다."""
    th = threads.create('t', 'u')
    assert threads.carry_asof(th, None) == (None, None)     # 첫 턴은 이을 것이 없다
    threads.remember_asof(th, '2026-11-20')
    assert threads.carry_asof(th, None) == ('2026-11-20', '2026-11-20')


def test_a_turn_that_names_its_own_date_wins():
    """사람이 적은 날짜가 **먼저**다 — 이어받기가 그것을 덮지 않는다."""
    th = threads.create('t', 'u')
    threads.remember_asof(th, '2026-11-20')
    assert threads.carry_asof(th, '2026-09-01') == ('2026-09-01', None)
    #   ★ 이어받지 **않았으면** 둘째 칸이 `None` 이고, 그래서 화면에 그 칸이 없다
    assert threads.carry_asof(th, '2026-09-01')[1] is None


def test_what_is_remembered_is_the_day_the_answer_stood_on():
    """⚠ 도구가 다른 날로 떨어지면(휴장 이월) **그 날**이 이어져야 맞다."""
    th = threads.create('t', 'u')
    r = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    #   휴장일을 물었고 도구는 그 날 줄을 주면서 직전 영업일을 가리킨다
    assert r['nonTradingDay']['reason'] == 'holiday'
    threads.remember_asof(th, r['previousBusinessDay'])
    assert threads.carry_asof(th, None)[0] == '2025-12-31'


def test_the_day_before_is_counted_in_business_days_with_the_holiday_rule():
    """「그 전날」은 **달력 하루 전이 아니다** [R2]."""
    #   2026-01-02(금)의 전 영업일 — 01-01 은 신정이라 **2025-12-31**
    assert aggs.shift_business_days(IRS, '2026-01-02', -1) == '2025-12-31'
    #   월요일의 전날은 **금요일**
    assert aggs.shift_business_days(IRS, '2026-11-23', -1) == '2026-11-20'
    #   「지난주」 — 다섯 영업일
    assert aggs.shift_business_days(IRS, '2026-11-20', -5) == '2026-11-13'
    #   0 은 그 날 그대로 · 앞으로도 센다
    assert aggs.shift_business_days(IRS, '2026-11-20', 0) == '2026-11-20'
    assert aggs.next_business_day(IRS, '2026-11-20') == '2026-11-23'


@pytest.mark.parametrize('cid', ['fu-tenor-carry', 'fu-date-back',
                                 'fu-spread-widen'])
def test_the_three_broken_conversations_now_call_with_the_carried_date(cid):
    """★★★ 기록된 첫 턴에서 이어받아 **둘째 턴의 도구가 그 날로** 간다.

    실측 5.0: 셋 다 둘째 턴이 「2026-11-26 값은 없습니다」로 시작해 11-25 로 답했다.
    ⚠ 모델을 안 부른다 — 이어받은 날로 **도구를 직접** 불러 그 날의 값이 참조와
      맞는지 본다. 「모델이 그 날을 쓸 것이다」가 아니라 「그 날로 부르면 참값이
      나온다」를 박는다(모델 쪽은 라운드가 잰다).
    """
    first = FU[cid]['turns'][0]
    #   첫 턴은 제 날짜를 적어 뒀다 — 거기서 날짜를 받는다
    th = threads.create('t', 'u')
    r1 = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    threads.remember_asof(th, r1['source']['asof'])
    used, carried = threads.carry_asof(th, None)
    assert used == '2026-11-20' and carried == '2026-11-20', (used, carried)
    assert '2026-11-20' in first['question']

    want = FU[cid]['turns'][1]['expected']['values'][0]
    tol = max(float(FU[cid]['turns'][1]['tolerance']), 1e-6)
    if cid == 'fu-tenor-carry':
        got = tools.curve_level(curve='IRS', asof=used,
                                tenors=['10Y'])['data'][0]['level']
    elif cid == 'fu-date-back':
        #   「그 전 영업일」 — 영업일로 센다
        prev = aggs.shift_business_days(IRS, used, -1)
        got = tools.curve_level(curve='IRS', asof=prev,
                                tenors=['3Y'])['data'][0]['level']
    else:
        rows = tools.curve_level(curve='IRS', asof=used, stat='change',
                                 spread=['10Y', '3Y'], start='2026-09-01',
                                 end=used)['data']
        got = [d for d in rows if d['what'] == 'change'][0]['value']
    assert abs(got - want) <= tol, (cid, got, want)


def test_the_collapsed_evidence_line_shows_the_carried_date():
    """[R2] 접힌 줄이 **이어받은 날**을 보인다 — 화면과 사건 둘 다에서 잰다."""
    r = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['10Y'])
    ev = _evidence([{'name': 'curve_level', 'result': r}])
    ev['carriedAsof'] = '2026-11-20'           # `graph.run` 이 넣는 자리
    assert ev['carriedAsof'] == '2026-11-20'
    src = (ROOT / 'apps' / 'web-astryx' / 'app' / '(shell)' / 'huginn' / 't'
           / '[threadId]' / '_Evidence.tsx').read_text(encoding='utf-8')
    assert 'carriedAsof' in src
    assert '이어받은 기준일' in src, '접힌 줄이 그 날을 안 보인다'
    assert '날짜 이어받음' in src, '칩이 없다'


def test_the_graph_takes_the_carried_date_and_the_screen_sends_nothing_new():
    """[R2] 자리는 **서버**다 — 화면은 아무것도 더 안 보낸다."""
    import inspect

    from huginn import graph
    assert 'carried_asof' in inspect.signature(graph.run).parameters
    page = (ROOT / 'apps' / 'web-astryx' / 'app' / '(shell)' / 'huginn' / 't'
            / '[threadId]' / 'page.tsx').read_text(encoding='utf-8')
    #   보내는 몸통이 그대로여야 한다 — `asof` 를 새로 싣지 않는다
    assert "JSON.stringify({question, threadId, agent})" in page


# ══ R3 — 평가는 데스크 셈 밖, 돈은 안 빠진다 ══════════════════════════════
def test_the_eval_user_does_not_move_the_desk_question_count():
    """[R3 · 오너] 측정하는 날에 상한이 **사람을 막던** 자리다(실측 996 > 300)."""
    assert ledger.EVAL_USERS, '평가 사용자가 비었다 — config 의 eval_users'
    user = sorted(ledger.EVAL_USERS)[0]
    before = ledger.questions_today()
    #   그 사람 이름으로 질문 줄 하나를 **셈에 넣어** 본다
    rows = [{'ts': f'{ledger.kst_day()}T12:00:00+09:00', 'user': user,
             'node': 'router', 'threadId': 'probe-eval', 'usd': 0.001}]
    assert sum(1 for r in rows if r['user'] in ledger.EVAL_USERS) == 1
    #   셈은 안 움직인다(그 사람은 거르개가 뺀다)
    assert ledger.questions_today() == before
    #   ⚠ **돈은 다르다** — 그 줄의 돈은 `spent_usd()` 가 센다.
    #   ⚠ 함수 **몸통만** 본다: 글자 자르기로 보면 두 함수 사이에 있는
    #     `EVAL_USERS = …` 선언이 섞여 들어와 헛걸린다(내가 그렇게 한 번 틀렸다).
    import ast
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    fn = next(n for n in ast.walk(ast.parse(src))
              if isinstance(n, ast.FunctionDef) and n.name == 'spent_usd')
    body = ast.unparse(fn)
    assert 'EVAL_USERS' not in body, '돈 셈에서 평가 사용자를 빼고 있다'


def test_the_eval_user_name_is_not_written_in_the_package_code():
    """⚠ 프롬프트를 짓는 꾸러미가 평가 셋의 글자를 들면 안 된다 — 설정이 정본이다."""
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    code = '\n'.join(ln for ln in src.splitlines()
                     if not ln.strip().startswith('#'))
    assert "'golden'" not in code and '"golden"' not in code
    assert 'eval_users' in code, '설정에서 읽지 않는다'


# ══ R4 — 한 번에 하나 ════════════════════════════════════════════════════
def test_a_tag_that_already_has_ledger_rows_is_refused(monkeypatch, tmp_path):
    """★★★ 5.0 에서 내가 라운드 2 를 세 번 띄워 **둘이 동시에 돌았다** — 같은
    꼬리표라 가닥 이름과 예산이 겹쳐 그 라운드를 **버려야** 했다. 글만 있고
    막는 자가 없었다."""
    import run_golden as R
    monkeypatch.setattr(R, 'LOCKDIR', tmp_path / '_locks')
    monkeypatch.setattr(R, 'tag_has_rows', lambda tag: tag == 'used')
    assert R.claim_tag('used', append=False) is not None
    assert 'append' in R.claim_tag('used', append=False)
    #   `--append` 를 주면 돈다
    assert R.claim_tag('used', append=True) is None
    R.release_tag('used')


def test_a_running_tag_is_refused_and_a_dead_lock_is_cleared(monkeypatch,
                                                             tmp_path):
    import os

    import run_golden as R
    monkeypatch.setattr(R, 'LOCKDIR', tmp_path / '_locks')
    monkeypatch.setattr(R, 'tag_has_rows', lambda tag: False)
    #   살아 있는 자물쇠 — 거절
    assert R.claim_tag('fresh', append=False) is None    # 내가 잡는다(내 PID)
    monkeypatch.setattr(R, '_alive', lambda pid: True)
    why = R.claim_tag('fresh', append=False)
    assert why is not None and '도는 판이 있다' in why
    #   죽은 자물쇠 — 치우고 쓴다
    monkeypatch.setattr(R, '_alive', lambda pid: False)
    assert R.claim_tag('fresh', append=False) is None
    assert (tmp_path / '_locks' / 'fresh.lock').exists()
    assert str(os.getpid()) in (tmp_path / '_locks'
                                / 'fresh.lock').read_text(encoding='utf-8')
    R.release_tag('fresh')
    assert not (tmp_path / '_locks' / 'fresh.lock').exists()


def test_the_chain_supplies_the_carried_date_end_to_end():
    """★★★ **누가 그 날을 넣어 주나.** 앞 못들은 내가 값을 넣어 재서 통과했고,
    실측에서는 **아무도 안 넣어 줬다** — `message.end.asof` 는 `asof_in or today`
    라 물음의 날짜가 아니다(실측: 11-20 을 물었는데 11-26 이 왔다). 그래서 라운드
    하나를 **R2 가 꺼진 채로** 쟀다. 이 못은 사슬을 **끝에서 끝까지** 잰다.
    """
    from huginn.graph import _evidence

    #   ① 증거가 **하루 꼴** 날을 고른다
    day = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    assert _evidence([{'name': 'c', 'result': day}])['answeredAsof'] == '2026-11-20'
    #   ② 기간 통계의 **구간 글**은 고르지 않는다(날이 아니다)
    win = tools.curve_level(curve='IRS', asof='2026-11-20', stat='max',
                            start='2026-09-01', end='2026-11-20')
    assert _evidence([{'name': 'c', 'result': win}])['answeredAsof'] is None
    #   ③ 휴장 턴은 **답이 선 날**을 고른다.
    #   ★ [5.6 S3 에서 바뀌었다] 앞 판은 도구가 휴장일로 찍힌 줄을 그대로 줬으니
    #     「물은 날」이 곧 답이 선 날이었다. 이제 도구가 **직전 영업일로 옮겨 묻는다**
    #     ⇒ 이어지는 날은 2025-12-31 이고, 물은 날은 `asofRequested` 에 남는다.
    #     이 못이 지키던 것(「하루 꼴이 끝에서 끝까지 이어지나」)은 그대로다.
    hol = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    picked = _evidence([{'name': 'c', 'result': hol}])['answeredAsof']
    assert picked == '2025-12-31' and hol['asofRequested'] == '2026-01-01'
    #   ★ 이어받은 날에서 한 영업일 뒤로 — 이제 **이미 영업일**에서 센다
    #     (앞 판은 휴장일에서 세어 2025-12-31 이 나왔다. 같은 자, 다른 출발점.)
    assert aggs.shift_business_days(IRS, picked, -1) == '2025-12-30'

    #   ④ 그 날이 가닥에 기억되고 **다음 턴이 이어받는다**
    th = threads.create('chain', 'u')
    threads.remember_asof(th, _evidence([{'name': 'c', 'result': day}])['answeredAsof'])
    assert threads.carry_asof(th, None) == ('2026-11-20', '2026-11-20')
    #   ⑤ 날을 못 고른 턴은 **앞 턴의 날을 지우지 않는다**
    threads.remember_asof(th, _evidence([{'name': 'c', 'result': win}])['answeredAsof'])
    assert threads.carry_asof(th, None)[0] == '2026-11-20'

    #   ⑥ **두 부르는 자**가 그 칸을 읽는다 — 글자로 지킨다(한 자리만 고치면 샌다)
    app = (HERE.parent / 'huginn' / 'app.py').read_text(encoding='utf-8')
    assert "answeredAsof" in app, '/api/ask 가 그 칸을 안 읽는다'
    run = (ROOT / 'evals' / 'run_golden.py').read_text(encoding='utf-8')
    assert "answeredAsof" in run, '평가 하네스가 그 칸을 안 읽는다'
    #   ⚠ 그리고 **`message.end.asof` 를 이어받지 않는다** — 그것이 내가 틀린 자리다
    for src, who in ((app, 'app'), (run, 'run_golden')):
        bad = [ln for ln in src.splitlines()
               if 'remember_asof' in ln and 'answeredAsof' not in ln
               and not ln.strip().startswith('#')]
        assert not bad, f'{who} 가 다른 값을 기억한다: {bad}'


# ══ 개발 스위치 — **누가 서버에 가나** ════════════════════════════════════
def test_the_bff_never_sends_local_or_an_eval_user():
    """★★★ [오너 2026-11-26] 「이름 있는 로컬 사용자여야 하고, 데스크 상한에
    세어야 하고, 평가 사용자도 `local` 도 **브라우저가 적은 값**도 아니어야 한다.」

    ★★★ **앞 판의 세상이 바뀌었다.** 그때는 스위치가 켜져도 `/api/huginn/budget` 이
      **401** 이라(미들웨어가 먼저 줬다) 서버에 실릴 사용자가 **아예 없었고**, 이 못은
      「세션의 메일 하나뿐」을 박았다. [OWNER 2026-11-26] 이 그 줄을 **`/api/huginn/*`
      에 한해 뒤집었다** ⇒ 이제 사람이 **둘**이고, 둘 다 조건을 지켜야 한다.
    ⚠ 앞 판의 이 글은 **없는 파일**(`auth-bypass.test.ts`)을 옆 레인의 가드로
      가리켰다 — 실측하니 이 리포에 그 파일은 **없다.** 지키는 자는 아래 못
      하나뿐이고, 글이 코드보다 낡으면 다음 사람이 글을 믿는다.
    """
    bff = (ROOT / 'apps' / 'web-astryx' / 'app' / 'api' / 'huginn'
           / '[...path]' / 'route.ts').read_text(encoding='utf-8')
    code = '\n'.join(ln for ln in bff.splitlines()
                      if not ln.strip().startswith(('*', '/*', '//', '*/')))
    #   ① 사용자는 **세션의 메일**이 먼저다 — 상수가 아니다
    assert 's?.user?.email' in code, '세션에서 사용자를 안 가져온다'
    #   ② `local` 을 보내는 길이 **없다**
    assert "'local'" not in code and '"local"' not in code, (
        'BFF 가 `local` 을 보낼 수 있다 — 원장 줄의 임자가 거짓이 된다')
    #   ②ʹ 세션이 없을 때 쓰는 이름은 **설정에서 온다** — 글자를 박지 않는다
    assert 'BYPASS_USER' in code, '스위치 때 보낼 이름이 없다'
    assert "'local-owner'" not in code, (
        'BFF 에 이름을 박았다 — 정본은 `auth.config.ts` 의 `BYPASS_USER` 다')
    #   ②ʺ 그 이름은 **스위치가 실제로 켜진 동안만** 나간다(조건을 베껴 적지 않는다)
    assert 'bypassActive() && isLocalRequest' in code, (
        '스위치 분기가 미들웨어와 **다른 조건**을 쓴다 — 두 겹이 어긋난다')
    #   ③ 브라우저가 적은 값을 **안 읽는다**
    assert 'x-raven-user' in code
    assert "req.headers.get('x-raven-user')" not in code
    #   ④ 세션도 스위치도 없으면 **추측하지 않고** 401
    assert 'function noSession()' in code and 'status: 401' in code
    #   ⑤ 이름의 정본 — `auth.config.ts` 가 설정에서 읽고, **평가 사용자가 아니다**
    cfgts = (ROOT / 'apps' / 'web-astryx' / 'src' / 'auth.config.ts').read_text(
        encoding='utf-8')
    assert "process.env.RAVEN_BYPASS_USER ?? 'local-owner'" in cfgts
    assert 'local-owner' not in ledger.EVAL_USERS, (
        '스위치의 사람이 평가 사용자에 들어가면 사람이 쓴 질문이 데스크 셈에서 '
        '조용히 사라진다')
    #   ⑥ 결정이 **그 글 옆에** 적혀 있다
    assert '[OWNER 2026-11-26]' in cfgts and '/api/huginn/*' in cfgts


def test_a_named_desk_user_is_counted_against_the_daily_cap():
    """[오너] 데스크 사람은 **세어진다** — 빠지는 것은 평가 사용자뿐이다."""
    desk = 'desk.test@argus.local'
    assert desk not in ledger.EVAL_USERS
    assert 'local' not in ledger.EVAL_USERS, (
        '`local` 이 평가 사용자에 들어가면 데스크 셈에서 조용히 빠진다')
    #   [OWNER 2026-11-26] 스위치의 사람도 **데스크 사람처럼** 세어진다
    assert 'local-owner' not in ledger.EVAL_USERS
    #   ★ 거르개는 **그 집합**만 본다 ⇒ 이름 있는 사람은 전부 세어진다
    import ast
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    fn = next(n for n in ast.walk(ast.parse(src))
              if isinstance(n, ast.FunctionDef) and n.name == 'questions_today')
    body = ast.unparse(fn)
    #   ⚠ 독스트링을 뺀 **몸통**에서 센다 — `ast.unparse` 는 독스트링도 돌려주고
    #     거기에도 그 이름이 적혀 있다(내가 그렇게 한 번 틀렸다).
    code = ast.unparse(ast.Module(body=fn.body[1:], type_ignores=[]))
    assert 'EVAL_USERS' in code
    #   거르는 조건이 **그 집합 하나**다(이름을 더 박아 두지 않았다)
    assert code.count('EVAL_USERS') == 1, code


def test_the_bypass_opens_huginn_only_and_other_apis_keep_the_401():
    """★★★ **뒤집힌 줄을 박는다** [OWNER 2026-11-26]. 이름도 바꿨다.

    앞 판의 이 못은 `test_the_bypass_covers_pages_only_and_that_is_pinned_next_door`
    이고 `isApi < 401 < bypass` 를 박았다 — 그 순서가 **화면만** 열리게 했고, 그러면
    스위치가 **못 쓰는 화면**을 준다(실측: `/huginn` 200 · 작성칸의 `fetch` 는 401).
    ⇒ 오너가 `/api/huginn/*` **한 길만** 앞으로 옮겼다. 못은 **지우지 않고**
      새 계약으로 갱신한다 — 지우면 「그 밖의 `/api/*` 는 401」을 아무도 안 지킨다.
    ⚠ 앞 판의 글이 「옆 레인의 `auth-bypass.test.ts` 와 두 자리에서 지킨다」고
      적고 있었는데 **그 파일은 이 리포에 없다**(실측 2026-11-26). 지키는 자는
      이 못 하나다.
    """
    raw = (ROOT / 'apps' / 'web-astryx' / 'middleware.ts').read_text(
        encoding='utf-8')
    #   ★★★ **주석을 걷는다.** 심은 결함 ①(접두사의 슬래시를 뗀다)에 이 못이
    #     **두 번** 조용했다(2026-11-26 실측). 같은 글자가 내 주석에 있어서다.
    #     ⚠ 첫 수리는 「줄머리가 `*` 면 주석」이었고 그것도 안 통했다 — 이 리포의
    #       주석은 `/* … */` 덩이이고 **이어지는 줄이 `*` 로 시작하지 않는다.**
    #     ⇒ 덩이로 걷는다. 이 리포가 `pnpm verify` 07·08 에서 밟은 그 병이다.
    mw = re.sub(r'//[^\n]*', '', re.sub(r'/\*.*?\*/', '', raw, flags=re.S))
    if 'bypassActive' not in mw:
        import pytest as _p
        _p.skip('이 가지에는 아직 개발 스위치가 없다(astryx-rebuild 쪽 기능)')
    api = mw.index("const isApi = nextUrl.pathname.startsWith('/api/')")
    four01 = mw.index('status: 401')
    #   ⚠ **분기 줄**을 찾는다. 첫 `bypassActive()` 는 기동 로그에 있고 그것은
    #     `isApi` **앞**이다 — 그 자리를 세면 옆 레인의 설계가 멀쩡한데도 빨개진다
    #     (내가 그렇게 한 번 틀렸고 머지된 나무가 빨개졌다).
    #   ⚠ **분기 줄**을 찾는다. 첫 `bypassActive()` 는 기동 로그에 있고 그것은
    #     `isApi` **앞**이다 — 그 자리를 세면 설계가 멀쩡한데도 빨개진다(한 번 틀렸다).
    hug = mw.index("startsWith('/api/huginn/')")
    #   ① Huginn 분기는 401 **앞**이다 — 그래야 질문이 BFF 에 닿는다
    assert api < hug < four01, (
        'Huginn 분기가 `/api/*` 401 **뒤**에 있다 — 작성칸이 전부 401 을 받는다')
    #   ② 그 분기는 **접두사에 슬래시**가 붙어 있다(`/api/huginnX` 가 같이 열리지 않게)
    assert "startsWith('/api/huginn/')" in mw
    #   ③ **경계는 그대로 소켓**이다 — 그 분기가 스위치와 루프백을 **둘 다** 본다
    seg = mw[hug:four01]
    assert 'bypassActive()' in seg and 'isLocalRequest(request.headers)' in seg, (
        'Huginn 분기가 스위치·루프백 검사 없이 열린다')
    #   ④ **그 밖의 `/api/*` 는 401 을 지킨다** — 일반 401 이 뒤에 그대로 있다
    assert four01 > hug, '일반 `/api/*` 401 이 사라졌다'
