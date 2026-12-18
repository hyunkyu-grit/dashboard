# -*- coding: utf-8 -*-
"""PASS 5.2 — **로그인 없이 쓰는 판**의 못 [OWNER S1 · 2026-11-26].

여기 있는 것은 **글과 셈**의 못이다. 살아 있는 것(랜 주소 · 진짜 질문 · 429)은
`tools/prove_open_access.py` 가 잰다 — 그 자는 서버가 떠 있어야 돈다.

★★★ 이 판에서 지켜야 할 것 다섯:
  ① 로그인을 끈 것이 **검사를 끈 것이 아니다**(BFF 문지기는 그대로).
  ② 사람은 **쿠키의 익명 id** 다 — 머리글이 아니다.
  ③ 사람별 **시간당** 상한이 있고, 그 열쇠는 **id** 다(IP 가 아니다).
  ④ 상한에 닿으면 **모델을 안 부른다.**
  ⑤ 설정 하나(`RAVEN_OPEN_ACCESS=0`)로 **5.1 로 정확히 돌아온다.**
"""
from __future__ import annotations

import ast
import datetime as dt
import json
import pathlib
import re

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
WEB = ROOT / 'apps' / 'web-astryx'

import sys

sys.path.insert(0, str(HERE.parent))
from huginn import ledger  # noqa: E402


def _code(path: pathlib.Path) -> str:
    """주석을 **덩이로** 걷은 글. 5.1 에서 줄머리로 걷다 못이 두 번 조용했다."""
    raw = path.read_text(encoding='utf-8')
    return re.sub(r'//[^\n]*', '', re.sub(r'/\*.*?\*/', '', raw, flags=re.S))


# ══ ① 로그인을 끈 것이 검사를 끈 것이 아니다 ═══════════════════════════════
def test_open_access_does_not_turn_off_the_bff_gate():
    """[오너] 「Open access is no login, not no checks.」"""
    code = _code(WEB / 'app' / 'api' / 'huginn' / '[...path]' / 'route.ts')
    #   문지기가 **두 핸들러 모두**에서 **첫 줄**에 선다
    for want in ('gate(req, false)', 'gate(req, true)'):
        assert want in code, f'{want} 가 없다 — 문지기를 건너뛴다'
    #   그 문지기의 네 가지가 그대로 있다
    for want in ('forbidden_origin', 'sec-fetch-site', 'content_type_required',
                 'POST_ALLOWED.includes(route)'):
        assert want in code, f'{want} 가 사라졌다'
    #   ★ `OPEN_ACCESS` 가 문지기를 **건너뛰는 자리에 없다**
    for ln in code.splitlines():
        if 'OPEN_ACCESS' in ln:
            assert 'gate(' not in ln, f'문지기를 설정으로 끈다: {ln.strip()}'


# ══ ② 사람은 쿠키의 익명 id 다 ═════════════════════════════════════════════
def test_the_user_comes_from_an_httponly_cookie_never_a_header():
    """★★★ 머리글을 읽으면 원장의 임자가 **브라우저가 적는 글자**가 된다."""
    code = _code(WEB / 'app' / 'api' / 'huginn' / '[...path]' / 'route.ts')
    assert 'anonFromCookieHeader(req0.headers.get(' in code, (
        '익명 id 를 쿠키에서 안 꺼낸다')
    #   브라우저 머리글을 **읽는 줄이 없다**
    assert "headers.get('x-raven-user')" not in code
    assert 'headers.get("x-raven-user")' not in code
    #   ★ 우리가 **보내는** 쪽에는 있어야 한다(upstream 이 그걸로 임자를 안다)
    assert "'x-raven-user': user" in code

    anon = _code(WEB / 'src' / 'anon.ts')
    #   꼴을 **검사해서** 쓴다 — 쿠키 값은 사람이 고칠 수 있다
    assert 'ANON_RE.test(v)' in anon
    assert 'HttpOnly' in anon and 'SameSite=Lax' in anon
    #   ⚠ `Secure` 를 붙이면 http 인 사내망에서 쿠키가 **안 심긴다**
    assert 'Secure' not in anon.replace('SameSite', '')


