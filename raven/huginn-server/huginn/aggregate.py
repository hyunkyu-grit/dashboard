# -*- coding: utf-8 -*-
"""Item 3 — 답이 말한 **극값·집계**를 도구 결과로 **다시 셈한다**.

PASS 3 의 V6 가 찾은 것: 답이 「10영업일 최저는 5.75bp」라 적었는데 그 창의 실제 최저는
**2.75bp** 였고, 그것은 **같은 답이 두 문장 앞에서 스스로 적은 값**이었다.

★★★ **`check_numbers` 는 이것을 원리상 못 잡는다.** 그 자가 묻는 것은 「그 수가 도구
  결과에 **있나**」 하나다. 5.75 는 자료에 **실재한다** ⇒ 조용히 지나간다.
  지어낸 수가 아니라 **눈으로 센 셈이 틀린 것**이고, 그 둘은 다른 결함이다.

이 자가 묻는 것은 다르다 — **「그 주장이 참인가」**. 「최저」라는 말과 수가 한 문장에
있으면, 그 문장이 가리키는 열을 도구 결과에서 찾아 **직접 min 을 구해** 댄다.

## 못 가르면 **지어내지 않는다**

열이나 창을 하나로 못 집으면 **틀렸다고 하지 않는다.** 「확인 못 함」으로 적고 넘어간다 —
그리고 **그것만으로는 올려 타지 않는다.**
★ 까닭: PASS 3 에서 헛울리는 가드가 질문 하나의 비용 88% 를 태웠다. 애매한 자리에서
  빨개지는 자는 **돈을 태우고**, 돈을 태우는 가드는 결국 꺼진다. 모르면 모른다고 적는다.
"""
from __future__ import annotations

import re
from typing import Any, Callable

from .validate import numbers_in

#   극값·집계를 말하는 낱말 → 셈하는 자. 한국어와 영어를 같이 본다.
STATS: dict[str, tuple[str, Callable[[list[float]], float]]] = {
    '최고': ('max', max), '최대': ('max', max), 'max': ('max', max),
    'high': ('max', max), 'highest': ('max', max),
    '최저': ('min', min), '최소': ('min', min), 'min': ('min', min),
    'low': ('min', min), 'lowest': ('min', min),
    '평균': ('avg', lambda v: sum(v) / len(v)),
    'avg': ('avg', lambda v: sum(v) / len(v)),
    'mean': ('avg', lambda v: sum(v) / len(v)),
    '합계': ('sum', sum), 'total': ('sum', sum), 'sum': ('sum', sum),
}

#   한 문장 안에서 낱말과 수가 **같이** 있어야 주장이다.
#
#   ⚠ 구두점이 **공백이나 끝 앞에 올 때만** 가른다. `[^.!?]+` 로 가르면
#     `123.45` 를 `123.` 에서 끊어 주장을 통째로 못 읽는다(실측 2026-11-24).
#     「문장을 가른다」를 쉬운 정규식으로 적으면 **수를 쪼갠다.**
_SENT_SPLIT = re.compile(r'(?<=[.!?])\s+|\n+')
#   ⚠ 「수인가」를 여기서 다시 판정하지 않는다 — `validate.numbers_in` 을 빌린다.
#     첫 판은 제 정규식을 뒀다가 **연도와 종목코드 조각**을 주장으로 셌다.

#   값은 % 로 오는데 답은 bp 로 적는 일이 흔하다 ⇒ 두 배율을 다 본다.
_SCALES = (1.0, 100.0, 0.01)
#   반올림 허용 — 답이 `2.75` 라 적고 자료가 `2.7500000001` 인 자리.
_TOL = 5e-3


def _cells(result: Any, col: str) -> list[float]:
    """도구 결과 하나에서 `col` 열의 수들. `null` 은 **버린다**(0 이 아니다)."""
    rows = (result or {}).get('data')
    if not isinstance(rows, list):
        return []
    out = []
    for r in rows:
        if not isinstance(r, dict):
            continue
        v = r.get(col)
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            out.append(float(v))
    return out


