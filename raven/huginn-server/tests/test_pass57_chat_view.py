# -*- coding: utf-8 -*-
"""대화 화면이 **사람의 것**이 되는 자리 — 세 가지를 센다 [OWNER 2026-12-02].

    .venv/Scripts/python -m pytest tests/test_pass57_chat_view.py -q

★★★ **왜 생겼나 (실측, 가닥 `2026-12-02T08-41-21_bwyf`).**
  ① 모델이 `freshness(tables=['ktb_auction_result'])` 로 **스키마 없이** 물었고
     `infomax_API.ktb_auction_result` 가 허용목록에 **있는데도** 0줄로 떨어졌다 ⇒
     「신선도 표에 없어 적재 시점을 확인하지 못했습니다」가 사람 화면에 적혔다.
  ② 그 거절의 `source.table` 이 **`ktb_auction_result`**(모델이 쓴 글자)로 출처 줄에
     올라갔다 — 표가 아닌 글자가 표처럼 섰다.
  ③ 사람 화면에 `스키마.표` 가 서고 있었다. 이름표 지도가 아예 없었다.

★ 거의 다 **DB 를 안 때린다** — 순수 함수와 글자다. 그래서 장중에도 돈다.
  ⚠ 예외 **둘**: 창을 안 준 입찰 조회가 **실제로 줄을 받나**는 DB 로만 알 수 있다
    (`…returns_the_default_range` · `…explicit_window_is_not_overwritten`).
    그 둘을 순수하게 쓰면 「창을 골랐나」만 세고 「그 창에 자료가 있나」를 못 센다.
"""

from __future__ import annotations

import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from huginn import aggs, tools                                    # noqa: E402
from huginn.db import ALLOW_SCHEMAS                               # noqa: E402

PROMPTS = HERE.parent / 'huginn' / 'prompts'


# ══ ① 스키마 없는 이름을 **못 박는다** ══════════════════════════════════════
def test_unqualified_name_resolves_to_the_one_allowed_table():
    """이 못이 빠지면 2026-12-02 의 그 답이 그대로 돌아온다."""
    full, meta, why = tools.resolve_fresh('ktb_auction_result')
    assert full == 'infomax_API.ktb_auction_result'
    assert meta is not None and why is None
    #   날짜열까지 같은 것을 받는다 — 이름만 맞히고 메타가 없으면 다음 줄에서 터진다.
    assert meta[0] == tools.FRESH['infomax_API.ktb_auction_result'][0]


def test_a_qualified_name_still_resolves_to_itself():
    full, meta, why = tools.resolve_fresh('DB_FI(by ky).휴장일')
    assert full == 'DB_FI(by ky).휴장일' and meta is not None and why is None


def test_an_ambiguous_bare_name_is_refused_with_its_candidates():
    """★★★ **고르면 조용히 틀린다.** 어느 쪽인지 말하게 한다."""
    tools.FRESH['zz_one.dup_table'] = ('d', 'date')
    tools.FRESH['zz_two.dup_table'] = ('d', 'date')
    try:
        full, meta, why = tools.resolve_fresh('dup_table')
        assert meta is None, '둘 가운데 하나를 골랐다 — 고르면 안 된다'
        assert why and 'zz_one.dup_table' in why and 'zz_two.dup_table' in why
        assert full == 'dup_table'
    finally:
        del tools.FRESH['zz_one.dup_table']
        del tools.FRESH['zz_two.dup_table']


@pytest.mark.parametrize('name', ['infomax_API.없는표', '없는표', 'ecos.series.time'])
def test_an_unknown_name_gets_the_list_of_known_ones(name):
    """「무엇이 틀렸나」만 주면 다음 호출도 틀리고 그 호출이 또 돈이다."""
    _full, meta, why = tools.resolve_fresh(name)
    assert meta is None and why
    assert '신선도 표에 없는 이름이다' in why
    assert 'infomax_API.ktb_auction_result' in why


# ══ ② 사람이 읽는 출처 이름 ═════════════════════════════════════════════════
def test_a_known_table_has_a_written_name():
    assert tools.label_for('infomax_API.ktb_auction_result') == '인포맥스 국고채 입찰결과'


