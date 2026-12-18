# -*- coding: utf-8 -*-
"""[OWNER E3 2026-11-25] `ecos` 스키마는 **표 셋만** 열린다.

    .venv/Scripts/python -m pytest tests/test_ecos_grant.py -q

★★★ 왜 이 못이 필요한가. 스키마를 열면 그 안이 **다 열린 것처럼** 읽힌다. 수집기가
  `ecos` 에 내부 표(적재 로그·대기열)를 더하는 날 그것들이 조용히 모델에게 보이고,
  모델은 그 수를 사람에게 말한다. 양성 목록이라 **못 알아본 이름은 거절**되지만,
  그 거절이 «실제로 울리는지»는 시험만이 안다 — 이 리포가 「울리지 않는 자」로 데인 자리다.

⚠ 판정은 `huginn.db.schema_block` **글자 검사**로 본다. DB 를 안 타므로 자격 없이 돈다.
"""

from __future__ import annotations

from huginn import db, tools

ECOS_OK = ('series', 'items', 'tables')


# ── 열린 셋 ───────────────────────────────────────────────────────────────────

def test_kofr_query_is_accepted():
    """KOFR 지표금리 — SQL 쪽에 지표금리 자체가 없어서 이 스키마가 필요했던 자리다."""
    sql = ("SELECT time, value FROM ecos.series "
           "WHERE stat_code='817Y002' AND item_code1='010901000' "
           "ORDER BY time DESC LIMIT 5")
    assert db.schema_block(sql) is None
    assert tools.deny_reason(sql) is None


def test_base_rate_query_is_accepted():
    """한국은행 기준금리 — 722Y001. `infomax.기준금리` 가 2026-03-21 에 멈춘 그 대체다."""
    sql = ("SELECT time, value FROM `ecos`.`series` "
           "WHERE stat_code='722Y001' ORDER BY time DESC LIMIT 1")
    assert db.schema_block(sql) is None
    assert tools.deny_reason(sql) is None


def test_the_two_catalog_tables_are_accepted():
    for t in ('items', 'tables'):
        sql = f'SELECT stat_code FROM ecos.{t} LIMIT 5'
        assert db.schema_block(sql) is None, t


# ── 닫힌 나머지 ───────────────────────────────────────────────────────────────

def test_a_fourth_ecos_table_is_refused():
    """셋 **밖**은 거절된다 — 스키마가 열렸다는 것이 까닭이 못 된다."""
    for t in ('collect_log', 'keystat_value', 'queue', 'series_bak'):
        why = db.schema_block(f'SELECT * FROM ecos.{t} LIMIT 1')
        assert why is not None, t
        assert 'allow_tables' in why, (t, why)


def test_a_fourth_ecos_table_is_refused_when_backticked():
    """역따옴표로 감싸도 같다 — 글자 모양으로 비껴갈 길을 남기지 않는다."""
    why = db.schema_block('SELECT * FROM `ecos`.`collect_log` LIMIT 1')
    assert why is not None and 'allow_tables' in why


def test_a_join_that_reaches_a_fourth_table_is_refused():
    """조인의 **둘째 다리**로 숨겨도 걸린다."""
    sql = ('SELECT a.time FROM ecos.series a '
           'JOIN ecos.collect_log b ON b.stat_code = a.stat_code LIMIT 1')
    assert db.schema_block(sql) is not None


# ── 쓰기 ──────────────────────────────────────────────────────────────────────

def test_show_and_describe_cannot_peek_past_the_allowlist():
    """★★★ 보안 검토 2026-11-25 — **점 없이 표를 가리키는 꼴**이 옆문이었다.

    `SHOW TABLES IN ecos` 에는 `스키마.표` 가 없어서 표 단위 허용 목록을 걸 자리가
    없다. 그래서 그 꼴로 가둔 스키마를 들여다보는 것을 **통째로** 막는다.
    """
    for sql in ('SHOW TABLES IN ecos',
                'SHOW TABLES FROM ecos',
                'SHOW COLUMNS FROM collect_log IN ecos',
                'SHOW FULL TABLES IN `ecos`',
                'DESCRIBE ecos.collect_log',
                'EXPLAIN SELECT * FROM ecos.collect_log'):
        why = db.schema_block(sql)
        assert why is not None, sql


