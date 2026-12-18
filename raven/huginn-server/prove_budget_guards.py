# -*- coding: utf-8 -*-
"""V3 — **예산 관문이 울리나.** 상태 셋을 심는다.

[D6] 상한은 전역이다(아직 신원이 없다): 하루 **120 질문** · 원장이 **190 USD** 에
닿으면 거절. 그리고 상류가 「선불 한도 끝」을 말하면 **다시 보내지 않는다.**

심는 것 셋:
  ① 오늘 **121번째** 질문      → 429 `day_cap`
  ② 원장 **195 USD**           → 402 `budget_exhausted`
  ③ 상류 429 `enforced_spend_limit_reached` → **재시도 0회** + `budget_exhausted` 사건

★★★ ③ 이 제일 중요하다. 429 는 보통 「기다렸다 다시」인데 이 하나는 **기다려도 안
  풀린다**. SDK 에 재시도를 맡기면 429 를 한 종류로 보고 돈이 끝난 뒤에도 두 번 더
  보낸다 — 그래서 `llm.CLIENT` 는 `max_retries=0` 이고 재시도를 우리가 센다.
  이 증명기는 `create` 가 **몇 번 불렸는지**를 세서 그걸 확인한다.

모델을 실제로 부르지 않는다(세 경우 다 가짜 예외/상태) — **돈이 안 든다.**

돌리기:  .venv/Scripts/python.exe prove_budget_guards.py
"""
from __future__ import annotations

import datetime as dt
import json
import sys

import anthropic
import httpx
from fastapi.testclient import TestClient

from huginn import app as app_mod
from huginn import llm
from huginn.ledger import Budget

#   ⚠ `TrustedHostMiddleware` 가 `Host:` 를 로컬로 묶는다 ⇒ TestClient 의 기본
#     `http://testserver` 는 **400** 이다. 그게 맞는 동작이고, 여기서는 진짜 주소를 쓴다.
#   ★ [5.6 S4] 포트는 `config.toml` 하나다 — 여기 적으면 두 번째 수가 된다.
from huginn.config import CFG as _CFG  # noqa: E402
_PORT = _CFG.server['port']
BASE = f'http://127.0.0.1:{_PORT}'
HEADERS = {'content-type': 'application/json'}
QUESTION = {'question': '국고 3년 어제 수준', 'agent': 'cross'}


def _budget(**over) -> Budget:
    base = dict(spentUsd=1.0, capUsd=190.0, totalUsd=200.0, questionsToday=3,
                questionsCap=120, exhausted=False, dayCapHit=False)
    base.update(over)
    return Budget(**base)


def _spend_limit_error() -> Exception:
    """상류가 내는 꼴 그대로. `error_code` 가 `enforced_spend_limit_reached` 다."""
    body = {'type': 'error', 'error': {'type': 'rate_limit_error',
                                       'code': 'enforced_spend_limit_reached',
                                       'message': 'prepaid credit exhausted'}}
    resp = httpx.Response(429, json=body, headers={'retry-after': '1'},
                          request=httpx.Request('POST', BASE + '/v1/messages'))
    return anthropic.EnforcedSpendLimitReachedError(
        'enforced spend limit reached', response=resp, body=body)


def case_day_cap(client, log) -> bool:
    """① 오늘 121번째 질문."""
    app_mod.ledger.budget = lambda: _budget(questionsToday=121, dayCapHit=True)
    r = client.post('/api/ask', json=QUESTION, headers=HEADERS)
    #   ⚠ 서버가 쓰는 이름은 `daily_cap` 이다. 내 첫 기대가 `day_cap` 이었고
    #     **시험이 틀린 쪽**이었다 — 기대를 코드에 맞췄다(2026-11-24).
    ok = r.status_code == 429 and r.json().get('error') == 'daily_cap'
    log('① 하루 121번째 질문', ok, f"HTTP {r.status_code} · {r.json().get('error')!r}"
        f" · resetsAt={r.json().get('resetsAt')!r}")
    return ok


