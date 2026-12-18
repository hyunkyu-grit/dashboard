"""뉴스 탭의 SQLite·YAML 원천 → `public/data/news.json`.

    python scripts/dump_news.py            # 재어만 본다
    python scripts/dump_news.py --write    # public/data/news.json 을 쓴다

**왜 있는가.** `research.db` 는 SQLite 고 `sources.yaml` 은 YAML 이다. Next 는 둘 다 못 읽는다
(이 리포에 `better-sqlite3` 도 `js-yaml` 도 없고 `package.json` 은 다른 세션 것이다).
그래서 **이 둘만** 옮겨 적는다. 같은 폴더의 `global_raw.json`·`global_ko.json` 은 JSON 이라
`lib/news.ts` 가 `fs` 로 직접 읽는다 — 여기 오지 않는다(사본을 만들면 어느 쪽이 정본인지
하루 뒤에 아무도 모른다).

**읽기 전용으로 연다**(`file:…?mode=ro`). 이 DB 는 매일 07:10 `imx-research` 가 쓰는 남의
파일이다. 우리가 쓰기로 열면 WAL·락으로 남의 수집을 깨뜨릴 수 있다.

── 실측 (2026-11-02, 이 스크립트가 세어서 적는다) ─────────────────────────────
스키마를 추측하지 않았다. `PRAGMA table_info` 로 열을 먼저 세고 적었다.

① **`items(url PK, source_id, category, title, published, approx, first_seen, last_seen, tags)`**
   — 813행 · `published` 2015-06-08~2026-11-02 · 범주 여섯
   (OFFICIAL 312 · SYSTEMATIC 172 · FICC 137 · EQUITIES 82 · ACADEMIC 71 · CROSS_ASSET 39).
   날짜 세 열은 전부 **10자 `YYYY-MM-DD`** 다(시각이 없다).

② ★★ **`published` 를 「들어온 날」로 쓰면 틀린다.**
   `approx=1` 이 **220행**(pimco 100 · gmo 82 · macrobond 16 · doubleline 8 · NBER 14)이고,
   `published > first_seen` 인 행이 **20행**이다 — NBER 은 발행호를 **다음 월요일** 날짜로
   매겨서 10-26 에 받은 논문이 `published 2026-11-02` 로 앉아 있다.
   ⇒ 「오늘 들어온 것」은 `first_seen`, 「언제 쓴 글인가」는 `published` 다. 둘은 다른 열이다.

③ ★★ **「신규 0」과 「수집이 안 돌았다」가 이 DB 안에서 갈린다.**
   `first_seen` 최대가 **2026-10-31** 인데 `last_seen` 최대는 **2026-11-02**(631행)이고
   `health.last_try` 최대는 **2026-11-02 16:17** 이다. 즉 오늘 수집은 **돌았고**
   새 항목이 **0** 이었다. `last_try` 를 안 보면 둘을 구별할 수 없다.

④ **`health` 39행** — `sources.yaml` 82행 중 **켜진 39개**와 정확히 1:1 이다
   (`enabled: false` 43 · `enabled` 키 없음 32 + `true` 7 = 39). 이 일치를 아래서 단언한다.
   `items_seen=0` 이 셋(arxiv 둘은 창에 새 글이 없던 것 · `robeco_quant` 는 `consec_fail 9`).

⑤ **`discovery` 35행** — `verdict` 는 `excluded` 15 · `ignored` 5 · **빈 문자열 15**.
   빈 문자열은 「아직 판정 안 함」이고 `added`·`proposed`·`trial` 은 **0건**이다.
   빈칸을 「통과」로 읽으면 거짓이 되므로 화면에 글자로 적어 넘긴다.

⑥ **`kb_queue` 0행 · `prefs` 1행**(`muted_tags=''`). 둘 다 비어 있다는 것이 사실이다 —
   테이블을 빼면 다음 사람이 「없는 테이블」로 읽는다.

규율: 「0」과 「아직 못 잰다」를 섞지 않는다. 수는 **여기서 세어서** 적는다.
"""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
ROOT = HERE.parents[4]                          # …/Project
BRIEF = ROOT / "02_apps" / "imx-brief"
DB = BRIEF / "data" / "research.db"
YAML_FILE = BRIEF / "research" / "sources.yaml"
OUT = WEB / "public" / "data" / "news.json"

