# -*- coding: utf-8 -*-
"""PASS 5.4 — **빈 표의 거절**과 **쓰지 않던 창고** [S1·S2].

★★★ **왜 이 파일이 생겼나 (실측 2026-11-30).** 옆 레인(`muninn-lane2`)의 PART D 가
  `apps/web/lib/tables.json` 에 「`tools.py` 가 **0줄짜리 표 다섯**에 질의한다 ⇒ 조용히
  빈 답을 준다」를 적고 `docs/SHARED_QUEUE.md` **H1** 로 올렸다. 열어 보니 **셋이 틀렸다**:

    ① 다섯 이름은 이 서버 전체에서 **`tools.DENY` 한 자리**에만 있다 — 도구 SQL 일곱과
       에이전트 넷 어디에도 질의가 없다. 「거부 목록에 이름이 있다」를 그 레인의 자가
       **「읽는 자가 있다」(readers)** 로 읽은 것이다.
    ② `infomax_API.tick_info` 는 **0줄이 아니다 — 1,417,108행으로 살아 있다**(실측
       2026-11-30). 그 표가 안 쓰이는 까닭은 비었기 때문이 아니라 **오너 결정**이다.
    ③ 그래서 「조용한 빈 답」은 **일어나지 않는다.** 다섯 다 까닭과 함께 거절된다.

  ⇒ 그런데 **아무도 그것을 재지 않았다.** 거절이 글자 열여섯 줄에만 살아 있어서, 한
    줄만 지워도 조용히 통과하고 아무 시험도 안 울린다 — 이 리포가 「범위가 좁은 가드」로
    여러 번 데인 자리다. 그리고 거절 셋이 **`'0행.'` 한 마디**였다: 모델은 그 말을 듣고
    **포기한다.** 거절은 「무엇이 맞나」를 같이 줘야 다음 호출이 맞는다.
  ⇒ 이 파일이 그 둘을 못으로 박는다: **거절되나** · **대신 쓸 산 표를 말하나**.

⚠ ①②③ 는 DB 를 안 탄다(글자와 레지스트리만). ④ 는 라이브 DB 를 때린다.
  모델은 어디서도 안 부른다 — 돈이 안 든다.
"""
from __future__ import annotations

import pytest

from huginn import sources as REG
from huginn import tools

#   ── PART D 가 「0줄이라 조용히 빈 답」이라 적은 다섯. **전부 거절되어야 한다.**
#     값은 그 거절문에 꼭 들어 있어야 하는 **대신 쓸 표**다(없으면 모델이 포기한다).
#     ★ `pos_irs`·`pos_krw_bond` 도 같은 모양이라 같이 센다 — 셋을 가르면 다음 사람이
#       「왜 다섯만」을 묻는다.
EMPTY_FIVE: dict[str, str] = {
    'infomax_API.tick_info': 'investor_intra',
    'sim_portfolio.mkt_bond_curve': 'credit_matrix',
    'sim_portfolio.mkt_futures_curve': 'daily_ktb_price',
    'sim_portfolio.mkt_irs_curve': 'mkt_irs_close',
    'sim_portfolio.pos_futures': 'check_fut_investor_daily',
}
ALSO_EMPTY = ('sim_portfolio.pos_irs', 'sim_portfolio.pos_krw_bond')


