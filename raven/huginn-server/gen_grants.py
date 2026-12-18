# -*- coding: utf-8 -*-
"""Huginn 전용 **읽기 전용 계정**의 GRANT 문을 **생성한다** — 돌리지 않는다.

    .venv/Scripts/python gen_grants.py            # 현재 스크립트와 같은지 본다 (rc 1 = 다르다)
    .venv/Scripts/python gen_grants.py --write     # grants/huginn_readonly.sql 을 다시 쓴다

★★★ **왜 필요한가.** 이 판에서 내가 건 가드는 전부 **코드 쪽 울타리**다. 진짜 경계는
  계정 권한이고, 지금 계정은 `GRANT SELECT ON *.*` 이다(2026-11-24 실측 — `mysql` 의
  비밀번호 해시까지 읽힌다). 보안 검토가 세 판에 걸쳐 내 울타리의 옆문을 셋 찾았고
  (`SHOW … IN <db>` · `schema_peek` · `information_schema`), 셋 다 **권한이 좁았다면
  애초에 없던 문**이다. 울타리는 권한의 대역일 뿐이다.

★ **생성하는 까닭** — 손으로 적으면 허용 목록과 **갈린다.** 표가 늘 때 한쪽만 바뀌고
  그러면 「목록엔 있는데 권한이 없다」(도구가 조용히 사라진다) 또는 「권한은 있는데
  목록엔 없다」(가드가 뜻을 잃는다)가 된다. 그래서 **세 자리에서 모아** 짓는다:
      ① `config.toml` 의 `allow_schemas` · `allow_tables`
      ② `huginn/tools.py` 의 `FRESH` 와 `CATALOG[*]['tables']`
      ③ `apps/web/lib/sources.json` 의 SQL 원천
  그리고 `tests/test_grants_script.py` 가 **생성물과 커밋된 파일이 같은지** 본다.

⛔ **이 파일은 DB 를 안 건드린다.** `CREATE USER`·`GRANT`·`REVOKE` 를 **실행하지 않는다** —
  글자로 뽑아만 둔다. 실행은 데이터 엔지니어의 일이고 오너 결정이다.
"""

from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'grants' / 'huginn_readonly.sql'
USER = 'huginn_ro'
#   ★ 자리표시자다. 실제 값은 데이터 엔지니어가 넣고 `.env` 에만 산다 — 이 파일에 암호를
#     적지 않는다(적으면 git 에 들어간다).
PW_PLACEHOLDER = '<<PUT-A-STRONG-PASSWORD-HERE>>'
HOST = 'localhost'


#   `wanted()` 가 **옆으로** 채우는 자리 — `*` 가 든 묶음 이름. `render` 가 읽는다.
PATTERNS: set[str] = set()


def wanted() -> dict[str, set[str]]:
    """`{스키마: {표, …}}` — 세 자리에서 모은다. 거부 목록과 허용 목록을 통과한 것만."""
    sys.path.insert(0, str(HERE))
    from huginn import tools
    from huginn.db import ALLOW_SCHEMAS, ALLOW_TABLES

    found: set[str] = set()
    #   ② FRESH 와 CATALOG
    found |= set(tools.FRESH)
    for spec in tools.CATALOG.values():
        found |= {t for t in spec['tables'] if '.' in t and '(' not in t}
    #   ③ 레지스트리의 SQL 원천
    for s in tools.REG.DOC['sources']:
        if s['kind'] != 'sql':
            continue
        loc = s['probe'].get('table') or s['loc']
        if '*' not in loc:
            found.add(loc)
        #   ★★★ **자매 묶음은 패턴이라 GRANT 로 못 적는다** [5.4 S2]. 레지스트리의
        #     `loc` 이 `infomax.국고통_*_순매수거래량` 꼴인 자리가 셋이고, 거기서
        #     신선도를 재는 **대표 한 장**만 위에서 담긴다. MySQL 의 GRANT 는 표
        #     이름에 와일드카드를 안 받으므로 **생성으로는 메울 수 없다** ⇒ 아래
        #     `render` 가 그 사실을 **사람에게 읽히는 줄로** 찍는다. 안 찍으면
        #     데이터 엔지니어가 대표만 열고, 모델이 `입찰수급_10년` 을 물을 때
        #     조용히 1142 로 거절당한다(그 침묵이 이 리포가 쫓는 바로 그 꼴이다).
        if '*' in s['loc']:
            PATTERNS.add(s['loc'])

    out: dict[str, set[str]] = {}
    for full in sorted(found):
        sch, tbl = full.split('.', 1)
        low = sch.lower()
        #   ① 허용 스키마 밖은 버린다. `information_schema` 는 **권한을 주지 않는다** —
        #     MariaDB 가 늘 노출하되 «그 계정이 볼 수 있는 것만» 보여 주기 때문이고,
        #     그래서 권한을 좁히면 `schema_peek` 이 저절로 안전해진다.
        if low not in ALLOW_SCHEMAS or low == 'information_schema':
            continue
        limited = ALLOW_TABLES.get(low)
        if limited is not None and tbl.lower() not in limited:
            continue
        if tools.deny_reason(f'`{sch}`.`{tbl}`'):
            continue
        out.setdefault(sch, set()).add(tbl)
    return out


