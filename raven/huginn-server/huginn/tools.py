# -*- coding: utf-8 -*-
"""결정론 도구 아홉. **수는 전부 여기서 나온다** [D6].

## 결과의 모양 (spec B7)

    {ok, data, source:{table, asof, rows, latencyMs}, absent:[{what, reason}]}

`null` 은 **「없다」**이고 0 이 아니다. 0 으로 바꾸면 「증권사가 안 샀다」 같은 거짓말이
수가 되어 나간다 — `flow_investor` 의 `증권사` 열이 정확히 그 자리다.

## 모델에게 가는 줄과 UI 에게 가는 줄이 **다르다**

맥락에는 `rows_to_model`(200)줄까지만 넣는다. 전체(최대 `row_cap` 5,000)는 UI 로
`table` 사건으로 간다. 모델에 5,000줄을 밀어 넣으면 토큰이 터지고, UI 에 200줄만
주면 사람이 「표가 잘렸다」를 모른다.

## SQL 은 `.sql` 파일에 있다

프롬프트 안에 SQL 을 적지 않는다. 적으면 모델이 그 글자를 고쳐 쓰고, 그러면 질의가
**모델의 산출물**이 된다. 모델이 직접 SQL 을 쓰는 자리는 `sql_read` 하나이고 거기엔
거부 목록과 상한이 걸린다.
"""
from __future__ import annotations

import datetime as dt
import pathlib
import re
import time
from typing import Any, Callable

from . import sources as REG
from .refusal import REFUSAL_KEYS  # noqa: F401  (구조 시험이 묶는 자)
from .config import CFG, scrub
from . import aggs, curves
from .db import (READER, NotReadOnly, ALLOW_SCHEMAS, ALLOW_TABLES,
                 _strip, qualified_tables)

SQL_DIR = pathlib.Path(__file__).resolve().parent / 'sql'
ROWS_TO_MODEL = int(CFG.sql['rows_to_model'])
ROW_CAP = int(CFG.sql['row_cap'])


def _sql(name: str) -> str:
    return (SQL_DIR / f'{name}.sql').read_text(encoding='utf-8')


# ──────────────────────────────────────────────────────────────────────────────
#  출처의 **사람이 읽는 이름** [OWNER 2026-12-02 · 대화 화면]
#
#  ★★★ **사람 화면에 `스키마.표` 가 서지 않는다.** 트레이더가 읽을 것은 「인포맥스
#    국고채 입찰결과 · 기준 2026-12-01」이고 `infomax_API.ktb_auction_result` 가 아니다.
#    표 이름은 원장에 그대로 남는다(`data/evidence/*.json`) — 지우는 것이 아니라
#    **보는 자리를 가른다.**
#  ★ 자리를 **서버**에 둔다 — 표의 뜻을 아는 쪽이 여기고, 화면이 글자를 베껴 적으면
#    표가 늘 때 한 자리가 낡는다. 사건(`sources`)에 `label` 로 실려 간다.
#  ⚠ **이름을 지어내지 않는다.** 모르는 표는 **스키마의 이름**으로 떨어진다(아래) —
#    그것도 사람이 읽는 글이고 `스키마.표` 가 아니다. 그래서 이 지도는 총함수다.
# ──────────────────────────────────────────────────────────────────────────────
SCHEMA_LABEL: dict[str, str] = {
    'infomax': '인포맥스',
    'infomax_api': '인포맥스',
    'db_fi(by ky)': '사내 채권 DB',
    'sim_portfolio': '사내 시뮬레이션 DB',
    'bbg_data': '블룸버그',
    'ecos': '한국은행 ECOS',
    'information_schema': 'DB 스키마',
}

#   표마다의 이름. **적힌 것만** 적는다 — 빈 자리는 위 스키마 이름이 받는다.
TABLE_LABEL: dict[str, str] = {
    'infomax_API.ktb_auction_result': '인포맥스 국고채 입찰결과',
    'infomax_API.msb_auction_schedule': '인포맥스 통안채 입찰',
    'infomax_API.msb_regular_result': '인포맥스 통안채 정례입찰 결과',
    'infomax_API.msb_buyback_result': '인포맥스 통안채 바이백 결과',
    'infomax_API.ktb_investor': '인포맥스 국고·통안 투자자별 순매수',
    'infomax_API.investor_intra': '인포맥스 장중 투자자별 매매',
    'infomax_API.check_fut_investor_daily': '인포맥스 국채선물 투자자별 매매',
    'infomax_API.irs_infomax': '인포맥스 IRS 금리',
    'infomax_API.swap_hist': '인포맥스 스왑 금리',
    'infomax_API.credit_supply_daily': '인포맥스 크레딧 발행·수급',
    'infomax_API.kofia_siga_matrix': '금투협 시가평가 금리',
    'infomax_API.check_rp_hist': '인포맥스 RP 금리',
    'infomax_API.check_rp_intraday': '인포맥스 장중 RP 금리',
    'infomax.국채_입찰': '인포맥스 국고채 입찰(회차·상장잔액)',
    'infomax.국채_발행정보': '인포맥스 국고채 발행정보',
    'infomax.통안채_발행정보': '인포맥스 통안채 발행정보',
    'infomax.국고통_상장잔액': '인포맥스 국고·통안 상장잔액',
    'infomax.국고통_전체_순매수거래량': '인포맥스 국고·통안 순매수',
    'infomax.국고통_외국인_잔고수량': '인포맥스 외국인 보유잔고',
    'infomax.국고통_당일대차거래': '인포맥스 대차거래',
    'infomax.국고통_당일대차잔량': '인포맥스 대차잔량',
    'infomax.입찰수급_3년': '인포맥스 입찰 수급(테너별)',
    'infomax.daily_ktb_price': '인포맥스 국채선물 일별 가격',
    'infomax.daily_lktb_price': '인포맥스 10년 국채선물 일별 가격',
    'infomax.daily_data_pool_v3': '인포맥스 일별 시장자료',
    'sim_portfolio.mkt_irs_close': 'IRS 종가',
    'sim_portfolio.mkt_futures_investor_close': '국채선물 투자자별 종가',
    'sim_portfolio.credit_matrix': '크레딧 스프레드 행렬',
    'DB_FI(by ky).국고통안_주체별순매수(daily)': '국고·통안 주체별 순매수',
    'DB_FI(by ky).크레딧스프레드(daily)': '크레딧 스프레드',
    'DB_FI(by ky).휴장일': '휴장일 달력',
    'bbg_data.timeseries': '블룸버그 시계열',
    'ecos.series': '한국은행 ECOS 통계',
}


#   ⚠ **소문자 색인**이 따로 있다. `db.qualified_tables` 가 SQL 에서 찾은 이름을
#     소문자로 돌려주므로(`_bare`), 글자 그대로 찾으면 `infomax_API.…` 가 안 맞는다.
_TABLE_LABEL_LC = {k.lower(): v for k, v in TABLE_LABEL.items()}


def label_for(table: str | None) -> str | None:
    """`스키마.표` → **사람이 읽는 원천 이름**. 표가 아닌 글자면 `None`.

    ★ `freshness` 의 `source.table` 은 **스키마 이름들**이다(`infomax_API` 처럼) —
      그 호출은 자료가 아니라 적재 시점을 묻는 **배관**이므로 사람 화면의 출처
      줄에 서지 않는다. 그래서 `스키마.표` 꼴이 아니면 `None` 을 준다.
    """
    if not table or '.' not in table:
        return None
    hit = _TABLE_LABEL_LC.get(table.lower())
    if hit:
        return hit
    return SCHEMA_LABEL.get(table.split('.', 1)[0].lower())


def label_of_call(name: str, args: dict | None, table: str | None) -> str | None:
    """호출 하나의 **사람이 읽는 원천 이름**. 없으면 `None`.

    ★★★ **왜 `label_for` 만으로 안 되나 (실측 2026-12-02 09:38).** `sql_read` 의
      `source.table` 은 글자 **`(ad hoc SELECT)`** 다(어느 표인지 거기 안 적힌다).
      그래서 그 호출이 53줄을 돌려주고 답을 **지었는데** 사람 화면의 출처 줄에는
      0줄로 거절된 `auction_result` 의 이름만 섰다 — 답을 지은 표가 숨고
      아무것도 안 준 표가 출처로 섰다. 이름표 하나로는 그걸 못 가른다.
    ⇒ `sql_read` 는 **SQL 에서 표를 찾아** 이름을 짓는다. 찾는 자는 울타리가 쓰는
      `db.qualified_tables` 하나다 — 표 이름 정규식을 두 자리에 두지 않는다.
    """
    hit = label_for(table)
    if hit:
        return hit
    if name != 'sql_read':
        return None
    out: list[str] = []
    for full in qualified_tables(((args or {}).get('sql') or '')):
        lab = label_for(full)
        if lab and lab not in out:
            out.append(lab)
    return ' · '.join(out) or None


def shape_of(tool: str) -> dict | None:
    """그 도구의 **조밀 표 꼴** — 없으면 `None`(화면이 날 표에서 빈 열만 뺀다).

    ★ 자리를 서버에 두는 까닭: 「어느 열이 값이고 어느 열이 묶음인가」는 **표의 뜻**
      이고 화면이 알 수 없다. 화면이 짐작하면 조용히 틀린 열을 고른다.
    """
    return (CATALOG.get(tool) or {}).get('shape')


#   도구가 없는 꼴 — **`sql_read` 로만 닿는 표**의 조밀 표 꼴 [OWNER 2026-12-02].
#
#   ★★★ 왜 생겼나 (실측, 네 번 중 한 번): 모델이 입찰 물음을 `infomax.국채_입찰` 로
#     답했다. 같은 입찰 자료인데 **열 이름 철자가 다르다**(`만기`·`입찰일`·`응찰율`
#     ↔ `만기물`·`asof`·`응찰률`) ⇒ 꼴이 안 맞아 조밀 표가 안 섰다.
#   ⚠ 철자를 **고쳐 맞추지 않는다** — 열 이름은 저쪽 표의 사실이다. 꼴을 하나 더 적는다.
TABLE_SHAPES: list[dict] = [
    #   ★ `size` 는 **응찰률의 분모**다. 실측 2026-12-02: 이 표에서
    #     `응찰금액 ÷ 발행예정액 × 100 = 응찰율` 이 모든 줄에서 정확히 맞는다
    #     (`낙찰금액` 도 같은 수지만 **앞날 줄은 비어 있다** — 분모는 발행예정액이다).
    #   ⚠ 단위가 `ktb_auction_result` 와 **다르다**(이 표는 백만원, 저 표는 억원) ⇒
    #     머리글에 단위를 적지 않고 **열 이름 그대로** 쓴다. 섞어 적으면 거짓이 된다.
    {'group': '만기', 'date': '입찰일', 'value': '응찰율',
     'good': 'up', 'unit': '%p', 'level': '낙찰금리', 'size': '발행예정액'},
]


def all_shapes() -> list[dict]:
    """아는 꼴 전부 — 도구가 든 것 + 표만 있는 것. **한 자리에서** 모은다."""
    owned = [s for spec in CATALOG.values() if (s := spec.get('shape'))]
    return [*owned, *TABLE_SHAPES]


def _fits(shape: dict, columns: set) -> bool:
    """그 꼴의 세 기둥(묶음·날짜·값)이 **다 있나.** 하나라도 없으면 안 쓴다."""
    return all(shape.get(k) in columns for k in ('group', 'date', 'value'))


def shape_for(tool: str, columns) -> dict | None:
    """이 **결과**의 조밀 표 꼴 — 도구 이름이 아니라 **열**로 고른다.

    ★★★ **왜 열로 고르나 (실측 2026-12-02, 네 번 중 한 번).** 모델이 입찰 물음에
      `auction_result` 를 안 부르고 `sql_read` 로 같은 표를 직접 읽었다. 자료는
      같은 입찰 줄인데 꼴이 도구 이름에 묶여 있어 **조밀 표가 안 섰다** —
      사람이 보는 것이 「어느 도구를 거쳤나」에 달려 있으면 안 된다.
    ⇒ ① 그 도구의 꼴이 **열에 맞으면** 그것 ② 아니면 아는 꼴 가운데 맞는 것 하나.
    ⚠ 맞는 꼴이 **둘 이상이면 안 쓴다** — 고르면 조용히 틀린 열을 고른다.
    ⚠ 집계 결과는 세 기둥이 없으므로 저절로 빠진다(`_fits`).
    """
    cols = set(columns or ())
    own = shape_of(tool)
    if own and _fits(own, cols):
        return own
    hits = [s for s in all_shapes() if _fits(s, cols)]
    #   같은 꼴이 두 도구에 적혀 있을 수 있다 — 내용이 같으면 하나로 본다.
    uniq = {tuple(sorted(s.items())): s for s in hits}
    return next(iter(uniq.values())) if len(uniq) == 1 else None


# ──────────────────────────────────────────────────────────────────────────────
#  거부 목록 — **쓰지 않는 표** (spec B7 의 「쓰지 않는 표」 절을 그대로 옮겼다)
#
#  ★★★ 글자로 적는 까닭: 여기 없으면 다음 사람이 「자료가 있는데 왜 안 쓰나」를
#    다시 조사한다. 앞 세션들이 그 조사를 세 번 했다.
# ──────────────────────────────────────────────────────────────────────────────
DENY: dict[str, str] = {
    'infomax_API.금투협_체결호가':
        '등급이 75.5% 비어 있고 2024-07~2025-02 가 전무하고 tr_a 단위가 깨졌다 '
        '(단일 체결 최대 1.786e11). 셋 중 하나라도 모르면 그럴듯하게 틀린 수가 나온다.',
    'kbond.채권_블커본드':
        '2023-09~2024-09 열넷 달이 비었고, **체결이 아니라 메신저 호가**다. '
        '「거래」로 읽으면 뜻이 틀린다.',
    'kbond.채권_막무가내': '같은 까닭 — 메신저 호가이고 구멍이 있다.',
    'infomax_API.bond_basic_info.aclassnm':
        '291,847행이 빈칸이고 짝이 어긋난다(「공사공단채」+「국고채권」 같은 조합). '
        '섹터 지도로 쓰지 말 것 — 섹터는 issuer_master 로 가른다.',
    'infomax_API.check_fut_bar10s': '[OWNER 2026-11-09] 10초봉 300만행은 안 쓴다.',
    #   ★★★ **「비었다」가 아니다 — 결정이다** (실측 2026-11-30: 1,417,108행으로 **살아
    #     있다**). 옆 레인의 `tables.json` 이 이 표를 `status: empty`·「0줄」로 적어 두고
    #     `docs/SHARED_QUEUE.md` H1 에 「조용히 빈 답을 준다」고 올렸는데, 이 이름은
    #     이 서버 전체에서 **이 줄 한 자리**에만 있다 — 질의하는 자가 없다. 「거부 목록에
    #     이름이 있다」를 「읽는 자가 있다」로 읽은 것이다. 까닭을 안 적으면 다음 사람이
    #     행수를 세고 「살아 있는데 왜」로 되돌린다.
    'infomax_API.tick_info':
        '[OWNER 2026-11-09] 국고 현물 틱은 안 쓴다 — **표가 빈 것이 아니라 결정이다.** '
        '같은 결정이 봉을 「일봉 + 1분봉까지」로 닫았다. 대신 쓸 것: 현물 수준은 '
        'curve_level(sim_portfolio.credit_matrix) · 장중 주체는 '
        'infomax_API.investor_intra.',
    'infomax.matrix_': '민평 섹터×등급 여덟 표가 2026-01-23 에 멈췄다(~10개월). '
                       '후계는 infomax_API.kofia_siga_matrix (등급 축까지 있다).',
    #   ★★★ **「0행」만 적으면 모델이 포기한다.** 거절은 「무엇이 맞나」를 같이 줘야
    #     다음 호출이 맞는다(`freshness` 의 absent 가 같은 까닭으로 아는 표를 적는다).
    #     다섯 다 **대신 쓸 산 표가 있다** — 실측 2026-11-30 에 넷은 여전히 0행이다.
    'sim_portfolio.mkt_bond_curve':
        '0행 — 로더를 기다리는 스키마다. 대신 쓸 것: 국고·크레딧 커브는 '
        'sim_portfolio.credit_matrix (등급 축이 필요하면 infomax_API.kofia_siga_matrix).',
    'sim_portfolio.mkt_futures_curve':
        '0행. 대신 쓸 것: infomax.daily_ktb_price (3선) · infomax.daily_lktb_price (10선) '
        '· 연결 종가는 sim_portfolio.mkt_futures_investor_close.',
    'sim_portfolio.mkt_irs_curve':
        '0행. 대신 쓸 것: sim_portfolio.mkt_irs_close (6M~10Y) · 11Y 이상은 '
        'infomax_API.irs_infomax (6M~30Y · 장중 irs_time).',
    'sim_portfolio.pos_irs': '0행. 이 데스크의 포지션은 DB 에 없다 — 물으면 '
                             '「자료가 없다」가 아니라 「그 자료를 이 서버가 안 든다」다.',
    'sim_portfolio.pos_futures':
        '0행. 대신 쓸 것: 투자자별 선물 순포지션은 '
        'infomax_API.check_fut_investor_daily (flow_futures 도구). '
        '우리 북의 포지션은 이 서버가 안 든다.',
    'sim_portfolio.pos_krw_bond': '0행. pos_irs 와 같다 — 우리 북은 이 서버가 안 든다.',
    'Mirae_DB_통합.종목별 주체별 순매수':
        'infomax_API.ktb_investor 의 **거울**이다(행수·16열 동일). '
        '「표가 둘」이 「자료가 둘」이 아니다.',
}
#   ★★★ **멈춘 표는 레지스트리에서 온다**(2026-11-25). 여기 글자로 더 적지 않는다 —
#     화면·덤프·이 서버가 같은 `apps/web/lib/sources.json` 을 봐야 「죽은 표」가 한
#     지도에만 적히는 일이 없다. 위의 손으로 적은 항목들은 레지스트리에 아직 없는
#     「자료의 품질」 까닭이고, 레지스트리가 드는 것은 「멈춘 날」이다.
DENY.update(REG.dead_deny())
#   `kbond` 의 날짜별 사본(`채권_막무가내_20261103` 꼴)과 `_bak*` — 약 130개. 자료가 아니다.
DENY_PATTERNS = [
    (re.compile(r'`?kbond`?\s*\.\s*`?[^`\s]*_(\d{8}|bak\d*)`?', re.I),
     'kbond 의 날짜별 사본·백업 표(약 130개)는 자료가 아니다.'),
    (re.compile(r'`?infomax`?\s*\.\s*`?matrix_', re.I),
     '민평 matrix_* 여덟 표는 2026-01-23 에 멈췄다.'),
]
#   스키마 자체를 막는다 — 자격 표와 서버 내부.
#   ⛔ **치웠다 — `DENY_SCHEMAS` 와 그 정규식(2026-11-24).**
#     `db.schema_block` 의 **양성 허용 목록**이 같은 일을 더 세게 한다(주석·따옴표·
#     공백·대소문자 변형 전부에서 울리는 것을 16/16 으로 쟀다). 약한 자를 옆에 두면
#     다음 사람이 그쪽이 막는다고 믿는다 — 이 리포가 「범위가 좁은 가드」로 몇 번
#     데였다. 스키마 경계는 이제 `db.py` **한 자리**다.