def test_an_unlabelled_table_falls_back_to_its_schema_name():
    """★ 이름을 **지어내지 않는다** — 그래도 `스키마.표` 는 화면에 안 간다."""
    lab = tools.label_for('infomax_API.아직_이름표가_없는표')
    assert lab == '인포맥스'


def test_every_allowed_schema_has_a_name():
    """★★★ 지도가 **총함수**여야 한다 — 빠진 스키마가 있으면 그 표는 출처 줄에서
    조용히 사라진다(`sourceLine` 이 이름표 없는 원천을 뺀다)."""
    missing = sorted(s for s in ALLOW_SCHEMAS if s not in tools.SCHEMA_LABEL)
    assert missing == [], f'이름표 없는 스키마: {missing}'


def test_a_non_table_string_has_no_name():
    """`freshness` 의 `source.table` 은 **스키마 이름들**이다 — 자료의 출처가 아니다."""
    assert tools.label_for('infomax_API') is None
    assert tools.label_for('infomax_API · ecos') is None
    assert tools.label_for(None) is None


def test_the_name_lookup_ignores_letter_case():
    """`db.qualified_tables` 는 이름을 **소문자로** 돌려준다 — 글자 그대로 찾으면
    `infomax_API.…` 가 안 맞고, 답을 지은 표가 조용히 이름표를 잃는다."""
    assert tools.label_for('infomax_api.ktb_auction_result') == '인포맥스 국고채 입찰결과'


def test_sql_read_gets_its_name_from_the_sql():
    """★★★ 실측 2026-12-02 09:38 — `source.table` 이 `(ad hoc SELECT)` 라서
    **53줄로 답을 지은 표가 출처 줄에서 사라졌다.**"""
    sql = ("SELECT 입찰일, 응찰율 FROM infomax.국채_입찰 "
           "WHERE 구분 = '경쟁' ORDER BY 입찰일 DESC LIMIT 200")
    got = tools.label_of_call('sql_read', {'sql': sql}, '(ad hoc SELECT)')
    assert got == tools.TABLE_LABEL['infomax.국채_입찰']


def test_sql_read_over_two_tables_names_both():
    sql = ('SELECT 1 FROM infomax.국채_입찰 a '
           'JOIN infomax_API.ktb_auction_result b ON 1 = 1')
    got = tools.label_of_call('sql_read', {'sql': sql}, '(ad hoc SELECT)')
    assert got and ' · ' in got
    assert tools.TABLE_LABEL['infomax_API.ktb_auction_result'] in got


def test_a_plumbing_call_still_has_no_name():
    """`freshness` 는 그대로 이름표가 없다 — 출처 줄과 표에서 둘 다 빠진다."""
    assert tools.label_of_call('freshness', {'tables': ['x']}, 'infomax_API') is None


def test_a_normal_tool_keeps_its_table_name():
    got = tools.label_of_call('auction_result', {'asof': '2026-12-02'},
                              'infomax_API.ktb_auction_result')
    assert got == '인포맥스 국고채 입찰결과'


def test_every_label_is_free_of_schema_qualified_names():
    """이름표에 `스키마.표` 를 적어 두면 숨긴 것이 그 길로 다시 나간다."""
    bad = [k for k, v in tools.TABLE_LABEL.items() if '.' in v or '_' in v]
    assert bad == [], f'이름표에 표 이름이 섞였다: {bad}'


# ══ ③ 조밀 표의 꼴 — **있는 열**을 가리키나 ═════════════════════════════════
def test_the_auction_shape_points_at_columns_that_exist():
    """★★★ 없는 열을 가리키면 조밀 표가 **조용히 빈다**(빨개지지 않는다)."""
    shape = tools.shape_of('auction_result')
    assert shape is not None
    sql = (HERE.parent / 'huginn' / 'sql' / 'auction_result.sql').read_text(
        encoding='utf-8')
    #   `asof` 는 `CAST(입찰일 AS CHAR) AS asof` 로 지어진 이름이다 — 그래서 SQL 글에 있다.
    for key in ('group', 'date', 'value', 'level'):
        col = shape.get(key)
        assert col and col in sql, f'{key}={col} 이 SQL 의 뽑는 열에 없다'
    #   응찰률은 **높을수록 좋다** — 색 축이 뒤집히면 초록과 빨강이 바뀐다.
    assert shape['good'] == 'up'