# ══ ① 다섯 다 **거절된다** — 그리고 빈 결과가 아니다 ════════════════════════
@pytest.mark.parametrize('loc', sorted(EMPTY_FIVE) + list(ALSO_EMPTY))
def test_empty_table_is_refused_not_answered_empty(loc):
    """★★★ 「빈 답」과 「거절」을 가르는 못.

    `ok: False` 를 요구한다. `ok: True` + `data: []` 는 **조용한 실패**이고 쓰는 쪽은
    「오늘은 자료가 없나 보다」로 읽는다 — PART D 가 걱정한 바로 그 모양이다.
    """
    sch, tbl = loc.split('.', 1)
    out = tools.sql_read(f'SELECT * FROM `{sch}`.`{tbl}` LIMIT 1')
    assert out['ok'] is False, f'{loc} 이 거절되지 않았다 — 조용한 빈 답이 샌다: {out}'
    #   까닭은 `absent[].reason` 에 있다(`fail()` 이 거기 넣는다) — 모델이 읽는 자리다.
    why = ' '.join(a['reason'] for a in out['absent'])
    #   ★ **스키마 이름은 못 본다.** `config.scrub` 이 `HUGINN_DB_NAME`(= `infomax_API`)을
    #     `<redacted>` 로 가린다 ⇒ 전체 이름으로 재면 그 스키마의 표만 빨개진다. 가리는
    #     것이 맞고(자격이 거절문에 실려 나가면 안 된다) 재는 쪽이 **표 이름**을 본다.
    assert tbl in why, f'{loc} 의 거절문이 표 이름을 안 적는다: {why}'


# ══ ② 거절문이 **대신 쓸 산 표**를 말한다 ═══════════════════════════════════
@pytest.mark.parametrize('loc,substitute', sorted(EMPTY_FIVE.items()))
def test_refusal_names_a_live_substitute(loc, substitute):
    """★★★ 「`0행.`」만 적으면 모델이 포기한다 — 실측 2026-11-24 의 `freshness` 와 같다.

    그 도구는 「모르는 이름이다」에 **아는 표 전부**를 붙여서 다음 호출이 맞게 했다.
    거부 목록도 같아야 한다: 「안 쓴다」 뒤에 **쓸 것**이 와야 한 번 더 묻지 않는다.
    """
    why = tools.DENY[loc]
    assert '대신 쓸 것' in why, f'{loc} 의 거절문에 대안이 없다: {why}'
    assert substitute in why, f'{loc} 의 대안이 {substitute} 를 안 든다: {why}'


# ══ ③ 그 대안이 **울타리 안의 산 표**인가 ═══════════════════════════════════
def test_substitutes_are_inside_the_fence():
    """대안을 적어 놓고 그 표가 울타리 밖이면 모델은 **두 번 거절당한다.**

    ★ 이 판이 그 자리를 하나 실제로 밟았다: `preferred` 가 국고채 금리의 우선 출처로
      `siga-daily`(`DB_FI(by ky).시가평가(daily)`)를 적고 있었는데 **표 울타리가
      막고 있었다** — 2026-11-30 08:20 의 라이브 답이 그 말을 제 입으로 했다
      (「도구 안내에는 … siga-daily 로 되어 있지만 … 조회하지 않았다」).
    """
    bad = []
    for loc, sub in EMPTY_FIVE.items():
        hits = [s['probe'].get('table') or s['loc'] for s in REG.DOC['sources']
                if sub in (s['probe'].get('table') or s['loc'])]
        hits += [k for k in tools.FRESH if sub in k]
        if not hits:
            bad.append(f'{loc} → {sub}: 레지스트리에도 신선도 표에도 없다')
    assert not bad, ' · '.join(bad)


# ══ ④ 「0행」이 아직 사실인가 — **그리고 tick_info 는 사실이 아니다** ═════════
@pytest.mark.parametrize('loc', sorted(set(EMPTY_FIVE) | set(ALSO_EMPTY)))
def test_the_emptiness_claim_still_matches_the_database(loc):
    """★★★ 거절문이 **까닭으로 「0행」을 적었으면 그 0 이 참이어야** 한다.

    로더가 돌기 시작하면 「0행」은 거짓이 되고, 거짓 까닭은 영구가 된다(거부 목록은
    정의상 아무도 다시 안 본다 — PART D 의 `future_tick_2025` 가 그 덫을 밟았다).
    그래서 **까닭의 꼴로 무엇을 물을지 고른다**: 「0행」이라 적힌 줄은 0 을 요구하고,
    오너 결정으로 막은 줄은 **0 이 아닐 수 있다**(그 줄이 `tick_info` 다).
    """
    sch, tbl = loc.split('.', 1)
    n = tools.READER.scalar(f'SELECT COUNT(*) FROM `{sch}`.`{tbl}`')
    claims_empty = '0행' in tools.DENY[loc]
    if claims_empty:
        assert n == 0, (f'{loc} 의 거절문이 「0행」이라 적었는데 {n:,}행이다 — '
                        '로더가 돌았다면 거절을 거두고 레지스트리에 올려라')
    else:
        assert '[OWNER' in tools.DENY[loc], (
            f'{loc} 은 비지 않았는데({n:,}행) 까닭이 오너 결정이 아니다 — '
            '쓰지 않는 까닭을 적어라')