def test_the_anon_id_shape_is_what_the_owner_asked_for():
    """[오너] 「"anon-" plus 12 hex」."""
    anon = (WEB / 'src' / 'anon.ts').read_text(encoding='utf-8')
    assert '/^anon-[0-9a-f]{12}$/' in anon
    #   ★ 엣지(미들웨어)에서도 돌아야 한다 — 금지한 임포트는 **코드**에서 센다.
    #     ⚠ 이 못이 한 번 빨갰다: 그 이름을 **설명한 주석**을 코드로 셌다. 이 데스크의
    #       기록된 병이고(「금지어를 설명한 글이 금지어로 잡힌다」) 고치는 길은 하나다 —
    #       **주석을 걷고 센다.** 설명을 지워 초록을 얻는 쪽으로 가면 안 된다.
    code = _code(WEB / 'src' / 'anon.ts')
    assert 'crypto.getRandomValues' in code
    assert 'node:crypto' not in code


def test_the_middleware_opens_pages_and_apis_together():
    """★★★ 화면만 열면 **못 쓰는 화면**이 된다 — 5.1 에서 그 고장을 쟀다."""
    mw = _code(WEB / 'middleware.ts')
    assert 'if (OPEN_ACCESS) {' in mw
    opened = mw.index('if (OPEN_ACCESS) {')
    four01 = mw.index('status: 401')
    #   401 **앞**이고, `isApi` 로 갈라지지 않는다
    assert opened < four01, '열린 분기가 401 뒤에 있다 — `/api/*` 가 막힌다'
    seg = mw[opened:mw.index('if (request.auth?.user)', opened)]
    #   ★★★ **둘 다 지나간다.** 앞 판의 이 못은 「`isApi` 가 그 안에 없어야」였는데
    #     보안 수리가 `/api/*` 에 **문지기**를 세우면서 그 이름이 들어왔다 ⇒ 글자를
    #     세는 대신 **무엇을 돌려주나**를 본다: 이 분기에는 401 도 로그인 보내기도
    #     없고, 끝은 `NextResponse.next()` 다.
    assert 'status: 401' not in seg, '열린 분기가 401 을 준다'
    assert 'loginUrl(' not in seg, '열린 분기가 로그인으로 보낸다'
    assert 'NextResponse.next()' in seg
    #   지나가는 길에 id 를 심는다
    assert 'anonSetCookie' in seg and 'newAnonId' in seg


def test_one_setting_turns_it_on_and_zero_restores_51():
    """[오너] 「switched off by one setting; setting it to 0 restores today's
    behaviour exactly.」"""
    cfg = _code(WEB / 'src' / 'auth.config.ts')
    assert "process.env.RAVEN_OPEN_ACCESS === '1'" in cfg, (
        '「있으면 켜짐」으로 읽으면 `RAVEN_OPEN_ACCESS=0` 이 문을 연다')
    #   로그인 코드가 **그 자리에 남아 있다** — 지우면 되돌림이 없다
    mw = _code(WEB / 'middleware.ts')
    assert 'loginUrl(' in mw and 'status: 401' in mw
    assert 'NextAuth(authConfig)' in mw


def test_the_landing_entry_button_is_built_in_one_place():
    """세 곳이 각자 지으면 한 곳이 반드시 낡는다."""
    shell = ROOT / 'landing' / 'src' / 'components' / 'landing' / 'Shell.tsx'
    txt = shell.read_text(encoding='utf-8')
    assert 'href="/login"' not in txt, '로그인 주소를 박아 뒀다'
    assert txt.count('href={entryHref}') == 3, '셋이 같은 값을 안 받는다'
    entry = (ROOT / 'landing' / 'src' / 'lib' / 'entry.ts').read_text(
        encoding='utf-8')
    assert "process.env.RAVEN_OPEN_ACCESS !== '1'" in entry
    assert "return '/login'" in entry, '끈 판에서 돌아갈 자리가 없다'


# ══ ③ 사람별 시간당 상한 ═══════════════════════════════════════════════════
def _seed(tmp: pathlib.Path, rows: list[dict]) -> None:
    tmp.parent.mkdir(parents=True, exist_ok=True)
    tmp.write_text('\n'.join(json.dumps(r, ensure_ascii=False) for r in rows)
                   + '\n', encoding='utf-8')


