# -*- coding: utf-8 -*-
"""질문과 SQL 을 **자리표로 가린 꼴**로 바꾼다. 원장에 적기 위한 자.

왜 가리나 — 원장은 「무엇을 **어떻게** 묻는가」를 모으는 자리이고 「무엇이 **얼마였나**」를
모으는 자리가 아니다. 수를 그대로 적으면:
  · 그 파일이 **자료 사본**이 된다(원장은 git 밖이지만 사람이 읽고 옮긴다)
  · 질문 꼴을 세려는데 `3.62` 와 `3.59` 가 **다른 질문**으로 세어진다
  · 뒤에 이 기록을 프롬프트에 되먹이는 날, 모델이 **지난 답의 수**를 보게 된다 —
    그것이 D6(모델은 수를 만들지 않는다)을 조용히 무너뜨리는 길이다

⇒ **가리는 것은 보안이 아니라 «같은 질문을 같게 세기» 위한 것**이고, 수를 안 남기는 것이
  그 덤이다. 둘 다 원장이 커질수록 중요해진다.

★ 가리는 자는 **넓게** 잡는다. 「이건 안 가려도 되겠지」로 남긴 수가 뒤에 자료가 된다 —
  이 리포가 가드를 좁게 잡아 여러 번 샜다. 반대 방향의 비용은 자리표가 하나 더 느는 것뿐이다.
"""
from __future__ import annotations

import re

#   순서가 **중요하다** — 긴 꼴을 먼저 잡는다. 날짜를 수보다 먼저 잡지 않으면
#   `2026-11-24` 가 `<NUM>-<NUM>-<NUM>` 이 된다.
_RULES: tuple[tuple[re.Pattern[str], str], ...] = (
    #   날짜 — `2026-11-24` · `2026/11/24` · `26.11.24` · `11-24`
    (re.compile(r'\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b'), '<DATE>'),
    (re.compile(r'\b\d{1,2}[-/]\d{1,2}\b'), '<DATE>'),
    (re.compile(r'\b\d{4}년\s*\d{1,2}월(?:\s*\d{1,2}일)?'), '<DATE>'),
    (re.compile(r'\b\d{1,2}월\s*\d{1,2}일'), '<DATE>'),
    #   종목코드 — `국고03625-2912` · `KR1234-5678` (PASS 3 에서 이 꼴이 수로 세어졌다)
    (re.compile(r'[A-Za-z가-힣]+\d[\w]*-\d+'), '<BOND>'),
    (re.compile(r'\bKR\d{6,}\b'), '<BOND>'),
    #   테너 — `3Y` · `10년` · `6M` · `0.5Y`
    (re.compile(r'\b\d+(?:\.\d+)?\s*(?:Y|M)\b', re.I), '<TENOR>'),
    (re.compile(r'\b\d+(?:\.\d+)?\s*(?:년|개월)\b'), '<TENOR>'),
    #   창 크기 — `5영업일` · `20거래일` · `10일`
    (re.compile(r'\b\d+\s*(?:영업일|거래일|일)\b'), '<WINDOW>'),
    #   남은 수 전부 — 단위가 붙어 있으면 같이 먹는다(`3.62%` · `-1.7bp` · `600억원`)
    (re.compile(r'-?\d[\d,]*(?:\.\d+)?\s*(?:%|bp|억원|억|조원|조|원)?'), '<NUM>'),
)


def question_template(text: str) -> str:
    """질문을 자리표 꼴로. **수는 하나도 남지 않는다.**

    >>> question_template('국고 3Y 가 2026-11-24 에 3.62% 였나')
    '국고 <TENOR> 가 <DATE> 에 <NUM> 였나'
    """
    out = (text or '').strip()
    for pat, tag in _RULES:
        out = pat.sub(tag, out)
    #   연달아 붙은 같은 자리표는 하나로 — `<NUM> <NUM> <NUM>` 은 꼴을 흐린다.
    out = re.sub(r'(<(?:NUM|DATE|TENOR|BOND|WINDOW)>)(\s*\1)+', r'\1', out)
    return re.sub(r'\s+', ' ', out).strip()


#   ── SQL 쪽 — **교대 하나로 왼쪽부터 한 번만** 지나간다 ────────────────────────
#
#   ★★★ 여러 번 지나가면 **앞 지나감이 남긴 것을 뒤 지나감이 먹는다.** 첫 판은 역따옴표
#     이름을 자리표로 빼 뒀다가 되돌렸는데 그 자리표에 숫자가 들어 있어서 수 치환이
#     그걸 먹었다 — `` `sim`.`t` `` 가 `<NUM> . <NUM>` 이 됐다. PASS 3 의 SQL 스캐너가
#     같은 병을 앓았다(주석을 문자열보다 먼저 걷었다). 교대 하나면 그 종류가 사라진다.
#
#   ⚠ 역따옴표 식별자는 **안 가린다** — 그것은 값이 아니라 **표·열 이름**이고, 어느 표를
#     읽었는지는 원장이 알아야 하는 사실이다. 그래서 「먼저 먹고 그대로 돌려준다」.
_SQL_TOKEN = re.compile(
    r"`[^`]*`"                                  # 역따옴표 이름 — 그대로 둔다
    r"|'(?:[^']|'')*'"                          # 문자열 리터럴
    r'|"(?:[^"]|"")*"'
    #   수 — 앞뒤가 글자·점이면 수가 아니다(`irs_3y` 의 3 · `1.2.3`)
    r'|(?<![\w.\$])-?\d+(?:\.\d+)?(?![\w.])'
)


def sql_template(sql: str) -> str:
    """SQL 을 자리표 꼴로. 리터럴만 가리고 **표·열 이름은 남긴다.**

    >>> sql_template("SELECT a FROM t WHERE d > '2026-11-01' LIMIT 10")
    'SELECT a FROM t WHERE d > <STR> LIMIT <NUM>'
    """
    def swap(m: re.Match[str]) -> str:
        tok = m.group(0)
        if tok.startswith('`'):
            return tok
        if tok[0] in ("'", '"'):
            return '<STR>'
        return '<NUM>'

    return re.sub(r'\s+', ' ', _SQL_TOKEN.sub(swap, sql or '')).strip()


def has_digit(text: str) -> bool:
    """자리표 꼴에 **수가 남았나.** 시험이 이걸로 센다."""
    return bool(re.search(r'\d', text or ''))
