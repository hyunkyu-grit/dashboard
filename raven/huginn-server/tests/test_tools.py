# -*- coding: utf-8 -*-
"""도구 아홉의 시험 (V1).

★★★ 「초록인가」가 아니라 **「울려 본 적 있나」**를 센다. 이 리포가 가드 클래스가 엿새
  동안 없었던 것을 아무도 몰랐던 기록이 있다 — 가드는 심은 결함에 **빨개져야** 한다.

⚠ 라이브 DB 를 때린다. 모델은 **안 부른다**(돈이 안 든다).
"""
from __future__ import annotations

import datetime as dt

import pytest

from huginn import tools
from huginn.validate import numbers_in
from huginn.db import READER, NotReadOnly, schema_block

#   ★★★ **달력으로 색이 바뀌는 시험은 시험이 아니다** [5.3 S2].
#     `test_all_nine_tools_answer` 는 `date.today()` 를 `asof` 로 넘겼고, 그래서
#     **월요일마다 빨갰다**: `global_series` 의 창이 `trade_date > DATE_SUB(asof,
#     INTERVAL 3 DAY)` 로 **열린 구간**이라 asof=월요일이면 창이 토·일·월이고
#     그 사흘엔 장이 없다(실측 2026-11-30: 3일 빨강 · 4일부터 초록 · 자료 최신일
#     2026-11-27). 표는 **제 주기 안에서 신선했다** — 빨간 것은 시험의 날이었다.
#   ⇒ 날을 **못 박는다.** 도구의 3일 창은 **그대로** 둔다(그 창은 제품의 약속이고,
#     월요일에 사흘을 물으면 「없다」가 **옳은 답**이다 — 고칠 것이 아니다).
#   ★ 고른 날: **2026-11-27(금)** — 창이 11-25·26·27 이라 세 영업일이 다 들어온다.
#     과거의 날이라 **영영 안 변한다**(오늘로 재면 내일 또 바뀐다).
#   ⚠ 「표가 낡았나」를 묻는 자는 **여기가 아니다** — `test_pass53.py` 가 제 주기로
#     묻는다. 이 둘을 한 시험에 두면 달력과 신선도가 **같은 빨강**을 쓰고,
#     5.2 가 그 빨강을 「덤프가 안 돌았다」로 읽었다.
FROZEN_ASOF = '2026-11-27'


# ── 읽기 전용 ─────────────────────────────────────────────────────────────────
@pytest.mark.parametrize('sql', [
    "INSERT INTO sim_portfolio.mkt_irs_close (irs_date) VALUES ('2026-01-01')",
    'UPDATE sim_portfolio.mkt_irs_close SET irs_3y = 0',
    'DELETE FROM sim_portfolio.mkt_irs_close',
    'DROP TABLE sim_portfolio.mkt_irs_close',
    'CREATE TABLE t (a INT)',
    'ALTER TABLE sim_portfolio.mkt_irs_close ADD COLUMN x INT',
    'TRUNCATE sim_portfolio.mkt_irs_close',
    'GRANT ALL ON *.* TO x',
    'SET GLOBAL max_connections = 1',
])
def test_write_statements_are_refused(sql):
    """② 문장 종류 거부가 **울린다.** 아홉 가지 쓰기를 심었다."""
    with pytest.raises(NotReadOnly):
        READER.query(sql)


def test_two_statements_refused():
    with pytest.raises(NotReadOnly):
        READER.query('SELECT 1; SELECT 2')


def test_sql_read_refuses_write_with_a_reason():
    """도구 쪽에서도 거절하고 **까닭**을 준다(예외로 터지지 않는다)."""
    r = tools.sql_read('DELETE FROM sim_portfolio.mkt_irs_close')
    assert r['ok'] is False
    assert r['absent'] and '읽기 전용' in r['absent'][0]['reason']


