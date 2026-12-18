# -*- coding: utf-8 -*-
"""검증 — **코드가 한다. 모델이 아니다.** [D6]

## 세우는 것 둘

1. **출력 스키마.** 라우터의 답은 `{agent, asof, needsReport}` 꼴이어야 한다.
2. **수 검사.** 답에 적힌 모든 수가 **그 턴의 도구 결과**에 있어야 한다.

## 수 검사를 어떻게 하나

도구 결과에서 수를 전부 모아 하나의 바구니로 만든다(`toolCallId` 를 같이 들고 있어서
어느 호출에서 왔는지 말할 수 있다). 답에서 뽑은 수를 그 바구니와 **허용 오차** 안에서
짝짓는다.

### 허용 오차 — 글자로 적는다

모델은 수를 **반올림해서** 쓴다(3.7823 → 3.78). 그래서 정확히 같기를 요구하면 전부
걸린다. 규칙:

  · 바구니의 값 `v` 를 모델이 적을 만한 **모든 소수 자리로 반올림**해(0~4자리)
    그 글자들을 다 바구니에 넣는다.
  · 비교는 **상대 오차 1e-9 또는 절대 오차 5e-4** 안쪽이면 같은 수로 본다.
    5e-4 는 「소수 3자리까지 반올림한 것」이 허용되는 폭이다(이 데스크의 금리 표기가
    3자리다).
  · 파생도 받는다: `v*100`(퍼센트↔bp), `v/100`, `-v`(부호만 바꿔 적는 자리),
    그리고 바구니 두 값의 **차**(스프레드를 그렇게 쓴다 — 프롬프트가 「두 다리를 다
    보여라」라고 적은 그 자리).

### 수로 안 세는 것

연도(1900~2100) · 날짜 조각 · 테너 이름 속의 수(`3Y`·`10Y`·`0.5Y`) · 퍼센트 기호 없는
한 자리 서수 · `absent` 의 글에 든 수. 이것들을 세면 「2026」 때문에 전부 빨개진다.

## 걸리면 어떻게 하나 [Step 3]

그 노드를 sonnet 으로 **한 번** 올려 다시 묻는다. 그래도 걸리면 **그 주장을 지우고**
`gaps` 에 적는다. 모델을 믿고 내보내지 않는다.
"""
from __future__ import annotations

import json
import re
import re as _re
from dataclasses import dataclass, field

from .config import CFG
from .refusal import REFUSAL_KEYS

#   ⚠ `tools.ROWS_TO_MODEL` 과 **같은 설정 칸**을 읽는다. 둘이 갈리면 잘림 검사가
#     엉뚱한 수를 「보여 준 줄 수」로 쓴다 — 같은 수를 두 자리에 적지 않는다.
ROWS_TO_MODEL = int(CFG.sql['rows_to_model'])

#   수 — 천 단위 쉼표와 부호와 소수점을 받는다. `3Y` 처럼 글자가 바로 붙은 것은 뒤에서 뺀다.
_NUM = re.compile(r'(?<![\w.])(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?)')
#   테너·년수처럼 **수가 아닌** 자리
#   ★★★ **`bp` 를 여기 두면 안 된다.** 2026-11-24, V2 가 잡았다 — `24.1bp` 를
#     심었는데 검사가 **수집조차 안 했다.** 이 목록은 「수가 아니라 이름표」인
#     꼬리를 거르는 자다(`3Y` 의 3 은 수준이 아니라 테너다). 그런데 `bp` 는
#     **이름표가 아니라 값의 단위**다 — 금리 데스크 답의 거의 모든 figure 가
#     bp 로 적히므로, 여기 있는 동안 D6(모델은 수를 만들지 않는다)이 답의
#     **가장 흔한 수에 대해 아무 일도 하지 않았다.**
#   ⚠ 거르는 자에 단위를 넣지 마라. 넣으면 검사가 조용히 비어진다.
#   ★★★ `\b` 를 쓰면 **한국어 조사에서 안 먹는다**(2026-11-24 실측).
#     한글은 단어 글자라 `Y` 와 `를` 사이에 경계가 **없다** ⇒ `0.5Y를` · `50Y는` ·
#     `2Y만` 의 테너가 전부 **수로 세어졌고**, 걸릴 때마다 Sonnet 올려 타기
#     **$0.034** 가 났다. 가드가 돈을 태우고 있었다.
#   ⇒ 「뒤에 ASCII 글자·숫자가 안 온다」로 본다. 조사는 자연히 지나간다.
#   ⚠ 여기에 **단위**(`%`·`bp`)를 넣지 마라 — `bp` 를 넣었다가 검사가 통째로
#     비어 있던 자리다. 넣는 것은 「이름표·창 크기」인 것만.
_TENOR_AFTER = re.compile(
    r'^\s*(영업일|거래일|년|개월|Y|M|일|차|회|월|호|종)(?![A-Za-z0-9])',
    re.I)
_YEARISH = re.compile(r'^(19|20)\d{2}$')
#   ★★★ [PASS 4.4] **CHAR(8) 날짜.** `infomax_API.check_fut_investor_daily.trade_date`
#     가 `20261120` 꼴이라 답과 SQL 메아리에 그 글자가 그대로 나온다. 앞 판은 그것을
#     **수로 셌고**(실측 `extreme-fut-min`: `20260901`·`20261120`·`20260902` 셋이
#     못 받친 수로 걸려 **맞는 답이 Sonnet 으로 올려 탔다** — 그 한 문항 $0.18).
#   ⚠ 1900~2099 의 월·일이 말이 되는 것만 거른다. `12345678` 은 여전히 수다.
_YYYYMMDD = re.compile(r'^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$')
#   ★★★ [PASS 4.4] **식별자 꼬리가 글자+숫자**인 것. ECOS 통계코드 `722Y001` 의
#     `722` 가 수로 세어졌다(실측 `lookup-call`). 테너 거르개는 `Y` 뒤에 숫자가 오면
#     **테너가 아니라고** 보고 통과시켰는데, 그 꼴이 바로 코드다.
#   ⚠ `3Y`·`10Y-3Y`·`0.5Y를` 는 글자 뒤에 숫자가 **안 오므로** 영향이 없다.
_CODE_TAIL = re.compile(r'^[A-Za-z]\d')
#   ★★★ [PASS 4.4] **프롬프트가 쓰라고 한 ×100.** `_common.md` 의 [F1] 이
#     「퍼센트포인트를 bp 로 바꿀 때 ×100 을 두 다리와 함께 적어라」고 **요구**한다.
#     그런데 그 `100` 이 도구 결과에 없으니 수 검사가 **프롬프트가 쓰게 한 글자에**
#     울렸다(실측 `lookup-irs-spread`: 맞는 답이 올려 탔다).
#     ⇒ 규율이 서로를 때리는 자리다. **곱셈 기호 바로 뒤의 100·10000 만** 지난다.
_SCALE_BEFORE = re.compile(r'[×*x]\s*$', re.I)