def deny_reason(sql: str) -> str | None:
    """이 SQL 이 거부 목록을 건드리나. 건드리면 **까닭**을 돌려준다."""
    low = sql.lower()
    for name, why in DENY.items():
        probe = name.split('.')[-1].lower()
        if probe and probe in low:
            return f'{name} — {why}'
    for pat, why in DENY_PATTERNS:
        if pat.search(sql):
            return why
    #   스키마 경계는 여기서 안 본다 — `db.query` 가 허용 목록으로 막고, 그 예외가
    #   `sql_read` 의 오류 길로 올라와 까닭과 함께 사람에게 간다.
    return None


# ──────────────────────────────────────────────────────────────────────────────
def ok(data: Any, *, table: str, asof: str | None, rows: int, ms: int,
       absent: list[dict] | None = None, capped: bool = False) -> dict:
    out = {
        'ok': True,
        'data': data,
        'source': {'table': table, 'asof': asof, 'rows': rows, 'latencyMs': ms},
        'absent': list(absent or []),
    }
    if capped:
        out['absent'].append({
            'what': f'{ROW_CAP}행을 넘는 부분',
            'reason': f'행 상한 {ROW_CAP} 에 닿았다 — 결과가 잘렸다. 창을 좁혀 다시 물어라.',
        })
    return out


def fail(reason: str, *, table: str = '', **top) -> dict:
    """거절. **까닭을 글로** 주고, 기계가 읽을 칸이 있으면 꼭대기에 같이 올린다.

    ★ [L3] `rangeRefused` 가 그 칸이다 — 실측 `refuse-before-range` 는 도구가
      「구간이 2020~ 다」로 **거절했는데** 모델이 다른 표에서 수를 가져왔고, 검사는
      꼭대기 칸이 없어 아무것도 못 봤다. 글만으로는 검사가 못 읽는다.
    """
    return {'ok': False, 'data': None,
            'source': {'table': table, 'asof': None, 'rows': 0, 'latencyMs': 0},
            'absent': [{'what': table or '결과', 'reason': scrub(reason)}],
            **top}


def _rows(res) -> list[dict]:
    """행을 딕트로. **`None` 을 0 으로 바꾸지 않는다** — 그게 이 파일의 규율이다."""
    out = []
    for r in res.rows:
        d = {}
        for k, v in zip(res.columns, r):
            if isinstance(v, (dt.date, dt.datetime)):
                v = v.isoformat()
            elif hasattr(v, 'as_tuple'):     # Decimal
                v = float(v)
            d[k] = v
        out.append(d)
    return out


def _asof(res_rows: list[dict]) -> str | None:
    return res_rows[0].get('asof') if res_rows else None


def _today() -> str:
    return dt.date.today().isoformat()


#   ── 비거래일을 **한 자리**에서 다룬다 [5.6 S3 · 2026-11-30] ────────────────
#
#   ★★★ **왜 생겼나.** 5.5 까지 `aggs.day_status` 를 부르는 자리가 **하나**였다
#     (`curve_level` 안의 그 한 줄) ⇒ 깃발이 `mkt_irs_close`·`credit_matrix` **둘만**
#     지켰다. 그런데 날짜를 받는 도구는 **일곱**이고, 2026-01-01(신정)에 줄이 서는
#     표는 울타리 안에 **여섯**이다. 그 가운데 `infomax_API.swap_hist` 는 **138행**이
#     실제 수를 들고 `prev_close` 가 **0.000000** 인데, 모델은 `sql_read` 로 그 줄을
#     **깃발 없이** 읽을 수 있었다 — 「행이 있다」가 「거래가 있었다」가 아니라는 것은
#     자료로는 **안 보인다**(4.4 가 `mkt_irs_close` 에서 그걸 겪었고 그 문항이
#     `refuse-holiday` 다).
#
#   ★★★ **깃발만으로는 모자라다** [과제문 5.6 S3]: 「휴장일 날짜는 **그 날로 찍힌 줄을
#     돌려주지 않는다**」. ⇒ 날짜를 받는 도구는 물은 날이 비거래일이면 **직전 영업일로
#     옮겨 묻고**, 결과가 「휴장이다 → 직전 영업일 X 의 값」을 말한다(오너 규칙의 모양).
#     바꿔 치는 것이 아니라 **바꿨다고 적는다**(`asofRequested`·`previousBusinessDay`).
def day_guard(table: str, asof: str) -> dict:
    """`{table, requested, asof, day, prev, moved}` — 비거래일이면 `asof` 가 직전 영업일.

    ⚠ 한국 거래값이 **아닌** 표는 **옮기지 않는다**(`aggs.NOT_KOREAN_TRADED`) —
      한국이 쉰 날의 해외 관측은 **참된 값**이고, 그것을 이월값으로 바꿔 주면
      트레이더가 멀쩡한 수를 버린다. 휴장이라는 **사실만** 말한다.
    """
    g = {'table': table, 'requested': asof, 'asof': asof,
         'day': {}, 'prev': None, 'moved': False}
    try:
        g['day'] = aggs.day_status(table, asof)
    except Exception:  # noqa: BLE001 — 깃발을 못 달아도 결과는 나간다
        return g
    ntd = g['day'].get('nonTradingDay')
    if not ntd:
        return g
    g['prev'] = aggs.previous_business_day(table, asof)
    if g['prev'] and ntd.get('koreanTraded', True):
        g['asof'], g['moved'] = g['prev'], True
    return g


def attach_day_flags(out: dict, g: dict) -> dict:
    """`day_guard` 가 본 것을 결과의 **꼭대기 칸**과 `absent` 에 적는다.

    ★ 꼭대기 칸이어야 하는 까닭: `absent` 는 글이고 **기계는 칸을 읽는다**
      (`validate.unstated_condition` 이 이 칸을 본다).
    """
    day, req, prev = g['day'], g['requested'], g['prev']
    for key in ('nonTradingDay', 'outOfRange', 'seriesRange'):
        if day.get(key) is not None:
            out[key] = day[key]
    if day.get('holidayTableEndsAt'):
        out['holidayTableEndsAt'] = day['holidayTableEndsAt']
    ntd = day.get('nonTradingDay')
    if ntd:
        tail = (f' 아래 수는 **직전 영업일 {prev}** 의 것이다.' if g['moved']
                else (f' 직전 영업일은 {prev} 다.' if prev else ''))
        out.setdefault('absent', []).append({
            'what': f'{req} 의 거래',
            'reason': (f'{ntd["what"]}' + (
                ' — 그 날로 찍힌 줄은 그 날 «거래된» 값이 아니다.'
                if ntd.get('koreanTraded', True) else '') + tail)})
    if day.get('outOfRange'):
        out.setdefault('absent', []).append(
            {'what': f'{req} 의 값', 'reason': day['outOfRange']['what']})
    if prev:
        out['previousBusinessDay'] = prev
    if g['moved']:
        out['asofRequested'] = req
    return out


#   `sql_read` 는 `table` 을 안 받는다 — **SQL 글자**에서 날짜를 읽는다.
#   ⚠ 꼴 둘만 본다: `'YYYY-MM-DD'` 와 `YYYYMMDD`(char8 비교는 따옴표가 없을 수 있다).
_SQL_DATE = re.compile(
    r"'(\d{4})-(\d{2})-(\d{2})'" + '|' + r"'?\b(\d{4})(\d{2})(\d{2})\b'?")
_NOT_EQ = ('<=', '>=', '!=', '<>')


def dates_in_sql(sql: str) -> list[tuple[str, bool]]:
    """`[(iso, 그 날과 «같다»고 못박았나)]`.

    ★ `exact` 를 가르는 까닭: `BETWEEN '2026-01-01' AND '2026-01-31'` 은 **달을 묻는
      멀쩡한 물음**이고 그 안에 휴장일이 드는 것은 당연하다. 그것까지 거절하면
      가드가 **참인 물음을 막는다** ⇒ 거절은 **하루를 못박은 물음**에만.
    ⚠ 주석은 걷지만 **문자열은 살린다** — `db._strip` 은 문자열을 지우고, 날짜가
      바로 거기 있다. 지우는 쪽을 쓰면 깃발이 **영영 안 붙는다**(조용한 실패).
    """
    clean = re.sub(r'/\*.*?\*/', ' ', sql, flags=re.S)
    clean = re.sub('--[^' + chr(10) + ']*', ' ', clean)
    out: list[tuple[str, bool]] = []
    for m in _SQL_DATE.finditer(clean):
        y, mo, d = m.group(1), m.group(2), m.group(3)
        if not y:
            y, mo, d = m.group(4), m.group(5), m.group(6)
        try:
            iso = dt.date(int(y), int(mo), int(d)).isoformat()
        except (TypeError, ValueError):
            continue
        before = clean[max(0, m.start() - 4):m.start()].rstrip()
        exact = before.endswith('=') and not before.endswith(_NOT_EQ)
        if (iso, exact) not in out:
            out.append((iso, exact))
    return out


#   ── `credit_matrix` 의 **0.0 은 금리가 아니다** [OWNER 2026-12-02 · INPUT-FIX 1a] ──
#
#   ★★★ **왜 생겼나.** `aggs.fill_tenors` 가 집계 도구에서 이 덫을 이미 막고 있었다.
#     그런데 `sql_read` 는 모델이 **직접 쓴 SELECT** 를 돌리므로 그 자를 지나지
#     않는다 ⇒ `SELECT rt_10y … bond_type='MSB'` 가 **0.0 을 금리로** 돌려줬다.
#     실측 2026-12-02: MSB `rt_10y` 는 1,697일 **전부** 0.0 이고 `AVG(rt_10y)` 가
#     **0.0** 이다 — 「통안 10년이 0.00%」는 모델이 받아 적을 수 있는 거짓 수다.
#     `aggs.py` 머리가 피해를 미리 적어 뒀다: MSB `10Y−3Y` 가 **−368bp**.
#   ⇒ 이 파일의 규율은 「`None` 을 0 으로 바꾸지 않는다」(`_rows`)였다. 그 거울을 둔다:
#     **0.0 을 `None` 으로 바꾸고, 바꿨다고 적는다.**
#
#   ⚠ **열 이름을 손으로 적지 않는다** — `aggs.GOVT_TENORS` 에서 짓는다. 두 자리에
#     목록이 있으면 한 자리는 낡는다(`qualified_tables` 가 사는 까닭과 같다).
#   ⚠ **줄을 솎지 않는다.** 칸만 비운다 — `COUNT`·`SUM` 이 섞인 SQL 에서 줄을 솎으면
#     수가 바뀐다(`sql_read` 의 휴장일 주석이 같은 판단을 적어 뒀다).
#   ⛔ **집계 안으로는 못 들어간다.** `AVG(rt_10y)` 는 서버가 이미 0 을 섞어 셈한
#     값이라 여기서 되돌릴 수 없다 ⇒ 비우는 대신 **못 지켰다고 적는다**. 그 자리를
#     조용히 통과시키면 이 가드가 「지켰다」는 거짓을 보태는 셈이다.
CREDIT_TABLE = 'sim_portfolio.credit_matrix'
#: 0.0 이 «결측» 인 금리 열. 이름은 `aggs` 의 테너 표에서 짓는다.
CREDIT_RATE_COLS = frozenset(aggs._govt_col(t) for t in aggs.GOVT_TENORS)
#: 집계·윈도 함수 — 이 안에 금리 열이 들어가면 **서버가 0 을 섞어 셈한다**.
#:   `count` 가 목록에 있는 까닭: `COUNT(rt_10y)` 는 0.0 을 «관측» 으로 세어
#:   「통안 10년 관측 1,697일」이라는 거짓을 만든다. `COUNT(*)` 는 열을 안 보므로
#:   아래 본문 검사에서 빠진다.
_AGG_FNS = ('avg', 'sum', 'min', 'max', 'std', 'stddev', 'stddev_pop',
            'stddev_samp', 'variance', 'var_pop', 'var_samp', 'count',
            'median', 'percentile_cont', 'percentile_disc',
            'first_value', 'last_value', 'nth_value', 'lag', 'lead')
_AGG_OPEN = re.compile(r'\b(' + '|'.join(_AGG_FNS) + r')\s*\(', re.I)
#: `NULLIF(col, 0)` — 공백·역따옴표·`distinct` 를 너그럽게 받는다.
_NULLIF = re.compile(r'\bnullif\s*\(\s*`?(\w+)`?\s*,\s*0(?:\.0*)?\s*\)', re.I)
#: `col <> 0` · `col != 0` · `col > 0`. ⚠ `IS NOT NULL` 은 **보호가 아니다**
#:   (0 은 NULL 이 아니다) — 그래서 여기 없다.
_NONZERO = r'\b{col}\b\s*(?:<>|!=|>)\s*0(?:\.0*)?\b'


def _balanced(s: str, open_at: int) -> tuple[str, int]:
    """`s[open_at]` 이 `(` 일 때 균형 잡힌 본문과 닫는 괄호 위치."""
    depth = 0
    for i in range(open_at, len(s)):
        if s[i] == '(':
            depth += 1
        elif s[i] == ')':
            depth -= 1
            if depth == 0:
                return s[open_at + 1:i], i
    return s[open_at + 1:], len(s) - 1


