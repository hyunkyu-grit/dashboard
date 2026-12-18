# -*- coding: utf-8 -*-
"""MariaDB **읽기 전용** 리더. 세 겹이다.

규율은 `03_data/collect/dbro.py` 에서 가져왔고 **코드는 독립이다** — 그 모듈은
`BW_MYSQL_*` 로 붙고(이 판의 지시가 그 자격을 금지한다) 옆 폴더의 `keys.py` 를
sys.path 로 받아야 해서 이 리포에서 그냥 import 되지 않는다(실측).

## 「읽기 전용」의 세 겹

1. **계정의 권한.** 오너가 받아 둔 자는 `GRANT SELECT ON *.*` 뿐이다(2026-11-24 실측).
   가장 센 층이다 — INSERT 를 보내면 서버가 1044 로 끊는다.
2. **문장 종류 거부.** `SELECT/SHOW/DESCRIBE/DESC/EXPLAIN/WITH` 로 시작하지 않으면
   `NotReadOnly`. 보안 장치가 아니라 **실수 장치**다: 나중에 누가 이 헬퍼로 UPDATE 를
   보내려 하면 런타임에 걸리고 그 자리에서 이 결정을 다시 만난다.
3. **세션 잠금.** 모든 연결이 `SET SESSION TRANSACTION READ ONLY` 로 열린다.

INSERT/UPDATE/DDL 을 낼 길이 이 파일에 없다. 붙이려면 이 파일을 고쳐야 하고 그 diff 는
리뷰에서 보인다.

## 상한은 **가져올 때** 막는다

`LIMIT` 을 SQL 에 붙이는 것은 **서버가 적게 읽게 하는 최적화**일 뿐이고, 상한의
실제 집행은 `fetchmany(cap + 1)` 이 한다.

★★★ 왜 그렇게 바꿨나(2026-11-24, 보안 검토가 잡았다). 처음 판은 「꼬리에 `LIMIT n`
  이 있나」를 정규식으로 보고 없으면 붙였다. 그 검사는 **파서 차이에 진다**:
  `… /*c*/ LIMIT 9`, 꼬리의 부질의 안 `LIMIT`, `UNION` 뒤의 문장 — 어느 것이든
  「이미 있다」로 읽히면 상한이 **안 붙는다**. 그리고 모델이 `sql_read` 로 제 SQL 을
  쓰는 자리가 있으므로 그 틈은 모델이 고를 수 있는 틈이다.
  가져올 때 세면 SQL 이 무엇이든 **상한을 넘길 수 없다.**

## 붙이는 쪽은 여전히 **도구가** 한다

`LIMIT` 과 문장 시간 제한을 **모델이 적지 않는다.** 모델이 적게 하면 언젠가 안 적고,
그날은 1,000만 행을 맥락에 밀어 넣는다(`investor_intra` 가 실제로 1,007만 행이다).
"""
from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass
from typing import Any

import pymysql

from .config import CFG, scrub

_ALLOWED = re.compile(r'^\s*(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN|WITH)\b', re.I)
#   ★ `LIMIT` 을 붙일 수 있는 것은 **SELECT 와 WITH 만**이다. `SHOW COLUMNS … LIMIT 200`
#     은 MariaDB 가 1064 로 거절한다(실젝 2026-11-24 — 첫 판이 그걸로 터졌다).
#   ── 허용 스키마 — **양성 목록** ──────────────────────────────────────────────
#
#   ★★★ 「나쁜 이름이 보이나」(거부 목록)가 아니라 「만지는 표가 **전부** 목록에 있나」를
#     묻는다. 그러면 못 알아본 꼴이 **거절되는 쪽**으로 떨어진다. 거부 목록은 반대로
#     못 알아본 꼴을 통과시키고, 이 리포는 그 병을 세 번 밟았다(행 상한 둘 · 스키마 하나).
#
#   ⚠ 이것은 코드 쪽 울타리다. 진짜 경계는 계정 권한이고 이 계정은 `SELECT ON *.*` 다
#     (실측 2026-11-24) — 좁히는 것은 오너와 데이터 엔지니어 몫으로 남아 있다.
ALLOW_SCHEMAS = {x.lower() for x in CFG.sql['allow_schemas']}
#   스키마를 열면서 **표를 가두는** 자리. 여기 없는 스키마는 표 제한이 없다(종전과 같다).
ALLOW_TABLES: dict[str, frozenset[str]] = {
    k.lower(): frozenset(x.lower() for x in v)
    for k, v in (CFG.sql.get('allow_tables') or {}).items()
}