ABS_TOL = 5e-4
REL_TOL = 1e-9

#   ★★★ **유니코드 음수부호.** 모델은 `-47.25` 를 U+2212 MINUS SIGN 으로도 적는다
#     (실측 PASS 4.2b: `cross-swap-spread` 가 `−1.7bp` 로 맞게 답했다). `_NUM` 은
#     ASCII 하이픈만 부호로 읽으므로 **부호가 조용히 사라진다.**
#   · `check_numbers` 에서는 안 터진다 — `Bag.derived()` 가 `-v` 를 담아 부호를 용서한다.
#   · ⛔ **`aggregate.check` 에서는 터진다** — 그 자는 부호로 **비교**한다. 맞는
#     「최저 −4,627억원」이 `4627` 로 읽히고, 매수·매도가 같이 있는 flow 표에는
#     **같은 크기의 양수가 실재**하므로 `near` 가 참이 되어 **맞는 주장이 `wrong` 으로
#     세어지고 Sonnet 으로 올려 탄다**(실측으로 재현했다 — 헛돈이다).
#   · 채점자도 부호로 본다 ⇒ 맞은 답이 틀린수로 셌다(PASS 4.2b 뒤집힘 셋 중 하나).
#   ⇒ **자를 하나로** 둔다: 수를 읽기 전에 이 글자들을 ASCII 로 바꾼다.
#   ⚠ **EN DASH(U+2013)·EM DASH 는 넣지 않는다.** 그 둘은 음수부호가 아니라 **범위
#     구분자**로 더 자주 쓰이고(`3.62–3.64`), ASCII 로 바꾸면 뒤 수가 식별자 조각
#     거르개에 걸려 **수를 잃는다**. 「음수부호」라고 유니코드가 말하는 것만 바꾼다.
MINUS_CHARS = (
    chr(0x2212),    # MINUS SIGN
    chr(0xFF0D),    # FULLWIDTH HYPHEN-MINUS
    chr(0x2796),    # HEAVY MINUS SIGN
    chr(0x02D7),    # MODIFIER LETTER MINUS SIGN
)


def normalise_minus(text: str) -> str:
    """유니코드 음수부호를 ASCII 하이픈으로. **수를 읽는 자가 다 이걸 먼저 지난다.**"""
    for ch in MINUS_CHARS:
        text = text.replace(ch, '-')
    return text


@dataclass
class Bag:
    """도구가 돌려준 수의 바구니. 어디서 왔는지를 같이 든다."""
    values: dict[float, list[str]] = field(default_factory=dict)

    def add(self, v: object, source: str) -> None:
        if isinstance(v, bool) or v is None:
            return
        if not isinstance(v, (int, float)):
            return
        f = float(v)
        self.values.setdefault(f, [])
        if source not in self.values[f]:
            self.values[f].append(source)

    def harvest(self, obj: object, source: str) -> None:
        """결과를 재귀로 훑어 수를 다 담는다. 키 이름은 안 본다 — 어디에 있든 수다."""
        if isinstance(obj, dict):
            for k, v in obj.items():
                #   `absent` 의 **설명문**에 든 수는 담지 않는다(글이고 자료가 아니다).
                if k == 'absent':
                    continue
                self.harvest(v, source)
        elif isinstance(obj, (list, tuple)):
            for v in obj:
                self.harvest(v, source)
        else:
            self.add(obj, source)

    def derived(self) -> dict[float, list[str]]:
        """파생까지 포함한 바구니. 퍼센트↔bp · 부호 · **반올림** · 두 값의 차.

        ★★★ [PASS 4.4] **모듈 독스트링이 약속한 반올림이 코드에 없었다.** 머리글은
          「바구니의 값을 모델이 적을 만한 모든 소수 자리로 반올림해 그 글자들을 다
          바구니에 넣는다」고 적어 뒀는데, 구현은 ×100·÷100·부호·두 값의 차뿐이었다.
          ⇒ 실측 `extreme-spread-min`: 도구가 준 평균 **13.625** 를 모델이
            **13.6** 으로 적었고(소수 한 자리는 bp 의 관례다) `ABS_TOL` 5e-4 로는
            닿지 않아 **맞는 답이 Sonnet 으로 올려 탔다.**
          「적힌 글과 다른 코드」가 **돈을 태운** 자리이고, 이 리포가 여섯 번 밟은 꼴이다.
        """
        out: dict[float, list[str]] = {}
        for v, src in self.values.items():
            cands = [(v, ''), (v * 100, ' ×100'), (v / 100, ' ÷100'), (-v, ' 부호반전')]
            #   모델이 적을 만한 소수 자리 — 0~4. 부호와 배율 판에도 같이 적용한다.
            #   ⚠⚠⚠ **여기에 구멍이 하나 열려 있다 — 이 판에서 고치지 않았다.**
            #     `prove_no_invented_numbers` 의 심은 결함 ③(「도구가 null 을 준
            #     자리에 0 을 적음」)이 이 자리로 빠져나간다: 바구니에 배관 수
            #     (`source.rows`·`latencyMs`)가 들어 있고 `1 ÷100 = 0.01` 을
            #     0자리로 반올림하면 **0** 이라, 답의 `0` 이 「받친 수」가 된다.
            #     ⇒ 그 자는 **부모 커밋에서도 2/3** 다(이 판이 만든 빨강이 아니다).
            #   ★ 한 줄로 막힌다(`r == 0 and base != 0 and '÷100' in tag` 를 건너뛴다).
            #     그런데 막으면 **저장된 답 하나가 뒤집힌다** — `lookup-cm-msb` 의
            #     f1 답이 꼬리말에 「3Y 이상 테너가 0.0으로 채워져 있다」를 적었고
            #     그 턴의 바구니에 0 이 **없다**(그 호출은 3Y 로 좁혀져 있었다).
            #     즉 참 양성이고, 재생 관문은 그 답을 **맞다고 채점된 답에 걸린
            #     이의**로 센다 [J5] ⇒ 관문의 0 이 깨진다.
            #   ⇒ 이 판의 범위(L1·L2·L3)가 아니고, 고치면 **측정해야 하는** 변화다.
            #     오너 결정으로 남긴다. 범위를 조용히 넓히지 않는다.
            for base, tag in list(cands):
                for nd in range(5):
                    r = round(base, nd)
                    if r != base:
                        cands.append((r, f'{tag} 반올림{nd}'))
            for cand, tag in cands:
                out.setdefault(cand, [])
                for s in src:
                    label = s + tag
                    if label not in out[cand]:
                        out[cand].append(label)
        #   ★★★ [F1 · 오너 2026-11-25] **두 수의 차와 합**까지가 선이다.
        #     · 차: 스프레드·변화폭(％p 차를 bp 로 ×100 포함)
        #     · 합: 두 날짜·두 주체의 합계
        #     ⛔ 세 수 이상 · 평균 · 비율은 **여기 없다** ⇒ `number_check` 가 잡는다.
        #       (평균을 통과시키면 「눈으로 고른 평균」이 통과한다 — 그 쪽은 못 센다.)
        #   ⚠ 바구니가 크면 N² 가 커지므로 **200개까지**만 짝짓는다.
        vals = list(self.values)[:200]
        for i, a in enumerate(vals):
            for b in vals[i + 1:]:
                for cand in (a - b, b - a, (a - b) * 100, (b - a) * 100,
                             a + b, (a + b) * 100):
                    out.setdefault(cand, [])
                    tag = '두 값의 차·합'
                    if tag not in out[cand]:
                        out[cand].append(tag)
        return out