def test_show_is_closed_everywhere_now():
    """★★★ **이 못이 뒤집혔다** (보안 검토 2026-11-26 · PASS 4.10).

    앞 규칙은 「울타리 친 스키마에서만 SHOW 를 막는다」였고, 그 자는 울타리 친
    스키마를 **낱말 조각**으로 찾았다 — `ecos` 는 잡히지만 `db_fi(by ky)` 는
    괄호·빈칸·한글 때문에 **조각으로 쪼개져** 안 잡혔다. 실측:
    ``SHOW TABLES IN `DB_FI(by ky)` `` 가 그대로 지나가 [P1] 이 가둔 1,285 표의
    이름이 새어 나갔다. ⇒ 이름 맞히기를 네 번째로 고치지 않고 **그 꼴을 닫았다.**
    표와 열은 `schema_peek` 하나로 보고, 그 자는 같은 울타리로 거른다.
    """
    for sql in ('SHOW COLUMNS FROM sim_portfolio.mkt_irs_close',
                'SHOW TABLES IN `DB_FI(by ky)`',
                'SHOW COLUMNS IN daily_data_pool_v3 IN `DB_FI(by ky)`',
                'SHOW TABLES IN ecos',
                'DESCRIBE sim_portfolio.mkt_irs_close'):
        why = db.schema_block(sql)
        assert why is not None, sql
        assert 'schema_peek' in why, sql
    #   ★ 평범한 `SELECT` 는 그대로다 — 새 규칙이 읽기를 좁히지 않는다
    assert db.schema_block(
        'SELECT irs_3y FROM sim_portfolio.mkt_irs_close LIMIT 1') is None


def test_schema_peek_does_not_leak_the_other_ecos_tables():
    """★ `sql_read` 만 막으면 `schema_peek` 이 옆문이 된다 — 같은 결정이 두 길에."""
    r = tools.schema_peek('ecos')
    if r['ok'] is not True:                 # DB 가 없으면 이 시험은 건너뛴다
        import pytest
        pytest.skip('DB 없음: ' + str(r['absent'])[:80])
    names = {row['TABLE_NAME'].lower() for row in r['data']}
    assert names <= set(ECOS_OK), names
    #   ⚠ **오늘은 가릴 것이 없다** — `ecos` 스키마에 실제로 그 셋뿐이다(실측
    #     2026-11-25). 그래서 위 줄만으로는 거르개가 «도는지»를 모른다 ⇒ 아래 시험이
    #     목록을 좁혀 **실제로 떨어지는 것**을 본다. 초록은 아무것도 증명하지 않는다.


def test_schema_peek_really_drops_a_table_outside_the_list(monkeypatch):
    """거르개가 **도는지**를 본다 — 목록을 `series` 하나로 좁혀 둘이 떨어지나."""
    r0 = tools.schema_peek('ecos')
    if r0['ok'] is not True:
        import pytest
        pytest.skip('DB 없음')
    monkeypatch.setitem(db.ALLOW_TABLES, 'ecos', frozenset({'series'}))
    r = tools.schema_peek('ecos')
    assert r['ok'] is True
    names = {row['TABLE_NAME'].lower() for row in r['data']}
    assert names == {'series'}, names
    #   ★ 허용 밖은 **질의 전에** 걸러지므로 `absent` 에 적을 것이 없다 — 「가렸다」는
    #     수조차 남기지 않는다. 그 수가 `table_like` 에 딸려 움직이면 오라클이 된다.
    assert r['absent'] == [], r['absent']


def test_information_schema_is_not_readable_by_model_written_sql():
    """★★★ 보안 검토 2026-11-25 (HIGH) — **가장 큰 옆문이었다.**

    `information_schema` 는 `allow_schemas` 에 있어야 한다(`schema_peek`·`freshness` 가
    쓴다). 그런데 모델이 그 길로 표 목록을 직접 물으면 **표 허용 목록을 통째로**
    비껴간다. 실연됐다: 그 질의가 통과하고 `ecos` 의 표 이름 셋이 돌아왔다.
    """
    for sql in (
        "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='ecos'",
        'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS',
        'SELECT 1 FROM /*c*/ information_schema . STATISTICS',
        'SELECT 1 FROM `information_schema`.`VIEWS`',
    ):
        r = tools.sql_read(sql)
        assert r['ok'] is False, sql
        assert 'information_schema' in r['absent'][0]['reason'], sql


def test_a_string_literal_mentioning_it_is_not_a_false_positive():
    """★ 글자로 훑지 않고 **리터럴을 걷은 뒤** 본다.

    「문자열 안의 이름으로 막는 것은 믿을 자가 아니다」가 검토의 지적이었고, 그 답은
    리터럴을 걷는 것이다 — 그러면 리터럴이 **울리지도** 않고 **숨기지도** 못한다.
    """
    r = tools.sql_read("SELECT 'information_schema' AS s")
    #   막혀서가 아니라 **다른 까닭으로** 실패할 수는 있다(스키마 한정 없음 등).
    #   확인하는 것은 「이 규칙이 울리지 않았다」다.
    if r['ok'] is False:
        assert 'information_schema 는 직접' not in r['absent'][0]['reason']


