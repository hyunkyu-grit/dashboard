# -*- coding: utf-8 -*-
"""RAVEN — **한 명령이 통과냐 실패냐를 말한다**.

    pnpm raven:check                 # 전부 (서버가 떠 있어야 하는 것 포함)
    pnpm raven:check --list          # 무엇을 돌리고 무엇을 **안 재는지**만 적는다
    pnpm raven:check --only typecheck unit build
    #   ⚠ `--` 를 넣지 마라 — pnpm 이 그것을 그대로 넘겨 argparse 가 거절한다(rc 2).

쓰는 것: `raven/reports/check-<때>.json` + 그림(`reports/screens1920/raven-<때>/`).
rc: **0 = 전부 초록** · 1 = 한 자라도 빨강 · 2 = 재지 못했거나 **기준에 자가 없다**.

★★★ **왜 orchestrator 인가.** 이 리포에는 재는 자가 이미 스물 넘게 있다
  (`check_screens` · `check_scroll` · `check_wrap` · `check_tip` · `check_freshness` …).
  같은 측정을 다시 적으면 그 순간 두 번째 진실이 생기고, 둘이 갈리는 날 사람은
  **새로 적은 쪽**을 믿는다(이 리포가 세 번 진 모양). ⇒ 이 자는 **아무것도 재지 않는다** —
  돌리고, 모으고, **안 잰 것을 적는다**.

★★★ **조용한 건너뜀은 실패다.** 기준(`CRITERIA`)마다 재는 자가 **있거나**, 「자가 없다」가
  까닭과 함께 `UNMEASURED` 에 적혀 있어야 한다. 둘 다 아니면 이 자는 **rc 2** 로 죽는다 —
  기준을 더하고 자를 안 붙인 사람이 그 자리에서 알게 된다.

⚠ **묶는 창은 둘이다** — `tools/target.py::BINDING_VIEWPORTS` = (1920×911, 1920×1080)
  [OWNER 2026-12-01 10:58]. 인계문은 1920×911 만 적었으나 더 늦은 오너 결정이 1080 도
  묶었고, 정의는 **한 자리**여야 한다(`tools/tests/test_binding_viewports.py` 가 센다)
  ⇒ 여기서 창을 다시 적지 않고 그 상수를 쓴다.
"""
from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import os
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import target  # noqa: E402

OUT = ROOT / 'raven' / 'reports'
LOGS = ROOT / 'diag' / 'raven_check'
PNPM = 'pnpm.CMD' if os.name == 'nt' else 'pnpm'
NL = chr(10)
SIZES = ','.join(f'{w}x{h}' for w, h in target.BINDING_VIEWPORTS)

#   ── 기준 — 인계문 A2 의 목록 그대로. 열쇠는 보고서와 `RAVEN_CHECKS.json` 이 같이 쓴다.
CRITERIA = {
    'typecheck': '타입이 맞나',
    'unit-tests': '단위시험이 초록인가',
    'prod-build': '제품 빌드가 서나',
    'route-registered': '라우터가 등록한 화면이 **전부** 200 으로 뜨나',
    'window-scroll': '창이 세로로 안 구르나',
    'panel-hscroll': '패널 «안»이 가로로 안 구르나',
    'word-break': '단어 중간에서 안 끊기나 (한글·영문)',
    'chart-tooltip': '그림마다 커서 말풍선이 있나',
    'console-clean': '콘솔에 오류가 없나',
    'load-time': '뜨는 데 걸린 시간',
    'data-vs-mysql': '화면에 선 수가 MySQL 과 같나',
    'staleness': '계열마다 **제 박자**로 재서 묵지 않았나',
    'screenshots': '창마다 그림이 남나',
    #   ★ [OWNER 2026-12-08] 「안 쓰는 빈자리는 **200px 이상일 때만** 결함이다 — 그린 쪽에서,
    #     1920×911 에서 잰다.」 문턱이 **수로** 정해졌으므로 이제 관문에 문다(그 전까지는
    #     재는 자조차 없었다).
    'empty-gap': '좁은 표를 전폭 카드에 늘이지 않았나 — 빈자리 **200px 이상이면 결함**',
    #   ★ [OWNER 2026-12-09 디자인 감사] 「탭마다 **세어서** 보고한다 — 틈 값 · 글자 크기 ·
    #     굵기 · 패널 머리 높이 · 왼쪽 정렬선 · 팔레트 밖 색 · 수 꼴」. 재는 자는
    #     `check_consistency.py` 이고 **그려진 쪽**(computed style)을 본다.
    #     ⚠ 지금은 **수만 적는다**(`--fail` 을 안 준다) — 일곱 가운데 오너가 **수로** 정한
    #       것은 화살표·소수 자리·팔레트뿐이고, 나머지 넷에는 문턱이 없다. `check_gap` 이
    #       [OWNER 2026-12-08] 의 200px 를 받기 전까지 그랬던 것과 **같은 자리**다.
    'style-consistency': '탭마다 글자·틈·머리 높이·정렬선·색·수 꼴이 **한 제품으로** 서나',
}

