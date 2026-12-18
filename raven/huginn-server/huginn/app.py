# -*- coding: utf-8 -*-
"""Huginn Server — FastAPI. 127.0.0.1 만 듣는다 [D1] — 포트는 `config.toml`.

## 엔드포인트 (spec B5)

    GET  /api/health          db · models · budget · freshness (committee: null)
    GET  /api/agents          분석가 넷 [D4]
    GET  /api/budget          남은 크레딧과 오늘 질문 수
    POST /api/feedback        엄지 하나 — **모델도 DB 도 안 부른다**
    GET  /api/threads         대화 목록
    GET  /api/threads/{id}    대화 하나
    POST /api/ask             질문 하나 — **SSE 로 흘린다**
    GET  /api/committee/*     이 판에 없다 — 정직하게 「아직 안 지었다」 [D8]

## SSE

`data: ` 한 줄에 JSON 한 덩이. **15초마다 `: keepalive` 주석**을 보낸다 — 중간의
프록시가 조용한 연결을 끊는다.

## 바깥 페이지로부터 막는 자 셋

`Host:` 를 로컬로 묶고 · `content-type: application/json` 을 요구하고 · 낯선 `Origin`
을 거절한다. 까닭은 `_guard` 위의 주석에 있다 — 「로컬이니까 괜찮다」가 아니다.

## 오류 (spec B5 §4)

    빈 질문        400  empty_question
    하루 상한      429  daily_cap
    예산 소진      402  budget_exhausted
    DB 끊김        503  db_down
    모델 거절      SSE error(code=refusal) — **다른 모델로 다시 보내지 않는다**
"""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import queue
import threading
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from fastapi import FastAPI, Header, Request
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import graph, intake, ledger, threads, tools
from .config import (API_KEY_ABSENT_DETAIL, API_KEY_ABSENT_WHAT, API_KEY_ENV,
                     CFG, LOADED_COMMIT, STARTED_AT, scrub)
from .db import READER
from .llm import ApiKeyAbsent, ModelMissing, require_models, verify_models

#   키가 없을 때 `/api/ask` 가 돌려주는 꼴. **화면이 적는 그 문장 그대로**이고
#   자리는 `config.py` 하나다. 503 인 까닭: 요청이 틀린 것이 아니라 이 서버가
#   지금 그 일을 못 한다 — `db_down` 과 같은 종류다.
API_KEY_ABSENT_BODY = {'error': 'api_key_not_set', 'envVar': API_KEY_ENV,
                       'what': API_KEY_ABSENT_WHAT,
                       'detail': API_KEY_ABSENT_DETAIL}

KEEPALIVE_S = 15


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """기동 때 **모델 자를 확인한다.** 없으면 기동을 거부한다 [D2].

    조용히 다른 모델로 떨어지면 원장의 금액이 틀리고 아무도 모른다.
    도구 권한도 여기서 한 번 재고(요청마다 재면 느리다) 색인을 다시 짓는다.

    ⚠ `@app.on_event('startup')` 은 폐기됐다 — FastAPI 0.165 가 그렇게 말한다.
    """
    #   ★ 키가 없으면 **확인을 건너뛴다**(기동은 한다) [오너 결정 2026-12-14 · 12-16].
    #     까닭은 `config.py` 의 `API_KEY_ENV` 머리말에 있다 — 한 줄로: 여기서 터지면
    #     `/api/health` 조차 못 답하고, 화면은 「키만 없다」를 적는데 서버는 죽는다.
    #     부르는 자리의 거절은 `/api/ask` 하나가 맡는다.
    try:
        require_models()
    except ApiKeyAbsent:
        pass
    tools.grants()
    threads.rebuild_index()
    yield


app = FastAPI(title='huginn-server', version='0.3.0', lifespan=lifespan)