# ══════════════════════════════════════════════════════════════════════════════
#  S2 — **쓰지 않던 창고**가 모델에게 닿나
#
#  ★★★ 왜 이 절이 있나 (실측 2026-11-30). 울타리는 **이미 넓었다** —
#    `infomax`·`infomax_API`·`sim_portfolio`·`bbg_data` 는 표 제한이 **없다**. 그런데
#    모델이 「어느 표가 무엇을 드나」를 알 길이 `schema_peek` 뿐이고 `infomax` 에는
#    표가 **1,287개**다 ⇒ 그 목록은 읽을 수 없다. 그래서 등급 커브·OIS·KOFR·종목 축
#    수급·RP·크레딧 발행만기가 **열려 있는데도 한 번도 안 쓰였다.** 막힌 것은 울타리가
#    아니라 **지도**였다. 이 절은 지도가 **닿는지**를 센다 — 「적었다」가 아니라.
# ══════════════════════════════════════════════════════════════════════════════

#   이 판이 연 창고. 값은 그 표가 **여는 물음**이다(S3 의 골든 문항과 짝이다).
OPENED: dict[str, str] = {
    'infomax_API.kofia_siga_matrix': '등급별 크레딧 커브',
    'DB_FI(by ky).시가평가(daily)': '국고 금리의 긴 이력',
    'DB_FI(by ky).크레딧스프레드(daily)': '원천이 적어 주는 섹터 스프레드',
    'infomax_API.irs_infomax': 'IRS 20Y·30Y',
    'infomax.daily_data_pool_v3': 'OIS·KOFR',
    'infomax.국고통_전체_순매수거래량': '종목별 순매수',
    'infomax.국고통_당일대차거래': '대차 거래',
    'infomax.입찰수급_3년': '테너별 입찰 수급',
    'infomax_API.msb_buyback_result': '통안 바이백',
    'infomax_API.check_rp_hist': 'RP',
    'infomax_API.credit_supply_daily': '크레딧 발행·만기',
}


@pytest.mark.parametrize('loc', sorted(OPENED))
def test_the_catalog_the_model_reads_names_every_opened_table(loc):
    """★★★ **「레지스트리에 적었다」와 「모델이 봤다」는 다른 일이다.**

    `sql_read` 의 설명이 모델 맥락에 실리는 유일한 자리다 — 거기 없으면 레지스트리는
    사람만 읽는 문서다. 이 리포는 그 차이를 `trap_lines` 를 만들면서 이미 한 번
    적었고, 이 판에서 **그 자의 상한 12 가 새 덫 넷을 잘라 버릴 뻔했다.**
    """
    desc = tools.CATALOG['sql_read']['desc']
    tbl = loc.split('.', 1)[1]
    assert tbl in desc, f'{loc}({OPENED[loc]})이 카탈로그에 없다 — 모델은 그 표를 모른다'


def test_no_trap_is_cut_off_before_it_reaches_the_model():
    """★★★ 덫을 **적은 수**와 **닿은 수**가 같나.

    `trap_lines` 의 기본 상한이 `12` 였고 레지스트리의 덫이 **아홉**이라 그동안은 전부
    실렸다 — 이 판이 일곱을 더해 열여섯이 됐다. 상한이 남아 있었으면 잘리는 쪽이
    **정확히 새것**이다(뒤에 붙으므로). 조용히 안 가는 결함이라 시험이 없으면 영구다.
    """
    lines = REG.trap_lines()
    assert len(lines.splitlines()) == len(REG.unit_traps()), (
        f'덫 {len(REG.unit_traps())}개 가운데 {len(lines.splitlines())}줄만 모델에게 간다')
    desc = tools.CATALOG['sql_read']['desc']
    for t in REG.unit_traps():
        assert t['what'] in desc, f'덫이 모델 맥락에 없다: {t["what"]}'


