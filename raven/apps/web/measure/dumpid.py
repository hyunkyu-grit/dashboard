# -*- coding: utf-8 -*-
"""기준선을 **그것이 나온 덤프에 묶는다**.

★★★ 왜 있나 — **덤프 시각이 비교를 두 번 무효로 만들었다** [OWNER 2026-11-05].
  · 2026-11-04 — 인터페이스 세션의 before/after 가 덤프 사이에 걸쳤다.
  · 2026-11-05 — `numbers_base1` 은 10:24 것이고 덤프가 11:19 에 돌았다. 그래서
    토큰 단계를 대사하니 **10화면이 어긋났고**, 그 줄들은 「토큰이 화면을 바꿨다」처럼
    보였다. 실제로는 **자료가 바뀐 것**이다. 사람이 그 차이를 읽어 가려야 했고,
    가려낼 수 있었던 것은 운이다 — 토큰이 수를 바꾸는 종류의 변경이었다면 **섞여서
    구별이 안 됐다.**
  ⇒ 대사기는 **다른 덤프의 기준선을 보면 비교를 거부한다.** 「다시 떠라」가 답이고,
    움직인 화면을 차이로 보고하는 것은 답이 아니다.

★★★ **`generated` 를 쓰지 않는다.** 이 리포의 덤프 파일에는 `generated` 가 있지만
  **믿을 수 없다**(실측 2026-11-05): 모든 파일의 mtime 이 11:19 인데 `generated` 는
  08:45 를 가리켰고, `econ_gmd.json`·`gdp.json` 에는 그 자리가 **아예 없다**.
  mtime 도 못 쓴다 — 같은 바이트를 다시 써도 움직인다(실측: 내용이 git 과 같은데
  mtime 만 바뀐 파일이 있었다).
  ⇒ **내용으로 센다.** 파일 이름과 내용 해시를 정렬해 한 번 더 해시한 것이 덤프 id 다.
    같은 바이트면 같은 id 이고, 한 바이트라도 다르면 다른 id 다. 그게 우리가 묻는 것의
    전부다 — 「이 기준선은 **지금 이 자료**에서 나왔나」.

쓰는 법:
    from dumpid import stamp, verify
    meta = stamp()                       # 기준선 파일에 넣는다
    verify(meta_of_baseline, meta_now)   # 다르면 StaleBaseline 을 던진다
"""

from __future__ import annotations

import hashlib
import json
import pathlib

WEB = pathlib.Path(__file__).resolve().parent.parent
DATA = WEB / 'public' / 'data'

#   ── **그리는 규칙**이 사는 파일들 ─────────────────────────────────────────
#   [OWNER 2026-11-05 ③] 「기준선이 오늘 두 번 죽었다 — 11:19 덤프에 한 번, 네 Unit
#   수정에 한 번. `dumpid` 는 첫째만 덮는다. 토큰·가드 규칙·부품의 커밋을 같은 묶음에
#   넣어서, **그리기에 영향을 주는 코드 변경도** rc 2 「다시 떠라」가 되게 하라.」
#
#   왜 이 목록인가 — 여기 있는 파일이 바뀌면 **자료가 그대로여도 찍히는 글자가 바뀔 수
#   있다**. 반대로 화면 하나를 고치는 일은 그 화면만 움직이므로 기준선을 못 쓰게 만들지
#   않는다(그게 대사의 대상이다).
#   ⚠ **글자 그대로 해시한다**(주석 포함). 주석만 고쳐도 다시 뜨게 되는 값이지만,
#     「주석을 걷고 해시한다」는 걷기가 틀리는 날 **진짜 변경을 놓친다** — 기준선은
#     놓치는 쪽보다 과하게 우는 쪽이 낫다.
CODE_FILES = [
    'app/globals.css',          # 토큰 정본 — 램프·표면
    'theme/direction.css',      # 좋/나쁨 색 값
    'components/prim/Unit.tsx',   # 부품 넷 — 찍히는 글자를 짓는다
    'components/prim/Num.tsx',
    'components/prim/Delta.tsx',
    'components/prim/Tint.tsx',
    'components/DeltaCell.tsx',  # 아직 서 있는 옛 변화 모양
    'lib/format.ts',            # 서식기 — 소수·부호·천단위
    'lib/registry.json',        # 계열별 소수·단위·방향
    'lib/data.ts',              # 값 입구 — 상태 넷을 정한다
    'measure/text_guard.py',    # 글자 자의 **규칙 자체**
]


class StaleBaseline(Exception):
    """기준선이 **다른 덤프**에서 나왔다. 차이가 아니라 **다시 뜨라는 말**이다."""