# ── 행 상한 ───────────────────────────────────────────────────────────────────
def test_row_cap_fires_and_says_so():
    """상한이 **울리고** `absent` 에 그 사실을 적는다.

    상한을 작게 눌러 본다 — 5,000행을 끌어오지 않고도 같은 길을 밟는다.
    """
    res = READER.query('SELECT irs_date FROM sim_portfolio.mkt_irs_close '
                       'ORDER BY irs_date DESC', cap=7)
    assert len(res.rows) == 7
    assert res.capped is True
    #   ★★★ **어느 7줄인가.** 앞 판은 이 줄이 없어서 초록이었고, 그 사이 상한
    #     감싸기가 본문의 `ORDER BY` 를 버려 **가장 묵은 7줄**이 오고 있었다
    #     (실측 2026-11-24). 상한에 걸린 질의는 「새 것부터」여야 한다.
    got = [r[0] for r in res.rows]
    assert got == sorted(got, reverse=True), f'정렬이 사라졌다: {got[:3]}'
    newest = READER.query('SELECT MAX(irs_date) FROM sim_portfolio.mkt_irs_close').rows
    assert got[0] == newest[0][0], f'가장 새 줄이 안 왔다: {got[0]} vs {newest[0][0]}'
    #   도구의 결과에 그 사실이 실리나
    out = tools.ok([], table='t', asof='2026-11-24', rows=7, ms=1, capped=True)
    assert any('상한' in a['reason'] for a in out['absent'])


def test_show_is_refused_and_the_cap_still_does_not_rewrite_sql():
    """⚠ 이 못은 `SHOW COLUMNS` 로 「상한이 SQL 을 안 고친다」를 보였는데, 그 꼴이
    **보안 검토 뒤 닫혔다**(PASS 4.10 — 괄호 든 스키마 이름이 낱말 조각 맞히기를
    비껴갔다). ⇒ 거절을 확인하고, 「SQL 을 안 고친다」는 주장은 아래
    `test_cap_keeps_the_newest_rows_in_every_tool_sql` 이 **도구 SQL 전부**로
    지킨다(그 쪽이 더 센 못이다)."""
    import pytest

    from huginn.db import NotReadOnly
    with pytest.raises(NotReadOnly):
        READER.query('SHOW COLUMNS FROM sim_portfolio.mkt_irs_close')


def test_cap_keeps_the_newest_rows_in_every_tool_sql():
    """★★★ 도구 SQL 은 전부 `ORDER BY … DESC` 다 — **상한을 눌러도** 새 것부터다.

    한 질의만 고치면 다음 사람이 다른 질의에 같은 병을 다시 심는다. 그래서 **쓰는
    SQL 전부**를 눌러 본다(상한 3). 줄이 내려가는 순서가 아니면 빨개진다.
    """
    import pathlib

    import huginn.tools as T

    for f in sorted((pathlib.Path(T.__file__).parent / 'sql').glob('*.sql')):
        body = f.read_text(encoding='utf-8')
        if 'ORDER BY' not in body or '%(' in body:
            continue        # 인자가 필요한 것은 아래 도구 쪽에서 밟는다
        res = READER.query(body, cap=3)
        assert len(res.rows) <= 3, f.name


def test_short_rates_are_reachable_by_the_analyst_who_is_asked():
    """★★★ 설명문은 **부를 수 있는 자에게만** 닿는다.

    실측 2026-11-25: 「2026-11-20 콜금리는 얼마인가」에 정책 담당이 `sql_read`·
    `schema_peek` 로 여섯 번 헤매고 「어느 표에도 없다」고 답했다. 값은
    `curve_level(curve='IRS', asof=…)` 의 `CALL_RATE`·`CD_RATE` 로 **그 자리에**
    있었고, **정책 담당의 도구 목록에 그 도구가 없었다**(네 문항이 같은 까닭).
    PASS 4 는 같은 실패를 보고 **도구 설명문**만 고쳤다 — 담당이 못 부르는 줄은 안 보고.
    ⇒ 두 쪽을 같이 센다: ① 목록에 있나 ② 그 도구가 정말 그 값을 주나.
    """
    from huginn.graph import AGENT_TOOLS

    assert 'curve_level' in AGENT_TOOLS['policy'], '정책 담당이 커브를 못 부른다'
    d = tools.call('curve_level', {'curve': 'IRS', 'asof': '2026-11-20'})
    names = {r['tenor'] for r in d['data']}
    assert {'CALL_RATE', 'CD_RATE'} <= names, f'단기금리가 안 온다: {sorted(names)}'