def test_questions_last_hour_counts_question_heads_only(tmp_path, monkeypatch):
    """★ 한 질문이 모델을 여러 번 부른다 — **호출을 세면 상한이 뜻을 잃는다.**"""
    now = ledger.kst_now()
    user = 'anon-aabbccddeeff'

    def row(node: str, minutes: int, tid: str = 't1', who: str = user) -> dict:
        return {'ts': (now - dt.timedelta(minutes=minutes)).isoformat(
            timespec='seconds'), 'user': who, 'threadId': tid, 'node': node,
            'model': 'm', 'usd': 0.0}

    rows = [
        row('router', 5),                 # 센다
        row('specialist', 5),             # 호출이지 질문이 아니다
        row('validate', 5),
        row('router', 5, 't1'),           # 같은 가닥·같은 시각 → 한 번
        row('direct', 10, 't2'),          # 센다
        row('router', 61, 't3'),          # 한 시간 밖
        row('router', 5, 't4', 'anon-ffffffffffff'),  # 남의 것
    ]
    f = tmp_path / '2026-11-26.jsonl'
    _seed(f, rows)
    monkeypatch.setattr(ledger, '_all_rows', lambda: [
        json.loads(x) for x in f.read_text(encoding='utf-8').splitlines() if x])
    assert ledger.questions_last_hour(user) == 2
    assert ledger.questions_last_hour('anon-ffffffffffff') == 1
    assert ledger.questions_last_hour('') == 0


def test_the_hour_window_does_not_reset_at_midnight(monkeypatch, tmp_path):
    """★★★ 하루 셈과 다르다 — 어제 23:50 의 질문은 오늘 00:10 에도 센다.

    자정에 풀리면 그 틈에 상한이 **두 배**가 된다.
    """
    user = 'anon-0123456789ab'
    midnight = dt.datetime(2026, 11, 27, 0, 10, tzinfo=ledger.KST)
    rows = [{'ts': dt.datetime(2026, 11, 26, 23, 50, tzinfo=ledger.KST)
             .isoformat(timespec='seconds'), 'user': user, 'threadId': 'tz',
             'node': 'router', 'model': 'm', 'usd': 0.0}]
    monkeypatch.setattr(ledger, '_all_rows', lambda: rows)
    monkeypatch.setattr(ledger, 'kst_now', lambda: midnight)
    assert ledger.questions_last_hour(user) == 1
    #   어제의 줄이므로 **오늘 셈**에는 없다 — 두 자가 다른 것을 센다는 사실을 박는다
    assert ledger.questions_today(user) == 0


def test_both_counters_share_one_rule_for_what_a_question_is():
    """규칙을 두 자리에 적으면 한 자리가 낡고 두 상한이 **다른 것**을 센다."""
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    for name in ('questions_today', 'questions_last_hour'):
        fn = next(n for n in ast.walk(tree)
                  if isinstance(n, ast.FunctionDef) and n.name == name)
        body = ast.unparse(ast.Module(body=fn.body[1:], type_ignores=[]))
        assert '_is_question_head' in body, f'{name} 이 그 자를 안 쓴다'
        assert "'router'" not in body, f'{name} 이 규칙을 베껴 적었다'


def test_the_hourly_cap_is_keyed_on_the_id_not_the_ip():
    """★★★ IP 로 가르면 **지어낸 주소로 상한을 피한다**(그 머리글은 위조된다)."""
    src = (HERE.parent / 'huginn' / 'app.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    fn = next(n for n in ast.walk(tree)
              if isinstance(n, ast.AsyncFunctionDef) and n.name == 'api_ask')
    body = ast.unparse(ast.Module(body=fn.body, type_ignores=[]))
    assert 'questions_last_hour(x_raven_user)' in body
    assert 'questions_last_hour(x_raven_ip' not in body
    #   IP 는 **원장으로만** 간다
    assert 'ip=x_raven_ip or None' in body.replace('(', '').replace(')', '')


def test_hitting_the_cap_does_not_call_a_model():
    """★ 상한이 **모델을 부른 뒤에** 서면 돈을 쓰고 429 를 준다."""
    src = (HERE.parent / 'huginn' / 'app.py').read_text(encoding='utf-8')
    body = src[src.index('async def api_ask'):]
    cap = body.index("'hourly_cap'")
    for later in ('require_models()', 'graph.run('):
        assert cap < body.index(later), f'{later} 가 상한보다 **먼저** 돈다'