def test_every_catalog_entry_carries_meaning_units_and_a_beat():
    """카탈로그 한 줄에 **뜻·박자**가 다 있나. 이름만 적으면 모델이 열을 지어낸다."""
    bad = []
    for line in REG.catalog_lines().splitlines():
        if '[' not in line or ']' not in line:
            bad.append(line[:60] + ' — 박자가 없다')
            continue
        if len(line.split(']', 1)[1].strip()) < 40:
            bad.append(line[:60] + ' — 뜻이 너무 짧다')
    assert not bad, ' · '.join(bad)


def test_freshness_judges_by_the_tables_own_beat_not_a_flat_rule():
    """★★★ 앞 판의 규칙은 **평평했다**(`age==0 current · 1 behind · 그 밖 stale`).

    그러면 ECOS 월간(기대지연 65~120 달력일)이 **멀쩡한데** 모델이 「묵었다」로 읽고,
    반대로 일간 표가 나흘 늦어도 같은 `stale` 하나로 뭉개진다. 5.3 은 그 수를
    **시험에만** 썼고 모델이 보는 쪽은 그대로였다.
    """
    r = tools.freshness()
    assert r['ok'] is True, r['absent']
    rows = {x['table']: x for x in r['data']}
    #   ① 박자를 **모르는 표가 없다** — 있으면 레지스트리에 안 적힌 것이다
    unknown = [k for k, v in rows.items() if v['level'] == 'unknown-cycle']
    assert not unknown, f'박자를 모르는 표: {unknown} — 레지스트리나 noCycle 에 적어라'
    #   ② 판정마다 **기댓값이 같이** 온다(모델이 「왜 묵었나」를 말할 수 있어야 한다)
    for k, v in rows.items():
        if v['level'] in ('no-cycle', 'unknown-cycle'):
            continue
        assert v['expectLag'] is not None, f'{k}: 기대지연이 없다'
        assert v['lagKind'] in ('bd', 'cal', 'event'), f'{k}: {v["lagKind"]}'
    #   ③ 평평한 규칙이면 **1영업일 늦은 사내 종가가 behind** 였다. 제 박자로는 current.
    close = rows.get('sim_portfolio.mkt_irs_close')
    assert close and close['age'] == 1 and close['expectLag'] == 3
    assert close['level'] == 'current', close
    #   ④ 이벤트 표는 낡음을 **주장하지 않는다**
    ev = rows.get('infomax_API.msb_buyback_result')
    assert ev and ev['level'] == 'event', ev
    #   ⑤ 박자가 **없는 것이 맞는** 표는 까닭을 들고 온다
    hol = rows.get('DB_FI(by ky).휴장일')
    assert hol and hol['level'] == 'no-cycle' and hol.get('noCycleWhy'), hol


def test_the_two_tables_we_left_out_say_why(
):
    """⛔ **CD·MMF 는 일부러 안 열었다** — 가리지 않고 적어 둔다.

    둘 다 **2026-11-13 에 멈췄다**(실측 2026-11-30 · 일간 표인데 11영업일) 이고
    [OWNER D2] 「those are bugs」다. 거절문이 **대신 되는 표 넷**을 말해야 모델이
    「그 스키마는 못 본다」가 아니라 「그 표는 아직 아니다」로 읽는다.
    """
    for tbl in ('CD 발행내역(일별)', 'MMF 잔고(일별)'):
        r = tools.sql_read(f'SELECT COUNT(*) n FROM `DB_FI(by ky)`.`{tbl}`')
        assert r['ok'] is False, f'{tbl} 이 열려 있다 — 멈춘 표다'
        why = r['absent'][0]['reason']
        assert '시가평가(daily)' in why, why