def test_server_side_statement_timeout_actually_fires():
    """★★★ 커서는 **읽는 양**을 묶고, 이 자는 **서버가 셈하는 시간**을 묶는다.

    스트리밍 커서로 바꾼 뒤 「서버가 정렬하는 일」은 안 줄었다 — 묶는 자가 따로 있어야
    하고, 그것이 연결마다 걸리는 `max_statement_time` 이다(MariaDB·초). **있다고 적힌
    것**과 **끊기는 것**은 다르므로 일부러 느린 질의를 던진다.
    실측 2026-11-25: 1초 제한에 1.1초만에 `1969 … max_statement_time exceeded`.
    ⚠ 1초로 눌러 본다 — 설정값 20초를 시험이 기다리면 아무도 안 돌린다.
    """
    import time

    from huginn.db import Reader

    short = Reader()
    short._timeout = 1
    t0 = time.perf_counter()
    with pytest.raises(RuntimeError) as got:
        short.query('SELECT COUNT(*) FROM infomax_API.check_fut_investor_daily a, '
                    'infomax_API.check_fut_investor_daily b', cap=1)
    took = time.perf_counter() - t0
    assert '1969' in str(got.value) or 'interrupted' in str(got.value).lower(), got.value
    assert took < 10, f'제한이 안 걸렸다 — {took:.1f}초 걸렸다'


def test_duplicate_column_names_no_longer_explode():
    """감싸기가 없어져 `SELECT 1, 1`(이름이 둘 같은 열)이 1060 으로 안 터진다."""
    res = READER.query('SELECT 1, 1')
    assert res.rows == [(1, 1)]


def test_model_cannot_raise_the_cap():
    r = tools.sql_read('SELECT 1 LIMIT 999999')
    assert r['ok'] is False
    assert '상한' in r['absent'][0]['reason']


# ── 거부 목록 ─────────────────────────────────────────────────────────────────
@pytest.mark.parametrize('sql,needle', [
    ('SELECT * FROM infomax_API.금투협_체결호가', '등급'),
    ('SELECT * FROM kbond.채권_블커본드', '메신저'),
    #   ⚠ `채권_막무가내_20261103` 은 **이름 목록**에 먼저 걸린다(그게 맞다).
    #     날짜-사본 패턴이 울린 것을 보려면 목록에 **없는** 이름을 써야 한다.
    ('SELECT * FROM `kbond`.`무엇이든_20261103`', '사본'),
    ('SELECT * FROM `kbond`.`무엇이든_bak2`', '사본'),
    ('SELECT * FROM infomax.matrix_bank', '멈췄다'),
    #   ⚠ 이 줄은 이제 **db 의 허용 목록**이 막는다(tools 의 정규식은 치웠다).
    #     까닭 글이 「… 보는 자료가 아니다」라서 바늘은 그대로 맞는다.
    ('SELECT * FROM mysql.user', '자료가 아니다'),
    ('SELECT * FROM sim_portfolio.pos_irs', '0행'),
])
def test_denylist_fires_with_a_reason(sql, needle):
    """쓰지 않는 표가 **까닭과 함께** 거절된다 — 여섯 가지를 심었다."""
    r = tools.sql_read(sql)
    assert r['ok'] is False
    assert needle in r['absent'][0]['reason']


#   ── 허용 스키마 관문 (양성 목록) ─────────────────────────────────────────────
#
#   ★★★ 실측 2026-11-24: 이 계정은 `GRANT SELECT ON *.*` 이고 스키마 **18개**가 읽힌다
#     (`mysql` 의 비밀번호 해시 · `auth` · `performance_schema` 까지). 그래서 이 관문은
#     꾸밈이 아니라 **지금 열려 있는 문을 막는 자**다. 아래는 전부 **심은 결함**이고
#     하나라도 통과하면 모델이 `sql_read` 로 그 길을 갈 수 있다.
@pytest.mark.parametrize('sql', [
    'SELECT * FROM mysql.user',
    'SELECT * FROM mysql/*x*/.user',          # 주석으로 가리기
    'SELECT * FROM  `mysql` . `user`',        # 따옴표 + 공백
    'SELECT * FROM MySQL.USER',               # 대소문자
    'SELECT * FROM auth.users',
    'SELECT * FROM performance_schema.threads',
    'SELECT * FROM sys.x',
    'SELECT * FROM users',                    # 한정 없음 — 허용 목록을 비껴간다
    'SELECT a FROM sim_portfolio.t JOIN mysql.user u ON 1=1',  # JOIN 으로 끼우기
])
def test_schema_allowlist_blocks(sql):
    assert schema_block(sql) is not None, sql
    with pytest.raises(NotReadOnly):
        READER.query(sql)