#   ── id 에서 **빼는** 파일 ───────────────────────────────────────────────────
#
#   ★★★ **왜 빼나 (실측 2026-11-30 · 5.4 S4).** `orderbook.json` 은 예약 작업
#     `Argus-dump-orderbook` 이 장중(08:50~17:05) **1분마다 다시 쓴다.** 덤프 id 는
#     내용 해시이므로 그 한 파일이 **서른두 파일의 id 를 1분마다 바꾼다** ⇒ 장중에는
#     「기준선을 뜨고 비교한다」가 **원리상 끝나지 않는다**(5.3 이 `pnpm measure` 의
#     글자 가드가 장중에 못 끝나는 것을 그 까닭으로 적었다: 100초에 32파일 중 그 하나).
#   ★★★ **빼도 되는 까닭이 따로 있다 — 그리고 그 까닭을 정확히 적는다.** 제품에는
#     `/orderbook` 화면이 **있다**(`apps/web-astryx/app/(shell)/orderbook/`) ⇒ 「아무도
#     안 읽는다」는 **거짓이다.** 참인 것은 **「재는 목록에 그 화면이 없다」**이고, 재는
#     목록은 `measure/routes.py::ia_routes()`(레거시 `apps/web/lib/ia.ts`) 50화면이다
#     (실측 2026-11-30: 거기에 orderbook 이 **없다**).
#   ⇒ 그 조건이 깨지면 이 예외는 **바뀐 것을 안 보는 자**가 된다. 지키는 자는
#     `measure/prove_dumpid.py` 이고, 재는 목록에 orderbook 이 들어오는 날 빨개진다
#     (심은 결함 1/1 로 **울리는 것을 확인했다**). 그때 할 일은 제외를 거두고
#     기준선을 **장외에** 뜨는 것이다.
#   ⚠ 빼는 것은 **id 에서만**이다. 파일은 그대로 있고 호가 화면이 읽는다. 「덤프에서
#     지운다」가 아니다.
#   ⚠ 목록을 늘릴 때는 **줄마다 ① 왜 자주 바뀌나 ② 어느 화면도 안 읽나**를 적는다.
#     까닭 없이 늘리면 이 장치가 「바뀐 것을 안 보는 자」가 된다.
VOLATILE = {
    'orderbook.json',   # 장중 1분마다 재작성 · 측정 화면 소비자 0
}


def _files(root: pathlib.Path | None = None, pattern: str = '*.json') -> list[pathlib.Path]:
    #   정렬 — 파일 순서가 id 를 바꾸면 안 된다.
    #   ⚠ 브리프는 **다른 자료**에서 나온다(`imx-brief/data/<날>/`) — 그래서 뿌리를
    #     고를 수 있다. 웹 덤프 id 로 브리프를 묶으면 **상관없는 파일이 바뀔 때마다**
    #     브리프 기준선이 묵은 것이 되고, 그러면 사람이 이 장치를 꺼 버린다.
    #   ⚠ 브리프 산출물은 `.txt` 다 — 패턴을 박아 두면 그쪽이 **0 파일**로
    #     해시되고, 0 파일의 id 는 **늘 같아서** 영영 통과한다(조용한 고장).
    #   ★ `VOLATILE` 은 **id 에서만** 뺀다(위 까닭). 다른 뿌리(브리프)에는 그 이름이
    #     없으므로 조건을 뿌리로 가르지 않는다 — 이름 하나로 족하다.
    return sorted(p for p in (root or DATA).glob(pattern)
                  if p.is_file() and p.name not in VOLATILE)


def dump_id(root: pathlib.Path | None = None, pattern: str = '*.json') -> str:
    """그 뿌리의 **내용 전체**의 id. 16자리면 충돌 걱정이 없다."""
    files = _files(root, pattern)
    #   ★ **빈 뿌리는 id 를 안 준다.** 0 파일이면 해시가 상수라 어떤 기준선과도
    #     맞아떨어진다 — 「검사를 못 돌렸다」가 「통과」로 보이는 자리다.
    if not files:
        raise StaleBaseline(f'덤프 뿌리에 파일이 없다: {(root or DATA)} / {pattern}')
    h = hashlib.sha256()
    for p in files:
        #   이름도 넣는다 — 파일이 **사라지거나 생기는** 것도 다른 덤프다.
        h.update(p.name.encode('utf-8'))
        h.update(hashlib.sha256(p.read_bytes()).digest())
    return h.hexdigest()[:16]


def dump_asof(root: pathlib.Path | None = None, pattern: str = '*.json') -> str | None:
    """사람이 읽을 **가장 늦은 `generated`**. id 가 아니라 **설명**이다.

    ⚠ 이걸로 비교하지 않는다(위 머리말). 「어느 날 자료인가」를 사람이 알아보라고 적는다.
    """
    best: str | None = None
    for p in _files(root, pattern):
        try:
            d = json.loads(p.read_text(encoding='utf-8'))
        except Exception:  # noqa: BLE001 — 못 읽는 파일은 설명에서 빠질 뿐이다
            continue
        g = d.get('generated') if isinstance(d, dict) else None
        if isinstance(g, str) and (best is None or g > best):
            best = g
    return best


