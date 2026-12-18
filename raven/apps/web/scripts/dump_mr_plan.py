"""MR 계획면 — 「오늘 무엇이 밴드 밖에 섰나」 → `public/data/mr_plan.json`.

    python scripts/dump_mr_plan.py            # 찍어만 본다
    python scripts/dump_mr_plan.py --write    # 파일을 쓴다

── 왜 «덤프» 인가 ────────────────────────────────────────────────────────────
v2 실측(2026-11-10): `/api/mr/plan` 은 **노브를 사실상 안 받는다** — 조건(`lookback`·
`entryZ`·`exitZ`·`stopZ`·`span`·`rankKey`)이 **서버에 박혀** 응답에 실려 온다
(`params` · 줄마다 `cond`). 사용자가 돌리는 화면은 **MR 전략실**(`/api/mr/strategy`,
노브 열 개)이고 그건 라이브 프록시로 간다. ⇒ 계획면은 덤프로 족하다.

── ★ 단위 — 이 자리에서 틀리면 화면이 1만 배 거짓말을 한다 ────────────────────
저쪽은 **원**으로 준다(`perf1y.totalPnl` 16,243,600 = 1,624만원). v2 는 `fmtKrw` 로
「억 만원」을 섞어 적는데 **표에는 한 단위**가 맞다(단위는 열 머리에 둔다) ⇒ 여기서
**만원**으로 바꾼다. bp 로 오는 것(수준·z·캐리·롤)은 **그대로 bp** 다.
⛔ 화면이 또 나누지 않는다 — `guards/mr-plan.test.ts` 가 그걸 센다.

── ⚠ 기준일이 **셋**이다 ────────────────────────────────────────────────────
`asof: {bss, fut, irs}` — 원천 셋이 각자 찬다. 화면이 **날짜 하나로 묶으면 나머지가
거짓말**이 된다(`CLAUDE.md` §덤프는 같은 날이 아니다). 셋을 그대로 싣고 화면이 셋을 적는다.
"""

from __future__ import annotations
import os

import datetime as dt
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
OUT = WEB / "public" / "data" / "mr_plan.json"

BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/"
PATH = "mr/plan"

#: 원 → 만원.
MAN = 10_000.0


def get(path: str) -> dict:
    url = BASE + path
    try:
        with urllib.request.urlopen(url, timeout=180) as r:
            raw = r.read()
    except (urllib.error.URLError, TimeoutError) as exc:
        raise SystemExit(f"⛔ 레거시에 닿지 못했다: {url}\n   {exc}") from exc
    print(f"  GET /api/{path}  {len(raw) / 1024:.0f}KB")
    return json.loads(raw.decode("utf-8"))


def man(x: object) -> float | None:
    """원 → 만원. `None` 은 `None` — 0 으로 메우면 「없다」가 「0 이다」가 된다."""
    if x is None:
        return None
    try:
        return round(float(x) / MAN, 1)
    except (TypeError, ValueError):
        return None


def num(x: object, digits: int = 4) -> float | None:
    if x is None:
        return None
    try:
        return round(float(x), digits)
    except (TypeError, ValueError):
        return None


def perf(p: dict | None) -> dict | None:
    if not p:
        return None
    sp = p.get("split") or {}
    return {
        "from": p.get("from"),
        "to": p.get("to"),
        "days": p.get("days"),
        #   ★ 돈은 전부 **만원**. 하나라도 원으로 남으면 표가 1만 배 어긋난다.
        "totalPnl": man(p.get("totalPnl")),
        "maxDrawdown": man(p.get("maxDrawdown")),
        "winRate": num(p.get("winRate"), 4),
        "numTrades": p.get("numTrades"),
        "calmar": num(p.get("calmar"), 2),
        "cdarRatio": num(p.get("cdarRatio"), 3),
        "ddEpisodes": p.get("ddEpisodes"),
        "split": {k: man(v) for k, v in sp.items()},
    }


def row(r: dict) -> dict:
    cr = r.get("carryRoll") or {}
    return {
        "rank": r.get("rank"),
        "id": r.get("id"),
        "label": r.get("label"),
        "kind": r.get("kind"),
        "defn": r.get("defn"),
        "unit": r.get("unit"),
        "asof": r.get("asof"),
        #   수준·밴드·z 는 **제 단위**(거의 bp)로 그대로 둔다.
        "v": num(r.get("v"), 4),
        "d1": num(r.get("d1"), 4),
        "dUnit": r.get("dUnit"),
        "ma": num(r.get("ma"), 4),
        "upper": num(r.get("upper"), 4),
        "lower": num(r.get("lower"), 4),
        "z": num(r.get("z"), 2),
        "pctB": num(r.get("pctB"), 1),
        "width": num(r.get("width"), 4),
        #   ⚠ `real` 이 거짓이면 **엔진 근사**다 — 실가격이 아니다. 화면이 그 사실을 적는다.
        "real": bool(r.get("real")),
        "state": r.get("state") or {},
        "cond": r.get("cond") or {},
        "legs": r.get("legs") or [],
        "levels": r.get("levels") or [],
        "triggers": r.get("triggers") or [],
        "triggerBlocked": r.get("triggerBlocked"),
        "position": r.get("position"),
        "perf1y": perf(r.get("perf1y")),
        "carryRoll": {
            "horizonY": num(cr.get("horizonY"), 3),
            "carryBp": num(cr.get("carryBp"), 3),
            "rollBp": num(cr.get("rollBp"), 3),
            "thetaBp": num(cr.get("thetaBp"), 3),
            "costBp": num(cr.get("costBp"), 3),
            "byDir": cr.get("byDir") or [],
        }
        if cr
        else None,
    }


