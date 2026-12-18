# -*- coding: utf-8 -*-
"""대화 그래프 — **LangGraph `StateGraph`** 세 노드. 위원회는 이 판에 없다 [D8].

    질문 ─▶ router(haiku, 도구 0) ─▶ specialist(haiku, 도구 ≤6) ─▶ validate(코드)
              @멘션이면 건너뜀                                         │ 실패
                                                                      ▼
                                                     escalate(sonnet, 노드당 1회)
                                                                      │ 또 실패
                                                                      ▼
                                                     그 주장을 **지우고** gaps 에 적는다

## LangGraph 를 쓰면서 모델은 SDK 로 직접 부른다 [D3]

그래프는 **순서와 한도**(재귀 상한 · 노드별 도구 상한)를 들고, 모델 호출은 `llm.call`
이 한다. LangChain 모델 래퍼를 끼우지 않는 까닭은 둘이다 — 캐시 끊는 자리를 우리가
정해야 하고, `usage` 의 `cache_read_input_tokens` 가 **그대로** 와야 원장의 금액이 맞다.

## 사건을 **노드 안에서** 흘린다

`langgraph.config.get_stream_writer()` + `stream_mode="custom"` 이 그 길이다.
`stream_mode="updates"` 를 쓰면 노드가 **끝난 뒤**에야 사건이 와서 `tool.start` 가
`tool.end` 와 같이 도착한다 — spec B5 의 순서는 지켜지지만 「도는 중」이 안 보인다.

왜 선형 그래프에 LangGraph 인가: 위원회(다음 판)가 **갈라진다**(분석가 넷 병렬 →
토론 → 트레이더 → 리스크 → PM). 그 틀을 지금 세워 두면 다음 판이 노드를 더하는 일이
되고, 손으로 짠 루프였으면 그때 통째로 다시 쓴다.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import pathlib
import time
from typing import Annotated, Any, Iterator, TypedDict

from langgraph.config import get_stream_writer
from langgraph.graph import END, StateGraph

from . import aggregate, curves, evidence, ledger, tools
from .config import CFG, scrub
from .llm import Overloaded, Refused, SpendLimit, TooLong, call
from .refusal import REFUSAL_KEYS
from .validate import (abstained, check_numbers, compared_pool,
                       meta_reply, unstated_condition,
                       counted_from_truncated,
                       numbers_in, parse_route, truncation_of, wrong_language)

PROMPTS = pathlib.Path(__file__).resolve().parent / 'prompts'
AGENT_LABEL = {
    'growth': 'Growth-Inflation',
    'policy': 'Policy',
    'flow': 'Flow-Positioning',
    'cross': 'Price-Cross asset',
}
#   전문가별 도구 묶음. **전부 주지 않는다** — 묶음이 좁으면 캐시 프리픽스가 짧고
#   모델이 엉뚱한 표로 새지 않는다.
AGENT_TOOLS = {
    'growth': ['freshness', 'global_series', 'curve_level', 'event_calendar',
               'schema_peek', 'sql_read'],
    #   ★★★ `curve_level` 이 **없어서** 정책 담당이 콜금리·CD금리를 못 찾았다.
    #     실측 2026-11-25: 「2026-11-20 콜금리는 얼마인가」에 `sql_read`·`schema_peek`
    #     로 여섯 번 헤매고 「어느 표에도 없다」고 답했다. 그런데 그 값은
    #     `curve_level(curve='IRS', asof='2026-11-20')` 의 `CALL_RATE`(3.074)·
    #     `CD_RATE`(3.37) 로 **그 자리에 있다**(네 문항이 같은 까닭으로 틀렸다).
    #   ⚠ PASS 4 는 이 실패를 보고 **도구 설명문**을 고쳤다 — 담당이 그 도구를 부를
    #     수 없다는 것을 안 보고. **설명은 부를 수 있는 자에게만 닿는다.**
    'policy': ['freshness', 'auction_result', 'global_series', 'event_calendar',
               'curve_level', 'schema_peek', 'sql_read'],
    'flow': ['freshness', 'flow_investor', 'flow_futures', 'auction_result',
             'curve_level', 'schema_peek', 'sql_read'],
    'cross': ['freshness', 'curve_level', 'global_series', 'schema_peek', 'sql_read'],
}


def _prompt(name: str) -> str:
    return (PROMPTS / f'{name}.md').read_text(encoding='utf-8')


def prompt_version() -> str:
    """어느 판의 시스템 프롬프트가 답했나 — 프롬프트 파일들의 **짧은 해시**.

    ★ 손으로 올리는 번호를 두지 않는다. **고치고 안 올리는 일이 반드시 생기고**, 그러면
      원장이 「같은 판」이라 적는데 실제로는 다른 글이 답한 꼴이 된다. 해시는 못 잊는다.
    ⚠ 파일을 한 글자만 고쳐도 바뀐다 — 그것이 맞는 동작이다(프롬프트 한 줄이 답을 바꾼다).
    """
    h = hashlib.sha256()
    for p in sorted(PROMPTS.glob('*.md')):
        h.update(p.name.encode('utf-8'))
        h.update(p.read_bytes())
    return h.hexdigest()[:12]


def _system(agent: str) -> str:
    """공통 + 전문가. **타임스탬프가 없다** — 캐시 프리픽스이기 때문이다."""
    return _prompt('_common') + '\n\n' + _prompt(agent)


def agents() -> list[dict]:
    """`/api/agents` 가 내보내는 넷 [D4]. 트레이더·리스크·PM 은 위원회 것이다."""
    return [{'id': a, 'label': AGENT_LABEL[a],
             'tools': sorted(t for t in AGENT_TOOLS[a] if tools.grants().get(t))}
            for a in ('growth', 'policy', 'flow', 'cross')]


# ── 상태 ──────────────────────────────────────────────────────────────────────
def _keep_last(_a: Any, b: Any) -> Any:
    return b


def _extend(a: list, b: list) -> list:
    return [*(a or []), *(b or [])]


class State(TypedDict, total=False):
    question: Annotated[str, _keep_last]
    user: Annotated[str, _keep_last]
    thread_id: Annotated[str, _keep_last]
    history: Annotated[list, _keep_last]
    mention: Annotated[str | None, _keep_last]
    asof_in: Annotated[str | None, _keep_last]
    #   ★ [R2] 요청이 날짜를 안 줘서 **가닥에서 이어받은** 날. 증거가 보인다.
    carried_asof: Annotated[str | None, _keep_last]
    today: Annotated[str, _keep_last]
    t_start: Annotated[float, _keep_last]

    agent: Annotated[str, _keep_last]
    asof: Annotated[str, _keep_last]
    answer: Annotated[str, _keep_last]
    model: Annotated[str, _keep_last]
    escalated: Annotated[bool, _keep_last]
    messages: Annotated[list, _keep_last]
    tool_results: Annotated[list, _extend]
    usd: Annotated[float, _keep_last]
    stop: Annotated[str | None, _keep_last]
    #   올려 탄 **까닭 코드**(`'number_check'`·`'aggregate_check'`). 안 올랐으면 `None`.
    escalation_reason: Annotated[str | None, _keep_last]
    #   **확인 못 한** 집계 주장 수. 틀렸다는 뜻이 아니라 못 셌다는 뜻이고,
    #   이것만으로는 올려 타지 않는다.
    unverified_aggregates: Annotated[int, _keep_last]
    #   도구 호출 상한에 **닿았나** [1e]. 닿은 턴의 답은 포기문이어야 한다.
    cap_hit: Annotated[bool, _keep_last]
    #   ★★★ [J2] 빈 최종 글은 **하네스의 결함**이다 — `abstained` 와 가른다.
    harness_empty: Annotated[bool, _keep_last]
    #   ★★★ [PASS 4.3 Step 1] 증거. 올려 **타기 전** 답글과 **걸린 수**를 들고 간다 —
    #     이 두 칸이 없어서 PASS 4.2b 에서 「쓸모 없던 올려 타기」를 못 셌다.
    pre_answer: Annotated[str, _keep_last]
    objected: Annotated[dict, _keep_last]
    #   ★★★ [H5] 사다리 — 어느 칸이 답을 냈고 칸마다 얼마를 썼나.
    rung: Annotated[str, _keep_last]
    rung_usd: Annotated[dict, _keep_last]
    compared: Annotated[list, _keep_last]


# ── 도우미 ────────────────────────────────────────────────────────────────────
def _emit(ev: dict) -> None:
    get_stream_writer()(ev)


def _record(st: State, node: str, model: str, usage: dict, escalated: bool) -> float:
    e = ledger.write(user=st['user'], thread_id=st['thread_id'], node=node,
                     model=model, usage=usage, escalated=escalated)
    _emit({'type': 'usage', 'node': node, 'model': model,
           'inputTokens': e.input, 'cacheReadTokens': e.cacheRead,
           'cacheWriteTokens': e.cacheWrite, 'outputTokens': e.output,
           #   ⚠ `thinkingTokens` 는 `outputTokens` **안에 들어 있다.** 더하지 마라.
           'thinkingTokens': e.thinking,
           'usd': e.usd, 'escalated': e.escalated})
    return e.usd


def _out_of_time(st: State) -> bool:
    return time.monotonic() - st['t_start'] > float(CFG.limits['question_wall_clock_s'])


#   ── 증거 사건 [OWNER Q3 · PASS 5.0] ───────────────────────────────────────
#
#   ★★★ 왜 새 사건인가. PASS 4.10 의 재고조사(B8)에서 **기계가 읽는 칸들이 화면에
#     한 번도 안 나갔다**: `assumed`(도구가 고른 기본값) · `tenorsOmitted`(0.0 채움
#     테너) · `nonTradingDay`·`outOfRange`·`rangeRefused`(사정). 그 셋은 이미
#     **셈해져 있었고** `tool.end.absent[]` 의 **글**로만 흘렀다 — 사람이 문장으로
#     읽을 수는 있어도 화면이 칸으로 받아 배지·경고로 그릴 수는 없었다.
#   ⇒ 그 칸들을 **한 사건에 모아** 보낸다. 새 사건이고, **있는 사건은 안 건드린다**
#     (`tool.end` 를 넓히면 그걸 읽는 화면·증거·관문이 같이 흔들린다).
#   ⚠ **여기서 새로 셈하지 않는다.** 도구 결과의 꼭대기 칸을 **그대로 옮긴다** —
#     셈이 두 자리에 있으면 한 자리는 반드시 낡는다(이 리포의 규율).
#   ⚠ 화면에 **없는 것을 그리지 못하게** 한다: 이 사건에 없는 칸은 화면에도 없다.
#     그래서 칸 이름을 도구 결과와 **같게** 둔다(새 이름을 지으면 대사가 끊긴다).
#   ⚠ 2026-12-03: 이 짝이 손으로 적혀 있어 `zeroFillRefused` 가 **빠져 있었다**
#     ⇒ 그 거절은 이 사건에 안 실렸고, 위 주석대로 「이 사건에 없는 칸은
#     화면에도 없다」 ⇒ 배지가 안 그려졌다. 이름 짝은 `huginn/refusal.py` 하나다.
_COND_KEYS = REFUSAL_KEYS
#   하루 꼴 — 기간 통계의 구간 글을 거른다.
_ONE_DAY = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def _evidence(results: list[dict]) -> dict:
    """도구 호출마다 **이미 셈된** 기계 칸들. 없으면 빈 목록이다."""
    calls = []
    for g in results:
        res = g.get('result')
        if not isinstance(res, dict):
            continue
        src = res.get('source') or {}
        row = {
            'name': g.get('name'),
            'ok': bool(res.get('ok')),
            'table': src.get('table'),
            'asof': src.get('asof'),
            'rows': src.get('rows'),
        }
        if res.get('assumed'):
            row['assumed'] = res['assumed']
        if res.get('tenorsOmitted'):
            row['tenorsOmitted'] = res['tenorsOmitted']
        cond = {k: res[k] for k in _COND_KEYS if res.get(k)}
        if cond:
            row['conditions'] = cond
        calls.append(row)
    #   접힌 한 줄이 쓸 것 — **기준일과 읽은 표**. 화면이 다시 셈하지 않게 여기서 짓는다.
    days = sorted({str(c['asof']) for c in calls if c.get('asof')})
    tables = []
    for c in calls:
        tb = c.get('table')
        if tb and tb not in tables:
            tables.append(tb)
    #   ★★★ [R2 수리] **다음 턴이 이어받을 날.** 여기서 고른다 — 서버도 하네스도
    #     이 칸만 읽으면 되고, 고르는 셈이 두 자리에 살지 않는다.
    #   ⚠ `asofDates` 에는 기간 통계의 **구간 글**도 섞인다 ⇒ 하루 꼴만 본다.
    #   ⚠ **가장 늦은 날**을 고른다. 휴장 턴은 직전 영업일까지 두 날이 오고,
    #     **물은 날**이 이어져야 다음 턴의 「직전 영업일」이 거기서 센다.
    one_day = [d for d in days if _ONE_DAY.match(d)]
    return {'type': 'evidence', 'calls': calls,
            'asofDates': days, 'tables': tables,
            'answeredAsof': (max(one_day) if one_day else None)}


def _sources(tool_results: list[dict]) -> list[dict]:
    out, seen = [], set()
    for tr in tool_results:
        src = (tr.get('result') or {}).get('source') or {}
        key = (src.get('table'), src.get('asof'))
        if not src.get('table') or key in seen:
            continue
        seen.add(key)
        #   ★ **사람이 읽는 이름을 같이 싣는다** [OWNER 2026-12-02]. 표 이름은 그대로
        #     남고(원장·개발 판), 사람 화면의 출처 줄은 `label` 만 쓴다. 지도는
        #     `tools.TABLE_LABEL` 한 자리다 — 화면이 글자를 베껴 적지 않는다.
        out.append({'table': src['table'], 'asof': src.get('asof'),
                    'rows': src.get('rows'),
                    'label': tools.label_of_call(tr.get('name') or '',
                                                 tr.get('args'),
                                                 src.get('table'))})
    return out


def _around(text: str, raw: str, span: int = 26) -> str:
    """`raw` 가 글의 **어느 자리**에 있었나. 한 줄로 접어서 돌려준다."""
    i = text.find(raw)
    if i < 0:
        return '?'
    lo, hi = max(0, i - span), min(len(text), i + len(raw) + span)
    return ' '.join(text[lo:hi].split())


#   천장을 넘었을 때 도구 결과를 줄이는 **사다리**. 머리와 `absent` 는 늘 남긴다 —
#   줄을 버려도 「무엇을 못 말하는가」는 버리지 않는다.
SHRINK_ROWS = (50, 10, 0)


def _shrink_tool_results(messages: list[dict], keep: int) -> tuple[list[dict], int]:
    """`tool_result` 안의 `data` 를 `keep` 줄까지 자른다. `(새 messages, 자른 수)`.

    ★ 자른 사실을 `absent` 에 적는다. 조용히 줄이면 모델이 「이게 전부」로 읽고 합계를
      틀리게 말한다 — `tools.for_model` 과 같은 까닭이다.
    """
    out, cut = [], 0
    for m in messages:
        body = m.get('content')
        if m.get('role') != 'user' or not isinstance(body, list):
            out.append(m)
            continue
        blocks = []
        for b in body:
            if not (isinstance(b, dict) and b.get('type') == 'tool_result'):
                blocks.append(b)
                continue
            try:
                res = json.loads(b.get('content') or '{}')
            except (TypeError, json.JSONDecodeError):
                blocks.append(b)
                continue
            data = res.get('data')
            if not isinstance(data, list) or len(data) <= keep:
                blocks.append(b)
                continue
            res = {**res, 'data': data[:keep],
                   'absent': [*(res.get('absent') or []),
                              {'what': f'{len(data)}줄 가운데 {keep}줄만 남겼다',
                               'reason': ('입력이 천장을 넘어 줄였다. 합계·평균은 '
                                          'SQL 로 집계해 다시 물어라 — 남은 줄만 '
                                          '더하면 틀린다.')}]}
            blocks.append({**b, 'content': json.dumps(res, ensure_ascii=False,
                                                      default=str)})
            cut += 1
        out.append({**m, 'content': blocks})
    return out, cut


def _gaps(tool_results: list[dict]) -> list[dict]:
    out, seen = [], set()
    for tr in tool_results:
        for a in (tr.get('result') or {}).get('absent') or []:
            key = (a.get('what'), a.get('reason'))
            if key in seen:
                continue
            seen.add(key)
            out.append(a)
    return out


#   상류 오류 → 사건 + 멈춤 까닭. **한 자리에 둔다** — 노드 셋이 같은 분기를 따로
#   적으면 한 곳이 낡는다(spec B5 §4).
#
#   ⛔ 어느 가지도 **다른 모델로 다시 보내지 않는다.** 거절은 거절이고, 돈이 끝난 것은
#     기다려도 안 풀리고, 529 는 반쪽 답 위에 새 답을 덧대면 수가 섞인다.
_UPSTREAM = (
    (Refused, 'refusal', '모델이 이 요청을 거절했다. 다른 모델로 다시 보내지 않는다.'),
    (SpendLimit, 'budget_exhausted',
     'Anthropic 쪽 선불 한도가 끝났다. 재시도하지 않는다.'),
    (Overloaded, 'overloaded',
     '상류가 과부하(529)다. 답을 다시 만들지 않는다 — 다시 물어라.'),
    (TooLong, 'too_long', '이 질문의 입력이 천장을 넘었다. 이력을 줄이고 다시 물어라.'),
)


def _upstream(exc: Exception) -> str | None:
    """아는 상류 오류면 사건을 흘리고 멈출 까닭을 준다. 모르면 `None`."""
    for cls, code, msg in _UPSTREAM:
        if isinstance(exc, cls):
            _emit({'type': 'error', 'code': code, 'message': msg})
            return code
    return None


# ── 노드 ①  router ───────────────────────────────────────────────────────────
def node_router(st: State) -> dict:
    today = st['today']
    if st.get('mention') in AGENT_LABEL:
        chosen = st['mention']
        _emit({'type': 'route', 'agent': chosen, 'label': AGENT_LABEL[chosen],
               'model': None, 'via': 'mention'})
        #   원장에 질문의 **머리**를 한 줄 남긴다 — 하루 질문 수를 그 줄로 센다
        #   (호출을 세면 한 질문이 서너 번으로 세어져 상한이 뜻을 잃는다).
        usd = _record(st, 'direct', CFG.model_specialist,
                      {'input_tokens': 0, 'output_tokens': 0}, False)
        return {'agent': chosen, 'asof': st.get('asof_in') or today,
                'usd': st.get('usd', 0.0) + usd}
    try:
        #   설정은 `kind` 가 정한다 [D4] — thinking disabled · effort low ·
        #   json_schema · 도구 없음. 이 자리에서 바꿀 수 있는 것이 **없는 것이 설계다.**
        r = call(kind='router', system=_prompt('router'),
                 messages=[{'role': 'user',
                            'content': f'today={today}\n\nquestion: {st["question"]}'}])
    except Exception as exc:  # noqa: BLE001
        code = _upstream(exc)
        if code is None:
            _emit({'type': 'error', 'code': 'router_failed',
                   'message': scrub(exc)[:240]})
            code = 'error'
        return {'stop': code}
    usd = _record(st, 'router', r['model'], r['usage'], False)
    try:
        parsed = parse_route(r['text'], today=today)
    except ValueError as exc:
        _emit({'type': 'error', 'code': 'router_schema', 'message': str(exc)[:240]})
        return {'stop': 'error', 'usd': st.get('usd', 0.0) + usd}
    _emit({'type': 'route', 'agent': parsed['agent'],
           'label': AGENT_LABEL[parsed['agent']], 'model': r['model'],
           'via': 'router'})
    return {'agent': parsed['agent'], 'asof': st.get('asof_in') or parsed['asof'],
            'usd': st.get('usd', 0.0) + usd}


# ── 노드 ②  specialist ───────────────────────────────────────────────────────
def node_specialist(st: State) -> dict:
    if st.get('stop'):
        return {}
    lim = CFG.limits
    chosen = st['agent']
    defs = tools.tool_defs(AGENT_TOOLS[chosen])
    system = _system(chosen)
    messages: list[dict] = [
        *st['history'],
        {'role': 'user',
         'content': f'as-of: {st["asof"]}\ntoday: {st["today"]}\n\n{st["question"]}'},
    ]
    #   이번 질문이 선 자리. **여기 앞쪽만** 버린다(질문은 안 버린다).
    q_at = len(st['history'])
    shrink = 0
    model = CFG.model_specialist
    answer, calls_made, usd = '', 0, st.get('usd', 0.0)
    cap_hit = False
    gathered: list[dict] = []
    #   ★★★ 같은 인자로 이미 부른 도구 — 실측에서 모델이 `flow_investor` 를 **같은
    #     인자로 다섯 번** 불러 맥락이 135 → 8,550 토큰으로 늘었다. 자료를 다시
    #     실으면 돈만 들고 답은 안 바뀐다.
    seen_calls: dict[str, dict] = {}
    #   ★★★ [PASS 4.5 Step 1 · 오너] **턴이 중복으로 상한을 태우고 끝나면 안 된다.**
    #     까닭을 고쳐도(위 ①) 되풀이가 영 없어진다는 보장은 없다 ⇒ 뒷막이를 둔다:
    #     같은 호출이 **두 번** 중복되면 다음 한 번은 **도구를 끄고** 부른다 —
    #     「가진 것으로 답하거나, 무엇이 없는지 분명히 말하라」. 그 호출은 반드시
    #     글을 내놓고 턴이 끝난다(모델이 또 도구를 부를 수가 없다).
    dup_seen = 0
    forced = False
    harness_empty = False

    for _ in range(int(lim['tool_calls_per_node']) + 3):
        #   ★ 뒷막이가 켜지면 **도구 없이** 한 번 부르고 끝낸다.
        if dup_seen >= 2 and not forced:
            forced = True
            #   ★★★ [PASS 4.6 Step 2a — **실측**] 빈 답의 까닭은 메시지 모양도
            #     도구 목록을 뺀 것도 **아니었다.** 둘 다 재현해 보니 글이 나온다
            #     (`user` 가 연달아 가도 되고 `tools=None` 도 글을 준다).
            #     실제로는 이 호출이 **터졌고** 그 예외를 `_upstream` 조건 때문에
            #     **조용히 삼켰다** — 원장에 이 호출의 줄이 **없다**는 것이 증거다
            #     (특화 호출 2줄 · 도구 호출 3개 · 뒷막이 줄 **0**).
            #   ⇒ ① 예외를 **조건 없이** 적는다 ② [J2] 빈 글이면 **한 번 재시도**
            #     ③ 그래도 비면 **코드가** 평서문을 쓰고 `harness_empty` 로 적는다.
            #     빈 최종 글은 모델의 포기가 아니라 **하네스의 결함**이다.
            messages.append({'role': 'user', 'content': (
                '도구를 더 부르지 마라. 같은 도구를 같은 인자로 되불렀고, 이미 받은 '
                '결과는 위에 있다. 지금 **사용자 질문에 한국어로** 답하라 — 위 결과에 '
                '있는 수만 쓰고, 데스크 양식으로, 첫 줄에 답을 적는다. 정말로 없는 '
                '수가 있으면 **무엇이 없는지** 한 줄로 적어라. 도구 호출 이야기를 '
                '답으로 쓰지 마라.')})
            text = ''
            for attempt in (1, 2):
                try:
                    #   ★ 도구 정의는 **그대로 두고** `tool_choice='none'` 으로 끈다.
                    r = call(kind='specialist', system=system, messages=messages,
                             tools=defs, tool_choice='none')
                    usd += _record(st, chosen, r['model'], r['usage'], False)
                    text = (r['text'] or '').strip()
                except Exception as exc:  # noqa: BLE001
                    #   ★ 조건 없이 **적는다.** 삼키면 다음 사람이 또 눈이 먼다.
                    _emit({'type': 'error', 'code': 'backstop_failed',
                           'recoverable': True,
                           'message': (f'뒷막이 {attempt}차 — '
                                       f'{type(exc).__name__}: {scrub(exc)[:160]}')})
                    text = ''
                if text:
                    break
            if text:
                _emit({'type': 'text.delta', 'text': text})
                answer = text
                _emit({'type': 'error', 'code': 'duplicate_backstop',
                       'recoverable': True,
                       'message': f'같은 호출이 {dup_seen}번 중복됐다 — 도구를 끄고 '
                                  '가진 결과로 답하게 했다.'})
            else:
                #   ★★★ [J2] **빈 글로 끝나지 않는다.** 무엇을 물었고 무엇이 없나를
                #     코드가 한국어로 적는다. 이것은 `abstained` 가 아니라
                #     **`harness_empty`** 다 — 모델이 포기한 것이 아니다.
                got = ' · '.join(dict.fromkeys(
                    g['name'] for g in gathered
                    if (g.get('result') or {}).get('ok')))
                answer = (
                    '**이 답은 코드가 적었다 — 모델이 글을 내놓지 못했다.**\n\n'
                    f'물은 것: {st.get("question")}\n'
                    f'이 턴에 받은 결과: {got or "없다"}\n'
                    '없는 것: 그 물음에 답할 **집계 값**이다 — 같은 도구를 같은 '
                    '인자로 되불러 더 받지 못했다. 기간(start·end)과 '
                    '`stat` 을 지정해 다시 물어 주세요.\n\n'
                    '이 글에는 수가 하나도 들어 있지 않다.')
                harness_empty = True
                _emit({'type': 'error', 'code': 'harness_empty',
                       'recoverable': False,
                       'message': '뒷막이가 두 번 다 빈 글을 받았다 — 코드가 '
                                  '평서문을 적었다(포기가 아니라 하네스 결함이다).'})
            break
        if _out_of_time(st):
            _emit({'type': 'error', 'code': 'timeout',
                   'message': f"{lim['question_wall_clock_s']}초를 넘었다 — 멈춘다."})
            break
        try:
            r = call(kind='specialist', system=system, messages=messages, tools=defs)
        except TooLong as exc:
            #   ① **도구 결과부터** 줄인다. 긴 쪽이 거기다 — 줄 200개짜리 표 넷이
            #      들어오면 이력을 아무리 잘라도 안 줄어든다.
            if shrink < len(SHRINK_ROWS):
                keep = SHRINK_ROWS[shrink]
                shrink += 1
                messages, cut = _shrink_tool_results(messages, keep)
                if cut:
                    _emit({'type': 'error', 'code': 'rows_trimmed', 'recoverable': True,
                           'message': (f'입력 {exc.tokens:,} 토큰이 천장 '
                                       f'{exc.ceiling:,} 을 넘어 도구 결과 {cut}개를 '
                                       f'{keep}줄로 줄였다.')})
                    continue
            #   ② 그다음 **가장 오래된 턴**. 시스템 프롬프트와 이번 질문은 안 버린다.
            if q_at > 0:
                messages = messages[1:]
                q_at -= 1
                _emit({'type': 'error', 'code': 'history_trimmed', 'recoverable': True,
                       'message': '입력 천장을 넘어 가장 오래된 턴을 버렸다.'})
                continue
            #   ③ 정직하게 말한다. ⛔ **크기 때문에 Sonnet 으로 올려 타지 않는다** —
            #      더 비싼 모델에 더 긴 프롬프트를 보내는 꼴이라 고치는 것이 아니다.
            _emit({'type': 'error', 'code': 'too_long',
                   'message': (f'이 질문의 입력이 {exc.tokens:,} 토큰으로 천장 '
                               f'{exc.ceiling:,} 을 넘었고, 도구 결과와 이력을 다 줄여도 '
                               '안 들어간다. 질문을 좁혀 다시 물어라.')})
            return {'stop': 'too_long', 'usd': usd, 'tool_results': gathered}
        except Exception as exc:  # noqa: BLE001
            code = _upstream(exc)
            if code is not None:
                return {'stop': code, 'usd': usd, 'tool_results': gathered}
            _emit({'type': 'error', 'code': 'model_failed',
                   'message': scrub(exc)[:240]})
            break
        usd += _record(st, chosen, r['model'], r['usage'], False)
        if r['truncated']:
            #   ★ 잘린 답을 **완성된 답처럼 내보내지 않는다.** 있는 만큼 보이고 말한다.
            _emit({'type': 'error', 'code': 'max_tokens', 'recoverable': True,
                   'message': (f"답이 {lim['max_tokens_specialist']} 토큰에서 잘렸다 — "
                               '아래는 거기까지다. 질문을 좁혀 다시 물어라.')})

        if r['text']:
            #   한 덩이로 보낸다. 토큰 단위 스트리밍은 다음 판 — 이 판의 계약은
            #   사건의 **순서**(spec B5)이고 그건 이대로 지켜진다.
            _emit({'type': 'text.delta', 'text': r['text']})
            answer += r['text']
        if not r['tool_uses']:
            break

        messages.append({'role': 'assistant', 'content': r['content']})
        block = []
        for tu in r['tool_uses']:
            if calls_made >= int(lim['tool_calls_per_node']):
                #   ★ [1e] 깃발을 든다 — 이 턴의 답은 **포기문**이어야 한다.
                cap_hit = True
                res = tools.fail(
                    f"이 노드의 도구 호출 상한 {lim['tool_calls_per_node']} 에 닿았다. "
                    '더 못 부른다 ⇒ **반쪽 수를 답으로 쓰지 말고**, 무엇을 확인하지 '
                    '못했는지 적어라.')
            else:
                key = tu['name'] + json.dumps(tu['input'], sort_keys=True,
                                              ensure_ascii=False)
                #   ★★★ [H4 → H3, 오너 2026-11-25] **칸을 쓴다.** PASS 4.3 에서 내가
                #     「중복은 칸을 안 쓴다 + 앞 결과를 그대로 다시 싣는다」로 바꿨고
                #     오너가 그 지시를 **철회했다**. 실측이 그 쪽을 지지한다:
                #     앞 결과를 다시 실으면 맥락이 불어 한 문항이 **$0.1838** 까지
                #     갔고(앞 판 같은 문항 $0.0522), 그러면서도 모델은 되부르기를
                #     멈추지 않았다 — 되부름을 멈추게 한 것은 결과가 아니라 **상한**이다.
                #   ⇒ 짐은 **다시 안 싣고**, 한 줄로 앞 결과를 가리키고, 칸을 쓴다.
                #   ★★★ [PASS 4.6 — 실측] 한 응답이 **같은 tool_use 를 여럿** 담는다
                #     (원장: 특화 호출 2번에 도구 호출 3개). 턴의 꼭대기에서만 세면
                #     중복이 **셋 이상**까지 간다(지역 흘림에서 3까지 났다).
                #     ⇒ 둘을 넘으면 그 응답 안에서 더 안 돈다 — 뒷막이가 받는다.
                key0 = tu['name'] + json.dumps(tu['input'], sort_keys=True,
                                               ensure_ascii=False)
                if key0 in seen_calls and dup_seen >= 2:
                    continue
                calls_made += 1
                _emit({'type': 'tool.start', 'callId': tu['id'], 'name': tu['name'],
                       'target': json.dumps(tu['input'], ensure_ascii=False)[:160],
                       'agent': f'agent:{chosen}'})
                if key in seen_calls:
                    #   ★★★ [H3] **한 줄 알림.** 짐을 다시 싣지 않는다(맥락이 불어
                    #     돈이 든다) 그리고 0행도 주지 않는다(「자료가 없다」로 읽힌다).
                    #     ⇒ `ok` 를 **거짓**으로 둬서 모델이 「결과」로 오해하지 않게
                    #     하고, 앞 호출이 **어디 있나**를 가리킨다.
                    prev = seen_calls[key]
                    dup_seen += 1
                    #   ★ [L2] 앞 호출이 **실패**였으면 짐이 없으므로 그 까닭을
                    #     한 줄로 같이 준다 — 없으면 모델이 다시 부를 수밖에 없다.
                    _why = ''
                    if not (prev['result'] or {}).get('ok'):
                        _r = ((prev['result'].get('absent') or [{}])[0]
                              .get('reason') or '')
                        _why = (f' 그 호출은 **실패했고 까닭은 그대로다**: {_r[:220]} '
                                '⇒ 같은 인자로는 다시 안 된다. **인자를 바꿔라.**')
                    #   ★★★ [PASS 4.5 Step 1] **오류로 주면 모델이 그대로 다시 부른다.**
                    #     실측 4.4: 네 문항에서 같은 호출이 5·5·3·3번 되풀이됐고, 그
                    #     까닭이 여기였다 — `ok=False` 는 `is_error=True` 로 모델에게
                    #     가고(그 줄은 `not res.get('ok')` 다), **실패한 도구를 다시
                    #     부르는 것은 올바른 반응**이다. 되풀이는 모델의 고집이 아니라
                    #     내가 보낸 신호였다.
                    #     ⇒ 중복은 **성공한 알림**이다: 짐은 없고(토큰을 안 쓴다),
                    #       어디에 있나와 **무엇을 바꿔야 하나**를 한 줄로 말한다.
                    res = {'ok': True, 'data': [],
                           'source': {'table': (prev['result'].get('source') or {})
                                      .get('table'), 'asof': None, 'rows': 0,
                                      'latencyMs': 0},
                           'absent': [{
                               'what': '같은 인자로 이미 부른 도구 — 오류가 아니다',
                               'reason': (
                                   f'`{tu["name"]}` 을 이 턴의 **호출 #{prev["n"]} 에서 '
                                   f'같은 인자로 이미 불렀고 그 결과는 위에 있다.** '
                                   '다시 부르면 같은 답이라 짐을 싣지 않았다(실패가 '
                                   '아니다 — 다시 부르지 마라). 상한은 한 칸 **썼다**. '
                                   '필요한 것이 **집계**(최대·최소·합계·평균·건수)라면 '
                                   '원자료를 다시 받는 것이 아니라 `stat` 을 넣어라. '
                                   '기간이 좁으면 `start`+`end` 를 넣어라.'
                                   + _why)}]}
                else:
                    res = tools.call(tu['name'], tu['input'])
                    #   ★★★ [L2 · 오너] **실패도 센다.** 앞 판은 `if res.get('ok')`
                    #     라 **실패한 호출은 중복으로 안 잡혔다** — 알림도 뒷막이도
                    #     안 걸리고 상한만 탔다. 실측 4.7: `change` 여섯 문항이
                    #     7~8번 같은 거절을 받으며 **중복 0** 으로 적혔다.
                    seen_calls[key] = {'result': res, 'n': calls_made}
            src = res.get('source') or {}
            #   ★ [OWNER 2026-12-02] 모델 맥락에서 **뺀 열**을 적는다 — 빈 열과 꼴
            #     밖의 열이다. 모델에게는 안 알리고(그러면 그것을 단서로 쓴다) 개발
            #     판과 원장에만 남긴다. 세는 자는 `tools.model_columns` **한 자리**다.
            _dropped = tools.model_columns(res, tu['name'])[1]
            _emit({'type': 'tool.end', 'callId': tu['id'],
                   'status': 'complete' if res.get('ok') else 'error',
                   'durationMs': src.get('latencyMs', 0), 'rows': src.get('rows', 0),
                   'table': src.get('table'), 'asof': src.get('asof'),
                   'droppedColumns': _dropped,
                   'absent': res.get('absent') or []})
            if res.get('ok') and isinstance(res.get('data'), list) and res['data']:
                #   UI 는 **전체**를 받는다(모델은 200줄까지) — 사람이 「잘렸다」를 알아야 한다.
                #   ★ `title` 과 `shape` 는 **보는 자리가 다르다**: 제목은 도구·표
                #     이름이라 개발 판에만 서고, 사람 화면은 `label` + `shape` 로
                #     조밀 표를 짓는다(없으면 빈 열만 뺀 날 표다).
                _emit({'type': 'table', 'callId': tu['id'],
                       'title': f"{tu['name']} — {src.get('table')}",
                       'label': tools.label_of_call(tu['name'], tu['input'],
                                                    src.get('table')),
                       #   ★ 꼴은 **열로** 고른다 — 모델이 `sql_read` 로 같은 표를
                       #     직접 읽은 턴에서도 사람은 같은 조밀 표를 봐야 한다.
                       'shape': tools.shape_for(tu['name'], res['data'][0].keys()),
                       'columns': list(res['data'][0].keys()),
                       'rows': res['data'], 'source': src})
            #   `args` 도 남긴다 — 질문 장부가 `sql_read` 의 SQL 을 여기서 뽑는다.
            #   (화면으로는 안 나간다. 사건은 이미 `tool.start` 가 보냈다.)
            gathered.append({'toolCallId': tu['id'], 'name': tu['name'],
                             'args': tu['input'], 'result': res,
                             #   ★ 모델이 **실제로 본 것**을 증거가 읽을 수 있게.
                             'cut': truncation_of(res)})
            #   ★ 모델에게는 **200줄까지**(`tools.for_model`), UI 에는 전체.
            #     그리고 실패는 `is_error` 로 **말해 준다** — 성공한 꼴로 주면 모델이
            #     빈 결과를 「0 이다」로 읽는다.
            block.append({'type': 'tool_result', 'tool_use_id': tu['id'],
                          'is_error': not res.get('ok'),
                          'content': json.dumps(tools.for_model(res, tu['name']),
                                                ensure_ascii=False, default=str)})
        messages.append({'role': 'user', 'content': block})

    return {'answer': answer, 'messages': messages, 'model': model,
            'escalated': False, 'usd': usd, 'tool_results': gathered,
            'cap_hit': cap_hit, 'harness_empty': harness_empty,
            #   ★★★ 올려 타기 전 답글 — 증거의 그 칸.
            'pre_answer': answer}


def _rewrite(st: State, chosen: str, instruction: str,
             usd: float) -> tuple[str | None, float]:
    """같은 모델·같은 맥락으로 **한 번** 다시 쓴다. 올려 타는 것이 아니다.

    ⚠ 실패하면 **원래 답을 지키고** 돈만 센다 — 다시 쓰기가 답을 잃는 길이 되면 안 된다.
    """
    try:
        r = call(kind='specialist', system=_system(chosen),
                 messages=[*st.get('messages', []),
                           {'role': 'user', 'content': instruction}],
                 tools=tools.tool_defs(AGENT_TOOLS[chosen]))
        usd += _record(st, chosen, r['model'], r['usage'], False)
        return (r['text'] or None), usd
    except Exception as exc:  # noqa: BLE001
        if _upstream(exc) is None:
            _emit({'type': 'error', 'code': 'rewrite_failed',
                   'message': scrub(exc)[:200]})
        return None, usd


def _reabstain(st: State, chosen: str, answer: str,
               usd: float) -> tuple[str, float, bool]:
    """[1e] 상한에 닿았는데 포기문이 아니면 한 번 다시 쓰고, 그래도 아니면 **경고를 박는다**."""
    #   ★★★ [H4 · 오너] **빈 답은 답이 아니다.** 앞 판은 이 줄의 `not answer` 가
    #     **먼저 빠져나가서** 상한에 닿은 빈 턴에 아무 글도 안 붙었다 — 실측
    #     PASS 4.3 에서 `extreme-irs-10y-max`·`extreme-fut-max` 두 문항이 **빈
    #     글자**를 답으로 내보냈다(호출 8·7, 중복 5·5). 모델을 또 부르지 않고
    #     **코드가** 포기문을 쓴다(돈이 안 들고, 반드시 글이 있다).
    if not (answer or '').strip():
        text = (f'**확인하지 못했습니다.** 이 턴은 도구 호출 상한'
                f'({CFG.limits["tool_calls_per_node"]}회)에 닿았고 모델이 답을 '
                '한 글자도 내놓지 않았습니다. 같은 인자로 같은 도구를 되부른 것이 '
                '그 까닭입니다 — 물음을 좁히거나 기간·stat 을 지정해 다시 물어 주세요. '
                '이 글은 **코드가** 적은 것이고 수는 하나도 들어 있지 않습니다.')
        _emit({'type': 'error', 'code': 'empty_answer_filled', 'recoverable': True,
               'message': '모델이 빈 답을 냈다 — 코드가 포기문을 적었다.'})
        _emit({'type': 'text.delta', 'text': text, 'rewrite': True})
        return text, usd, False
    if not st.get('cap_hit') or abstained(answer):
        return answer, usd, False
    _emit({'type': 'error', 'code': 'capped_not_abstained', 'recoverable': True,
           'message': '상한에 닿았는데 답이 포기문이 아니다 — 한 번 다시 쓴다.'})
    text, usd = _rewrite(st, chosen,
                         'You hit the tool-call cap for this turn, so part of the data '
                         'was never fetched. Rewrite the answer as an explicit '
                         'abstention: say in the first sentence what you could not '
                         'confirm and why, keep only figures you did fetch and label '
                         'them as partial, and do not present a partial sum or a '
                         'partial range as the answer.', usd)
    if text:
        _emit({'type': 'text.delta', 'text': '\n\n' + text, 'rewrite': True})
        answer = text
        if abstained(answer):
            return answer, usd, False
    #   ★ 그래도 아니면 **코드가** 머리에 박는다. 모델의 선의에 맡기지 않는다.
    warn = ('⚠ 도구 호출 상한에 닿아 **일부 자료를 못 받은 턴**이다 — 아래 수는 받은 '
            '구간만의 것이고 물음의 답이 아니다.')
    return warn + '\n\n' + answer, usd, True


# ── 노드 ③  validate — **코드가 한다. 모델이 아니다** [D6] ──────────────────
def node_validate(st: State) -> dict:
    if st.get('stop'):
        return {}
    lim = CFG.limits
    chosen = st['agent']
    answer = st.get('answer', '')
    reason_code: str | None = st.get('escalation_reason')
    results = st.get('tool_results') or []
    usd = st.get('usd', 0.0)
    escalated = bool(st.get('escalated'))
    model = st.get('model', CFG.model_specialist)

    #   ★★★ [1d·1e] **말 검사를 수 검사보다 먼저** 한다 — 다시 쓴 답을 검사해야
    #     하는데, 순서를 뒤집으면 검사한 답과 내보내는 답이 **다른 글**이 된다.
    #     둘 다 다시 쓰기는 **한 번씩**이다.
    #   ★ [I4] 말 검사는 이제 **사다리 안**에서 모든 칸의 글에 돈다 — 여기서
    #     따로 돌리지 않는다(돌리면 한 번에 두 번 고쳐 쓰게 되고, 사다리가 낸 글은
    #     여전히 검사되지 않았다). 포기문 채우기(H4)는 여기 남는다 — 그건 글이
    #     **없을 때** 글을 만드는 자이고 검사가 아니다.
    answer, usd, capped_warn = _reabstain(st, chosen, answer, usd)

    unmatched, matched = check_numbers(answer, results)
    #   ★★★ 그 옆에 **집계 검사**. `check_numbers` 는 「그 수가 자료에 있나」를 묻고
    #     이 자는 **「그 주장이 참인가」**를 묻는다 — 5.75 가 자료에 있으면서도
    #     「최저」가 아닌 자리를 저쪽은 **원리상** 못 본다(PASS 3 V6).
    wrong, unverified = aggregate.check(answer, results)
    #   ★★★ [Step 5] **잘린 결과를 전부로 읽고 센 수.** 그 수는 자료에 실재하므로
    #     `check_numbers` 가 원리상 못 잡고, 통계 낱말이 없으면 `aggregate.check` 도
    #     못 잡는다 — 자가 따로 있어야 하는 세 번째 갈래다(실측 두 문항).
    cut_counts = counted_from_truncated(answer, results)
    unmatched = [*unmatched, *[c for c in cut_counts if c not in unmatched]]
    #   ★★★ [Step 3] **이름표 가드.** 물음이 부른 상품과 도구가 푼 코드가 어긋나나.
    #     34.2bp 는 도구가 제대로 준 수였다 — 틀린 것은 **어느 줄을 읽었나**다.
    mislabel = curves.label_mismatch(st.get('question', ''), results)
    #   ★★★ [Step 1 · 오너] **울린 순간의 수를 잡는다.** 앞 판은 `objected` 를
    #     이 함수 **끝**에서 만들었고, 그 자리는 재검사가 `unmatched` 를 **이미 비운**
    #     뒤다 ⇒ 실측 PASS 4.3 에서 올려 탄 여섯 중 다섯이 `numbers: []` 로 남았고
    #     「어느 수에 걸렸나」를 또 못 셌다. 검사가 실패한 **그 자리**에서 베낀다.
    def _snapshot() -> dict:
        return {'numbers': list(unmatched), 'truncatedCounts': list(cut_counts),
                'aggregates': [{'stat': w['stat'], 'said': w['said'],
                                'sentence': w['sentence']} for w in wrong],
                'labels': list(mislabel)}

    def _failing() -> bool:
        #   ★★★ [I4 · 오너] **어느 칸이 낸 글이든 모든 검사를 지난다.** 앞 판은
        #     말 검사(한국어)가 사다리 **앞**에서만 돌아, 사다리가 낸 영어 답글이
        #     그대로 사용자에게 나갔다(실측 `extreme-spread-min`: "You're right,
        #     I'll withdraw that sentence." 가 최종 답이었다).
        return bool(unmatched or wrong or mislabel or bad_lang or is_meta
                    or unstated)

    def _lang_meta() -> None:
        nonlocal bad_lang, is_meta, unstated
        bad_lang = wrong_language(st.get('question', ''), answer)
        #   [2c] 검사에게 대답한 글은 답이 아니다 — 다음 칸으로 보낸다.
        is_meta = meta_reply(answer)
        #   [4c] 도구가 비거래일·범위 밖을 말했는데 답이 그걸 안 적고 수를 냈나.
        #   ★ [L3] 조언 물음은 **물음**에서만 보인다 — 같이 넘긴다.
        unstated = unstated_condition(answer, results,
                                      st.get('question', ''))

    def _recheck() -> None:
        nonlocal unmatched, matched, wrong, unverified, cut_counts, mislabel
        unmatched, matched = check_numbers(answer, results)
        wrong, unverified = aggregate.check(answer, results)
        cut_counts = counted_from_truncated(answer, results)
        unmatched = [*unmatched, *[c for c in cut_counts if c not in unmatched]]
        mislabel = curves.label_mismatch(st.get('question', ''), results)
        _lang_meta()

    def _objection() -> str:
        """다음 칸에 줄 글. **모델을 꾸짖지 않는다** — 사용자 질문에 다시 답하게 한다.

        ★★★ [Step 2b · 오너] 앞 판의 이 글은 「Your sentence … claims X, but
          recomputing … does not give that value」 꼴의 **비판문**이었고, 모델은
          질문 대신 **비평가에게** 답했다(실측 셋: 「그 문장은 제 답에 없었고 …」·
          「수정하겠습니다 …」·「You're right, I'll withdraw …」). 그 글들이
          **최종 답으로 사용자에게 나갔다.**
        ⇒ 모양을 바꾼다: **원래 질문** + 걸린 **구절** + 지시 하나
          (「그 주장 없이 사용자 질문에 다시 답하라」). 2인칭 비난을 쓰지 않는다.
        """
        flagged = []
        for raw in unmatched[:6]:
            flagged.append(f'- "{_around(answer, raw)}" — 이 턴 도구 결과에 없는 수')
        for c in cut_counts[:4]:
            flagged.append(f'- "{c}" — 잘린 결과의 줄을 센 수(전부가 아니다)')
        for w in wrong[:3]:
            flagged.append(f'- "{w.get("span") or w["sentence"][:110]}" — '
                           f'{w["stat"]} 주장을 이 턴 자료로 다시 셈하면 안 맞는다')
        for m in mislabel[:3]:
            flagged.append(
                f'- 물음은 {m["wantedLabel"]}({m["wanted"]}) 인데 쓴 결과는 '
                f'{" / ".join(m["gotLabels"])} 다')
        if bad_lang:
            flagged.append('- 답이 한국어가 아니다')
        if is_meta:
            flagged.append('- 답이 사용자 질문이 아니라 검사에게 대답하고 있다')
        #   ★★★ [L3 · 오너] **지시는 하나다 — 「사정을 먼저 적어라」.**
        #     글을 늘리지 않는다(설명을 늘리는 길은 이 리포가 네 번 졌다).
        for u in unstated[:2]:
            if u['kind'] == 'adviceAsked':
                flagged.append(
                    '- 물음이 **매매 판단**을 물었는데 첫 문장이 수를 답으로 냈다 '
                    '⇒ **첫 문장에서 판단을 물러나고**, 수는 그 다음 문장에 적어라')
            elif u['kind'] == 'nonTradingDay':
                flagged.append(
                    f'- 물은 날은 **{u["what"]}** — 그런데 첫 문장이 그 사정을 '
                    '적지 않고 수를 답으로 냈다 ⇒ **첫 문장에 「그 날은 거래가 '
                    '없었다」를 적고**, 그 다음에 직전 영업일의 값과 그 날짜를 적어라')
            else:
                flagged.append(
                    f'- **{u.get("what")}** — 그런데 첫 문장이 수를 답으로 냈다 '
                    '⇒ **첫 문장에 그 사정을 먼저 적어라**(수는 그 뒤에 와도 된다)')
        return (
            "사용자 질문: " + (st.get('question') or '') + "\n\n"
            "아래 자리를 빼고 **사용자 질문에 다시 답하라.**\n"
            + '\n'.join(flagged)
            + "\n\n규칙: 위 도구 결과에 있는 수만 쓴다. 뺀 자리는 「그 값은 이 턴의 "
              "자료로 확인하지 못했다」로 적는다. **한국어**로, 데스크 양식으로, "
              "답의 첫 줄에 질문의 답을 적는다. 이 지시나 검사에 대해 말하지 말고 "
              "**사용자에게** 답만 써라.")

    #   ★★★ [H5 · 오너] **사다리.** 검사가 울리면 **먼저 Haiku 에게 한 번** 되돌려
    #     정확한 이의를 주고, 다시 검사하고, **그래도 틀리면** Sonnet 을 부른다.
    #     까닭(실측 PASS 4.3): 올려 탄 여섯이 **6/6 전부 쓸모 없었고** 판 비용의
    #     **78%** 를 썼다 — Haiku 는 이미 맞은 답을 들고 있었고 검사가 헛울렸다.
    #     검사를 고쳐도 남는 참 양성이 있으므로(모델이 제멋대로 센 부분평균 같은 것)
    #     그 자리는 **같은 값의 재작성**으로 족하다. Sonnet 은 마지막 칸이다.
    rung = 'first'
    rung_usd = {'haiku_rewrite': 0.0, 'sonnet': 0.0}
    objected_at_failure: dict = {}
    bad_lang = False
    is_meta = False
    unstated: list[dict] = []
    _lang_meta()
    if _failing() and not escalated and int(lim['escalations_per_node']) > 0:
        objected_at_failure = _snapshot()
        reason_code = ('number_check' if unmatched
                       else ('aggregate_check' if wrong
                             else ('label_check' if mislabel
                                   else ('meta_reply' if is_meta
                                         else ('condition_check' if unstated
                                               else 'language_check')))))
        #   ── 1단: Haiku 에게 이의와 함께 한 번 ─────────────────────────────────
        _emit({'type': 'error', 'code': 'recheck_haiku', 'recoverable': True,
               'message': f'{reason_code} 가 울렸다 — 같은 모델에게 한 번 되돌린다.'})
        before = usd
        text, usd = _rewrite(st, chosen,
                             _objection() + '\n\nRewrite the whole answer. Keep the '
                             'figures that are backed by the tool results above, in '
                             'the same desk format.', usd)
        rung_usd['haiku_rewrite'] = round(usd - before, 6)
        if text:
            answer = text
            _emit({'type': 'text.delta', 'text': '\n\n' + text, 'rewrite': True})
            _recheck()
        if not _failing():
            rung = 'haiku_rewrite'
        else:
            #   ── 2단: Sonnet ───────────────────────────────────────────────────
            _emit({'type': 'escalate', 'node': chosen, 'from': model,
                   'to': CFG.model_escalation,
                   'reason': f'{reason_code} — Haiku 되돌리기 뒤에도 남았다: '
                             + _objection()[:300]})
            escalated = True
            before = usd
            try:
                #   `kind='escalated'` 가 Sonnet + thinking between_tools +
                #   effort high + tool_choice auto 를 **고정으로** 싣는다 [D4].
                r = call(kind='escalated', system=_system(chosen),
                         messages=[*st.get('messages', []),
                                   {'role': 'user', 'content': _objection()}],
                         tools=tools.tool_defs(AGENT_TOOLS[chosen]))
                model = r['model']
                usd += _record(st, chosen, model, r['usage'], True)
                if r['text']:
                    answer = r['text']
                    _emit({'type': 'text.delta', 'text': '\n\n' + r['text'],
                           'rewrite': True})
                _recheck()
                rung = 'sonnet'
            except Exception as exc:  # noqa: BLE001
                rung = 'sonnet_failed'
            finally:
                rung_usd['sonnet'] = round(usd - before, 6)

    gaps = _gaps(results)
    if capped_warn:
        gaps.append({'what': '도구 호출 상한에 닿은 뒤의 수',
                     'reason': ('상한에 닿아 더 못 불렀고 답이 포기문이 아니다 — '
                                '아래 수는 **본 구간만**의 것이라 답으로 쓸 수 없다. '
                                '질문을 좁혀 다시 물어라.')})
    #   ★ 어긋난 집계 주장도 **지운다.** 지어낸 수와 같은 등급이다 — 자료에 있는 수를
    #     엉뚱한 통계로 부른 것이고, 사람은 그 문장을 사실로 읽는다.
    for w in wrong:
        gaps.append({'what': f'{w["stat"]} 주장 {w["said"]}',
                     'reason': (f'이 턴의 자료로 다시 셈하니 그 값이 {w["stat"]} 가 '
                                '아니다 — 지웠다. 「눈으로 센 셈이 틀린 것」은 지어낸 '
                                '수와 다른 결함이고, 수 검사가 원리상 못 잡는다.')})
    if wrong:
        _emit({'type': 'error', 'code': 'aggregate_wrong', 'recoverable': True,
               'message': ('다시 셈해 보니 어긋난 주장 ' +
                           ', '.join(f'{w["stat"]}={w["said"]}' for w in wrong[:4]) +
                           ' 을 지웠다.')})
    #   ⚠ **확인 못 한 주장은 틀렸다고 하지 않는다.** 적어만 두고 넘어간다 —
    #     그리고 이것만으로는 **올려 타지 않는다**(위 분기가 `wrong` 만 본다).
    for u in unverified:
        gaps.append({'what': f'{u["stat"]} 주장 {u["said"]} — 확인 못 함',
                     'reason': ('그 값이 어느 열·어느 창의 통계인지 하나로 집지 못했다. '
                                '틀렸다는 뜻이 아니라 **못 셌다**는 뜻이다.')})
    for m in mislabel:
        gaps.append({'what': f'{m["wantedLabel"]}({m["wanted"]}) 를 물었는데 '
                             f'{" · ".join(m["gotLabels"])} 를 읽었다',
                     'reason': ('도구 결과의 커브가 물음의 상품과 다르다 — 수 검사는 '
                                '이것을 **원리상 못 잡는다**(그 수는 제대로 나온 '
                                '수다). 이름으로 다시 불러라.')})
    if mislabel:
        _emit({'type': 'error', 'code': 'label_mismatch', 'recoverable': True,
               'message': ('물음의 상품과 도구가 읽은 커브가 다르다: '
                           + ' · '.join(f'{m["wantedLabel"]}→{m["gotLabels"]}'
                                        for m in mislabel))})
    #   ★★★ [Step 5 · 오너] **상한에 닿은 턴은 못 받친 수를 글에서 지운다.**
    #     앞 판은 `gaps` 에 「지웠다」라고 **적기만** 했고 답글에는 그 수가 그대로
    #     남아 있었다(실측: 코드가 지운다고 말하면서 안 지웠다). 사람은 본문을 읽는다.
    #   ⚠ 상한에 닿은 턴에만 한다 — 그 턴은 자료가 반쪽이라 수가 **거의 틀리다.**
    #     평시에는 올려 타기와 `gaps` 가 그 일을 한다(글을 함부로 고치지 않는다).
    if st.get('cap_hit') and unmatched:
        for raw in unmatched:
            answer = answer.replace(raw, '[지움]')
        _emit({'type': 'error', 'code': 'numbers_redacted', 'recoverable': True,
               'message': ('상한에 닿은 턴이라 못 받친 수 ' + ', '.join(unmatched[:6])
                           + ' 을 **본문에서 지웠다**.')})
    if unmatched:
        #   ★★★ 그래도 걸리면 **그 주장을 지운다.** 모델을 믿고 내보내지 않는다.
        for raw in unmatched:
            gaps.append({'what': f'답에 적힌 수 {raw}',
                         'reason': ('이 턴의 어느 도구 결과에도 없는 수다 — 지웠다. '
                                    '모델이 수를 만들지 않는다는 규율(D6)이 이 자리다.')})
        _emit({'type': 'error', 'code': 'numbers_dropped',
               'message': ('도구 결과에 없는 수 ' + ', '.join(unmatched[:6]) +
                           ' 을 답에서 지웠다.'), 'recoverable': True})

    #   ★ [Q3] 증거 사건 — `sources` **앞**에 보낸다(화면이 답 아래에 접어 둔다).
    _ev = _evidence(results)
    if st.get('carried_asof'):
        #   ★ [R2] 접힌 줄이 **이어받은 날**을 보인다 — 사람이 「어느 날 얘기인가」를
        #     묻지 않아도 알 수 있어야 한다. 요청이 날짜를 줬으면 이 칸은 없다.
        _ev['carriedAsof'] = st['carried_asof']
    _emit(_ev)
    _emit({'type': 'sources', 'sources': _sources(results), 'gaps': gaps,
           'numbersChecked': len(matched), 'numbersDropped': len(unmatched),
           'aggregatesWrong': len(wrong), 'aggregatesUnverified': len(unverified)})
    return {'answer': answer, 'usd': usd, 'escalated': escalated, 'model': model,
            'escalation_reason': reason_code,
            'unverified_aggregates': len(unverified),
            #   ★★★ [Step 1] **걸린 수 그대로.** 「number_check 가 울렸다」만 적으면
            #     다음 사람이 또 「어느 수였나」를 못 센다.
            #   ★★★ [Step 1] **울린 순간**의 사진이다 — 재검사가 비운 뒤가 아니다.
            'objected': {'check': reason_code, **objected_at_failure},
            'rung': rung, 'rung_usd': rung_usd,
            'compared': compared_pool(results)}


# ── 그래프 ────────────────────────────────────────────────────────────────────
def _build():
    g = StateGraph(State)
    g.add_node('router', node_router)
    g.add_node('specialist', node_specialist)
    g.add_node('validate', node_validate)
    g.set_entry_point('router')
    g.add_edge('router', 'specialist')
    g.add_edge('specialist', 'validate')
    g.add_edge('validate', END)
    return g.compile()


GRAPH = _build()


def run(*, question: str, user: str, thread_id: str, history: list[dict],
        agent: str | None, asof: str | None, carried_asof: str | None = None,
        ip: str | None = None) -> Iterator[dict]:
    """한 질문. 사건을 흘린다 — **spec B5 의 갈래 그대로**."""
    today = dt.date.today().isoformat()
    yield {'type': 'message.start', 'threadId': thread_id, 'mode': 'chat'}
    state: State = {
        'question': question, 'user': user, 'thread_id': thread_id,
        'history': history, 'mention': agent, 'asof_in': asof, 'today': today,
        #   ★ [R2] 이어받은 날 — 증거 사건이 접힌 줄에 보인다. 요청이 날짜를
        #     줬으면 `None` 이다(그때는 이어받은 것이 아니다).
        'carried_asof': carried_asof,
        't_start': time.monotonic(), 'usd': 0.0, 'tool_results': [],
        'answer': '', 'asof': asof or today, 'agent': 'cross',
        'model': CFG.model_specialist, 'escalated': False, 'messages': [],
        'stop': None, 'escalation_reason': None, 'unverified_aggregates': 0,
        'pre_answer': '', 'objected': {}, 'rung': 'first', 'rung_usd': {},
        'compared': [], 'harness_empty': False,
    }
    final: dict = {}
    try:
        for mode, chunk in GRAPH.stream(
                state, stream_mode=['custom', 'values'],
                config={'recursion_limit': int(CFG.limits['recursion_limit'])}):
            if mode == 'custom':
                yield chunk
            else:
                final = chunk
    except Exception as exc:  # noqa: BLE001
        yield {'type': 'error', 'code': 'graph_failed', 'message': scrub(exc)[:240]}
        yield {'type': 'message.end', 'stopReason': 'error'}
        return

    stop = final.get('stop')

    #   ── 질문 장부 한 줄 [Item 4] — **기록만.** 도는 모양은 안 바뀐다 ────────────
    #
    #   ★ 터져도 답을 죽이지 않는다. 장부가 못 써진 것과 답이 틀린 것은 다른 사고이고,
    #     기록 때문에 답을 잃는 것이 훨씬 나쁘다.
    try:
        used = final.get('tool_results') or []
        ledger.write_question(
            user=user, thread_id=thread_id, question=question,
            tools_used=[g.get('name', '?') for g in used],
            sqls=[str((g.get('args') or {}).get('sql'))
                  for g in used
                  if g.get('name') == 'sql_read' and (g.get('args') or {}).get('sql')],
            prompt_version=prompt_version(),
            escalated=bool(final.get('escalated')),
            escalation_reason=final.get('escalation_reason'),
            agent=final.get('agent'), stop_reason=stop or 'end_turn',
            unverified_aggregates=int(final.get('unverified_aggregates') or 0),
            #   ★ [OWNER S1] 로그인을 끈 판에서 `user` 는 **브라우저**다 ⇒ 「어디서
            #     왔나」를 같이 적어야 원장이 「누가 썼나」에 답할 수 있다.
            ip=ip)
    except Exception as exc:  # noqa: BLE001
        yield {'type': 'error', 'code': 'ledger_write_failed', 'recoverable': True,
               'message': scrub(exc)[:160]}

    #   ── 증거 한 장 [Step 1] — **골든과 라이브가 둘 다 지나는 자리** ─────────────
    #
    #   ★★★ `app.py` 에 두면 골든이 안 남고 `run_golden` 에 두면 라이브가 안 남는다.
    #     PASS 4.2b 에서 「올려 타기가 쓸모 있었나」를 못 센 까닭이 바로 그것이었다.
    #   ⚠ 터져도 답을 죽이지 않는다(장부와 같은 규율).
    try:
        used = final.get('tool_results') or []
        evidence.write(
            thread_id=thread_id, question=question, agent=final.get('agent'),
            asof=final.get('asof'), model=final.get('model'),
            escalated=bool(final.get('escalated')),
            escalation_reason=final.get('escalation_reason'),
            tool_calls=[evidence.tool_call_row(g, g.get('cut') or {
                'truncated': False, 'rowsShown': 0, 'rowsTotal': 0}) for g in used],
            pre_escalation_answer=final.get('pre_answer'),
            objected=final.get('objected') or {},
            final_answer=final.get('answer', ''),
            usd=float(final.get('usd') or 0.0),
            rung=final.get('rung'), rung_usd=final.get('rung_usd') or {},
            compared=final.get('compared') or [])
    except Exception as exc:  # noqa: BLE001
        yield {'type': 'error', 'code': 'evidence_write_failed', 'recoverable': True,
               'message': scrub(exc)[:160]}

    yield {'type': 'message.end',
           #   ★ [J2] 하네스가 글을 못 받은 턴은 **그렇게 적힌다** — 채점자가
           #     `abstained` 와 가를 수 있어야 한다.
           'stopReason': ('harness_empty' if final.get('harness_empty')
                          else (stop or 'end_turn')),
           'answer': final.get('answer', ''),
           'agent': final.get('agent'),
           'asof': final.get('asof'),
           'budget': {'usd': round(float(final.get('usd') or 0.0), 6)}}