def test_the_internal_tools_still_reach_information_schema():
    """⚠ 막는 자리를 `db.schema_block` 에 두면 **도구 자신이 막힌다.** 그 자리가 아니다."""
    assert db.schema_block(
        'SELECT TABLE_NAME FROM information_schema.COLUMNS') is None
    r = tools.schema_peek('sim_portfolio')
    if r['ok'] is not True:
        import pytest
        pytest.skip('DB 없음')
    assert r['source']['table'] == 'information_schema.COLUMNS'


def test_allowlist_leaks_neither_the_names_nor_a_count(monkeypatch):
    """★★★ 보안 검토 3판 — **수도 자료다.**

    앞 판은 이름을 지우고 「허용 밖 열 N개」만 적었다. 그런데 `table_like` 는 **모델이
    고른다** ⇒ `table_like='items'` 로 찔러 N>0 이면 그 표가 **있다**는 뜻이다. 가린
    이름을 한 글자씩 되찾을 수 있는 셈이다.
    ⇒ 허용 밖 행을 질의에서 아예 안 받아 오므로 이름도 수도 안 남는다.
    """
    r0 = tools.schema_peek('ecos')
    if r0['ok'] is not True:
        import pytest
        pytest.skip('DB 없음')
    monkeypatch.setitem(db.ALLOW_TABLES, 'ecos', frozenset({'series'}))
    for probe in ('%', 'items', 'tables', 'nope%', 'series'):
        r = tools.schema_peek('ecos', probe)
        blob = ' '.join(a['what'] + ' ' + a['reason'] for a in r['absent'])
        for hidden in ('items', 'tables'):
            assert hidden not in blob, (probe, blob)
        names = {row['TABLE_NAME'].lower() for row in r['data']}
        assert names <= {'series'}, (probe, names)


def test_the_count_oracle_is_gone(monkeypatch):
    """★ 「있는 이름」과 「없는 이름」으로 찔러도 **구별되는 신호가 없다.**

    오라클이 살아 있으면 `items`(실제로 있다) 쪽이 `zzzz`(없다) 쪽과 다른 수를 낸다.
    """
    r0 = tools.schema_peek('ecos')
    if r0['ok'] is not True:
        import pytest
        pytest.skip('DB 없음')
    monkeypatch.setitem(db.ALLOW_TABLES, 'ecos', frozenset({'series'}))
    real = tools.schema_peek('ecos', 'items')      # 실제로 있는 표 이름
    fake = tools.schema_peek('ecos', 'zzzz')       # 없는 이름
    assert real['source']['rows'] == fake['source']['rows'] == 0
    assert real['absent'] == fake['absent'] == []


def test_writes_are_refused():
    """읽기 전용은 **두 겹**이다(`db.query` 의 문장 검사 + 세션 READ ONLY).

    여기서는 바깥 겹을 본다 — 자격 없이 돌 수 있고, 안쪽 겹은 서버가 거절한다.
    """
    for sql in ('UPDATE ecos.series SET value = 0',
                'DELETE FROM ecos.series',
                'INSERT INTO ecos.series (stat_code) VALUES ("x")',
                'DROP TABLE ecos.series',
                'TRUNCATE ecos.items'):
        assert db._ALLOWED.match(sql) is None, sql


def test_sql_read_refuses_a_write_through_the_tool():
    r = tools.sql_read('UPDATE ecos.series SET value = 0')
    assert r['ok'] is False
    assert r['absent'] and r['absent'][0]['reason']


# ── 설정과 코드가 같은 것을 말하나 ────────────────────────────────────────────

def test_config_and_code_agree_on_the_three():
    assert 'ecos' in db.ALLOW_SCHEMAS
    assert db.ALLOW_TABLES['ecos'] == frozenset(ECOS_OK)


def test_the_three_are_in_the_freshness_map():
    for t in ECOS_OK:
        assert f'ecos.{t}' in tools.FRESH, t


def test_ecos_series_freshness_carries_a_filter():
    """★ 거르개 없이 `MAX(time)` 을 재면 `2026Q3` 가 나온다(연·분기·월·일이 한 열에
    섞여 있다). 그 글자는 아무 꼴로도 못 읽으므로 **거르개가 반드시 있어야** 한다."""
    meta = tools.FRESH['ecos.series']
    assert len(meta) == 3 and meta[2], meta
    assert 'stat_code' in meta[2]
    assert meta[1] == 'char8'


def test_the_sql_limits_survived_the_toml_edit():
    """⚠ `[sql.allow_tables]` 를 `[sql]` 중간에 두면 뒤따르는 키 넷이 그 안으로
    빨려 들어간다(2026-11-25 에 실제로 그랬다). 상한이 조용히 사라지는 자리다."""
    from huginn.config import CFG
    assert CFG.sql['row_cap'] == 5000
    assert CFG.sql['statement_timeout_s'] == 20
    assert CFG.sql['rows_to_model'] == 200
    assert CFG.sql['pool_size'] == 4