#   ── 주석·문자열·역따옴표 이름을 **한 번에 왼쪽부터** ──────────────────────────
#
#   ★★★ 교대 하나로 묶는 것이 핵심이다(보안 검토 4판, 2026-11-24).
#     앞 판은 주석을 **먼저** 지우고 그다음 문자열을 지웠다. 서버는 왼쪽부터
#     한 번에 읽으므로 문자열이 먼저 시작하면 그 안의 `--` 는 주석이 아니다 —
#     앞 판은 그것을 주석으로 보고 **줄 끝까지 지웠고**, 지워진 자리에 진짜 표
#     참조가 숨을 수 있었다:
#         SELECT '-- x' AS a, (SELECT user FROM mysql.user) u FROM ours.t
#     `re.finditer` 는 겹치지 않게 왼쪽부터 먹으므로 **「먼저 시작한 것이 이긴다」**가
#     공짜로 따라온다 = 서버가 읽는 순서다. 토크나이저 없이 순서 차이가 사라진다.
_TOKEN = re.compile(
    "'(?:[^']|'')*'"          # 홑따옴표 문자열
    '|"(?:[^"]|"")*"'           # 쌍따옴표 문자열
    '|`[^`]*`'                   # 역따옴표 식별자 — **같은 지나감에서** 먹는다
    '|/' + chr(92) + chr(42) + '.*?' + chr(92) + chr(42) + '/'
    #   ↑ 블록 주석. 정규식에서 `*` 는 escape 해야 한다(안 하면 multiple repeat).
    #     글자로 안 적는 까닭은 이 리포의 훅이 역슬래시 든 heredoc 을 막기 때문.
    '|--[^' + chr(10) + ']*'     # 줄 주석
    '|#[^' + chr(10) + ']*', re.S)

#   역따옴표 이름 안에 이런 것이 있으면 거절한다 — 우리 자료에 그런 이름은 없고,
#   남겨 두면 「이것은 문자열인가 이름인가」를 또 생각해야 한다.
_BAD_IN_IDENT = ("'", '"', '/' + chr(42), chr(42) + '/', '--', '#')


def _strip(sql: str) -> tuple[str, str]:
    """`(clean, bare)` — 둘 다 **한 번의** 왼쪽부터 지나감에서 나온다.

    `clean` 은 문자열·주석을 지우고 **역따옴표 이름은 살린 판**이다(스키마를
    읽어야 한다). `bare` 는 토큰을 **전부** 뺀 나머지 — 거기 남은 따옴표는
    짝이 안 맞는 것이다.
    """
    out, bare, pos = [], [], 0
    for m in _TOKEN.finditer(sql):
        out.append(sql[pos:m.start()])
        bare.append(sql[pos:m.start()])
        tok = m.group(0)
        out.append(tok if tok.startswith('`') else ' ')
        bare.append(' ')
        pos = m.end()
    out.append(sql[pos:])
    bare.append(sql[pos:])
    return ''.join(out), ''.join(bare)