#   ── 로컬 API 를 바깥 페이지로부터 막는 자 셋 ────────────────────────────────
#
#   ★★★ 「사내 PC 한 대」는 면제 사유가 **아니다**(2026-11-24, 보안 검토가 잡았다).
#     데스크 사람이 아무 웹페이지를 열어 두면 그 페이지가 이 포트로 POST 를 쏠 수
#     있고, 그러면 예산이 타고 **응답이 그 페이지로 흘러 DB 내용이 나간다.**
#     DNS 리바인딩은 같은 일을 `Host:` 를 바꿔 한다.
#
#   ① `Host:` 를 로컬로 묶는다. 리바인딩이 여기서 끝난다.
#   ⚠ Starlette 는 `Host:` 에서 **포트를 떼고** 견준다 ⇒ 포트가 든 줄은 사실
#     아무 일도 안 한다. 그래도 **설정에서** 짓는다 — 앞 판은 여기 `8300` 이
#     박혀 있었고 도는 서버는 `8380` 이라, 읽는 사람이 **틀린 수를 믿었다**.
_PORT = int(CFG.server['port'])
app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=['127.0.0.1', 'localhost',
                                  f'127.0.0.1:{_PORT}', f'localhost:{_PORT}'])

#   ③ 브라우저에서 **직접** 오는 것만 걸리는 줄.
#
#   ★★★ **이 겹이 무엇을 막고 무엇을 못 막는지.** BFF 는 서버-서버라 `Origin` 을 안 붙인다
#     ⇒ 이 검사는 **BFF 를 지나온 요청을 못 본다.** 즉 **브라우저를 막는 자가 아니다.**
#     브라우저를 막는 자는 BFF 의 `gate()` 이고(요청이 처음 닿는 곳), 이 줄이 막는 것은
#     「BFF 를 건너뛰고 이 포트를 **직접** 두드리는 것」이다. 두 겹의 **역할이 다르다.**
#   ⚠ 「여기 검사가 있으니 됐다」로 읽지 마라 — 2026-11-24 에 그렇게 읽어서 BFF 가
#     방어를 세탁했고, PASS 3.1 에서 빈 `Origin` 까지 메웠다.
#     CORS 헤더를 **하나도 주지 않는다** — 줄 까닭이 없고, 안 주면 브라우저가
#     스스로 응답을 막는다.
ALLOWED_ORIGINS = {
    'http://127.0.0.1:3179', 'http://localhost:3179',   # web-astryx
    f'http://127.0.0.1:{_PORT}', f'http://localhost:{_PORT}',   # 제 자신(문서 화면)
}


def _guard(request: Request) -> JSONResponse | None:
    """POST 의 문지기. 통과면 `None`."""
    #   ② `content-type` 을 요구한다 ⇒ 교차출처가 「단순 요청」이 못 되고 preflight 를 탄다.
    ctype = (request.headers.get('content-type') or '').split(';')[0].strip().lower()
    if ctype != 'application/json':
        return JSONResponse(
            {'error': 'unsupported_media_type',
             'detail': 'content-type: application/json 이어야 한다.'},
            status_code=415)
    origin = request.headers.get('origin')
    if origin and origin not in ALLOWED_ORIGINS:
        return JSONResponse(
            {'error': 'forbidden_origin',
             'detail': '이 서버는 Raven 콘솔의 BFF 에서만 부른다.'},
            status_code=403)
    return None


#   사용자별 속도 제한. **공격을 막는 자가 아니라** 눌린 단추의 폭주를 막는 자다
#   (손가락이 미끄러지거나 화면이 되풀이해 보내는 것). 진짜 경계는 BFF 의 문지기다.
_FEEDBACK_RATE = intake.RateLimit(limit=30, window_s=60.0)


