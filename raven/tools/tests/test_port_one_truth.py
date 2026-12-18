# -*- coding: utf-8 -*-
"""포트는 **한 수**인가 [5.6 S4].

    python -m pytest tools/tests -q

★★★ **왜 생겼나.** `huginn-server/config.toml` 은 `8300` 이고 **도는 서버와 제품은
  `8380`** 이었다(실측 2026-11-30) — `tools/register_raven_tasks.ps1` 이 uvicorn
  명령줄에 `--port 8380` 을 주고 `apps/web-astryx/.env.local` 의
  `RAVEN_HUGINN_BASE` 도 `:8380` 이다. 그래서 **config 를 먼저 읽은 자**(검사·문서·
  시험)는 늘 「서버가 꺼졌다」를 봤고, 5.5 는 그 갈림을 찾고도 **못 닫았다**.

★ 이 못이 지키는 것: 그 셋이 **같은 수**인가. 그리고 `start.ps1` 이 **네 번째 수**를
  만들지 않는가(그 파일은 config 를 읽는다).
⚠ `.env.local` 은 git 이 안 쫓는다(체크아웃마다 다르다) ⇒ 없으면 건너뛴다. 없는
  파일을 못으로 박으면 새 clone 에서 **까닭 없이** 빨개진다.
"""

from __future__ import annotations

import io
import pathlib
import re

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
CFG = ROOT / 'huginn-server' / 'config.toml'
START = ROOT / 'huginn-server' / 'start.ps1'
TASKS = ROOT / 'tools' / 'register_raven_tasks.ps1'
ENVL = ROOT / 'apps' / 'web-astryx' / '.env.local'


def _config_port() -> int:
    body = io.open(CFG, encoding='utf-8').read()
    m = re.search(r'(?ms)^\[server\].*?^\s*port\s*=\s*(\d+)', body)
    assert m, 'config.toml 에 [server] port 가 없다'
    return int(m.group(1))


def test_the_config_is_the_running_port():
    assert _config_port() == 8380, (
        '도는 서버는 8380 이다 — config 가 다른 수면 검사기가 늘 「꺼졌다」를 본다')


def test_start_ps1_reads_the_port_instead_of_holding_a_second_copy():
    """★★★ **두 번째 수를 만들지 않는다.** 이 리포가 여섯 번 밟은 그 모양이다."""
    body = io.open(START, encoding='utf-8-sig').read()
    assert 'config.toml' in body, 'start.ps1 이 설정을 안 읽는다'
    assert '--port $port' in body, '포트를 변수로 안 넘긴다'
    #   어떤 네 자리 포트도 **글자로** 들고 있으면 안 된다(127.0.0.1 은 센다).
    stray = [n for n in re.findall(r'--port\s+(\d+)', body)]
    assert not stray, f'start.ps1 에 박힌 포트가 있다: {stray}'


def test_the_scheduled_task_uses_the_same_port():
    body = io.open(TASKS, encoding='utf-8-sig').read()
    m = re.search(r'\$HuginnPort\s*=\s*(\d+)', body)
    assert m, 'register_raven_tasks.ps1 에서 $HuginnPort 를 못 찾았다'
    assert int(m.group(1)) == _config_port()


@pytest.mark.skipif(not ENVL.exists(), reason='.env.local 은 체크아웃마다 다르다')
def test_the_product_points_at_the_same_port():
    body = io.open(ENVL, encoding='utf-8').read()
    m = re.search(r'(?m)^RAVEN_HUGINN_BASE=\S*?:(\d+)\s*$', body)
    assert m, '.env.local 에 RAVEN_HUGINN_BASE 가 없다'
    assert int(m.group(1)) == _config_port()