def build() -> dict:
    d = get(PATH)
    if d.get("building"):
        raise SystemExit("⛔ 저쪽이 아직 굽는 중이다 — **쓰지 않는다**. 잠시 뒤 다시 돌려라.")

    params = d.get("params") or {}
    rows = [row(r) for r in (d.get("rows") or [])]
    rows.sort(key=lambda r: (r["rank"] is None, r["rank"]))

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        #   ⚠ **셋이다.** 하나로 묶지 않는다.
        "asof": d.get("asof") or {},
        "unitMoney": "만원",
        "source": {
            "table": f"sauron-v2 :8200 /api/{PATH}",
            "engine": "backend/app/main.py::_mr_leg → mrbacktest.simulate",
        },
        "params": {
            "span": params.get("span"),
            "months": params.get("months"),
            "rankKey": params.get("rankKey"),
            "costBp": num(params.get("costBp"), 3),
            #   DV01 기준 명목 — 원/bp 로 와서 **만원/bp** 로 적는다(v2 도 그렇게 적는다).
            "notionalManPerBp": man(params.get("notional")),
            "carry": bool(params.get("carry")),
        },
        "total": d.get("total"),
        "done": d.get("done"),
        "pending": d.get("pending"),
        "rows": rows,
        "watch": d.get("watch"),
        "excluded": d.get("excluded") or [],
        #   ⚠ 「못 그리는 것」은 덤프가 **이름으로** 적는다.
        "absent": (
            [
                {
                    "id": "mr.plan.position",
                    "label": "들고 있는 포지션",
                    "reason": "계획면은 북을 안 읽어요 — 줄마다 `position` 이 비어 있어요. "
                    "Argus 엔 북이 없고(관심목록·라이브 책 둘 다 범위 밖) 저쪽도 이 "
                    "엔드포인트에는 안 실어요.",
                }
            ]
            if all(r.get("position") is None for r in rows)
            else []
        ),
    }


def main(argv: list[str]) -> int:
    data = build()
    a = data["asof"]
    print(f"  원천 {data['source']['table']} · 엔진 {data['source']['engine']}")
    print(f"  기준일 bss {a.get('bss')} · fut {a.get('fut')} · irs {a.get('irs')}  (셋이다)")
    p = data["params"]
    print(f"  조건 창 {p['span']} · 순위 {p['rankKey']} · 비용 {p['costBp']}bp · "
          f"명목 {p['notionalManPerBp']:,.0f}만원/bp · 캐리 {'켬' if p['carry'] else '끔'}")
    print(f"  줄 {data['total']} (끝 {data['done']} · 남음 {data['pending']})")
    for r in data["rows"][:5]:
        reached = sum(1 for t in r["triggers"] if t.get("reached"))
        #   ⚠ 열쇠는 **있는데 값이 `None`** 이라 `.get(…, '?')` 의 기본값이 안 먹는다 —
        #     `{None:>3}` 이 `TypeError` 로 터지고, 그 자리가 **진행 표시 한 줄**이라
        #     덤프가 다 돌고 나서 **쓰기 직전에** 죽었다(2026-11-12~17 엿새, rc 1).
        kind = r["state"].get("kind") or "?"
        days = r["state"].get("days")
        days = "?" if days is None else days
        print(f"    {r['rank']:>2}. {r['label']:<14s} {r['v']:>8.2f}{r['unit']:<3s} "
              f"z {r['z']:>6.2f} · 상태 {kind:<6s}{days:>3}일 "
              f"· 닿은 문턱 {reached}/{len(r['triggers'])} · calmar "
              f"{(r['perf1y'] or {}).get('calmar')}")
    w = data["watch"] or {}
    if w:
        print(f"  감시 {w.get('label')} — 밖 아래 {w.get('outLow')} · 밖 위 {w.get('outHigh')} · "
              f"안 {w.get('inside')} · |z| 평균 {w.get('meanAbsZ')}")
    for x in data["absent"]:
        print(f"  ⛔ {x['id']}: {x['reason']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        #   `write_bytes` — `write_text` 가 CRLF 를 박아 `check_eol` 이 빨개진다.
        OUT.write_bytes(json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8"))
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