def test_tools_without_a_shape_say_so():
    """꼴이 없는 도구는 `None` 이다 — 빈 딕트를 주면 화면이 꼴이 있다고 읽는다."""
    assert tools.shape_of('freshness') is None
    assert tools.shape_of('없는도구') is None


AUCTION_COLS = ['asof', '구분', '만기물', '종목명', '응찰률', '낙찰금리']


def test_the_shape_follows_the_columns_not_the_tool_name():
    """★★★ 실측 2026-12-02 (네 번 중 한 번) — 모델이 입찰 물음에 `auction_result`
    를 **안 부르고** `sql_read` 로 같은 표를 읽었고, 꼴이 도구 이름에 묶여 있어
    조밀 표가 안 섰다. 사람이 보는 것이 「어느 도구를 거쳤나」에 달리면 안 된다."""
    got = tools.shape_for('sql_read', AUCTION_COLS)
    assert got == tools.shape_of('auction_result')


def test_a_result_without_the_three_pillars_gets_no_shape():
    """집계 결과엔 묶음·날짜·값이 없다 — 꼴을 들이대면 조밀 표가 조용히 빈다."""
    assert tools.shape_for('auction_result', ['월', '건수', '평균응찰율']) is None
    assert tools.shape_for('sql_read', ['table', 'asof', 'level']) is None


def test_the_owning_tool_still_gets_its_own_shape():
    assert tools.shape_for('auction_result', AUCTION_COLS) == \
        tools.shape_of('auction_result')


def test_the_other_auction_table_spells_its_columns_differently():
    """★★★ 실측 2026-12-02 (네 번 중 한 번) — 모델이 `infomax.국채_입찰` 로 답했다.
    같은 입찰 자료인데 **철자가 다르다**(`만기`·`입찰일`·`응찰율`) ⇒ 꼴이 안 맞았다.
    ⚠ 철자를 고쳐 맞추지 않는다 — 저쪽 표의 사실이다. 꼴을 하나 더 적는다."""
    cols = ['입찰일', '만기', '종목명', '구분', '응찰율', '낙찰금리']
    got = tools.shape_for('sql_read', cols)
    assert got and got['group'] == '만기' and got['value'] == '응찰율'
    assert got['good'] == 'up'


def test_two_shapes_never_fit_the_same_result():
    """★ 맞는 꼴이 둘이면 **안 쓴다** — 고르면 조용히 틀린 열을 고른다. 그래서 꼴을
    더할 때 **겹치지 않는지** 여기서 센다(세 기둥이 겹치면 빨개진다)."""
    shapes = tools.all_shapes()
    pillars = [tuple(s[k] for k in ('group', 'date', 'value')) for s in shapes]
    assert len(set(pillars)) == len(pillars), pillars


# ══ ④ 모델이 **빈 열을 못 본다** [OWNER 2026-12-02] ═════════════════════════
#   왜. 「`기관수` 열은 전부 비어 있어 …」가 프롬프트로 막아도 네 번에 한 번 답에 섰다.
#   보이는 한 모델은 그것에 대해 쓴다 ⇒ **안 보여 준다.**
AUCTION_ROWS = [
    {'asof': '2026-12-01', '구분': '경쟁', '만기물': '30', '종목명': '국고04500-5609',
     '입찰금액': 6000, '응찰금액': 16020, '응찰률': 267.0, '낙찰금리': 3.868,
     '부분낙찰률': 9.1, '기관수': None},
    {'asof': '2026-11-30', '구분': '경쟁', '만기물': '2', '종목명': '국고03625-2809',
     '입찰금액': 2000, '응찰금액': 7550, '응찰률': 377.5, '낙찰금리': 3.69,
     '부분낙찰률': 31.8, '기관수': None},
]