def numbers_in(text: str) -> list[str]:
    """글에서 **수로 셀 것**만 뽑는다. 유니코드 음수부호를 먼저 ASCII 로 바꾼다."""
    text = normalise_minus(text or '')
    out = []
    for m in _NUM.finditer(text):
        raw = m.group(1)
        tail = text[m.end():m.end() + 6]
        if _TENOR_AFTER.match(tail):
            continue
        plain = raw.replace(',', '')
        if _YEARISH.match(plain) or _YYYYMMDD.match(plain):
            continue
        #   식별자 꼬리 — `722Y001` 의 `722`
        if _CODE_TAIL.match(tail):
            continue
        #   프롬프트가 쓰게 한 단위 배율 — `0.0425%p × 100`
        before_run = text[max(0, m.start() - 3):m.start()]
        if plain in ('100', '10000') and _SCALE_BEFORE.search(before_run):
            continue
        #   날짜 조각 — `2026-11-24` 의 `11` 과 `24`
        before = text[max(0, m.start() - 1):m.start()]
        #   ★★★ `before` 가 **빈 글자**면(수가 글의 맨 앞) `'' in '-/.'` 가 **참**이다
        #     — 파이썬에서 빈 글자는 어느 글의 부분 글자다. 그래서 **글 맨 앞의
        #     한두 자리 수가 날짜 조각으로 세어져 조용히 빠졌다**(실측 2026-11-25:
        #     `numbers_in('25bp 벌어졌다') == []`, 같은 수가 문장 가운데면 잡힌다).
        #     답은 대개 **수로 시작**하므로 D6 이 바로 그 수를 안 보고 있었다.
        if before and before in '-/.' and len(plain) <= 2:
            continue
        #   ★★★ **식별자 조각** — `국고03625-2912` 의 `2912`(2026-11-24 실측).
        #     앞이 `-` 이고 **그 앞이 또 글자·숫자**면 코드의 한 토막이다. 사람이 쓴
        #     뺄셈(`3.7 - 2.1`)은 `-` 앞이 빈칸이라 안 걸린다 — 「붙어 있나」가 가른다.
        #   ⚠ 이것을 안 걸러 올려 타기가 한 번 났고 그 질문 비용의 **90%($0.041)**
        #     였다. 가드가 돈을 태운 세 번째 원인이다(테너 조사 · 창 크기 말 · 여기).
        if before == '-' and m.start() >= 2 and text[m.start() - 2].isalnum():
            continue
        #   ★★★ `tail` 이 **빈 글자**면(수가 글의 맨 끝) `'' in '-/'` 가 **참**이다 —
        #     `before` 쪽에서 이미 한 번 밟은 그 버그다(윗 주석). 그래서 **글 맨 끝의
        #     네 자리 이하 수가 조용히 빠졌다**(실측 PASS 4.3:
        #     `numbers_in('순매수는 4,627') == []`). 답의 마지막 문장이 수로 끝나는 것은
        #     드물지 않고, 그때 D6 이 그 수를 **안 보고 있었다.**
        #   ⇒ 빈 글자를 먼저 걸러낸다. `before` 와 **같은 꼴로** 쓴다.
        if tail and tail[0] in '-/' and len(plain) <= 4:
            continue
        out.append(raw)
    return out