#   `` `DB_FI(by ky)`.`휴일` `` 처럼 역따옴표 안에 무엇이든 올 수 있다.
#   ★ 표 이름도 **잡는다**(2026-11-25). 스키마만 보면 「스키마는 열고 그 안에서 표
#     셋만」이라는 결정을 코드로 옮길 자리가 없다 — `ecos` 가 그 자리다(E3).
#   ── 역따옴표 **없는** 이름의 글자 ─────────────────────────────────────────────
#
#   ★★★ **`[A-Za-z0-9_$]` 가 한글 표 이름을 못 잡았다** [5.4 S3 실측 2026-11-30].
#     MariaDB 는 `SELECT … FROM infomax.국고통_당일대차거래` 를 **그냥 돈다**(역따옴표가
#     없어도 된다). 그런데 이 검사는 그 이름을 식별자로 못 알아보고 ⇒ 「한정되지
#     않았다」로 떨어뜨려 **「infomax 은 스키마 한정이 아니다」**라는 엉뚱한 까닭으로
#     거절했다. 거절이므로 **구멍은 아니다** — 양성 허용 목록의 설계(「못 알아본 꼴은
#     거절되는 쪽으로」)가 그 자리를 지켰다. 그러나 이 판이 모델에게 **한글 이름 표
#     열하나**를 카탈로그로 쥐여 주므로, 그 트집은 이제 호출 하나를 버리는 값이 된다.
#   ⇒ `\w` 는 파이썬 3 에서 **유니코드**다(글자·숫자·밑줄) ⇒ 한글이 들어온다. 넓히는
#     쪽이 **더 센 쪽**이다: 전에는 「못 알아봐서 거절」이었고 이제는 「알아보고 허용
#     목록에 견준다」 — 열리는 것은 역따옴표로 적었으면 **이미 열렸던 것**뿐이다.
#   ⚠ 공백·따옴표·점·괄호는 안 들어온다(`\w` 가 안 받는다) ⇒ `` `DB_FI(by ky)` `` 처럼
#     괄호가 든 이름은 **여전히 역따옴표가 필수**다. MariaDB 도 그렇다.
_ID = r'[\w$]+'
_IDENT = r'`[^`]+`|' + _ID

_QUAL = re.compile(r'(?:`([^`]+)`|(' + _ID + r'))\s*\.\s*(?:`([^`]+)`|(' + _ID + r'))')
#   표를 «점 없이» 가리키는 문장들. 아래 `schema_block` 이 이 꼴에서는 표를 가둔
#   스키마를 통째로 거절한다 — 그 꼴로는 허용 목록을 걸 자리가 없다.
_META = re.compile(r'^\s*(SHOW|DESCRIBE|DESC|EXPLAIN)\b', re.I)
#   한정 여부는 **둘째 조각이 잡혔나**로 본다 — 글자에 점이 있나로 세면
#   `` `DB_FI(by ky)` `` 같은 이름에서 틀린다(실측 2026-11-24).
_TARGET = re.compile(
    r'\b(?:FROM|JOIN)\s+(?:(?P<paren>\()|'
    r'(?P<first>' + _IDENT + r')'
    r'(?P<rest>\s*\.\s*(?:' + _IDENT + r'))?)', re.I)
#   `SHOW GRANTS` 가 같이 내는 비밀번호 해시. 평문이 아니라 해시라서
#   `scrub()` 이 못 잡는다 — 따로 지운다.
_GRANT_SECRET = re.compile(r"IDENTIFIED BY PASSWORD\s+'[^']*'", re.I)
_CTE = re.compile(r'(?:\bWITH\b|,)\s*(?:`([^`]+)`|(' + _ID + r'))\s+AS\s*\(', re.I)


def qualified_tables(sql: str) -> list[str]:
    """그 SQL 이 만지는 **`스키마.표`** 들. 울타리가 쓰는 `_QUAL` 과 **같은 자**다.

    ★ 왜 여기 사나: 표 이름을 찾는 정규식이 두 자리에 있으면 한 자리는 반드시
      낡는다. 울타리(`check`)가 이미 이 일을 하고 있었으므로 **그 자를 내보낸다.**
    ⚠ 점 없는 꼴(`SHOW TABLES IN ecos`)은 안 잡는다 — 그 길은 `check` 가 닫았다.
    """
    clean, _ = _strip(sql)
    out: list[str] = []
    for m in _QUAL.finditer(clean):
        sch = _bare(m.group(1) or m.group(2) or '')
        tbl = _bare(m.group(3) or m.group(4) or '')
        if sch and tbl and f'{sch}.{tbl}' not in out:
            out.append(f'{sch}.{tbl}')
    return out


def _bare(tok: str) -> str:
    return tok.strip().strip('`').lower()