SCHEMA = 1

#   화면에 보일 범주 순서. DB 의 `category` 글자를 그대로 쓰고 **이름만** 붙인다 —
#   영문 코드를 화면에 그대로 두면 `sources.yaml` 과 대사할 수 없다.
CATEGORY_KO = {
    "OFFICIAL": "중앙은행·공공",
    "FICC": "FICC",
    "SYSTEMATIC": "시스테매틱",
    "CROSS_ASSET": "크로스에셋",
    "EQUITIES": "주식",
    "ACADEMIC": "학술",
}


def rel(p: Path) -> str:
    """리포 밖 경로를 `Project` 기준으로 적는다 — 화면이 「어디서 왔나」를 말할 수 있게."""
    try:
        return p.relative_to(ROOT).as_posix()
    except ValueError:
        return p.as_posix()


def connect() -> sqlite3.Connection:
    """**읽기 전용.** 남의 수집기가 쓰는 파일이다."""
    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    return con


def registry() -> tuple[list[dict], dict]:
    """`sources.yaml` 그대로. **`enabled` 키가 없으면 켜진 것**이다(기본값 on).

    42개 중 43개가 `enabled: false` 로 **까닭을 남긴 채** 꺼져 있다 — 지우지 않는 것이
    그 파일의 규율이라(「왜 없나를 다음 사람이 다시 알아내지 않도록") 화면도 그 줄을 보인다.
    """
    rows = yaml.safe_load(YAML_FILE.read_text(encoding="utf-8"))
    out = []
    for r in rows:
        on = r.get("enabled", True) is not False
        out.append({
            "id": str(r.get("id") or ""),
            "name": str(r.get("name") or ""),
            "category": str(r.get("category") or ""),
            "method": str(r.get("method") or ""),
            "url": str(r.get("url") or ""),
            "enabled": on,
            #   꺼진 까닭. `notes` 가 그 자리다 — 이 파일에 `why` 열은 없다.
            "note": " ".join(str(r.get("notes") or "").split()),
        })
    summary = {
        "file": rel(YAML_FILE),
        "rows": len(out),
        "enabled": sum(1 for r in out if r["enabled"]),
        "disabled": sum(1 for r in out if not r["enabled"]),
    }
    return out, summary


def tally(con: sqlite3.Connection, sql: str, *args) -> list[dict]:
    return [dict(r) for r in con.execute(sql, args)]