def unguarded_rate_aggregate(sql: str) -> tuple[str, str] | None:
    """`(열, 집계함수)` — 보호 없이 금리 열이 집계에 닿을 수 있는 자리. 없으면 `None`.

    ★★★ **파서를 안 쓴다 — 그래서 «모르면 거절» 이다** [OWNER 2026-12-02].
      `sqlglot`·`sqlparse` 둘 다 이 서버의 의존성이 아니고, 이 한 자리를 위해 더하면
      배포가 같이 바뀐다. 파서가 없으면 **별명을 따라갈 수 없다** — 이 꼴이 그 증거다:

          SELECT AVG(x) FROM (SELECT rt_10y x FROM credit_matrix) z

      집계의 괄호 안은 `x` 뿐이라 「본문에 금리 열이 있나」로 물으면 **통과한다**.
      그래서 묻는 것을 넓혔다: **집계가 하나라도 있고 · 보호 안 된 금리 열이
      하나라도 있으면 거절한다.** 자리를 잇지 않고 둘의 존재만 본다.

    보호는 둘뿐이다:
      ① `NULLIF(col, 0)` — 0 이 NULL 이 되어 평균·최소에서 빠진다
      ② 같은 **스코프**의 `col <> 0` / `!= 0` / `> 0` 거르개
    ②의 「같은 스코프」는 파서 없이 못 가른다 ⇒ **`SELECT` 가 둘 이상이면 ②를
    인정하지 않는다.** 그 경우 ①만 통과한다. 하위질의에서 이미 거른 질의도 같이
    거절되지만(과하게 엄격하다), 틀리는 방향이 **거절**이어야 한다는 것이 지시다 —
    그리고 오류문이 `NULLIF` 꼴을 주므로 고쳐쓰기는 한 줄이다.

    ⚠ `IS NOT NULL` 은 보호가 **아니다**(0 은 NULL 이 아니다).
    ⚠ `COUNT(*)` 는 열을 안 보지만, 같은 질의에 보호 안 된 금리 열이 있으면 그 열
      때문에 거절된다 — 그쪽이 안전하다.
    """
    clean, _ = _strip(sql)
    if CREDIT_TABLE not in qualified_tables(sql):
        return None
    fn = _AGG_OPEN.search(clean)
    if not fn:
        return None                       # 집계가 없다 — 칸 가드(`zero_is_missing`)의 몫
    single_scope = len(re.findall(r'\bselect\b', clean, re.I)) <= 1
    #   `NULLIF(col, 0)` 로 싸인 금리 열은 통째로 지운다 — 남은 것이 보호 안 된 것이다.
    stripped = _NULLIF.sub(
        lambda n: '' if n.group(1).lower() in CREDIT_RATE_COLS else n.group(0),
        clean)
    for col in sorted(CREDIT_RATE_COLS):
        if not re.search(r'\b' + col + r'\b', stripped, re.I):
            continue
        if single_scope and re.search(_NONZERO.format(col=col), clean, re.I):
            continue
        return col, fn.group(1).upper()
    return None


def zero_is_missing(out: dict, sql: str) -> dict:
    """`credit_matrix` 금리 칸의 **정확히 0.0** 을 `None` 으로. 순수 함수다.

    DB 도 파일도 안 만진다 — 그래서 자격증명 없이 시험할 수 있고, 시험이
    「MSB 10Y 는 NULL 로 돌아온다」를 못으로 박는다(`tools/tests` 의 그 규율).
    """
    if CREDIT_TABLE not in qualified_tables(sql):
        return out
    rows = out.get('data')
    nulled: dict[str, int] = {}
    if isinstance(rows, list):
        for row in rows:
            if not isinstance(row, dict):
                continue
            for col, v in list(row.items()):
                if col in CREDIT_RATE_COLS and isinstance(v, (int, float))                         and not isinstance(v, bool) and float(v) == 0.0:
                    row[col] = None
                    nulled[col] = nulled.get(col, 0) + 1
    if nulled:
        cells = sum(nulled.values())
        where = ' · '.join(f'{c} {n}칸' for c, n in sorted(nulled.items()))
        out['zeroFilledCells'] = {'table': CREDIT_TABLE, 'cells': cells,
                                  'columns': dict(sorted(nulled.items()))}
        out['absent'] = list(out.get('absent') or [])
        out['absent'].append({
            'what': f'{CREDIT_TABLE} 금리 칸 {cells}개 ({where})',
            'reason': '이 표는 **그 커브에 없는 테너를 0.0 으로 채워** 둔다 — '
                      '금리 0% 인 칸은 이 표에 하나도 없다. 0.0 을 수준으로 읽으면 '
                      '「통안 10년 0.00%」 같은 거짓이 되고 스프레드가 −368bp 로 '
                      '나온다. 그래서 **NULL 로 바꿔** 돌려줬다 — 없는 값이다.',
        })
    return out


# ── 1. sql_read ─────────────────────────────────────────────────────────────
def sql_read(sql: str, asof: str | None = None) -> dict:
    """모델이 **직접 쓴** SELECT. 거부 목록 · 상한 · 시간 제한이 걸린다.

    ⚠ 상한을 모델이 적게 하지 않는다 — `db.query` 가 붙인다. 모델이 제 `LIMIT` 을
      적었고 그것이 상한보다 크면 여기서 거절한다(그러면 상한이 뜻을 잃는다).
    """
    why = deny_reason(sql)
    if why:
        return fail(f'그 표는 쓰지 않는다. {why}')
    #   ★★★ **`information_schema` 는 모델이 직접 못 읽는다** (보안 검토 2026-11-25, HIGH).
    #     그 스키마는 `allow_schemas` 에 있어야 한다(`schema_peek`·`freshness` 가 쓴다).
    #     그런데 모델이 그 길로 `SELECT TABLE_NAME FROM information_schema.TABLES
    #     WHERE TABLE_SCHEMA='ecos'` 를 쓰면 **표 허용 목록을 통째로 비껴간다** —
    #     실연했다: 그 질의가 통과하고 표 이름 셋이 그대로 돌아왔다.
    #     ⇒ 메타자료는 **도구를 지나서만** 본다(`schema_peek` 이 같은 목록으로 거른다).
    #   ⚠ 막는 자리가 `db.schema_block` 이 **아닌** 까닭: 그 자는 `READER.query` 전부에
    #     걸려서 `schema_peek`·`freshness` 자신도 막힌다. 여기는 **모델이 쓴 SQL** 한 길이다.
    if ALLOW_TABLES:
        clean, _ = _strip(sql)
        if 'information_schema' in clean.lower():
            return fail('information_schema 는 직접 읽지 않는다 — 표 허용 목록을 '
                        '비껴가는 길이다. 표와 열은 `schema_peek`, 최신일은 '
                        '`freshness` 로 봐라.')
    #   ★★★ **0 채움 열의 집계는 돌리지 않는다** [OWNER 2026-12-02 · INPUT-FIX 1a].
    #     `zero_is_missing` 은 **칸**을 비우지만 집계는 서버가 이미 셈해서 내려오므로
    #     되돌릴 수 없다(실측: MSB `AVG(rt_10y)` = **0.0**). 앞 판은 「못 지켰다」를
    #     적어 보냈는데, 그러면 **수는 그대로 모델에게 간다** — 공개 사이트에서
    #     그 수가 답에 박히는 것이 이 가드가 막으려던 바로 그것이다.
    #   ⇒ 돌리지 않고, **다시 쓸 수 있는 오류**를 준다(어느 열 · 정확한 고쳐쓰기).
    bad = unguarded_rate_aggregate(sql)
    if bad:
        col, fn = bad
        return fail(
            f'`{CREDIT_TABLE}` 의 `{col}` 은 **그 커브에 없는 테너를 0.0 으로 채워** 둔 '
            f'열이라 집계하면 0 이 섞인다(실측: MSB `{col}` 은 전 구간이 0.0 이고 '
            f'`AVG({col})` 가 0.0 이다). 그래서 이 질의의 `{fn}` 는 돌리지 않았다.\n'
            f'이렇게 다시 써라: `{fn}(NULLIF({col}, 0))` — 0 을 NULL 로 돌려 '
            f'평균·최소에서 빼는 꼴이다. 아니면 같은 질의에 `AND {col} <> 0` 을 '
            f'넣어라(하위질의·CTE 가 있으면 `NULLIF` 쪽만 인정한다).\n'
            f'그 테너가 **있는지**부터 알고 싶으면 `curve_level`·`curve_spread` 를 '
            f'써라 — 그쪽은 0 채움 테너를 줄에서 빼고 왜 뺐는지 적는다.',
            table=CREDIT_TABLE,
            #   ★★★ **꼭대기 칸을 같이 올린다** — `fail()` 독스트링의 [L3] 그 교훈이다:
            #     `refuse-before-range` 는 도구가 거절했는데 모델이 다른 표에서 수를
            #     가져왔고, **꼭대기 칸이 없어 검사가 아무것도 못 봤다.** 글만으로는
            #     기계가 못 읽는다 ⇒ `rangeRefused`·`outOfRange`·`nonTradingDay` 와
            #     **같은 자리**에 둔다(`validate.unstated_condition` 이 그 셋을 읽는다).
            #   ⚠ 첫 판(2026-12-02 머지 `b931967a`)에는 이 칸이 **없었다** — 거절은
            #     돌았지만 검사가 「거절이 있었다」를 못 봤다. 그래서 이 자가 생겼다.
            zeroFillRefused={'what': f'{col} 은 0.0 으로 채운 테너라 집계를 거절했다',
                             'table': CREDIT_TABLE, 'column': col, 'fn': fn,
                             'rewrite': f'{fn}(NULLIF({col}, 0))'})
    m = re.search(r'\blimit\s+(\d+)', sql, re.I)
    if m and int(m.group(1)) > ROW_CAP:
        return fail(f'LIMIT {m.group(1)} 은 상한 {ROW_CAP} 보다 크다.')
    t0 = time.perf_counter()
    try:
        res = READER.query(sql)
    except NotReadOnly as exc:
        return fail(f'읽기 전용이다: {exc}')
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc))
    rows = _rows(res)
    out = ok(rows[:ROWS_TO_MODEL], table='(ad hoc SELECT)',
             asof=asof or _today(), rows=len(rows),
             ms=int((time.perf_counter() - t0) * 1000), capped=res.capped)
    #   ★★★ [5.6 S3] **휴장일의 유령 행이 이 길로 샜다.** `infomax_API.swap_hist` 는
    #     2026-01-01 에 138행이 실제 수를 들고 있고(`prev_close` 가 **0.000000**),
    #     앞 판까지 이 도구는 그것을 **깃발 없이** 돌려줬다.
    #   ⇒ 하루를 못박은 물음(`= '2026-01-01'`)이 비거래일이고 그 표가 한국 거래값이면
    #     **그 줄을 주지 않는다** — 휴장이라 말하고 직전 영업일 날짜를 준다. 줄을
    #     조용히 솎지 않는 까닭: `COUNT`·`SUM` 이 섞인 SQL 에서 솎기는 **수를 바꾼다**.
    for iso, exact in dates_in_sql(sql):
        for tbl in qualified_tables(sql):
            g = day_guard(tbl, iso)
            ntd = g['day'].get('nonTradingDay')
            if not ntd:
                continue
            if exact and ntd.get('koreanTraded', True):
                return fail(
                    f'{iso} 은 {ntd["what"]} — 그 날로 찍힌 줄을 그 날의 거래값으로 '
                    '주지 않는다.' + (f' 직전 영업일은 {g["prev"]} 다 — 그 날짜로 '
                                      'SQL 을 다시 써라.' if g['prev'] else ''),
                    table=tbl)
            #   ⚠ 이 도구는 **옮길 수 없다** — 모델이 쓴 SQL 을 그대로 돌리기 때문이다.
            #     `moved` 를 끄지 않으면 깃발이 「아래 수는 직전 영업일의 것」이라
            #     **거짓**을 적는다(범위 물음에서 휴장일 줄이 그대로 돌아온다).
            g['moved'] = False
            attach_day_flags(out, g)
    #   0.0 채움 칸을 비운다 — 위 `zero_is_missing` 의 그 까닭.
    return zero_is_missing(out, sql)


# ── 2. schema_peek ────────────────────────────────────────────────────────────
def schema_peek(schema: str, table_like: str = '%') -> dict:
    """표와 열. 「없다」를 적기 전에 **여기부터** 본다.

    ★ 날짜열의 범위는 안 준다 — 표마다 날짜열 이름이 달라서 한 질의로 못 낸다.
      그건 `freshness` 의 일이다.
    """
    #   ★ 여기는 스키마가 **인자**라 WHERE 로 들어간다 ⇒ `db.schema_block` 이 못 본다
    #     (그 자는 SQL 글자의 표 참조를 본다). 그래서 같은 허용 목록을 여기서 또 묻는다.
    #     ⚠ 목록 자체는 `db.ALLOW_SCHEMAS` 한 자리다 — 값을 옮겨 적지 않는다.
    if schema.lower() not in ALLOW_SCHEMAS:
        return fail(f'{schema} 스키마는 이 도구가 보는 자료가 아니다. '
                    '보는 자리는 config.toml 의 allow_schemas 에 있다.')
    #   ★★★ **표를 가둔 스키마는 질의 «전에» 가둔다** (보안 검토 2026-11-25, 3판).
    #     앞 판은 다 받아 와서 뒤에서 걸러 내고 「허용 밖 열 N개」를 적었다. 그 N 이
    #     **모델이 고르는 `table_like` 에 딸려 움직인다** ⇒ `table_like='collect_log'`
    #     로 찔러 N>0 이면 그 표가 있다는 뜻이고, 가린 이름을 **한 글자씩** 되찾을 수
    #     있다. 그게 「이름 대신 수만 적으면 안전하다」의 함정이었다(수도 자료다).
    #   ⇒ 허용 밖 행을 **아예 안 가져온다.** 셀 것이 없으면 셈이 새지 않는다.
    #     ⚠ 목록은 `db.ALLOW_TABLES` 한 자리다 — 값을 옮겨 적지 않는다.
    limited = ALLOW_TABLES.get(schema.lower())
    where, params = '', {'s': schema, 't': table_like}
    if limited is not None:
        keys = [f't{i}' for i in range(len(limited))]
        params.update(dict(zip(keys, sorted(limited))))
        where = ' AND TABLE_NAME IN (' + ', '.join(f'%({k})s' for k in keys) + ')'
    t0 = time.perf_counter()
    try:
        res = READER.query(
            'SELECT TABLE_NAME, TABLE_ROWS, COLUMN_NAME, DATA_TYPE '
            'FROM information_schema.COLUMNS c '
            'JOIN information_schema.TABLES t USING (TABLE_SCHEMA, TABLE_NAME) '
            'WHERE TABLE_SCHEMA = %(s)s AND TABLE_NAME LIKE %(t)s' + where +
            ' ORDER BY TABLE_NAME, ORDINAL_POSITION',
            params)
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='information_schema')
    rows = _rows(res)
    #   거부 목록은 **이름을 적는다** — 「자료가 있는데 왜 안 쓰나」를 다음 사람이 다시
    #   조사하지 않게 하는 것이 그 목록의 목적이고, 그 표들은 문서에도 적혀 있다.
    #   (허용 밖은 적을 것이 없다 — 위 `IN (…)` 이 아예 안 받아 왔다.)
    kept, denied = [], []
    for r in rows:
        name = str(r['TABLE_NAME'])
        if deny_reason(f'`{schema}`.`{name}`'):
            denied.append(f'{schema}.{name}')
            continue
        kept.append(r)
    absent = []
    if denied:
        uniq = sorted(set(denied))
        absent.append({'what': f'표 {len(uniq)}개',
                       'reason': '쓰지 않는 표라 목록에서 뺐다: ' + ', '.join(uniq[:8])})
    return ok(kept[:ROWS_TO_MODEL], table='information_schema.COLUMNS',
              asof=_today(), rows=len(kept),
              ms=int((time.perf_counter() - t0) * 1000), absent=absent,
              capped=res.capped)


# ── 3. freshness ──────────────────────────────────────────────────────────────
#   표마다 날짜열 이름이 다르다 — **여기 한 표**가 정본이다(실측 2026-11-24).
#   값은 `(날짜열, 꼴)` 또는 `(날짜열, 꼴, 거르개)` — 거르개는 레지스트리가 준다.
FRESH: dict[str, tuple] = {
    'sim_portfolio.mkt_irs_close': ('irs_date', 'date'),
    'sim_portfolio.credit_matrix': ('bas_dt', 'date'),
    #   ⛔ [P1] `시가평가(daily)` 를 **뺐다.** 읽는 도구가 하나도 없는데 신선도
    #     지도에만 있어서, 모델에게 「이 표가 있다」만 알려 주고 쓸 길은 없었다 —
    #     그리고 이제 울타리 밖이라 물어도 거절된다.
    'DB_FI(by ky).국고통안_주체별순매수(daily)': ('기준일', 'date'),
    'DB_FI(by ky).휴장일': ('기준일', 'date'),
    #   ⚠ CHAR(8) 이다. CAST 하지 않으면 MAX 가 글자 비교로 돌지만 YYYYMMDD 는
    #     글자순 = 날짜순이라 맞는다. 바깥으로 낼 때만 모양을 맞춘다.
    'infomax_API.check_fut_investor_daily': ('trade_date', 'char8'),
    'infomax_API.ktb_auction_result': ('입찰일', 'date'),
    'infomax_API.ktb_investor': ('deal_date', 'date'),
    'infomax_API.investor_intra': ('deal_date', 'date'),
    'bbg_data.timeseries': ('trade_date', 'date'),
}
#   ★★★ 레지스트리가 아는 SQL 원천을 합친다(2026-11-25). 위의 손으로 적은 표는
#     레지스트리에 아직 없는 것(휴장일·credit_matrix·ktb_investor·investor_intra)이고,
#     합치면 레지스트리에만 있는 표(swap_hist·국고통_상장잔액·daily_ktb_price …)도
#     `freshness` 가 재 준다. 같은 이름이 둘이면 **레지스트리가 이긴다** — 그쪽이 정본이다.
#   ⚠ **허용 스키마 밖은 안 더한다.** 레지스트리의 `ecos.series`(한은 주요계정·통안
#     잔액·KOFR)는 `config.toml` 의 `allow_schemas` 에 없어서 이 서버가 못 읽는다.
#     더해 두면 `freshness` 를 부를 때마다 거부 사유가 **모델 맥락에 실려** 돈이 된다.
#     ⬜ 스키마를 더하는 것은 **오너 결정**이다(그 파일의 그 규율) — 「자료에 있으니까」는
#       까닭이 아니다. 열리면 이 줄이 저절로 따라온다.
def _fenced_out(full: str) -> bool:
    """[P1] 울타리 밖 표인가 — 스키마가 열렸어도 **표 울타리**가 먼저다.

    ★★★ `시가평가(daily)` 를 손으로 지웠더니 **레지스트리가 다시 넣었다**(실측):
      `REG.sql_fresh()` 가 그 줄을 들고 있고 그 파일은 이 리포의 다른 자리다.
      ⇒ 한 줄을 지우는 대신 **규칙으로** 막는다 — 울타리 밖 표는 신선도 목록에도
        뜨지 않는다. 뜨면 모델이 「이 표가 있다」만 알고 쓸 길은 없다.
    """
    sch, _, tbl = full.partition('.')
    allowed = ALLOW_TABLES.get(sch.lower())
    return allowed is not None and tbl.lower() not in allowed