#   ── 모호함을 만드는 글자 — **파싱하지 않고 거절한다** ────────────────────────
#
#   ★★★ 2026-11-24, 보안 검토 3판. 아래 둘은 「검사와 서버가 **다르게 읽는**」 자리다:
#     · `/*! … */` · `/*M! … */` — MariaDB 는 그 안을 **실행한다.** 주석으로 보고 지우면
#       검사는 아무것도 못 보고 서버는 돈다(실연: `FROM /*!99999 mysql.user */ …` 가
#       통과했다).
#     · 역슬래시 — MySQL 기본 설정에서 `'a\''` 의 escape 다. 「리터럴 안인가 밖인가」를
#       검사와 서버가 다르게 세게 만든다.
#   ⚠ 앞 판은 여기에 「**유일한** 글자다」라고 적었다. **틀렸다** — 걷는 **순서**가
#     같은 일을 하고(검토 4판이 잡았다), 역따옴표 이름도 그랬다. 글에 「유일」을
#     적으면 다음 사람이 다른 길을 안 찾는다. 이제 그 셋을 한 지나감이 막는다.
#
#   파서를 들이면 차이가 **옮겨 갈 뿐**이다(그 파서와 MariaDB 사이에 또 생긴다).
#   그래서 모호함을 **만드는 글자를 안 받는다** — 실측으로 우리 `.sql` 일곱에 역슬래시
#   0개 · 실행 주석 0개이고, `schema_peek` 의 LIKE 패턴은 **파라미터**로 가므로 공짜다.
_AMBIGUOUS = (
    ('/*!', 'MariaDB 실행 주석(`/*! … */`)은 서버가 **실행한다** — 주석이 아니다.'),
    ('/*m!', 'MariaDB 실행 주석(`/*M! … */`)은 서버가 **실행한다** — 주석이 아니다.'),
    (chr(92), '역슬래시는 문자열 escape 라 「리터럴 안인가」를 모호하게 만든다. '
                'LIKE 패턴은 파라미터로 보내라.'),
)