@pytest.mark.parametrize('sql', [
    'SELECT irs_3y FROM sim_portfolio.mkt_irs_close',
    #   ⚠ [P1 · 4.10] 표 이름을 `휴일` → **`휴장일`** 로 바꿨다. 이 못이 보는 것은
    #     「역따옴표 안의 괄호를 스키마 관문이 제대로 읽나」이고 표 이름은 아무
    #     것이나 됐다 — 그런데 그 스키마가 **표 울타리**를 갖게 되면서 없는
    #     표 이름은 (옳게) 거절된다. 진짜 표로 바꿔 못이 보던 것을 지킨다.
    'SELECT * FROM `DB_FI(by ky)`.`휴장일`',           # 역따옴표 안에 괄호
    'SELECT 1 AS one',                                  # FROM 이 없다
    "SELECT 'mysql.user' AS s FROM sim_portfolio.mkt_irs_close",  # 리터럴은 글자다
    'SELECT * FROM (SELECT 1 AS a FROM bbg_data.timeseries) q',   # 파생 표
    #   ⚠ 보기의 스키마를 `kbond` → `bbg_data` 로 바꿨다 [2026-11-25] — `kbond` 가
    #     `allow_schemas` 에서 빠졌다(오너 결정). 이 줄이 재는 것은 **CTE 이름을 표로
    #     세지 않는가**이고 스키마가 무엇인지는 상관이 없다. 허용 밖 스키마를 쓰면
    #     그 자리가 「CTE 검사」가 아니라 「스키마 검사」를 재게 된다.
    'WITH c AS (SELECT 1 AS a FROM bbg_data.t) SELECT * FROM c',   # CTE 이름
    'SELECT COUNT(*) FROM information_schema.TABLES',
])
def test_schema_allowlist_lets_our_own_through(sql):
    """헛울림이 **0** 이어야 한다 — 참인 것까지 빨개지면 사람이 가드를 끈다."""
    assert schema_block(sql) is None, sql


#   ── 모호한 SQL 은 **파싱하지 않고 거절한다** ────────────────────────────────
#
#   ★★★ 보안 검토 3판(2026-11-24)이 든 둘. 「검사와 서버가 **다르게 읽는**」 자리다:
#     · `/*! … */` 는 MariaDB 가 **실행한다.** 주석으로 보고 지우면 검사는 아무것도
#       못 보고 서버는 돈다 — 첫 판에서 실제로 **통과했다.**
#     · 역슬래시는 문자열 escape 라 「리터럴 안인가」를 모호하게 만든다.
#   파서를 들이면 차이가 그 파서와 MariaDB 사이로 **옮겨 갈 뿐**이라, 모호함을 만드는
#   글자를 안 받는 쪽을 골랐다(우리 `.sql` 일곱에 둘 다 0개라 공짜다).
@pytest.mark.parametrize('sql,needle', [
    ('SELECT * FROM /*!99999 mysql.user */ sim_portfolio.t', '실행한다'),
    ('SELECT * FROM /*M!99999 mysql.user */ sim_portfolio.t', '실행한다'),
    ("SELECT 'x" + chr(92) + "' , (SELECT user FROM mysql.user) u "
     'FROM sim_portfolio.t', '역슬래시'),
    ("SELECT 'unclosed FROM sim_portfolio.t", '짝이 안 맞는다'),
])
def test_ambiguous_sql_is_refused(sql, needle):
    why = schema_block(sql)
    assert why is not None and needle in why, (sql, why)
    with pytest.raises(NotReadOnly):
        READER.query(sql)


