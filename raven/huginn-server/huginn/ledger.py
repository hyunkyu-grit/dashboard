# -*- coding: utf-8 -*-
"""토큰 원장과 상한. **모델을 부른 모든 자리가 여기 한 줄을 남긴다.**

장부가 **넷**이고 전부 `data/` 밑, 전부 **덧붙이기 전용**이다:

| 파일 | 한 줄이 무엇인가 |
|---|---|
| `ledger/YYYY-MM.jsonl` | **모델 호출 하나** — 토큰·금액·프롬프트 길이·과금 구간 |
| `ledger/questions-YYYY-MM.jsonl` | **질문 하나** — 가린 질문·쓴 도구·가린 SQL·프롬프트 판·모델 경로 |
| `feedback/YYYY-MM.jsonl` | **사람이 누른 것** — 엄지와 한 줄 까닭, 사용자별 |
| `views/YYYY-MM.jsonl` | **방향 견해 하나** — 종목·방향·기간·근거. **결과 칸은 안 적는다** |

★★★ 네 장부 어느 것도 **프롬프트로 되먹지 않는다**(2026-11-24 현재). 되먹는 날이 오면
  가장 먼저 물을 것은 「그 줄에 **수**가 들어 있나」다 — 지난 답의 수가 프롬프트로 돌아가면
  D6(모델은 수를 만들지 않는다)이 **조용히** 무너진다. 그래서 질문과 SQL 은 **지금부터**
  자리표로 가려 적는다(`huginn/mask.py`). 가린 꼴은 되먹어도 수를 못 흘린다.

★ 견해 장부에 **결과 칸이 없는 것이 설계다.** 쓸 때 채우면 「그때 알았던 것」과 「나중에
  안 것」이 한 줄에 섞인다. 채점은 **견해 날짜 이후의** 자료로 **다른 작업**이 한다.

## 왜 JSONL 인가

하루에 몇백 줄이고 사람이 `tail` 로 읽는다. DB 를 두면 그 DB 를 또 지켜야 한다.

## 상한은 **전역**이다 [D5]

web-astryx 에 인증이 없어 아직 신원이 없다 ⇒ 하루 질문 수와 예산을 전역으로 센다.
사용자별 상한은 인증이 오는 판에 같이 온다. 그때 바꿀 자리는 `_day_rows()` 의 필터
하나다 — 원장은 이미 `user` 를 적고 있다.

## 하루의 경계는 **KST**

서버가 어느 시간대에 있든 데스크의 하루로 센다. UTC 로 세면 아침 9시에 「어제 분」이
남아 있다.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import pathlib
import threading
from dataclasses import asdict, dataclass

from . import mask
from .config import CFG

_LOCK = threading.Lock()
KST = dt.timezone(dt.timedelta(hours=9))


def kst_now() -> dt.datetime:
    return dt.datetime.now(KST)


def kst_day() -> str:
    return kst_now().date().isoformat()


def _file(day: dt.date | None = None) -> pathlib.Path:
    d = day or kst_now().date()
    return CFG.path('ledger_dir') / f'{d:%Y-%m}.jsonl'


@dataclass
class Entry:
    ts: str
    user: str
    threadId: str | None
    node: str
    model: str
    input: int
    cacheRead: int
    cacheWrite: int
    output: int
    #   ⚠ **요금에 안 들어간다.** thinking 토큰은 `output` **안에 이미 있고**, 따로
    #     더하면 두 번 센다. 이 칸은 「얼마나 생각했나」를 뒤에 보려고 적는다 [D4].
    #     스트리밍일 때는 마지막 `message_delta` 에만 오므로 못 받으면 0 이다.
    thinking: int
    #   ★★★ **프롬프트 길이**(input + cacheRead + cacheWrite)와 그 길이가 떨어진
    #     **과금 구간**. Haiku 5.5 는 길이로 단가가 갈리고 그 길이에 캐시가 **포함된다**
    #     ⇒ 합계를 아무리 더해도 구간은 모른다. **호출마다** 적어야 뒤에 셀 수 있다.
    promptTokens: int
    #   `'<=100K'` · `'>100K'` · `'single'`(구간이 없는 모델)
    tier: str
    usd: float
    escalated: bool


def write(*, user: str, thread_id: str | None, node: str, model: str,
          usage: dict, escalated: bool = False) -> Entry:
    """한 호출을 적는다. **금액은 여기서 셈한다** — 부르는 쪽이 셈하면 갈린다.

    ★ Haiku 5.5 는 프롬프트 길이로 단가가 갈리고 그 길이에 캐시 읽기·쓰기가 포함된다.
      그 분기는 `config.Prices.usd()` 가 들고 있다.
    """
    inp = int(usage.get('input_tokens') or 0)
    cr = int(usage.get('cache_read_input_tokens') or 0)
    cw = int(usage.get('cache_creation_input_tokens') or 0)
    out = int(usage.get('output_tokens') or 0)
    think = int(usage.get('thinking_tokens') or 0)
    #   ★ `out` 으로만 셈한다 — `think` 를 더하면 **두 번 센다**(그 안에 들어 있다).
    usd = CFG.prices(model).usd(input_tokens=inp, cache_read=cr,
                               cache_write=cw, output_tokens=out)
    #   ★ 길이와 구간은 **여기서** 센다 — 부르는 쪽이 세면 가격표와 갈린다.
    pr = CFG.prices(model)
    plen = inp + cr + cw
    thr = pr.long_threshold_tokens
    tier = 'single' if not thr else ('>100K' if plen > thr else '<=100K')
    e = Entry(ts=kst_now().isoformat(timespec='seconds'), user=user,
              threadId=thread_id, node=node, model=model, input=inp,
              cacheRead=cr, cacheWrite=cw, output=out, thinking=think,
              promptTokens=plen, tier=tier,
              usd=round(usd, 8), escalated=escalated)
    _append(_file(), asdict(e))
    return e


def pass_tag() -> str:
    """이 판의 이름. 환경변수가 설정을 이긴다(실행 스크립트가 박을 수 있게)."""
    return os.environ.get('HUGINN_PASS') or str(CFG.raw['meta']['pass'])


def _append(path: pathlib.Path, row: dict) -> None:
    """한 줄 덧붙인다. **덧붙이기만** — 어느 장부도 고치거나 지우지 않는다.

    ★★★ 판 꼬리표를 **여기서** 박는다. 책이 넷이고 자료형이 넷인데 네 군데에서
      박으면 한 군데는 반드시 빠지고, 빠진 그 책이 나중에 「시각으로 추측」을 부른다.
    """
    row = {**row, 'pass': pass_tag()}
    line = json.dumps(row, ensure_ascii=False)
    with _LOCK:
        with path.open('a', encoding='utf-8') as fh:
            fh.write(line + '\n')


def _book(name: str, day: dt.date | None = None) -> pathlib.Path:
    d = day or kst_now().date()
    if name == 'questions':
        return CFG.path('ledger_dir') / f'questions-{d:%Y-%m}.jsonl'
    base = CFG.path('ledger_dir').parent / name
    base.mkdir(parents=True, exist_ok=True)
    return base / f'{d:%Y-%m}.jsonl'


@dataclass
class Question:
    """질문 하나. **수가 한 글자도 없다** — 질문과 SQL 은 자리표로 가려 적는다."""
    ts: str
    user: str
    threadId: str
    #   가린 질문 — `국고 <TENOR> 가 <DATE> 에 <NUM> 였나`
    questionTemplate: str
    #   **부른 차례대로** 도구 이름. 같은 도구를 두 번 부르면 두 번 적힌다.
    toolsUsed: list[str]
    #   모델이 쓴 SQL 을 가린 꼴. 표·열 이름은 **남긴다**(어느 표를 읽었는지는 사실이다).
    sqlTemplate: list[str]
    #   어느 판의 시스템 프롬프트가 답했나 — 프롬프트 파일들의 짧은 해시다.
    #   손으로 올리는 번호를 두면 **고치고 안 올린다**(이 리포가 여러 번 그랬다).
    promptVersion: str
    #   `'haiku'` 또는 `'haiku->sonnet'`
    modelPath: str
    #   올려 탄 까닭 코드 — `'number_check'` 따위. 안 올랐으면 `None`.
    escalationReason: str | None
    agent: str | None
    stopReason: str | None
    #   **확인 못 한** 집계 주장 수(Item 3). 틀렸다는 뜻이 아니라 **못 셌다**는 뜻이다 —
    #   이 수가 늘면 검사가 열·창을 못 집고 있다는 신호이지 답이 틀렸다는 신호가 아니다.
    unverifiedAggregates: int
    #   부른 사람의 주소 [OWNER S1 · 2026-11-26]. 로그인을 끈 판에서 원장이 「누가
    #   썼나」에 답할 수 있어야 한다 — `user` 는 **브라우저**이고 이 칸은 **어디서**다.
    #   ⚠ 값은 BFF 가 `x-forwarded-for` 에서 읽은 것이고 **사람이 지어낼 수 있다**
    #     (Next 는 그 머리글이 없을 때만 소켓 주소로 채운다) ⇒ **기록이고 경계가
    #     아니다.** 막는 자는 `Origin`·`Sec-Fetch-Site`·익명 id 다.
    #   ⚠ 로그인이 켜진 판에서는 `None` 이다 — 그때는 `user` 가 사람 이름이다.
    ip: str | None = None


def write_question(*, user: str, thread_id: str, question: str,
                   tools_used: list[str], sqls: list[str], prompt_version: str,
                   escalated: bool, escalation_reason: str | None = None,
                   agent: str | None = None, stop_reason: str | None = None,
                   unverified_aggregates: int = 0,
                   ip: str | None = None) -> Question:
    """질문 하나를 적는다. **가리는 것은 여기서** — 부르는 쪽이 가리면 한 번 빼먹는다."""
    q = Question(
        ts=kst_now().isoformat(timespec='seconds'), user=user, threadId=thread_id,
        questionTemplate=mask.question_template(question),
        toolsUsed=list(tools_used),
        sqlTemplate=[mask.sql_template(x) for x in sqls],
        promptVersion=prompt_version,
        modelPath='haiku->sonnet' if escalated else 'haiku',
        escalationReason=escalation_reason if escalated else None,
        agent=agent, stopReason=stop_reason,
        unverifiedAggregates=int(unverified_aggregates), ip=ip)
    _append(_book('questions'), asdict(q))
    return q


@dataclass
class Feedback:
    ts: str
    user: str
    threadId: str
    turn: int
    #   `+1` 또는 `-1`. 0 은 없다 — 「안 눌렀다」는 줄이 **없는 것**으로 적는다.
    vote: int
    #   한 줄 까닭. 사람이 친 글이라 **그대로** 적는다(가리지 않는다 — 수를 적었다면
    #   그건 그 사람의 말이고, 자료 사본이 아니다).
    reason: str | None


def write_feedback(*, user: str, thread_id: str, turn: int, vote: int,
                   reason: str | None = None) -> Feedback:
    """엄지 하나. **덧붙이기만** — 마음이 바뀌면 줄을 **하나 더** 적는다.

    ★ 고치지 않는 까닭: 「언제 생각이 바뀌었나」가 「지금 어떻게 생각하나」보다 쓸모가
      많다. 마지막 줄이 현재 값이다.
    """
    if vote not in (1, -1):
        raise ValueError('vote 는 +1 이나 -1 이다')
    f = Feedback(ts=kst_now().isoformat(timespec='seconds'), user=user,
                 threadId=thread_id, turn=int(turn), vote=int(vote),
                 reason=(reason or None))
    _append(_book('feedback'), asdict(f))
    return f


@dataclass
class View:
    """방향 견해 하나. ★★★ **결과 칸이 없다 — 그것이 설계다.**"""
    ts: str
    user: str
    threadId: str | None
    #   누가 말했나 — analyst id 또는 `'committee'`
    source: str
    instrument: str
    #   `'up'` · `'down'` · `'flat'`
    direction: str
    #   `'1d'` · `'1w'` · `'1m'` 따위. 기간 없는 견해는 채점할 수 없다 ⇒ 필수다.
    horizon: str
    rationale: str


_DIRECTIONS = ('up', 'down', 'flat')


def write_view(*, user: str, thread_id: str | None, source: str, instrument: str,
               direction: str, horizon: str, rationale: str) -> View:
    """견해 하나를 적는다. **결과는 안 적는다.**

    ★★★ 쓸 때 결과를 채우면 「그때 알았던 것」과 「나중에 안 것」이 한 줄에 섞이고,
      그 줄로는 **무엇도 채점할 수 없다**. 채점은 **견해 날짜 이후의** 자료로 다른
      작업이 하고, 그 작업은 이 장부를 **읽기만** 한다.
    ⚠ `horizon` 을 필수로 둔 까닭도 그것이다 — 기간 없는 견해는 맞고 틀림이 없다.
    """
    if direction not in _DIRECTIONS:
        raise ValueError(f'direction 은 {_DIRECTIONS} 중 하나다')
    if not horizon:
        raise ValueError('horizon 이 없으면 채점할 수 없다')
    v = View(ts=kst_now().isoformat(timespec='seconds'), user=user,
             threadId=thread_id, source=source, instrument=instrument,
             direction=direction, horizon=horizon, rationale=rationale)
    _append(_book('views'), asdict(v))
    return v


#   호출 장부의 파일 이름 꼴 — `2026-11.jsonl`.
#
#   ★★★ `*.jsonl` 로 훑으면 **같은 폴더의 질문 장부**(`questions-YYYY-MM.jsonl`)까지
#     읽는다. 지금은 `.get()` 덕에 조용히 지나가지만 **조용한 것이 더 나쁘다** —
#     질문 줄이 예산 합계에 섞이지 않는 것은 운이지 설계가 아니다.
#     (같은 결함이 `prove_tiers.py` 에서는 `KeyError` 로 **터졌다**, 2026-11-24.)
#   ⇒ 장부가 넷이 됐으면 **읽는 자도 어느 장부인지 말해야 한다.**
_CALL_BOOK = '[0-9][0-9][0-9][0-9]-[0-9][0-9].jsonl'


def _all_rows() -> list[dict]:
    out: list[dict] = []
    d = CFG.path('ledger_dir')
    for p in sorted(d.glob(_CALL_BOOK)):
        for line in p.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError:
                #   한 줄이 깨졌다고 원장 전체를 못 읽으면 안 된다. 그 줄만 버린다.
                continue
    return out


def spent_usd() -> float:
    return round(sum(float(r.get('usd') or 0) for r in _all_rows()), 6)


#   ★★★ [OWNER R3 · PASS 5.1] **평가 사용자는 데스크의 하루 셈에 안 들어간다.**
#
#   왜. 상한은 **사람**을 위한 자다. 측정 한 바퀴가 54문항 + 대화 스무 턴이고 하루에
#   두 바퀴를 돌면 그것만 150 넘는다 — 실측 2026-11-26: 하루 상한 300 에 측정
#   트래픽이 **996 줄**을 올려 `/api/ask` 가 종일 **429** 였다. 그러면 측정하는 날에는
#   데스크가 이 도구를 못 쓴다. 그건 상한이 막으려던 일이 아니다.
#   ⚠ **돈 상한은 그대로 전부 센다** [R3] — 평가에 쓴 돈도 **진짜 돈**이다.
#     여기서 빼는 것은 **질문 수** 하나뿐이다.
EVAL_USERS = frozenset(CFG.caps.get('eval_users') or ())


def _is_question_head(row: dict) -> bool:
    """이 줄이 **질문 하나의 머리**인가 — 라우터(또는 직답)의 첫 호출.

    ★ 한 질문이 모델을 여러 번 부른다 ⇒ 호출을 세면 상한이 뜻을 잃는다.
    ★ 이 조건을 `questions_today` 와 `questions_last_hour` 가 **같이** 쓴다 — 두 자리에
      적으면 한 자리가 낡고, 그러면 두 상한이 **다른 것을 센다.**
    """
    return row.get('node') in ('router', 'direct')


def questions_today(user: str | None = None) -> int:
    """오늘(KST) 질문 수. **호출 수가 아니라 질문 수**다.

    한 질문이 라우터 + 전문가 + 도구 왕복으로 모델을 여러 번 부른다 ⇒ 호출을 세면
    상한이 뜻을 잃는다. `node == 'router'` 또는 `node == 'direct'` 가 질문의 머리다.
    ⚠ `EVAL_USERS` 는 **안 센다** [R3]. 그 사람의 돈은 `spent_usd()` 가 그대로 센다.
    """
    today = kst_day()
    seen: set[str] = set()
    n = 0
    for r in _all_rows():
        if not str(r.get('ts', '')).startswith(today):
            continue
        if user and r.get('user') != user:
            continue
        #   ★ [R3] 평가 사용자는 **데스크 셈**에서 뺀다(돈은 뺀 적이 없다).
        if r.get('user') in EVAL_USERS:
            continue
        if not _is_question_head(r):
            continue
        tid = r.get('threadId')
        key = f"{tid}|{r.get('ts')}"
        if key in seen:
            continue
        seen.add(key)
        n += 1
    return n


def questions_last_hour(user: str) -> int:
    """이 사람이 **지난 60분**에 물은 수 [OWNER S1].

    ★ `questions_today` 와 **같은 규칙**으로 센다(질문의 머리 = `node` 가 `router`
      또는 `direct`, 같은 가닥·같은 시각은 한 번). 규칙을 베껴 적지 않고 **같은 자**를
      쓰고 싶었지만 저쪽은 「오늘」로 자르고 이쪽은 「60분」으로 자른다 — 자르는 자리만
      다르다. 그래서 그 조건을 한 함수(`_is_question_head`)로 뽑아 **둘이 같이** 쓴다.
    ⚠ 평가 사용자는 여기서도 안 센다 — 하루 셈에서 뺀 그 까닭이 그대로다 [R3].
    ⚠ 날이 넘어가도 **60분은 60분**이다. 어제 23:50 의 질문은 오늘 00:10 에도 센다
      (하루 셈과 다르다 — 그래서 자정에 상한이 풀리지 않는다).
    """
    if not user or user in EVAL_USERS:
        return 0
    since = kst_now() - dt.timedelta(hours=1)
    seen: set[str] = set()
    n = 0
    for r in _all_rows():
        if r.get('user') != user or not _is_question_head(r):
            continue
        try:
            ts = dt.datetime.fromisoformat(str(r.get('ts')))
        except ValueError:
            continue
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=KST)
        if ts < since:
            continue
        key = f"{r.get('threadId')}|{r.get('ts')}"
        if key in seen:
            continue
        seen.add(key)
        n += 1
    return n


@dataclass
class Budget:
    spentUsd: float
    capUsd: float
    totalUsd: float
    questionsToday: int
    questionsCap: int
    exhausted: bool
    dayCapHit: bool


def budget(user: str | None = None) -> Budget:
    caps = CFG.caps
    spent = spent_usd()
    q = questions_today(user)
    return Budget(
        spentUsd=round(spent, 4),
        capUsd=float(caps['budget_stop_usd']),
        totalUsd=float(caps['budget_total_usd']),
        questionsToday=q,
        questionsCap=int(caps['questions_per_day']),
        exhausted=spent >= float(caps['budget_stop_usd']),
        dayCapHit=q >= int(caps['questions_per_day']),
    )