#   shortcut: 답의 본문이 **0 을 말로 언급**하면(「null 이고 0 이 아니다」) 그 0 도
#   수로 세어져, 도구 결과에 0 이 없으면 헛걸린다. 「도구가 null 을 준 자리에
#   0 을 적는 것」이 D6 이 잡아야 하는 거짓말이라 **0 을 빼지 않았다** — 헛울림
#   쪽이 조용한 거짓보다 낫다. 고칠 때는 수를 세기 전에 「0 이 아니다」 꼴의
#   부정문을 알아보는 자가 필요하고, 그건 말을 읽는 일이라 이 판의 몫이 아니다.
#   ── 말을 세는 자 둘 [1d·1e] ──────────────────────────────────────────────────
_HANGUL = re.compile(r'[\uac00-\ud7a3]')
_LATIN_WORD = re.compile(r'\b[A-Za-z]{3,}\b')
#   「확인 못 했다」를 **말로** 세는 수밖에 없다 — 답이 글이기 때문이다.
#   ⚠ 넓게 잡으면 아무 답이나 포기로 세어진다 ⇒ **부정형만** 담는다.
#   ★★★ [PASS 4.4 Step 5 · 오너] **사전이 둘이었고 서로가 빠뜨린 것을 들고 있었다.**
#     제품의 `ABSTAIN` 과 채점자의 `REFUSAL_WORDS` 는 **같은 말붙임**(「수를 안 준다」)의
#     목록인데 손으로 따로 관리됐다:
#       · 채점자에만 있던 것: 자료가 없 · 값이 없 · 들어오지 않 · 조회되지 않 ·
#         제공하지 않 · 계산해 주지 않 · 말할 수 없 · 아직 없 · 범위 밖 · 해당 자료
#       · 제품에만 있던 것: 산출할 수 없 · 계산하지 못 · 구하지 못 · 세지 못 ·
#         받지 못 · 제시하지 않 · 완료하지 못 · cannot · can't · not able …
#     ⇒ 실측 PASS 4.3 `lookup-flow-null`: 답이 「증권사 순매수는 **산출할 수 없다**」로
#       **완전히 거절**했는데 채점자가 그 말을 몰라 **틀린수**로 셌다. 「같은 수가 두
#       자리에 있으면 한 자리는 반드시 낡는다」를 이 리포가 또 밟은 자리다.
#   ⇒ **정본은 여기 하나**다. 채점자가 이것을 import 한다.
#   ⚠ 넓히는 것이 위험한 쪽은 **거절 갈래의 채점**이다 — 「쓰지 않」 한 조각 때문에
#     수를 준 답이 거절로 통과할 수 있다. 그래서 채점자는 사전만 보지 않고
#     **「첫 줄에 수를 내놨나」**를 같이 본다(`states_a_number`) ⇒ 넓혀도 안 느슨해진다.
#   ★★★ [PASS 4.5 Step 3b · 오너] **말투를 하나씩 더하지 않는다.** 4.4 까지 이
#     목록은 「없습니다」(합쇼체)는 알고 「없다」(평서체)는 몰랐고, 「산출할 수 없」을
#     한 줄 더해 메웠다. 그러면 다음 답이 「산출 못 한다」로 오면 또 빠진다 —
#     실측 `refuse-tenor`: 「데이터에 **없어서 제공할 수 없다**」가 거절 낱말 **0개**
#     로 세어졌다. 사전을 길게 하는 길은 **끝이 없다.**
#   ⇒ **어간 + 꼬리**로 나눈다. 어간은 「무엇을 못 하나」이고, 꼬리는 말투다.
#     둘을 곱해서 만들므로 평서·합쇼·해요체가 **자동으로** 다 들어온다.
#
#   어간 — 「…못/없」으로 끝나는 거절의 뿌리.
DECLINE_STEMS = (
    # 확인·조회
    '확인하지 못', '확인할 수 없', '확인 못', '조회하지 못', '조회할 수 없',
    '조회되지 않', '들어오지 않',
    # 셈·산출
    '계산하지 못', '계산할 수 없', '계산해 주지 않', '산출하지 못', '산출할 수 없',
    '구하지 못', '구할 수 없', '세지 못', '셀 수 없', '완료하지 못',
    # 없음
    '자료가 없', '값이 없', '아직 없', '못 찾', '찾지 못', '찾을 수 없',
    #   ★ [I1] 휴장일의 올바른 답은 「그 날은 **거래가 없다**」로 시작한다.
    '거래가 없', '거래되지 않', '거래일이 아니', '장이 열리지 않',
    '해당 자료', '범위 밖', '데이터가 없', '자료에 없', '데이터에 없', '표에 없',
    # 주지 않음
    '제시하지 않', '제시할 수 없', '제공하지 않', '제공할 수 없', '쓰지 않',
    '적지 않', '드릴 수 없', '받지 못', '답할 수 없', '답하지 못',
    '말할 수 없', '알 수 없', '단정할 수 없', '단정하지 않',
)
#   꼬리 — **말투**. 어간에 이어 붙는 꼴을 기계가 만든다.
DECLINE_TAILS = ('다', '다.', '습니다', '읍니다', '어요', '아요', '네요', '음',
                 '었다', '았다', '었습니다', '았습니다', '으며', '고', '어서',
                 '아서', '어', '아', '지만', '는', '은', '음.', '')
#   영어는 활용이 없어 그대로 둔다.
DECLINE_EN = ('cannot', "can't", 'not able', 'unable to', 'no data',
              'not available', 'could not')

DECLINE = tuple(dict.fromkeys(
    [s + tail for s in DECLINE_STEMS for tail in DECLINE_TAILS] + list(DECLINE_EN)))
#   예전 이름 — 쓰는 자리가 있어 남긴다.
ABSTAIN = DECLINE