def _columns(tool_results: list[dict]) -> dict[str, list[float]]:
    """모든 도구 결과의 **수치 열**을 이름별로 모은다."""
    out: dict[str, list[float]] = {}
    for tr in tool_results:
        rows = (tr.get('result') or {}).get('data')
        if not isinstance(rows, list) or not rows:
            continue
        head = rows[0]
        if not isinstance(head, dict):
            continue
        for col in head:
            vals = _cells(tr.get('result'), col)
            if vals:
                out.setdefault(col, []).extend(vals)
    return out


#   주장은 낱말에 **붙어 있다.** 이만큼 떨어지면 곁가지다.
#
#   ★★★ 2026-11-24, 라이브에서 $0.049 를 태우고 두 번 고쳐 얻은 수다.
#     · 문장 전체를 보면 「최고 다음은 10년물 국고04250-3606(2026-11-16)으로 304.4%」
#       한 줄에서 **모든 수**가 max 주장이 된다
#     · 창을 넓게 잡으면 **연도**(2026)가 주장이 된다
_GAP = 12

#   사이에 이런 말이 있으면 **그 수는 그 통계가 아니다** — 「최저 **다음은** 160.0%」.
_NOT_THIS_ONE = re.compile(r'다음|그다음|이어|버금|next|second', re.I)


#   출처·격차 줄의 머리 — 데스크 양식이 붙이는 꼬리말이고 **주장이 아니다**.
_NOT_A_CLAIM = re.compile(r'^(sources?|출처|gaps?|범위 밖|확인하지 못한)\s*[:：]',
                          re.I)


def _claims(answer: str) -> list[tuple[str, str, float, str]]:
    """`(문장, 통계 이름, 답이 적은 값, 쓴 낱말)` — **붙어 있는 것만.**

    ★ 「수인가」는 내가 다시 판정하지 않고 `validate.numbers_in` 에서 빌린다. 그 자가
      이미 연도·날짜 조각·테너 조사·창 크기·종목코드 조각을 거른다 — PASS 3 에서
      **돈 주고 배운 목록**이고, 같은 물음에 자가 둘이면 한쪽은 반드시 낡는다.
    """
    found = []
    for sent in _SENT_SPLIT.split(answer or ''):
        if not sent.strip():
            continue
        #   ★★★ [PASS 4.4] **출처·범위 줄은 주장이 아니다.** 실측
        #     `lookup-flow-foreign`: 맞는 답의 마지막 줄
        #     「Sources: … 국채 109행 **합산**(totals 기준), 소분류 **10행** 조회.」
        #     에서 `합산` + `10` 이 「합계 = 10」 주장으로 읽혀 **맞는 답이 올려 탔다.**
        #     그 줄의 수는 **행 수**이고 자료의 값이 아니다 — 데스크 양식이 늘 그 줄을
        #     붙이므로, 안 거르면 이 검사가 **답마다** 헛울린다.
        if _NOT_A_CLAIM.match(sent.strip()):
            continue
        low = sent.lower()
        for word, (name, _) in STATS.items():
            at = low.find(word)
            if at < 0:
                at = sent.find(word)
            if at < 0:
                continue
            got = _adjacent_figure(sent, at, len(word))
            if got is not None:
                found.append((sent, name, got, word))
            break      # 한 문장에 낱말 하나면 족하다
    return found


def _adjacent_figure(sent: str, at: int, wlen: int) -> float | None:
    """낱말 **바로 앞뒤**의 수 하나. 사이에 「다음」류가 있으면 없는 것으로 본다."""
    after = sent[at + wlen:at + wlen + _GAP + 8]
    before = sent[max(0, at - _GAP - 8):at]
    for side, span in (('after', after), ('before', before)):
        if _NOT_THIS_ONE.search(span):
            continue
        figures = numbers_in(span)
        if not figures:
            continue
        #   앞쪽이면 **가장 가까운** 것 = 마지막 수(`5.75bp가 최저`).
        raw = figures[0] if side == 'after' else figures[-1]
        return float(raw.replace(',', ''))
    return None