def _writer_payload(rows, name):
    """답 쓰는 모델이 **실제로 받는** 짐 — `graph.py` 가 부르는 그 함수 그대로."""
    res = {'ok': True, 'data': rows, 'source': {'table': 't', 'rows': len(rows)},
           'absent': []}
    return tools.for_model(res, name)


def test_the_writer_never_sees_an_all_null_column():
    """★★★ 이 못이 빠지면 「기관수 열은 전부 비어 있어…」가 답에 돌아온다."""
    out = _writer_payload(AUCTION_ROWS, 'auction_result')
    for row in out['data']:
        assert '기관수' not in row, row
    #   어느 열도 **전부 비어 있지 않다** — 이름이 아니라 성질로 센다.
    cols = {c for r in out['data'] for c in r}
    for c in cols:
        assert any(r.get(c) is not None for r in out['data']), c


def test_the_rule_holds_for_tools_without_a_shape():
    """① 은 **어느 도구에서나** 돈다 — 꼴이 있는 도구만의 일이 아니다."""
    rows = [{'a': 1, 'b': None}, {'a': 2, 'b': None}]
    out = _writer_payload(rows, 'sql_read')
    assert out['data'] == [{'a': 1}, {'a': 2}]


def test_the_writer_sees_only_the_desk_table_columns():
    """꼴이 있는 도구는 **사람이 보는 표와 같은 열**만 간다."""
    out = _writer_payload(AUCTION_ROWS, 'auction_result')
    assert set(out['data'][0]) == {'만기물', 'asof', '응찰률', '낙찰금리', '입찰금액'}


def test_the_writer_can_read_the_ratio_against_its_denominator():
    """★★★ [OWNER 2026-12-02 11:1x] 응찰률은 **응찰금액 ÷ 입찰금액**이다 — 분모가
    작아지면 같은 수요에도 비율이 뛴다. 실측 그 자리: 11-30 2년물 377.5% 의
    입찰금액이 2,000억원(10-06 은 21,000억원)이었는데, 꼴에 분모가 없어 모델이
    **그 문장을 쓸 수가 없었다.**"""
    out = _writer_payload(AUCTION_ROWS, 'auction_result')
    small = next(r for r in out['data'] if r['만기물'] == '2')
    assert small['입찰금액'] == 2000 and small['응찰률'] == 377.5


def test_the_denominator_rides_in_the_summary_too():
    """요약도 같이 열린다 — 모델이 분모의 **구간 통계**를 쓸 수 있어야 한다."""
    res = {'ok': True, 'data': AUCTION_ROWS, 'absent': [],
           'source': {'table': 't', 'rows': 2},
           'summary': [{'stat': 'summary', 'column': '응찰률', 'mean': 322.2},
                       {'stat': 'summary', 'column': '입찰금액', 'mean': 4000,
                        'unit': '억원'},
                       {'stat': 'summary', 'column': '응찰금액', 'mean': 11785}]}
    cols = {s['column'] for s in tools.for_model(res, 'auction_result')['summary']}
    assert cols == {'응찰률', '입찰금액'}


def test_both_auction_shapes_carry_a_denominator():
    """두 표의 **철자가 다르다** — 하나만 적으면 그 표에서만 분모가 보인다.

    ⚠ `infomax.국채_입찰` 의 분모는 **`발행예정액`** 이다(실측 2026-12-02:
      `응찰금액 ÷ 발행예정액 × 100 = 응찰율` 이 모든 줄에서 맞는다 · `낙찰금액` 은
      같은 수지만 **앞날 줄이 비어** 있어 분모로 쓸 수 없다).
    """
    assert tools.shape_of('auction_result')['size'] == '입찰금액'
    other = tools.shape_for('sql_read', ['입찰일', '만기', '응찰율', '발행예정액'])
    assert other and other['size'] == '발행예정액'


def test_a_column_with_one_value_survives():
    """「거의 빔」은 「빔」이 아니다 — 한 줄이라도 값이 있으면 남는다."""
    rows = [{'x': None, 'y': 1}, {'x': 7, 'y': 2}]
    assert tools.model_columns({'data': rows}, 'sql_read')[0] == ['x', 'y']