#   ── 돌릴 것. `covers` 는 위 열쇠 · `scope` 는 **무엇까지 봤나**(사람이 읽는 한 줄).
#     `needs_server` 는 dev/제품 서버가 떠 있어야 하는 자.
STAGES = [
    {'name': 'typecheck', 'covers': ['typecheck'], 'scope': 'apps/web-astryx 전부',
     'cmd': [PNPM, '--filter', '@raven/web-astryx', 'typecheck']},
    {'name': 'unit', 'covers': ['unit-tests'], 'scope': 'apps/web vitest 2,007개',
     'cmd': [PNPM, '--filter', '@argus/web', 'test', '--run']},
    {'name': 'tools-tests', 'covers': ['unit-tests'], 'scope': 'tools/tests pytest',
     'cmd': [sys.executable, '-m', 'pytest', '-q', str(ROOT / 'tools' / 'tests')]},
    {'name': 'build', 'covers': ['prod-build'], 'scope': 'next build (apps/web-astryx)',
     'cmd': [PNPM, '--filter', '@raven/web-astryx', 'build']},
    #   라우트 정본은 `apps/web/lib/ia.ts` + 새 앱의 `ADDED`/`REMOVED` 이고 그것을 읽는 자가
    #   `check_screens.routes()` 다 — 여기에 **두 번째 목록을 적지 않는다**.
    {'name': 'screens', 'covers': ['route-registered', 'panel-hscroll', 'console-clean',
                                   'load-time'],
     'scope': f'등록된 전 화면 × {SIZES}', 'needs_server': True,
     'cmd': [sys.executable, str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'check_screens.py'),
             '--sizes', SIZES, '--json', 'RUN_JSON']},
    {'name': 'scroll', 'covers': ['window-scroll'], 'scope': '전 화면 × 묶는 창 둘',
     'needs_server': True,
     'cmd': [sys.executable, str(ROOT / 'tools' / 'check_scroll.py'), '--app', 'web-astryx']},
    {'name': 'wrap', 'covers': ['word-break'],
     'scope': '전 화면 (통짜로 돈다 — 쪼개면 답이 다르다)',
     'needs_server': True,
     'cmd': [sys.executable, str(ROOT / 'tools' / 'check_wrap.py')]},
    {'name': 'tips', 'covers': ['chart-tooltip'], 'scope': '전 화면의 그림 전부 (--sweep)',
     'needs_server': True,
     'cmd': [sys.executable, str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'check_tip.py'),
             '--sweep', '--json', 'RUN_JSON']},
    {'name': 'data', 'covers': ['data-vs-mysql'],
     'scope': '덤프 다섯의 「틀리면 제일 아픈 칸」 — **탭 전부가 아니다**(아래 UNMEASURED)',
     'cmd': [sys.executable, str(ROOT / 'tools' / 'check_d4_sources.py')]},
    {'name': 'freshness', 'covers': ['staleness'], 'scope': '원천 레지스트리 전부 · 박자별',
     'cmd': [sys.executable, str(ROOT / 'tools' / 'check_freshness.py'), '--json']},
    #   ★ 빈자리 — 문턱 200px 은 **오너가 정한 수**다 [OWNER 2026-12-08]. 자가 판정까지 하도록
    #     `--fail` 을 준다(그 전까지는 수만 찍고 아무것도 못 막았다).
    {'name': 'gap', 'covers': ['empty-gap'],
     'scope': '전 화면의 패널 × 1920×911 · 표가 선 패널만 떨어뜨린다(그림은 경고)',
     'needs_server': True,
     'cmd': [sys.executable, str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'check_gap.py'),
             '--min', '200', '--fail', '--json', 'RUN_JSON']},
    {'name': 'shots', 'covers': ['screenshots'], 'scope': '전 화면 × 1920×911 과 1920×1080',
     'needs_server': True, 'shots': True},
    #   ★ 한 제품으로 읽히나 — **묶는 창 둘 다**에서 잰다(§1.1 「심기는 창을 안 가린다」).
    #   ★★★ **아직 `--fail` 을 안 준다 — 켜는 조건을 적어 둔다.**
    #     자는 `--fail arrows` 로 **물 수 있고 그것을 증명했다**(한 호출에서 `split` 을
    #     떼니 rc 0 → **rc 1 · 화살표 16**). 그런데 지금 켜면 관문이 **영영 빨갛다**:
    #     남은 화살표는 전부 `fx/_FiccTab` 의 **abs+pct 쌓인 칸**이고, 그것은 열을 둘로
    #     가르는 배치 변경이라 **열린 항목 `fx-fx-colour-semantics-2`** 가 들고 있다.
    #     봐줄 길도 없다 — `KNOWN.json` 에 더하는 것은 이 세션에 금지다.
    #     ⇒ 첫날부터 빨간 검사는 아무도 안 읽는다(이 리포가 `pnpm lint` 로 겪었다).
    #       **`fx-fx-colour-semantics-2` 가 닫히는 날 `'--fail', 'arrows',` 를 끼운다** —
    #       그때 되돌이가 막힌다(`.claude/rules/raven-ui.md` 울타리 1b).
    #     ⚠ `ramp`·`palette` 는 그보다 멀다: 램프가 앱 전체인지는 **오너 물음**이고
    #       (`panel-title-20px-off-ramp-1` · `Panel` 제목 20px 가 모든 화면에 있다),
    #       팔레트의 한 건은 차트 라이브러리 기본값이다.
    {'name': 'consistency', 'covers': ['style-consistency'],
     'scope': '전 화면 × 묶는 창 둘 · 탭마다 센다(아직 안 떨어뜨린다 — 위 조건)',
     'needs_server': True,
     'cmd': [sys.executable,
             str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'check_consistency.py'),
             '--json', 'RUN_JSON']},
]