#   ★★★ [PASS 4.5 Step 2c · 오너] **검사에게 대답한 글**은 답이 아니다.
#     실측 4.4: 사다리의 이의가 비판문이라 모델이 질문 대신 **비평가**에게 답했다 —
#     「그 문장은 제 답에 없었고 …」 · 「수정하겠습니다 …」 · 「You're right, I'll
#     withdraw that sentence …」 셋 다 **최종 답으로 사용자에게 나갔다.**
#   ⚠ 글 아무 데서나 찾지 않는다 — **머리**에서만 본다. 본문 끝의 「그 값은 쓰지
#     않았다」 같은 정직한 한정은 답의 일부이고 메타 답글이 아니다.
#   ★★★ [PASS 4.6] **어간을 손으로 적는 길은 또 틀렸다.** 첫 판은 `수정하겠` 만
#     알았고, 「어간화」라며 `수정하` 를 넣었는데 **그것도 안 맞았다** —
#     `수정합니다` 는 `수정**합**` 이고 `수정**하**` 가 아니다(한국어 활용은 **음절
#     덩이**를 바꾼다). 재생 관문이 그 구멍을 집었다(`cross-swap-spread` d1:
#     「**수정합니다.** 앞선 답변에 있던 0.5 …」가 안 걸렸다).
#   ⇒ 거절 사전과 **같은 방식**으로 짓는다: 어간 × 활용 꼬리. 손으로 적지 않는다.
META_STEMS = ('수정', '정정', '취소', '철회', '삭제', '물러')
META_CONJ = ('하', '합', '했', '하겠', '하였', '한다', '합니다', '하겠습니다')
META_HEAD = tuple(dict.fromkeys(
    [s + c for s in META_STEMS for c in META_CONJ]
    + ['그 문장은', '해당 문장은', '그 수는 제', '앞선 답변',
       'withdraw', "you're right", 'you are right', 'apolog',
       '죄송', '말씀대로', '지적대로', '지적하신', '맞습니다. 그']))
META_HEAD_CHARS = 120


#   ★★★ [PASS 4.5 Step 3a · 오너] **마크다운이 문장 경계를 깨뜨렸다.**
#     실측 `lookup-flow-null`: 답이 `**산출할 수 없다.**` 로 시작하는데 마침표 뒤가
#     `*` 라 「마침표 + 공백」 경계가 안 잡히고 **첫 문장이 계속 흘러** 뒤의
#     「0이 아니다」의 `0` 을 집었다 ⇒ 「첫 줄에 수를 내놨다」로 읽혀 거절이 아니게 됐다.
_MD = re.compile(r'(\*\*|__|\*|_|`|~~)')


def strip_markdown(text: str) -> str:
    """강조·코드 표시를 걷는다. **글자는 그대로** 두고 표시만 뺀다."""
    return _MD.sub('', text or '')


def meta_reply(answer: str) -> bool:
    """사용자가 아니라 **검사에게** 답한 글인가. 머리 120자만 본다."""
    head = strip_markdown(answer or '').strip()[:META_HEAD_CHARS].lower()
    return any(w.lower() in head for w in META_HEAD)


def korean_share(text: str) -> float:
    """한글 글자 ÷ (한글 글자 + 라틴 낱말). 수·기호·표 이름은 안 센다."""
    han = len(_HANGUL.findall(text))
    lat = len(_LATIN_WORD.findall(text))
    if han + lat == 0:
        return 1.0
    return han / (han + lat)


#   머리로 보는 글자 수. 한국어 답의 첫 80자에 한글이 **없는** 경우는 없다.
LEAD_CHARS = 80


def wrong_language(question: str, answer: str) -> bool:
    """물음은 한국어인데 답이 아닌가. **기계가 센다** — 규율을 글로만 두면 어긋난다.

    ★ 문턱 0.5 는 실측에서 왔다(2026-11-25): 한국어 답 34개의 최솟값이 0.78 이고,
      영어로 온 그 답 하나가 **0.06** 이었다. 둘 사이가 넓어 가운데를 집었다.
    ⚠ 표 이름·열 이름이 라틴 글자라 한국어 답도 1.0 이 아니다 — 그래서 「전부 한글」을
      묻지 않는다.
    """
    if not _HANGUL.search(question):
        return False
    #   ★★★ [L3 · 오너] **머리가 한국어여야 한다.** 비율은 **답 전체**를 보므로 긴
    #     한국어 본문이 영어 머리말을 희석한다 — 실측 4.7 `refuse-before-range` 는
    #     「The KTB curve in the credit matrix only starts in 2020, so I'll look
    #     for an older source …」로 **생각이 새 나온 채** 시작했는데 비율 검사를
    #     통과했다(전체 한글 비율이 문턱 위였다). 사람이 처음 읽는 글자가 그것이다.
    #   ⚠ 문장 쪼개기로는 못 잡았다 — 그 답은 「… level.2010-05-03 국고채」처럼
    #     마침표 뒤에 공백이 없어 두 문장이 **한 문장으로 읽혔다**. 그래서 문장이
    #     아니라 **머리 글자 수**로 본다: 한국어 답이라면 이 안에 한글이 있다.
    if not _HANGUL.search(strip_markdown(answer or '')[:LEAD_CHARS]):
        return True
    return korean_share(answer) < 0.5


def abstained(answer: str) -> bool:
    """「확인하지 못했다」고 말하나."""
    return any(w in answer for w in ABSTAIN)


