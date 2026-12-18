# -*- coding: utf-8 -*-
"""커브·섹터 **이름 ↔ 코드**. [PASS 4.3 Step 3 · 오너 G4]

## 왜 생겼나 — 「특은채」를 모델이 `SPB` 로 읽었다 (두 판 다)

실측 PASS 4.2b `cross-spread-kdb`: 물음은 「**특은채** 3년과 국고채 3년의 금리차」였고
모델은 `curve_level(curve='SPB')` 를 불러 **34.2bp** 를 답했다. 참값은 `KDB` 로
**25.9bp** 다. 그리고 모델은 b1 에서 이렇게 적었다 —

    「특은채는 커브 코드 SPB 로 매핑했는데, **이 매핑은 제가 가정한 것**입니다」

★★★ 모델은 **몰랐다고 말했다.** 몰랐던 까닭은 `curve_level` 설명문이 코드만 늘어놓고
  (`KTB MSB KDB SPB BD CARD OFB CB1..CB5`) **한글 이름표를 한 번도 안 준** 것이다.
  ⇒ [G4] 고치는 길은 설명문을 늘리는 것이 아니다(설명문은 두 번 안 읽혔다).
    **이름을 받고, 모르는 이름은 목록과 함께 거절하고, 결과에 푼 코드와 이름표를
    같이 돌려준다.** 구조로 고친다.

## 지도를 **여기서 짓지 않는다**

두 정본을 읽는다 — 둘 다 이미 리포에 있고 화면이 그걸로 돈다:

  · `apps/web/lib/registry.json` 의 `series['sec-<코드>'].labelKo`
      → 데스크가 **부르는** 이름 (KDB=특은채 · SPB=공사채 · CARD=카드AA+ …)
  · `apps/web/lib/sectors.ts` 의 `DUMP_LABELS`
      → 원천이 **부르는** 이름 (KDB=산금채 AAA · MSB=통안증권 · CARD=카드채 AA+ …)

⚠ **값을 이 파일에 옮겨 적지 않는다.** 「같은 수가 두 자리에 있으면 한 자리는 반드시
  낡는다」가 이 리포에서 여섯 번 밟힌 자리고, `sectorLabel('KDB')` 가 **특은채**인 것은
  [OWNER 2026-11-04] 결정이다.
⚠ 파싱이 비면 **터진다.** 조용히 빈 지도로 돌면 모델이 다시 가정하고, 그 가정이
  **그럴듯하게 틀린 수**를 만든다(위 34.2bp 가 그 모양이다).
"""

from __future__ import annotations

import json
import pathlib
import re

from .config import CFG, ROOT


class MissingCurveMap(RuntimeError):
    """이름 지도를 못 읽었다. 기본값으로 때우지 않는다."""


def _path(key: str, default_rel: str) -> pathlib.Path:
    rel = CFG.raw['paths'].get(key) or default_rel
    p = (ROOT / rel).resolve()
    if not p.exists():
        raise MissingCurveMap(f'{key} 가 없다: {rel}')
    return p


def _registry_labels() -> dict[str, str]:
    """코드 → 데스크 이름. `registry.json` 의 `sec-*` 에서만 온다."""
    doc = json.loads(_path('registry', '../apps/web/lib/registry.json')
                     .read_text(encoding='utf-8'))
    out = {}
    for sid, spec in (doc.get('series') or {}).items():
        if sid.startswith('sec-') and (spec or {}).get('labelKo'):
            out[sid[len('sec-'):]] = spec['labelKo']
    if len(out) < 8:
        raise MissingCurveMap(
            f'registry.json 의 sec-* 이 {len(out)}개뿐이다 — 지도가 깨졌다')
    return out


#   `DUMP_LABELS: Record<...> = { KTB: '국고채', ... }` 한 덩이만 집는다.
_DUMP_BLOCK = re.compile(r'DUMP_LABELS[^=]*=\s*\{(.*?)\}', re.S)
_DUMP_ROW = re.compile(r"(\w+)\s*:\s*'([^']+)'")