def render(tables: dict[str, set[str]]) -> str:
    n = sum(len(v) for v in tables.values())
    L: list[str] = []
    a = L.append
    a('-- Huginn 읽기 전용 계정 — **생성된 파일이다. 손으로 고치지 말 것.**')
    a('--   다시 뽑기: .venv/Scripts/python gen_grants.py --write')
    a('--   지키는 자: tests/test_grants_script.py (허용 목록과 이 파일이 갈리면 빨개진다)')
    a('--')
    a(f'-- 스키마 {len(tables)}개 · 표 {n}개. 그 밖에는 **아무 권한도 없다.**')
    a('-- ⛔ 이 파일을 세션에서 실행하지 않았다. 실행은 데이터 엔지니어 + 오너 결정이다.')
    a('--')
    a('-- ★ `information_schema` 에는 GRANT 를 주지 않는다 — MariaDB 가 늘 노출하되')
    a('--   **그 계정이 권한을 가진 객체만** 보여 준다. 그래서 권한을 좁히면')
    a('--   `schema_peek` 과 `freshness` 가 저절로 허용 목록만 보게 된다(코드 가드의 짝).')
    a('-- ★ `mysql`·`performance_schema`·`sys`·`auth` 는 **이름조차 안 나온다** —')
    a('--   지금 계정은 그것들을 읽는다(2026-11-24 실측). 그게 이 파일의 목적이다.')
    a('')
    a('-- ── 1. 계정 ───────────────────────────────────────────────────────────')
    a(f"CREATE USER IF NOT EXISTS '{USER}'@'{HOST}' IDENTIFIED BY '{PW_PLACEHOLDER}';")
    a('-- 세션을 읽기 전용으로 **서버가** 묶는다(코드 쪽 `SET SESSION … READ ONLY` 의 짝).')
    a(f"ALTER USER '{USER}'@'{HOST}' WITH MAX_USER_CONNECTIONS 8;")
    a('')
    a('-- ── 2. 표 단위 SELECT — 이것이 전부다 ───────────────────────────────')
    for sch in sorted(tables):
        a(f'--   {sch} ({len(tables[sch])}개)')
        for tbl in sorted(tables[sch]):
            a(f"GRANT SELECT ON `{sch}`.`{tbl}` TO '{USER}'@'{HOST}';")
        a('')
    if PATTERNS:
        a('-- ── 2b. ⚠ 자매 표 묶음 — **사람이 펼쳐야 한다** ─────────────────────')
        a('--   아래는 레지스트리가 «묶음»으로 든 이름이고 위 GRANT 에는 신선도를 재는')
        a('--   **대표 한 장**만 들어 있다. MySQL 의 GRANT 는 표 이름에 와일드카드를')
        a('--   안 받으므로 이 자가 메울 수 없다 ⇒ 같은 패턴의 표를 **다 펼쳐** 같은')
        a('--   GRANT 를 줘라. 대표만 열면 모델이 자매 표를 물을 때 1142 로 조용히')
        a('--   거절당하고, 그 침묵은 「자료가 없다」와 구별되지 않는다.')
        for pat in sorted(PATTERNS):
            a(f'--   {pat}')
        a('')
    a('FLUSH PRIVILEGES;')
    a('')
    a('-- ── 3. 확인 ───────────────────────────────────────────────────────────')
    a(f"SHOW GRANTS FOR '{USER}'@'{HOST}';")
    a('--   표 수가 위와 같아야 한다.')
    a("SELECT TABLE_SCHEMA, COUNT(*) AS tables_visible")
    a('  FROM information_schema.TABLES GROUP BY TABLE_SCHEMA ORDER BY TABLE_SCHEMA;')
    a(f'--   기대: {", ".join(f"{s}={len(t)}" for s, t in sorted(tables.items()))}')
    a('--   `mysql`·`performance_schema`·`sys` 가 **한 줄도 안 나와야** 한다.')
    a('-- 쓰기가 막혔나 (둘 다 거부돼야 한다):')
    a('--   INSERT INTO `sim_portfolio`.`mkt_irs_close` (irs_date) VALUES ("2000-01-01");')
    a('--   SELECT user, password FROM mysql.user LIMIT 1;')
    a('')
    a('-- ── 4. 바꿔 끼우는 자리 · 무엇이 달라지나 ───────────────────────────')
    a('-- 설정 열쇠: `huginn-server/.env` 의 **HUGINN_DB_USER · HUGINN_DB_PASSWORD**')
    a('--   (`config.toml` 이 아니다 — 자격은 `.env` 에만 산다. `huginn/config.py::ENV_KEYS`)')
    a('--   `HUGINN_DB_HOST`·`PORT`·`NAME` 은 그대로. 바꾼 뒤 **서버 재기동**이 필요하다.')
    a('--')
    a('-- 달라지는 것 (실측 2026-11-25):')
    a('--   · `freshness`  — 멀쩡하다. FRESH 의 표 전부에 권한이 있다(시험이 지킨다).')
    a('--   · `sql_read`   — 위 표 밖은 1142 로 거부된다. **그게 목적이다** —')
    a('--                    코드 가드와 권한이 처음으로 같은 경계를 본다.')
    a('--   · `schema_peek` — ⚠ **탐색이 좁아진다.** MariaDB 가 권한 있는 객체만 보이므로')
    a('--                    안 준 표는 **이름조차** 안 나온다. 「없다를 적기 전에 여기부터')
    a('--                    본다」는 그 도구의 쓰임이 「준 것만 확인한다」로 바뀐다.')
    a('--                    ⇒ 새 표를 쓰려면 **권한을 먼저** 늘려야 한다(오너 결정).')
    a('--   · ✅ `kbond`    — **2026-11-25 에 `allow_schemas` 에서 빠졌다**(오너 결정:')
    a('--                    딜러 이름이 붙은 호가 자료는 정해지기 전까지 Huginn 이 안 본다).')
    a('--                    빼기 전에도 권한이 **한 줄도 없었다**(쓰는 도구·레지스트리')
    a('--                    항목 0) ⇒ 이 파일은 그 결정 전후로 **바이트가 같다**.')
    a('--                    그래서 이 계정으로 바꾸는 일과 그 결정은 서로 무관하다.')
    a('')
    a('-- ── 5. 되돌리기 ───────────────────────────────────────────────────────')
    a(f"-- REVOKE ALL PRIVILEGES, GRANT OPTION FROM '{USER}'@'{HOST}';")
    a(f"-- DROP USER '{USER}'@'{HOST}';")
    a('--   되돌리면 Huginn 은 `.env` 의 옛 계정으로 돌아간다 — 서버 재기동이 필요하다.')
    return '\n'.join(L) + '\n'