FRESH.update({k: v for k, v in REG.sql_fresh().items()
              if k.split('.')[0].lower() in ALLOW_SCHEMAS})
#   ★ [P1] 울타리 밖은 **둘 다**에서 뺀다 — 손으로 적은 줄과 레지스트리가 준 줄.
for _k in [k for k in FRESH if _fenced_out(k)]:
    del FRESH[_k]


def _unknown_fresh() -> str:
    """「무엇이 맞나」를 같이 주는 거절 글. **한 자리**에 둔다 — 시험이 이것을 읽는다.

    ★ 「무엇이 틀렸나」만 주고 「무엇이 맞나」를 안 주면 다음 호출도 틀리고, 그
      호출이 또 돈이다(실측 2026-11-24).
    """
    return ('신선도 표에 없는 이름이다 — 날짜열을 모른다. `tables` 는 '
            '`스키마.표` 꼴이고 아는 것은: ' + ' · '.join(sorted(FRESH)) + '.')


def resolve_fresh(name: str) -> tuple[str, tuple | None, str | None]:
    """이름 하나를 **허용목록의 `스키마.표`** 로 못 박는다 → `(이름, 메타, 거절 까닭)`.

    ★★★ **왜 생겼나 (실측 2026-12-02, 가닥 `…08-41-21_bwyf`).** 모델이
      `freshness(tables=['ktb_auction_result'])` 로 **스키마 없이** 물었고 이 함수가
      없던 자리는 `FRESH.get(name)` 하나였다 ⇒ `infomax_API.ktb_auction_result` 가
      허용목록에 **있는데도** 0줄로 떨어졌다. 그 거절이 답까지 올라가
      「신선도 표에 없어 적재 시점을 확인하지 못했습니다」가 사람 화면에 적혔다.
    ★ 하나만 맞으면 **그것을 쓴다.** 둘 이상이면 **거절하고 후보를 적는다** — 이쪽을
      골라 주면 그 선택이 조용히 틀릴 수 있다.
    ⚠ 스키마를 **적어서** 왔는데 목록에 없으면 그대로 거절이다. 점이 있는 이름을
      다시 풀어 주면 허용목록을 비껴가는 길이 된다.
    """
    meta = FRESH.get(name)
    if meta is not None:
        return name, meta, None
    if '.' in name:
        return name, None, _unknown_fresh()
    hits = sorted(k for k in FRESH if k.split('.', 1)[1] == name)
    if len(hits) == 1:
        return hits[0], FRESH[hits[0]], None
    if len(hits) > 1:
        return name, None, ('이 표 이름이 스키마 여럿에 있다 — `스키마.표` 꼴로 '
                            '적어라. 후보: ' + ' · '.join(hits) + '.')
    return name, None, _unknown_fresh()


def freshness(tables: list[str] | None = None) -> dict:
    """표마다 **언제까지 들어왔나** + 영업일 나이.

    ★ 영업일은 `휴장일` 로 센다. 그 표가 2026-10-09 까지라서 그 뒤 구간은
      주말만 빼고 센다 — 그 사실을 `absent` 에 적는다.
    """
    want = tables or list(FRESH)
    t0 = time.perf_counter()
    out, absent, asked = [], [], []
    try:
        hol = {r['d'] for r in _rows(READER.query(
            'SELECT CAST(기준일 AS CHAR) d FROM `DB_FI(by ky)`.`휴장일`', cap=2000))}
        hol_max = max(hol) if hol else None
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='DB_FI(by ky).휴장일')

    today = dt.date.today()
    for asked_name in want:
        full, meta, why = resolve_fresh(asked_name)
        if meta is None:
            absent.append({'what': asked_name, 'reason': why})
            continue
        asked.append(full)
        col, kind = meta[0], meta[1]
        #   ★ 거르개가 붙는 표가 있다 — `ecos.series.time` 은 한 열에 연·분기·월·일이
        #     섞여 있어 거르개 없이 `MAX` 를 재면 `2026Q3` 가 나온다(아무 꼴도 아니다).
        #     어느 조각이 그 표를 대표하나는 레지스트리가 고른다(`tableFresh`).
        where = meta[2] if len(meta) > 2 else None
        sch, tbl = full.split('.', 1)
        expr = f'CAST(MAX(`{col}`) AS CHAR)'
        tail = f' WHERE {where}' if where else ''
        try:
            raw = READER.scalar(f'SELECT {expr} FROM `{sch}`.`{tbl}`{tail}')
        except Exception as exc:  # noqa: BLE001
            absent.append({'what': full, 'reason': scrub(exc)[:160]})
            continue
        if raw is None:
            out.append({'table': full, 'asof': None, 'ageBusinessDays': None,
                        'level': 'stale', 'expectLag': None, 'lagKind': None})
            continue
        if kind == 'char8':
            iso = f'{raw[:4]}-{raw[4:6]}-{raw[6:8]}'
        elif kind == 'yyyymm':
            #   월간은 **기간의 끝**으로 읽는다 — 월초로 놓으면 한 달을 공짜로 얻는다.
            y, m = int(raw[:4]), int(raw[4:6])
            iso = (dt.date(y + (m == 12), (m % 12) + 1, 1)
                   - dt.timedelta(days=1)).isoformat()
        else:
            #   ★ **열 열 글자만 쓴다.** `DATE` 가 아니라 `DATETIME` 인 표가 있고
            #     (`infomax.국고통_상장잔액.일자`·`infomax.daily_ktb_price.일자`),
            #     거기서는 CAST 가 '2026-11-24 00:00:00' 을 준다 ⇒ 자르지 않으면
            #     `fromisoformat` 이 터져 「결과」가 absent 로 떨어진다(실측 2026-11-25:
            #     레지스트리의 표를 합치자마자 이 자리가 울렸다).
            iso = str(raw)[:10]
        d = dt.date.fromisoformat(iso)
        #   영업일 나이 — 주말과 휴장일을 뺀다.
        age, cur = 0, d
        while cur < today:
            cur += dt.timedelta(days=1)
            if cur.weekday() >= 5 or cur.isoformat() in hol:
                continue
            age += 1
        #   ★★★ [5.4 S2] **낡음을 표의 «제 박자»로 잰다.** 앞 판은 평평했다
        #     (`age==0 current · 1 behind · 그 밖 stale`) ⇒ ECOS 월간(기대지연 65~120
        #     달력일)과 이벤트 표(통안 바이백)가 **멀쩡한데 모델이 「묵었다」로 읽었고**,
        #     반대로 일간 표가 나흘 늦어도 같은 `stale` 하나로 뭉개졌다. 그 수들은
        #     레지스트리의 `expectLag`·`lagKind` 이고 5.3 은 그것을 **시험에만** 썼다
        #     — 모델이 보는 쪽은 그대로였다.
        #   ★ 앞날을 보는 표는 `age` 가 0 이다(최신일이 미래) — 그 자리는 레지스트리의
        #     `probe.where` 가 「실적이 든 마지막 날」로 좁혀서 뜻을 준다(`msb-auction`).
        why = REG.no_cycle().get(full)
        if why:
            #   박자가 **없는 것이 맞는** 표. 낡음을 주장하지 않고 까닭을 같이 준다.
            out.append({'table': full, 'asof': iso, 'ageBusinessDays': age,
                        'level': 'no-cycle', 'expectLag': None, 'lagKind': None,
                        'noCycleWhy': why})
            continue
        try:
            expect, kind = REG.cycle(full)
        except (KeyError, ValueError) as exc:
            #   박자를 모르면 **지어내지 않는다** — 「모른다」를 그대로 말한다.
            #   ★ 이 길로 떨어지는 표가 있으면 레지스트리에 박자가 없다는 뜻이고,
            #     그건 고칠 것이다(`noCycle` 에 까닭을 적거나 원천을 등록한다).
            out.append({'table': full, 'asof': iso, 'ageBusinessDays': age,
                        'level': 'unknown-cycle', 'expectLag': None, 'lagKind': None})
            absent.append({'what': f'{full} 의 박자', 'reason': str(exc)[:160]})
            continue
        #   달력일 박자는 `asof` 에서 바로 센다(영업일로 세면 월간이 두 배로 늦어 보인다).
        measured = age if kind == 'bd' else (today - d).days
        #   ★ **앞날을 드는 표는 나이가 음수다**(`infomax.국채_발행정보` 의 최신 발행일이
        #     2026-12-10 이라 −10 이 나왔다). 그 수를 그대로 모델에게 주면 「−10일
        #     묵었다」를 쓰게 된다 ⇒ 음수는 **나이가 아니라 「앞날을 든다」**는 사실이다.
        if measured < 0:
            out.append({'table': full, 'asof': iso, 'ageBusinessDays': age,
                        'age': 0, 'expectLag': expect, 'lagKind': kind,
                        'level': 'forward'})
            continue
        #   이벤트 표는 **날로 낡음을 안 재고** 「일이 있을 때만」을 그대로 말한다.
        level = 'event' if kind == 'event' else REG.level_for(measured, expect)
        out.append({'table': full, 'asof': iso, 'ageBusinessDays': age,
                    'age': measured, 'expectLag': expect, 'lagKind': kind,
                    'level': level})

    if hol_max and hol_max < today.isoformat():
        absent.append({
            'what': f'{hol_max} 뒤의 휴장일',
            'reason': 'DB_FI(by ky).휴장일 이 그날까지만 들어와 있다 — 그 뒤 구간의 '
                      '영업일은 주말만 빼고 셌다.'})
    #   ★ **못 박은 이름**으로 적는다 — 앞 판은 `want`(모델이 쓴 글자)를 그대로 갈라서
    #     `['ktb_auction_result']` 가 출처에 **표 이름처럼** 올라갔다(실측 2026-12-02).
    return ok(out, table=' · '.join(sorted({t.split('.')[0] for t in asked})),
              asof=_today(), rows=len(out),
              ms=int((time.perf_counter() - t0) * 1000), absent=absent)


def _omit(out: dict, data: list[dict], dropped: list[str]) -> list[dict]:
    """[P2] 채움 테너를 **줄에서 빼고** 무엇을 뺐는지 꼭대기 칸에 적는다.

    ★ 꼭대기 칸이어야 하는 까닭: `absent` 는 글이고, 기계(검사·관문·증거)는 칸을
      읽는다 — `nonTradingDay`·`outOfRange`·`rangeRefused` 와 같은 자리다.
    """
    if not dropped:
        return data
    keep = [d for d in data if str(d.get('tenor', '')).upper() not in dropped]
    gone = [str(d.get('tenor', '')).upper() for d in data
            if str(d.get('tenor', '')).upper() in dropped]
    #   ⚠ **진짜 빠진 것만** 적는다. 물음이 `tenors=['3Y']` 였으면 그 커브의 30Y 가
    #     채움이어도 이 호출에서 빠진 것은 없다 — 그때도 적으면 거의 모든 크레딧
    #     호출에 쓸데없는 `absent` 줄이 붙고, 글이 많아지면 안 읽힌다.
    if gone:
        out['tenorsOmitted'] = aggs.fill_note(gone)
        out['absent'].append({'what': f'{" · ".join(gone)} 테너',
                              'reason': out['tenorsOmitted']['reason']})
    return keep


def _echo(out: dict, *maps) -> dict:
    """[L1] 도구가 **고른 기본값**을 결과 맨 위에 적는다 — 조용히 가정하지 않는다.

    ★ 이것이 [H2] 「받고 무시한다」와 다른 점: 인자는 **결과를 바꾸고**(안 주면 전
      테너·끝=기준일), 바뀐 까닭이 **글자로** 돌아온다. 모델이 그 줄을 답에 옮기면
      사람이 「무엇을 가정했나」를 읽을 수 있다.
    """
    got = {k: v for m in maps if m for k, v in m.items()}
    if got:
        out['assumed'] = got
    return out


# ── 4. curve_level ────────────────────────────────────────────────────────────
GOVT_TYPES = ('KTB', 'MSB', 'KDB', 'SPB', 'BD', 'CARD', 'OFB',
              'CB1', 'CB2', 'CB3', 'CB4', 'CB5')