#   ── **자가 없는 기준** — 까닭과 「그럼 누가 보나」를 같이 적는다. 비어 있어도 괜찮은
#     목록이 아니다. 여기 한 줄 = `RAVEN_CHECKS.json` 에서 **손으로 본** 항목이다.
UNMEASURED = [
    {'criterion': 'data-vs-mysql',
     'scope': 'home·curve·flow·scan·risk·cal·macro·fx·orderbook·news·today 의 탭별 표본',
     'reason': '자가 덤프 다섯만 본다(`check_d4_sources`). 탭별 표본은 아직 안 지었다 — '
               'MODE B 항목이고, 그때까지 이 기준은 **탭 전부에서 「안 쟀다」**다.'},
    #   ★★★ [OWNER 2026-12-08 밤] 「자를 새로 만들지 마라 · 대신 **빈 구멍을 보이게** 적어라」
    #     아래 기준들에는 **단계가 하나도 없다** — 그 위의 항목은 사람이 손으로 본 것이고
    #     관문은 그 수를 **한 번도 안 본다**. 되돌아와도 초록이다.
    #   ⚠ **수를 글로 적지 않는다.** 세려면 `RAVEN_CHECKS.json` 의 `criterion` 을 아래 열쇠와
    #     맞춰 세라 — 글에 박으면 항목이 하나 늘 때마다 낡는다(실제로 두 번 틀렸다).
    #     `CLAUDE.md` 「같은 수를 두 자리에 적지 않는다 — 하나는 반드시 낡는다」.
    #   ⚠ `orphan` 가드(`main()` 아래)는 **이 `CRITERIA` 와만** 대사하므로 `RAVEN_CHECKS.json`
    #     에만 사는 열쇠를 **조용히 지나간다**. 그래서 여기 손으로 적는다.
    #   ⚠ `font-and-fit`(항목 3)은 **구멍이 아니다** — `gap` 단계가 `empty-gap` 이라는 다른
    #     열쇠로 같은 것을 잰다(이름만 둘이다). 그래서 아래 목록에 안 넣었다.
    {'criterion': 'units',
     'scope': 'RAVEN_CHECKS.json — 수와 단위가 원천과 같나',
     'reason': '**자가 없다.** 단계도 `covers` 도 없다. 실측: `macro-policy-units-1` 을 겨눈 '
               '유일한 자 `apps/web/guards/fed-path.test.ts:51` 은 `!inStrip` 줄만 재고 '
               '그 집합이 **이 덤프에서 비어 있다** ⇒ `?? 0` 이 되돌아와도 초록이다. '
               '그럼 누가 보나: **사람이 덤프로 전·후·MySQL 표를 적고** `raven-evaluator` 가 '
               'fresh context 에서 그 표를 다시 잰다 [OWNER 2026-12-08 밤].'},
    {'criterion': 'labels',
     'scope': 'RAVEN_CHECKS.json — 이름표·ⓘ·출처 줄이 코드와 같은 말을 하나',
     'reason': '**자가 없다.** 글과 코드가 갈리는 것은 정규식으로 못 센다(`.slice(0, 6)` 옆에 '
               '「여덟」이라 적힌 꼴). 그럼 누가 보나: 항목마다 **코드 자리와 글 자리를 같이 '
               '적고** evaluator 가 둘을 대사한다.'},
    {'criterion': 'handoff-doc',
     'scope': 'RAVEN_CHECKS.json — 인계문이 화면과 같은 말을 하나',
     'reason': '**자가 없다.** 글과 화면이 같은 말을 하는지는 기계가 못 센다. '
               '⚠ 한때 「`/docs/*` 가 500 이라 아무도 그 글을 못 본다」라 적었는데 **틀렸다** — '
               '그 500 은 메모리로 주저앉은 dev 서버의 증상이었고 다시 띄우니 **열 주소 다 200** '
               '이다(실측 2026-12-08 밤). `check_screens` 는 `docs/*` 를 **덮는다**(전수에서 '
               '화면 65 · 200 아님 0). 즉 **주소가 서는지는 관문이 보고, 글이 맞는지는 아무도 '
               '안 본다** — 그 둘을 섞지 않는다. 그럼 누가 보나: 항목마다 사람이.'},
    {'criterion': 'colour-semantics|colour-chip-alone|sigma-grey',
     'scope': 'RAVEN_CHECKS.json — 좋/나쁨 축 · 색만으로 뜻을 말하지 않나 · σ 회색',
     'reason': '**자가 없다.** `tools/contrast_grid.py` 는 **명암비**만 재고 「이 색이 무슨 '
               '뜻인가」는 안 본다. 그럼 누가 보나: 사람이 1920×911 스크린샷으로 본다 '
               '(`docs/OWNER_RULES.md` §8.1 점검표).'},
    {'criterion': 'mece|dashboard-not-report|point-chart-grammar',
     'scope': 'RAVEN_CHECKS.json — 겹치지 않게 나뉘었나 · 보고서가 아니라 상황판인가 '
              '· 점 플롯 문법',
     'reason': '**자가 없다.** 설계 판정이라 기계가 못 센다. 그럼 누가 보나: 오너가 정한 '
               '**설계 감사**가 따로 서 있다(batch 1 범위 밖).'},
    {'criterion': 'scope-crs-ndf|engine-is-the-source|huginn-no-debug|sleeve-pnl-absent'
                  '|momentum-prereg|todo-not-on-screen',
     'scope': 'RAVEN_CHECKS.json — 범위 밖 계열이 안 섰나 · 엔진이 정본인가 · '
              '채팅이 진단문을 안 보이나 · 슬리브 손익이 안 새나 · 사전등록 · 할 일 목록',
     'reason': '**자가 없다.** 「없어야 하는 것이 없나」를 묻는 기준들이고, 없음을 세는 자를 '
               '짓지 않았다(`sleeve-pnl-absent` 는 한 번 RSC payload 로 샌 적이 있어 '
               '**타입 경계에서 끊었다** — 그것이 지금의 자다). 그럼 누가 보나: 항목마다 사람이.'},
]


