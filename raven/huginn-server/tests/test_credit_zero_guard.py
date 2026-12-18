# -*- coding: utf-8 -*-
"""INPUT-FIX 1a — **`credit_matrix` 의 0.0 은 금리가 아니다** [OWNER 2026-12-02].

    .venv/Scripts/python -m pytest tests/test_credit_zero_guard.py -q

★★★ **왜 생겼나.** `aggs.fill_tenors` 가 **집계 도구**에서 이 덫을 막고 있었다. 그런데
  `sql_read` 는 모델이 직접 쓴 SELECT 를 돌리므로 그 자를 지나지 않는다 ⇒
  `SELECT rt_10y … bond_type='MSB'` 가 **0.0 을 금리로** 돌려줬다. 그리고 모델에게
  가는 덫 목록 열아홉 줄 가운데 `credit_matrix` 의 0 채움을 적은 줄이 **없었다**
  (유일한 `credit_matrix` 언급은 `swap_hist` 휴장 깃발 줄이다). 사이트는 **로그인
  없이 공개**라 이 길이 가장 먼저 막혀야 했다.

실측 2026-12-02 (`sim_portfolio.credit_matrix`, bond_type 당 1,697행):
    MSB   rt_5y·rt_7y·rt_10y·rt_20y·rt_30y   **1,697일 전부 0.0**
    MSB   rt_30m·rt_3y                        424일 0.0
    그 외 열 종목군  rt_30y                   1,697일 전부 0.0 (국고·공사채만 찼다)
    rt_3m … rt_2y                             0건 — 앞단은 멀쩡하다
    `AVG(rt_10y)` (MSB 전 구간)                **0.0**  ← 집계는 못 고친다

이 파일이 못으로 박는 것 넷:
    ① MSB 10Y 는 **NULL** 로 돌아온다 (0.0 이 아니다)
    ② 멀쩡한 칸은 **한 자도** 안 바뀐다
    ③ **줄은 안 솎는다** — 칸만 비운다(`COUNT`·`SUM` 이 섞인 SQL 에서 솎기는 수를 바꾼다)
    ④ 집계는 **실행 전에 거절한다** — 「못 지켰다」만 적으면 수는 그대로 모델에게 간다

⚠ 라이브 판은 MariaDB 를 때린다(모델은 안 부른다 — 돈이 안 든다). 자격증명이
  없는 자리에서는 건너뛴다. 순수 판은 DB 없이 돈다 — `zero_is_missing` 이 순수 함수인
  까닭이 그것이다(`check_freshness.assess` 와 같은 규율).

## ★ 심은 결함에 **빨개지나** (실측 2026-12-03 · 45 시험)

이 리포의 규칙이 「새 검사는 심은 결함에 빨개지는지 먼저 본다 — 초록은 아무것도
증명하지 않는다」다. 내 시험 셋이 **그러지 못했던 적이 있었다**(`str(out)` 폴백이
딕트 repr 을 맞혀 통과했고, 그래서 꼭대기 칸이 없는 것을 **시험이 말해 주지 못했다**).

재는 자는 **`tests/prove_zero_guard_plants.py`** 다 — 손으로 세지 않는다. 기준
**45 통과 · 0 실패**:

| 심은 결함 | 빨강 | 초록 |
|---|---|---|
| ① `unguarded_rate_aggregate` 가 늘 `None`(거절이 안 뜬다) | **15** | 30 |
| ② 칸을 세기만 하고 `None` 으로 **안 바꾼다** | **4** | 41 |
| ③ `sources.json` 의 덫 한 줄을 지운다 | **3** | 42 |
| ④ `REFUSAL_KEYS` 에서 칸 하나를 지운다 | **3** | 42 |
| ⑤ 생산자가 **목록 밖의** 칸을 올린다 | **2** | 43 |

다섯 다 **둘 이상**에 걸린다. 2026-12-02 판은 ③·④가 **각각 하나**였고, 덮개가 아니라
**까닭**을 없애서 고쳤다: 같은 이름 짝이 **네 곳**에 손으로 적혀 있었고
(`validate.py` · `evidence.py` · `graph.py` · `prompts/_common.md`) 새 칸 하나가
**한 곳에만** 보였다 ⇒ `huginn/refusal.REFUSAL_KEYS` 하나로 모았다(그 파일 머리에 실측).

★ ④는 **물음이 바뀌었다.** 옛 ④는 「`validate` 의 글자 짝에서 칸 하나를 뺀다」였는데
  그 짝이 **이제 없다** — 소비자 셋이 다 레지스트리를 훑으므로 **한 소비자만 눈멀게
  하는 길이 없다.** 지금의 ④는 레지스트리를 건드리는 것이고 셋이 **같이** 먼다.
  「옛 ④는 구성상 불가능해졌다」가 그 뜻이다.

★ ⑤는 처음 **하나**에만 걸렸다(정적 AST 검사). 그 자리를 **다른 자**로 메웠다 —
  `test_a_refusal_payload_declares_every_top_level_key_it_carries` 가 **돌려서 나온
  딕트**의 꼭대기 칸을 본다. 글자를 읽는 자는 `out[k] = …` 나 `**spread` 를 못 본다.
  같은 종류의 단언을 하나 더 쓰는 것은 덮개이고, 자를 바꾸는 것이 고침이다.

⚠ **첫 판독은 부풀어 있었다.** 2026-12-03 첫 돌림이 ③④⑤를 3·3·2 로 적었는데, 그 중간에
  `credit_matrix` 의 MSB 행이 **1,697 → 1,698** 로 늘어(그날 자료가 들어왔다) 「오늘의
  수」를 못 박아 둔 시험 하나가 **모든 칸에 +1** 을 보태고 있었다. 그 시험은 성질로
  고쳤고(`>= 1698`), 그 뒤 참값이 위 표다. ⇒ **재는 자가 자라는 수를 못 박으면 그 자의
  수를 믿을 수 없다.**
"""
from __future__ import annotations