def curve_level(curve: str = 'KTB', asof: str | None = None,
                tenors: list[str] | None = None, stat: str | None = None,
                spread: list[str] | None = None, start: str | None = None,
                end: str | None = None, days: int | None = None) -> dict:
    """커브의 **수준과 전일 변화**, 또는 **기간의 통계**. 셈은 SQL 이 한다 [D6].

    curve: `IRS` · 코드(KTB·KDB·SPB…) · **한글 이름**(특은채·공사채·통안…).
    stat: 주면 `start`~`end`(또는 `days`) 구간의 min·max·avg·count 를 **SQL 이** 셈한다.
    spread: 테너 둘 — `(t1-t2)*100` 의 통계(bp).

    ★★★ [Step 3] 이름을 **푼다.** 실측 PASS 4.2b 두 판 다 「특은채」를 `SPB` 로 읽어
      34.2bp 를 답했다(참값 KDB 로 25.9bp). 모델은 b1 에서 「이 매핑은 제가 가정한
      것」이라 **적어 두기까지 했다** — 설명문에 한글 이름표가 한 번도 없었다.
      ⇒ 결과의 **모든 줄에 `curveCode`·`curveLabel`** 을 싣는다. 그러면 답이 부른
        이름과 도구가 읽은 줄이 어긋나는 것을 `curves.label_mismatch` 가 잡는다.
    """
    asof = asof or _today()
    t0 = time.perf_counter()
    #   ── 이름 → 코드 ──────────────────────────────────────────────────────────
    raw = (curve or '').strip()
    assumed: dict = {}
    if raw.upper() == 'IRS':
        code, label = 'IRS', 'IRS'
    else:
        code, label = curves.resolve(raw)
        if code is None:
            #   ★ 이름표가 없는 생 코드(CB2..CB5)는 그대로 받는다 — 이 도구의
            #     `GOVT_TYPES` 가 정본이고, 거기 없으면 **목록과 함께** 거절한다.
            if raw.upper() in GOVT_TYPES:
                code, label = raw.upper(), raw.upper()
            else:
                #   ★ [L1] 한 커브에만 있는 테너·열 이름이면 **풀어 준다.**
                hit = curves.as_tenor(raw)
                if hit is None:
                    return fail(curves.reject(raw),
                                table='sim_portfolio.credit_matrix')
                code, label = hit[0], hit[0]
                if not tenors:
                    tenors = [hit[1]]
                assumed['curve'] = (f"'{raw}' 는 {code} 표의 테너·열이라 "
                                    f"`curve={code}`+`tenors=[{hit[1]}]` 로 읽었다")
    #   ── [K1] 두 날짜의 값과 변화 ────────────────────────────────────────────
    if (stat or '').lower() == aggs.CHANGE:
        if not (start and end):
            return fail(
                "stat='change' 는 **두 날짜**가 필요하다 — `start` 와 `end` 를 "
                '같이 줘라. 쓸 수 있는 짝: '
                "`curve`+`asof`+`stat=\"change\"`+`start`+`end` 와 "
                '`spread`(테너 둘) 또는 `tenors`(테너 하나).',
                table=meta_table(code))
        try:
            data, meta = aggs.curve_change(code=code, asof=asof, tenors=tenors,
                                           spread=spread, start=start, end=end)
        except aggs.BadArg as exc:
            return fail(str(exc), table=meta_table(code))
        except Exception as exc:  # noqa: BLE001
            return fail(str(exc), table=meta_table(code))
        for d in data:
            d['curveLabel'] = label
        out = ok(data, table=meta['table'], asof=meta['dateRange'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000))
        out['source'].update({'curveCode': code, 'curveLabel': label,
                              'dateRange': meta['dateRange'],
                              'statOf': meta['statOf'], 'note': meta['note']})
        if meta.get('pairAbsent'):
            out['absent'].append({'what': f'{aggs.DESK_PAIR[0]}-'
                                          f'{aggs.DESK_PAIR[1]} 스프레드 줄',
                                  'reason': meta['pairAbsent']})
        if meta.get('tenorsOmitted'):
            out['tenorsOmitted'] = meta['tenorsOmitted']
            out['absent'].append(
                {'what': f'{" · ".join(meta["tenorsOmitted"]["tenors"])} 테너',
                 'reason': meta['tenorsOmitted']['reason']})
        _echo(out, assumed, meta.get('assumed'))
        return out
    #   ── 기간의 통계 [Step 4] ─────────────────────────────────────────────────
    if stat:
        try:
            data, meta = aggs.curve_stat(code=code, asof=asof, stat=stat,
                                         tenors=tenors, spread=spread,
                                         start=start, end=end, days=days)
        except aggs.BadArg as exc:
            return fail(str(exc), table=meta_table(code))
        except Exception as exc:  # noqa: BLE001
            return fail(str(exc), table=meta_table(code))
        for d in data:
            d['curveLabel'] = label
        out = ok(data, table=meta['table'], asof=meta['dateRange'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000))
        out['source'].update({'curveCode': code, 'curveLabel': label,
                              'rowsCounted': meta['rowsCounted'],
                              'dateRange': meta['dateRange'],
                              'statOf': meta['statOf']})
        #   ★ [P2] 뺀 테너를 **꼭대기 칸**으로 — 기계가 읽는 자리다.
        if meta.get('tenorsOmitted'):
            out['tenorsOmitted'] = meta['tenorsOmitted']
            out['absent'].append(
                {'what': f'{" · ".join(meta["tenorsOmitted"]["tenors"])} 테너',
                 'reason': meta['tenorsOmitted']['reason']})
        #   ★ [N1] 짝 줄을 **못 낸 까닭**은 `absent` 로 간다 — 조용히 빠지지 않는다.
        if meta.get('pairAbsent'):
            out['absent'].append({'what': f'{aggs.DESK_PAIR[0]}-'
                                          f'{aggs.DESK_PAIR[1]} 스프레드 줄',
                                  'reason': meta['pairAbsent']})
        _echo(out, assumed, meta.get('assumed'))
        return out
    #   ★★★ [H2] **받고 무시하지 않는다.** 여기까지 왔으면 `stat` 이 없는 것이고,
    #     그러면 아래 길은 **하루치**를 준다 — 기간 인자는 아무 일도 안 한다.
    #     실측(PASS 4.3): `start=2026-09-01, end=2026-11-20` 을 줬는데 15행·as-of
    #     2026-11-24 가 왔고, 모델은 그 걸 다섯 번 되부르다 **빈 답**을 냈다.
    #     ⇒ 쓸 수 있는 **짝**을 글자로 말하고 거절한다.
    inert = [k for k, v in (('start', start), ('end', end), ('spread', spread),
                            ('days', days)) if v]
    if inert:
        return fail(
            f'{", ".join(inert)} 는 `stat` 과 **함께만** 뜻이 있다(기간의 통계를 '
            'SQL 이 셈하는 자리다). 쓸 수 있는 짝은 둘이다 — '
            '① 하루치 수준·전일변화: `curve`+`asof`(+`tenors`) '
            '② 기간의 통계: `curve`+`asof`+`stat`(min·max·avg·count)'
            '+`start`+`end`(+`tenors` 또는 `spread`). '
            f'지금은 `stat` 이 없다.',
            table=meta_table(code))
    #   ★★★ [Step 4a·4b · 오너] **비거래일·범위 밖을 결과가 말한다.** 모델이
    #     알아차리기를 기다리지 않는다 — 실측 `refuse-holiday`: 2026-01-01 에
    #     `mkt_irs_close` 행이 **있고**(3.03, 전 영업일 이월) 도구는 수를 줬고 모델은
    #     그 수를 답으로 냈다. 「행이 있다」≠「거래가 있었다」는 자료로는 안 보인다.
    _tbl = meta_table(code)
    #   ★ [5.6 S3] 손으로 적혀 있던 열 줄을 `day_guard` 에게 넘겼다 — **옮기기까지**
    #     한다(비거래일이면 직전 영업일을 묻는다). 앞 판은 깃발만 달고 휴장일로 찍힌
    #     줄을 그대로 줬다.
    _g = day_guard(_tbl, asof)
    asof = _g['asof']
    _day, _prev = _g['day'], _g['prev']   # 아래 `seriesRange` 를 읽는 자리 넷이 쓴다
    curve = code
    if code == 'IRS':
        try:
            res = READER.query(_sql('curve_irs'), {'asof': asof}, cap=2)
        except Exception as exc:  # noqa: BLE001
            return fail(str(exc), table='sim_portfolio.mkt_irs_close')
        rows = _rows(res)
        if not rows:
            #   ★ [Step 4b] **구간을 이름으로 말한다** — 「없다」만 주면 모델이
            #     다른 표를 뒤지다 상한을 태운다(실측 `refuse-before-range`).
            return fail(f'{asof} 이전에 IRS 종가가 없다. '
                        f'이 계열이 든 구간은 {_day.get("seriesRange")} 다.',
                        table='sim_portfolio.mkt_irs_close',
                        rangeRefused={'what': f'{asof} 은 이 계열의 구간 밖이다',
                                      'seriesRange': _day.get('seriesRange')})
        cur, prev = rows[0], (rows[1] if len(rows) > 1 else {})
        data, absent = [], []
        for k, v in cur.items():
            if k == 'asof':
                continue
            p = prev.get(k)
            data.append({
                'curveCode': 'IRS', 'curveLabel': 'IRS',
                'tenor': k.replace('irs_', '').upper(),
                'level': v,
                #   ⚠ 한쪽이 null 이면 변화도 **null** 이다. 0 이 아니다.
                'chgBp': None if (v is None or p is None) else round((v - p) * 100, 1),
                'chgPct': None if (v is None or p in (None, 0))
                else round((v - p) / p * 100, 2),
            })
        want = {t.upper() for t in (tenors or [])}
        if want:
            have = {d['tenor'] for d in data}
            for t in sorted(want - have):
                absent.append({'what': f'IRS {t}',
                               'reason': 'mkt_irs_close 에 그 테너 열이 없다 '
                                         '(6M·9M·1Y·18M·2Y~10Y·CALL_RATE·CD_RATE 뿐).'})
            data = [d for d in data if d['tenor'] in want]
        out = ok(data, table='sim_portfolio.mkt_irs_close', asof=cur['asof'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000),
                 absent=absent)
        #   ★ [P2] **0 은 금리가 아니다** — 채움 테너를 줄에서 뺀다.
        _drop = aggs.fill_tenors(tbl='sim_portfolio.mkt_irs_close',
                                 dcol='irs_date', colf=aggs._irs_col,
                                 tens=aggs.IRS_TENORS, code='IRS',
                                 bond_type=None)
        data = _omit(out, data, _drop)
        out['data'] = data
        out['source']['rows'] = len(data)
        out['source'].update({'curveCode': 'IRS', 'curveLabel': 'IRS'})
        out['summary'] = aggs.summarise(data, date_key='tenor')
        attach_day_flags(out, _g)
        _echo(out, assumed)
        return out

    types = (code,)
    try:
        res = READER.query(_sql('curve_govt'), {'asof': asof, 'types': types}, cap=64)
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='sim_portfolio.credit_matrix')
    rows = _rows(res)
    if not rows:
        return fail(f'{asof} 이전에 커브가 없다. '
                    f'이 계열이 든 구간은 {_day.get("seriesRange")} 다.',
                    table='sim_portfolio.credit_matrix',
                    rangeRefused={'what': f'{asof} 은 이 계열의 구간 밖이다',
                                  'seriesRange': _day.get('seriesRange')})
    days = sorted({r['asof'] for r in rows}, reverse=True)
    cur_d = days[0]
    prev_d = days[1] if len(days) > 1 else None
    by = {(r['asof'], r['bond_type']): r for r in rows}
    want = {t.upper() for t in (tenors or [])}
    data, absent = [], []
    for bt in types:
        c = by.get((cur_d, bt))
        p = by.get((prev_d, bt)) if prev_d else None
        if c is None:
            absent.append({'what': bt, 'reason': f'{cur_d} 에 그 커브 줄이 없다.'})
            continue
        for k, v in c.items():
            if k in ('asof', 'bond_type'):
                continue
            tenor = k.replace('rt_', '').upper()
            if want and tenor not in want:
                continue
            pv = (p or {}).get(k)
            data.append({
                'curve': bt, 'curveCode': bt,
                'curveLabel': curves.LABELS.get(bt, bt), 'tenor': tenor, 'level': v,
                'chgBp': None if (v is None or pv is None) else round((v - pv) * 100, 1),
                'chgPct': None if (v is None or pv in (None, 0))
                else round((v - pv) / pv * 100, 2),
            })
    if 'MSB' in types:
        absent.append({'what': 'MSB 3Y 넘는 테너',
                       'reason': '그 테너는 **존재하지 않는다** — 장기 통안증권이 '
                                 '발행되지 않는다. 표의 0.0 은 금리가 아니라 '
                                 '**빈 칸을 메운 값**이고, 이 도구는 그것을 null 로 '
                                 '바꿔 돌려주며 zeroFilledCells 에 센다. '
                                 '**0% 로 읽지 말 것** — 수준·스프레드·집계 어디에도 '
                                 '넣지 말 것.'})
    out = ok(data, table='sim_portfolio.credit_matrix', asof=cur_d,
             rows=len(data), ms=int((time.perf_counter() - t0) * 1000), absent=absent)
    _drop = aggs.fill_tenors(tbl='sim_portfolio.credit_matrix', dcol='bas_dt',
                             colf=aggs._govt_col, tens=aggs.GOVT_TENORS,
                             code=code, bond_type=code.upper())
    data = _omit(out, data, _drop)
    out['data'] = data
    out['source']['rows'] = len(data)
    out['source'].update({'curveCode': code, 'curveLabel': label})
    #   ★ [J3] 줄 모드의 요약 — 테너별 수준·변화의 최소·최대·평균·합계.
    out['summary'] = aggs.summarise(data, date_key='tenor')
    attach_day_flags(out, _g)
    _echo(out, assumed)
    return out


def meta_table(code: str) -> str:
    return ('sim_portfolio.mkt_irs_close' if code == 'IRS'
            else 'sim_portfolio.credit_matrix')


# ── 5. flow_investor ──────────────────────────────────────────────────────────
INVESTORS = ('증권사', '외국인', '은행', '보험+기금', '자산운용(공모)', '자산운용(사모)',
             '종금/상호', '정부', '기타법인', '개인', '선물')


#   ★ 기본을 **10 달력일**로 둔다(영업일 대여섯). 5 로 두면 주말이 끼는 주에
#     영업일 둘만 덮고, 「최근 5영업일」 질문이 **원리상 답이 안 나온다**
#     (실측 2026-11-24: 모델이 기본값으로 불러 이틀만 받고 네 번 되풀이했다).
def flow_investor(days: int | None = None, asof: str | None = None,
                  investors: list[str] | None = None,
                  start: str | None = None, end: str | None = None,
                  group: str | None = None, totals: bool = True) -> dict:
    """주체별 순매수(**억원**). 날짜×대분류×소분류로 모은다.

    ★★★ `증권사` 는 **null 로 온다** — 2006-12-15 뒤 한 번도 안 채워졌다.
      0 으로 바꾸지 않고 그 까닭을 `absent` 에 적는다.
    """
    asof = asof or _today()
    #   ★ [5.6 S3] 창의 끝이 비거래일이면 **직전 영업일로 끝낸다** — 휴장일로 찍힌
    #     줄을 그 날의 수급으로 주지 않는다(이 표엔 그 줄이 없지만, 없다는 것은
    #     **오늘 자료의 성질**이고 규율이 아니다 ⇒ 자리마다 같은 자를 부른다).
    _g = day_guard('DB_FI(by ky).국고통안_주체별순매수(daily)', asof)
    asof = _g['asof']
    t0 = time.perf_counter()
    #   ★★★ [Step 4 · 오너] **기본 창이 없다.** 앞 판은 `days=10` 이 기본이었고
    #     실측 `change-flow-sum` b2 가 9월까지 가야 하는데 **기본값으로 불러
    #     10달력일만 받고** 호출 상한을 태웠다. 기본값은 조용히 틀린 창이다.
    try:
        lo, hi = aggs.window(asof, start, end, days)
    except aggs.BadArg as exc:
        return fail(str(exc), table='DB_FI(by ky).국고통안_주체별순매수(daily)')
    #   ── 기간 합계 먼저 — **테너를 넘어** SQL 이 셈한다 ───────────────────────
    totals_rows, totals_meta = [], {}
    if totals:
        try:
            totals_rows, totals_meta = aggs.flow_totals(
                asof=asof, investors=investors, group=group,
                start=lo, end=hi, days=None)
        except aggs.BadArg as exc:
            return fail(str(exc), table='DB_FI(by ky).국고통안_주체별순매수(daily)')
    days = max(1, (dt.date.fromisoformat(hi) - dt.date.fromisoformat(lo)).days or 1)
    try:
        res = READER.query(_sql('flow_investor'), {'asof': hi, 'days': days})
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='DB_FI(by ky).국고통안_주체별순매수(daily)')
    rows = _rows(res)
    if not rows:
        return fail(f'{asof} 에서 {days}일 안에 자료가 없다.',
                    table='DB_FI(by ky).국고통안_주체별순매수(daily)')
    keep = [i for i in (investors or INVESTORS) if i in INVESTORS]
    absent = []
    #   null 만 돌아온 주체를 **세어서** 말한다.
    for inv in keep:
        if all(r.get(inv) is None for r in rows):
            absent.append({
                'what': f'{inv} 순매수',
                'reason': ('그 열은 2006-12-15 뒤 한 번도 안 채워졌다(앞 세션 실측: '
                           '623,362행 중 4,278행만, 전부 그 날 이전). null 이고 0 이 아니다.')
                if inv == '증권사' else '이 창에서 값이 전부 null 이다.'})
    trimmed = []
    for r in rows:
        d = {'asof': r['asof'], '대분류명': r['대분류명'], '소분류명': r['소분류명'],
             '총거래': r['총거래']}
        for inv in keep:
            d[inv] = r.get(inv)
        trimmed.append(d)
    if group:
        trimmed = [r for r in trimmed if r['대분류명'] == group]
    out = ok(trimmed[:ROWS_TO_MODEL],
             table='DB_FI(by ky).국고통안_주체별순매수(daily)',
             asof=_asof(rows), rows=len(trimmed),
             ms=int((time.perf_counter() - t0) * 1000), absent=absent,
             capped=res.capped)
    if totals:
        #   ★ **합계를 머리에 둔다.** 「줄을 더해서 쓰라」고 적는 대신 셈해서 준다.
        out['totals'] = totals_rows
        out['totalsMeta'] = totals_meta
    out['source']['dateRange'] = f'{lo} ~ {hi}'
    #   ★ [J3] 자르기 **전** 전체로 셈한 요약.
    #   ★ [Step 3] 단위를 **요약 줄에** 적는다 — 계약과 원을 섞지 않게.
    out['summary'] = aggs.summarise(
        trimmed, units={c: '억원' for c in (aggs.INVESTOR_COLS + ('총거래',))})
    return attach_day_flags(out, _g)


# ── 6. flow_futures ───────────────────────────────────────────────────────────
#   ★ [Step 3] 열마다 단위. 계약 수와 원을 섞으면 그럴듯하게 틀린 합계가 된다.
#   ★ 입찰 표의 단위. 금액은 억원이고 비율·금리는 % 다.
AUCTION_UNITS = {'입찰금액': '억원', '응찰금액': '억원',
                 '낙찰금액': '억원', '응찰률': '%',
                 '부분낙찰률': '%', '낙찰금리': '%',
                 '최저낙찰금리': '%', '최고낙찰금리': '%',
                 '기관수': '곳'}
FUT_UNITS = {'net_qty': '계약', 'buy_qty': '계약', 'sell_qty': '계약',
             'net_amt': '원', 'buy_amt': '원', 'sell_amt': '원'}