def case_budget(client, log) -> bool:
    """② 원장 195 USD — 상한 190 을 넘었다."""
    app_mod.ledger.budget = lambda: _budget(spentUsd=195.0, exhausted=True)
    r = client.post('/api/ask', json=QUESTION, headers=HEADERS)
    j = r.json()
    ok = (r.status_code == 402 and j.get('error') == 'budget_exhausted'
          and j.get('spentUsd') == 195.0)
    log('② 원장 195 USD', ok,
        f"HTTP {r.status_code} · {j.get('error')!r} · spent={j.get('spentUsd')}"
        f" / cap={j.get('capUsd')}")
    return ok


def case_upstream_no_retry(client, log) -> bool:
    """③ 상류 `enforced_spend_limit_reached` — **재시도 0회.**"""
    app_mod.ledger.budget = lambda: _budget()
    calls = []
    real = llm.CLIENT.messages.create

    def boom(**kw):
        calls.append(kw.get('model'))
        raise _spend_limit_error()

    llm.CLIENT.messages.create = boom
    #   `count_tokens` 는 진짜로 부르면 망에 나간다. 세는 자는 이 경우의 과녁이 아니다.
    real_count = llm.CLIENT.messages.count_tokens
    llm.CLIENT.messages.count_tokens = lambda **kw: type('C', (), {'input_tokens': 10})()
    try:
        events = []
        with client.stream('POST', '/api/ask', json=QUESTION, headers=HEADERS) as r:
            status = r.status_code
            for line in r.iter_lines():
                if line.startswith('data:'):
                    try:
                        events.append(json.loads(line[5:].strip()))
                    except json.JSONDecodeError:
                        pass
    finally:
        llm.CLIENT.messages.create = real
        llm.CLIENT.messages.count_tokens = real_count

    codes = [e.get('code') for e in events if e.get('type') == 'error']
    retried = len(calls)
    ok = status == 200 and 'budget_exhausted' in codes and retried == 1
    log('③ 상류 enforced_spend_limit_reached', ok,
        f'SSE {status} · 상류 호출 {retried}회(1 이어야) · 오류 코드 {codes}')
    return ok


def main() -> int:
    print('V3 — 예산 관문 (모델 실호출 0 · 비용 0)')
    print()
    rows: list[bool] = []

    def log(name, ok, detail):
        print(f'  {"거절했다" if ok else "새어 나갔다 ⛔"}  {name}')
        print(f'      {detail}')
        rows.append(ok)

    real_budget = app_mod.ledger.budget
    try:
        with TestClient(app_mod.app, base_url=BASE) as client:
            case_day_cap(client, log)
            case_budget(client, log)
            case_upstream_no_retry(client, log)
            #   ④ 곁가지 — 빈 질문은 400, 낯선 Host 는 400. 같이 세어 둔다.
            r = client.post('/api/ask', json={'question': '  '}, headers=HEADERS)
            log('④ 빈 질문', r.status_code == 400, f'HTTP {r.status_code}')
            #   ⚠ `json=` 을 쓰면 httpx 가 content-type 을 **스스로 붙인다** ⇒ 그 경우가
            #     아예 안 쳐졌다(첫 판은 200 을 받고 「새어 나갔다」로 읽혔다).
            #     몸통을 글자로 보내고 엉뚱한 type 을 붙여야 그 길을 밟는다.
            r = client.post('/api/ask', content=json.dumps(QUESTION),
                            headers={'content-type': 'text/plain'})
            log('⑤ content-type 이 json 이 아니면', r.status_code == 415,
                f'HTTP {r.status_code} · {r.json().get("error")!r}')
            #   ⑥ 낯선 Origin — 바깥 페이지가 직접 쏘는 길.
            r = client.post('/api/ask', json=QUESTION,
                            headers={**HEADERS, 'origin': 'https://evil.example'})
            log('⑥ 낯선 Origin', r.status_code == 403,
                f'HTTP {r.status_code} · {r.json().get("error")!r}')
    finally:
        app_mod.ledger.budget = real_budget

    print()
    print(f'판정: {sum(rows)}/{len(rows)} 거절')
    if not all(rows):
        print('⛔ V3 실패 — 관문 하나가 새어 나갔다.')
        return 1
    print('✅ V3 통과 — 심은 상태 전부 올바른 코드로 거절, 상류 한도엔 재시도 0회.')
    print(f'    (오늘 {dt.date.today()} · 원장은 건드리지 않았다)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
