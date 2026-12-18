# -*- coding: utf-8 -*-
"""Anthropic SDK 를 **직접** 부른다 [D3]. LangChain 모델 래퍼를 끼우지 않는다.

까닭 둘:
  · **캐시 끊는 자리**를 우리가 정해야 한다. 래퍼는 메시지를 제 모양으로 다시 짜고
    그러면 프리픽스 바이트가 우리 손을 벗어난다.
  · **`usage` 칸**이 그대로 와야 한다. `cache_read_input_tokens` ·
    `cache_creation_input_tokens` · `output_tokens_details.thinking_tokens` 가
    원장의 금액과 사고(thinking) 기록을 가르는데 래퍼는 그걸 요약한다.

## 캐시 프리픽스

    [tools]  →  [system]  →  [messages]

가 렌더 순서다. 그래서 **안정된 것을 앞에** 둔다:
  · `tools` — 이름순으로 정렬된 도구 정의(`tools.tool_defs()` 가 정렬한다)
  · `system` — 역할 프롬프트. **타임스탬프도 요청별 글자도 없다.**
  · 마지막 system 블록에 `cache_control` 을 건다 ⇒ 도구+시스템이 함께 캐시된다.

★★★ 프리픽스에 `오늘은 2026-11-24` 를 넣으면 **매일 캐시가 깨진다.** 기준일은
  시스템이 아니라 **사용자 메시지**에 넣는다.

## 노드마다 설정이 **고정**이다 [D4]

| 노드 | 모델 | thinking | effort | 도구 | max_tokens |
|---|---|---|---|---|---|
| `router` | Haiku | `disabled` | `low` | 없음 | 512 |
| `specialist` | Haiku | `adaptive` | **안 보낸다**(모델 기본) | auto · strict | 4,000 |
| `escalated` | Sonnet | `between_tools` | `high` | auto 만 | 4,000 |

★★★ **같은 노드에서 이 값들을 바꾸지 마라.** thinking 종류·effort·출력 스키마는
  프리픽스보다 **앞에서** 요청을 가른다 ⇒ 하나만 흔들려도 캐시가 매번 깨진다.
  값은 `config.toml` 에 있고 이 파일은 그것만 읽는다.

⚠ Sonnet 5.5 의 두 함정(둘 다 **400**):
  · thinking `disabled` 를 안 받는다 ⇒ 올려 탄 노드는 `between_tools`.
  · 강제 `tool_choice`(`any`/`tool`)를 안 받는다 ⇒ `auto` 만 보낸다.

## 사고 블록은 **그대로 돌려보낸다**

도구를 쓰는 턴에서 모델이 낸 `thinking` 블록을 손대지 않고 다음 요청의 assistant
메시지에 **원형 그대로** 넣는다. 그래서 `call()` 은 `resp.content` 를 **통째로**
돌려준다 — 텍스트만 뽑아 쓰면 그 블록이 사라지고 모델이 제 사고를 잃는다.

## 입력 천장

보내기 **전에** `count_tokens` 로 센다. `config.toml::limits.input_token_ceiling`
(90,000)을 넘으면 `TooLong` 으로 터지고, 부르는 쪽(graph)이 이력과 도구 줄을 깎아
다시 부른다. 까닭은 Haiku 의 단가가 **100K 에서 5배로** 뛰는 것이다 — 천장이 없으면
긴 대화 한 번이 조용히 다섯 배를 태운다.

## 상류 오류

| 받은 것 | 하는 일 |
|---|---|
| 429 `rate_limit` (+`retry-after`) | 그만큼 기다렸다 **최대 두 번** 다시 보낸다 |
| 429 `enforced_spend_limit_reached` | ⛔ **재시도 없다** — `SpendLimit` (402로 나간다) |
| 529 `overloaded_error` | `Overloaded` — 답을 **다시 만들지 않는다**(스트림 중간이면 오류로 보인다) |
| `stop_reason == 'refusal'` | `Refused` — **다른 모델로 안 보낸다** |
| `stop_reason == 'max_tokens'` | 터지지 않는다. `truncated=True` 로 올려 보내고 원장에 남긴다 |
"""
from __future__ import annotations

import time

import anthropic

from .config import API_KEY_ABSENT_WHAT, CFG, scrub
from .validate import AGENTS

#   ⚠ `max_retries=0` 이다 — 재시도를 **우리가** 한다. SDK 에 맡기면 429 를 한 종류로
#     보고 `enforced_spend_limit_reached`(돈이 끝났다)까지 다시 보낸다.
CLIENT = anthropic.Anthropic(api_key=CFG.anthropic_key, max_retries=0, timeout=90.0)

#   라우터의 출력 스키마 [D4]. `validate.parse_route` 가 **같은 자를 코드로 또** 센다 —
#   스키마가 통과시킨 것도 한 번 더 읽는다(모델이 울타리를 두르는 때가 있다).
ROUTE_SCHEMA = {
    'type': 'object',
    'properties': {
        'agent': {'type': 'string', 'enum': list(AGENTS)},
        'asof': {'type': 'string', 'description': '기준일 YYYY-MM-DD'},
        'needsReport': {'type': 'boolean'},
    },
    'required': ['agent', 'asof', 'needsReport'],
    'additionalProperties': False,
}