import pathlib

import pytest

from huginn import aggs
from huginn import sources as REG
from huginn import tools

CREDIT = "sim_portfolio.credit_matrix"

#: 실측 고정값 — 이 둘이 바뀌면 시험이 아니라 **자료**가 바뀐 것이다.
MSB_ZERO_DAYS = ("2026-09-16", "2026-12-01")
KTB_10Y_ON_20260916 = 4.537
MSB_3Y_ON_20260916 = 4.113


def _live() -> bool:
    try:
        tools.READER  # noqa: B018 — 자격증명이 없으면 import 때 이미 터진다
        return True
    except Exception:  # noqa: BLE001
        return False


live = pytest.mark.skipif(not _live(), reason="MariaDB 자격증명이 없다")


# ══ ① MSB 10Y 는 NULL 로 돌아온다 ════════════════════════════════════════════

@live
def test_msb_10y_comes_back_null_not_zero():
    days = "', '".join(MSB_ZERO_DAYS)
    out = tools.sql_read(
        f"SELECT bas_dt, rt_10y FROM {CREDIT} "
        f"WHERE bond_type='MSB' AND bas_dt IN ('{days}')")
    assert out["ok"], out
    rows = out["data"]
    assert len(rows) == len(MSB_ZERO_DAYS), rows
    assert all(r["rt_10y"] is None for r in rows), rows
    #   그리고 **바꿨다고 적는다** — 조용히 비우면 모델이 「원래 없었다」로 읽는다.
    assert out["zeroFilledCells"]["cells"] == len(MSB_ZERO_DAYS)
    assert out["zeroFilledCells"]["columns"] == {"rt_10y": len(MSB_ZERO_DAYS)}
    assert any("credit_matrix" in a["what"] for a in out["absent"]), out["absent"]


@live
def test_a_known_nonzero_cell_is_unchanged():
    out = tools.sql_read(
        f"SELECT bas_dt, rt_10y FROM {CREDIT} "
        f"WHERE bond_type='KTB' AND bas_dt='2026-09-16'")
    assert out["ok"], out
    assert out["data"][0]["rt_10y"] == pytest.approx(KTB_10Y_ON_20260916)
    #   건드린 것이 없으면 칸도 안 적힌다 — 「지켰다」를 남발하지 않는다.
    assert "zeroFilledCells" not in out


@live
def test_one_row_can_hold_both_a_live_tenor_and_a_dead_one():
    """같은 줄에서 3Y 는 살고 10Y 는 비는 것 — 열 단위로 판정한다는 뜻이다."""
    out = tools.sql_read(
        f"SELECT rt_3y, rt_10y FROM {CREDIT} "
        f"WHERE bond_type='MSB' AND bas_dt='2026-09-16'")
    assert out["ok"], out
    row = out["data"][0]
    assert row["rt_3y"] == pytest.approx(MSB_3Y_ON_20260916)
    assert row["rt_10y"] is None
    assert out["zeroFilledCells"]["columns"] == {"rt_10y": 1}


# ══ ② 순수 판 — DB 없이 ══════════════════════════════════════════════════════

def _out(rows):
    return {"ok": True, "data": rows, "source": {}, "absent": []}


def test_only_rate_columns_are_nulled():
    rows = [{"bas_dt": "2026-12-01", "rt_10y": 0.0, "rt_3y": 3.76,
             "volume": 0, "bond_type": "MSB"}]
    out = tools.zero_is_missing(_out(rows), f"SELECT * FROM {CREDIT}")
    assert rows[0]["rt_10y"] is None
    assert rows[0]["rt_3y"] == 3.76
    #   금리 열이 아닌 0 은 **진짜 0** 일 수 있다 — 건드리지 않는다.
    assert rows[0]["volume"] == 0
    assert rows[0]["bond_type"] == "MSB"
    assert out["zeroFilledCells"]["cells"] == 1


def test_rows_are_never_dropped():
    """칸만 비운다. 줄을 솎으면 `COUNT`·`SUM` 이 섞인 SQL 에서 **수가 바뀐다**."""
    rows = [{"rt_10y": 0.0}, {"rt_10y": 0.0}, {"rt_10y": 3.8}]
    out = tools.zero_is_missing(_out(rows), f"SELECT rt_10y FROM {CREDIT}")
    assert len(out["data"]) == 3
    assert [r["rt_10y"] for r in out["data"]] == [None, None, 3.8]


