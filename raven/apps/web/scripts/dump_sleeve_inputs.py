# -*- coding: utf-8 -*-
"""슬리브 거시 다리의 **입력 넷**을 매일 새로 받고 **영수증 한 장**을 남긴다.

    python scripts/dump_sleeve_inputs.py            # 받아만 보고 안 쓴다
    python scripts/dump_sleeve_inputs.py --write    # 입력을 갱신하고 영수증을 쓴다

산출: `public/data/sleeve_inputs.json` — **값도 부호도 손익도 없다.** 테마별 입력
기준일 · PIT/개정치 · 지문 상태 · 원장 줄 수와 마지막 날짜뿐이다(개정 §1(3)).
⇒ 이것이 이 자의 「산출물」이라 밤 한 바퀴(`dump_all.STEPS`)가 mtime 으로 **돌았는지**
  셀 수 있고, `tools/check_asof.py` 가 **박자**를 물을 수 있다.

⚠⚠ **이 파일이 처음 생기는 날 수 기준선이 전부 죽는다.** `measure/dumpid.py::dump_id` 가
  `public/data/**`*`.json`* **전부**를 해시해 `dumpId` 를 만들고, 기준선은 그 꼬리표를 들고
  다닌다(`measure/numbers.py` — 꼬리표가 다르면 대사기가 **rc 2 로 거부**한다). 즉
  **새 JSON 하나가 늘어나는 것만으로** 모든 `numbers_*.json` 기준선이 묵은 것이 된다.
  ⇒ 이 자를 `--write` 로 **처음** 돌린 뒤에는 기준선을 **다시 떠라**:
      python apps/web/measure/numbers.py --tag base
  ⇒ 그래서 2026-11-30 세션은 **일부러 `--write` 를 안 돌렸다** — 그 판의 스냅샷·DOM
    비교가 아직 안 끝났고, 자료를 그 밑에서 움직이면 비교가 뜻을 잃는다.

★★★ **왜 이 파일이 있나** — `docs/AMEND_sleeve_5050_2026-11-30.md` 조항 (1).
  슬리브는 등록 두 장 위에 서 있고 둘이 부딪쳤다: 거시 등록은 「판정일까지 열지 말 것」,
  슬리브 등록은 「동결 이후의 손익만 판정에 쓴다」 ⇒ 둘을 다 지키면 **아무것도 쌓이지
  않는다.** 실측 2026-11-30: 원장 줄 1개 · 채점 0 · 테마 입력이 2026-09-07 에서 멈춤.
  [OWNER 2026-11-30] 개정: **계기는 매일 돈다 · 지문은 그대로 · 채점된 손익은 가린다.**

★★★ **이 자는 «등록된 규칙을 집행»한다 — 규칙을 바꾸지 않는다.**
  날짜도 창도 **인자가 없다.** 고를 자리를 안 만든 것이 설계다 — 사람이 창을 고를 수
  있으면 그 순간 「언제부터 받을까」가 선택이 되고, 그것이 사전등록이 막으려던 바로 그것이다.

── 지문 — 손대면 안 되는 둘 ─────────────────────────────────────────────────
`03_data/krw-macro-vintage/PREREG.sha256` 가 **`src/build_themes.py` 와 `src/pull_oecd.py`
자체를 지문으로** 잡는다(+ `PREREG.md` 와 `cta_macro*.py` 넷 = 일곱).
⇒ 이 자는 그 둘을 **고치지 않고 그대로 부른다**(`subprocess`), 그리고 **부르기 전후로
  일곱을 대사한다.** 하나라도 어긋나면 **쓰지 않고 죽는다** — 개정 조항 (2)가
  「지문이 바뀌면 그날부터 등록 무효」이므로, 어긋난 채로 값을 쌓으면 **무효인 줄을
  쌓는 것**이 된다.

── 왜 `pull_ecos.py` 를 안 부르나 (실측 2026-11-30) ──────────────────────────
`03_data/ktb-supply/src/pull_ecos.py` 는 **끝 날짜가 `20260903` 으로 박혀 있고**
산출을 **`src/` 에** 쓴다(소비자는 `out/` 를 읽는다). 그대로 부르면 **같은 낡은 창**이
다시 나오고, 고쳐서 부르면 남의 레인 코드를 이 레인이 바꾸는 것이 된다.
⇒ **그 자를 안 건드리고** 같은 표·같은 항목코드·같은 스키마로 `out/` 의 파일을 **여기서**
  갱신한다. 계약은 **파일**이다(`build_themes.py` 가 읽는 것이 그 파일이므로).
  ⚠ 항목코드는 `pull_ecos.py` 에서 **그대로 옮겨 적었다** — 두 자리에 같은 수가 있으므로
    저쪽이 코드를 고치면 여기가 낡는다. 저쪽을 고칠 사람은 이 주석을 보고 같이 고쳐라.

── NEER 은 저쪽 자를 그대로 부른다 ──────────────────────────────────────────
`03_data/krw-neer/src/pull_neer.py` 는 요청 창이 `20301231` 까지 넉넉하고 산출을 `out/`
에 바르게 쓴다 ⇒ **고칠 것이 없다.** 지문 대상도 아니다.
⚠ 다만 **월별 수출 가중치는 빈티지가 0개**다 — 개정 §1(4)가 적은 **유일한 실질 이탈**이고
  소급 구간(2026-09-08~11-27)에만 있다. 이 자가 도는 날부터의 값은 PIT 다.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent


def _project() -> Path:
    """`03_data` 를 들고 있는 조상 — **깊이를 세지 않는다.**

    워크트리(`02_apps/argus-muninn-l2/apps/web/scripts`)와 메인 체크아웃이 같은 깊이라
    `parents[4]` 로도 맞지만, 레인 워크트리가 다른 자리에 생기면 조용히 틀린 폴더를
    가리킨다(처음에 `parents[3]` 으로 적어 `02_apps/03_data` 를 찾다 죽었다).
    """
    for p in HERE.parents:
        if (p / "03_data" / "krw-macro-vintage").is_dir():
            return p
    raise RuntimeError(f"03_data/krw-macro-vintage 를 조상에서 못 찾았다: {HERE}")


PROJECT = _project()
LANE = PROJECT / "03_data" / "krw-macro-vintage"
SHA = LANE / "PREREG.sha256"
NEER = PROJECT / "03_data" / "krw-neer"
SUPPLY = PROJECT / "03_data" / "ktb-supply"
RATES_CSV = SUPPLY / "out" / "ecos_daily_rates.csv"
THEMES_CSV = LANE / "out" / "macro_themes_daily.csv"
NEER_CSV = PROJECT / "03_data" / "krw-neer" / "out" / "krw_neer_daily.csv"
OUT = HERE.parent / "public" / "data" / "sleeve_inputs.json"
#: ★ 결정 A — **엔진이 읽는 사본**과 그것을 옮기는 자. [2026-12-02]
#:   `sauron-v2/backend/app/momentum.py:96` 의 `THEMES_CSV` 와 **같은 자리**여야 한다.
ARGUS = HERE.parent.parent.parent          # apps/web/scripts → argus
SYNC = ARGUS / "tools" / "sync_macro_themes.py"

#: ★ 원장과 개정 글은 **sauron-v2 의 «모가지» 체크아웃**에 있다 — 라이브 `:8200` 이 읽는
#:   자리다. 이 레인의 작업 가지가 아니라 그쪽을 본다.
SV2 = PROJECT / "02_apps" / "sauron-v2"
AMEND = SV2 / "docs" / "AMEND_sleeve_5050_2026-11-30.md"
#: ★★★ **재등록**이 개정 1 을 대체했다 (2026-11-30). 원장 단계가 기다리는 것은 이제
#:   이 문서다 — 개정만 있고 재등록이 없는 체크아웃에서 돌면 **옛 규칙으로** 채운다.
REREG = SV2 / "docs" / "REREG_sleeve_2026-11-30.md"
#: 집행표 — `sleeve_monitor.scale_path()` 가 **날짜 색인**을 여기서 받는다.
EXEC_CSV = SV2 / "backend" / "output" / "sleeve_execution_daily.csv"
LEDGER = SV2 / "backend" / "output" / "sleeve_daily_ledger.json"
#: ★★★ 소급 시작일 = **재등록의 평가창 시작**. **인자가 아니다** — 고를 자리를 안 만든다.
#:
#:   앞 판은 `2026-09-08`(개정 1 의 소급 시작)이었다. 재등록이 2026-09-15 등록을
#:   **무효**로 돌리면서 그 앞은 전부 **이력**이 됐고, W4 를 걷은 뒤로는 그 구간이
#:   **채워질 수 있게** 됐다(겹치는 날 7 → 58). 그대로 뒀으면 바퀴가 돌자마자
#:   **무효 구간 51일을 새로 적었을 것**이다 — 규칙을 바꾼 뒤 옛 구간을 새 규칙으로
#:   다시 채우는 것이고, 재등록 §1 이 그걸 금지한다.
#:   ⇒ 창 시작부터만 채운다. `sleeve_monitor.REREG_START` 와 **같은 수**여야 한다.
BACKFILL_FROM = "2026-11-30"

ECOS_BASE = "https://ecos.bok.or.kr/api/StatisticSearch"
ECOS_TABLE = "817Y002"                         # 시장금리(일별)
#: `pull_ecos.py::DAILY` 를 **그대로** 옮겼다(위 머리말의 ⚠ 참조).
DAILY = {
    "call_1d": "010101000",
    "kofr": "010901000",
    "cd_91d": "010502000",
    "cp_91d": "010503000",
    "msb_91d": "010400000",
    "msb_1y": "010400001",
    "msb_2y": "010400002",
    "ktb_1y": "010190000",
    "ktb_2y": "010195000",
    "ktb_3y": "010200000",
    "ktb_5y": "010200001",
    "ktb_10y": "010210000",
    "ktb_20y": "010220000",
    "ktb_30y": "010230000",
    "ktb_50y": "010240000",
}
#: 요청 창의 시작 — `pull_ecos.py` 와 같다. 끝은 **박지 않는다**(그 자의 병이 그것이다).
T0 = "19950101"


class InputError(RuntimeError):
    """값이 없는 것과 0 인 것을 섞지 않는다."""


def fingerprints() -> list[tuple[str, str, str]]:
    """`(이름, 적힌 해시, 지금 해시)` — 경로는 `PREREG.sha256` 의 꼴을 그대로 읽는다."""
    out: list[tuple[str, str, str]] = []
    for line in SHA.read_text(encoding="utf-8").splitlines():
        m = re.match(r"([0-9a-fA-F]{64})\s+\*?(.+)", line.strip())
        if not m:
            continue
        want, name = m.group(1).lower(), m.group(2).strip()
        p = (LANE / name.replace("\\", "/")).resolve()
        got = hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else "(없다)"
        out.append((name, want, got))
    if not out:
        raise InputError(f"지문 목록이 비었다: {SHA}")
    return out


def check_fingerprints(when: str) -> None:
    """어긋나면 **죽는다** — 무효인 줄을 쌓지 않는다(개정 §1(2))."""
    bad = [(n, w, g) for n, w, g in fingerprints() if w != g]
    n = len(fingerprints())
    if bad:
        lines = "\n".join(f"    {n}\n      적힌 {w}\n      지금 {g}" for n, w, g in bad)
        raise InputError(
            f"⛔ 지문이 어긋났다 ({when}) — {len(bad)}/{n}\n{lines}\n"
            "   개정 §1(2): 지문이 바뀌면 **그날부터 등록이 무효**다. 값을 쌓지 않는다."
        )
    print(f"  지문 {n}/{n} 일치 ({when})")


def ecos(table: str, cycle: str, t0: str, t1: str, item: str, n: int = 100000) -> pd.DataFrame:
    key = os.environ.get("ECOS_API_KEY")
    if not key:
        raise InputError("ECOS_API_KEY 가 환경에 없다. 기본값으로 때우지 않는다.")
    url = f"{ECOS_BASE}/{key}/json/kr/1/{n}/{table}/{cycle}/{t0}/{t1}/{item}"
    with urllib.request.urlopen(url, timeout=90) as r:
        j = json.loads(r.read().decode("utf-8"))
    if "StatisticSearch" not in j:
        raise InputError(f"{table}/{item}: {str(j)[:200]}")
    return pd.DataFrame(j["StatisticSearch"]["row"])


def pull_rates(t1: str) -> pd.DataFrame:
    frames = {}
    for name, code in DAILY.items():
        d = ecos(ECOS_TABLE, "D", T0, t1, code)
        s = pd.Series(
            pd.to_numeric(d["DATA_VALUE"], errors="coerce").values,
            index=pd.to_datetime(d["TIME"], format="%Y%m%d"),
            name=name,
        )
        frames[name] = s[~s.index.duplicated(keep="last")].sort_index()
        time.sleep(0.25)
    df = pd.DataFrame(frames)
    df.index.name = "date"
    #   열 순서를 **기존 파일과 같게** 둔다 — `build_themes.py` 는 이름으로 읽지만
    #   사람이 두 판을 diff 할 때 열이 섞이면 아무것도 안 보인다.
    return df[list(DAILY)]


def _last_date(path: Path, col: str = "date") -> str | None:
    if not path.exists():
        return None
    try:
        return str(pd.read_csv(path, usecols=[col], encoding="utf-8-sig")[col].max())[:10]
    except (OSError, ValueError, KeyError):
        return None


def _run_sleeve_execution(write: bool) -> dict:
    """집행표(`output/sleeve_execution_daily.csv`)를 **원장 앞에서** 다시 굽는다.

    ★★★ **왜 생겼나** [OWNER 2026-12-02 · INPUT-FIX 1d]. 원장이 새 평가창의 첫 두 봉
      (2026-11-30·12-01)을 **한 줄도** 안 적고 있었고, 바퀴는 매일 rc 0 이었다.
      까닭은 `sleeve_daily.backfill()` 의 적격일이 세 경로의 교집합인데(실측 2026-12-02)

          se.real_pv01()          → 2026-12-01
          se.sleeve_dv01_path()   → 2026-12-01
          sm.scale_path()         → **2026-11-27**   ← 이것이 구속한다
          교집합                   → 2026-11-27

      `scale_path()` 는 W4 를 제대로 걷었는데(배율 늘 1.0) **날짜 색인을
      `output/sleeve_execution_daily.csv` 파일에서 받는다.** 그 파일을 쓰는 자는
      손으로 돌리는 `python -m scripts.sleeve_execution` **하나**이고 밤 바퀴에도
      예약작업에도 없었다 ⇒ 마지막 행이 2026-11-27 에 멎었고, `frm`(= 재등록 창
      시작 2026-11-30)이 그보다 뒤라 **「아직」 갈래**가 켜져 조용히 0 을 돌려줬다.
    ⇒ 집행표를 **원장 앞에서** 굽는다. 그러면 교집합이 자료의 마지막 세션까지 가고
      「아직」은 **진짜 아직일 때만** 켜진다.

    ⚠ `:8200` 을 **안 탄다** — `sleeve_execution` 은 MariaDB 와 레인 파일만 읽는다
      (실측: `real_pv01` 2.5초 · `sleeve_dv01_path` 8.4초). 그래서 이 단계는 백엔드
      재기동과 무관하게 돈다.
    ⚠ 원장 줄을 **쓰지 않는다** — 그건 [원장] 단계(`sleeve_daily`)의 일이고, 그쪽이
      재등록 창을 본다. 이 단계는 그 입력을 신선하게 만들 뿐이다.
    ⚠ 실패는 **이 바퀴를 세우지 않는다.** 집행표가 안 갱신되면 원장이 「아직」으로
      남고(1d 둘째 고침 뒤에는 **rc 가 울린다**), 거짓이 화면에 서는 길은 없다.
    """
    #   마른 실행에서도 **지금 집행표가 어디까지 서 있나**는 적는다 — 그 한 수가
    #   원장의 「아직」을 설명한다.
    def _exec_last() -> str | None:
        if not EXEC_CSV.exists():
            return None
        try:
            return str(pd.read_csv(EXEC_CSV, encoding="utf-8-sig",
                                   index_col=0).index.max())[:10]
        except (OSError, ValueError, KeyError):
            return None

    if not write:
        return {"ran": False, "why": "--write 가 아니다", "lastRow": _exec_last()}
    cmd = [sys.executable, "-u", "-m", "scripts.sleeve_execution"]
    r = subprocess.run(cmd, cwd=str(SV2 / "backend"), capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    tail = [t for t in (r.stdout or "").splitlines() if t.strip()][-3:]
    for x in tail:
        print("  " + x)
    out = {"ran": True, "rc": r.returncode, "lastRow": _exec_last()}
    if r.returncode:
        #   세우지는 않지만 **적는다** — 조용히 지나가면 원장이 왜 비었는지 다시 못 찾는다.
        out["why"] = ((r.stderr or "").strip() or "stdout 참조")[:300]
        print(f"  ⛔ rc {r.returncode} — 집행표가 안 갱신됐다. 원장이 「아직」으로 남는다")
    return out


def _append_ledger(write: bool) -> dict:
    """원장 한 줄 붙이기 — **개정이 라이브 체크아웃에 닿았을 때만** 돈다.

    ★★★ **왜 조건이 붙나.** 개정 글과 소급 코드는 지금 `sauron-v2` 의 **작업 가지**에만
      있고(푸시 안 함 · 오너 검토 전), 라이브 `:8200` 은 **모가지 체크아웃**을 읽는다.
      조건 없이 돌리면 **개정이 승인되기 전에** 그 체크아웃의 원장에 줄을 쓴다 —
      사전등록 원장에 그런 짓은 되돌릴 수 없다.
    ⇒ 저쪽에 개정 글이 **있을 때만** 돈다. 없으면 **까닭을 적고 건너뛴다**(조용히
      넘어가지 않는다). 가지가 머지되는 날 이 단계가 **저절로** 살아난다.
    """
    if not REREG.exists():
        why = ("재등록 글이 라이브 체크아웃에 없다 — `docs/REREG_sleeve_2026-11-30.md` 가 "
               "머지되면 이 단계가 저절로 돈다")
        print(f"  건너뜀 — {why}")
        return {"ran": False, "why": why}
    cmd = [sys.executable, "-u", "-m", "scripts.sleeve_daily",
           "--backfill-from", BACKFILL_FROM] + ([] if write else ["--dry"])
    r = subprocess.run(cmd, cwd=str(SV2 / "backend"), capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    for x in [t for t in (r.stdout or "").splitlines() if t.strip()][-4:]:
        print("  " + x)
    if r.returncode:
        raise InputError(f"sleeve_daily rc {r.returncode}")
    return {"ran": True, "why": None}


def _sync_engine_copy(write: bool) -> dict:
    """레인 테마 CSV → **엔진이 읽는 사본**. 판정은 `tools/sync_macro_themes.py` 가 한다.

    rc 0 = 복사했거나 할 일이 없었다 · rc 3 = 겹치는 날이 갈려 **스스로 멈췄다**
    (실패가 아니다 — 아래 까닭) · 그 밖 = 형제 단계들과 같이 **던진다**.
    """
    cmd = [sys.executable, "-u", str(SYNC), "--json"] + (["--apply"] if write else [])
    r = subprocess.run(cmd, cwd=str(ARGUS), capture_output=True, text=True,
                       encoding="utf-8", errors="replace")
    out: dict = {"rc": r.returncode, "verdict": "", "ranWrite": write}
    for ln in (r.stdout or "").splitlines():
        if ln.startswith("SYNC_THEMES_JSON "):
            d = json.loads(ln.split(" ", 1)[1])
            out.update({k: d.get(k) for k in ("src", "dst", "srcContent", "dstContent",
                                              "overlapDays", "cellsCompared",
                                              "diffCount", "noiseCount")})
            out["engineFile"] = d.get("dst")
    if r.returncode == 3:
        out["verdict"] = "멈췄다 — 겹치는 날의 값이 갈렸다(사람이 봐야 한다)"
    elif r.returncode == 0:
        out["verdict"] = "복사했다" if write else "비교만 했다(--write 없음)"
        if write and out.get("dst"):
            #   **쓴 뒤의 사본**을 다시 재서 적는다 — 「복사했다」가 아니라 무엇이 됐나.
            out["dstContentAfter"] = _last_date(Path(out["dst"]))
    else:
        raise InputError(f"sync_macro_themes.py rc {r.returncode}\n"
                         f"{(r.stderr or '')[:600]}")
    return out


def _receipt(ledger_run: dict) -> dict:
    """영수증 — **기준일과 셈**만. 값·부호·손익은 **한 개도** 안 담는다(개정 §1(3))."""
    led = {"rows": 0, "last": None, "scoredRows": 0}
    if LEDGER.exists():
        try:
            rows = json.loads(LEDGER.read_text(encoding="utf-8")).get("rows") or []
            led = {"rows": len(rows),
                   "last": rows[-1].get("date") if rows else None,
                   "scoredRows": sum(1 for r in rows if r.get("scored"))}
        except (OSError, ValueError):
            led["why"] = "원장을 읽지 못했다"
    fp = fingerprints()
    return {
        "generated": pd.Timestamp.now().isoformat(timespec="seconds"),
        "registration": "docs/REREG_sleeve_2026-11-30.md",
        "registrationLanded": REREG.exists(),
        "windowStart": BACKFILL_FROM,
        "amendment": "docs/AMEND_sleeve_5050_2026-11-30.md (재등록이 대체)",
        "amendmentLanded": AMEND.exists(),
        "themesAsOf": _last_date(THEMES_CSV),
        "ratesAsOf": _last_date(RATES_CSV),
        "neerAsOf": _last_date(NEER_CSV),
        "fingerprints": {"total": len(fp),
                         "match": sum(1 for _n, w, g in fp if w == g)},
        "ledger": led,
        "ledgerRun": ledger_run,
        #: 개정 §1(4) — **이탈은 하나**다. 화면이 이 글을 그대로 적을 수 있게 둔다.
        "pit": {
            "cycle": "OECD EDITION 빈티지 — 진짜 PIT",
            "policy": "고시 금리 — 개정 안 됨 ⇒ 개정치 = PIT",
            "risk": "지수 종가·고시 금리 — 개정 안 됨 ⇒ 개정치 = PIT",
            "trade": "환율은 개정치 = PIT · 월별 수출 가중치는 빈티지 0개 (이탈)",
        },
        #: ⛔ **여기에 손익을 담지 않는다.** 담으면 개정 §1(3)을 이 파일이 깬다.
        #:   지키는 자: `apps/web/guards/sleeve.test.ts`.
        "noScoredPnl": True,
    }


def main(argv: list[str]) -> int:
    write = "--write" in argv
    #   끝 날짜는 **오늘**이다 — 인자가 없다(위 머리말).
    t1 = pd.Timestamp.today().strftime("%Y%m%d")

    print("[0/7] 지문")
    check_fingerprints("시작")

    print(f"[1/7] ECOS 시장금리(일별) → {RATES_CSV.relative_to(PROJECT)}")
    before = None
    if RATES_CSV.exists():
        before = pd.read_csv(RATES_CSV, encoding="utf-8-sig")
        print(f"  전: {len(before):,}행 · {before['date'].min()} ~ {before['date'].max()}")
    rates = pull_rates(t1)
    print(f"  후: {len(rates):,}행 · {rates.index.min().date()} ~ {rates.index.max().date()}")
    if write:
        rates.to_csv(RATES_CSV, encoding="utf-8-sig")
        print("  썼다")

    print("[2/7] NEER — 저쪽 자를 그대로 부른다")
    if write:
        r = subprocess.run([sys.executable, "-u", str(NEER / "src" / "pull_neer.py")],
                           cwd=str(NEER), capture_output=True, text=True,
                           encoding="utf-8", errors="replace")
        print("\n".join("  " + x for x in (r.stdout or "").splitlines()[-6:]))
        if r.returncode:
            raise InputError(f"pull_neer.py rc {r.returncode}\n{(r.stderr or '')[:600]}")
    else:
        print("  (건너뜀 — `--write` 가 없다)")

    print("[3/7] OECD 빈티지 + 테마 — **지문 그대로** 부른다")
    if write:
        for script in ("pull_oecd.py", "build_themes.py"):
            r = subprocess.run([sys.executable, "-u", str(LANE / "src" / script)],
                               cwd=str(LANE), capture_output=True, text=True,
                               encoding="utf-8", errors="replace")
            print(f"  [{script}]")
            print("\n".join("    " + x for x in (r.stdout or "").splitlines()[-5:]))
            if r.returncode:
                raise InputError(f"{script} rc {r.returncode}\n{(r.stderr or '')[:600]}")
        check_fingerprints("끝")
    else:
        print("  (건너뜀 — `--write` 가 없다)")

    #   ★★★ **[4/7] 엔진 사본 동기화** — 2026-12-02 신설 [OWNER 결정 A].
    #     까닭: `sauron-v2/backend/app/momentum.py:96` 의 `THEMES_CSV` 는 레인이 아니라
    #     **`backend/data/` 의 사본**을 읽는다. 그 주석은 「아침 굽기가 레인에서 여기로
    #     복사한다」고 적어 뒀지만 복사하는 스크립트가 **어디에도 없었고**, 그 파일은
    #     2026-09-09 에 한 번 커밋된 픽스처였다(`caa6bff9`). 84일간 엔진은 9월 자료로
    #     거시 부호를 냈고 덤프는 **레인의 날짜**를 그 위에 찍었다 — 「묶은 값에 신선한
    #     날짜」를 막으려 넣은 덮어쓰기가 **거꾸로 세탁**을 했다.
    #   ⇒ 레인 CSV 를 받은 **바로 뒤**가 복사할 자리다. 아래 `momentum_sleeve` 단계는
    #     `:8200` 이 **이미 구운 것**을 받아 오므로, 사본이 먼저 서야 같은 날 수가 맞는다.
    #   ⚠ **승인 플래그(`--accept-overlap-diff`)를 안 붙인다** — 그래야 레인이 과거를
    #     다시 쓰는 날 밤에 복사가 **스스로 멈춘다**.
    #   ⚠ 멈춤(rc 3)은 **이 단계를 실패로 만들지 않는다.** 복사가 안 되면 엔진 사본의
    #     내용일이 그대로이고, 레지스트리가 **그 사본**을 재므로(결정 B) 신선도가
    #     `stale` 로 떨어져 `momentum_sleeve` 의 `blend` 문이 **스스로 닫힌다** ⇒ 거짓이
    #     화면에 서는 길이 없다. 그래서 영수증에 적고 지나간다.
    print("[4/7] 엔진 사본 — 레인 → sauron-v2/backend/data")
    sync = _sync_engine_copy(write)
    print(f"  {sync['verdict']} · 레인 {sync.get('srcContent')} → 엔진 "
          f"{sync.get('dstContentAfter') or sync.get('dstContent')}"
          f" · 겹침 {sync.get('cellsCompared')}칸 중 갈린 칸 {sync.get('diffCount')}")

    #   ★★★ **[5/7] 집행표** — 2026-12-02 신설 [OWNER 1d]. **원장보다 먼저**여야 한다
    #     (위 `_run_sleeve_execution` 머리에 그 까닭과 실측).
    print("[5/7] 집행표 — scale_path 의 날짜 색인을 밀어 둔다")
    sleeve_exec = _run_sleeve_execution(write)
    print(f"  rc {sleeve_exec.get('rc')} · 집행표 마지막 행 {sleeve_exec.get('lastRow')}")

    print("[6/7] 원장 — 개정이 «라이브 체크아웃»에 닿았나")
    ledger_run = _append_ledger(write)

    print("[7/7] 영수증")
    receipt = _receipt(ledger_run)
    #   ★ 복사의 결과를 **영수증에** 싣는다 — 한 바퀴가 무엇을 했나가 파일로 남는다.
    receipt["engineCopy"] = sync
    receipt["sleeveExecution"] = sleeve_exec
    print(f"  테마 입력 마지막 날짜 **{receipt['themesAsOf']}** · "
          f"금리 {receipt['ratesAsOf']} · NEER {receipt['neerAsOf']}")
    led = receipt["ledger"]
    print(f"  원장 줄 {led['rows']} · 마지막 {led['last']} · 채점 {led['scoredRows']}")
    if write:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(receipt, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"  → public/data/{OUT.name}")
    else:
        print("  (건너뜀 — `--write` 가 없다)")
    return 0




if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except InputError as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1) from exc
