# -*- coding: utf-8 -*-
"""GRANT 스크립트가 **허용 목록과 갈리지 않는지** 본다.

    .venv/Scripts/python -m pytest tests/test_grants_script.py -q

★★★ 왜 이 못이 필요한가. 표가 늘 때 **한쪽만** 바뀐다. 그러면 둘 중 하나가 된다:
  · 목록엔 있는데 권한이 없다 ⇒ `grants()` 가 그 도구를 숨기고, 모델은 사람에게
    「그 표가 없다」고 말한다(골든이 벌주는 바로 그 답이다).
  · 권한은 있는데 목록엔 없다 ⇒ 코드 가드가 뜻을 잃는다.
  둘 다 **조용하다.** 그래서 기계가 센다.

⛔ 이 시험은 DB 를 안 건드린다 — 글자만 본다. GRANT 를 실행하지 않는다.
"""

from __future__ import annotations

import pathlib
import re

import gen_grants
from huginn import tools
from huginn.db import ALLOW_SCHEMAS, ALLOW_TABLES

SQL = pathlib.Path(gen_grants.OUT)
GRANT = re.compile(r'^GRANT SELECT ON `([^`]+)`\.`([^`]+)` TO ', re.M)


def granted() -> dict[str, set[str]]:
    out: dict[str, set[str]] = {}
    for sch, tbl in GRANT.findall(SQL.read_text(encoding='utf-8')):
        out.setdefault(sch, set()).add(tbl)
    return out


def test_the_committed_script_matches_the_allowlists():
    """갈리면 **빨개진다.** 되돌리는 법은 `gen_grants.py --write` 하나다."""
    assert SQL.exists(), f'{SQL} 가 없다 — gen_grants.py --write'
    assert granted() == gen_grants.wanted(), (
        '허용 목록과 GRANT 스크립트가 갈렸다 — `python gen_grants.py --write` 로 다시 뽑아라')


def test_regenerating_is_byte_identical():
    """생성이 결정론이어야 한다 — 아니면 이 시험이 날마다 빨개진다."""
    assert gen_grants.render(gen_grants.wanted()) == SQL.read_text(encoding='utf-8')


def test_every_granted_schema_is_in_the_allowlist():
    for sch in granted():
        assert sch.lower() in ALLOW_SCHEMAS, sch


def test_a_table_limited_schema_gets_only_its_tables():
    """`ecos` 는 셋만 — 권한 쪽에서도 같아야 코드 가드가 **덤**이 된다."""
    for sch, tbls in granted().items():
        limited = ALLOW_TABLES.get(sch.lower())
        if limited is None:
            continue
        assert {t.lower() for t in tbls} <= limited, (sch, tbls)
    assert granted().get('ecos') == {'series', 'items', 'tables'}


def test_information_schema_gets_no_grant():
    """★ 권한을 주지 않는다 — MariaDB 가 **볼 수 있는 것만** 노출하므로, 좁히면
    `schema_peek`·`freshness` 가 저절로 허용 목록만 본다(코드 가드의 짝)."""
    assert 'information_schema' not in {s.lower() for s in granted()}
    body = SQL.read_text(encoding='utf-8')
    for line in body.splitlines():
        if line.startswith('GRANT'):
            assert 'information_schema' not in line.lower(), line


def test_no_write_or_admin_grant_anywhere():
    """읽기 전용이라는 말이 **글자로도** 참이어야 한다."""
    body = SQL.read_text(encoding='utf-8')
    live = [ln for ln in body.splitlines()
            if ln.strip() and not ln.strip().startswith('--')]
    for ln in live:
        for bad in ('INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER TABLE',
                    'ALL PRIVILEGES', 'GRANT OPTION', 'SUPER', 'FILE', 'PROCESS'):
            assert bad not in ln.upper(), (bad, ln)
    #   `GRANT` 는 전부 `SELECT` 여야 한다.
    for ln in live:
        if ln.startswith('GRANT'):
            assert ln.startswith('GRANT SELECT ON '), ln


def test_no_password_is_committed():
    """암호는 `.env` 에만 산다 — 이 파일에는 자리표시자뿐이다."""
    body = SQL.read_text(encoding='utf-8')
    assert gen_grants.PW_PLACEHOLDER in body
    assert body.count('IDENTIFIED BY') == 1


def test_every_tool_the_model_sees_has_its_tables_granted():
    """★★★ 도구가 **조용히 사라지는** 자리를 막는다.

    `grants()` 는 도구의 표를 하나라도 못 읽으면 그 도구를 목록에서 숨긴다. 숨으면
    모델은 「자료가 없다」고 답한다 — 권한 한 줄이 빠진 것이 자료 없음으로 보고된다.
    """
    g = granted()
    have = {f'{s}.{t}' for s, tt in g.items() for t in tt}
    for name, spec in tools.CATALOG.items():
        for t in spec['tables']:
            if '.' not in t or t.startswith('('):
                continue              # `(any readable table)` 꼴
            if t.lower().startswith('information_schema.'):
                continue
            assert t in have, f'{name} 도구의 {t} 에 권한이 없다'


def test_freshness_tables_are_all_granted():
    """`freshness` 는 표 하나만 막혀도 그 줄이 `absent` 로 떨어진다."""
    have = {f'{s}.{t}' for s, tt in granted().items() for t in tt}
    for full in tools.FRESH:
        assert full in have, full


def test_the_verify_and_rollback_sections_exist():
    """확인과 되돌리기가 없으면 아무도 이것을 돌리지 않는다(돌릴 수 없다)."""
    body = SQL.read_text(encoding='utf-8')
    assert 'SHOW GRANTS FOR' in body
    assert 'REVOKE ALL PRIVILEGES' in body
    assert 'DROP USER' in body