def code_id() -> str:
    """**그리는 규칙**의 id. 없는 파일은 `-` 로 센다 — 사라진 것도 변경이다."""
    h = hashlib.sha256()
    for rel in CODE_FILES:
        p = WEB / rel
        h.update(rel.encode('utf-8'))
        h.update(hashlib.sha256(p.read_bytes()).digest() if p.exists() else b'-')
    return h.hexdigest()[:16]


def stamp(root: pathlib.Path | None = None, pattern: str = '*.json') -> dict:
    """기준선 파일에 넣을 꼬리표."""
    return {
        'dumpId': dump_id(root, pattern),
        'dumpAsof': dump_asof(root, pattern),
        'files': len(_files(root, pattern)),
        'root': (root or DATA).name,
        'codeId': code_id(),
        'codeFiles': len(CODE_FILES),
    }


def verify(
    base: dict | None,
    where: str,
    root: pathlib.Path | None = None,
    pattern: str = '*.json',
) -> None:
    """기준선의 꼬리표를 **지금 덤프**와 맞춘다. 다르면 던진다.

    `base` 가 `None` 이거나 `dumpId` 가 없으면 **그것도 거부**다 — 꼬리표 없는 기준선은
    「어느 덤프에서 나왔는지 아무도 모른다」는 뜻이고, 모르는 것을 통과시키면 이 장치가
    있으나 마나다. 「옛 파일이라 봐준다」가 바로 이 사고가 난 자리다.
    """
    now = dump_id(root, pattern)
    got = (base or {}).get('dumpId')
    if got == now:
        #   자료가 같아도 **그리는 규칙**이 바뀌었으면 기준선은 그 코드를 설명하지 않는다.
        _verify_code(base, where)
        return
    if not got:
        raise StaleBaseline(
            f'{where}: 기준선에 덤프 꼬리표가 **없다**(지금 덤프 {now}).\n'
            f'  ⇒ 꼬리표가 붙기 전에 뜬 파일이다. **다시 떠라** — 봐주면 이 장치가 없는 것과 같다.'
        )
    raise StaleBaseline(
        f'{where}: 기준선은 덤프 **{got}** 것이고 지금 덤프는 **{now}** 다.\n'
        f'  기준선 자료일 {(base or {}).get("dumpAsof")} · 지금 {dump_asof(root, pattern)}\n'
        f'  ⇒ **묵은 기준선이다 — 다시 떠라.** 자료가 움직인 화면을 「차이」로 적지 않는다.'
    )


def _verify_code(base: dict | None, where: str) -> None:
    """**그리는 규칙**이 그대로인가. 다르면 그것도 「다시 떠라」다.

    ★ 이 거부가 뜻하는 것을 분명히 해 둔다: 패리티 주장의 범위는
      **「마지막으로 다시 뜬 뒤로 수가 안 움직였다」**이다. 토큰·부품·서식기·레지스트리를
      고치는 날은 **먼저 `docs/RULE_CHANGES.md` 에 적고, 기준선을 다시 뜨고,
      그 뒤의 일을 그것에 댄다.** 규칙이 바뀐 채로 대사하면 「내 변경이 수를 움직였나」와
      「규칙이 움직였나」가 **한 줄 안에서 섞이고**, 그걸 사람이 손으로 가려야 한다 —
      2026-11-05 에 덤프 때문에 열 화면을 그렇게 가렸다.
    ⚠ 대가는 정직하게 적는다: 토큰 한 줄만 고쳐도 기준선을 **다시 떠야** 하고 그 비용이
      35화면 × 8분쯤이다. 그래도 섞인 기준선보다 낫다.
    """
    now = code_id()
    got = (base or {}).get('codeId')
    if got == now:
        return
    if not got:
        raise StaleBaseline(
            f'{where}: 기준선에 **코드 꼬리표가 없다**(지금 {now}).' + chr(10)
            + '  ⇒ 꼬리표가 붙기 전에 뜬 파일이다. 다시 떠라.'
        )
    raise StaleBaseline(
        f'{where}: 자료는 같은데 **그리는 규칙이 다르다** — 기준선 {got} · 지금 {now}.' + chr(10)
        + f'  (토큰·부품·서식기·레지스트리·글자자 {len(CODE_FILES)}개 파일의 내용)' + chr(10)
        + '  ⇒ **다시 떠라.** 규칙이 바뀐 채로 대사하면 「내 변경이 움직였나」와'
        + '「규칙이 움직였나」가 한 줄에서 섞인다.'
    )