# ── POST /api/feedback ────────────────────────────────────────────────────────
@app.post('/api/feedback')
async def api_feedback(request: Request,
                       x_raven_user: str = Header(default='local')) -> Any:
    """엄지 하나. `{threadId, turn, vote: +1|-1, reason?}`.

    ★★★ **사용자는 몸통에서 안 읽는다.** BFF 가 서버에서 박은 `X-Raven-User` 뿐이다.
      ⚠ 오늘 그 값은 `'local'` 하나다 — web-astryx 에 **인증이 없다**(실측 2026-11-24:
        auth 파일 0개 · `next-auth`/`ARGUS_USERS` 참조 0건). 그래도 **소유를 확인한다** —
        인증이 오는 날 이 줄이 이미 자리에 있어야 하고, 그날 고치려면 이미 늦다.

    ★ 오류 글에 **들어온 값을 되비추지 않는다.** 되비추면 그 응답이 공격자의 거울이
      되고, 로그에도 남는다. 까닭만 짧게 말한다.
    """
    blocked = _guard(request)
    if blocked is not None:
        return blocked
    if not _FEEDBACK_RATE.allow(x_raven_user):
        return JSONResponse({'error': 'rate_limited'}, status_code=429)
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        return JSONResponse({'error': 'bad_json'}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({'error': 'bad_json'}, status_code=400)

    vote = body.get('vote')
    if vote not in (1, -1):
        return JSONResponse({'error': 'bad_vote'}, status_code=400)

    reason = intake.clean_reason(body.get('reason'))
    if intake.reason_too_long(reason):
        return JSONResponse({'error': 'reason_too_long',
                             'max': intake.REASON_MAX}, status_code=400)

    thread_id = body.get('threadId')
    if not isinstance(thread_id, str) or not thread_id:
        return JSONResponse({'error': 'bad_thread_id'}, status_code=400)
    try:
        thread = threads.load(thread_id)
    except ValueError:
        #   ⚠ `threads.load` 의 글에는 threadId 가 들어 있다 — 되비추지 않는다.
        return JSONResponse({'error': 'bad_thread_id'}, status_code=400)
    if thread is None:
        return JSONResponse({'error': 'not_found'}, status_code=404)
    if thread.get('user') != x_raven_user:
        #   ★ 「없다」와 같은 코드로 답한다 — **남의 가닥이 있는지**를 알려 주지 않는다.
        return JSONResponse({'error': 'not_found'}, status_code=404)

    why = intake.check_turn(thread, body.get('turn'))
    if why is not None:
        return JSONResponse({'error': 'bad_turn'}, status_code=400)

    try:
        f = ledger.write_feedback(user=x_raven_user, thread_id=thread_id,
                                  turn=int(body['turn']), vote=int(vote),
                                  reason=reason)
    except Exception as exc:  # noqa: BLE001
        return JSONResponse({'error': 'write_failed', 'detail': scrub(exc)[:120]},
                            status_code=500)
    #   덧붙이기만 한다 — 다시 누르면 **줄이 하나 더** 생기고 마지막 줄이 현재 값이다.
    return {'ok': True, 'ts': f.ts, 'vote': f.vote}


# ── GET /api/health ───────────────────────────────────────────────────────────
@app.get('/api/health')
def health() -> dict:
    db_ok, ms, why = READER.ok()
    try:
        models = verify_models()
        model_err = None
    except ApiKeyAbsent:
        #   ★★★ 「키가 없다」와 「상류에 못 닿았다」를 **다른 말로** 적는다. 뭉치면
        #     다음 사람이 망을 의심하며 한나절을 쓴다(그 사고가 이 리포에 이미 있다).
        models, model_err = {}, API_KEY_ABSENT_WHAT
    except Exception as exc:  # noqa: BLE001
        models, model_err = {}, scrub(exc)[:200]
    b = ledger.budget()
    fresh: list[dict] = []
    if db_ok:
        fr = tools.freshness()
        if fr['ok']:
            fresh = fr['data']
    return {
        'ok': db_ok and all(models.values()) and not b.exhausted,
        #   ★★★ **이 프로세스가 «들고 기동한» 것** [5.5 S1a]. 까닭은
        #     `huginn/config.py` 의 `STARTED_AT` 머리에 있다 — 한 줄로: `CFG` 가
        #     import 때 한 번 읽히므로 **도는 서버는 `config.toml` 의 변경을 모른다**.
        #     08:19:24 에 뜬 서버가 5.3·5.4 내내 `pass 5.2` 를 썼고 원장은 append-only 라
        #     사후에 못 고쳤다. 이 칸이 그것을 **보이게** 한다.
        #   ★ `pass` 는 `ledger.pass_tag()` 를 그대로 부른다 — 원장이 **실제로 쓸** 값과
        #     한 자리여야 한다(여기서 `CFG.raw` 를 다시 읽으면 `HUGINN_PASS` 를 놓친다).
        'build': {'pass': ledger.pass_tag(), 'commit': LOADED_COMMIT,
                  'startedAt': STARTED_AT},
        'db': {'ok': db_ok, 'latencyMs': ms, 'detail': why},
        #   ★★★ **키가 있나만** 적는다 — 값도, 길이도, 앞뒤 글자도 안 적는다.
        #     이 응답은 아무에게나 보인다. 「있다/없다」는 비밀이 아니고, 이 한 칸이
        #     없으면 `models.error` 한 줄로 「망이냐 키냐」를 못 가른다.
        'apiKey': {'present': CFG.has_api_key, 'envVar': API_KEY_ENV,
                   'detail': None if CFG.has_api_key else API_KEY_ABSENT_DETAIL},
        'models': {'ids': models, 'error': model_err,
                   'router': CFG.model_router,
                   'specialist': CFG.model_specialist,
                   'escalation': CFG.model_escalation},
        'budget': {'spentUsd': b.spentUsd, 'capUsd': b.capUsd,
                   'totalUsd': b.totalUsd, 'questionsToday': b.questionsToday,
                   'questionsCap': b.questionsCap},
        #   [D8] 위원회는 이 판에 **없다**. `null` 이 그 사실을 말한다 — 빈 객체를
        #   주면 화면이 「보고서가 있는데 비었다」로 읽는다.
        'committee': None,
        'freshness': fresh,
        'tools': {name: bool(okk) for name, okk in tools.grants().items()},
    }


@app.get('/api/agents')
def api_agents() -> list[dict]:
    return graph.agents()


@app.get('/api/budget')
def api_budget(x_raven_user: str = Header(default='local')) -> dict:
    b = ledger.budget()
    return {'user': x_raven_user, 'spentUsd': b.spentUsd, 'capUsd': b.capUsd,
            'totalUsd': b.totalUsd, 'questionsToday': b.questionsToday,
            'questionsCap': b.questionsCap, 'exhausted': b.exhausted,
            'dayCapHit': b.dayCapHit}


@app.get('/api/threads')
def api_threads(limit: int = 100,
                x_raven_user: str = Header(default='local')) -> list[dict]:
    """**내 가닥만.** [Q1] 뒤로는 임자가 여럿이다 — 목록은 남의 물음 제목이다."""
    return threads.index(limit=limit, user=x_raven_user)


@app.get('/api/threads/{thread_id}')
def api_thread(thread_id: str,
               x_raven_user: str = Header(default='local')) -> Any:
    try:
        t = threads.load(thread_id)
    except ValueError as exc:
        return JSONResponse({'error': 'bad_thread_id', 'detail': str(exc)},
                            status_code=400)
    #   ★ [보안 · 5.0] 없는 것과 **남의 것**에 같은 답을 준다 — 있는지를 안 알려 준다.
    if t is None or t.get('user') != x_raven_user:
        return JSONResponse({'error': 'not_found', 'threadId': thread_id},
                            status_code=404)
    return t


# ── 위원회 — 아직 없다 [D8] ───────────────────────────────────────────────────
@app.get('/api/committee/today')
@app.get('/api/committee/{date}')
def api_committee(date: str = 'today') -> JSONResponse:
    """**가짜 보고서를 주지 않는다.** 아직 안 지었다고 말한다."""
    return JSONResponse({
        'error': 'not_built',
        'message': '위원회 모드는 아직 안 지었다 — 다음 판이다. 보고서가 없다.',
        'date': date,
    }, status_code=501)


# ── POST /api/ask ─────────────────────────────────────────────────────────────
def _sse(ev: dict) -> bytes:
    return f'data: {json.dumps(ev, ensure_ascii=False, default=str)}\n\n'.encode()


async def _stream(gen_factory) -> AsyncIterator[bytes]:
    """생성기를 **딴 스레드**에서 돌리고 사건을 큐로 받는다.

    ★ 그래프는 동기다(DB 와 SDK 가 동기다). 이벤트 루프에서 그대로 돌리면 루프가
      막혀 keepalive 조차 못 나간다.
    """
    q: queue.Queue = queue.Queue()
    SENTINEL = object()

    def work() -> None:
        try:
            for ev in gen_factory():
                q.put(ev)
        except Exception as exc:  # noqa: BLE001
            q.put({'type': 'error', 'code': 'server_failed',
                   'message': scrub(exc)[:240]})
            q.put({'type': 'message.end', 'stopReason': 'error'})
        finally:
            q.put(SENTINEL)

    threading.Thread(target=work, daemon=True).start()
    loop = asyncio.get_running_loop()
    while True:
        try:
            ev = await loop.run_in_executor(None, q.get, True, KEEPALIVE_S)
        except queue.Empty:
            yield b': keepalive\n\n'
            continue
        if ev is SENTINEL:
            return
        yield _sse(ev)


@app.post('/api/ask')
async def api_ask(request: Request,
                  x_raven_user: str = Header(default='local'),
                  x_raven_ip: str = Header(default='')) -> Any:
    #   ★★★ **`X-Raven-Ip` 는 BFF 가 박은 값이다** [OWNER S1 · 2026-11-26] — 원장에
    #     적으려고 받는다. 브라우저가 지어낼 수 있으므로 **기록이고 경계가 아니다**
    #     (막는 자는 BFF 의 `Origin`·`Sec-Fetch-Site` 와 익명 id 쿠키다).
    #   ⚠ 이 값으로 **상한을 가르지 않는다** — 가르면 지어낸 주소로 상한을 피한다.
    #     사람별 상한의 열쇠는 `X-Raven-User`(= 익명 id, HttpOnly 쿠키에서 나온 값)다.
    blocked = _guard(request)
    if blocked is not None:
        return blocked
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        return JSONResponse({'error': 'bad_json'}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({'error': 'bad_json'}, status_code=400)
    question = (body.get('question') or '').strip()
    if not question:
        return JSONResponse({'error': 'empty_question'}, status_code=400)

    #   ── 상한 셋을 **부르기 전에** 본다 ──────────────────────────────────────
    b = ledger.budget()
    if b.dayCapHit:
        tomorrow = (ledger.kst_now() + dt.timedelta(days=1)).date().isoformat()
        return JSONResponse({'error': 'daily_cap', 'used': b.questionsToday,
                             'cap': b.questionsCap,
                             'resetsAt': f'{tomorrow}T00:00+09:00'}, status_code=429)
    if b.exhausted:
        return JSONResponse({'error': 'budget_exhausted', 'spentUsd': b.spentUsd,
                             'capUsd': b.capUsd}, status_code=402)
    #   ── 사람별 **시간당** 상한 [OWNER S1] ──────────────────────────────────
    #   ★★★ 왜. 로그인을 끄면 「한 사람이 예산을 통째로 태우는 길」이 열린다. 전역
    #     상한은 그것을 **다 탄 뒤에야** 막으므로, 그때는 이미 데스크가 못 쓴다.
    #   ⚠ **같은 429 꼴**을 쓴다(`used`·`cap`·`resetsAt`) — 화면이 402·429 를 이미
    #     「예산 상태」로 그리고 `detail` 을 글로 보인다. 새 꼴을 만들면 화면이 모른다.
    #   ⚠ 열쇠는 `x_raven_user` 다(익명 id). IP 가 아니다 — 위의 까닭.
    hourly = int(CFG.caps.get('questions_per_hour_per_user') or 0)
    if hourly > 0:
        used_h = ledger.questions_last_hour(x_raven_user)
        if used_h >= hourly:
            resets = (ledger.kst_now() + dt.timedelta(hours=1)
                      ).replace(minute=0, second=0, microsecond=0)
            return JSONResponse(
                {'error': 'hourly_cap', 'used': used_h, 'cap': hourly,
                 'resetsAt': resets.isoformat(timespec='minutes'),
                 'detail': f'한 시간에 {hourly}개까지 물을 수 있습니다. '
                           '잠시 뒤에 다시 시도하십시오.'},
                status_code=429)
    db_ok, _, why = READER.ok()
    if not db_ok:
        #   ★ 자료에 못 닿으면 **모델을 안 부른다.** 부르면 수 없는 답에 돈을 쓴다.
        return JSONResponse({'error': 'db_down', 'detail': why}, status_code=503)
    #   ★★★ 키가 없으면 **상류를 안 부른다.** 빈 키로 가면 401 한 번과 그 지연을
    #     치르고, 사람에게는 「서버가 고장났다」로 보인다.
    #   ⚠ 그런데 **여기서 돌려주지 않는다** — 아래의 임자 확인(404)보다 앞서면
    #     「남의 가닥에 물었다」가 503 으로 가려지고 `tests/test_pass50.py` 의 보안
    #     못이 구멍을 못 본다(실측 2026-12-18: 그 못이 503 을 받았다). 거절은 그
    #     확인 **뒤**에 한다.
    key_absent = False
    try:
        require_models()
    except ApiKeyAbsent:
        key_absent = True
    except ModelMissing as exc:
        return JSONResponse({'error': 'model_missing', 'detail': str(exc)},
                            status_code=503)

    ctx = body.get('context') or {}
    thread_id = body.get('threadId') or threads.new_id()
    thread = threads.load(thread_id) if body.get('threadId') else None
    #   ★★★ [보안 · 5.0] **남의 가닥에 묻지 못한다.** 확인을 `history_messages`
    #     **앞**에 둔다 — 뒤에 두면 그 사람의 이력이 이미 모델 맥락에 실린다.
    if thread is not None and thread.get('user') != x_raven_user:
        return JSONResponse({'error': 'not_found'}, status_code=404)
    #   ★ 임자 확인 뒤, 가닥을 **만들기 전**이다. 거절할 질문에 가닥을 하나 남기면
    #     다음 사람이 빈 대화를 센다. 화면이 적는 문장을 그대로 돌려준다.
    if key_absent:
        return JSONResponse(API_KEY_ABSENT_BODY, status_code=503)
    if thread is None:
        thread = threads.create(thread_id, x_raven_user)
    history = threads.history_messages(
        thread, int(CFG.limits['history_last_turns']))
    threads.append_turn(thread, {'role': 'user', 'text': question})
    threads.save(thread)

    agent = body.get('agent') or None
    #   ★★★ [OWNER R2 · PASS 5.1] **날짜가 이어진다.** 요청이 날짜를 안 들고 오면
    #     그 대화가 **마지막에 답한 날**을 쓴다.
    #   왜. 실측 5.0: 둘째 턴(「10Y 는?」)이 도구를 **오늘**로 불러 대화 넷이
    #     깨졌다 — 이력은 갔지만 앞 턴의 날짜는 그 **글 안에만** 있었고 `asof` 는
    #     요청마다 오는 칸이라 아무것도 이어 주지 않았다.
    #   ⚠ 자리를 **서버**에 둔다 [R2] — 그러면 하네스와 화면이 **같이** 받는다.
    #     화면은 아무것도 더 안 보낸다(실측: `{question, threadId, agent}` 뿐).
    #   ⚠ 요청이 날짜를 **들고 오면 그것이 이긴다** — 사람이 적은 날짜가 먼저다.
    asof, carried = threads.carry_asof(thread, ctx.get('asof') or None)
    collected: dict = {'events': []}

    def gen():
        for ev in graph.run(question=question, user=x_raven_user,
                            thread_id=thread_id, history=history,
                            agent=agent, asof=asof, carried_asof=carried,
                            ip=(x_raven_ip or None)):
            if ev.get('type') in ('sources', 'message.end', 'route', 'evidence'):
                collected['events'].append(ev)
            if ev.get('type') == 'message.end':
                #   답을 저장한다 — 사건을 흘린 **뒤**다(화면이 먼저 받는다).
                srcs = next((e for e in collected['events']
                             if e.get('type') == 'sources'), {})
                #   ★ [R2] 이 턴이 **실제로 답한 날**을 가닥에 적는다 — 다음
                #     턴이 그것을 잇는다. 도구가 다른 날로 떨어졌으면(휴장 이월)
                #     `message.end.asof` 가 그 날이고, 그 날이 이어져야 맞다.
                #   ★ [R2 수리] **증거가 고른 날**을 기억한다 — `message.end.asof`
                #     는 `asof_in or today` 라 물음의 날짜가 아니다(실측).
                _evd = next((e for e in collected['events']
                             if e.get('type') == 'evidence'), {})
                threads.remember_asof(thread, _evd.get('answeredAsof'))
                threads.append_turn(thread, {
                    'role': 'assistant', 'text': ev.get('answer') or '',
                    'agent': ev.get('agent'), 'asof': ev.get('asof'),
                    'sources': srcs.get('sources') or [],
                    'gaps': srcs.get('gaps') or [],
                    'usd': (ev.get('budget') or {}).get('usd'),
                })
                threads.save(thread)
                #   ★★★ **답 턴의 첨자를 알려 준다.** 화면이 `2*i+1` 로 셈하면
                #     질문이 실패해 답 턴이 안 쌓이는 날 어긋나고, 그러면 엄지가
                #     **다른 답에 붙는다** — 조용히 틀린 자료가 쌓인다.
                #     저쪽이 아는 것은 저쪽이 말한다.
                ev = {**ev, 'turnIndex': len(thread['turns']) - 1}
            yield ev

    return StreamingResponse(
        _stream(gen), media_type='text/event-stream',
        headers={'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no',
                 'Connection': 'keep-alive', 'X-Raven-Thread': thread_id})
