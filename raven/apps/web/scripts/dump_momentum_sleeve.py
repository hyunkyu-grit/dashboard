"""매크로 모멘텀 슬리브 — 오늘 칠 주문 · 신호 · 성과 → `public/data/momentum_sleeve.json`.

    python scripts/dump_momentum_sleeve.py            # 찍어만 본다
    python scripts/dump_momentum_sleeve.py --write    # 파일을 쓴다

── 왜 «덤프» 인가 (2026-11-10) ───────────────────────────────────────────────
[OWNER 2026-11-10] 모멘텀·MR·시뮬레이션 셋을 v2 명세를 보고 판단하라고 했고, 실측 결과
이 화면은 **사용자 노브가 0 개**다 — v2 `src/momentum/MomentumPage.tsx` 가 「숫자는 전부
서버가 끝낸다」라 적어 뒀고, 엔드포인트도 `GET /api/momentum/sleeve` **하나**다.
⇒ 파라미터 공간이 닫혀 있으므로 **덤프 시각에 한 번 받아 두면 된다.** 라이브 프록시가
  필요한 것은 노브가 열린 화면(MR 전략실)과 입력을 보내는 화면(시뮬레이션)뿐이다.
  `dump_risk.py`·`dump_risk_factor.py` 가 `:8200` 을 같은 길로 읽는다.

── ⚠ 저쪽이 «굽는다» ─────────────────────────────────────────────────────────
처음 부르면 `{"building": true, "available": false, "why": "… 44초쯤 걸려요"}` 를 준다.
그걸 그대로 쓰면 **빈 덤프**가 되고 화면은 「자료 없음」으로 선다 — 그건 거짓이다.
⇒ 구워질 때까지 **기다린다**(위 `BAKE_*`). 그래도 안 되면 **쓰지 않고 rc 1 로 죽는다** —
  멀쩡한 덤프를 빈 것으로 덮지 않는다.

── 단위 ──────────────────────────────────────────────────────────────────────
저쪽은 **원**으로 준다(`face` 143,160,270 = 1.43억). 화면은 셈하지 않으므로 **여기서**
억원으로 바꾼다. DV01·PV01 은 **원/bp** 그대로 둔다 — 억원으로 바꾸면 0.0004 가 되어
읽을 수 없고, 데스크가 「DV01 4만원」으로 읽는 수다.

── ★ 부호 규약 — 이 자리에서 틀리면 화면이 거꾸로 말한다 ──────────────────────
v2 `backend/app/sleeve.py` 의 계열은 **−bp** 로 저장돼 `signal: +1` 이 **리시브**다.
그래서 「금리가 오른다/내린다」로 읽을 때는 **`rate`(= −signal)** 를 봐야 한다 —
저쪽이 두 수를 **둘 다** 실어 보내므로 우리가 뒤집지 않는다. 뒤집는 셈을 여기 넣으면
저쪽 규약이 바뀌는 날 두 자리가 갈린다.
"""

from __future__ import annotations
import os

import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
OUT = WEB / "public" / "data" / "momentum_sleeve.json"

#   [D2] 거시 다리의 신선도는 **레지스트리**가 말한다 — 이 파일이 날짜를 적지 않는다.
sys.path.insert(0, str(HERE.parents[2] / "tools"))
import check_freshness as FRESH  # noqa: E402

BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/"
PATH = "momentum/sleeve"

#: 굽는 시간 — 저쪽이 「44초쯤」이라 적는다. 넉넉히 두고, 넘으면 **쓰지 않는다**.
BAKE_TRIES = 24
BAKE_WAIT = 5.0

#: 원 → 억원.
EOK = 100_000_000.0


def get(path: str) -> dict:
    url = BASE + path
    try:
        with urllib.request.urlopen(url, timeout=120) as r:
            raw = r.read()
    except (urllib.error.URLError, TimeoutError) as exc:
        raise SystemExit(f"⛔ 레거시에 닿지 못했다: {url}\n   {exc}") from exc
    return json.loads(raw.decode("utf-8"))