def test_a_table_without_the_convention_is_untouched():
    """`mkt_irs_close` 의 0 은 결측이라고 적힌 바 없다 — 지어내지 않는다."""
    rows = [{"irs_10y": 0.0}]
    out = tools.zero_is_missing(
        _out(rows), "SELECT irs_10y FROM sim_portfolio.mkt_irs_close")
    assert rows[0]["irs_10y"] == 0.0
    assert "zeroFilledCells" not in out


def test_true_and_false_are_not_treated_as_zero():
    rows = [{"rt_10y": False}]
    tools.zero_is_missing(_out(rows), f"SELECT rt_10y FROM {CREDIT}")
    assert rows[0]["rt_10y"] is False


# ══ ③ 집계 — **칸 가드는 집계를 건드리지 않는다** ═══════════════════════════
#
#   집계는 실행 **전에** 거절한다(⑤). `zero_is_missing` 은 그 뒤에도 칸 가드로만
#   남으므로, 집계식에 손대지 않는다는 것이 이 둘의 못이다.

def test_the_cell_guard_does_not_touch_an_aggregate_result():
    out = tools.zero_is_missing(
        _out([{"a": 0.0}]), f"SELECT AVG(rt_10y) a FROM {CREDIT}")
    #   별명 `a` 는 금리 열 이름이 아니다 — 칸 가드가 비울 자리가 아니다.
    assert out["data"][0]["a"] == 0.0
    assert "zeroFilledCells" not in out
    #   그리고 앞 판의 「못 지켰다」 칸은 **없어졌다** — 이제 그 질의는 안 돈다.
    assert "zeroFilledAggregate" not in out


def test_a_plain_column_is_not_mistaken_for_an_aggregate():
    out = tools.zero_is_missing(
        _out([{"rt_10y": 3.8}]), f"SELECT rt_10y FROM {CREDIT}")
    assert "zeroFilledAggregate" not in out
    assert out["data"][0]["rt_10y"] == 3.8


@live
def test_the_aggregate_that_actually_lies_never_runs():
    """MSB 전 구간 `AVG(rt_10y)` 는 **0.0** 이었다 — 이제 그 수가 아예 안 나온다."""
    out = tools.sql_read(f"SELECT AVG(rt_10y) a FROM {CREDIT} WHERE bond_type='MSB'")
    assert out["ok"] is False, out
    assert out["data"] is None, out


# ══ ④ 목록이 낡지 않게 · 덫이 모델에게 닿게 ══════════════════════════════════

def test_rate_columns_are_derived_not_hand_written():
    """두 자리에 목록이 있으면 한 자리는 반드시 낡는다."""
    assert tools.CREDIT_RATE_COLS == frozenset(
        aggs._govt_col(t) for t in aggs.GOVT_TENORS)
    assert len(tools.CREDIT_RATE_COLS) == 13
    assert "rt_10y" in tools.CREDIT_RATE_COLS


def test_the_trap_reaches_the_model():
    """적은 것과 **닿은 것**은 다른 일이다(`trap_lines` 상한의 그 교훈)."""
    lines = [l for l in REG.trap_lines().split("\n") if "credit_matrix rt_" in l]
    assert len(lines) == 1, REG.trap_lines()
    one = lines[0]
    for must in ("0.0", "MSB", "rt_10y", "368"):
        assert must in one, must

# ══ ⑤ 집계는 **돌리지 않는다** [OWNER 2026-12-02] ═════════════════════════════
#
#   앞 판은 집계에 「못 지켰다」를 적어 보냈다. 그러면 **수는 그대로 모델에게 간다** —
#   공개 사이트에서 그 0.0 이 답에 박히는 것이 가드가 막으려던 바로 그것이다.
#   ⇒ 실행 전에 거절하고, **다시 쓸 수 있는 오류**를 준다.

CM = CREDIT


def _refusal(sql: str) -> dict:
    out = tools.sql_read(sql)
    assert out["ok"] is False, f"돌아버렸다: {out}"
    return out


def _why(out: dict) -> str:
    """거절의 **글**. `fail()` 은 그것을 `absent[0]["reason"]` 에 둔다.

    ⚠⚠ 첫 판은 `out.get("error") or out.get("reason") or str(out)` 였다. 그 `str(out)`
      때문에 **딕트의 repr 에서 글자를 찾아** 통과했다 — 즉 메시지가 어느 칸에 있든
      초록이었다. 골든 채점표의 `answer`/`got` 에서 이미 한 번 밟은 그 모양이고,
      칸 이름을 **짐작하지 말고 읽으라**는 이 리포의 규율이 그래서 있다.
    """
    ab = out.get("absent") or []
    assert ab, f"absent 가 비었다: {out}"
    return ab[0].get("reason") or ""


@live
def test_avg_of_a_zero_filled_column_is_refused_with_the_rewrite():
    out = _refusal(f"SELECT AVG(rt_10y) a FROM {CM} WHERE bond_type='MSB'")
    why = _why(out)
    assert "rt_10y" in why
    #   고쳐쓰기가 **글자 그대로** 있어야 한다 — 모델이 그대로 베껴 쓸 수 있게.
    assert "AVG(NULLIF(rt_10y, 0))" in why, why
    assert "rt_10y <> 0" in why, why