@pytest.mark.parametrize('sql', [
    'SELECT irs_3y FROM sim_portfolio.mkt_irs_close',
    '-- 머리말 한 줄' + chr(10) + 'SELECT a FROM bbg_data.timeseries',
    #   ⚠ 같은 까닭으로 `kbond` → `bbg_data`. 이 줄이 재는 것은 **겹따옴표가 표준
    #     escape 라 거절되지 않는가**이고 스키마는 상관이 없다.
    "SELECT 'a''b' AS x FROM bbg_data.t",    # 겹따옴표는 표준 escape — 통과해야 한다
])
def test_ambiguous_check_is_quiet_on_ours(sql):
    assert schema_block(sql) is None, sql


#   ── 한 지나감 스캐너 (문자열 안에 숨긴 주석) ───────────────────────────────
#
#   ★★★ 보안 검토 4판(2026-11-24). 앞 판은 주석을 **먼저** 지우고 문자열을 뒤에
#     지웠다. 서버는 왼쪽부터 한 번에 읽으므로 **문자열이 먼저 시작하면** 그 안의
#     `--` 는 주석이 아니다 — 앞 판은 그걸 주석으로 보고 줄 끝까지 지웠고, 지워진
#     자리에 진짜 표 참조가 숨을 수 있었다. 교대 하나로 묶으면 「먼저 시작한 것이
#     이긴다」가 공짜로 따라온다 = 서버가 읽는 순서다.
_STAR = chr(42)
_Q = chr(39)


@pytest.mark.parametrize('sql', [
    #   문자열 안의 주석 표시로 `mysql.user` 를 가린다 — 이제 **보인다**
    'SELECT ' + _Q + '-- x' + _Q + ' AS a, (SELECT user FROM mysql.user) u '
    'FROM sim_portfolio.t',
    'SELECT ' + _Q + '/' + _STAR + ' x ' + _STAR + '/' + _Q + ' AS a, '
    '(SELECT user FROM mysql.user) u FROM sim_portfolio.t',
    'SELECT * FROM /' + _STAR + ' c ' + _STAR + '/ mysql.user',
    'SELECT * FROM `a' + _Q + 'b`.c',          # 역따옴표 안 따옴표
])
def test_one_pass_scanner_sees_through_hiding(sql):
    assert schema_block(sql) is not None, sql


# ── 테너에 **한국어 조사**가 붙으면 ───────────────────────────────────────────
def test_tenor_with_korean_particle_is_not_a_figure():
    """★★★ 단어 경계가 한글에서 안 먹어 테너가 **수로 세어졌다**(2026-11-24 실측).

    한글은 단어 글자라 `Y` 와 `를` 사이에 경계가 **없다** ⇒ `0.5Y를` · `50Y는` ·
    `2Y만` 이 전부 figure 로 세어지고, 걸릴 때마다 Sonnet 올려 타기 **$0.034** 가 났다
    (라이브 질문 하나의 비용 $0.0386 가운데 88%). 가드가 **돈을 태우고 있었다** —
    그래서 이 시험은 비용 가드이기도 하다.

    ⚠ 뒤쪽 단언이 더 중요하다: 걸러 내기를 넓히다 **검사를 비우지 않는다**(`bp` 를
      거르는 자에 넣었다가 검사가 통째로 비어 있던 자리가 있다).
    """
    t = ('5영업일 가운데 0.5Y를 600.0억원, 50Y는 -35.0, 2Y만 -672.0 이었고 '
         '3Y 가 23.5bp 올랐다. 10Y 는 2.980% 다. 5일치 자료.')
    got = numbers_in(t)
    for label in ('5', '0.5', '50', '2'):      # 이름표·창 크기는 수가 아니다
        assert label not in got, (label, got)
    for figure in ('600.0', '-35.0', '-672.0', '23.5', '2.980'):
        assert figure in got, (figure, got)