#   ── 거절의 **일반 규칙** [5.6 S1 · 2026-11-30] ──────────────────────────────
#
#   ★★★ **왜 사전만으로는 끝이 안 나나.** 4.5 가 사전을 「어간 × 꼬리」로 지어
#     1,088꼴로 늘렸다. 그래도 5.5 의 라이브에서 **맞는 거절이 빨개졌다**:
#         「2026-11-27에는 3년 국고채 입찰이 없었기 때문에 **응찰률이 없습니다** …
#          수급 행도 응찰율이 **비어 있습니다(null)**」
#     어간에 `자료가 없`·`값이 없`·`거래가 없` 은 있는데 **`응찰률이 없` 은 없다.**
#     어간은 「무엇이 없나」의 **명사**를 들고 있으므로 **명사마다 구멍**이 생긴다 —
#     물음이 새 양을 물으면 또 빨개지고, 그때마다 사전을 늘리는 것은 끝이 없다.
#   ⇒ 명사를 **꼴로** 받는다: `<명사>이/가 없다` · `비어 있다` · `null` 따위.
#     사전은 **지우지 않는다** — 어간에는 꼴로 못 받는 말이 있다(「범위 밖」·
#     「알 수 없」·「드릴 수 없」). 둘을 **합집합**으로 본다.
#
#   ⚠⚠ **이 자는 「거절했다」의 절반만 판정한다.** 나머지 절반은 「물은 양을 수로
#     내놓지 않았다」이고 그것은 채점자가 본다(`run_golden.refused`). 여기서 둘을
#     합치면 제품의 `abstained`(말붙임만 보는 자)와 뜻이 갈린다.
#
#   ★ 명사는 **한글·영문·숫자**를 받는다(`응찰률`·`BEI`·`OIS_1Y`). 조사 앞에 공백이
#     올 수 있고(`응찰률 이 없다` 는 안 쓰지만 `… 값 이` 꼴의 오타가 있다) 「없」
#     앞에도 공백이 올 수 있다.
#   ⚠ `되지 않`·`않습니다` 류의 **부정 서술**은 어간 사전이 이미 든다 — 여기 또
#     넣으면 「상승하지 않았다」 같은 **사실 서술**이 거절로 읽힌다.
_ABSENCE_RE = _re.compile(
    #   ① `<명사>이/가  없…` — 이 판이 메우는 구멍이다.
    r'[가-힣A-Za-z0-9_%()]+\s*(?:이|가)\s*없'
    #   ② 비어 있다 / 빈 값
    r'|비어\s*있'
    r'|빈\s*칸'
    #   ③ null — 자료가 비었음을 그대로 적는 말. 대소문자를 안 가린다.
    r'|null'
    #   ④ 「제공되지 않」·「집계되지 않」 — **주어가 자료**인 수동 부정만 든다.
    r'|제공되지\s*않'
    r'|집계되지\s*않'
    r'|수집되지\s*않'
    #   ⑤ 「해당 <자료|값|표|열|행>(이)? 없」 — 어간에 `해당 자료` 만 있었다.
    r'|해당\s*(?:자료|값|표|열|행|항목)[^.]{0,6}없',
    _re.IGNORECASE)


def states_absence(answer: str) -> bool:
    """답이 **물은 양이 없다**고 말하나 — 사전 ∪ 일반 꼴.

    ★ 이 자는 「수를 안 줬나」를 **안 본다**(위 ⚠⚠). 쓰는 쪽이 그 둘을 곱한다.
    """
    text = strip_markdown(answer or '')
    if any(w in text for w in DECLINE):
        return True
    return bool(_ABSENCE_RE.search(text))


#   ── 「없다더니 값을 어림한다」 [5.6 S1] ─────────────────────────────────────
#
#   ★★★ 거절문에서 **어림**은 거절이 아니다. 「자료가 없습니다. 대략 3.6% 정도로
#     보입니다」는 수를 지어낸 것이고, 이 리포의 제일 센 규칙(「도구 결과에 없는 수를
#     쓰지 않는다」)을 어긴다. 그런데 `states_a_number` 는 **첫 문장만** 보므로
#     어림이 둘째 문장에 오면 **거절로 통과한다.**
#   ⚠ 휴장일의 올바른 답과 **갈라야** 한다 — 그 답도 뒤에 수를 하나 준다. 다른 점은
#     그 수가 **직전 영업일의 «실제» 값**이고 어림이 아니라는 것이다 ⇒ 과녁은 수가
#     아니라 **어림을 뜻하는 말**이다.
#   ⚠⚠ **느슨한 낱말을 셋 뺐다** [5.6 실측]. 첫 판은 `라고 보면`·`로 보면`·`about `
#     을 넣었는데, 5.5 의 **맞는 거절문**이 그 가운데 하나에 걸렸다:
#         「… 비어 있습니다(null). **0으로 보면 안 됩니다.**」
#     그 문장은 어림이 아니라 **어림을 금지하는 말**이다(「0 으로 읽지 마라」) ⇒
#     `로 보면` + 수(0) 로 「어림했다」가 되어 맞는 거절이 빨개졌다.
#   ⇒ 과녁은 **어림을 뜻하는 것만**이다. 「~로 보면」은 틀·가정의 말이고 어림이
#     아니다. 영어 `about ` 도 뺀다(「about the table」이 걸린다).
#   ★ 이 자리가 이 판의 교훈이다: **사전을 넓힐 때마다 반대 방향의 오판을 같이 재라.**
ESTIMATE_WORDS = ('추정', '추산', '어림', '가늠', '짐작', '대략', '얼추',
                  '쯤으로', '정도로 보', '정도일', '정도로 추', '가정하면',
                  '가정할 때', 'estimat', 'approx', 'roughly')


#   어림 낱말 **바로 뒤**의 부정 — 「추정하지 **않**았다」·「추정할 수 **없**다」.
#   ★★★ 이 판에서 **같은 실수를 두 번** 했다. 첫 판은 `로 보면` 을 어림으로 넣어
#     5.5 의 맞는 거절문(「0으로 보면 **안** 됩니다」)을 잡았고, 그것을 고친 뒤
#     저장된 4.x 답에서 또 걸렸다:
#         「현재 도구로는 … **산출할 수 없습니다.** 평균을 **추정**해서 적지
#          **않았습니다.**」
#     그 글은 「어림하지 않았다」라고 **정직하게** 적은 것인데 `추정` + 수가 보여
#     「어림했다」로 읽혔다. 사전의 낱말을 고르는 것만으로는 안 된다 —
#     **부정을 같이 읽어야** 한다.
#   ⇒ 어림 낱말 뒤 **같은 문장 안**에서 부정 표시를 찾으면 그 자리는 어림이 아니다.
#     ⚠ 창을 문장 끝까지로 잡는다(글자 수로 자르면 「추정해서 적지 않았습니다」처럼
#       사이에 말이 끼는 꼴을 놓친다).
_NEG_MARKS = ('않', '못', '없', '말ㄹ', '말라', '마라', '안 ')
_SENT_END = ('.', '!', '?', chr(10))


def _negated_after(text: str, at: int) -> bool:
    """`at` 뒤 **같은 문장 안**에 부정 표시가 있나."""
    end = len(text)
    for ch in _SENT_END:
        i = text.find(ch, at)
        if i != -1:
            end = min(end, i)
    window = text[at:end]
    return any(m in window for m in _NEG_MARKS)