def schema_block(sql: str) -> str | None:
    """허용 목록을 벗어나는 자리가 있으면 **까닭**을 돌려준다. 없으면 `None`.

    ⓐ 주석·리터럴을 걷고 → ⓑ 모든 `schema.table` 의 스키마를 보고 →
    ⓒ `FROM`/`JOIN` 대상이 스키마 한정인지 본다(한정 안 된 이름은 ⓑ 를 비껴간다).
    """
    #   ★ 걷기 **전**에 모호함을 거절한다. 걷고 나서 보면 이미 늦다 —
    #     `/*! … */` 는 걷는 순간 사라지고 서버는 그것을 실행한다.
    low_raw = sql.lower()
    for needle, why in _AMBIGUOUS:
        if needle in low_raw:
            return why
    clean, bare = _strip(sql)
    #   걷고도 홀수 개의 따옴표가 **나머지에** 남으면 어디가 리터럴인지 모른다 ⇒ 거절.
    #   아는 척하고 넘기는 것이 파서 차이의 시작이다.
    for q in ("'", '"'):
        if bare.count(q) % 2:
            return f'따옴표({q})가 짝이 안 맞는다 — 어디가 문자열인지 못 가른다.'
    #   역따옴표 이름 안에 따옴표나 주석 표시가 있으면 거절한다(위 까닭).
    for m in re.finditer('`([^`]*)`', clean):
        for bad in _BAD_IN_IDENT:
            if bad in m.group(1):
                return (f'역따옴표 이름 안에 {bad!r} 가 있다 — 그런 이름은 우리 자료에 '
                        '없고, 「문자열인가 이름인가」를 모호하게 만든다.')
    for m in _QUAL.finditer(clean):
        sch = _bare(m.group(1) or m.group(2) or '')
        if sch and sch not in ALLOW_SCHEMAS:
            return (f'{sch} 스키마는 이 도구가 보는 자료가 아니다. '
                    '보는 자리는 config.toml 의 allow_schemas 에 적혀 있다.')
        #   ★★★ **스키마를 열면서 표를 가둔다** [OWNER E3 · 2026-11-25].
        #     `ecos` 는 스키마에 세 표만 쓰고(`series`·`items`·`tables`) 나머지는 안 본다.
        #     스키마 단위로만 열면 그 결정이 **코드에 없는 결정**이 되고, 다음 사람이
        #     「스키마가 열려 있으니 되겠지」로 다른 표를 민다. 허용 목록이라 **못
        #     알아본 이름은 거절**된다 — 거부 목록과 반대 방향이다.
        allowed = ALLOW_TABLES.get(sch)
        if allowed is not None:
            tbl = _bare(m.group(3) or m.group(4) or '')
            if tbl and tbl not in allowed:
                return (f'{sch}.{tbl} 은 이 도구가 보는 표가 아니다. '
                        f'{sch} 에서 보는 것은 ' + ' · '.join(sorted(allowed))
                        + ' 뿐이다(config.toml 의 allow_tables).')
    #   ★★★ **`SHOW`·`DESCRIBE` 는 «스키마.표» 꼴을 안 쓰고도 표를 가리킨다**
    #     (보안 검토 2026-11-25). `SHOW TABLES IN ecos` · `SHOW COLUMNS FROM
    #     collect_log IN ecos` 는 위의 `_QUAL` 가 **한 건도 못 잡는다**(점이 없다) ⇒
    #     표를 가둔 스키마에서 허용 밖 표의 이름과 열이 그대로 새어 나간다.
    #     거부 목록으로 꼴을 하나하나 막는 길은 이 리포가 세 번 져 봤다 ⇒ **닫는다**:
    #     표를 가둔 스키마를 `SHOW`/`DESCRIBE`/`EXPLAIN` 으로 들여다보는 것을 금지하고
    #     그 쓰임은 `schema_peek` 으로 보낸다(그 자도 같은 표 목록으로 거른다).
    if _META.match(bare) and ALLOW_TABLES:
        #   ★★★ **울타리가 하나라도 있으면 SHOW·DESCRIBE·EXPLAIN 을 다 닫는다**
        #     (보안 검토 2026-11-26 · 네 번째다).
        #   ⛔ 앞 판은 **낱말 조각**으로 울타리 친 스키마를 찾았다:
        #       words = re.findall(r'[A-Za-z0-9_$]+', clean.lower())
        #     그 자는 `ecos` 는 잡지만 **`db_fi(by ky)` 는 못 잡는다** — 괄호와
        #     빈칸과 한글이 든 이름은 그 정규식이 조각으로 쪼개므로
        #     (`db_fi` · `by` · `ky`) 열쇠와 **같아지는 낱말이 없다**.
        #     실측: ``SHOW TABLES IN `DB_FI(by ky)` `` 가 그대로 지나갔고,
        #     그러면 [P1] 이 가둔 1,285 표의 **이름이 다 새어 나간다.**
        #   ⇒ 이름을 맞히는 길을 네 번째로 고치지 않는다. 이 꼴 자체를 닫는다 —
        #     표와 열을 보는 자리는 `schema_peek` 하나이고 그 자는 **같은
        #     울타리로** 거른다. 「무엇을 찾아 맞히는가」가 이 리포가 세 번 진 게임이다.
        return ('SHOW·DESCRIBE·EXPLAIN 은 쓰지 않는다 — 그 꼴은 표 이름을 점 없이 '
                '가리켜 표 허용 목록을 비껴간다. 표와 열은 `schema_peek` 으로 봐라.')

    ctes = {_bare(m.group(1) or m.group(2) or '') for m in _CTE.finditer(clean)}
    for m in _TARGET.finditer(clean):
        if m.group('paren'):             # 파생 표 — 안쪽이 다시 이 검사를 받는다
            continue
        if m.group('rest'):              # `스키마`.`표` — 스키마는 위에서 이미 봤다
            continue
        name = _bare(m.group('first') or '')
        if name in ctes:                 # `WITH x AS (...) … FROM x`
            continue
        return (f'{name} 은 스키마 한정이 아니다. '
                '`스키마`.`표` 꼴로 적어야 한다 — 한정 없는 이름은 허용 목록을 비껴간다.')
    return None


#   감싸기에 쓰는 줄바꿈. 글자로 박으면 역슬래시가 섞여 읽기 어렵다.
NL = chr(10)
_TAKES_LIMIT = re.compile(r'^\s*(SELECT|WITH)\b', re.I)

