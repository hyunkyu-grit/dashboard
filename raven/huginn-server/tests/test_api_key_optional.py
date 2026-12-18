# -*- coding: utf-8 -*-
"""API 키는 선택이다 — **없어도 뜨고, 없으면 안 부른다** [오너 결정 2026-12-14 · 12-16].

    .venv/Scripts/python -m pytest tests/test_api_key_optional.py -q

★★★ 왜 이 못이 필요한가. 2026-12-18 재부팅 전까지 `:8380` 은 **키를 지우기 전에 뜬
  프로세스**가 메모리로 돌고 있어서 멀쩡해 보였다. 재부팅이 그것을 걷자
  `huginn/config.py` 가 **import 시각에** `MissingCredentials` 로 터졌고, 서버가 아예
  안 떠서 `/api/health` 조차 못 답했다. `Raven-huginn` 은 1분마다 `rc=1`. 그런데 화면
  (`apps/web-astryx/app/(shell)/huginn/_Chat.tsx`)은 「API 키가 설정되지 않았습니다」를
  적는다 — 글과 사실이 갈렸다.

  고친 방향은 「키를 다시 넣기」가 아니다(오너 결정을 뒤집는 일이다).
  **없으면 뜨되 못 부른다**이고, 그 둘을 이 시험이 각각 못질한다.

★ 상류를 **부르지 않는다**($0). 키가 있는 경우도 `verify_models` 를 가로채 「키가
  있을 때는 확인 경로로 간다」만 본다 — 진짜 호출은 이 시험의 일이 아니다.

⚠ 키 값을 **읽지도 찍지도 않는다.** 있나/없나만 본다. `CFG` 를 통째로 바꿔 끼우는
  대신 `anthropic_key` 한 칸만 대역으로 세운다.
"""

from __future__ import annotations

import dataclasses
import pathlib
import re

import pytest
from fastapi.testclient import TestClient

from huginn import app as app_mod
from huginn import config as config_mod
from huginn import ledger, llm

#   ⚠ `TrustedHostMiddleware` 가 `Host:` 를 로컬로 묶는다 ⇒ TestClient 의 기본
#     `http://testserver` 는 400 이다. 그게 맞는 동작이다.
#   ★ 포트는 `config.toml` 하나다.
BASE = f"http://127.0.0.1:{ledger.CFG.server['port']}"
CT = {'content-type': 'application/json'}


@pytest.fixture
def no_key(monkeypatch: pytest.MonkeyPatch):
    """키가 **없는** 판. 값을 쓰지 않고 빈 문자열로 세운다."""
    monkeypatch.setattr(config_mod, 'CFG',
                        dataclasses.replace(config_mod.CFG, anthropic_key=''))
    monkeypatch.setattr(llm, 'CFG', config_mod.CFG)
    monkeypatch.setattr(app_mod, 'CFG', config_mod.CFG)
    monkeypatch.setattr(llm, '_VERIFIED', None)


@pytest.fixture
def with_key(monkeypatch: pytest.MonkeyPatch):
    """키가 **있는** 판. 진짜 키가 아니라 자리표시자다 — 상류는 안 부른다."""
    monkeypatch.setattr(config_mod, 'CFG',
                        dataclasses.replace(config_mod.CFG,
                                            anthropic_key='placeholder-not-a-key'))
    monkeypatch.setattr(llm, 'CFG', config_mod.CFG)
    monkeypatch.setattr(app_mod, 'CFG', config_mod.CFG)
    monkeypatch.setattr(llm, '_VERIFIED', None)


# ── ① 키가 없어도 **설정이 읽힌다** ──────────────────────────────────────────
def test_env_without_api_key_loads() -> None:
    """`.env` 에 DB 다섯만 있어도 `_read_env` 가 터지지 않는다."""
    assert config_mod.API_KEY_ENV not in config_mod.REQUIRED_ENV_KEYS
    assert set(config_mod.REQUIRED_ENV_KEYS) <= set(config_mod.ENV_KEYS)
    #   DB 자격이 하나라도 비면 **여전히** 터져야 한다. 그 가드는 안 풀었다.
    assert 'HUGINN_DB_PASSWORD' in config_mod.REQUIRED_ENV_KEYS


def test_has_api_key_tells_presence_only(no_key, with_key) -> None:  # noqa: ARG001
    """`has_api_key` 는 참·거짓만 준다. (두 픽스처 중 뒤의 것이 이긴다)"""
    assert config_mod.CFG.has_api_key is True
    assert dataclasses.replace(config_mod.CFG, anthropic_key='').has_api_key is False


# ── ② 키가 없으면 **상류를 안 부른다** ───────────────────────────────────────
def test_verify_models_does_not_call_out_without_key(no_key, monkeypatch) -> None:  # noqa: ARG001
    """`CLIENT.models.list` 가 **한 번도** 안 불린다."""
    called: list[int] = []

    class _Boom:
        def list(self, **_kw):
            called.append(1)
            raise AssertionError('키가 없는데 상류를 불렀다')

    monkeypatch.setattr(llm.CLIENT, 'models', _Boom())
    with pytest.raises(llm.ApiKeyAbsent):
        llm.verify_models()
    assert called == []
    #   ⚠ 캐시에 남으면 키를 넣고 띄워도 영영 「없다」로 센다.
    assert llm._VERIFIED is None