def _dump_labels() -> dict[str, str]:
    """코드 → 원천 이름. `sectors.ts` 의 `DUMP_LABELS` 에서만 온다."""
    src = _path('sectors_ts', '../apps/web/lib/sectors.ts').read_text(encoding='utf-8')
    m = _DUMP_BLOCK.search(src)
    if not m:
        raise MissingCurveMap('sectors.ts 에서 DUMP_LABELS 를 못 찾았다')
    out = dict(_DUMP_ROW.findall(m.group(1)))
    if len(out) < 8:
        raise MissingCurveMap(
            f'sectors.ts 의 DUMP_LABELS 가 {len(out)}개뿐이다 — 파싱이 깨졌다')
    return out


LABELS = _registry_labels()          # 코드 → 데스크 이름 (결과에 싣는 이름표)
DUMPS = _dump_labels()               # 코드 → 원천 이름

#   등급 꼬리 — 이름표 **자신들에게서** 읽는다(값을 지어내지 않는다).
#   `카드AA+` · `카드채 AA+` · `산금채 AAA` 의 꼬리를 떼면 `카드`·`카드채`·`산금채` 다.
_RATING_TAIL = re.compile(r'(AAA|AA\+|AA-|AA|A\+|A-|A)$')


def _norm(s: str) -> str:
    return re.sub(r'\s+', '', (s or '')).upper()


def _keys_for(code: str) -> list[str]:
    """그 코드로 푸는 **이름들**. 코드 자신 + 두 이름표 + 등급 꼬리를 뗀 꼴."""
    out = [code]
    for lab in (LABELS.get(code), DUMPS.get(code)):
        if not lab:
            continue
        out.append(lab)
        bare = _RATING_TAIL.sub('', re.sub(r'\s+', '', lab))
        if bare and bare != lab:
            out.append(bare)
    return out


def _alias_map() -> dict[str, str]:
    out: dict[str, str] = {}
    for code in sorted(set(LABELS) | set(DUMPS)):
        for k in _keys_for(code):
            out.setdefault(_norm(k), code)
    return out


ALIASES = _alias_map()


def known_names() -> list[str]:
    """거절할 때 **같이 주는 목록.** 코드와 데스크 이름을 짝으로 보인다."""
    return [f'{c}({LABELS[c]})' if c in LABELS else c
            for c in sorted(set(LABELS) | set(DUMPS))]


def resolve(name: str) -> tuple[str | None, str | None]:
    """이름이나 코드 → `(코드, 데스크 이름표)`. 못 풀면 `(None, None)`.

    ① 똑같은 이름 ② **앞머리가 같은 이름이 하나뿐**일 때(「국고」→`국고채`,
    「통안」→`통안`·`통안증권` 둘 다 MSB 라 하나로 모인다). 둘 이상으로 갈리면
    **풀지 않는다** — 가정하지 않는 것이 이 모듈의 존재 이유다.
    """
    k = _norm(name)
    if not k:
        return None, None
    if k in ALIASES:
        c = ALIASES[k]
        return c, LABELS.get(c, c)
    hits = {code for alias, code in ALIASES.items() if alias.startswith(k)}
    if len(hits) == 1:
        c = hits.pop()
        return c, LABELS.get(c, c)
    return None, None