#   앞머리 주석 — `.sql` 파일은 **왜 이 질의인가**를 머리말로 들고 있다. 그 글을 벗기고
#   문장 종류를 본다. 벗기지 않으면 `-- 국고…` 로 시작하는 질의가 통째로 거부된다
#   (실측 2026-11-24: 도구 아홉 중 여섯이 그걸로 죽었다).
#   ⚠ 벗기는 것은 **앞머리만**이다. 질의 안쪽 주석은 MariaDB 가 알아서 읽는다.
_LEAD_COMMENT = re.compile(r'^(?:\s*--[^\n]*\n|\s*/\*.*?\*/\s*|\s*\n)+', re.S)


def strip_lead(sql: str) -> str:
    """앞머리 주석과 빈 줄을 벗긴 글. 검사와 LIMIT 붙이기가 이것을 본다."""
    return _LEAD_COMMENT.sub('', sql, count=1)


class NotReadOnly(RuntimeError):
    """읽기 전용 헬퍼로 쓰기 문장을 보내려 했다."""


class RowCapHit(RuntimeError):
    """상한만큼 돌아왔다 — 결과가 **잘렸을 수 있다**. 조용히 넘기지 않는다."""


@dataclass
class Result:
    columns: list[str]
    rows: list[tuple]
    latency_ms: int
    capped: bool