class ApiKeyAbsent(RuntimeError):
    """키가 없다. **상류를 부르지 않는다** — 401 을 받으러 가는 것은 돈도 시간도 버린다.

    `ModelMissing` 과 가르는 까닭: 저쪽은 「키는 있는데 그 모델이 없다」이고
    고치는 사람도 고치는 자리도 다르다. 한 낱말로 뭉치면 다음 사람이 엉뚱한
    `config.toml` 을 연다.
    """


class ModelMissing(RuntimeError):
    """`config.toml` 의 모델 자가 API 에 없다. **다른 모델로 떨어지지 않는다.**"""


class Refused(RuntimeError):
    """모델이 거절했다(`stop_reason == 'refusal'`). 다른 모델로 **재시도하지 않는다**."""


class SpendLimit(RuntimeError):
    """상류가 선불 한도를 말했다. **재시도하지 않는다** — 기다려서 풀리는 것이 아니다."""


class Overloaded(RuntimeError):
    """상류 529. 답을 **다시 만들지 않는다** — 반쪽 답 위에 새 답을 덧대면 수가 섞인다."""


class TooLong(RuntimeError):
    """입력이 천장을 넘었다. 부르는 쪽이 깎아서 다시 부른다."""

    def __init__(self, tokens: int, ceiling: int) -> None:
        super().__init__(f'입력 {tokens:,} 토큰 > 천장 {ceiling:,}')
        self.tokens, self.ceiling = tokens, ceiling


_VERIFIED: dict[str, bool] | None = None


def verify_models() -> dict[str, bool]:
    global _VERIFIED
    if _VERIFIED is not None:
        return _VERIFIED
    #   ★★★ 키가 없으면 **여기서 선다.** 빈 키로 부르면 401 이 오고, 그 예외 글이
    #     「모델 목록을 못 받았다」가 되어 건강 응답이 까닭을 틀리게 말한다.
    #   ⚠ 캐시에 안 넣는다 — 키를 넣고 다시 띄우면 첫 호출부터 제대로 센다.
    if not CFG.has_api_key:
        raise ApiKeyAbsent(API_KEY_ABSENT_WHAT)
    try:
        have = {m.id for m in CLIENT.models.list(limit=1000).data}
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError('모델 목록을 못 받았다: ' + scrub(exc)[:200]) from None
    _VERIFIED = {m: (m in have) for m in CFG.model_ids}
    return _VERIFIED


def require_models() -> None:
    v = verify_models()
    missing = [m for m, okk in v.items() if not okk]
    if missing:
        raise ModelMissing('API 에 없는 모델: ' + ', '.join(missing))


# ── 노드별 고정 설정 [D4] ─────────────────────────────────────────────────────
def profile(kind: str) -> dict:
    """`kind` 의 **고정** 호출 설정. `config.toml` 이 값의 유일한 자리다."""
    lim = CFG.limits
    if kind == 'router':
        return {
            'model': CFG.model_router,
            'max_tokens': lim['max_tokens_router'],
            #   할 일이 「어느 analyst 냐」 하나다 ⇒ 사고를 끄고 effort 를 낮춘다.
            'thinking': {'type': 'disabled'},
            'output_config': {'effort': lim['router_effort'],
                              'format': {'type': 'json_schema',
                                         'schema': ROUTE_SCHEMA}},
            'takes_tools': False,
        }
    if kind == 'specialist':
        return {
            'model': CFG.model_specialist,
            'max_tokens': lim['max_tokens_specialist'],
            #   ★ adaptive 에 **effort 를 안 보낸다**(모델 기본) [D4].
            'thinking': {'type': 'adaptive'},
            'takes_tools': True,
        }
    if kind == 'escalated':
        return {
            'model': CFG.model_escalation,
            'max_tokens': lim['max_tokens_escalated'],
            #   ⚠ Sonnet 5.5 는 `disabled` 를 400 으로 거절한다.
            'thinking': {'type': 'between_tools'},
            'output_config': {'effort': lim['escalation_effort']},
            'takes_tools': True,
        }
    raise ValueError(f'모르는 노드 종류: {kind!r}')


def _usage(resp) -> dict:
    u = resp.usage
    det = getattr(u, 'output_tokens_details', None)
    return {
        'input_tokens': getattr(u, 'input_tokens', 0) or 0,
        'output_tokens': getattr(u, 'output_tokens', 0) or 0,
        'cache_read_input_tokens': getattr(u, 'cache_read_input_tokens', 0) or 0,
        'cache_creation_input_tokens':
            getattr(u, 'cache_creation_input_tokens', 0) or 0,
        #   ⚠ 요금은 `output_tokens` 로 매긴다. thinking 은 **그 안에 들어 있고**
        #     따로 더하면 두 번 센다 — 원장에 적는 것은 「얼마나 생각했나」를 보려는 것.
        'thinking_tokens': getattr(det, 'thinking_tokens', 0) or 0,
    }