def test_verify_models_reaches_the_client_with_key(with_key, monkeypatch) -> None:  # noqa: ARG001
    """키가 있으면 확인 경로로 **간다**(여기서 대역이 받는다)."""
    seen: list[int] = []

    class _Listed:
        def list(self, **_kw):
            seen.append(1)
            return type('R', (), {'data': []})()

    monkeypatch.setattr(llm.CLIENT, 'models', _Listed())
    #   모델 자가 하나도 없는 목록이므로 전부 False 로 센다 — 부른 것이 요점이다.
    assert llm.verify_models() == {m: False for m in config_mod.CFG.model_ids}
    assert seen == [1]


# ── ③ `/api/health` 는 **뜬 채로 200** 이고 까닭을 적는다 ────────────────────
def _health(monkeypatch) -> dict:
    """건강 응답 하나. DB 와 모델 확인은 대역으로 — 이 시험의 과녁이 아니다."""
    monkeypatch.setattr(app_mod.READER, 'ok', lambda: (True, 1.0, 'ok'))
    monkeypatch.setattr(app_mod.tools, 'freshness', lambda: {'ok': True, 'data': []})
    monkeypatch.setattr(app_mod.tools, 'grants', lambda: {})
    with TestClient(app_mod.app, base_url=BASE) as c:
        r = c.get('/api/health')
    assert r.status_code == 200
    return r.json()


def test_health_200_and_says_the_key_is_missing(no_key, monkeypatch) -> None:  # noqa: ARG001
    body = _health(monkeypatch)
    assert body['apiKey'] == {
        'present': False,
        'envVar': config_mod.API_KEY_ENV,
        'detail': config_mod.API_KEY_ABSENT_DETAIL,
    }
    assert body['models']['error'] == config_mod.API_KEY_ABSENT_WHAT
    #   ⚠ 값이 샐 자리가 없는지 — 응답 어디에도 키가 아니어야 한다.
    assert 'placeholder-not-a-key' not in repr(body)


def test_health_unchanged_with_key(with_key, monkeypatch) -> None:  # noqa: ARG001
    monkeypatch.setattr(llm, 'verify_models',
                        lambda: {m: True for m in config_mod.CFG.model_ids})
    monkeypatch.setattr(app_mod, 'verify_models', lambda: {
        m: True for m in config_mod.CFG.model_ids})
    monkeypatch.setattr(app_mod, 'require_models', lambda: None)
    body = _health(monkeypatch)
    assert body['apiKey']['present'] is True
    assert body['apiKey']['detail'] is None
    assert body['models']['error'] is None
    #   ★ 키 값은 응답 어디에도 없다.
    assert 'placeholder-not-a-key' not in repr(body)


# ── ④ 채팅 자리는 화면과 **같은 말**로 거절한다 ──────────────────────────────
def test_ask_refuses_with_the_screen_wording(no_key, monkeypatch) -> None:  # noqa: ARG001
    monkeypatch.setattr(app_mod.READER, 'ok', lambda: (True, 1.0, 'ok'))
    monkeypatch.setattr(app_mod.tools, 'grants', lambda: {})
    monkeypatch.setattr(app_mod.tools, 'freshness', lambda: {'ok': True, 'data': []})

    class _Boom:
        def create(self, **_kw):
            raise AssertionError('키가 없는데 상류를 불렀다')

        def count_tokens(self, **_kw):
            raise AssertionError('키가 없는데 상류를 불렀다')

    monkeypatch.setattr(llm.CLIENT, 'messages', _Boom())
    #   ⚠ Origin 은 안 보낸다 — `_guard` 는 그 헤더가 **있을 때만** 견준다. 문지기는
    #     이 시험의 과녁이 아니고, 통과 목록은 `tests` 가 아니라 `.env` 가 정한다.
    with TestClient(app_mod.app, base_url=BASE) as c:
        r = c.post('/api/ask', json={'question': '10Y 는?'}, headers=CT)
    assert r.status_code == 503
    assert r.json() == app_mod.API_KEY_ABSENT_BODY
    assert r.json()['error'] == 'api_key_not_set'


# ── ⑤ 화면과 서버가 **한 문장**을 쓴다 ───────────────────────────────────────
def test_wording_matches_the_screen() -> None:
    """`_Chat.tsx` 가 적는 글자와 서버의 글자가 같다.

    ★★★ 왜 파일을 읽어 대사하나. 같은 문장이 TSX 와 파이썬 두 자리에 있고, 한쪽만
      고치면 **아무 시험도 안 울린다**. 이 리포가 여섯 번 밟은 그것이다.
    """
    tsx = (pathlib.Path(config_mod.ROOT).parent / 'apps' / 'web-astryx' / 'app'
           / '(shell)' / 'huginn' / '_Chat.tsx')
    assert tsx.exists(), f'화면 파일을 못 찾았다: {tsx}'
    text = tsx.read_text(encoding='utf-8')
    assert config_mod.API_KEY_ABSENT_WHAT in text
    #   detail 은 TSX 에서 두 줄로 이어 붙는다. 줄바꿈과 들여쓰기를 지우고 견준다.
    flat = re.sub(r"'\s*\+\s*\n\s*'", '', text)
    assert config_mod.API_KEY_ABSENT_DETAIL in flat