def _tool_computed(tool_results: list[dict]) -> list[float]:
    """**도구가 셈해 준 통계** 값들. 표지는 줄이 든 `stat` 칸이다. [J1 · 오너]

    ★★★ 왜 이 검사가 필요한가(PASS 4.4). 이 모듈은 「맥락의 열을 다시 셈해서 답의
      수와 맞나」를 본다. 그런데 PASS 4.3 에서 **집계를 도구가 돌려주기 시작했다**
      (`stat=avg` · `sql_read` 의 `AVG(...)`). 도구가 셈한 평균은 결과에 값으로 오고
      **그 평균의 입력 열은 맥락에 없다** ⇒ 다시 셈할 수가 없고, 값이 셀로 실재하니
      `near` 가 참이 되어 **맞는 답이 `wrong` 으로 셌다**.

    ⛔ **4.4 의 어림이 너무 좁았다 — 그 대가를 4.5 가 치렀다.** 그때 표지를 「결과가
      **한 줄**이면 집계다」로 뒀는데, `curve_level(stat='max')` 를 `tenors` 없이
      부르면 **테너마다 한 줄**로 **15행**이 온다. 그 열다섯 줄이 다 `stat` 칸을 들고
      있는데도 「한 줄이 아니다」로 밀려, 집계 검사가 **골든 정답 4.1675 를
      `wrong` 으로** 올렸다. 모델은 규율대로 제 맞는 수를 뺐다 —
      「도구가 평균을 계산해 돌려줬지만, 그 값이 검증을 통과하지 못해 답에서 뺐습니다」.
      ⇒ extreme 갈래가 10/13 에서 **7/13** 으로 내려갔다(실측 4.5 라운드 1).

    ⇒ [J1] **줄 수는 시험이 아니다.** 그 값을 **든 줄**이 `stat` 칸을 들었나만 본다.
    ⚠ 경계는 그대로다: `stat` 칸이 **없는** 여러 줄에서 눈으로 센 최저·최대는
      여전히 안 받는다(PASS 3 V6 의 5.75 가 그 자리다).
    """
    out: list[float] = []
    for tr in tool_results:
        res = tr.get('result') or {}
        #   ★ [J3] 요약 블록도 **도구가 셈한 통계**다 — `data` 와 같이 본다.
        rows = list(res.get('data') or []) + list(res.get('summary') or [])
        if not isinstance(rows, list):
            continue
        for row in rows:
            if not isinstance(row, dict):
                continue
            #   ★ [J1] 이 줄이 **도구가 셈한 통계**를 들고 있나.
            if not row.get('stat'):
                continue
            for v in row.values():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    out.append(float(v))
        #   ★ 한 줄짜리 결과는 그 자체가 집계 답인 자리가 많다(`sql_read` 의
        #     `SELECT AVG(...)`, `aggs.auction_stat`). 그 관용은 **그대로 둔다** —
        #     4.4 가 그걸로 여섯 거짓 양성을 죽였다.
        _data = res.get('data')
        if isinstance(_data, list) and len(_data) == 1 and isinstance(_data[0], dict):
            rows_one = _data[0]
        else:
            rows_one = None
        if rows_one is not None:
            for v in rows_one.values():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    out.append(float(v))
    return out