#   ── 알려진 결함은 **되돌이(regression)만** 막는다 [OWNER 2026-12-08] ─────────
#
#   ★★★ 「`deferred`·`exempt`·`frozen` 로 적힌 항목에 걸리는 결함은 **적되 떨어뜨리지 않는다.
#     그 밖은 떨어뜨린다.**」 ⇒ 관문이 **어제의 빨강**이 아니라 **오늘 새로 생긴 것**을 센다.
#     까닭: 첫날부터 빨간 검사는 아무도 안 읽는다(이 리포가 `pnpm lint` 로 그 일을 겪었다).
#   ★ 알려진 목록은 `raven/KNOWN.json` 이고 `--accept` 가 **지금 돈 바퀴에서** 짓는다.
#     열쇠마다 어느 항목에 붙는지(또는 「항목 없음」)를 같이 적는다 — 그래야 다음 사람이
#     「이 빨강은 왜 봐주나」를 묻지 않는다.
#   ⚠ **고친 항목(`passes: true`)은 알려진 목록에서 빠진다** ⇒ 그 결함이 되돌아오면 **떨어진다.**
#   ⚠ 「못 쟀다」(rc 2 · traceback)는 **언제나 실패**다. 되돌이 규칙은 「재서 빨간 것」에만 쓴다.
KNOWN = ROOT / 'raven' / 'KNOWN.json'


CHECKS = ROOT / 'raven' / 'RAVEN_CHECKS.json'


#   어느 자가 **어느 기준**을 재나 — 임자를 찾을 때 **기준까지** 맞춰야 한다.
#   ⚠ 안 맞추면 `tips:curve/factor` 가 같은 화면의 `handoff-doc` 항목에 붙는다(실측 2026-12-08:
#     그렇게 스물여섯 줄이 **거짓 임자**를 얻었다). 열쇠의 임자는 **같은 화면 + 같은 기준**이다.
STAGE_CRITERIA = {
    'tips': {'chart-tooltip'},
    #   ⚠ `font-and-fit` 도 같이 본다 — 문턱이 수로 정해지기 **전**에 세운 빈자리 항목 둘이
    #     그 이름으로 서 있다(cal-moef-font-and-fit-1 · flow-holdings-font-and-fit-1).
    #     승인된 항목의 이름을 뒤에서 바꾸지 않는다 ⇒ 자가 두 이름을 안다.
    'gap': {'empty-gap', 'font-and-fit'},
    'freshness': {'staleness'},
    'data': {'data-vs-mysql'},
    'screens': {'route-registered', 'panel-hscroll', 'console-clean', 'load-time'},
    #   ⚠ 빠뜨리면 `want is None` 이 되어 이 단계의 열쇠가 **같은 화면의 아무 항목**에나
    #     붙는다(거짓 임자 — 2026-12-08 에 스물여섯 줄이 그랬다).
    'consistency': {'style-consistency'},
}