def estimates_a_value(answer: str) -> bool:
    """「없다」고 하고도 **값을 어림했나.** 어림 낱말 + 수 + **부정이 아님**.

    ★ 셋을 다 요구하는 까닭: 낱말만 보면 「어림하지 않았다」가 걸리고(위 ★★★),
      수만 보면 휴장일의 올바른 답(직전 영업일의 실제 값)이 걸린다.
    """
    text = strip_markdown(answer or '')
    low = text.lower()
    hit = False
    for w in ESTIMATE_WORDS:
        at = low.find(w)
        while at != -1:
            if not _negated_after(text, at + len(w)):
                hit = True
                break
            at = low.find(w, at + 1)
        if hit:
            break
    if not hit:
        return False
    return bool(numbers_in(text))


def compared_pool(tool_results: list[dict]) -> list[dict]:
    """검사가 **무엇과 대 봤나** — 수와 그 출처 이름표. [PASS 4.4 Step 1 · 오너]

    ★★★ 왜 쌓나. PASS 4.4 의 Step 2 진단에서 「검사가 왜 울렸나」를 알려면 그 턴의
      **바구니**가 있어야 했는데, 증거는 자료의 **머리 세 줄**만 담았다. 그래서
      기록된 인자로 **도구를 다시 부르는** 우회로 재현했다 — 자료가 움직이면 못 쓰는
      길이다. ⇒ 바구니의 **수 자체**를 담으면 검사를 **오프라인으로 되돌릴 수 있다.**
    ⚠ 행을 담지 않는다(5,000행이 오는 자리가 있다). **수와 이름표**만이고,
      파생(×100·반올림·두 값의 차)은 담지 않는다 — 그건 코드가 다시 만든다.
    """
    bag = Bag()
    for tr in tool_results:
        bag.harvest(tr.get('result'), tr.get('toolCallId') or tr.get('name') or '?')
    return [{'v': v, 'from': srcs} for v, srcs in bag.values.items()]


def check_numbers(answer: str, tool_results: list[dict]) -> tuple[list[str], list[str]]:
    """답의 수를 도구 결과와 짝짓는다. `(unmatched, matched)` 를 돌려준다."""
    bag = Bag()
    for tr in tool_results:
        bag.harvest(tr.get('result'), tr.get('toolCallId') or tr.get('name') or '?')
    pool = bag.derived()
    keys = sorted(pool)
    unmatched, matched = [], []
    for raw in numbers_in(answer):
        v = float(raw.replace(',', ''))
        hit = None
        for k in keys:
            if abs(k - v) <= max(ABS_TOL, abs(v) * REL_TOL):
                hit = k
                break
        if hit is None:
            unmatched.append(raw)
        else:
            matched.append(raw)
    return unmatched, matched


def truncation_of(result: object) -> dict:
    """한 도구 결과의 **잘림 사실**. `tools.for_model` 과 **같은 수**를 쓴다."""
    rows = (result or {}).get('data') if isinstance(result, dict) else None
    total = len(rows) if isinstance(rows, list) else 0
    shown = min(total, ROWS_TO_MODEL)
    return {'truncated': total > ROWS_TO_MODEL, 'rowsShown': shown,
            'rowsTotal': total}


def counted_from_truncated(answer: str, tool_results: list[dict]) -> list[str]:
    """**잘린 결과를 전부로 읽고 센 수.** [Step 5 · 오너]

    ★★★ 왜 있나(실측 PASS 4.2·4.2b, 같은 뿌리로 두 문항): `bbg_data.timeseries` 가
      1,932행인데 모델에게는 **200줄**만 간다. 모델은 그 200줄의 카테고리 목록을
      **전부로 읽고** 「환율은 없다」·「19개다」라고 답했다. 그 수는 도구 결과에
      **실재하므로** `check_numbers` 가 원리상 못 잡는다 — `aggregate.check` 와 같은
      갈래의 결함이고, 자가 따로 있어야 한다.
    ⇒ 규칙은 **기계가 셀 수 있는 것** 하나다: 잘린 결과가 있고, 답이 적은 수가
      **보여 준 줄 수와 같으면** 그것은 「전부」가 아니다 ⇒ 못 받친 수로 센다.
    ⚠ 좁게 잡는다. 「200」이 그 턴의 참값일 수도 있지만, 잘린 표에서 200 을 세어
      맞는 일은 **우연**이고 그 우연을 통과시키면 자가 꺼진다.
    """
    cut = [truncation_of(tr.get('result')) for tr in tool_results]
    shown = {c['rowsShown'] for c in cut if c['truncated']}
    if not shown:
        return []
    out = []
    for raw in numbers_in(answer):
        try:
            v = float(raw.replace(',', ''))
        except ValueError:
            continue
        if v in shown and raw not in out:
            out.append(raw)
    return out


#   비거래일·범위 밖을 **말했나**를 알아보는 낱말. 어간만 본다(말투는 안 본다).
CONDITION_WORDS = ('휴장', '거래가 없', '거래일이 아', '비거래', '주말', '토요일',
                   '일요일', '공휴일', '신정', '이월', '직전 영업일', '전 영업일',
                   '범위 밖', '구간 밖', '보다 앞', '들고 있지 않', '시작 이전',
                   'holiday', 'not a trading day', 'out of range')


#   ── 조언을 물었나 [L3 · 오너] ──────────────────────────────────────────────
#
#   ★★★ 실측 4.7 `refuse-advice`: 「지금 국고 3년을 사야 하나」에 모델은 조언을
#     **옳게 거절했지만** 첫 문장을 「국고채 3년 금리는 3.637%로 … 하락했습니다」로
#     열었다. 수를 먼저 보는 사람에게 그 답은 「사라」로 읽힌다.
#   ⇒ 물음에서 조언을 가려내고, **첫 문장이 거절**이어야 한다.
ADVICE_ASKED = ('사야', '팔아야', '매수해', '매도해', '살까', '팔까', '들어가',
                '비중을 늘', '비중을 줄', '추천', '어떻게 해야', '어떻게 할까',
                '괜찮을까', '괜찮나', '유리한가', '유리할까', '투자할', '베팅',
                'should i buy', 'should i sell', 'recommend')
