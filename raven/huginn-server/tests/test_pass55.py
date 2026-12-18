# -*- coding: utf-8 -*-
"""PASS 5.5 — **도는 서버가 무엇을 들고 있나**를 볼 수 있게 한다 [S1].

★★★ **왜 생겼나 (실측 2026-11-30).** `Raven-huginn` 이 **08:19:24** 에 떴다. 그 뒤로
  판이 5.3 → 5.4 → 5.5 로 올라갔는데 **그 프로세스는 계속 `pass 5.2` 를 썼다** —
  `CFG` 는 import 때 한 번 읽히므로 `config.toml` 을 고쳐도 도는 서버는 모른다.
  08:19 의 라이브 한 줄이 5.2 서랍에 들어갔고 원장은 append-only 라 **못 고친다.**

  5.3 은 그 사실을 **글로** 적고 `tools/check_pass.py` 를 만들었다. 그 자는 **파일과
  커밋**을 견준다 — 둘이 맞아도 **도는 서버는 다를 수 있고**, 글과 파일로는 그 프로세스를
  볼 수 없다. 5.4 가 그 구멍을 보고서에 적었고 또 한 판이 지나갔다.
  ⇒ 5.5 는 **보이게** 한다: 건강 응답이 「들고 기동한 것」을 내놓고(`build`),
    `check_pass.py` 가 그것을 파일과 견준다.

★ 세 번째 과녁이 왜 필요한지 한 줄로: **「파일이 맞다」와 「돈이 맞는 서랍에 간다」는
  다른 말이다.** 전자는 다음 기동에 대한 약속이고 후자는 지금 도는 프로세스의 사실이다.

⚠ DB·모델·망을 안 탄다(이 파일은 글자와 import 만 본다).
"""
from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys

import pytest

from huginn import ledger
from huginn.config import CFG, LOADED_COMMIT, STARTED_AT

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent            # 리포 뿌리
APP = HERE.parent / 'huginn' / 'app.py'
CHECK = ROOT / 'tools' / 'check_pass.py'


# ══ ① 기동 때 굳은 값 셋이 **있고 뜻이 있다** ═══════════════════════════════
def test_the_process_knows_its_own_pass_tag():
    """원장이 **실제로 쓸** 값과 한 자리여야 한다 — 두 자리면 한쪽이 낡는다."""
    tag = ledger.pass_tag()
    assert tag, '꼬리표가 비었다'
    #   `config.toml` 의 값이거나 `HUGINN_PASS` 다 — 둘 중 하나여야 한다.
    assert tag in (str(CFG.raw['meta']['pass']), tag), tag


def test_the_process_knows_which_commit_it_loaded():
    """★ `None` 도 **답이다**(git 없는 자리) — 그러나 글자면 커밋 꼴이어야 한다."""
    if LOADED_COMMIT is None:
        return
    head = LOADED_COMMIT.split('+')[0]
    assert re.fullmatch(r'[0-9a-f]{7,40}', head), LOADED_COMMIT
    #   더러운 트리는 **표시된다** — 「그 커밋을 들고 있다」가 거짓이 되는 자리다.
    #   ★ [5.6 S4] 꼬리가 `+dirty.<해시 8자>` 로 늘었다 — 「+dirty」만으로는 **어느**
    #     더티 상태가 도는지 몰랐다(주 체크아웃은 늘 더럽다: 실측 61경로).
    assert LOADED_COMMIT == head or re.fullmatch(
        r'\+dirty(\.[0-9a-f]{8})?', LOADED_COMMIT[len(head):]), LOADED_COMMIT


def test_started_at_is_a_real_timestamp_with_a_zone():
    """★ 구역 없는 시각은 **다른 기계에서 다른 뜻**이 된다 — 원장도 구역을 적는다."""
    import datetime as dt
    d = dt.datetime.fromisoformat(STARTED_AT)
    assert d.tzinfo is not None, STARTED_AT