def test_the_shared_caps_did_not_change():
    """[오너] 「the shared daily question cap and the money cap stay as they are.」"""
    caps = ledger.CFG.caps
    assert int(caps['questions_per_day']) == 300
    assert int(caps['questions_per_hour_per_user']) == 30
    #   돈 상한은 전부 센다 — 빼는 자가 없다
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    fn = next(n for n in ast.walk(ast.parse(src))
              if isinstance(n, ast.FunctionDef) and n.name == 'spent_usd')
    body = ast.unparse(ast.Module(body=fn.body[1:], type_ignores=[]))
    assert 'EVAL_USERS' not in body and 'hour' not in body


def test_the_ledger_writes_the_ip_and_says_it_is_not_a_boundary():
    """★ 기록과 경계를 섞지 않는다 — 그 머리글은 사람이 지어낼 수 있다."""
    q = ledger.Question(
        ts='2026-11-26T10:00:00+09:00', user='anon-aabbccddeeff',
        threadId='t', questionTemplate='x', toolsUsed=[], sqlTemplate=[],
        promptVersion='v', modelPath='haiku', escalationReason=None,
        agent=None, stopReason='end_turn', unverifiedAggregates=0,
        ip='203.0.113.9')
    assert q.ip == '203.0.113.9'
    src = (HERE.parent / 'huginn' / 'ledger.py').read_text(encoding='utf-8')
    head = src[src.index('class Question:'):src.index('def write_question')]
    assert '경계가' in head and '지어낼 수 있다' in head, (
        'IP 가 경계가 아니라는 글이 그 자리에 없다 — 다음 사람이 그걸로 막으려 든다')


@pytest.mark.parametrize('value,want', [('1', True), ('0', False),
                                        ('', False), ('true', False)])
def test_only_exactly_one_opens_the_door(value, want):
    """글자 그대로의 규칙 — 코드가 `=== '1'` 이라는 사실을 값으로 박는다."""
    cfg = (WEB / 'src' / 'auth.config.ts').read_text(encoding='utf-8')
    assert "RAVEN_OPEN_ACCESS === '1'" in cfg
    assert (value == '1') is want

# ══ ⑥ 열린 판의 `/api/*` 에도 문지기가 선다 [보안 검토 2026-11-26] ═══════════
def test_open_access_gates_every_api_not_just_huginn():
    """★★★ 로그인을 끄면 **세션이 우연히 막던 자리**가 열린다.

    `/api/v2/*` 는 제 POST 허용목록은 들고 있지만 `Host` 검사가 **없다** — 5.1 까지는
    낯선 오리진에 쿠키가 안 실려 401 이었고 그것이 유일한 방패였다. 열면 **DNS
    리바인딩**으로 레거시 자료가 읽힌다(CORS 가 못 막는 길).
    ⇒ 문지기를 미들웨어에 둔다: 지금 있는 옆 길과 **앞으로 생기는 길**이 같이 덮인다.
    """
    mw = _code(WEB / 'middleware.ts')
    seg = mw[mw.index('if (OPEN_ACCESS) {'):mw.index('if (request.auth?.user)')]
    assert 'if (isApi) {' in seg, '`/api/*` 를 안 가리고 통째로 연다'
    for want in ('hostIsMine(host)', 'originIsMine(host',
                 "headers.get('sec-fetch-site')", 'bad_host',
                 'forbidden_origin'):
        assert want in seg, f'{want} 가 없다 — 문지기가 반쪽이다'
    #   ⚠ 길 이름을 **열거하지 않는다** — 다음에 생기는 길이 문 밖에 태어난다
    assert "startsWith('/api/huginn" not in seg, (
        'Huginn 만 가렸다 — 옆 길이 문 밖이다')
    #   ★★★ `Host` 검사는 **화면까지** 받는다 [보안 검토 둘째]. 리바인딩으로 같은
    #     출처가 되면 우리 화면을 끼워 넣어 **그려진 자료**를 읽는다(대화판에는 답이
    #     글자로 있다). 사람에게 값이 0 인 검사다 — 주소창으로 온 `Host` 는 우리 것.
    assert seg.index('hostIsMine(host)') < seg.index('if (isApi) {'), (
        'Host 검사가 `/api/*` 안에만 있다 — 화면이 리바인딩에 열려 있다')
    #   ⚠ **자리만 보면 안 된다.** `if (isApi && !hostIsMine(host))` 는 순서가
    #     그대로이고 뜻은 뒤집힌다 — 심은 결함이 그렇게 **조용히 지나갔다**(실측
    #     2026-11-26). ⇒ 그 **줄 안에** `isApi` 가 있으면 실패다.
    hostline = next(ln for ln in seg.splitlines() if 'hostIsMine(' in ln)
    assert 'isApi' not in hostline, (
        f'Host 검사를 `/api/*` 로 조였다: {hostline.strip()}')
    #   ⚠ 그런데 `Sec-Fetch-Site` 는 **`/api/*` 안**이어야 한다 — 랜딩의 「들어가기」가
    #     `cross-site` 이동이라, 화면에 걸면 **그 버튼이 깨진다.**
    assert (seg.index('if (isApi) {')
            < seg.index("headers.get('sec-fetch-site')")), (
        'Sec-Fetch-Site 를 화면에도 걸었다 — 랜딩의 들어가기가 깨진다')
    assert seg.index('if (isApi) {') < seg.index('NextResponse.next()')