def fetch_baked() -> dict:
    """구워질 때까지 기다린다. 못 구우면 **죽는다** — 빈 덤프를 쓰지 않는다."""
    for i in range(1, BAKE_TRIES + 1):
        d = get(PATH)
        if not d.get("building"):
            if i > 1:
                print(f"  구워짐 (시도 {i} · {(i - 1) * BAKE_WAIT:.0f}초 기다림)")
            return d
        if i == 1:
            print(f"  굽는 중 — {d.get('why', '')}")
        time.sleep(BAKE_WAIT)
    raise SystemExit(
        f"⛔ {BAKE_TRIES * BAKE_WAIT:.0f}초를 기다려도 안 구워졌다. **쓰지 않는다** — "
        f"멀쩡한 덤프를 빈 것으로 덮지 않는다."
    )


def eok(x: object) -> float | None:
    """원 → 억원. `None` 은 `None` 으로 둔다 — 0 으로 메우면 「없다」가 「0 이다」가 된다."""
    if x is None:
        return None
    try:
        return round(float(x) / EOK, 2)
    except (TypeError, ValueError):
        return None


def num(x: object, digits: int = 2) -> float | None:
    if x is None:
        return None
    try:
        return round(float(x), digits)
    except (TypeError, ValueError):
        return None


def build() -> dict:
    d = fetch_baked()
    if not d.get("available"):
        #   「안 구워졌다」와 「없다」는 다른 사실이다. 여기는 **없다** 쪽이고, 까닭을
        #   지어내지 않고 저쪽이 준 말을 그대로 싣는다.
        raise SystemExit(f"⛔ 저쪽이 자료가 없다고 한다: {d.get('why') or '(까닭 없음)'}")

    today = dt.date.today().isoformat()
    asof = str(d.get("asof") or "")

    legs = [
        {
            "tenor": r.get("tenor"),
            #   DV01·PV01 은 **원/bp** 그대로. 데스크가 그 눈금으로 읽는다.
            "dv01": num(r.get("dv01"), 0),
            "pv01": num(r.get("pv01"), 0),
            "side": r.get("side"),
            #   아래는 전부 **억원**.
            "face": eok(r.get("face")),
            "faceAfter": eok(r.get("faceAfter")),
            "signedFace": eok(r.get("signedFace")),
            "prevSigned": eok(r.get("prevSigned")),
            "delta": eok(r.get("delta")),
            "band": eok(r.get("band")),
            "order": eok(r.get("order")),
            "heldAfter": eok(r.get("heldAfter")),
            "trade": bool(r.get("trade")),
        }
        for r in d.get("legs", [])
    ]

    sig = d.get("signals") or {}
    #   ★★★ [D2 · 2026-11-25] **거시 다리가 동결인 동안 «오늘의» 혼합 신호를 내지 않는다.**
    #     `krw-macro-vintage` 는 2026-09-08 에 사전등록으로 동결됐고(`FROZEN_AT.txt`)
    #     그 입력 CSV 가 그날 멈췄다. 그런데 `macroSign` 은 오늘 값처럼 넘어오므로
    #     화면이 추세와 더해 50/50 을 **스스로 지을 수 있다** ⇒ 그 길을 여기서 닫는다.
    #
    #   ⚠⚠ **그 금지의 범위를 내가 한 판 넓게 잡았다 — 두 번 틀렸다.**
    #     ① 먼저 「저쪽이 성적표에서 다리 셋을 다 자른다」고 적었다. `sleeve.py` 머리말을
    #        믿고 자료를 안 봤다. 실측하니 `perf.rows` 에 셋이 다 살아 있었다.
    #     ② 그래서 `blend` 줄을 **뺐다.** 그것도 틀렸다 [OWNER 2026-11-25 정정] —
    #        그 표는 창이 2017-01-09 ~ **2026-09-08** 로 동결일에서 끝나는 **표본내**
    #        성적이고, 그 수(0.847 · 0.925 · **1.000**)는 `PREREG.md` 가 **등록한 수**다.
    #        가리는 것이 오히려 사전등록을 숨기는 쪽이고, [OWNER 2026-11-20] 으로
    #        슬리브 표본내 성적은 화면에 **남는다**.
    #     ⇒ ★★★ **「동결 뒤의 살아 있는 수」와 「동결일에 끝난 표본내 수」는 다른 것이다.**
    #       금지는 전자에만 걸린다. 날짜 축을 안 보고 이름(`blend`)만 보면 둘을 섞는다.
    #
    #   ⇒ 이 덤프가 닫는 자리는 **하나**다: `signals.blend = null` + 까닭.
    #     성적표(`perf.rows`)는 **안 건드린다** — 대신 `perf.asOf`·`perf.inSample` 을
    #     실어 화면이 「이건 표본내다」를 적을 수 있게 한다.
    #     ⚠ 거시 부호를 **지우지는 않는다** — 「0」과 「모른다」를 섞지 않는 규율 때문이고,
    #       대신 `macroAsOf`(내용 최신일)와 `macroLevel` 을 붙여 화면이 가릴 수 있게 한다.
    #   ★ 휴장일을 **같은 자리에서** 받는다 — 두 자리에서 세면 한 자리가 갈린다
    #     (실측 2026-11-25: CLI 53영업일 · 덤프 57영업일. 판정은 같았지만 수가 달랐다).
    macro = FRESH.assess("macro-themes", FRESH.probe("macro-themes"),
                         dt.date.today(), FRESH.holidays())
    #   사전등록의 **최단 판정일**: 채점 개시 2026-09-09 부터 750영업일.
    #   ⚠ 주말만 뺀 수다 — 3년 뒤의 휴장일은 아무 표도 안 들고 있어서 못 뺀다
    #     ⇒ 실제 판정일은 **이보다 늦다**(한국 공휴일 연 10여 일 × 3년).
    VERDICT_MIN = "2029-07-25"
    signals = {
        "available": bool(sig.get("available")),
        "signal": sig.get("signal"),
        "lookbacks": sig.get("lookbacks") or [],
        "macroSign": num(sig.get("macroSign"), 3),
        "macroRate": num(sig.get("macroRate"), 3),
        #   거시 다리의 **내용** 기준일. 파일시각이 아니다(`tools/check_freshness.py`).
        "macroAsOf": macro["content"],
        "macroLevel": macro["level"],
        "macroFrozen": macro["status"] == "frozen",
        "macroWhy": macro["accept"],
        #   최단 판정일 — 그때까지 **평가창의 채점된 손익**을 보는 것이 위반이다.
        #   ⚠ 앞 판은 여기 「거시 다리는 **보는 것도** 위반」이라 적어 뒀는데, 개정 1 이
        #     그 줄을 갈랐다: **부호·포지션·주문은 보이고 채점된 손익만 가린다**
        #     (`sauron-v2/docs/AMEND_sleeve_5050_2026-11-30.md` §1(3)).
        #     ⇒ 「열람 금지」가 막으려던 것은 성적을 보고 규칙을 만지는 것이고, 계기가
        #       제 박자로 도는 것이 아니었다.
        "macroVerdictFrom": VERDICT_MIN,
        #   ★★★ **오늘의 혼합 신호** — 개정 §1(3) 이 「보여 준다」로 올린 자리다.
        #     거시 입력이 **그날 서 있을 때만** 싣는다. 안 서 있으면 수를 안 싣고
        #     까닭을 싣는다(「0」과 「모른다」를 섞지 않는 그 규율).
        #     ⛔ **이 자리는 신호다 — 성적이 아니다.** 손익은 `perf` 뿐이고 그 창은
        #       엔진의 상수 `app.momentum.FREEZE`(2026-09-08)가 닫는다. 그 둘을 한
        #       자리에 섞으면 개정 §1(3)이 뚫린다.
        #   ⚠ **이 칸은 스칼라고 늘 `None` 이다 — 그게 맞다.** 혼합은 **테너마다** 한
        #     수이므로(추세 다리가 테너별이다) 엔진은 top-level 스칼라를 안 낸다.
        #     살아 있는 수는 **`rows[].blendRate`** 다(아래). 이 줄은 D2 의 **문**으로
        #     남는다 — 거시가 묵은 날 「수 없고 까닭 있다」를 세우는 자리이고
        #     `guards/sleeve.test.ts` ⑤-가 가 이 글자를 센다.
        "blend": None if macro["level"] == "stale" else num(sig.get("blend"), 3),
        #   ★★★ **까닭을 고쳤다 — 2026-12-02** [OWNER]. 앞 글은 「거시 다리가 동결
        #     (2026-09-08, 사전등록)이라」라고 적어 낡음을 **사전등록 동결 탓**으로
        #     돌렸다. 그게 아니었다: 엔진(`sauron-v2/backend/app/momentum.py:96`)은
        #     `backend/data/` 의 **사본**을 읽고, 레인에서 그리로 옮기는 단계가
        #     **2026-09-09 에 멈췄다**(옮기는 스크립트가 아예 없었다). 동결은 **규칙**에
        #     걸린 것이고 계열이 멈춘 까닭이 아니다. 둘을 섞어 적은 탓에 84일간
        #     아무도 의심하지 않았다 ⇒ 이 쪽지는 **다시 보일 때 무엇을 볼지**를 말한다.
        "blendWhy": (
            "거시 다리의 입력이 그날 안 서서 **오늘의** 50/50 혼합 신호를 "
            f"내지 않아요 [D2]. 거시 부호의 내용 기준일은 {macro['content']} 이에요 — "
            "엔진은 `sauron-v2/backend/data` 의 사본을 읽고, 레인에서 그리로 옮기는 "
            "단계가 2026-09-09 에 멈췄다가 2026-12-02 에 되살아났어요"
            "(`dump_sleeve_inputs.py` 의 [4/6]). **이 쪽지가 다시 보이면 그 옮기는 "
            "단계가 또 멈춘 거예요.** "
            "오늘 쓸 수 있는 것은 추세 다리뿐이에요. "
            "아래 「표본내 성과」표의 합성 줄은 **다른 것**이에요 — 창이 "
            "2026-09-08 에 끝나는 표본내 수이고 사전등록에 적힌 수예요."
        ) if macro["level"] == "stale" else None,
        #   ★★★ **60거래일 혼합 이력** [OWNER 2026-12-02 5.1 · 5.3]. 엔진이 낸다
        #     (`sauron-v2 backend/app/sleeve.py::build_signals` · 2026-12-02).
        #     받는 쪽이 「어제 값」과 변화를 다시 셈하지 않게 — 두 자리에 두면 한 자리가 낡는다.
        #   ⚠ D2 의 문은 **이력에도** 걸린다: 거시가 묵은 날의 혼합은 「오늘의 혼합」과
        #     같은 성질이라 같이 닫는다(날짜만 바뀌어도 금지가 열리는 문은 문이 아니다).
        "history": [] if macro["level"] == "stale" else [
            {
                "date": h.get("date"),
                "macroSign": num(h.get("macroSign"), 4),
                "macroRate": num(h.get("macroRate"), 4),
                #   테너 → 금리 공간의 혼합. 못 셈한 날은 `None` 이다(0 이 아니다).
                "blendRate": {k: num(v, 4) for k, v in (h.get("blendRate") or {}).items()},
            }
            for h in (sig.get("history") or [])
        ],
        "historyDays": sig.get("historyDays"),
        "rows": [
            {
                "tenor": r.get("tenor"),
                "asof": r.get("asof"),
                "rate": num(r.get("rate"), 2),
                "composite": num(r.get("composite"), 4),
                "compositeRate": num(r.get("compositeRate"), 4),
                #   ★ 50/50 — **엔진이 센 수다.** 화면이 두 다리로 유도하던 자리를 닫았다
                #     [OWNER 2026-12-02 1.2]. 공간은 이름이 적는다(`blend` 신호 ·
                #     `blendRate` 금리). D2 의 문이 여기도 걸린다.
                "blend": None if macro["level"] == "stale" else num(r.get("blend"), 4),
                "blendRate": None if macro["level"] == "stale" else num(r.get("blendRate"), 4),
                "agree": r.get("agree"),
                "of": r.get("of"),
                "holdDays": r.get("holdDays"),
                "cells": [
                    {
                        "lookback": c.get("lookback"),
                        "signal": num(c.get("signal"), 4),
                        #   ★ `rate` 는 저쪽이 뒤집어 준 수다. 우리가 다시 뒤집지 않는다.
                        "rate": num(c.get("rate"), 4),
                        "tstat": num(c.get("tstat"), 2),
                    }
                    for c in (r.get("cells") or [])
                ],
            }
            for r in sig.get("rows", [])
        ],
        "themes": [
            {
                "theme": t.get("theme"),
                "sign": t.get("sign"),
                "holdDays": t.get("holdDays"),
                #   ★★★ **저쪽이 오늘 날짜를 찍어 보낸다.** 실측 2026-11-25: 네 테마가
                #     전부 `asof: 2026-11-23` 인데 유일한 입력 CSV 는 **2026-09-07** 에
                #     끝난다 — 동결된 값에 신선한 날짜가 붙어 나온 것이다. 화면은 그걸
                #     그대로 적으므로 「11-23 의 거시부호」로 읽힌다(거짓이다).
                #   ⇒ 내용 기준일로 **덮는다.** 저쪽이 보낸 날짜는 `asofUpstream` 에 남겨
                #     둬서, 저쪽이 고쳐지는 날 둘이 같아지는 것으로 확인할 수 있게 한다.
                "asof": macro["content"] or t.get("asof"),
                "asofUpstream": t.get("asof"),
            }
            for t in sig.get("themes", [])
        ],
    }

    perf = d.get("perf") or {}
    perf_out = {
        "available": bool(perf.get("available")),
        "window": perf.get("window") or {},
        "refVol": eok(perf.get("refVol")),
        #   ★★★ **표본내 성적표는 다리 셋을 그대로 싣는다** [OWNER 2026-11-25 정정].
        #     한 판 앞에서 나는 D2 를 읽고 `blend` 줄을 뺐다. **과한 해석이었다** —
        #     D2 가 막는 것은 **동결 뒤의 살아 있는 혼합 신호**이고, 이 표는 창이
        #     2017-01-09 ~ **2026-09-08** 로 동결일에서 끝나는 **표본내** 성적이다.
        #     게다가 그 수(추세 0.847 · 거시 0.925 · 50/50 1.000)는 `PREREG.md` 가
        #     **등록한 수**라 가리는 것이 오히려 사전등록을 숨기는 쪽이다.
        #     [OWNER 2026-11-20] 슬리브 표본내 성적은 화면에 남는다.
        #   ⇒ 막는 자리는 `signals.blend`(=null) 하나다. 성적표는 안 건드린다.
        #     화면이 「이건 표본내다」를 적을 수 있게 `asOf`·`inSample` 을 같이 싣는다.
        "rows": [
            {
                "leg": r.get("leg"),
                "annPnl": eok(r.get("annPnl")),
                "annVol": eok(r.get("annVol")),
                "maxDrawdown": eok(r.get("maxDrawdown")),
                "maxDrawdownVolMatched": eok(r.get("maxDrawdownVolMatched")),
                "ulcer": eok(r.get("ulcer")),
                "martin": num(r.get("martin"), 3),
                "sharpe": num(r.get("sharpe"), 3),
                "days": r.get("days"),
            }
            for r in perf.get("rows", [])
        ],
        #   ⛔ **`asOf`·`inSample` 을 뺐다** [OWNER 2026-11-25]. 내가 「화면이 「표본내」라
        #     적을 수 있게」 더했는데 **읽는 쪽이 없다** — 제품(`apps/web-astryx` 의
        #     `scan/sleeve/_Sleeve.tsx:59-69`)은 `perf.window.start ~ end` 로 그 줄을
        #     **제 손으로 짓는다**(ⓘ 안의 「표본내 2017-01-09 ~ 2026-09-08 …」).
        #     쓰는 쪽 없는 칸을 두면 다음 사람이 둘 중 어느 쪽이 정본인지 묻게 되고,
        #     이 리포의 `check_dump_consumers.py` 가 세는 바로 그 빚이다.
        #   ★ 다리 셋(`trend`·`macro`·`blend`)은 **그대로 둔다** — 창이 동결일에 끝나는
        #     표본내 수이고 `PREREG_sleeve_5050_2026-09-15.md` 가 등록한 수다.
    }

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "asof": asof,
        "unit": "억원",
        "source": {
            "table": f"sauron-v2 :8200 /api/{PATH}",
            "engine": "backend/app/sleeve.py::build_signals · build_sheet",
            #   ⚠ 나이를 **영업일로 못 센다** — 저쪽이 달력을 안 준다. 날짜만 적고
            #     「며칠 묵었나」는 화면이 `today` 와 `asof` 로 말한다.
            "asof": asof,
            "today": today,
        },
        "registry": d.get("registry") or {},
        #   알맹이 셋 — 주문표 · 신호 · 성과.
        "legs": legs,
        "signals": signals,
        "perf": perf_out,
        "scored": bool(d.get("scored")),
        "linked": bool(d.get("linked")),
        "linkedWhy": d.get("linkedWhy"),
        #   ★★★ **「동결」 은 옛 등록의 날짜이고 그 등록은 무효다** [2026-11-30].
        #     `docs/REREG_sleeve_2026-11-30.md` 가 2026-09-15 등록을 **그날부로 무효로**
        #     하고 창을 다시 열었다 ⇒ 화면이 이 수를 「동결」 로 적으면 **이어지는 것처럼**
        #     보인다(재등록이 금지한 바로 그것). 백엔드는 아직 옛 상수를 같이 내므로
        #     여기서 **창 시작을 같이 싣고**, 화면이 둘 중 창 시작을 먼저 쓴다.
        #   ⚠ 창 시작은 사전등록 영수증(`sleeve_inputs.json`)이 정본이다 — 두 번 안 적는다.
        "freeze": d.get("freeze"),
        "windowStart": _window_start(),
        "registration": _registration(),
        "mult": num(d.get("mult"), 4),
        "scale": num(d.get("scale"), 4),
        "bandFrac": num(d.get("bandFrac"), 4),
        "bandFrom": d.get("bandFrom"),
        "minTicket": eok(d.get("minTicket")),
        "faceTotal": eok(d.get("faceTotal")),
        "faceAfter": eok(d.get("faceAfter")),
        "turnover": eok(d.get("turnover")),
        "marginNeed": eok(d.get("marginNeed")),
        "mrMargin": eok(d.get("mrMargin")),
        "headroom": eok(d.get("headroom")),
        "kMr": num(d.get("kMr"), 4),
        "histDays": d.get("histDays"),
        "histHitDays": d.get("histHitDays"),
        "marginSource": d.get("marginSource") or {},
        "ledger": d.get("ledger") or {},
        #   ⚠ 「못 그리는 것」은 **덤프가 이름으로** 적는다(`docs/GAPS.md` 의 그 규약).
        "absent": (
            [
                {
                    "id": "sleeve.ledger.scoredRows",
                    "label": "채점된 원장 줄",
                    "reason": "원장에 채점된 줄이 0 이에요. 북은 2026-09-15 에 동결됐고 "
                    "채점은 09-16부터인데 원장에 아직 안 쌓였어요.",
                }
            ]
            if not (d.get("ledger") or {}).get("scoredRows")
            else []
        )
        + (
            [
                {
                    "id": "sleeve.signals.blend",
                    #   ★ **「오늘의 혼합 신호」 하나다.** 표본내 성적표는 여기 없다 —
                    #     그 표는 그대로 서 있고(다리 셋), 이름표를 틀리게 적으면
                    #     화면이 「성적도 못 본다」로 읽는다 [OWNER 2026-11-25 정정].
                    "label": "오늘의 추세·거시 50/50 혼합 신호",
                    "reason": signals["blendWhy"],
                }
            ]
            if signals["blendWhy"]
            else []
        ),
    }