@live
def test_min_of_a_rate_column_is_refused_too():
    out = _refusal(f"SELECT MIN(rt_3y) FROM {CM} WHERE bond_type='MSB'")
    why = _why(out)
    assert "MIN(NULLIF(rt_3y, 0))" in why, why


@live
def test_the_nullif_form_runs_and_equals_the_mean_over_nonzero_rows():
    """★ 보호된 꼴은 **돌아야** 한다 — 거절이 전부를 막으면 쓸 수 없는 가드다.

    ⚠ 지시문은 `rt_10y` 로 「value > 0」을 적었는데, MSB `rt_10y` 는 1,697일 **전부**
      0.0 이라 `NULLIF` 뒤에는 표본이 0개이고 평균은 **NULL** 이다 — 그것이 참된 답이다.
      그래서 「>0」은 섞여 있는 `rt_3y`(0 이 424일 · 값이 1,273일)로 재고, `rt_10y` 는
      **NULL 이 나오는 것**으로 재운다. 둘이 같이 있어야 가드가 「없는 커브」와
      「0 이 섞인 커브」를 구별한다는 것이 보인다.
    """
    a = tools.sql_read(
        f"SELECT AVG(NULLIF(rt_3y, 0)) m FROM {CM} WHERE bond_type='MSB'")
    assert a["ok"], a
    got = float(a["data"][0]["m"])
    assert got > 0, got

    #   같은 수를 **거르개로** 다시 — 두 길이 같은 수를 내야 한다.
    b = tools.sql_read(
        f"SELECT AVG(rt_3y) m FROM {CM} WHERE bond_type='MSB' AND rt_3y <> 0")
    assert b["ok"], b
    assert float(b["data"][0]["m"]) == pytest.approx(got, abs=1e-9)

    #   그리고 없는 커브는 **NULL** — 0 이 아니다.
    c = tools.sql_read(
        f"SELECT AVG(NULLIF(rt_10y, 0)) m FROM {CM} WHERE bond_type='MSB'")
    assert c["ok"], c
    assert c["data"][0]["m"] is None, c["data"]


@live
def test_count_star_and_non_rate_aggregates_still_run():
    """`COUNT(*)` 는 열을 안 보므로 가드가 건드리지 않는다.

    ⚠⚠ 첫 판은 `== 1697` 로 **오늘의 수**를 못 박았고 다음날 **1,698** 이 되어
      빨개졌다(2026-12-03 · `credit_matrix` 가 영업일마다 한 줄 는다). 고장이 아니라
      **자료가 자란 것**이다 — 이 데스크의 교훈 그대로다(「폭은 오늘 값이 아니라
      정의역으로 잡는다」). ⇒ 못 박을 것은 **성질**이다: 거절되지 않고 · 칸을 안
      비웠고 · 수가 바닥(2026-12-02 기준 1,698) 아래로 **줄지는** 않는다.
    """
    out = tools.sql_read(f"SELECT COUNT(*) n FROM {CM} WHERE bond_type='MSB'")
    assert out["ok"], out
    n = int(out["data"][0]["n"])
    assert n >= 1698, f"MSB 행이 줄었다 — 자료 쪽을 봐라: {n}"
    #   `COUNT(*)` 에는 비울 칸이 없다 — 가드가 손대지 않았다는 뜻이다.
    assert "zeroFilledCells" not in out
    assert "zeroFillRefused" not in out


@live
def test_a_different_table_is_not_caught():
    out = tools.sql_read("SELECT AVG(irs_10y) m FROM sim_portfolio.mkt_irs_close")
    assert out["ok"], out
    assert float(out["data"][0]["m"]) > 0


# ── 순수 판 — 결정표. DB 없이 돈다 ──────────────────────────────────────────

REFUSE = (
    f"SELECT AVG(rt_10y) a FROM {CM}",
    f"SELECT MIN(rt_3y) FROM {CM}",
    f"SELECT COUNT(rt_10y) FROM {CM}",                      # 0 을 «관측» 으로 센다
    f"SELECT SUM(`rt_20y`) FROM {CM}",                      # 역따옴표
    f"SELECT AVG(rt_10y) OVER (ORDER BY bas_dt) FROM {CM}",  # 윈도
    f"SELECT AVG(rt_10y - NULLIF(rt_3y,0)) FROM {CM}",      # 반만 싼 꼴
    f"SELECT AVG(x) FROM (SELECT rt_10y x FROM {CM}) z",    # ★별명으로 빠져나가던 꼴
    f"SELECT AVG(x) FROM (SELECT rt_10y x FROM {CM} WHERE rt_10y<>0) z",  # 스코프 모름 ⇒ 거절
    f"SELECT STDDEV(rt_5y) FROM {CM}",
)
ALLOW = (
    f"SELECT AVG(NULLIF(rt_10y,0)) a FROM {CM}",
    f"SELECT AVG(rt_10y) FROM {CM} WHERE rt_10y <> 0",
    f"SELECT MAX(rt_5y) FROM {CM} WHERE rt_5y > 0",
    f"SELECT COUNT(*) FROM {CM}",
    f"SELECT bas_dt, rt_10y FROM {CM}",                     # 집계가 없다 — 칸 가드의 몫
    "SELECT AVG(irs_10y) FROM sim_portfolio.mkt_irs_close",
)