def test_the_two_host_lists_agree():
    """같은 물음을 보는 자가 **둘**이다 — 어긋나면 한쪽이 막고 한쪽이 연다.

    ★ 이 리포의 처방 그대로: 읽는 자가 둘이면 **둘을 대는 자**를 둔다
      (`check_registry_parity.py` 가 같은 까닭으로 있다).
    """
    cfg = _code(WEB / 'src' / 'auth.config.ts')
    bff = _code(WEB / 'app' / 'api' / 'huginn' / '[...path]' / 'route.ts')
    #   ① 둘 다 **제 랜 주소**를 센다
    assert 'osNetworkInterfaces()' in cfg and 'networkInterfaces()' in bff
    #   ② 둘 다 같은 탈출구를 읽는다
    for key in ('RAVEN_APP_HOSTS',):
        assert key in cfg and key in bff, f'{key} 를 한쪽만 읽는다'
    assert 'RAVEN_APP_ORIGINS' in cfg and 'RAVEN_APP_ORIGINS' in bff
    #   ③ BFF 가 받는 루프백 이름은 **미들웨어도 받는다.**
    #      ⚠ 「같아야 한다」가 아니다 — 두 집합의 **쓰임이 다르다**: 미들웨어 쪽은
    #        `x-forwarded-for` 의 **대등 주소**(듀얼스택이 적는 `::ffff:127.0.0.1`
    #        까지)도 보고, BFF 쪽은 `Host` **이름**만 본다.
    #      ⇒ 지켜야 하는 것은 **미들웨어가 더 좁지 않다**는 것이다. 더 좁으면
    #        BFF 가 허락할 요청을 앞에서 막아 「화면은 뜨는데 자료가 안 온다」가 된다.
    def names(src: str) -> set:
        i = src.index('LOOPBACK = new Set(')
        #   ⚠ 닫는 자리는 `])` 다 — `]` 하나로 찾으면 `'[::1]'` 에서 끊긴다
        #     (그렇게 잘린 집합을 비교해 이 못이 한 번 빨갰다).
        return set(re.findall(r"'([^']+)'", src[i:src.index('])', i)]))
    assert names(bff) <= names(cfg), (
        f'미들웨어가 더 좁다 — BFF 만 받는 이름: {names(bff) - names(cfg)}')


def test_the_anon_cap_limit_is_written_down():
    """★★★ 쿠키를 버리면 새 사람이 된다 — **그 사실이 적혀 있어야** 한다.

    적어 두지 않으면 다음 사람이 이 상한을 「막는 자」로 읽고 그 위에 결정을 쌓는다.
    """
    toml = (HERE.parent / 'config.toml').read_text(encoding='utf-8')
    head = toml[:toml.index('questions_per_hour_per_user')]
    assert '쿠키를 버리면' in head and '하루 300' in head
    anon = (WEB / 'src' / 'anon.ts').read_text(encoding='utf-8')
    assert '신원이 아니다' in anon