def build() -> tuple[dict, list[str]]:
    """자료 + **대사가 잡은 어긋남**. 어긋남은 숨기지 않고 돌려준다."""
    notes: list[str] = []
    con = connect()

    tables = {
        r["name"]: con.execute(f"SELECT COUNT(*) FROM {r['name']}").fetchone()[0]
        for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    }

    stat = con.execute(
        "SELECT COUNT(*) rows, MIN(published) pmin, MAX(published) pmax,"
        " MIN(first_seen) fmin, MAX(first_seen) fmax, MAX(last_seen) smax,"
        " SUM(approx) approx, COUNT(DISTINCT substr(published,1,10)) days,"
        " COUNT(DISTINCT source_id) srcs"
        " FROM items"
    ).fetchone()
    ahead = con.execute("SELECT COUNT(*) FROM items WHERE published > first_seen").fetchone()[0]

    items = {
        "rows": stat["rows"],
        "publishedMin": stat["pmin"],
        "publishedMax": stat["pmax"],
        "firstSeenMin": stat["fmin"],
        "firstSeenMax": stat["fmax"],
        "lastSeenMax": stat["smax"],
        "approx": int(stat["approx"] or 0),
        #   ★ ②: 발행일이 받은 날보다 «늦은» 행. 0 이 아니라는 사실이 화면의 경고문 근거다.
        "publishedAheadOfFirstSeen": ahead,
        "publishedDays": stat["days"],
        "sources": stat["srcs"],
    }

    cats = []
    for r in con.execute(
        "SELECT category, COUNT(*) rows, MIN(published) pmin, MAX(published) pmax,"
        " MAX(first_seen) fmax FROM items GROUP BY category ORDER BY rows DESC"
    ):
        cats.append({
            "id": r["category"],
            "label": CATEGORY_KO.get(r["category"], r["category"]),
            "rows": r["rows"],
            "publishedMin": r["pmin"],
            "publishedMax": r["pmax"],
            "firstSeenMax": r["fmax"],
        })
    #   ★ 범주 이름이 늘면 `CATEGORY_KO` 가 조용히 낡는다. 세어서 말한다.
    unknown = [c["id"] for c in cats if c["id"] not in CATEGORY_KO]
    if unknown:
        notes.append(f"CATEGORY_KO 에 없는 범주: {' · '.join(unknown)}")

    #   태그는 공백으로 여럿 들어온다(`'rates credit methodology'`). 쪼개서 센다.
    #   빈 문자열은 **태그가 아니다** — 따로 센다("태그 없음"과 "태그 0건"은 다른 말이다).
    tag_rows: dict[str, int] = {}
    untagged = 0
    for (t,) in con.execute("SELECT tags FROM items"):
        parts = [p for p in str(t or "").split() if p]
        if not parts:
            untagged += 1
        for p in parts:
            tag_rows[p] = tag_rows.get(p, 0) + 1
    tags = [{"tag": k, "rows": v} for k, v in sorted(tag_rows.items(), key=lambda kv: -kv[1])]

    arrivals = tally(
        con,
        "SELECT first_seen day, COUNT(*) rows FROM items GROUP BY day ORDER BY day DESC",
    )
    published = tally(
        con,
        "SELECT published day, COUNT(*) rows FROM items GROUP BY day ORDER BY day DESC",
    )
    lastSeen = tally(
        con,
        "SELECT last_seen day, COUNT(*) rows FROM items GROUP BY day ORDER BY day DESC",
    )

    reg_rows, reg_summary = registry()
    by_id = {r["id"]: r for r in reg_rows}

    health = {r["source_id"]: dict(r) for r in con.execute("SELECT * FROM health")}
    per_src = {
        r["source_id"]: dict(r)
        for r in con.execute(
            "SELECT source_id, category, COUNT(*) rows, MIN(published) pmin,"
            " MAX(published) pmax, MAX(first_seen) fmax, SUM(approx) approx"
            " FROM items GROUP BY source_id"
        )
    }

    #   ★ ④ 대사: 켜진 레지스트리 == health 키. 어긋나면 **수를 고치지 않고 이름을 적는다.**
    on_ids = {r["id"] for r in reg_rows if r["enabled"]}
    only_yaml = sorted(on_ids - set(health))
    only_health = sorted(set(health) - on_ids)
    if only_yaml:
        notes.append(f"켜졌는데 health 에 없는 원천: {' · '.join(only_yaml)}")
    if only_health:
        notes.append(f"health 에 있는데 꺼진/없는 원천: {' · '.join(only_health)}")

    sources = []
    for sid in sorted(set(health) | set(per_src) | on_ids):
        h = health.get(sid, {})
        s = per_src.get(sid, {})
        r = by_id.get(sid, {})
        sources.append({
            "id": sid,
            "name": r.get("name") or "",
            "category": s.get("category") or r.get("category") or "",
            "method": r.get("method") or "",
            "url": r.get("url") or "",
            #   레지스트리에 없는 id 는 `null` — `false`(꺼짐)와 다른 말이다.
            "enabled": r.get("enabled") if r else None,
            "rows": s.get("rows"),
            "publishedMin": s.get("pmin"),
            "publishedMax": s.get("pmax"),
            "firstSeenMax": s.get("fmax"),
            "approx": int(s["approx"]) if s.get("approx") is not None else None,
            "lastTry": h.get("last_try"),
            "lastOk": h.get("last_ok"),
            "itemsSeen": h.get("items_seen"),
            "consecFail": h.get("consec_fail"),
            #   오류 글자를 자르지 않는다 — 어디서 막혔는지가 그 글자 안에 있다.
            "lastError": " ".join(str(h.get("last_error") or "").split()),
        })

    rows = []
    for r in con.execute(
        "SELECT url, source_id, category, title, published, approx, first_seen, last_seen, tags"
        " FROM items ORDER BY published DESC, first_seen DESC"
    ):
        rows.append({
            "url": r["url"],
            "src": r["source_id"],
            "cat": r["category"],
            #   제목은 **한 글자도 안 자른다**(최장 154자). 화면이 줄바꿈으로 받는다.
            "title": r["title"],
            "pub": r["published"],
            "approx": bool(r["approx"]),
            "seen": r["first_seen"],
            "last": r["last_seen"],
            "tags": [p for p in str(r["tags"] or "").split() if p],
        })

    discovery = []
    for r in con.execute("SELECT * FROM discovery ORDER BY score DESC, domain"):
        probe = {}
        raw = str(r["probe"] or "")
        if raw:
            try:
                probe = json.loads(raw)
            except json.JSONDecodeError:
                #   ★ 못 읽은 것을 빈 것으로 두지 않는다. 글자를 그대로 넘긴다.
                probe = {"raw": raw}
        discovery.append({
            "domain": r["domain"],
            "name": r["name"],
            "via": r["via"],
            "mentions": r["mentions"],
            "score": r["score"],
            #   빈 문자열은 「아직 판정 안 함」이다. 화면이 그렇게 말할 수 있게 글자로 준다.
            "verdict": r["verdict"] or "",
            "reason": r["reason"],
            "probe": probe,
            "firstSeen": r["first_seen"],
            "lastSeen": r["last_seen"],
        })

    queue = tally(con, "SELECT url, source_id, title, tags, queued_at FROM kb_queue ORDER BY queued_at DESC")
    prefs = tally(con, "SELECT key, value FROM prefs ORDER BY key")

    #   ★ 합이 안 맞으면 조용히 지나가지 않는다. 「셀 대상이 비어서 0」을 믿지 않는다.
    if sum(c["rows"] for c in cats) != items["rows"]:
        notes.append("범주 합이 items 행수와 다르다")
    if sum(a["rows"] for a in arrivals) != items["rows"]:
        notes.append("first_seen 히스토그램 합이 items 행수와 다르다")
    if len(rows) != items["rows"]:
        notes.append(f"내려보낼 행 {len(rows)} 이 items {items['rows']} 과 다르다")
    if tables.get("items") != items["rows"]:
        notes.append("COUNT(*) 와 items 집계가 다르다")

    #   범주별·방법별 레지스트리 요약. 화면이 `reduce` 하지 않게 여기서 센다.
    def group(key: str) -> list[dict]:
        acc: dict[str, dict] = {}
        for r in reg_rows:
            k = r[key] or "(없음)"
            a = acc.setdefault(k, {"id": k, "rows": 0, "enabled": 0})
            a["rows"] += 1
            a["enabled"] += 1 if r["enabled"] else 0
        return sorted(acc.values(), key=lambda a: -a["rows"])

    reg_summary["byCategory"] = group("category")
    reg_summary["byMethod"] = group("method")
    reg_summary["off"] = [
        {"id": r["id"], "name": r["name"], "category": r["category"],
         "method": r["method"], "note": r["note"]}
        for r in reg_rows if not r["enabled"]
    ]
    con.close()

    #   ⛔ 이 덤프로 **못 짓는 것**. 빈 칸으로 두면 읽는 사람이 「0」으로 읽는다.
    absent = [
        {
            "id": "sentiment",
            "label": "기사 톤 점수",
            "reason": "이 원천에는 톤·감성 열이 없어요. 재려면 모델을 불러야 하고, "
                      "렌더에 모델 호출을 두지 않는 것이 이 레인의 규약이에요(비용).",
        },
        {
            "id": "body",
            "label": "기사 본문",
            "reason": "`research.db` 는 링크·제목·날짜만 모아요(`sources.yaml` 머리말의 "
                      "[OWNER 2026-10-19] 결정). 본문은 가져오지도 저장하지도 않아요.",
        },
        {
            "id": "kb_queue",
            "label": "KB 대기열",
            "reason": "테이블은 있고 0행이에요 — 「테이블이 없다」가 아니라 「담긴 것이 없다」예요.",
        },
    ]

    data = {
        "schema": SCHEMA,
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        "db": {"file": rel(DB), "bytes": DB.stat().st_size,
               "tables": [{"name": k, "rows": v} for k, v in sorted(tables.items())]},
        "items": items,
        "categories": cats,
        "tags": tags,
        "untagged": untagged,
        "arrivals": arrivals,
        "published": published,
        "lastSeen": lastSeen,
        "sources": sources,
        "registry": reg_summary,
        "rows": rows,
        "discovery": discovery,
        "queue": queue,
        "prefs": prefs,
        "absent": absent,
        #   대사가 잡은 어긋남. **빈 배열이 정상**이고, 차 있으면 화면이 그걸 보인다.
        "mismatch": notes,
    }
    return data, notes