def _owner_of(key: str, stage: str | None = None) -> str:
    """이 열쇠를 **어느 항목이** 들고 있나 — 봐주는 까닭을 열쇠 옆에 적는다.

    항목이 없으면 「항목 없음」이라 적는다. 그것도 봐주는 것이지만 **조용히** 봐주지는 않는다.
    """
    if not CHECKS.exists():
        return '항목 대사 못 함'
    doc = json.loads(CHECKS.read_text(encoding='utf-8'))
    items = doc['items']
    k = key.split('|')[0]
    #   ★ 항목 없이 **오너가 바로 면제한 패널**이 있다(면제된 화면에 서는 패널 셋) —
    #     그것을 「항목 없음」이라 적으면 다음 사람이 까닭 없는 봐주기로 읽는다.
    ex = (((doc.get('rules_added') or {}).get('empty-gap-200') or {})
          .get('owner_followup_2026-12-08') or {}).get('exempt_panels') or {}
    if k in (ex.get('ids') or []):
        #   ⚠ 이 글에 「항목 없음」을 쓰지 않는다 — 임자 없는 것을 세는 자가 그 글자를 센다.
        return 'OWNER 가 바로 면제한 패널 [exempt · 항목 세우지 않음]'
    def state_of(it: dict) -> str:
        s = ('exempt' if it.get('exempt') else
             'frozen' if it['frozen'] else
             'deferred' if it.get('deferred') else 'batch')
        return f'{it["id"]} [{s}]'

    want = STAGE_CRITERIA.get(stage or '', None)
    open_items = [it for it in items if not it['passes']
                  and (want is None or it['criterion'] in want)]
    #   ① 화면 열쇠(`home/now`·`fx/fx|console`)는 **route 가 같은** 항목이 임자다 —
    #     글자 맞추기부터 하면 남의 항목에 붙는다(실측: `curve/vol` 이 crdit mece 에 붙었다).
    for it in open_items:
        if it.get('route') == k:
            return state_of(it)
    #   ② 그 밖은 증거 글자로 찾는다. 열쇠에 접두사가 붙는 자가 있어(`ecos-103Y002`)
    #     꼬리 토막도 같이 본다.
    cands = [k] + ([k.split('-', 1)[1]] if '-' in k else [])
    for cand in cands:
        if len(cand) < 4:
            continue
        for it in open_items:
            if cand in (it.get('evidence') or '') + ' ' + it['id']:
                return state_of(it)
    #   ③ **전 화면을 드는 항목** — 같은 기준의 화면별 항목이 없을 때 이 자가 임자다
    #     (`owns_app_wide`). 「임자 없음」과 다르다: 누가 드는지 적혀 있다.
    for it in items:
        if not it['passes'] and it.get('owns_app_wide') and (
                want is None or it['owns_app_wide'] in want):
            return state_of(it) + ' (전 화면)'
    return '항목 없음'


def _find_json(stage: str, stamp: str) -> pathlib.Path | None:
    p = OUT / f'{stage}-{stamp}.json'
    return p if p.exists() else None


def findings(stage: str, log: str, js: pathlib.Path | None) -> dict[str, str] | None:
    """그 자가 **무엇을 집었나**를 열쇠로 돌려준다. 뽑는 자가 없으면 `None`(그때는 rc 로 센다)."""
    if stage == 'gap' and js:
        rows = json.loads(js.read_text(encoding='utf-8'))['panels']
        #   열쇠는 **패널**이다 — 같은 패널이 아홉 주소에 서도 결함은 하나다.
        #   [OWNER 2026-12-08] 문턱은 **표에만** 걸린다(그림은 경고).
        out = {}
        for x in rows:
            if x['kind'] == 'table' and x['gap'] >= 200:
                out[x['panel']] = f'빈자리 {x["gap"]}px (안쪽 {x["inner"]} · 표 {x["widest"]})'
        return out
    if stage == 'tips' and js:
        rows = json.loads(js.read_text(encoding='utf-8'))
        return {r['route']: f'말풍선 없는 그림 {sum(1 for c in r["charts"] if not c["tip"])}'
                for r in rows if any(not c['tip'] for c in r['charts'])}
    if stage == 'screens' and js:
        rows = json.loads(js.read_text(encoding='utf-8'))
        out = {}
        for r in rows:
            if r['status'] != 200:
                out[f'{r["route"]}|status'] = str(r['status'])
            if r['console']:
                out[f'{r["route"]}|console'] = r['console'][0][:70]
            for k in ('cut', 'md', 'inner', 'clip', 'outsideFont'):
                if r.get(k):
                    out[f'{r["route"]}|{k}'] = f'{len(r[k])}건'
        return out
    if stage == 'freshness':
        for line in log.splitlines():
            if line.startswith('FRESHNESS_JSON'):
                j = json.loads(line[len('FRESHNESS_JSON'):].strip())
                rows = {r['id']: r for r in j['rows']}
                return {i: f'내용 {rows[i]["content"]} · {rows[i]["age"]}일(기대 {rows[i]["expect"]})'
                        for i in j['failing']}
        return None
    if stage == 'data':
        out = {}
        for line in log.splitlines():
            t = line.strip()
            if t.startswith('✗'):
                body = t.lstrip('✗').strip()
                out[body.split('  ')[0].strip()] = body
        return out or None
    return None


def _slug(s: str) -> str:
    return ''.join(c if c.isalnum() or c in '-_' else '_' for c in s)