def test_an_aggregate_result_is_not_emptied_by_the_shape():
    """★★★ 같은 도구가 **집계**도 돌려준다(`auction_result(stat='avg')`). 꼴을
    들이대면 결과가 통째로 빈다 ⇒ 꼴의 값 열이 **있을 때만** 꼴을 건다."""
    agg = [{'stat': 'avg', 'column': '응찰률', 'value': 271.3, 'count': 25}]
    out = _writer_payload(agg, 'auction_result')
    assert out['data'] == agg, out['data']


def test_what_was_dropped_is_recorded_for_the_dev_panel():
    """뺀 사실은 **지워지지 않는다** — 모델에게만 안 간다."""
    dropped = tools.model_columns({'data': AUCTION_ROWS}, 'auction_result')[1]
    assert '기관수' in dropped and '종목명' in dropped


def test_the_summary_block_is_narrowed_too():
    """★★★ 실측 2026-12-02 재측정 — **줄만 좁히면 모자란다.**

    `summary` 가 「자르기 전 전체 줄」로 셈한 **열별 통계**를 따로 들고 있어서,
    줄에서 뺀 `입찰금액` 이 거기 살아 있었고 모델이 `입찰금액 2,000억원` 을 그대로
    썼다. 「짐을 좁힌다」는 짐 **전부**를 뜻한다.
    """
    #   ⚠ 「꼴 밖」의 보기로 **`응찰금액`** 을 쓴다 — `입찰금액` 은 2026-12-02 11:1x
    #     에 꼴로 들어왔다(응찰률의 분모라 같이 읽어야 한다). 이 못이 세는 것은
    #     「요약도 좁혀지나」이지 어느 열이 꼴인가가 아니다.
    res = {'ok': True, 'data': AUCTION_ROWS, 'absent': [],
           'source': {'table': 't', 'rows': 2},
           'summary': [{'stat': 'summary', 'column': '응찰률', 'mean': 322.2},
                       {'stat': 'summary', 'column': '응찰금액', 'mean': 11785},
                       {'stat': 'summary', 'column': '기관수', 'count': 0}]}
    cols = {s.get('column') for s in tools.for_model(res, 'auction_result')['summary']}
    assert cols == {'응찰률'}, cols


#   늘 비어 있어 모델에게 **안 가는** 열들. 이름이 어디엔가 남아 있으면 모델이
#   그 낱말을 배우고 「그건 이 자료에 없습니다」를 쓴다.
ALWAYS_EMPTY = ['기관수']


@pytest.mark.parametrize('col', ALWAYS_EMPTY)
def test_nothing_the_model_reads_names_an_always_empty_column(col):
    """★★★ 없는 열은 **어디에서도** 이름을 부르지 않는다 — 실측에서 **세 번** 샜다.

    ① 줄(`data`) → `model_columns` 가 막았다.
    ② 요약(`summary`) → 줄만 좁혔더니 열별 통계가 그대로 남아 있었다.
    ③ **글** → 도구 설명(`auction_result.desc`)과 담당 프롬프트(`policy.md`)가
       그 이름을 적고 있었다. ①②를 고친 뒤에도 답에 그 문장이 섰다.
    ⇒ 자리를 하나씩 막는 대신 **모델이 읽는 면 전부**를 한 못으로 센다:
       도구 정의(설명 + 스키마) · 프롬프트 전부.
    """
    defs = tools.tool_defs()
    for d in defs:
        assert col not in d['description'], f"{d['name']} 설명"
        assert col not in str(d['input_schema']), f"{d['name']} 스키마"
    for md in sorted(PROMPTS.glob('*.md')):
        assert col not in md.read_text(encoding='utf-8'), md.name


def test_the_prompt_does_not_advertise_a_column_the_model_cannot_see():
    """★ 글과 코드를 맞춘다 — 프롬프트가 `증권사` 를 적어 두면 모델이 **그 열이
    없다**를 쓴다(고치려던 문장이 다른 글자로 돌아온다)."""
    flow = (PROMPTS / 'flow.md').read_text(encoding='utf-8')
    assert 'The `증권사` column is **null**' not in flow
    assert 'no securities-firm (증권사) figure' in flow
    common = (PROMPTS / '_common.md').read_text(encoding='utf-8')
    assert 'A column that holds nothing is not sent to you' in common