def main() -> int:
    for p in (DB, YAML_FILE):
        if not p.exists():
            print(f"[없음] {p}")
            return 2

    data, notes = build()
    it = data["items"]
    print(f"  db     {data['db']['file']} · {data['db']['bytes']:,}B · "
          f"표 {' · '.join(f'{t['name']} {t['rows']}' for t in data['db']['tables'])}")
    print(f"  items  {it['rows']}행 · published {it['publishedMin']}~{it['publishedMax']} · "
          f"first_seen {it['firstSeenMin']}~{it['firstSeenMax']} · last_seen 최대 {it['lastSeenMax']}")
    print(f"         approx {it['approx']} · 발행일이 받은날보다 늦은 행 "
          f"{it['publishedAheadOfFirstSeen']} · 원천 {it['sources']}")
    print(f"  범주   {' · '.join(f'{c['id']} {c['rows']}' for c in data['categories'])}")
    print(f"  태그   {len(data['tags'])}종 · 태그 없는 행 {data['untagged']}")
    print(f"  원천   {len(data['sources'])} · 레지스트리 {data['registry']['rows']}"
          f"(켜짐 {data['registry']['enabled']} · 꺼짐 {data['registry']['disabled']})")
    fails = [s for s in data["sources"] if (s["consecFail"] or 0) > 0]
    print(f"  연속실패 {len(fails)}: {' · '.join(f'{s['id']}×{s['consecFail']}' for s in fails) or '없음'}")
    zero = [s["id"] for s in data["sources"] if s["itemsSeen"] == 0]
    print(f"  items_seen 0 인 원천 {len(zero)}: {' · '.join(zero) or '없음'}")
    print(f"  탐사   {len(data['discovery'])} · 판정 없음 "
          f"{sum(1 for d in data['discovery'] if not d['verdict'])}")
    print(f"  대기열 {len(data['queue'])} · prefs {len(data['prefs'])} · 못 짓는 것 {len(data['absent'])}")

    if notes:
        for n in notes:
            print(f"  ⚠ 어긋남: {n}")
    else:
        print("  대사 어긋남 없음")

    if "--write" in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        #   ★쓴 뒤 되읽는다. 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로).
        back = json.loads(OUT.read_text(encoding="utf-8"))
        print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB).as_posix()} · {OUT.stat().st_size:,}B")
        print(f"  행 {len(back['rows'])} · 원천 {len(back['sources'])} · "
              f"탐사 {len(back['discovery'])} · schema {back['schema']}")
        if len(back["rows"]) != it["rows"]:
            print("  ⚠ 되읽은 행수가 센 것과 다르다")
            return 1
    return 1 if notes else 0


if __name__ == "__main__":
    raise SystemExit(main())