def _verbatim_span(answer: str, sentence: str, said: float) -> str | None:
    """답에서 **글자 그대로** 집어낼 수 있는 구절. 못 찾으면 `None`.

    ★★★ [I3] 이의는 반드시 **답의 어느 글자**를 가리켜야 한다. 가리킬 수 없으면
      그것은 검사의 상상이고, 상상을 이의로 올리면 모델이 「그 문장은 제 답에
      없습니다」로 답한다(실측 4.4 에서 두 번, 둘 다 Sonnet 까지 갔다).
    ⚠ 느슨하게 찾지 않는다. **그 수의 글자**가 답에 있어야 하고, 그 수가 든
      문장 토막을 돌려준다 — 모델이 지울 자리를 정확히 알 수 있게.
    """
    text = answer or ''
    #   수를 사람이 적는 꼴 몇 가지로 찾는다(쉼표·소수 자리).
    cands = []
    for v in (said, int(said) if float(said).is_integer() else said):
        s = f'{v:,}' if abs(float(v)) >= 1000 else f'{v}'
        cands += [s, s.replace(',', ''), f'{v}']
    for nd in range(5):
        r = round(said, nd)
        cands += [f'{r:,}', f'{r}', f'{r:,}'.replace(',', '')]
    hit = next((c for c in dict.fromkeys(cands) if c and c in text), None)
    if hit is None:
        return None
    #   그 수가 든 **문장 토막**을 돌려준다.
    core = sentence.strip()
    if core and core[:40] in text:
        return core[:200]
    i = text.index(hit)
    return text[max(0, i - 60):i + len(hit) + 60].strip()


#   이름표가 붙은 줄에서 그 이름을 담는 칸들. 긴 것부터 본다(`10Y-3Y` ⊃ `10Y`).
#   ⚠ `curveLabel` 과 `what` 은 **뺐다.** 커브 이름('IRS')은 거의 모든 문장에
#     나오므로 그 줄 전부가 「불린 이름표」가 되어 잡음이 되고, `what`
#     ('start'·'end'·'change')은 한국어 답에 안 나오는 글자다. 통계의 **주체**는
#     테너·상품·열·구분이다.
_LABEL_KEYS = ('tenor', 'product', 'column', '구분')


def _labelled_stats(tool_results: list[dict]) -> list[tuple[str, str, float]]:
    """`(통계, 이름표, 값)` — 도구가 **무엇의 어떤 통계인지 적어서** 준 줄들.

    ★★★ [N1 · PASS 4.9] 왜 생겼나. [N1] 이 `10Y-3Y` 스프레드의 `max` 를 **한 줄로**
      주기 시작하면서, 「그 통계를 도구가 이미 셈했는데 답이 **다른 수**를 적었다」가
      처음으로 **판정 가능한 일**이 됐다. 그 전까지 집계 검사는 도구 통계를
      **받침으로만** 썼다(맞으면 통과) — 어긋나는 것은 열을 다시 셈해 봐야 알았고,
      그래서 「테너별 최대 둘을 빼서 얻은 18.75bp」는 **열에도 없는 수**라
      `wrong` 이 아니라 `unverified` 로 떨어졌다(실측). 올려 타지 않는 자리다.
    ⇒ 이름표가 붙은 통계 줄이 있고 답이 **그 이름을 부르면서** 다른 수를 적으면
      그것은 **어긋난 주장**이다. 확인 못 한 것이 아니다.
    ⚠ 이름이 불렸는데 **그중 하나라도 맞으면** 통과다. 한 문장이 여러 이름을 부를 수
      있고(「10Y 최대는 …, 3Y 최대는 …」) 그때 안 맞는 쪽으로 빨개지면 헛울린다.
    """
    out: list[tuple[str, str, float]] = []
    for tr in tool_results:
        res = tr.get('result')
        if not isinstance(res, dict):
            continue
        rows = list(res.get('data') or []) + list(res.get('summary') or [])
        for row in rows:
            if not isinstance(row, dict):
                continue
            st = row.get('stat')
            if not isinstance(st, str) or st not in {v[0] for v in STATS.values()}:
                continue
            v = row.get('value')
            if not isinstance(v, (int, float)) or isinstance(v, bool):
                continue
            for k in _LABEL_KEYS:
                lab = row.get(k)
                if isinstance(lab, str) and lab.strip():
                    out.append((st, lab.strip(), float(v)))
    return out