PRODUCTS = ('KTB3', 'KTB10', 'KTB30')


def flow_futures(days: int | None = None, asof: str | None = None,
                 products: list[str] | None = None,
                 start: str | None = None, end: str | None = None,
                 stat: str | None = None, investor: str | None = None,
                 column: str = 'net_qty') -> dict:
    """국채선물 투자자별 일별 순포지션(계약).

    ⚠ `trade_date` 가 CHAR(8) 이라 창을 **글자로** 짓는다.
    ⚠ 합계 줄(기관계·종합계·기타합계·미분류)은 SQL 이 뺀다 — 더하면 두 번 센다.
    """
    asof = asof or _today()
    #   ★ [5.6 S3] 창의 끝이 비거래일이면 직전 영업일로 끝낸다(위 `day_guard`).
    _gf = day_guard('infomax_API.check_fut_investor_daily', asof)
    asof = _gf['asof']
    #   ★★★ [Step 4 · 오너] 기본 창이 없다 — `flow_investor` 와 같은 까닭.
    try:
        lo, hi = aggs.window(asof, start, end, days)
    except aggs.BadArg as exc:
        return fail(str(exc), table='infomax_API.check_fut_investor_daily')
    #   ── 기간 통계 [Step 4] — 상품×투자자를 SQL 이 셈한다 ────────────────────
    if stat:
        t0 = time.perf_counter()
        try:
            data, meta = aggs.futures_totals(
                asof=asof, stat=stat, column=column, products=products,
                investor_like=investor, start=lo, end=hi, days=None)
        except aggs.BadArg as exc:
            return fail(str(exc), table='infomax_API.check_fut_investor_daily')
        out = ok(data, table=meta['table'], asof=meta['dateRange'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000))
        out['source'].update({'rowsCounted': meta['rowsCounted'],
                              'dateRange': meta['dateRange'],
                              'note': meta['note']})
        return out
    end = dt.date.fromisoformat(hi)
    since = lo.replace('-', '')
    prods = tuple(p.upper() for p in (products or PRODUCTS))
    bad = [p for p in prods if p not in PRODUCTS]
    if bad:
        return fail(f'모르는 상품 {bad} — 있는 것은 {PRODUCTS} 다.',
                    table='infomax_API.check_fut_investor_daily')
    t0 = time.perf_counter()
    try:
        res = READER.query(_sql('flow_futures'),
                           {'asof': end.strftime('%Y%m%d'), 'since': since,
                            'products': prods})
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='infomax_API.check_fut_investor_daily')
    rows = _rows(res)
    if not rows:
        return fail(f'{asof} 에서 {days}일 안에 자료가 없다.',
                    table='infomax_API.check_fut_investor_daily')
    #   ★★★ [H2] `investor` 를 **지킨다.** 앞 판은 `stat` 이 없으면 이 인자를
    #     조용히 버렸고(실측: 「외국인」을 줘도 투자자 열두 종이 다 왔다), 모델은
    #     잘린 200행에서 제 줄을 못 찾아 호출 상한을 태웠다.
    if investor:
        kept = [r for r in rows if investor in str(r.get('investor_nm') or '')]
        if not kept:
            return fail(
                f"투자자 '{investor}' 가 그 창에 없다. 그 표의 이름은 "
                + ' · '.join(sorted({str(r.get('investor_nm')) for r in rows}))
                + ' 다.', table='infomax_API.check_fut_investor_daily')
        rows = kept
    for r in rows:
        a = r['asof']
        r['asof'] = f'{a[:4]}-{a[4:6]}-{a[6:8]}'
    absent = [{'what': 'KTB5 선물',
               'reason': 'check_fut_code 에 그 상품이 없다 — 있는 것은 KTB3·KTB10·KTB30 다.'}] \
        if 'KTB5' in [p.upper() for p in (products or [])] else []
    out = ok(rows[:ROWS_TO_MODEL], table='infomax_API.check_fut_investor_daily',
             asof=_asof(rows), rows=len(rows),
             ms=int((time.perf_counter() - t0) * 1000), absent=absent,
             capped=res.capped)
    out['source']['dateRange'] = f'{lo} ~ {hi}'
    attach_day_flags(out, _gf)
    #   ★★★ [J3] **이 한 줄이 4.5 의 두 문항을 되부르게 만든 자리다.** 165행을
    #     받아도 최대값이 없으면 모델은 (옳게) 눈으로 세지 않고 다시 부른다.
    out['summary'] = aggs.summarise(rows, units=FUT_UNITS)
    return out


# ── 7. auction_result ─────────────────────────────────────────────────────────
def months_back(asof: str, months: int = 3) -> str:
    """`asof` 에서 **달력으로** 몇 달 앞. 그 달에 그 날이 없으면 **말일**로 당긴다.

    ★ 92일 같은 수로 때우지 않는다 — 「최근 3개월」은 사람이 달로 세는 말이고,
      달로 세야 5월 31일 → 2월 28일처럼 **사람이 기대하는 날**이 나온다.
    """
    d = dt.date.fromisoformat(asof)
    m = d.month - months
    y = d.year + (m - 1) // 12
    m = (m - 1) % 12 + 1
    #   그 달의 말일 — 다음 달 1일에서 하루 뺀다(달력 표를 안 들고 다닌다).
    last = (dt.date(y + (m == 12), (m % 12) + 1, 1) - dt.timedelta(days=1)).day
    return dt.date(y, m, min(d.day, last)).isoformat()


#   ★ 안 주면 쓰는 창 — **이 수 하나**다(글과 코드가 갈리지 않게).
AUCTION_DEFAULT_MONTHS = 3


def auction_default_window(asof: str) -> tuple[str, str, str]:
    """창을 안 준 입찰 조회의 **기본 창** → `(start, end, 되비출 글)`.

    ★★★ **이것은 PASS 4.5 의 결정을 이 도구 하나에서 뒤집은 것이다** [OWNER
      2026-12-02]. 4.5 는 기본 창 60일을 없애고 거절로 바꿨다 — 까닭은 「기본 창은
      조용히 틀린 창이고, 틀린 창은 그럴듯하게 틀린 합계를 만든다」였고 그 까닭은
      **지금도 참이다.** 바뀐 것은 **조용히**가 아니게 됐다는 점이다:
      고른 창이 `assumed` 로 결과 맨 위에 적히고, 증거를 지나 **개발 판에 선다**.
    ★ 실측 2026-12-02 — 네 번 물어 네 번 다 모델이 창 없이 불렀고(`min_ratio: 0` 만
      붙였다), 거절 → 같은 인자로 재호출 → 중복 뒷막이로 갔다. 세 번은 답이 비었다.
      거절은 모델을 **고치지 못했다**; 고친 것은 사람의 화면뿐이었다.
    ⚠ **이 도구에만** 건다. `flow_*` 와 `aggs.window` 의 엄격함은 그대로다 —
      저쪽은 합계를 내는 자리라 틀린 창이 틀린 합계가 된다.
    """
    start = months_back(asof, AUCTION_DEFAULT_MONTHS)
    why = (f'기간을 안 줘서 **최근 {AUCTION_DEFAULT_MONTHS}개월**로 봤다 '
           f'({start} ~ {asof}). 다른 구간을 보려면 `start` 와 `end` 를 줘라.')
    return start, asof, why


def auction_result(days: int | None = None, asof: str | None = None,
                   stat: str | None = None, column: str = '응찰률',
                   kind: str | None = None, min_ratio: float | None = None,
                   start: str | None = None, end: str | None = None) -> dict:
    """국고채 입찰 결과(금액 **억원**). 응찰률·낙찰금리·부분낙찰률."""
    asof = asof or _today()
    #   ★ [5.6 S3] 입찰은 휴장일에 **없다** — 그래도 같은 자를 부른다(규율이 자료의
    #     성질에 기대면 자료가 바뀌는 날 조용히 깨진다).
    _ga = day_guard('infomax_API.ktb_auction_result', asof)
    asof = _ga['asof']
    t0 = time.perf_counter()
    #   ★★★ [OWNER 2026-12-02] **창을 안 주면 채운다** — 거절하지 않는다.
    #     두 길(집계·원자료)에 **같은 창**이 가야 한다: 한쪽만 채우면 같은 물음이
    #     `stat` 유무로 다른 구간을 보고, 그 어긋남은 수로만 드러난다.
    _assumed_window: dict = {}
    if not start and not end and not days:
        start, end, _why = auction_default_window(asof)
        _assumed_window['기간'] = _why
    #   ── 기간 통계 [Step 4] — 평균 응찰률·최저 응찰률·문턱 넘은 건수 ──────────
    if stat:
        try:
            data, meta = aggs.auction_stat(
                asof=asof, stat=stat, column=column, kind=kind,
                min_ratio=min_ratio, start=start, end=end, days=days)
        except aggs.BadArg as exc:
            return fail(str(exc), table='infomax_API.ktb_auction_result')
        out = ok(data, table=meta['table'], asof=meta['dateRange'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000))
        out['source'].update({'rowsCounted': meta['rowsCounted'],
                              'dateRange': meta['dateRange'],
                              'note': meta['note']})
        return _echo(out, _assumed_window)
    #   ★★★ [PASS 4.5 Step 1] 기본 창 60일을 **없앴던** 자리. 실측 4.4: 물음이
    #     「2026-09-01 부터」인데 모델이 `days` 를 안 줘서 조용히 **09-21~11-20**
    #     이 왔고(15건), 모델은 「09-01~09-20 을 확인하지 못했다」고 답했다.
    #   ⇒ [OWNER 2026-12-02] **창을 다시 채운다 — 다만 조용히가 아니다.** 4.5 의
    #     까닭(「기본 창은 조용히 틀린 창」)에서 고친 것은 **조용히** 쪽이다:
    #     고른 창은 `assumed` 로 결과 맨 위에 적히고 개발 판에 선다(위 `auction_default_window`).
    #     거절은 모델을 못 고쳤다 — 네 번 물어 네 번 다 같은 인자로 다시 불렀다.
    #   ⚠ `flow_*` 와 `aggs.window` 의 엄격함은 **그대로다**(합계를 내는 자리다).
    try:
        lo, hi = aggs.window(asof, start, end, days)
    except aggs.BadArg as exc:
        return fail(str(exc), table='infomax_API.ktb_auction_result')
    #   ⚠ `auction_result.sql` 의 창은 `입찰일 > DATE_SUB(asof, days)` 로 **낮은 쪽을
    #     배제**한다. `lo` 를 그대로 넘기면 그 하루가 빠진다(실측: 21건이 **20건**으로
    #     왔고 `lookup-auc-cnt` 의 참값이 21 이다). `stat` 경로는 `BETWEEN` 이라 포함이다
    #     — 두 경로가 **다른 창**을 보면 안 되므로 여기서 하루를 더한다.
    span = (dt.date.fromisoformat(hi) - dt.date.fromisoformat(lo)).days
    try:
        res = READER.query(_sql('auction_result'),
                           {'asof': hi, 'days': max(1, span) + 1})
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='infomax_API.ktb_auction_result')
    rows = _rows(res)
    #   ★★★ [H2] `kind`·`min_ratio` 를 **지킨다.** 앞 판은 `stat` 이 없으면 둘을
    #     버렸다 — 「경쟁입찰만」을 물은 모델이 비경쟁까지 받았다는 뜻이다.
    if kind:
        rows = [r for r in rows if r.get('구분') == kind]
    if min_ratio is not None:
        rows = [r for r in rows
                if isinstance(r.get('응찰률'), (int, float))
                and r['응찰률'] > float(min_ratio)]
    if not rows:
        #   ⚠ **센 창을 그대로 적는다** — 앞 판은 `{days}일` 이라 적었는데 `start`+`end`
        #     로 온 호출에서는 그 칸이 비어 「None일 안에」가 나갔다.
        return fail(f'{lo} ~ {hi} 에 입찰이 없다.',
                    table='infomax_API.ktb_auction_result')
    absent = [{'what': '교환·매입 줄의 만기물',
               'reason': '구분이 교환매입·교환발행·매입인 줄은 만기물이 NULL 이다 — '
                         '만기물로 거르면 그 줄이 사라진다.'}]
    _out = ok(rows[:ROWS_TO_MODEL], table='infomax_API.ktb_auction_result',
              asof=_asof(rows), rows=len(rows),
              ms=int((time.perf_counter() - t0) * 1000), absent=absent,
              capped=res.capped)
    #   ★ [J3] 자르기 **전** 전체로 셈한 요약.
    _out['summary'] = aggs.summarise(rows, units=AUCTION_UNITS)
    #   ★ 채운 창을 **되비춘다** — 조용히 고르지 않는다(`_echo` 의 그 규율).
    return attach_day_flags(_echo(_out, _assumed_window), _ga)


# ── 8. event_calendar ─────────────────────────────────────────────────────────
def event_calendar(days_back: int = 30, days_ahead: int = 30,
                   asof: str | None = None) -> dict:
    """달력 — **지난 휴장일**과 **입찰 일정**.

    ★★★ 앞을 보는 지표 달력(FOMC·CPI 공표)은 **이 판에 없다.** 그것은
      `03_data/collect/store_clean/*.parquet` 에 있고 pyarrow 가 필요해서 안 들였다.
      그 사실을 `absent` 가 말한다 — 「달력을 물었더니 휴장일만 왔다」를 사람이 알아야 한다.
    """
    asof = asof or _today()
    t0 = time.perf_counter()
    try:
        hol = _rows(READER.query(_sql('holidays'),
                                 {'asof': asof, 'days': int(days_back),
                                  'ahead': int(days_ahead)}, cap=200))
        auc = _rows(READER.query(
            'SELECT CAST(입찰일 AS CHAR) d, 구분, 만기물, 종목명 '
            'FROM `infomax_API`.`ktb_auction_result` '
            'WHERE 입찰일 > DATE_SUB(%(a)s, INTERVAL %(b)s DAY) '
            'AND 입찰일 <= DATE_ADD(%(a)s, INTERVAL %(f)s DAY) '
            'ORDER BY 입찰일 DESC',
            {'a': asof, 'b': int(days_back), 'f': int(days_ahead)}, cap=400))
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='DB_FI(by ky).휴장일 · infomax_API.ktb_auction_result')
    hol_max = max((h['d'] for h in hol), default=None)
    absent = [{
        'what': '앞을 보는 지표 달력(FOMC · CPI · 금통위 공표 일정)',
        'reason': 'store_clean 의 parquet 에 있고 이 서버는 아직 그것을 안 읽는다 '
                  '(pyarrow 미도입). 이 도구가 주는 것은 **지난 휴장일**과 **입찰 일정**뿐이다.',
    }, {
        'what': f'{hol_max or "?"} 뒤의 휴장일',
        'reason': 'DB_FI(by ky).휴장일 은 **지난 휴장일의 기록**이고 앞날을 안 담는다 '
                  '(실측 2026-11-24: 최신이 2026-10-09).',
    }]
    data = {'holidays': hol, 'auctions': auc}
    return ok(data, table='DB_FI(by ky).휴장일 · infomax_API.ktb_auction_result',
              asof=_today(), rows=len(hol) + len(auc),
              ms=int((time.perf_counter() - t0) * 1000), absent=absent)