def _retry_after(exc: Exception) -> float:
    resp = getattr(exc, 'response', None)
    raw = (resp.headers.get('retry-after') if resp is not None else None) or ''
    try:
        return max(0.0, min(30.0, float(raw)))
    except ValueError:
        return 2.0


def call(*, kind: str, system: str, messages: list[dict],
         tools: list[dict] | None = None,
         tool_choice: str | None = None) -> dict:
    """한 번 부른다. 설정은 `kind` 가 정하고 **요청마다 안 바뀐다** [D4].

    돌려주는 것: `{content, stop_reason, text, tool_uses, usage, truncated, model}`.
    `content` 는 **손대지 않은 블록 목록**이다 — thinking 블록을 그대로 돌려보내려면
    이것을 다음 턴의 assistant 메시지에 그대로 넣어야 한다.
    """
    prof = profile(kind)
    kwargs: dict = {
        'model': prof['model'],
        'max_tokens': prof['max_tokens'],
        'thinking': prof['thinking'],
        #   ★ 마지막(여기선 유일한) system 블록에 끊는 자리. `tools` 가 그 앞에
        #     렌더되므로 **도구 정의까지 함께** 캐시된다.
        'system': [{'type': 'text', 'text': system,
                    'cache_control': {'type': 'ephemeral'}}],
        'messages': messages,
    }
    if 'output_config' in prof:
        kwargs['output_config'] = prof['output_config']
    if prof['takes_tools'] and tools:
        kwargs['tools'] = tools
        #   ⚠ 강제 tool_choice(`any`·`tool`)는 Sonnet 5.5 가 **400** 으로 거절한다
        #     ⇒ `auto` 가 기본이다.
        #   ★★★ [PASS 4.6 · 오너] `none` 은 **다르다.** 「도구를 쓰지 말고 지금 가진
        #     결과로 답하라」를 말하는 자리이고, 이력에 tool_use/tool_result 가 든
        #     요청에서 **도구 정의를 빼는 것보다** 이 쪽이 규약에 맞다. 뒷막이가 쓴다.
        kwargs['tool_choice'] = {'type': tool_choice or 'auto'}

    #   ── 보내기 **전에** 센다 ────────────────────────────────────────────────
    ceiling = CFG.limits['input_token_ceiling']
    try:
        counted = CLIENT.messages.count_tokens(
            **{k: v for k, v in kwargs.items() if k != 'max_tokens'}).input_tokens
    except Exception:  # noqa: BLE001
        #   센 자가 죽어도 질문을 죽이지 않는다 — 천장은 **단가 구간**을 지키는 자이고
        #   안전 장치가 아니다. 못 셌다는 사실은 호출 결과에 실어 보낸다.
        counted = -1
    if counted > ceiling:
        raise TooLong(counted, ceiling)

    tries = CFG.limits['upstream_retries']
    for attempt in range(tries + 1):
        try:
            resp = CLIENT.messages.create(**kwargs)
            break
        except anthropic.EnforcedSpendLimitReachedError as exc:
            #   ⛔ 재시도 없다. 돈이 끝난 것은 기다려서 풀리지 않는다.
            raise SpendLimit(scrub(exc)[:200]) from None
        except anthropic.RateLimitError as exc:
            if attempt >= tries:
                raise RuntimeError('상류 429 — ' + scrub(exc)[:200]) from None
            time.sleep(_retry_after(exc))
        except anthropic.OverloadedError as exc:
            raise Overloaded(scrub(exc)[:200]) from None
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(scrub(exc)[:300]) from None
    else:
        #   닿지 않는다(마지막 시도는 위에서 터진다). 그래도 적어 둔다 — 나중에 누가
        #   재시도 줄을 고치면서 `break` 를 빼면 여기가 조용히 `None` 을 들고 간다.
        raise RuntimeError('상류를 못 불렀다')

    if resp.stop_reason == 'refusal':
        #   ⛔ 다른 모델로 다시 보내지 않는다. 사람에게 그대로 말한다.
        raise Refused('모델이 이 요청을 거절했다')

    text_parts, tool_uses = [], []
    for block in resp.content:
        if block.type == 'text':
            text_parts.append(block.text)
        elif block.type == 'tool_use':
            tool_uses.append({'id': block.id, 'name': block.name,
                              'input': dict(block.input or {})})
    return {
        'content': resp.content,
        'stop_reason': resp.stop_reason,
        'text': ''.join(text_parts),
        'tool_uses': tool_uses,
        'usage': _usage(resp),
        #   `max_tokens` 로 끊긴 답은 **터뜨리지 않는다** — 있는 만큼 보여 주고
        #     「잘렸다」를 말한다. 조용히 완성된 답처럼 내보내는 것이 제일 나쁘다.
        'truncated': resp.stop_reason == 'max_tokens',
        'counted_input': counted,
        'model': prof['model'],
        'escalated': kind == 'escalated',
    }