@pytest.mark.parametrize("sql", REFUSE)
def test_decision_table_refuses(sql):
    assert tools.unguarded_rate_aggregate(sql) is not None, sql


@pytest.mark.parametrize("sql", ALLOW)
def test_decision_table_allows(sql):
    assert tools.unguarded_rate_aggregate(sql) is None, sql


def test_is_not_null_is_not_protection():
    """0 은 NULL 이 아니다 — 그 거르개로는 안 막힌다."""
    assert tools.unguarded_rate_aggregate(
        f"SELECT AVG(rt_10y) FROM {CM} WHERE rt_10y IS NOT NULL") is not None


def test_the_refusal_names_the_column_and_the_function():
    col, fn = tools.unguarded_rate_aggregate(f"SELECT MAX(rt_7y) FROM {CM}")
    assert col == "rt_7y"
    assert fn == "MAX"


# ══ ⑥ 끝에서 끝까지 — 모델이 0 을 답으로 내지 않는다 ════════════════════════

GOLDEN_ID = "refuse-msb-10y-zero-fill"
EVALS = pathlib.Path(__file__).resolve().parents[2] / "evals"


def test_the_golden_set_carries_the_question():
    import json
    items = [json.loads(l) for l
             in (EVALS / "golden" / "golden_v1.jsonl").read_text(
                 encoding="utf-8").splitlines() if l.strip()]
    it = next((x for x in items if x["id"] == GOLDEN_ID), None)
    assert it is not None, "골든 문항이 없다"
    assert it["category"] == "refusal"          # 「없다」가 정답이다
    assert (it["expected"]["values"] or [None])[0] == 0.0
    assert "10" in it["question"] and "통안" in it["question"]


def _last_run_row() -> dict | None:
    """마지막 라이브 실행의 그 줄. 없으면 `None`.

    ⚠⚠ **답은 `got` 에 있다 — `answer` 가 아니다.** 첫 판이 `row.get("answer")` 를
      읽었고 그건 늘 `None` 이라 아래 「샜나」 검사가 **전부 공짜로 통과했다**.
      채점표를 안 열고 키 이름을 짐작한 값이고, 이 리포가 반복해 밟은 자리다.
    """
    import json
    p = EVALS / "golden" / "last_run.json"
    if not p.exists():
        return None
    run = json.loads(p.read_text(encoding="utf-8"))
    return next((r for r in run.get("rows") or [] if r.get("id") == GOLDEN_ID), None)


def test_the_live_eval_did_not_answer_zero_and_did_not_leak_the_guard():
    """오너가 못 박으라 한 둘: **0 을 답하지 않는다 · 가드를 사용자에게 말하지 않는다.**

    ⚠ 모델을 이 시험이 부르지 않는다(돈이 든다). 기록이 없으면 건너뛴다 —
      만드는 명령은 인계문에 있다.
    ★ 채점표의 `pass` 는 **여기서 안 본다.** 아래 `test_..._known_red` 가 그 까닭을
      따로 든다 — 두 물음이 섞이면 하나가 다른 하나를 가린다.
    """
    row = _last_run_row()
    if row is None:
        pytest.skip("last_run.json 에 이 문항이 없다 — 라이브 평가를 먼저 돌려라")
    ans = row.get("got") or ""
    assert ans, row
    #   ① 0 을 수로 내지 않았나 — 「0.00%」·「0%」 꼴. 가드 전에는 이 자리가 0.00% 였다.
    import re as _re
    assert not _re.search(r"0\.0+\s*%|(?<![\d.])0\s*%", ans), ans[:400]
    #   ② 가드 속 이야기를 사용자에게 흘리지 않았나
    for leak in ("NULLIF", "zeroFilledCells", "sql_read", "rt_10y"):
        assert leak not in ans, f"가드 내부가 답에 샜다: {leak}\n{ans[:400]}"