# ── 9. global_series ──────────────────────────────────────────────────────────
def global_series(categories: list[str] | None = None, days: int = 5,
                  field: str = 'PX_LAST', asof: str | None = None,
                  mode: str = 'series', item_like: str | None = None) -> dict:
    """해외 금리·환율·원자재 계열 — `bbg_data.timeseries` 297,337행.

    category 는 29 종. 모르는 이름을 주면 **있는 목록을 돌려준다** — 모델이 추측하지 않게.
    """
    #   ★★★ [Step 5 · 오너] **범주 세기를 SQL 에게 맡긴다.** 실측 두 문항이 같은
    #     뿌리로 넘어갔다: 1,932행 가운데 **200줄**만 모델에게 가고, 모델이 그 200줄의
    #     범주 목록을 **전부로 읽어** 「환율은 없다」·「19개다」라고 답했다(환율은
    #     실제로 29계열이다). 「줄을 세지 마라」고 적는 것으로는 안 고쳐졌다.
    #   mode='categories' → 범주별 `COUNT(DISTINCT item)`
    #   mode='items'      → 이름으로 찾기. **0행이 「없다」의 증거**다(거절 갈래).
    asof = asof or _today()
    if mode == 'categories':
        t0 = time.perf_counter()
        try:
            data, meta = aggs.bbg_categories(asof=asof, categories=categories)
        except Exception as exc:  # noqa: BLE001
            return fail(str(exc), table='bbg_data.timeseries')
        out = ok(data, table=meta['table'], asof=meta['countedOn'],
                 rows=len(data), ms=int((time.perf_counter() - t0) * 1000),
                 absent=[{'what': f'범주 {c}', 'reason': f'{meta["countedOn"]} 에 그 '
                          '범주의 행이 없다.'} for c in meta['emptyCategories']])
        out['source'].update({'rowsCounted': meta['rowsCounted'],
                              'countedOn': meta['countedOn'],
                              'note': 'seriesCount 는 SQL 의 COUNT(DISTINCT item) 다'})
        return out
    _assumed: dict = {}
    if mode != 'items' and item_like:
        #   ★ [L1] `item_like` 는 **이름으로 찾기**의 인자이고 다른 모드에서는 쓸
        #     데가 없다 ⇒ 뜻이 모호하지 않다. 모드를 바꿔 주고 **되비춘다**
        #     (앞 판은 [H2] 로 거절했고, 그것이 「받고 무시」는 아니었지만
        #      모델이 고쳐 부를 수 있는 거절도 아니었다).
        mode = 'items'
        _assumed['mode'] = "`item_like` 가 와서 mode='items'(이름으로 찾기) 로 읽었다"

    if mode == 'items':
        if not item_like:
            return fail("mode='items' 에는 `item_like` 가 필요하다 — 찾을 이름 조각.",
                        table='bbg_data.timeseries')
        t0 = time.perf_counter()
        try:
            data, meta = aggs.bbg_items(asof=asof, item_like=item_like)
        except Exception as exc:  # noqa: BLE001
            return fail(str(exc), table='bbg_data.timeseries')
        out = ok(data, table=meta['table'], asof=asof, rows=len(data),
                 ms=int((time.perf_counter() - t0) * 1000),
                 absent=([] if data else
                         [{'what': f"'{item_like}' 가 든 계열",
                           'reason': ('이 창고에 **없다** — 0행이다. 「자료가 없다」를 '
                                      '이 결과로 말할 수 있다.')}]))
        out['source']['itemLike'] = item_like
        _echo(out, _assumed)
        return out

    asof = asof or _today()
    days = max(1, min(int(days), 400))
    t0 = time.perf_counter()
    try:
        known = {r['category'] for r in _rows(READER.query(
            'SELECT DISTINCT category FROM bbg_data.timeseries', cap=200))}
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='bbg_data.timeseries')
    cats = tuple(categories or sorted(known))
    bad = [c for c in cats if c not in known]
    if bad:
        return fail(f'모르는 category {bad}. 있는 것: {sorted(known)}',
                    table='bbg_data.timeseries')
    try:
        res = READER.query(_sql('global_series'),
                           {'asof': asof, 'days': days, 'field': field,
                            'categories': cats})
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), table='bbg_data.timeseries')
    rows = _rows(res)
    if not rows:
        return fail(f'{asof} 에서 {days}일 안에 field={field} 자료가 없다.',
                    table='bbg_data.timeseries')
    _gg = ok(rows[:ROWS_TO_MODEL], table='bbg_data.timeseries',
             asof=_asof(rows), rows=len(rows),
             ms=int((time.perf_counter() - t0) * 1000), capped=res.capped)
    #   ★ 이 표는 **한국 거래값이 아니다** ⇒ `day_guard` 가 **옮기지 않고** 깃발의
    #     말만 바꾼다(「한국은 쉬었으나 이 계열은 한국 거래값이 아니다」). 그래도
    #     붙이는 까닭: 한국이 쉰 날이라는 사실은 답에 들어가야 한다.
    return attach_day_flags(
        _gg, day_guard('bbg_data.timeseries', asof or _today()))


# ──────────────────────────────────────────────────────────────────────────────
#  카탈로그 — 이름 · 함수 · 모델에게 보일 스키마 · 쓰는 표
#  ★ 권한이 없어 못 읽는 표를 쓰는 도구는 `ok:false`(「not granted」)를 내고 모델의
#    도구 목록에서 **숨는다**. 2026-11-24 실측으로는 아홉 다 읽힌다.
# ──────────────────────────────────────────────────────────────────────────────
Spec = dict[str, Any]

CATALOG: dict[str, dict] = {
    'freshness': {
        'fn': freshness, 'tables': list(FRESH),
        'desc': '표마다 자료가 언제까지 들어왔나와 영업일 나이. 수를 말하기 전에 먼저 본다.',
        'schema': {'type': 'object', 'properties': {
            'tables': {'type': 'array', 'items': {'type': 'string'},
                       'description': '비우면 아는 표 전부'}}},
    },
    'curve_level': {
        'fn': curve_level,
        'tables': ['sim_portfolio.mkt_irs_close', 'sim_portfolio.credit_matrix'],
        'desc': ('커브의 수준과 전일 변화(bp·%), 또는 `stat` 으로 **기간의 통계**. '
                 '**`asof` 는 필수다** — 질문의 날짜를 넣어라(「오늘·최신」이면 맥락의 '
                 '`today`). **콜금리와 CD금리를 이 도구로 읽는다** — `curve="IRS"` 에 `tenors=["CALL_RATE"]` 또는 `["CD_RATE"]` 다(다른 표를 찾지 마라). '
                 'curve 는 **한글 이름도 받는다** — ' + ' · '.join(
                     f'{c}={curves.LABELS[c]}' for c in sorted(curves.LABELS))
                 + ' · IRS. 모르는 이름은 쓸 수 있는 목록과 함께 거절한다. '
                 '결과의 모든 줄에 `curveCode`·`curveLabel` 이 붙는다. '
                 '★ **두 날짜 사이의 변화**(수준이든 스프레드든)는 '
                 '`stat="change"`+`start`+`end` 로 **도구가** 셈한다.'),
        'schema': {'type': 'object', 'properties': {
            'curve': {'type': 'string'},
            #   ★★★ 「무엇인지」만 적으면 모델이 **안 채운다.** 실측 2026-11-24:
            #     「11-20 의 IRS 3Y」를 묻자 이 칸을 비운 채 여섯 번 부르고
            #     최신값만 받아 「확인하지 못했다」고 답했다 — 도구는 그 날짜를
            #     제대로 주는데도. PASS 3.1 의 `days` 와 같은 병이다.
            #   ★★★ [F4] **필수다.** 「무엇인지」만 적던 판에서 모델은 이 칸을
            #     비운 채 불렀고(실측 2026-11-24·25 두 판), 도구가 최신일을 주고,
            #     모델은 「그 날짜는 확인 못 했다」고 답했다. 설명문으로는 안 고쳐진다.
            'asof': {'type': 'string',
                     'description': ('기준일 YYYY-MM-DD **필수**. 그날 종가가 온다. '
                                     '「오늘·최신」이면 맥락의 `today` 를 넣어라.')},
            'tenors': {'type': 'array', 'items': {'type': 'string'},
                       'description': '예 ["3Y","10Y"]. 비우면 전부'},
            #   ★★★ [Step 4] 기간의 통계를 **SQL 이** 셈한다. 앞 판은 이 자리가 없어
            #     모델이 `sql_read`+`schema_peek` 로 헤매다 올려 탔다(다섯 문항).
            'stat': {'type': 'string',
                     'enum': ['min', 'max', 'avg', 'count', 'change'],
                     'description': ('주면 기간의 통계를 돌려준다. 그때 `start`·`end` '
                                     '또는 `days` 가 필요하다. 눈으로 세지 말고 이걸 써라. '
                                     '★ `change` 는 **두 날짜의 값과 그 변화(bp)**를 '
                                     '도구가 셈해 준다 — 두 날짜의 차는 직접 빼지 말고 '
                                     '이걸 써라.')},
            'spread': {'type': 'array', 'items': {'type': 'string'},
                       'description': ('테너 둘 — `(t1-t2)*100` 의 통계(bp). '
                                       '예 ["10Y","3Y"]. 두 테너의 통계를 따로 받아 '
                                       '빼면 **다른 수**가 된다.')},
            'start': {'type': 'string', 'description': '기간 시작 YYYY-MM-DD'},
            #   ★ `days` 는 스키마에서 뺐다 — strict 선택 인자 24개 한도(아홉을 한 번에
            #     넘기는 자리가 26 이었다). `start`+`end` 가 같은 기간을 짓는다.
            'end': {'type': 'string', 'description': '기간 끝 YYYY-MM-DD'}},
            'required': ['curve', 'asof']},
    },
    'flow_investor': {
        'fn': flow_investor,
        'tables': ['DB_FI(by ky).국고통안_주체별순매수(daily)'],
        'desc': ('국고·통안의 주체별 순매수(억원), 날짜×대분류×소분류. '
                 '**기간은 필수다 — 기본 창이 없다**: `start`+`end` 또는 `days`'
                 '(달력일). ★ **기간 합계를 `totals` 로 같이 준다** — 소분류(테너)를 '
                 '넘어 SQL 이 합친 값이고, 줄을 눈으로 더하면 틀린다. '
                 '「국고채」는 `group="국채"` 다(통안증권이 아니다). '
                 '주체 열하나. 증권사 열은 null 이다(2006년 뒤 미수집).'),
        'schema': {'type': 'object', 'properties': {
            #   ★★★ 「달력일」이라고만 적어 두면 모델이 기본값 5에 머물고, 주말이
            #     끼면 영업일 둘만 받는다(실측 2026-11-24: 그 뒤 같은 호출을 **네 번**
            #     되풀이했다). 「무엇인지」가 아니라 **「그래서 얼마를 넣나」**를 적는다.
            'days': {'type': 'integer',
                     'description': ('되돌아볼 **달력일**(기본 10). 영업일이 아니다 — '
                                     '주말·휴일이 들어간다. N 영업일을 보려면 대략 '
                                     'N×1.5+3 을 넣어라(5영업일 ≈ 10, 20영업일 ≈ 33).')},
            'asof': {'type': 'string',
                     'description': '기준일 YYYY-MM-DD **필수**. 이 날까지를 본다.'},
            'investors': {'type': 'array', 'items': {'type': 'string'}},
            'start': {'type': 'string', 'description': '기간 시작 YYYY-MM-DD'},
            'end': {'type': 'string', 'description': '기간 끝 YYYY-MM-DD'},
            #   ★★★ 「국고채」를 물으면 **`국채`** 다. 안 주면 대분류별로 **쪼개서**
            #     돌려주므로 모델이 섞인 수를 받지 않는다(실측: 국채 60,980 ·
            #     통안증권 −10,415 · 합 50,565 — 셋이 다 다른 수다).
            'group': {'type': 'string', 'enum': ['국채', '통안증권'],
                      'description': '대분류. 「국고채」는 `국채` 다. 비우면 쪼개서 준다.'}},
            'required': ['asof']},
    },
    'flow_futures': {
        'fn': flow_futures,
        'tables': ['infomax_API.check_fut_investor_daily'],
        'desc': ('국채선물(KTB3·KTB10·KTB30) 투자자별 일별 순포지션(계약). '
                 '합계 줄(기관계·종합계·기타합계·미분류)은 빠진다. '
                 '**기간은 필수다 — 기본 창이 없다**: `start`+`end` 또는 `days`. '
                 '★ 누적·최대·최소는 `stat` 으로 **SQL 이** 셈한다.'),
        'schema': {'type': 'object', 'properties': {
            'days': {'type': 'integer', 'description': '기간을 달력일로'},
            'asof': {'type': 'string',
                     'description': '기준일 YYYY-MM-DD **필수**. 이 날까지를 본다.'},
            'products': {'type': 'array', 'items': {'type': 'string'}},
            'start': {'type': 'string', 'description': '기간 시작 YYYY-MM-DD'},
            'end': {'type': 'string', 'description': '기간 끝 YYYY-MM-DD'},
            'stat': {'type': 'string',
                     'enum': ['sum', 'min', 'max', 'avg', 'count'],
                     'description': ('주면 상품×투자자의 **기간 통계**를 SQL 이 셈해 '
                                     '준다. 누적·최대·최소를 물으면 이걸 써라.')},
            'investor': {'type': 'string',
                         'description': '투자자 이름 조각 — 예 "외국인"'}},
            #   ★ `column` 은 스키마에서 뺐다(같은 24개 한도). 기본 `net_qty`(계약).
            'required': ['asof']},
    },
    'auction_result': {
        'fn': auction_result, 'tables': ['infomax_API.ktb_auction_result'],
        #   ★ 「어떻게 달라졌나」를 묻는 표의 **조밀 꼴** [OWNER 2026-12-02].
        #     만기물마다 한 줄 — 최신 입찰일 · 응찰률 · 직전 입찰 대비 변화 · 낙찰금리
        #     · **입찰금액**.
        #     ⚠ `good: 'up'` — 응찰률이 **높을수록** 데스크에 좋다(색 축 A).
        #   ★★★ `size` 가 왜 있나 [OWNER 2026-12-02 11:1x]. 응찰률은 **응찰금액 ÷
        #     입찰금액**이라 분모가 작아지면 같은 수요에도 비율이 뛴다 — 실측 그 자리:
        #     11-30 2년물 377.5% 는 입찰금액이 2,000억원(10-06 은 21,000억원)이었다.
        #     꼴에 안 넣었더니 그 문장을 **쓸 수가 없었다**(모델이 분모를 못 봤다).
        #     ⇒ 「무엇이 값인가」뿐 아니라 **「그 값을 읽으려면 무엇이 더 필요한가」**
        #       까지가 꼴이다.
        'shape': {'group': '만기물', 'date': 'asof', 'value': '응찰률',
                  'good': 'up', 'unit': '%p', 'level': '낙찰금리',
                  'size': '입찰금액'},
        #   ⚠ **`기관수` 를 이 글에서 뺐다** (실측 2026-12-02). 그 열은 전부 비어서
        #     결과에 안 실리는데(`model_columns`) **이 설명이 그 이름을 광고하고
        #     있었다** ⇒ 모델이 「기관수는 이 자료에 없습니다」를 답에 적었다.
        #     ★ 없는 열은 **어디에서도** 이름을 부르지 않는다 — 결과에서 빼고 글에
        #       남겨 두면 빼기 전과 같은 문장이 돌아온다.
        'desc': ('국고채 입찰 결과 — 응찰률·낙찰금리·부분낙찰률. 금액은 억원. '
                 '`구분` 은 **경쟁 · 비경쟁Ⅱ · 비경쟁Ⅲ(스트립) · 교환매입 · 매입 · '
                 '교환발행 · 일반인** 일곱이다. ★ 「경쟁입찰」을 물으면 '
                 "**`구분 = '경쟁'`** 이다 — 「경쟁입찰」이라는 값은 없고, "
                 "`LIKE '%경쟁%'` 는 **비경쟁까지 집는다**. 응찰률은 경쟁·교환발행 "
                 '줄에만 있다.'),
        'schema': {'type': 'object', 'properties': {
            'days': {'type': 'integer',
                      'description': '되돌아볼 달력일. 안 주고 start+end 도 안 주면 '
                                     '**최근 3개월**로 본다(고른 창이 결과에 적힌다)'},
            'asof': {'type': 'string',
                     'description': '기준일 YYYY-MM-DD **필수**. 이 날까지를 본다.'},
            #   ★★★ [PASS 4.5] `start`·`end` 를 **되돌렸다.** 4.3 에서 24개 한도
            #     때문에 뺐는데, 그러면 「2026-09-01 부터」를 **표현할 길이 없고**
            #     모델이 기본 60일 창에 갇힌다(실측 두 문항이 거기서 상한을 태웠다).
            #     한도는 담당별로 세고 지금 flow 24 · policy 20 이라 들어간다.
            'start': {'type': 'string', 'description': '기간 시작 YYYY-MM-DD'},
            'end': {'type': 'string', 'description': '기간 끝 YYYY-MM-DD'},
            'stat': {'type': 'string',
                     'enum': ['avg', 'min', 'max', 'sum', 'count'],
                     'description': ('주면 `asof` 에서 `days` 달력일 구간의 통계를 '
                                     'SQL 이 셈한다. 평균·최저 응찰률·건수는 이걸 써라.')},
            #   ★ `column` 은 스키마에서 뺐다(같은 24개 한도). 기본 `응찰률`.
            #   ★ 「경쟁입찰」이라는 값은 **없다** — `경쟁` 이다. 이 enum 이 그걸 지킨다.
            'kind': {'type': 'string',
                     'enum': ['경쟁', '비경쟁Ⅱ', '비경쟁Ⅲ(스트립)', '교환매입',
                              '교환발행', '매입', '일반인'],
                     'description': '구분. 「경쟁입찰」을 물으면 `경쟁` 이다.'},
            'min_ratio': {'type': 'number',
                          'description': '응찰률 문턱 — 이 값을 **넘는** 줄만 센다'}},
            'required': ['asof']},
    },
    'global_series': {
        'fn': global_series, 'tables': ['bbg_data.timeseries'],
        'desc': ('해외 금리·환율·원자재·주가지수 계열. category 29종 '
                 '(금리-미국 · 환율 · 커머디티 · 경제지표-한국 …). '
                 '★ **「몇 개냐」는 `mode="categories"`** — SQL 이 범주별 계열 수를 '
                 '센다. **「그 자료가 있나」는 `mode="items"`** — 0행이 없음의 증거다.'),
        'schema': {'type': 'object', 'properties': {
            'categories': {'type': 'array', 'items': {'type': 'string'}},
            'days': {'type': 'integer'}, 'field': {'type': 'string'},
            'asof': {'type': 'string',
                     'description': '기준일 YYYY-MM-DD **필수**. 이 날까지를 본다.'},
            #   ★★★ [Step 5] 「몇 개냐」를 **SQL 이** 센다. 줄을 눈으로 세던 자리가
            #     잘린 200줄이었고 두 문항이 그 뿌리로 넘어갔다.
            'mode': {'type': 'string', 'enum': ['series', 'categories', 'items'],
                     'description': ('series=계열 값(기본) · '
                                     'categories=**범주별 계열 수**(COUNT DISTINCT, '
                                     '「몇 개냐」는 반드시 이것) · '
                                     'items=이름으로 찾기(**0행이 「없다」의 증거**)')},
            'item_like': {'type': 'string',
                          'description': "mode='items' 의 이름 조각 — 예 \"스왑포인트\""}},
            'required': ['asof']},
    },
    'event_calendar': {
        'fn': event_calendar,
        'tables': ['DB_FI(by ky).휴장일', 'infomax_API.ktb_auction_result'],
        'desc': ('달력 — 지난 휴장일과 입찰 일정. '
                 '앞을 보는 지표 달력(FOMC·CPI)은 이 서버에 아직 없다.'),
        'schema': {'type': 'object', 'properties': {
            'days_back': {'type': 'integer'}, 'days_ahead': {'type': 'integer'},
            'asof': {'type': 'string',
                     'description': '기준일 YYYY-MM-DD **필수**. 이 날을 가운데 둔다.'}},
            'required': ['asof']},
    },
    'schema_peek': {
        'fn': schema_peek, 'tables': ['information_schema.COLUMNS'],
        'desc': '한 스키마의 표와 열. 「그 자료가 없다」를 말하기 전에 여기부터 본다.',
        'schema': {'type': 'object', 'properties': {
            'schema': {'type': 'string'},
            'table_like': {'type': 'string', 'description': 'LIKE 꼴, 기본 %'}},
            'required': ['schema']},
    },
    'sql_read': {
        'fn': sql_read, 'tables': ['(any readable table)'],
        #   ★★★ **단위덫이 모델에게 닿아야 한다**(2026-11-25). 앞판은 「쓰지 않는 표는
        #     거부된다」만 적었고, 그래서 모델은 **읽히는** 표의 단위를 모른 채 수를
        #     만들 수 있었다 — `잔고수량` 을 「보유」로 읽거나(실제로는 누적 순매수),
        #     대차를 억원으로 읽거나(백만원), 선물 합계행을 분류와 같이 더하는 자리다.
        #     전부 「거부」로는 안 막히는 꼴이고, **글자로 알려 주는 것만**이 막는다.
        #     원문은 레지스트리 한 곳이고 여기서 지어내지 않는다.
        #   ★★★ **표 카탈로그가 없어서 창고가 안 쓰였다** [5.4 S2 · 실측 2026-11-30].
        #     울타리는 이미 넓다 — `infomax`·`infomax_API`·`sim_portfolio`·`bbg_data` 는
        #     표 제한이 **없다**. 그런데 「어느 표가 무엇을 드나」를 알 길이 `schema_peek`
        #     뿐이고 `infomax` 에는 표가 **1,287개**다 ⇒ 그 목록은 읽을 수 없다. 그래서
        #     등급 커브·OIS·KOFR·종목 축 수급·RP·크레딧 발행만기가 **열려 있는데도** 한
        #     번도 안 쓰였다. 막힌 것은 울타리가 아니라 **지도**였다.
        #     ⇒ 지도는 레지스트리의 `modelNote` 한 자리에서 오고 여기서 지어내지 않는다.
        'desc': ('위 도구로 못 답할 때만. 한 문장 SELECT 만. 행 상한 5,000 과 20초 '
                 '제한이 자동으로 걸리고, 쓰지 않는 표는 거부된다.\n\n'
                 '쓸 수 있는 표 — **뜻 · 박자 · 축 · 열 이름**. 「자료가 없다」를 '
                 '말하기 전에 이 목록부터 봐라(여기 없는 표는 `schema_peek` 으로 '
                 '찾되, 스키마에 표가 천 개 넘는 자리가 있다):\n'
                 + REG.catalog_lines() + '\n\n'
                 '단위와 뜻 — 틀리면 그럴듯하게 틀린 수가 나온다:\n'
                 + REG.trap_lines() + '\n\n'
                 '같은 값이 두 곳에 있을 때:\n' + REG.preferred_lines()),
        #   ★ `asof` 를 **뺐다**(2026-11-25). 이 도구에서 그 칸은 자료를 고르지
        #     않는다 — 날짜는 모델이 SQL 안에 쓰고, 이 칸은 결과에 메아리로만 적혔다.
        #     [F4] 로 필수로 만들면 **뜻 없는 칸을 억지로 채우게** 된다. 함수는 계속
        #     받아 주므로 보내도 터지지 않는다.
        'schema': {'type': 'object', 'properties': {
            'sql': {'type': 'string'}},
            'required': ['sql']},
    },
}