def as_tenor(name: str) -> tuple[str, str] | None:
    """커브 이름 자리에 온 것이 **어느 한 커브의 테너·열**이면 `(코드, 테너)`.

    ★★★ [L1 · 오너] 「못 고칠 거절은 도구의 결함이다.」 실측 4.7 `lookup-call`:
      모델이 `curve='CALL_RATE'` 로 불렀고 이름 해결자가 (옳게) 거절했고, 모델은
      `freshness`·`sql_read`·`schema_peek` 로 **여섯 번 헤매다** 상한에 닿았다.
      `CALL_RATE` 는 `mkt_irs_close` 의 **열**이고 그 표는 **IRS 하나**다 ⇒ 뜻이
      **모호하지 않다.** 풀어 주고 `assumed` 로 되비춘다.
    ⚠ 양쪽 표에 다 있는 테너(3Y·10Y…)는 **풀지 않는다** — 국고·통안·은행채 …
      어느 커브인지 알 수 없다(모호). 이 함수가 주는 것은 **한 커브에만** 있는
      이름뿐이다: CALL_RATE · CD_RATE · 4Y · 6Y · 8Y · 9Y 가 IRS 전용이다.
    """
    from .aggs import GOVT_TENORS, IRS_TENORS
    k = _norm(name)
    #   콜·CD 는 사람이 「콜금리」·「CD금리」로 부른다
    k = {'콜금리': 'CALL_RATE', '콜': 'CALL_RATE', 'CALL': 'CALL_RATE',
         'CD금리': 'CD_RATE', 'CD': 'CD_RATE'}.get(k, k)
    if k in IRS_TENORS and k not in GOVT_TENORS:
        return 'IRS', k
    return None


def reject(name: str) -> str:
    """모르는 이름에 **목록을 붙여** 거절하는 글. 모델이 한 번에 고쳐 부르게."""
    return (f"커브·섹터 이름 '{name}' 을 모른다. 쓸 수 있는 것: "
            + ' · '.join(known_names())
            + '. 한글 이름(특은채·공사채·통안 …)과 코드 둘 다 받는다. '
            '테너는 `curve` 가 아니라 `tenors` 에 넣어라 — 예 '
            "`curve=\"KTB\", tenors=[\"3Y\"]`.")


# ── 답이 부른 이름 ↔ 도구가 돌려준 이름표 [Step 3 가드] ──────────────────────
def named_in(text: str) -> set[str]:
    """글이 **이름으로** 부른 상품들의 코드. 긴 이름을 먼저 본다."""
    flat = _norm(text)
    out = set()
    for alias, code in sorted(ALIASES.items(), key=lambda kv: -len(kv[0])):
        #   한 글자·두 글자 코드 조각이 아무 데나 걸리지 않게 **세 자 이상**만 본다.
        if len(alias) >= 3 and alias in flat:
            out.add(code)
    return out


def label_mismatch(question: str, tool_results: list[dict]) -> list[dict]:
    """물음이 부른 상품과 **도구가 푼 코드**가 어긋나나. [Step 3]

    ★★★ 이 가드가 잡는 모양(실측 `cross-spread-kdb`): 물음은 **특은채**(KDB)인데
      도구 결과의 이름표는 **공사채**(SPB)다. 수 검사는 이것을 **원리상 못 잡는다** —
      34.2bp 는 도구 결과에서 제대로 나온 수다. 틀린 것은 **어느 줄을 읽었나**다.
    ⚠ 물음이 이름을 안 부르면 아무 말도 하지 않는다. 그리고 **물음이 부른 코드가
      결과에 하나라도 있으면** 통과다 — 스프레드 문항은 다리가 둘이라 결과에 국고채도
      같이 온다.
    """
    want = named_in(question)
    if not want:
        return []
    got: set[str] = set()
    for tr in tool_results:
        res = tr.get('result') or {}
        if not isinstance(res, dict):
            continue
        for row in (res.get('data') or []):
            if isinstance(row, dict):
                c = row.get('curveCode') or row.get('resolvedCode')
                if isinstance(c, str):
                    got.add(c)
        c = (res.get('source') or {}).get('curveCode')
        if isinstance(c, str):
            got.add(c)
    if not got:
        #   도구가 코드를 안 돌려줬다 — 이 가드는 **모른다고** 하고 넘어간다.
        return []
    missing = sorted(want - got)
    if not missing:
        return []
    return [{'wanted': m, 'wantedLabel': LABELS.get(m, m),
             'got': sorted(got),
             'gotLabels': [LABELS.get(c, c) for c in sorted(got)]}
            for m in missing]