def main(argv: list[str]) -> int:
    text = render(wanted())
    if '--write' in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        #   ★★★ **`newline='\n'` 이 없으면 이 자가 제 손으로 더티 경로를 만든다**
        #     [5.4 S2 실측]. `write_text` 는 Windows 에서 `\n` 을 `\r\n` 으로 바꾸고,
        #     리포는 `.gitattributes` 로 이 파일을 `eol=lf` 로 들고 있다 ⇒ 돌리는
        #     즉시 `git ls-files --eol` 이 `i/lf w/crlf` 가 되고 `git status` 는 ` M`
        #     인데 `git diff` 는 **빈다**(5.3 이 61→63 으로 늘어난 것을 보고 손으로
        #     바이트를 되돌린 그 자리다). 고칠 곳은 되돌리는 쪽이 아니라 **쓰는 쪽**이다.
        OUT.write_text(text, encoding='utf-8', newline='\n')
        print(f'wrote {OUT.relative_to(HERE)} ({len(text.splitlines())} lines)')
        return 0
    if not OUT.exists():
        print(f'STOP {OUT.relative_to(HERE)} 가 없다 — `--write` 로 뽑아라')
        return 1
    same = OUT.read_text(encoding='utf-8') == text
    print('OK 허용 목록과 스크립트가 같다' if same else
          'STOP 갈렸다 — `--write` 로 다시 뽑아라')
    return 0 if same else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