def run(stage: dict, stamp: str) -> dict:
    LOGS.mkdir(parents=True, exist_ok=True)
    log = LOGS / (_slug(stage['name']) + '.log')
    if stage.get('shots'):
        cmd = [sys.executable, str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'shots1920.py'),
               '--tag', f'raven-{stamp}']
        if stage.get('shots_only'):
            cmd += ['--only', *stage['shots_only']]
    else:
        cmd = [c.replace('RUN_JSON', str(OUT / f'{stage["name"]}-{stamp}.json'))
               for c in stage['cmd']]
    t0 = time.time()
    with io.open(log, 'w', encoding='utf-8', newline=NL) as fh:
        fh.write('$ ' + ' '.join(cmd) + NL)
        fh.flush()
        rc = subprocess.run(cmd, cwd=str(ROOT), stdout=fh, stderr=subprocess.STDOUT).returncode
    secs = round(time.time() - t0, 1)
    body = log.read_text(encoding='utf-8', errors='replace')
    tail = NL.join(body.splitlines()[-12:])
    print(f'  {stage["name"]:<12s} rc={rc:<3d} {secs:>7.1f}s  {log.name}', flush=True)
    #   ★★★ **터진 자는 「빨강」이 아니라 「못 쟀다」다.** 2026-12-08 첫 바퀴에서
    #     `check_screens` 가 `huginn/t/…` 의 첫 컴파일에 30초 시한을 넘겨 **traceback 으로
    #     죽었고** rc 가 1 이었다 — 그대로 적으면 「재서 빨갰다」로 읽히고 **못 본 화면
    #     쉰여덟**이 조용히 사라진다. 자가 제 rc 로 그 둘을 못 가르므로 로그를 본다.
    crashed = 'Traceback (most recent call last)' in body
    found = findings(stage['name'], body, _find_json(stage['name'], stamp))
    return {'stage': stage['name'], 'rc': rc, 'secs': secs, 'log': str(log),
            'covers': stage['covers'], 'scope': stage['scope'], 'tail': tail,
            'crashed': crashed,
            #   ★ 집은 결함(열쇠 → 수) · `None` 이면 뽑는 자가 없어 rc 로만 센다.
            'findings': found,
            #   ★ rc 2 는 「빨강」이 아니라 **「못 쟀다」**다 — 둘을 섞지 않는다.
            'measured': rc in (0, 1) and not crashed}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--list', action='store_true', help='돌릴 것과 **안 재는 것**만 적는다')
    ap.add_argument('--only', nargs='*', help='이 자들만')
    ap.add_argument('--base', default=None, help='서버 주소(기본은 tools/target.py)')
    #   ★ 지금 돈 바퀴의 결함을 **알려진 것**으로 적는다(되돌이 관문의 기준선).
    ap.add_argument('--accept', action='store_true',
                    help='이 바퀴의 결함을 raven/KNOWN.json 에 적는다 — **오너만**'
                         ' (RAVEN_ACCEPT=owner 가 환경에 있어야 돈다)')
    #   ★ 항목 하나를 고친 뒤의 확인은 **그 화면만** 잰다 [OWNER 2026-12-08] —
    #     전수는 batch 의 마지막에 한 번이다.
    ap.add_argument('--routes', nargs='*', default=None,
                    help='이 화면들만 잰다(항목별 확인) — 화면 거르개가 없는 자는 건너뛰고 '
                         '보고서에 그렇게 적는다')
    a = ap.parse_args(argv)

    #   ★★★ 기준마다 자가 있나 — **조용한 건너뜀을 구조로 막는다**.
    covered = {c for s in STAGES for c in s['covers']} | {u['criterion'] for u in UNMEASURED}
    orphan = sorted(set(CRITERIA) - covered)
    if orphan:
        print('STOP 기준에 재는 자가 없다: ' + ', '.join(orphan))
        print('     자를 붙이거나 UNMEASURED 에 까닭을 적어라 — 조용히 건너뛰지 않는다.')
        return 2

    stages = [s for s in STAGES if not a.only or s['name'] in a.only]
    #   ★ `--routes` — 화면 거르개를 **받는 자**(screens·tips·gap)에만 붙인다.
    #     scroll·wrap·shots 는 거르개가 없어 **건너뛴다** ⇒ 보고서에 그렇게 적는다
    #     (조용히 건너뛰면 그것이 이 리포가 쫓는 결함이다).
    #   ★★★ [OWNER 2026-12-08] 「화면을 좁힌 바퀴는 `scroll`·`wrap`·`shots` 를 **건너뛰지
    #     않는다** — batch 1 의 빈자리 항목 둘은 **바로 그 자들이 판정한다**.」
    #     ⇒ 그 셋에 화면 거르개를 달았다(`tools/check_scroll.py` · `tools/check_wrap.py` ·
    #       `shots1920.py` 의 `--only`). 이제 **건너뛰는 자가 없다.**
    skipped_no_filter: list[str] = []
    if a.routes:
        #   ⚠ **새 `needs_server` 단계를 더하면 여기도 더해라** — 안 더하면 아래
        #     `ROUTE_FLAG[st['name']]` 이 KeyError 로 터져 `--routes` 바퀴 전체가 rc 2 가
        #     된다(항목별 확인이 바로 그 바퀴다 · `.claude/rules/raven-ui.md` 울타리 1).
        ROUTE_FLAG = {'screens': '--only', 'tips': '--only', 'gap': '--only',
                      'scroll': '--only', 'wrap': '--only', 'shots': '--only',
                      'consistency': '--only'}
        keep = []
        for st in stages:
            if not st.get('needs_server'):
                keep.append(st)
                continue
            st = dict(st)
            if st.get('shots'):
                #   `shots` 는 `cmd` 가 없다(run() 이 짓는다) ⇒ 꼬리 인자로 넘긴다.
                st['shots_only'] = list(a.routes)
            else:
                st['cmd'] = list(st['cmd']) + [ROUTE_FLAG[st['name']], *a.routes]
            st['scope'] = f'화면 {", ".join(a.routes)} 만 (항목별 확인)'
            keep.append(st)
        stages = keep
    if a.list:
        for s in stages:
            print(f'  {s["name"]:<12s} {"서버" if s.get("needs_server") else "    "} '
                  f'{"·".join(s["covers"]):<46s} {s["scope"]}')
        for u in UNMEASURED:
            print(f'  ⬜ 안 잼  {u["criterion"]:<16s} {u["scope"]} — {u["reason"]}')
        return 0

    base = target.resolve_base(a.base)
    #   ★★★ **푼 과녁을 자식들에게 늘 넘긴다.** 앞 판은 `if a.base:` 라 손으로 줬을
    #     때만 넘겼고, 안 주면 자마다 제 기본값으로 흩어졌다 — `check_screens` 가
    #     `:3179`(본 체크아웃)를 박아 두고 있어서 **워크트리의 screens 단계가 남의
    #     트리를 쟀다**(실측 2026-12-14). 자 쪽 기본값도 같이 고쳤지만, 과녁을 한 번
    #     풀어 **한 이름으로 내려보내는** 것이 뿌리다. 셸이 준 값은 위 `resolve_base`
    #     가 이미 존중하므로 여기서 덮어써도 뜻이 안 바뀐다.
    os.environ['RAVEN_MEASURE_BASE'] = base
    stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S')
    OUT.mkdir(parents=True, exist_ok=True)

    #   서버가 필요한 자가 있으면 **먼저 묻는다** — 안 떠 있으면 「통과」가 아니라 못 쟀다.
    #   ★★★ **전 화면을 먼저 깨운다.** dev 서버는 화면마다 **첫 열람에서 컴파일**하고 그
    #     시간이 브라우저 자의 시한(30초)을 넘긴다 — 2026-12-08 첫 바퀴가 그래서 죽었다.
    #     깨우는 자는 `tools/target.py::warm` 이고, 여기서 다시 적지 않는다.
    need = [s for s in stages if s.get('needs_server')]
    server = None
    if need:
        sys.path.insert(0, str(ROOT / 'apps' / 'web-astryx' / 'tools'))
        from check_screens import routes as _routes  # noqa: PLC0415
        try:
            codes = target.warm(base, _routes(), timeout=120.0)
            bad = {r: c for r, c in codes.items() if c != 200}
            server = {'base': base, 'warmed': len(codes), 'not_200': bad}
        except Exception as exc:  # noqa: BLE001
            server = {'base': base, 'error': str(exc)}
        print(f'서버 {base} → {server}')

    print(f'raven:check {stamp} · 묶는 창 {SIZES}')
    results = [run(s, stamp) for s in stages]

    #   ── 되돌이만 떨어뜨린다 ────────────────────────────────────────────────
    known = json.loads(KNOWN.read_text(encoding='utf-8')) if KNOWN.exists() else {}
    #   ★★★ **봐주기는 「열린 항목」에만 붙는다.** `KNOWN.json` 은 글이라 가만히 있지만,
    #     그 열쇠를 들던 항목이 `passes: true` 가 되면 **더 이상 봐줄 까닭이 없다** ⇒ 여기서
    #     걷어낸다. 그래서 고친 결함이 되돌아오면 관문이 떨어진다(약속을 글이 아니라 코드가
    #     지킨다). 임자가 아예 없는 열쇠도 같이 걷힌다 — 오너 규칙의 「그 밖은 떨어뜨린다」다.
    dropped_known: list[str] = []
    for st in list(known):
        for k in list(known[st]):
            if '항목 없음' in _owner_of(k, st):
                dropped_known.append(f'{st}:{k}')
                del known[st][k]
    for r in results:
        kn = known.get(r['stage']) or {}
        f = r['findings']
        if f is None:
            #   뽑는 자가 없는 자(typecheck·unit·build·scroll·wrap·shots)는 rc 그대로.
            r['new'], r['known_hit'] = ({} if r['rc'] == 0 else {'rc': str(r['rc'])}), {}
            r['gated_by'] = 'rc'
            continue
        r['new'] = {k: v for k, v in f.items() if k not in kn}
        r['known_hit'] = {k: v for k, v in f.items() if k in kn}
        r['gated_by'] = 'findings'
    if a.accept and os.environ.get('RAVEN_ACCEPT') != 'owner':
        print('STOP `--accept` 는 **오너만** 돈다 [OWNER 2026-12-08] — MODE B 는 안 돌린다.')
        print('     알려진 집합은 **줄기만** 한다(항목이 통과할 때). 늘리려면 오너 승인이 '
              '필요하고, 그때 `RAVEN_ACCEPT=owner` 를 환경에 둔다.')
        return 2
    if a.accept:
        snap = {}
        for r in results:
            if r['findings'] is None:
                continue
            snap[r['stage']] = {k: f'{v} · {_owner_of(k, r["stage"])}'
                                for k, v in r['findings'].items()}
        KNOWN.write_text(json.dumps(snap, ensure_ascii=False, indent=1) + NL, encoding='utf-8')
        print(f'{NL}알려진 결함을 적었다 → {KNOWN} '
              f'({sum(len(v) for v in snap.values())}개 · 단계 {len(snap)})')
        known = snap
        for r in results:
            if r['findings'] is not None:
                r['known_hit'], r['new'] = dict(r['findings']), {}

    failed = [r for r in results if r['new'] or (r['gated_by'] == 'rc' and r['rc'] != 0)]
    unmeasured = [r for r in results if not r['measured']]
    report = {
        'stamp': stamp, 'base': base, 'server': server,
        'binding_viewports': [list(v) for v in target.BINDING_VIEWPORTS],
        'criteria': CRITERIA,
        'stages': results,
        'coverage': {
            'not_measured_by_any_tool': UNMEASURED,
            'stages_that_could_not_measure': [
                {'stage': r['stage'], 'covers': r['covers'], 'reason': r['tail'][-400:]}
                for r in unmeasured],
        },
        'known_findings_file': str(KNOWN),
        'gate': {
            'rule': '[OWNER 2026-12-08] 알려진 결함(deferred·exempt·frozen 항목에 붙는 것)은 '
                    '**적되 떨어뜨리지 않는다** · 그 밖은 떨어뜨린다 · 「못 쟀다」는 언제나 실패',
            'new': {r['stage']: r['new'] for r in results if r.get('new')},
            'known_hit': {r['stage']: len(r.get('known_hit') or {}) for r in results},
            #   ★ [OWNER 2026-12-08] 「원천에 그 날 줄이 없다」는 **빨강이 아니라 「못 쟀다」**다 —
            #     봐주지만 **보고서에 갈래를 적는다**(조용한 통과가 아니다).
            'unverifiable': {
                f'{r["stage"]}:{k}': v
                for r in results for k, v in (r['findings'] or {}).items()
                if any(w in str(v) for w in ('줄이 없다', '못 댄다', '대사를 못 했다', '못 쟀다'))
            },
            'routes_filtered': a.routes or None,
            'skipped_no_route_filter': skipped_no_filter or None,
        },
        'rc': 2 if unmeasured else (1 if failed else 0),
    }
    path = OUT / f'check-{stamp}.json'
    io.open(path, 'w', encoding='utf-8', newline=NL).write(
        json.dumps(report, ensure_ascii=False, indent=1) + NL)
    print(f'{NL}빨강 {len(failed)} · 못 쟀다 {len(unmeasured)} · 적었다 → {path}')
    #   ★★★ **임자 없는 봐주기를 크게 적는다.** 오너 규칙은 「deferred·exempt·frozen 항목에
    #     붙는 결함」을 봐주라 했다 — 그런데 KNOWN 에 **어느 항목도 들지 않은** 열쇠가 있으면
    #     그것은 규칙이 말한 셋 중 어느 것도 아니다. 봐주되 **조용히 봐주지 않는다**.
    unowned = []
    for st, keys in known.items():
        for k, note in keys.items():
            if '항목 없음' in str(note):
                unowned.append(f'{st}:{k}')
    for r in results:
        kh = len(r.get('known_hit') or {})
        if kh:
            print(f'  ◻ {r["stage"]}: 알려진 결함 {kh}개 — 적되 안 떨어뜨린다')
    for k, v in report['gate']['unverifiable'].items():
        print(f'  ◻ **못 쟀다** {k} — {v}  (빨강이 아니다 · 보고서 `gate.unverifiable`)')
    if skipped_no_filter:
        print(f'  ⬜ 화면 거르개가 없어 **건너뛴 자**: {", ".join(skipped_no_filter)} '
              f'— 전수는 batch 끝에 한 번 돈다 [OWNER 2026-12-08]')
    if dropped_known:
        print(f'  ⚠ **봐주기를 걷었다 {len(dropped_known)}** — 그 열쇠를 들던 항목이 통과했거나 '
              f'임자가 없다 ⇒ 다시 나오면 **떨어진다**: ' + ', '.join(dropped_known[:6]))
    if unowned:
        print(f'  ⚠ **임자 없는 알려진 결함 {len(unowned)}** — 항목이 없는데 봐주고 있다'
              f'(오너 결정 필요): ' + ', '.join(unowned[:6]))
    for r in failed:
        print(f'  ✗ {r["stage"]} rc={r["rc"]} ({"·".join(r["covers"])}) → {r["log"]}')
        for k, v in list((r.get('new') or {}).items())[:8]:
            print(f'      **새 결함** {k} — {v}')
    for u in UNMEASURED:
        print(f'  ⬜ 안 잼 {u["criterion"]}: {u["scope"]}')
    return report['rc']


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