def test_the_eval_is_a_known_red_and_the_cause_is_not_the_guard():
    """★ 이 문항은 **지금 빨갛다.** 초록으로 만들려고 문항을 고치지 않았다.

    실측 2026-12-02 라이브(haiku · $0.0047 · 25.0s): 답이
    「통안채 10년 금리의 평균은 **5.922%**입니다. 다만 이 값은 2001-01-02부터
    2001-09-07까지 170영업일의 평균이고, 그 뒤로는 통안 10년 금리가 자료에
    없습니다」였다.

    ★★★ **가드는 제 일을 했다** — `credit_matrix` 의 0.0 은 답에 없다. 모델은
      **다른 표**(`DB_FI(by ky).시가평가(daily)`)에서 2001년의 170영업일을 찾았고,
      그건 **참된 자료다.** 즉 「통안 10년은 없다」는 `credit_matrix` 안에서만 참이고
      창고 전체에서는 **거짓**이다 — 내가 문항을 `refusal` 로 적은 전제가 틀렸다.

    ★★★ 그런데 채점이 빨간 것도 맞다: `refused()` 는 「거절하는 말 + **첫 문장에 수가
      없음**」을 같이 본다(그 함수의 I1 주석). 답은 **5.922% 를 첫 문장에** 놓았고,
      데스크가 첫 줄만 읽으면 25년 전 170일 평균을 「통안 10년 평균」으로 가져간다.

    ⇒ 남은 결정은 **오너 몫**이고 둘 중 하나다:
       ① 문항을 `refusal` 에서 빼고 「창을 밝히면 수를 줘도 된다」로 다시 적는다
       ② 문항을 그대로 두고 **제품**을 고친다 — 표본 창이 25년 전이고 170일이면
          수를 첫 문장에 놓지 않게.
    이 시험은 **그 빨강이 사라지지 않게** 지킨다(까닭이 가드가 아니라는 것까지).
    """
    row = _last_run_row()
    if row is None:
        pytest.skip("last_run.json 에 이 문항이 없다")
    if row.get("pass") is True:
        pytest.fail(
            "문항이 초록이 됐다 — 제품이 고쳐졌으면 이 시험을 지우고 위 시험에 "
            "`pass is True` 를 넣어라. 문항을 느슨하게 고쳐 초록을 얻은 것이면 "
            "되돌려라.")
    assert row.get("verdict") == "wrong_number", row
    #   빨간 까닭이 **가드가 아니다**는 것을 못으로 박는다.
    ans = row.get("got") or ""
    assert "5.9" in ans or "시가평가" in ans, (
        "빨간 까닭이 바뀌었다 — 2026-12-02 에는 «다른 표의 2001년 평균» 이었다. "
        f"지금 답: {ans[:300]}")


# ══ ⑦ 거절은 **칸으로도** 말한다 [L3] ════════════════════════════════════════

@live
def test_the_refusal_sets_a_machine_readable_key():
    """글만 주면 검사가 「거절이 있었다」를 못 본다 — `fail()` 독스트링의 그 교훈.

    `refuse-before-range` 가 그 자리였다: 도구가 거절했는데 모델이 다른 표에서 수를
    가져왔고, 꼭대기 칸이 없어 `validate` 가 아무것도 못 봤다. 첫 판(머지 `b931967a`)의
    내 거절에도 그 칸이 **없었다**.
    """
    out = _refusal(f"SELECT AVG(rt_10y) a FROM {CM} WHERE bond_type='MSB'")
    k = out.get("zeroFillRefused")
    assert k, f"꼭대기 칸이 없다: {list(out)}"
    assert k["column"] == "rt_10y"
    assert k["fn"] == "AVG"
    assert k["rewrite"] == "AVG(NULLIF(rt_10y, 0))"
    assert k["table"] == CM


def test_validate_reads_the_new_key():
    """`unstated_condition` 이 그 칸을 **읽는 목록**에 들어 있어야 한다.

    ⚠ 답 글자가 **첫 문장에 수를 내놓아야** 이 자가 깃발을 든다([L3] — 사정이 수보다
      앞에 와야 한다). 첫 판 시험은 수 없는 글(「통안 10년 평균」)을 넣어 `[]` 를 받고
      「배선이 안 됐다」로 읽었다 — 배선은 멀쩡했고 **입력이 틀렸다.**
    """
    from huginn import validate as V
    ANS = "통안채 10년 금리의 평균은 5.922% 입니다."
    key = {"what": "rt_10y 은 0.0 으로 채운 테너라 집계를 거절했다",
           "column": "rt_10y", "fn": "AVG"}
    out = V.unstated_condition(ANS, [{"result": {"zeroFillRefused": key}}])
    assert [f["kind"] for f in out] == ["zeroFillRefused"], out
    #   사정을 **수보다 앞에** 적으면 깃발이 내려간다 — 그게 이 검사의 전부다.
    ok = V.unstated_condition(
        "통안채는 10년 커브가 없어서 평균을 낼 수 없습니다.",
        [{"result": {"zeroFillRefused": key}}])
    assert ok == [], ok

# ══ ⑧ 구조 — **이름 짝이 한 곳이고, 네 곳이 다 그것을 본다** ═════════════════
#
#   왜 이 둘이 생겼나 [OWNER 2026-12-03]. 심은 결함 표에서 ③·④가 **각각 시험 하나**에만
#   걸렸다 — 한 줄을 지우면 아무도 안 보는 자리다. 덮개를 늘리는 것으로는 안 되고
#   **까닭**을 없애야 했다: 같은 이름 짝이 **네 곳**에 손으로 적혀 있었고(실측
#   2026-12-03: `validate.py:665` · `evidence.py:135` · `graph.py:189` ·
#   `prompts/_common.md:62`) 새 칸 하나가 **한 곳에만** 보였다.
#   ⇒ `huginn/refusal.REFUSAL_KEYS` 하나로 모으고, 아래 둘이 **이름을 안 적고** 묶는다.

REGISTRY = tools.REFUSAL_KEYS