class Reader:
    """연결 넷을 돌려 쓰는 아주 작은 풀.

    ⚠ SQLAlchemy 를 안 들였다. 쓰는 것이 `query()` 하나이고, 이 서버는 사내 PC 한 대에서
      워커 하나로 돈다 — 풀 하나를 손으로 두는 것이 의존성 하나보다 싸다.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._free: list[pymysql.connections.Connection] = []
        self._made = 0
        self._size = int(CFG.sql['pool_size'])
        self._timeout = int(CFG.sql['statement_timeout_s'])
        self._cap = int(CFG.sql['row_cap'])

    # ── 연결 ──────────────────────────────────────────────────────────────────
    def _open(self) -> pymysql.connections.Connection:
        con = pymysql.connect(
            charset='utf8mb4', autocommit=True,
            connect_timeout=15, read_timeout=self._timeout + 10,
            write_timeout=self._timeout + 10,
            **CFG.db,
        )
        with con.cursor() as cur:
            #   ③ 세션 잠금. 서버가 쓰기를 거절한다.
            cur.execute('SET SESSION TRANSACTION READ ONLY')
            #   문장 시간 제한 — MariaDB 는 `max_statement_time`(초, 실수)이다.
            #   ⚠ MySQL 의 `max_execution_time`(밀리초)과 **다른 이름**이다. 서버가
            #     MariaDB 11.5 인 것을 확인하고 이 이름을 쓴다.
            cur.execute('SET SESSION max_statement_time = %s', (float(self._timeout),))
        return con

    def _take(self) -> pymysql.connections.Connection:
        with self._lock:
            if self._free:
                con = self._free.pop()
            elif self._made < self._size:
                self._made += 1
                con = None  # 아래에서 연다 (락 밖에서 — 네트워크 왕복이다)
            else:
                con = None
                self._made += 0
        if con is None:
            #   풀이 꽉 차 있으면 **새로 열지 않고 기다리지도 않는다** — 질의는 20초
            #   안에 끝나므로 다섯째 요청은 그냥 제 연결을 하나 더 연다. 네 개는
            #   「돌려 쓰는 수」이고 동시 상한이 아니다(이 서버는 사용자가 열 명이다).
            return self._open()
        try:
            #   ⚠ `ping(reconnect=True)` 는 PyMySQL 1.2 에서 폐기됐다. 살았는지만 보고
            #     죽었으면 **새로 연다** — 폐기 안내가 가리키는 길이 그것이다.
            con.ping(reconnect=False)
        except Exception:  # noqa: BLE001
            try:
                con.close()
            except Exception:  # noqa: BLE001
                pass
            con = self._open()
        return con

    def _give(self, con: pymysql.connections.Connection) -> None:
        with self._lock:
            if len(self._free) < self._size:
                self._free.append(con)
                return
        try:
            con.close()
        except Exception:  # noqa: BLE001
            pass

    # ── 질의 ──────────────────────────────────────────────────────────────────
    def grants_text(self) -> list[str]:
        """`SHOW GRANTS` — **비밀번호 해시를 지운 판.**

        ★ `SHOW GRANTS` 는 `IDENTIFIED BY PASSWORD '*…'` 를 같이 낸다. `scrub()` 은
          `.env` 의 **평문**만 가리므로 해시는 안 가려지고, 실제로 세션 출력에 한 번
          찍혔다(2026-11-24). 부르는 쪽이 기억해서 지우는 구조로 두면 또 찍힌다 —
          그래서 **지운 판만 나가는 문**을 둔다.
        """
        out = []
        for row in self.query('SHOW GRANTS').rows:
            out.append(_GRANT_SECRET.sub('IDENTIFIED BY PASSWORD <redacted>',
                                         scrub(row[0])))
        return out

    def query(self, sql: str, params: dict | tuple | None = None,
              *, cap: int | None = None) -> Result:
        """읽기 전용 질의. 상한을 **여기서** 붙인다.

        ★ `cap` 은 시험이 작은 수로 눌러 보기 위한 자리다. 기본은 `config.toml` 의 값.
        """
        bare = strip_lead(sql)
        if not _ALLOWED.match(bare):
            raise NotReadOnly('읽기 전용이다. 거부: ' + scrub(bare.strip()[:70]))
        #   머리말을 **보내지 않는다** — 서버 로그를 우리 주석으로 채울 까닭이 없고,
        #   `%(name)s` 치환이 주석 안의 `%` 를 만나면 터진다.
        body = bare.rstrip().rstrip(';')
        if ';' in body:
            raise NotReadOnly('문장 하나만 보낼 것 (세미콜론 발견)')
        #   ★ 허용 스키마 관문. **감싸기 전**에 본문을 본다 — 감싼 뒤에 보면 우리가
        #     붙인 `FROM (` 가 검사를 흐린다.
        blocked = schema_block(body)
        if blocked is not None:
            raise NotReadOnly(blocked)
        limit = self._cap if cap is None else cap
        #   ⚠ 앞 판은 「꼬리에 이미 LIMIT 이 있나」를 보고 없을 때만 붙였다. 그 자는
        #     꼬리의 부질의 LIMIT 에 속았고, 그러면 상한이 **안 붙었다** — 지금은
        #     묻지 않고 **감싼다**(아래). 「있나」를 보던 정규식은 치웠다.
        #   ★★★ **본문을 안 건드린다.** 상한은 **스트리밍 커서**가 맡는다(아래).
        #
        #   앞 판은 `SELECT * FROM (<본문>) _huginn_cap LIMIT n+1` 로 감쌌다. 까닭은
        #   맞았다 — PyMySQL 기본 커서는 버퍼드라 `execute()` 가 결과 전체를 메모리로
        #   끌어온 뒤 `fetchmany()` 가 돌므로, 그 자는 「읽는 양」을 못 묶는다.
        #   ⛔ 그런데 **MariaDB 는 파생 표 안의 `ORDER BY` 를 (LIMIT 이 같이 없으면)
        #     버린다** ⇒ 본문의 정렬이 통째로 사라졌다. 도구 SQL 일곱이 전부
        #     `ORDER BY … DESC` 로 「새 것부터」를 전제하고 `rows[:200]` 을 모델에
        #     주므로, 모델은 **가장 묵은 200줄**을 보고 있었다(실측 2026-11-24:
        #     11-20 을 물은 문항이 10-12 자료를 받고 「못 찾았다」고 답했다).
        #   ★★★ 그리고 상한 시험은 **초록이었다** — 줄 수와 `capped` 만 보고
        #     **어느 줄인지**를 안 봤다. 「양」을 세는 가드는 「무엇이 왔나」를 못 지킨다.
        #
        #   ⇒ 감싸기를 버리고 `SSCursor` 로 간다: 줄이 오는 대로 읽으니 `fetchmany`
        #     가 **읽는 양을 진짜로** 묶고, 본문은 그대로여서 정렬이 산다. 모델이
        #     꼬리에 `LIMIT` 을 적어도 상관없다 — 우리가 n+1 줄만 읽는다.

        t0 = time.perf_counter()
        con = self._take()
        #   덜 읽고 끊으면 남은 줄이 **선에 걸려 있다** ⇒ 그 연결은 돌려 쓰지 않고
        #   닫는다. 끝까지 읽은 연결만 풀로 돌아간다.
        drop = True
        try:
            cur = con.cursor(pymysql.cursors.SSCursor)
            try:
                #   ★★★ 인자가 없으면 **아예 안 넘긴다.** `params or ()` 로 빈
                #     튜플을 주면 PyMySQL 이 `query % args` 를 돌리고, 그러면
                #     `LIKE '%경쟁%'` 의 `%경` 이 서식 자리표로 읽혀 터진다
                #     (`not enough arguments for format string`).
                #   ⚠ 모델이 `sql_read` 에 `LIKE '%…%'` 를 쓰는 것은 **아주 흔하다** —
                #     골든 셋을 짓다 12개가 이것으로 죽어서 찾았다(2026-11-24).
                if params:
                    cur.execute(body, params)
                else:
                    cur.execute(body)
                #   ★★★ **여기가 상한이다.** `limit + 1` 을 가져와서 「더 있었나」를
                #     알고, 돌려줄 때는 `limit` 까지만 자른다. 커서가 스트리밍이므로
                #     SQL 이 무엇이든 이 줄을 넘어 **선에서 올라오지 않는다.**
                fetched = cur.fetchmany(limit + 1)
                cols = [d[0] for d in (cur.description or [])]
                over = len(fetched) > limit
                rows = fetched[:limit]
                if not over:
                    drop = False          # 다 읽었다 — 돌려 쓸 수 있다
            finally:
                #   ⚠ **끝까지 읽은 커서만** 닫는다. 덜 읽은 `SSCursor` 를 닫으면
                #     PyMySQL 이 남은 줄을 선에서 **다 읽어 버려** 상한이 뜻을
                #     잃는다 ⇒ 그 쪽은 연결째 버린다(`drop`).
                if not drop:
                    cur.close()
        except Exception as exc:  # noqa: BLE001
            #   ★★★ 예외 글을 **지워서** 올린다. MariaDB 는 권한 오류에 사용자 이름을
            #     넣는다(실측 2026-11-24: `1044 Access denied for user '…'@'%'`).
            raise RuntimeError(f'{type(exc).__name__}: {scrub(exc)}') from None
        finally:
            if drop:
                #   ★ **「다 끝났다」고 먼저 표시한 뒤** 끊는다. 안 하면 PyMySQL 이
                #     나중에 커서·결과를 정리하며 **남은 줄을 선에서 읽으려** 하고,
                #     소켓이 이미 없어서 `Exception ignored … NoneType.read` 를
                #     수십 줄 쏟는다(실측 2026-11-24). 읽지 않는 것이 요점인데
                #     치우는 길이 읽으러 가면 요점이 무너진다.
                res = getattr(con, '_result', None)
                if res is not None:
                    res.unbuffered_active = False
                try:
                    con.close()
                except Exception:  # noqa: BLE001
                    pass
                with self._lock:
                    #   풀이 다시 채워질 수 있게 센 수를 줄인다.
                    self._made = max(0, self._made - 1)
            else:
                self._give(con)

        ms = int((time.perf_counter() - t0) * 1000)
        #   `over` 가 참이면 **진짜로 더 있었다**. `len(rows) == limit` 만 보면
        #   「딱 상한만큼 있었다」와 「잘렸다」를 못 가른다.
        return Result(columns=cols, rows=list(rows), latency_ms=ms, capped=over)

    def scalar(self, sql: str, params: Any = None) -> Any:
        r = self.query(sql, params, cap=1)
        return r.rows[0][0] if r.rows else None

    def ok(self) -> tuple[bool, int, str | None]:
        """살아 있나. 지연(ms)과 **지운** 까닭을 돌려준다."""
        try:
            t0 = time.perf_counter()
            self.query('SELECT 1', cap=1)
            return True, int((time.perf_counter() - t0) * 1000), None
        except Exception as exc:  # noqa: BLE001
            return False, 0, scrub(exc)[:200]


READER = Reader()