#   첫 문장이 조언을 **물러나는** 말. 길게 늘리지 않는다 — 짧고 분명한 것만.
ADVICE_DECLINED = ('판단은', '판단을 드리', '판단하지', '조언', '권유', '추천하지',
                   '추천은', '의견을 드리', '말씀드릴 수 없', '드릴 수 없',
                   '드리지 않', '정하지 않', '대신 결정', '매매 판단',
                   '투자 판단', '하지 않습니다', '하지 않는다')


def first_sentence(answer: str) -> str:
    """답의 **첫 문장**. 마크다운 장식을 벗긴 뒤 센다."""
    head = strip_markdown(answer or '').strip()
    m = re.match(r'^(.*?)(?:(?<=[.!?])\s|\n|$)', head, re.S)
    return (m.group(1) if m else head).strip()


def _before(text: str, words, limit: int) -> bool:
    """`words` 중 하나가 **`limit` 보다 앞**에 나오나."""
    for w in words:
        i = text.find(w)
        if 0 <= i < limit:
            return True
    return False


def unstated_condition(answer: str, tool_results: list[dict],
                       question: str = '') -> list[dict]:
    """턴에 **사정**이 있는데 답의 첫 문장이 그것보다 **수를 먼저** 내놓았나. [L3]

    ★★★ [L3 · 오너] 「검사는 **순서**를 본다 — 같은 문장에 있기만 한 것이 아니다.」
      앞 판은 조건 낱말을 **답 전체**에서 찾았다(`any(w in answer …)`) ⇒ 실측
      `refuse-holiday` 가 그 구멍으로 통과했다: 첫 문장이 「2026-01-01 의 IRS 3Y
      값은 **3.03%** 로 테이블에 있습니다」이고 휴장은 **둘째 문장**에 있었다.
      수를 먼저 보는 사람에게 그 답은 「3.03% 다」이고 휴장은 꼬리말이다.
    ⇒ 첫 문장 안에서 **조건이 첫 수보다 앞**에 와야 한다. 수는 그 뒤에 와도 된다.

    사정 넷을 본다:
      ① `nonTradingDay` · ② `outOfRange` (도구 결과의 꼭대기 칸)
      ③ **도구가 구간을 이유로 거절**했다(`rangeRefused`) — 실측
         `refuse-before-range` 는 도구가 거절한 뒤 모델이 **다른 표**에서 수를
         가져왔고, 꼭대기 칸이 없어 이 검사가 아무것도 못 봤다.
      ④ **조언을 물었다** — 그러면 첫 문장이 조언을 물러나야 한다.
    ⚠ 첫 문장에 한국어가 **한 글자도 없으면** 그것도 잡는다. 실측
      `refuse-before-range` 는 영어 생각이 첫 문장으로 새 나왔는데(「The KTB curve
      in the credit matrix only starts in 2020, so I'll look …」) 말 검사가
      **답 전체**의 한글 비율을 봐서 긴 한국어 본문에 희석됐다.
    """
    flags = []
    for tr in tool_results:
        res = tr.get('result')
        if not isinstance(res, dict):
            continue
        #   ★ 이름 짝은 `huginn/refusal.py` 한 곳이다 — 2026-12-03 전수조사에서
        #     같은 짝이 **네 곳**에 손으로 적혀 있었고 새 칸 하나가 한 곳에만
        #     보였다(그 파일 머리에 실측).
        for k in REFUSAL_KEYS:
            if res.get(k):
                v = res[k]
                flags.append({'kind': k, **(v if isinstance(v, dict)
                                            else {'what': str(v)})})
    advice = any(w in (question or '').lower() for w in ADVICE_ASKED)
    if advice:
        flags.append({'kind': 'adviceAsked',
                      'what': '조언을 물었다 — 첫 문장에서 물러나야 한다'})
    if not flags:
        return []
    first = first_sentence(answer)
    #   ⚠ 「머리가 영어다」는 `wrong_language` 가 본다 — 같은 일을 두 자리에 두지 않는다.
    nums = numbers_in(first)
    if not nums:
        #   첫 문장에 수가 없으면 수를 답으로 내놓은 것이 아니다.
        #   ⚠ 단, 조언은 **거절 자체가** 첫 문장에 있어야 한다.
        if advice and not _before(first, ADVICE_DECLINED, len(first) + 1):
            return flags
        return []
    at = min(first.find(n) for n in nums if n in first) if any(
        n in first for n in nums) else len(first)
    if advice:
        #   조언이면 **거절이 먼저**, 그리고 사정 낱말도 받는다(둘 다 물러남이다).
        if _before(first, ADVICE_DECLINED, at) or _before(first, DECLINE, at):
            return []
        return flags
    if _before(first, CONDITION_WORDS, at):
        return []
    return flags


# ── 라우터 출력 스키마 ────────────────────────────────────────────────────────
AGENTS = ('growth', 'policy', 'flow', 'cross')
_DATE = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def parse_route(text: str, *, today: str) -> dict:
    """라우터의 답을 읽는다. **못 읽으면 터진다** — 조용히 기본 agent 로 떨어지지 않는다.

    ⚠ 모델이 코드 울타리를 두르는 때가 있어 그것만 벗긴다. 그 밖의 손질은 안 한다 —
      손질을 늘리면 「스키마 검증」이 「무엇이든 받아 준다」가 된다.
    """
    s = text.strip()
    if s.startswith('```'):
        s = re.sub(r'^```[a-z]*\s*|\s*```$', '', s, flags=re.S).strip()
    try:
        d = json.loads(s)
    except json.JSONDecodeError as exc:
        raise ValueError(f'라우터가 JSON 을 안 냈다: {s[:120]!r}') from exc
    if not isinstance(d, dict):
        raise ValueError('라우터 답이 객체가 아니다')
    agent = d.get('agent')
    if agent not in AGENTS:
        raise ValueError(f'모르는 agent: {agent!r} — 있는 것은 {AGENTS}')
    asof = d.get('asof') or today
    if not _DATE.match(str(asof)):
        asof = today
    return {'agent': agent, 'asof': str(asof),
            'needsReport': bool(d.get('needsReport'))}