def _receipt() -> dict:
    """사전등록 영수증 — 재등록의 창 시작이 적힌 자리. 없으면 빈 것을 준다."""
    p = OUT.parent / "sleeve_inputs.json"
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {}


def _window_start() -> str | None:
    return _receipt().get("windowStart")


def _registration() -> str | None:
    return _receipt().get("registration")


def main(argv: list[str]) -> int:
    data = build()
    s = data["source"]
    print(f"  원천 {s['table']}")
    print(f"       엔진 {s['engine']}")
    print(f"  북 {data['registry'].get('book')} · {data['registry'].get('instrument')} · "
          f"동결 {data['freeze']} · 채점 {'예' if data['scored'] else '아니오'}")
    print(f"  기준일 {data['asof']} · 오늘 {data['today']}")
    #   ★★★ **적는 줄이 덤프를 죽이고 있었다** (고침 2026-12-02 · 실측으로 잡았다).
    #
    #   `headroom`(그리고 그 짝 둘)이 상류 `:8200` 에서 **`None` 으로 올 수 있다.** 그때
    #   `:,.0f` 가 `TypeError: unsupported format string passed to NoneType.__format__` 로
    #   터지고, 이 자리는 **쓰기 앞의 진단 줄**이라 덤프가 **한 줄도 안 써지고 죽었다.**
    #   ⇒ 실측: 마지막 성공이 **2026-12-01 00:13** 이고 그 뒤 세 번(12-01 08:57 · 12-02 00:12 ·
    #     12-02 08:56)이 전부 이 줄에서 죽었다. 그래서 `momentum_sleeve.json` 이
    #     **`generated` 12-01 00:07 · `asof` 2026-11-27** 로 굳어 있었다.
    #   ★★★ 그 굳은 날짜가 **SCAN Momentum 화면의 「추세 2026-11-27 vs 거시 2026-11-30」**
    #     으로 보였다. 2026-12-02 밤 레인 B 가 그 어긋남을 50/50 이 '-' 인 후보 까닭으로
    #     적었는데, 실제 원인은 **이 덤프가 닷새째 안 돌고 있었다**는 것이다.
    #   ⚠ 「0 으로 메우지 않는다」 — 못 받은 값은 **`모름`** 이라 적는다(0 억이 아니다).
    def _eokw(x: object) -> str:
        return f"{x:,.0f}억" if isinstance(x, (int, float)) else "모름"

    print(f"  명목 합 {_eokw(data['faceTotal'])} · 증거금 {_eokw(data['marginNeed'])} · "
          f"여유 {_eokw(data['headroom'])} · kMr {data['kMr']}")
    for r in data["legs"]:
        print(f"    {r['tenor']:>4s}  DV01 {r['dv01']:>9,.0f}원/bp · 명목 {r['face']:>8,.2f}억 · "
              f"주문 {r['order']:>10,.2f}억 · {'친다' if r['trade'] else '안 친다'}")
    sg = data["signals"]
    print(f"  신호 {sg['signal']} · 룩백 {sg['lookbacks']} · 거시부호 {sg['macroSign']}")
    for r in sg["rows"]:
        print(f"    {r['tenor']:>4s}  합성 {r['composite']:>7.3f} · 동의 {r['agree']}/{r['of']} · "
              f"유지 {r['holdDays']}일")
    print(f"  테마 {len(sg['themes'])} · 성과 줄 {len(data['perf']['rows'])}")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        #   `write_bytes` — `write_text` 가 CRLF 를 박아 `check_eol` 이 빨개진다.
        OUT.write_bytes(
            json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8")
        )
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