# ══ ⑤ 창을 안 준 입찰 조회 — **채운다**, 거절하지 않는다 [OWNER 2026-12-02] ═══
def test_the_default_window_is_three_calendar_months():
    start, end, why = tools.auction_default_window('2026-12-02')
    assert (start, end) == ('2026-09-02', '2026-12-02')
    assert '최근 3개월' in why and start in why


def test_the_default_window_clamps_to_the_last_day_of_a_short_month():
    """5월 31일에서 석 달 앞은 2월 31일이 아니다 — 달로 세면 거기서 터진다."""
    assert tools.months_back('2026-05-31', 3) == '2026-02-28'
    assert tools.months_back('2026-02-15', 3) == '2025-11-15'


def test_a_call_with_no_window_returns_the_default_range():
    """★★★ 실측 2026-12-02 — 네 번 물어 네 번 다 모델이 창 없이 불렀고 거절당했다.

    ⚠ DB 를 읽는다. 「줄이 왔나」가 아니라 **「어느 창을 봤나」**를 센다.
    """
    out = tools.auction_result(asof='2026-12-02', kind='경쟁')
    assert out['ok'], out.get('absent')
    assert out['data'], '창을 채웠는데도 빈손이다'
    #   고른 창이 **되비쳐야** 한다 — 조용히 고르면 4.5 가 막으려던 그 병이다.
    assert '기간' in (out.get('assumed') or {}), out.get('assumed')
    lo, _hi, _ = tools.auction_default_window('2026-12-02')
    days = sorted(str(r['asof']) for r in out['data'])
    assert days[0] >= lo, (days[0], lo)
    assert days[-1] <= '2026-12-02', days[-1]


def test_an_explicit_window_is_not_overwritten():
    """사람이(모델이) 적은 창이 **먼저**다 — 기본값이 그것을 덮으면 안 된다."""
    out = tools.auction_result(asof='2026-12-02', start='2026-11-01',
                               end='2026-12-02', kind='경쟁')
    assert out['ok'] and not (out.get('assumed') or {}).get('기간')
    assert all(str(r['asof']) >= '2026-11-01' for r in out['data'])


def test_the_schema_no_longer_says_there_is_no_default():
    """글과 코드가 갈리면 모델이 글을 믿는다."""
    desc = tools.CATALOG['auction_result']['schema']['properties']['days']['description']
    assert '기본 창은 없다' not in desc
    assert '최근 3개월' in desc


def test_the_strict_window_still_holds_everywhere_else():
    """⚠ 되돌린 것은 **이 도구 하나**다 — `aggs.window` 는 그대로 거절한다."""
    with pytest.raises(aggs.BadArg):
        aggs.window('2026-12-02', None, None, None)


# ══ ⑥ 답 쓰는 프롬프트 — 배관 이야기를 답에 안 적는다 ═══════════════════════
def test_the_prompt_no_longer_asks_for_a_sources_line():
    """화면이 **사람이 읽는** 출처 한 줄을 세운다 — 모델이 또 적으면 두 줄이다."""
    p = (PROMPTS / '_common.md').read_text(encoding='utf-8')
    assert 'Do not write a `Sources:` line' in p
    assert 'End with a `Sources:` line' not in p


def test_the_prompt_sends_data_engineering_gaps_to_the_log():
    p = (PROMPTS / '_common.md').read_text(encoding='utf-8')
    assert 'Data-engineering gaps do not go in the answer' in p
    #   실제로 적혔던 것들 — 글자로 못 박는다. 느슨해지면 그 절이 다시 답에 선다.
    #   ⚠ 「전부 빈 열」은 이 목록에서 **빠졌다** — 이제 모델이 그 열을 아예 못 본다
    #     (`model_columns`). 글로 막던 것을 코드가 막으면 글은 지운다.
    for phrase in ('freshness map', 'holiday calendar', 'a row cap'):
        assert phrase in p, phrase
    assert 'Conclusion in the first sentence' in p