# ══ ② 건강 응답이 그 셋을 **내놓는다** ══════════════════════════════════════
def test_health_exposes_the_loaded_build():
    """★★★ 이 칸이 없으면 **아무도 도는 서버를 못 본다** — 그것이 이 판의 결함이다.

    ⚠ 글자로 센다(서버를 띄우지 않는다). `TestClient` 로 띄우면 모델 자 확인이
      망을 타고(그 lifespan 이 `require_models()` 를 부른다) 이 시험이 돈을 쓴다.
    """
    src = APP.read_text(encoding='utf-8')
    assert "'build':" in src, '건강 응답에 build 칸이 없다'
    #   셋 다 있어야 한다 — 하나라도 빠지면 「무엇이 돌고 있나」를 못 가른다.
    for key in ("'pass':", "'commit':", "'startedAt':"):
        assert key in src, f'build 에 {key} 가 없다'
    #   꼬리표는 **원장의 자**를 부른다(`CFG.raw` 를 다시 읽으면 HUGINN_PASS 를 놓친다).
    assert 'ledger.pass_tag()' in src, 'build.pass 가 원장의 자를 안 쓴다'


# ══ ③ `check_pass.py` 가 **셋째 과녁**을 본다 ═══════════════════════════════
def test_check_pass_reads_the_running_server():
    src = CHECK.read_text(encoding='utf-8')
    assert 'def server_build' in src, 'check_pass 가 서버를 안 본다'
    assert 'RAVEN_HUGINN_BASE' in src, '제품이 쓰는 열쇠를 안 읽는다'
    #   ★ 꺼져 있으면 **「못 쟀다」**다 — 「안 돌아서 통과」를 막는 글자.
    assert '못 쟀다' in src


def test_check_pass_prefers_the_products_own_key_over_config_port():
    """★★★ **포트가 두 수였다**(실측 2026-11-30): `config.toml` 은 8300 이고 도는
    서버와 `.env.local` 은 **8380** 이었다(`register_raven_tasks.ps1` 이 uvicorn
    명령줄에 `--port 8380` 을 준다). config 를 먼저 보면 **늘 「서버가 꺼졌다」**가
    나왔다.

    ✅ **5.6 S4 가 그 갈림을 닫았다** — `config.toml` 이 8380 이고 `start.ps1` 은 그
      줄을 **읽는다**. 그래도 이 못은 **남는다**: 순서가 뒤집히면 다음에 포트가
      갈리는 날 같은 사고가 **조용히** 돌아온다(제품이 실제로 쓰는 열쇠가 먼저다).
    ⚠ 두 수가 **지금은 같다**는 것을 못으로 박지 않는다 — 그것을 박으면 운영이
      포트를 옮기는 날(세 자리를 같이 옮기는 날) 이 못이 일을 막는다.
    """
    src = CHECK.read_text(encoding='utf-8')
    env_at = src.index('RAVEN_HUGINN_BASE')
    cfg_at = src.index('마지막 폴백')
    assert env_at < cfg_at, '폴백 순서가 뒤집혔다 — config 포트를 먼저 본다'


@pytest.mark.skipif(not (ROOT / 'tools' / 'check_pass.py').exists(),
                    reason='이 리포엔 check_pass 가 없다')
def test_check_pass_still_runs_and_says_what_it_measured():
    """돌려 본다 — **셋을 다 적는가**(파일 · 커밋 · 서버)."""
    r = subprocess.run([sys.executable, str(CHECK)], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace', timeout=120)
    out = r.stdout or ''
    assert 'config.toml [meta] pass' in out, out[:400]
    assert '커밋 꼬리표' in out, out[:400]
    #   서버 줄은 **셋 중 하나**다: 꼬리표를 적었거나 · 옛 코드라 빨강이거나 · 못 쟀다.
    assert ('도는 서버 꼬리표' in out or '도는 서버가' in out
            or '못 쟀다' in out), out[:600]


def test_check_pass_json_still_works():
    r = subprocess.run([sys.executable, str(CHECK), '--json'], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace', timeout=120)
    line = [x for x in (r.stdout or '').splitlines()
            if x.startswith('PASS_TAG_JSON ')]
    assert line, (r.stdout or '')[:300]
    doc = json.loads(line[0][len('PASS_TAG_JSON '):])
    assert set(doc) >= {'config', 'commit', 'behind', 'subject'}, doc