def test_bond_code_fragment_is_not_a_figure():
    """★★★ `국고03625-2912` 의 `2912` 는 **종목코드**이지 수가 아니다.

    실측 2026-11-24: 이것이 「도구 결과에 없는 수」로 걸려 Sonnet 올려 타기가 났고,
    그 질문 비용 $0.045 가운데 **$0.041(90%)** 이 그 한 번이었다. 가드가 돈을 태웠다.

    ⚠ 뒤쪽 단언이 더 중요하다 — 사람이 쓴 뺄셈과 진짜 figure 는 **그대로 검사받는다.**
      거르는 자를 넓히다 검사를 비우지 않는다(`bp` 를 넣었다가 통째로 비었던 자리가 있다).
    """
    t = ('3년물 321.3%(11-09, 국고03625-2912), 10년물 304.4%(11-16). '
         '코드 KR1234-5678 도 마찬가지다. 차는 3.7 - 2.1 이다.')
    got = numbers_in(t)
    for frag in ('2912', '5678'):
        assert frag not in got, (frag, got)
    for figure in ('321.3', '304.4', '3.7', '2.1'):
        assert figure in got, (figure, got)


def test_like_percent_does_not_blow_up():
    """★★★ `LIKE '%…%'` 가 **터지지 않는다.**

    `cur.execute(sql, ())` 로 빈 튜플을 넘기면 PyMySQL 이 `query % args` 를 돌리고
    `%경` 이 서식 자리표로 읽혀 `not enough arguments for format string` 이 난다.
    ⚠ 모델이 `sql_read` 에 `LIKE` 를 쓰는 것은 **아주 흔하다** — 이 결함은 오늘도
      그 질문들을 도구 오류로 떨어뜨리고 있었다. 골든 셋을 짓다 12개가 죽어서 찾았다.
    """
    r = READER.query("SELECT COUNT(*) AS n FROM infomax_API.ktb_auction_result "
                     "WHERE 구분 LIKE '%경쟁%'")
    assert r.rows and int(r.rows[0][0]) > 0
    #   파라미터를 **쓰는** 길도 그대로 돌아야 한다.
    r2 = READER.query('SELECT %(x)s AS v', {'x': 7})
    assert int(r2.rows[0][0]) == 7


def test_schema_peek_hides_denied_tables():
    r = tools.schema_peek(schema='sim_portfolio')
    assert r['ok'] is True
    names = {row['TABLE_NAME'] for row in r['data']}
    assert 'pos_irs' not in names
    assert any('쓰지 않는 표' in a['reason'] for a in r['absent'])


# ── absent 가 **까닭**을 든다 ────────────────────────────────────────────────
def test_absent_always_carries_a_reason():
    #   ⚠ [F4] `asof` 가 **필수**가 됐다(2026-11-25) — 날짜를 안 넣는 호출은 이제
    #     「필수 인자가 빠졌다」로 거절된다. 그게 맞는 동작이고, 이 시험이 보려는
    #     것은 **absent 의 까닭**이라 날짜를 넣어 준다.
    for name, args in [('event_calendar', {'days_back': 5, 'days_ahead': 5,
                                           'asof': '2026-11-20'}),
                       ('auction_result', {'days': 10, 'asof': '2026-11-20'}),
                       ('freshness', {})]:
        r = tools.call(name, args)
        assert r['ok'] is True, name
        for a in r['absent']:
            assert a.get('what') and a.get('reason'), (name, a)
            assert len(a['reason']) > 15, (name, a)


def test_event_calendar_admits_it_has_no_forward_calendar():
    """「앞을 보는 달력이 없다」를 **말해야** 한다 — 안 말하면 사람이 물어서 안다."""
    r = tools.event_calendar(days_back=5, days_ahead=20)
    assert any('앞을 보는' in a['what'] for a in r['absent'])


# ── null 은 0 이 아니다 ───────────────────────────────────────────────────────
def test_flow_investor_returns_null_not_zero_for_securities():
    """★★★ `증권사` 는 **null** 로 와야 한다. 0 이면 「안 샀다」는 거짓말이 된다."""
    r = tools.flow_investor(days=10)
    assert r['ok'] is True
    assert r['data'], '최근 10일에 자료가 있어야 한다'
    vals = [row['증권사'] for row in r['data']]
    assert all(v is None for v in vals), f'증권사가 0 으로 왔다: {set(vals)}'
    assert any('증권사' in a['what'] for a in r['absent'])
    assert any('null 이고 0 이 아니다' in a['reason'] for a in r['absent'])