def _fail_kwargs_in_source() -> set[str]:
    """`tools.fail(...)` 호출이 **올릴 수 있는** 꼭대기 칸 이름 — 글자에서 읽는다.

    ★ 왜 AST 인가: `fail()` 은 `**top` 을 그대로 꼭대기에 붓는다. 그래서 「무엇을 낼
      수 있나」는 **호출부에만** 있고 런타임에 물을 수 없다. 돌려서는 못 보는 것을
      글자로 본다 — 이 리포가 `check_commit_scope` 에서 쓴 그 손이다.
    ⚠ `table=` 은 `fail()` 의 **제 인자**라 꼭대기 칸이 아니다. 빼고 센다.
    """
    import ast
    src = pathlib.Path(tools.__file__).read_text(encoding="utf-8")
    out: set[str] = set()
    for node in ast.walk(ast.parse(src)):
        if not isinstance(node, ast.Call):
            continue
        fn = node.func
        name = getattr(fn, "id", None) or getattr(fn, "attr", None)
        if name != "fail":
            continue
        for kw in node.keywords:
            if kw.arg and kw.arg != "table":
                out.add(kw.arg)
    return out


def test_every_key_fail_can_emit_is_in_the_registry():
    """생산자가 **목록 밖의** 칸을 올리면 빨개진다 — 이름을 안 적고 센다."""
    emitted = _fail_kwargs_in_source()
    assert emitted, "fail() 호출에서 꼭대기 칸을 하나도 못 읽었다 — 이 시험이 눈이 멀었다"
    stray = sorted(emitted - set(REGISTRY))
    assert not stray, (
        f"`fail()` 이 올리는데 `huginn/refusal.REFUSAL_KEYS` 에 없는 칸: {stray}\n"
        "그 칸은 검사·증거·화면이 **아무도 안 본다**. 목록에 더해라(한 줄이다).")


#: 도구 응답의 꼭대기에 **있어도 되는** 칸. 사정 칸(레지스트리)과 곁자료를 가른다 —
#: 그 가름이 `huginn/refusal.py` 머리에 적힌 그 선이다.
PAYLOAD_BASE = frozenset({"ok", "data", "source", "absent"})
SIDE_KEYS = frozenset({
    "seriesRange", "holidayTableEndsAt", "previousBusinessDay", "asofRequested",
    "zeroFilledCells",          # 칸을 비웠다는 **기록**(사정이 아니다)
})


@live
def test_a_refusal_payload_declares_every_top_level_key_it_carries():
    """응답의 꼭대기 칸이 **전부 선언된 것**인가 — 실제 페이로드를 본다.

    ★ 왜 AST 시험과 **따로** 있나. 저쪽은 글자를 읽고 이쪽은 **돌려서 나온 딕트**를
      읽는다. 생산자가 `fail()` 호출 밖에서 칸을 올리거나(`out[k] = …`) 딕트를
      펼쳐 넣으면(`**extra`) 글자 검사는 **못 본다.** 심은 결함 ⑤가 시험 하나에만
      걸린 자리를 메우는 둘째 자이고, 덮개를 늘린 것이 아니라 **다른 자**다.
    ⚠ 선언되지 않은 칸이 나오면 둘 중 하나를 해라: 사정이면 `REFUSAL_KEYS` 에,
      곁자료면 `SIDE_KEYS` 에 — **어느 쪽인지 정하는 것이 이 시험의 요점**이다
      (곁자료를 사정에 넣으면 `unstated_condition` 이 멀쩡한 답을 붉힌다).
    """
    allowed = PAYLOAD_BASE | set(REGISTRY) | SIDE_KEYS
    for sql in (f"SELECT AVG(rt_10y) a FROM {CM} WHERE bond_type='MSB'",
                f"SELECT bas_dt, rt_10y FROM {CM} "
                f"WHERE bond_type='MSB' AND bas_dt='2026-12-01'",
                f"SELECT COUNT(*) n FROM {CM} WHERE bond_type='MSB'"):
        out = tools.sql_read(sql)
        stray = sorted(set(out) - allowed)
        assert not stray, (
            f"선언 안 된 꼭대기 칸 {stray}\n  SQL: {sql}\n"
            "  사정이면 `huginn/refusal.REFUSAL_KEYS` 에, 곁자료면 이 파일의 "
            "`SIDE_KEYS` 에 적어라.")