def check(answer: str, tool_results: list[dict]) -> tuple[list[dict], list[dict]]:
    """`(어긋난 주장, 확인 못 한 주장)`.

    어긋남은 **지어낸 수와 같은 길**로 간다(한 번 고쳐 보고, 안 되면 정직한 오류).
    확인 못 함은 **그것만으로 올려 타지 않는다** — 애매한 자리에서 빨개지는 자는 돈을
    태우고, 돈을 태우는 가드는 결국 꺼진다.
    """
    cols = _columns(tool_results)
    scalars = _tool_computed(tool_results)
    labelled = _labelled_stats(tool_results)
    wrong: list[dict] = []
    unverified: list[dict] = []
    if not cols:
        return wrong, unverified

    for sent, name, said, word in _claims(answer):
        #   ★ 도구가 **한 줄로** 준 값이면 그건 도구가 셈한 통계다 — 받아들인다.
        if any(abs(s * sc - said) <= _TOL * max(1.0, abs(said))
               for s in scalars for sc in _SCALES):
            continue
        #   ★★★ [N1] 도구가 **그 이름의 그 통계**를 줬는데 답이 다른 수를 적었나.
        named = [(lab, v) for st, lab, v in labelled
                 if st == name and lab in sent]
        if named:
            if not any(abs(v * sc - said) <= _TOL * max(1.0, abs(said))
                       for _lab, v in named for sc in _SCALES):
                span = _verbatim_span(answer, sent, said)
                if span:
                    wrong.append({'sentence': sent, 'stat': name, 'said': said,
                                  'span': span,
                                  'toolSaid': [{'label': lab, 'value': v}
                                               for lab, v in named[:3]]})
                continue
        fn = STATS[word][1]
        #   그 통계가 **어느 열에서든** 답의 수와 맞으면 참으로 본다. 문장이 가리키는
        #   열을 글로 집는 것은 말을 읽는 일이고, 틀리면 헛울린다 ⇒ 넓게 본다.
        ok = False
        near = False
        for vals in cols.values():
            if not vals:
                continue
            got = float(fn(vals))
            for sc in _SCALES:
                if abs(got * sc - said) <= _TOL * max(1.0, abs(said)):
                    ok = True
                    break
            if ok:
                break
            #   같은 열에 그 수가 **있기는 하나** — 있는데 통계가 아니면 **틀린 주장**이다.
            for sc in _SCALES:
                if any(abs(v * sc - said) <= _TOL * max(1.0, abs(said)) for v in vals):
                    near = True
        if ok:
            continue
        #   ★★★ [I3 · 오너] **구절이 없으면 이의가 아니다.** 실측 4.4: 사다리가
        #     「집계 max = 0.0」·「합계 20.0」을 이의로 올렸고 모델은 「그 문장은 제 답에
        #     없었다」고 답했다 — 그리고 **모델이 옳았다.** `_claims` 는 문장을 자르고
        #     낱말 옆의 수를 집는데, 그 과정에서 답에 **그대로 있지 않은** 짝이 만들어질
        #     수 있다(출처 줄·도구 메아리·0 이 섞인 설명문). 그러면 사다리는 **없는
        #     문장을 고치라고** 시키고, 모델은 비평가에게 답하고, Sonnet 까지 간다.
        #   ⇒ 주장으로 올리기 전에 **그 구절이 답 글에 글자 그대로 있나**를 본다.
        #     못 찾으면 **아무 말도 하지 않는다**(일곱째 거짓 양성 가족이 여기서 죽는다).
        span = _verbatim_span(answer, sent, said)
        if span is None:
            continue
        item = {'sentence': sent.strip()[:160], 'stat': name, 'said': said,
                'span': span}
        if near:
            #   자료에 있는 수인데 그 통계가 아니다 ⇒ **눈으로 센 셈이 틀렸다.**
            wrong.append(item)
        else:
            #   아예 못 찾았다 — 열이나 창을 못 집은 것일 수 있다. **지어내지 않는다.**
            unverified.append(item)
    return wrong, unverified