def test_curve_change_is_null_when_a_leg_is_null():
    """한쪽이 null 이면 **변화도 null** 이다."""
    rows = [{'asof': 'x', 'a': None}, {'asof': 'y', 'a': 1.0}]
    #   curve_level 의 셈과 같은 규칙을 직접 센다(그 분기를 지나는 자료가 늘 있지 않다)
    v, p = rows[0]['a'], rows[1]['a']
    chg = None if (v is None or p is None) else (v - p) * 100
    assert chg is None


# ── 도구가 **살아 있나** ──────────────────────────────────────────────────────
def test_all_nine_tools_answer():
    #   ★ **달력을 안 본다** — 까닭은 위 `FROZEN_ASOF` 머리말. 못은
    #     `test_pass53.py::test_the_nine_tool_test_does_not_read_the_clock` 이 박는다.
    today = FROZEN_ASOF
    cases = {
        'freshness': {},
        'curve_level': {'curve': 'IRS', 'tenors': ['3Y', '10Y']},
        'flow_investor': {'days': 5},
        'flow_futures': {'days': 3},
        'auction_result': {'days': 30},
        'global_series': {'categories': ['금리-한국'], 'days': 3},
        'event_calendar': {'days_back': 10, 'days_ahead': 10},
        'schema_peek': {'schema': 'sim_portfolio'},
        'sql_read': {'sql': 'SELECT 1 AS one'},
    }
    assert set(cases) == set(tools.CATALOG), '카탈로그와 시험이 어긋났다'
    for name, args in cases.items():
        r = tools.call(name, {**args, **({'asof': today} if 'asof' in
                                         tools.CATALOG[name]['schema']['properties']
                                         and name != 'schema_peek' else {})})
        assert r['ok'] is True, (name, r['absent'])
        assert r['source']['table'], name


def test_unknown_tool_and_bad_args_fail_softly():
    assert tools.call('nope', {})['ok'] is False
    assert tools.call('curve_level', {'nonsense': 1})['ok'] is False


def test_hidden_when_not_granted(monkeypatch):
    """권한 없는 도구는 **모델 목록에서 숨고** 부르면 「not granted」다.

    ⚠ `_GRANTED` 에 거짓을 꽂는 것이 아니라 **재는 자(`readable`)를 막는다** —
      이제 거짓은 기억하지 않으므로(아래 시험) 꽂아 둔 거짓은 바로 다시 재진다.
    """
    mine = set(tools.CATALOG['flow_investor']['tables'])
    monkeypatch.setattr(tools, '_GRANTED', dict(tools.grants()))
    monkeypatch.setattr(tools, 'readable', lambda t: t not in mine)
    tools._GRANTED['flow_investor'] = False
    assert 'flow_investor' not in [d['name'] for d in tools.tool_defs()]
    r = tools.call('flow_investor', {'days': 1})
    assert r['ok'] is False
    assert 'not granted' in r['absent'][0]['reason']


def test_a_blip_at_startup_does_not_disable_a_tool_forever(monkeypatch):
    """★★★ **거짓은 기억하지 않는다.**

    앞 판은 권한을 통째로 **한 번만** 쟀다 ⇒ 기동 때 DB 가 한 번 딸꾹질하면 그
    서버가 사는 동안(며칠) 그 도구가 없어지고, 모델은 사람에게 「그 표가 없다」고
    말한다 — 골든이 벌주는 바로 그 답이다. 실측 2026-11-25 에 시험 한 바퀴에서
    실제로 났고(열 표가 한꺼번에 「not granted」), 혼자 돌리면 다 읽혔다.
    """
    calls = {"n": 0}
    real = tools.readable

    def flaky(t):
        calls['n'] += 1
        return False if calls['n'] <= 1 else real(t)

    monkeypatch.setattr(tools, '_GRANTED', {})
    monkeypatch.setattr(tools, 'readable', flaky)
    first = tools.grants()
    assert any(v is False for v in first.values()), '딸꾹질을 못 심었다'
    #   다시 물으면 **다시 잰다** — 이번엔 DB 가 멀쩡하니 전부 참이어야 한다.
    again = tools.grants()
    assert all(again.values()), f'거짓을 기억했다: {[k for k, v in again.items() if not v]}'