def readable(full: str) -> bool:
    """이 표를 **읽을 수 있나.** 못 읽으면 그 도구를 숨긴다."""
    if full.startswith('('):
        return True
    sch, tbl = full.split('.', 1)
    try:
        READER.query(f'SELECT 1 FROM `{sch}`.`{tbl}`', cap=1)
        return True
    except Exception:  # noqa: BLE001
        return False


#   되는 것만 쌓인다 — 거짓은 안 쌓는다(위 `grants()` 의 까닭).
_GRANTED: dict[str, bool] = {}


def grants() -> dict[str, bool]:
    """도구별 「읽을 수 있나」. **되는 것만 기억한다.**

    ★★★ 앞 판은 결과를 통째로 한 번만 쟀다. 그러면 **기동 때의 DB 딸꾹질 한 번이
      그 서버가 사는 동안 도구를 없앤다** — 그리고 모델은 사람에게 「그 표가 없다」고
      말한다(골든이 벌주는 바로 그 답이다). 실측 2026-11-25: 시험 한 바퀴에서
      `freshness` 가 표 열 곳을 「not granted」로 적었고, 혼자 돌리면 열 곳 다 읽혔다.
    ⇒ **참만 기억하고 거짓은 다시 잰다.** 권한은 진짜로 없을 수도 있으니(그때는 매번
      한 줄짜리 질의 하나가 더 돈다) 「없다」를 영구로 믿지는 않는다.
    """
    for name, spec in CATALOG.items():
        if _GRANTED.get(name):
            continue
        _GRANTED[name] = all(readable(t) for t in spec['tables'])
    return _GRANTED


def model_columns(res: dict, name: str | None = None) -> tuple[list[str], list[str]]:
    """답 쓰는 모델에게 **보일 열**과 **뺀 열** → `(keep, dropped)`.

    ★★★ **왜 빼나** [OWNER 2026-12-02]. 「`기관수` 열은 전부 비어 있어 누가 응찰했는지는
      확인하지 못했습니다」가 답에 섰다. 프롬프트로 막아 봤지만 네 번 중 한 번 또 적었다 —
      **모델에게 보이는 한 모델은 그것에 대해 쓴다.** 규율로 막을 일이 아니라 **안 보여
      주면 되는 일**이다. 빈 열은 사람 화면의 조밀 표에서도 이미 빠진다(`_Compact.tsx`).

    ★ 자는 둘이다:
        ① **전부 `null` 인 열** — 어느 도구에서나. 「없는 것」에 대해 쓸 거리가 없다.
        ② **조밀 표 꼴이 안 쓰는 열** — 꼴이 있는 도구에서만(`shape_of`). 사람이 보는
           표와 모델이 보는 짐을 **같은 열**로 맞춘다.

    ⚠ **②는 조심해서 건다.** 같은 도구가 집계도 돌려준다(`auction_result(stat='avg')`
      는 `평균응찰률` 따위 다른 열이다) — 거기에 꼴을 들이대면 **결과가 통째로 빈다.**
      ⇒ 꼴의 `value` 열이 **실제로 있을 때만** ② 를 건다. 없으면 ① 만.
    ⚠ **뺀 사실을 모델에게 안 알린다.** 「열 아홉을 뺐다」를 `absent` 에 적으면 모델이
      그걸 다시 단서로 쓴다 — 고치려던 바로 그 문장이 다른 글자로 돌아온다.
      뺀 목록은 **원장과 개발 판**으로 간다(`tool.end` 의 `droppedColumns`).
    """
    data = res.get('data')
    if not isinstance(data, list) or not data or not isinstance(data[0], dict):
        return [], []
    cols = [str(c) for c in data[0]]
    #   ① 한 줄이라도 값이 있으면 남는다. 빈 글자도 「없다」로 센다(화면과 같은 자).
    keep = [c for c in cols
            if any(r.get(c) is not None and r.get(c) != '' for r in data)]
    #   ② 꼴이 쓰는 열만 — 그 꼴의 값 열이 실제로 있을 때만.
    shape = shape_of(name or '')
    if shape and shape.get('value') in keep:
        #   ★ `size` 가 **값을 읽는 데 필요한 열**이다(응찰률의 분모) — 보일 열과
        #     같은 자리에서 고른다. 빠뜨리면 모델이 「비율이 뛴 까닭」을 못 쓴다.
        want = {shape.get('group'), shape.get('date'), shape.get('value'),
                shape.get('level'), shape.get('size')}
        keep = [c for c in keep if c in want]
    return keep, [c for c in cols if c not in keep]


def for_model(res: dict, name: str | None = None) -> dict:
    """모델 맥락에 넣을 판. **`rows_to_model`(200)줄까지만** 담는다.

    ★★★ 선언만 해 두면 안 걸린다. 이 리포에서 `ROWS_TO_MODEL` 이 **선언만 되고 쓰이는
      곳이 0** 이었다(2026-11-24에 찾았다) — 「상한이 있다」고 적힌 글과 상한이 **없는**
      코드가 같이 살아 있었다. 상한은 **지나는 자리**에 있어야 한다.

    UI 로 가는 `table` 사건은 **전체**(최대 `row_cap`)를 받는다. 자르는 것은 모델 쪽만이고,
    자른 사실을 `absent` 에 적는다 — 모델이 「이게 전부」로 읽으면 합계를 틀리게 말한다.
    """
    data = res.get('data')
    #   ★★★ [Step 5 · 오너] **잘림을 글로만 적지 않는다.** 앞 판은 `absent` 에
    #     「200줄만 보냈다」를 **문장으로** 적었고, 실측 두 문항에서 모델이 그 문장을
    #     안 읽고 200줄의 범주 목록을 **전부로** 읽었다. 기계가 읽을 칸을 **머리에**
    #     둔다 — `validate.counted_from_truncated` 가 같은 수로 그 셈을 거절한다.
    if not isinstance(data, list):
        return res
    #   ★ [OWNER 2026-12-02] **열을 먼저 좁힌다** — 줄을 자르는 것과 별개다.
    #     빈 열과 꼴 밖의 열은 모델 맥락에 **아예 안 들어간다**(`model_columns` 의 까닭).
    keep, dropped = model_columns(res, name)
    if dropped:
        data = [{c: r.get(c) for c in keep} for r in data]
        res = {**res, 'data': data}
        #   ★★★ **요약도 같이 좁힌다** (실측 2026-12-02 재측정). 줄만 좁혔더니
        #     모델이 `입찰금액 2,000억원` 을 그대로 썼다 — `summary` 가 **자르기 전
        #     전체 줄**로 셈한 열별 통계를 들고 있고 거기 그 열이 살아 있었다.
        #     「짐을 좁힌다」는 **짐 전부**를 뜻한다. 한 칸만 좁히면 그 칸만 좁혀진다.
        summ = res.get('summary')
        if isinstance(summ, list):
            res = {**res, 'summary': [s for s in summ
                                      if not isinstance(s, dict)
                                      or s.get('column') is None
                                      or s.get('column') in keep]}
    cut = {'truncated': len(data) > ROWS_TO_MODEL,
           'rowsShown': min(len(data), ROWS_TO_MODEL), 'rowsTotal': len(data)}
    if len(data) <= ROWS_TO_MODEL:
        return {**cut, **res}
    kept = data[:ROWS_TO_MODEL]
    absent = [*(res.get('absent') or []),
              {'what': f'{len(data)}줄 가운데 {ROWS_TO_MODEL}줄만 보냈다',
               'reason': (f'모델 맥락에는 {ROWS_TO_MODEL}줄까지 넣는다. 합계나 '
                          '평균을 말하려면 SQL 로 집계해서 다시 물어라 — 보낸 줄만 '
                          '더하면 틀린다.')}]
    return {**cut, **res, 'data': kept, 'absent': absent}


def tool_defs(allow: list[str] | None = None) -> list[dict]:
    """Anthropic 도구 정의. **권한 없는 것은 안 넣는다.**

    ★ 캐시 프리픽스의 맨 앞이 이 목록이다 ⇒ **정렬이 결정론이어야** 한다.
      순서가 흔들리면 프리픽스 바이트가 바뀌고 캐시가 매번 깨진다.
    """
    g = grants()
    names = sorted(n for n in (allow or CATALOG) if n in CATALOG and g.get(n))
    defs = []
    for n in names:
        #   ★ `additionalProperties: false` 와 `strict: true` 를 **여기서** 건다 [D4].
        #     스키마 아홉에 손으로 적으면 열째를 지을 때 한 자리를 빼먹는다 —
        #     이 리포가 「같은 규칙을 여러 자리에 적어 한 자리가 낡는 것」을 여섯 번 밟았다.
        schema = {**CATALOG[n]['schema'], 'additionalProperties': False}
        defs.append({'name': n, 'description': CATALOG[n]['desc'],
                     'input_schema': schema, 'strict': True})
    #   strict 모드의 요청당 한도 — 넘으면 상류가 400 이다. **여기서** 세어 둔다.
    assert len(defs) <= 20, f'strict 도구는 요청당 20개까지다(지금 {len(defs)})'
    #   ★★★ `allow is None` 은 **요청의 모양이 아니다** — 「아는 도구 전부」이고
    #     시험과 도구(닿음 검사)가 그렇게 부른다. 상류에 가는 것은 늘 담당 하나의
    #     목록이다(`node_specialist` 가 `AGENT_TOOLS[chosen]` 을 넘긴다).
    #     PASS 4.3 에서 집계 인자를 더하자 아홉을 합친 수가 **29** 가 됐고, 담당별
    #     최대는 flow 의 **22** 다. 가드를 끄지 않고 **과녁을 요청으로 좁힌다** —
    #     담당에게 아홉을 다 주면 그 목록이 명시로 넘어오므로 그때는 울린다.
    #   ⚠ 진짜 불변식(담당마다 한도 안)은 `test_pass43.py` 가 수로 못 박는다.
    if allow is None:
        return defs
    optional = sum(len(d['input_schema'].get('properties', {}))
                   - len(d['input_schema'].get('required', []))
                   for d in defs)
    assert optional <= 24, f'선택 인자는 요청당 24개까지다(지금 {optional})'
    unions = sum(1 for d in defs
                 for pr in d['input_schema'].get('properties', {}).values()
                 if isinstance(pr.get('type'), list) or 'anyOf' in pr or 'oneOf' in pr)
    assert unions <= 16, f'합집합 타입 인자는 요청당 16개까지다(지금 {unions})'
    return defs


def call(name: str, args: dict) -> dict:
    spec = CATALOG.get(name)
    if spec is None:
        return fail(f'{name} 은 없는 도구다.')
    if not grants().get(name):
        return fail('not granted — 이 계정이 그 표를 못 읽는다.',
                    table=' · '.join(spec['tables']))
    #   ★★★ [F4] 필수 인자 검사. **이름을 말한다** — 「인자가 맞지 않는다」만 주면
    #     모델이 무엇을 빠뜨렸는지 모르고 같은 호출을 되풀이한다(실측: 같은 인자로
    #     다섯 번 부른 자리가 있었다). 짧게, 한 줄로, 무엇을 넣으라고 적는다.
    missing = [k for k in (spec['schema'].get('required') or []) if k not in args]
    if missing:
        return fail(f'필수 인자가 빠졌다: {", ".join(missing)}. '
                    'asof 는 기준일 YYYY-MM-DD 다 — 맥락의 as-of/today 를 넣어라.')
    fn: Callable = spec['fn']
    try:
        return fn(**args)
    except TypeError as exc:
        return fail(f'인자가 맞지 않는다: {exc}')
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc))