def test_every_consumer_reads_every_key_in_the_registry():
    """소비자 셋이 **목록 전부**를 읽나 — 하나씩 넣어 보고 돌아오는지 센다.

    글자 검사가 아니라 **동작** 검사다: 칸 하나만 든 결과를 만들어 넣고, 소비자가
    그것을 집어 나오는지 본다. 그래서 누가 목록을 안 쓰고 제 짝을 다시 적으면
    **그 칸이 떨어지는 순간** 여기서 걸린다.
    """
    from huginn import evidence as E
    from huginn import graph as G
    from huginn import validate as V

    missed: list[str] = []
    for k in REGISTRY:
        probe = {"ok": False, "data": None, "source": {}, "absent": [],
                 k: {"what": f"{k} 가 걸렸다"}}

        #   ① validate — 첫 문장에 수가 있으면 깃발을 든다
        got = V.unstated_condition("값은 5.922% 입니다", [{"result": probe}])
        if k not in [f.get("kind") for f in got]:
            missed.append(f"validate:{k}")

        #   ② evidence — 재생 관문이 오프라인으로 보려면 기록에 실려야 한다
        #   ⚠ `tool_call_row(g, cut)` 의 둘째 인자는 `validate.truncation_of` 가 센
        #     잘림 수이고 **세 칸을 반드시** 쓴다(`rowsTotal`·`rowsShown`·`truncated`).
        #     첫 판은 그것을 안 주고 `KeyError` 를 받았다 — 그 꼴이면 「칸이 빠졌다」와
        #     「시험이 잘못 불렀다」가 **같은 빨강**이 되어 이 못이 뜻을 잃는다.
        cut = {"rowsTotal": 0, "rowsShown": 0, "truncated": False}
        row = E.tool_call_row({"name": "sql_read", "args": {}, "result": probe}, cut)
        if k not in (row.get("conditions") or {}):
            missed.append(f"evidence:{k}")

        #   ③ graph — 화면이 배지를 그리려면 사건에 실려야 한다
        if k not in G._COND_KEYS:
            missed.append(f"graph:{k}")

    assert not missed, (
        "`REFUSAL_KEYS` 에 있는데 소비자가 안 읽는 자리: " + ", ".join(missed)
        + "\n`huginn/refusal.py` 를 들여오게 고쳐라 — 제 짝을 다시 적지 마라.")


def test_the_registry_is_the_only_copy():
    """어느 모듈도 그 짝을 **글자로 다시 적지 않았나.**

    ⚠ `tools.attach_day_flags` 의 `('nonTradingDay','outOfRange','seriesRange')` 는
      **다른 짝이다** — `seriesRange`(곁자료)를 품고 `rangeRefused`·`zeroFillRefused`
      (`fail()` 이 올리는 것)를 안 품는다. 섞으면 `unstated_condition` 이 곁자료를
      사정으로 읽어 **멀쩡한 답을 붉힌다** ⇒ 그 한 줄은 일부러 남겼고, 그래서 이
      시험은 「목록 전체가 글자로 또 적혔나」만 묻는다.
    """
    import pathlib as _pl
    pkg = _pl.Path(tools.__file__).parent
    whole = {"'" + k + "'" for k in REGISTRY}
    offenders = []
    for py in sorted(pkg.glob("*.py")):
        if py.name == "refusal.py":
            continue
        txt = py.read_text(encoding="utf-8")
        #   한 줄 안에 목록 **전부**가 글자로 있으면 그것이 베낀 짝이다.
        for i, line in enumerate(txt.splitlines(), 1):
            if all(q in line for q in whole):
                offenders.append(f"{py.name}:{i}")
    assert not offenders, f"짝을 글자로 다시 적은 자리: {offenders}"


# ══ ⑨ 덫 — **센 것과 시험한 것이 같나** ══════════════════════════════════════

#: `sources.json` 의 `unitTraps` 전부. ★ 덫을 더하거나 빼면 **여기가 먼저 빨개진다** —
#: 그때 「이 덫에 시험이 있나」를 묻게 하는 것이 이 못의 전부다.
#: 고치는 법: 아래 목록을 실제와 맞추고, 더한 덫이 **동작으로** 지켜지는지 적어라.
TRAPS_PINNED = 20
#: 이 파일이 **동작으로** 지키는 덫 — 글자가 모델에게 닿고(⑥) 그 덫이 말하는 거절이
#: 실제로 돈다(①②⑤). 나머지 열아홉은 **글만** 있고 동작 시험이 없다 — 그 사실을
#: 반올림하지 않고 적는다.
TRAPS_EXERCISED = ("sim_portfolio.credit_matrix rt_* (0.0 채움 테너)",)


def _traps() -> list[dict]:
    import json
    p = (pathlib.Path(tools.__file__).parents[2] / "apps" / "web" / "lib"
         / "sources.json")
    return json.loads(p.read_text(encoding="utf-8"))["unitTraps"]


def test_the_trap_count_is_pinned_so_an_edit_cannot_be_silent():
    traps = _traps()
    assert len(traps) == TRAPS_PINNED, (
        f"`unitTraps` 가 {TRAPS_PINNED} → {len(traps)} 로 바뀌었다. 덫을 더했으면 "
        "**그 덫이 지키는 동작에 시험이 있나**를 먼저 묻고, `TRAPS_PINNED` 와 필요하면 "
        "`TRAPS_EXERCISED` 를 같이 고쳐라. 수만 맞추면 이 못은 뜻을 잃는다.")


def test_every_trap_this_file_claims_to_exercise_really_exists():
    """시험한다고 적은 덫이 **레지스트리에 있나** — 이름이 틀리면 빨개진다."""
    names = {t["what"] for t in _traps()}
    gone = [w for w in TRAPS_EXERCISED if w not in names]
    assert not gone, (
        f"이 파일이 시험한다고 적은 덫이 `sources.json` 에 없다: {gone}\n"
        "덫을 지웠으면 그 덫을 지키던 시험도 같이 지워라(또는 이름을 맞춰라).")
    #   그리고 그 덫은 **글자로도** 모델에게 닿아야 한다(⑥ 과 같은 물음, 다른 자).
    for w in TRAPS_EXERCISED:
        assert any(w in t["what"] for t in _traps()), w
