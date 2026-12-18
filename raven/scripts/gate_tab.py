# -*- coding: utf-8 -*-
"""탭 하나의 **관문** — 짓고 · 띄우고 · 값을 재고 · 옛 판과 대조하고 · 둘 다 찍는다.

    python scripts/gate_tab.py home/now
    python scripts/gate_tab.py home/now --no-build      # 이미 띄워 뒀다면

왜 한 자인가 — 탭마다 손으로 여섯 단계를 밟으면 **한 단계를 빼먹고도 초록으로 보인다**
(실측: 옛 서버가 3179 에 살아 있어 **옛 빌드를 재고 있었다**). 순서를 코드에 박는다.

무엇을 대조하나 — **「패널 제목 ‖ 줄 이름」 → 그 줄의 수들**. 자리(열 순서·패널 자리)는
열쇠가 아니다. 이 레인은 자리를 일부러 바꾸는 레인이라 자리를 재면 전부 빨개진다.

옛 값은 **커밋된 기준선**(`docs/rebuild/inventory/<탭>.json`)에서 온다 — 같은 `dumpId` 면
옛 서버를 다시 안 재도 된다(다르면 멈춘다).
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

REPO = pathlib.Path(__file__).resolve().parent.parent
WEB = REPO / 'apps' / 'web'
NEW = REPO / 'apps' / 'web-astryx'
INV = REPO / 'docs' / 'rebuild' / 'inventory'
OUT = REPO / 'reports'
#   ★ 기본은 그대로다. 워크트리를 따로 쓰는 레인이 제 포트를 가리킬 수 있게 **환경변수만**
#   더했다 — 두 세션이 같은 3179 를 두드려 **옛 빌드를 재는** 사고가 이 자를 만든 까닭이고,
#   워크트리가 여럿이면 같은 사고가 반대 방향으로 난다(남의 빌드를 내 것으로 잰다).
NEW_URL = os.environ.get('ARGUS_NEW_URL', 'http://127.0.0.1:3179').rstrip('/')
OLD_URL = os.environ.get('ARGUS_OLD_URL', 'http://127.0.0.1:3177').rstrip('/')


#   윈도의 `npm` 은 `npm.cmd` 다 — shell 없이 부르면 WinError 2 로 죽는다.
NPM = 'npm.cmd' if sys.platform == 'win32' else 'npm'


def sh(cmd: list[str], cwd: pathlib.Path, env: dict | None = None) -> int:
    import os
    e = {**os.environ, **(env or {})}
    return subprocess.run(cmd, cwd=cwd, env=e).returncode


def up(url: str, tries: int = 60) -> bool:
    for _ in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status < 500:
                    return True
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(1)
    return False


def kill_3179() -> None:
    """★ 옛 서버가 살아 있으면 `next start` 는 EADDRINUSE 로 죽고 **옛 빌드가 답한다**."""
    subprocess.run(
        ['powershell', '-NoProfile', '-Command',
         "Get-NetTCPConnection -LocalPort 3179 -State Listen -ErrorAction SilentlyContinue |"
         " ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"],
        capture_output=True,
    )
    time.sleep(1)


#   옛 제목 → 새 패널 자. **제목이 바뀐 자리만** 적는다 — 제목을 고쳐도 관문이 안 빨개지게
#   하는 것이 이 표의 전부다(실측 2026-11-18: 「나라 크기 — 명목 GDP」 ↔ 「— 2025년 명목 GDP」
#   한 글자 차이로 세 줄이 통째로 어긋났다).
PANEL_ALIAS: dict[str, str] = {
    '나라 크기 — 2025년 명목 GDP': 'fx.gdp',
    '나라 크기 — 명목 GDP': 'fx.gdp',
    #   GLOBAL › 세계 지표 — 패널 셋이 제목 그대로 자를 받았다(글자는 안 바뀌었고 자가 생겼다).
    '세계 거시 대시보드': 'macro.world',
    '경제지표 — 지표 × 지역 · 수준과 직전 발표 대비': 'macro.ind.common',
    '경제지표 — 지표 × 지역': 'macro.ind.common',
    '지역 전용 경제지표 — 공통 밖': 'macro.ind',
    #   GLOBAL › 한국 — 패널 여섯(옛 `macro/korea` 넷 + `macro/fin` 둘).
    '거시 지표 — OECD 빈티지 (한국)': 'macro.kr',
    '국제수지 — 공표 일정 조인을 지난 유일한 ECOS 통계': 'macro.bop',
    '국제수지': 'macro.bop',
    '대외 대사 — 원화 × 달러 × 환율': 'macro.recon',
    '공표 엠바고 — 무엇을 왜 보류했나': 'macro.embargo',
    '원화 시장금리 (일별)': 'macro.rates',
    '금융여건 — 미국 지수와 초과채권프리미엄': 'macro.fin',
    #   GLOBAL › 커브 — 패널 다섯(옛 `macro/global` 셋 + `macro/moves` 둘).
    '나라 — 2Y · 10Y · 기울기': 'macro.pick',
    '나라 × 테너 — 수준 (%)': 'macro.matrix',
    '나라 × 테너 — 전일 대비 변화 (bp)': 'macro.deltas',
    '정책기대 — 단기 스왑 기간구조 (%)': 'macro.swaps',
    #   GLOBAL › 정책 — 패널 일곱(옛 `policy` 둘 + `fomc` 둘 + `mpc` 둘 + `mpclog` 하나).
    '정책금리 — 이력과 수준 (%)': 'macro.policyhist',
    '미 기대인플레이션 — 이력과 수준 (BEI, %)': 'macro.bei',
    #   GLOBAL › 미 금리 — 패널 넷(옛 `decomp` 셋 + `cal/ust` 하나).
    '미 커브 스프레드 — 이력과 수준 (bp)': 'macro.spreads',
    '미국 — 재무부 입찰': 'macro.ust',
    '미 국채 분해 · 커브 스프레드': 'macro.acm',
    #   NEWS 문 셋 — 속보(둘) · 아카이브(셋) · 원천(여섯).
    '나라별 — 기사의 주제 나라': 'news.countries',
    '아카이브 — 무엇이 얼마나 모여 있나': 'news.stock',
    '찾기': 'news.find',
    '모아 둔 글': 'news.rows',
    '뉴스 › 아카이브': 'news.stock',
    '피드 — 어디서 받아왔나': 'news.feeds',
    '날짜별 수집물 — 어느 날이 남아 있나': 'news.days',
    '레지스트리 — 켜진 것과 꺼진 것': 'news.registry',
    '탐사 — 인용에서 찾아낸 집': 'news.discovery',
    '리서치 감시 — 오늘 새로 들어온 글': 'news.arrivals',
    '원천 — 물어봤나 · 받았나': 'news.health',
    '뉴스 › 레지스트리 · 탐사': 'news.registry',
    #   FIX › 자료 상태 — 대사표 둘.
    '대차 — 단위 대사 (우리 억원 ↔ DB_FI)': 'fix.cross',
    '수급 › 대차 대사': 'fix.cross',
    #   SCAN › 기술지표 — 보기 넷.
    '규칙': 'scan.rule',
    '최근 거래': 'scan.trades',
    '결과': 'scan.result',
    '일봉 · 진입과 청산': 'scan.px',
    '연도별 균형 정확도': 'scan.byyear',
    '가드 원장 — 무엇을 재고 무엇이 울렸나': 'scan.guards',
    '원천이 자기 자신과 모순인 자리': 'scan.defects',
    '탐색 › 기술지표': 'scan.catalog',
    '탐색 › 일봉': 'scan.bars',
    '탐색 › 분봉': 'scan.intraday',
    '3년 국채선물 전수': 'scan.full.ktb3',
    '10년 국채선물 전수': 'scan.full.ktb10',
    '3년 국채선물 일봉': 'scan.bars.ktb3',
    '10년 국채선물 일봉': 'scan.bars.ktb10',
    '3년 국채선물 1분봉': 'scan.intraday.ktb3',
    '10년 국채선물 1분봉': 'scan.intraday.ktb10',
    '다음 FOMC — 결과별 확률': 'macro.fomc',
    'FF 선물 암묵 EFFR 경로 (%)': 'macro.ffpath',
    '한국 — 기준금리와 CD 스왑': 'macro.bok',
}


#   제목이 **덤프의 수**를 들고 있는 패널 — 앞머리로만 짝짓는다(수는 덤프마다 바뀐다).
#   커브 — 옛 `curve/factor?v=decomp` 의 패널 제목이 새 앱에서 바뀌었다(합칠 때 이름이
#   「무엇을 쪼갰나」에서 「IRS 요인 워터폴」로 섰다). 제목이 열쇠면 **값이 다 맞는데도**
#   아홉 줄이 「없어짐」으로 찍힌다(실측 2026-11-20).
PANEL_ALIAS_PREFIX: dict[str, str] = {
    '금통위 톤 — 최근': 'macro.tone',
    '금통위 결정 원장': 'macro.mpclog',
    #   옛 `macro/mpclog` 의 제목은 「이력」이고 새 쪽은 「원장」이다(합칠 때 글자가 바뀌었다).
    '금통위 결정 이력': 'macro.mpclog',
    '미 국채 ACM 분해': 'macro.acm',
    '미 10년 분해 대 원화 10년': 'macro.pair',
    #   속보 — 제목에 그날 날짜가 박힌다.
    '속보 — 글로벌 수집물': 'news.collect',
    #   제목에 일치율이 박힌다.
    '대차 — 잔량 항등식': 'fix.recon',
    #   수급 › 보유 · 대차 — 옛 표 **둘이 한 표로** 합쳤다(2026-11-20). 둘 다 제목에 날짜가
    #   박혀 있어 앞머리로만 짝짓는다. 새 쪽은 `id="flow.holdings"` 하나다 — 안 적으면
    #   값이 전부 멀쩡한데 22줄이 통째로 「없어짐」으로 찍힌다.
    '보유 — 주체별': 'flow.holdings',
    '대차 — 종목별 상위': 'flow.holdings',
    #   수급 — 2026-11-23 모니터 재설계. 패널 제목이 전부 바뀌었고 왼쪽 표가 **모니터**가
    #   됐다. 적어 두지 않으면 값이 멀쩡한 줄까지 「없어짐」으로 찍힌다(바로 위 보유 칸이
    #   2026-11-20 에 그랬다).
    #   ★★★ 모니터 판의 자가 **묶음마다 다르다**(2026-11-24) — 선물의 `외국인` 과 현물의
    #     `외국인` 은 다른 계열인데 「판 ‖ 줄이름」으로 짝을 지어 둘을 한 줄로 붙였다
    #     (누적 1,030,707 ↔ 점수 +1.2 를 「다르다 1」로 찍었다). 옛 제목은 **기본 자리**인
    #     선물 쪽으로 보낸다 — 현물 줄은 제 자(`flow.monitor.cash`)로 서고 짝이 안 지어진다.
    '포지셔닝 — 누적': 'flow.monitor.fut',
    '국채선물 투자자 모니터': 'flow.monitor.fut',
    '선택 항목 누적 포지션': 'flow.detail',
    '외국인 — 흐름과 포지션': 'flow.detail',
    '크레딧 스프레드 vs 매수': 'flow.ranks',
    '현물 순매수 상위': 'flow.ranks',
    '보유 · 대차 — 주체별 · 종목별': 'flow.lend',
    '종목별 대차 모니터': 'flow.lend',
    '선택 주체 보유 잔고': 'flow.frgn',
    '외국인 보유 모니터': 'flow.frgn',
    '보유 — 외국인 비중': 'flow.frgn',
    '대차 — 잔량': 'flow.lendchart',
    '대차 수준 x 변화': 'flow.lendquad',
    '포지션 x 흐름': 'flow.quad',
    '지표 ': 'scan.catalog',
    #   옛 제목 ↔ 새 제목(`curve/curve` 의 워터폴 칸). 새 쪽은 `id="curve.waterfall"` 이다.
    '최근 5영업일 변화를 셋으로 쪼갰다': 'curve.waterfall',
    'IRS 요인 워터폴': 'curve.waterfall',
}


def panel_key(p: dict) -> str:
    """패널의 **열쇠** — 자가 있으면 자, 없으면 옛 제목(별칭을 지난다)."""
    pid = (p.get('id') or '').strip()
    if pid:
        return pid
    title = p.get('title') or ''
    if title in PANEL_ALIAS:
        return PANEL_ALIAS[title]
    for head, key in PANEL_ALIAS_PREFIX.items():
        if title.startswith(head):
            return key
    return title


def visible(cell: dict) -> str:
    """그 칸의 **보이는** 글자. 잎이 없는 옛 명세는 `v` 가 전부다.

    `leaves` 는 `measure/manifest.py` 가 **보이는 잎만** 담은 것이고 `v` 는 `textContent`
    라 가려 둔 이름표까지 담는다. 기준선(2026-11-16 이전 명세)에는 `leaves` 가 아예 없어서
    `None` 과 `[]` 를 **가려야** 한다 — `[]` 는 「보이는 글자가 없다」(가려진 체크칸)이고
    `None` 은 「이 자가 아직 잎을 안 세던 때」다.
    """
    lf = cell.get('leaves')
    if lf is None:
        return cell.get('v', '')
    return ' '.join(x for x in lf if x).strip()


def rows_of(
    screen: dict,
    ids: dict[tuple[str, str], str] | None = None,
) -> dict[tuple[str, str], list[str]]:
    """「패널 자 ‖ 줄 이름」 → 그 줄의 **수 칸들**(이름 칸은 뺀다).

    `ids` 를 주면 **같은 열쇠**로 그 줄의 **신원**(`data-row-id`)을 채운다 —
    열쇠 계산을 두 자리에 적으면 언젠가 갈리므로 **한 바퀴에서** 둘을 낸다.
    옛 명세에는 `rowIds` 가 없다(그때는 안 쟀다) ⇒ 그 화면은 빈 글자가 된다.
    """
    out: dict[tuple[str, str], list[str]] = {}
    for p in screen.get('panels', []):
        key = panel_key(p)
        for t in p.get('tables', []):
            rid = t.get('rowIds') or []
            for ri, row in enumerate(t.get('rows', [])):
                cells = [c.get('v', '') for c in row]
                #   ★ 줄 이름은 **첫 글자 칸**이다. 「가장 짧은 것」을 집던 옛 자는 단위 칸
                #     (`달러/톤`)을 집어 **일곱 줄을 한 열쇠로 뭉쳤다**(실측 2026-11-18:
                #     12줄짜리 화면이 5줄로 뭉쳐 비교됐다). 첫 칸이 비면(묶음 이름을 첫 줄에만
                #     찍는 표) 그 다음 글자 칸으로 내려간다.
                #   ★★★ **이름은 «보이는 글자»로 고른다 — 실측 2026-11-20.** `v` 는
                #     `textContent` 라 **안 보이는 글자까지** 담고(`measure/manifest.py` 의
                #     같은 ⚠), Astryx `CheckboxInput` 이 이름표를 1×1 로 가려 둔다 ⇒ 첫 칸이
                #     「WTI 그림에 올리기」가 되어 **44줄이 전부 「없어짐」**으로 찍혔다
                #     (옛 앱의 그 칸은 빈 칸이라 이름이 다음 칸으로 내려갔다). 수는 보이는
                #     글자라 `v` 로 두고, **이름만** 잎으로 고른다.
                words = [c for c in map(visible, row) if c and not NUMISH.match(c)]
                label = words[0] if words else ''
                vals = [c for c in cells if c and NUMISH.match(c)]
                if not label or not vals:
                    continue
                #   같은 이름이 한 패널에 두 번 설 수 있다(묶음이 다른 같은 테너) ⇒ 뒤에
                #   번호를 붙여 **줄을 안 뭉친다**.
                k = (key, label)
                n = 2
                while k in out:
                    k = (key, f'{label} #{n}')
                    n += 1
                out[k] = vals
                if ids is not None:
                    got = rid[ri] if ri < len(rid) else ''
                    if got:
                        ids[k] = got
    return out


def group_label_lint(screen: dict) -> list[str]:
    """린트 — **묶음 이름이 모든 줄에 찍혔나**(첫 줄에만이어야 한다).

    같은 글자가 한 표의 **모든** 줄 같은 자리에 서 있으면 그건 묶음 이름을 되풀이한 것이다.
    그러면 줄 열쇠가 뭉쳐 수십 줄이 「없어짐」으로 찍힌다 — 값이 멀쩡해도 관문이 빨개진다.
    """
    bad: list[str] = []
    for p in screen.get('panels', []):
        for t in p.get('tables', []):
            rows = t.get('rows', [])
            if len(rows) < 3:
                continue
            width = min(len(r) for r in rows)
            #   묶음 이름이 설 수 있는 자리는 **첫 두 칸**이다. 더 보면 기준일처럼
            #   「모든 줄이 같은 것이 정상인 칸」을 오인한다(실측 2026-11-18).
            for i in range(min(width, 2)):
                vals = [(r[i].get('v') or '') for r in rows]
                first = vals[0]
                #   날짜는 모든 줄이 같은 것이 **정상**이다 — 묶음 이름이 아니다.
                if DATEISH.match(first):
                    continue
                if first and not NUMISH.match(first) and all(v == first for v in vals):
                    bad.append(f'{panel_key(p)} · {i + 1}번째 칸이 모든 줄에 「{first}」')
    return bad


NUMISH = re.compile(r'^[+-]?[\d,]+(\.\d+)?%?$')
#   「2026-11-17」 같은 날 — 한 표의 모든 줄이 같은 것이 정상이라 묶음 이름 린트에서 뺀다.
DATEISH = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def charts_of(screen: dict) -> list[str]:
    """그림의 **접근 이름**들. 캔버스/SVG 에 그린 수는 DOM 에 안 남으므로
    이름표가 그림이 거기 있나 + 무엇을 그렸나를 말하는 유일한 글자다."""
    return sorted(
        c.get('label', '') for p in screen.get('panels', []) for c in p.get('charts', [])
    )


def leaves_of(screen: dict) -> dict[str, int]:
    bag: dict[str, int] = {}
    for p in screen.get('panels', []):
        for v in p.get('leaves', []):
            bag[v] = bag.get(v, 0) + 1
    return bag


def pick(path: pathlib.Path, route: str) -> dict | None:
    if not path.exists():
        return None
    d = json.loads(path.read_text(encoding='utf-8'))
    for s in d.get('screens', []):
        if s.get('route') == route:
            return s
    return None


#   ★★★ **규칙으로 등록하는 줄** [OWNER 2026-11-23].
#
#   글자 열쇠로만 등록하면 **덤프마다 썩는 자리**가 있다 — `flow/holdings` 의 종목 열두 줄은
#   「대차잔량 상위 12」라 그날 순위가 바뀌면 **다른 ISIN·다른 채권명**이 들어온다(실측:
#   11-20 의 14:27 덤프와 22:45 덤프 사이에 목록이 갈려 다르다 10→13 · 없어짐 12→8 로
#   움직였다). 열두 줄을 글자로 박아 두면 **다음 덤프에 전부 안 맞는다.**
#
#   ⇒ 글자가 아니라 **신원(ISIN)** 으로 맞춘다. 와일드카드가 아니다 — ISIN 은 그 종목의
#     이름이 아니라 **자**이고, 「옛 열쇠의 ISIN 이 새 쪽 어느 줄 이름 안에 있나」는
#     정확한 물음이다. 순위가 돌아도 답이 안 바뀐다.
#
#   ⚠ 규칙은 **천장을 갖는다**(`n`). 열두 줄까지만 가려 주고 열셋째부터는 **실패로 둔다** —
#     「상위 12」라는 전제가 깨졌다는 뜻이고, 그때는 사람이 봐야 한다.
#   ⚠ 값은 **줄어들기만** 허용한다(열이 말풍선으로 갔다). 새 값이 옛 값의 **부분 수열**이
#     아니면 가리지 않는다 — 수가 **바뀐** 것은 이 규칙이 설명하는 일이 아니다.
def ref_rank(rule: dict) -> tuple[set[str], str] | None:
    """규칙이 가리키는 **기준 순위**(신원 집합)와 그 자리의 이름.

    ★★★ **왜 생겼나** [OWNER 2026-11-24]. 종목 열의 기준이 **잔량 순위**였는데 화면은
      **비율 순위**로 고른다(오너 결정 2026-11-24 · `docs/DECISIONS.md`). 그래서 옛 열둘과
      새 일곱이 **다른 종목 집합**이고, 신원으로 맞춰도 겹치는 둘만 짝지어졌다 — 관문이
      「설계대로 빨강」으로 남았다. 빨강으로 두는 것은 답이 아니다.
      ⇒ **기준을 옮긴다**: 이 열의 기준은 이제 **덤프가 계산한 비율 순위**이고, 그 목록이
        여기서 읽는 `flow_monitor.json › lending.byType[...]` 다(화면이 읽는 바로 그 파일).
    ⚠ 느슨해지지 않는다 — 이가 **새 쪽으로** 옮겨 간다(`rank_complaints`): 화면에 선 종목이
      그 목록에 없으면 **빨강**이다. 옛 줄을 가려 주는 대신 새 줄을 검사한다.
    """
    ref = rule.get('refRank')
    if not ref:
        return None
    path = WEB / 'public' / 'data' / str(ref.get('dump', ''))
    if not path.exists():
        return None
    d = json.loads(path.read_text(encoding='utf-8'))
    node = d
    for k in str(ref.get('at', '')).split('.'):
        if not k:
            continue
        node = (node or {}).get(k) if isinstance(node, dict) else None
    codes = {str(x) for x in node} if isinstance(node, list) else set()
    return codes, f"{ref.get('dump')} › {ref.get('at')}"


def rank_complaints(
    rules: list[dict],
    n: dict[tuple[str, str], list[str]],
    n_ids: dict[tuple[str, str], str] | None,
) -> list[str]:
    """새 화면에 **기준 순위가 안 고른 종목**이 섰나. 이 자가 이 규칙의 **이**다."""
    out: list[str] = []
    for rule in rules:
        got = ref_rank(rule)
        if got is None:
            continue
        codes, where = got
        panel = rule.get('newPanel', rule.get('panel'))
        pat = re.compile(rule.get('idPattern', r'[A-Z]{2}[0-9A-Z]{10}'))
        if not codes:
            out.append(f'기준 순위를 못 읽었다 — {where}')
            continue
        for k in sorted(n):
            if k[0] != panel:
                continue
            hold = (n_ids or {}).get(k, '')
            m = pat.search(hold) or pat.search(k[1])
            if m is None:
                continue
            if m.group(0) not in codes:
                out.append(f'{k[0]} ‖ {k[1]} — 신원 `{m.group(0)}` 이 기준 순위에 없다'
                           f'({where})')
    return out


def rule_rows(
    rules: list[dict],
    diff: list[tuple[str, str]],
    gone: list[tuple[str, str]],
    o: dict[tuple[str, str], list[str]],
    n: dict[tuple[str, str], list[str]],
    o_ids: dict[tuple[str, str], str] | None = None,
    n_ids: dict[tuple[str, str], str] | None = None,
) -> dict[tuple[str, str], str]:
    """규칙이 가려 주는 줄 → 까닭. 열쇠는 `(패널 자, 줄 이름)`.

    ★★★ **신원은 이름이 아니라 손잡이에서 읽는다** [OWNER 2026-11-24].
      앞 판은 ISIN 을 **줄 이름에서 정규식으로** 찾았다. 그래서 이름이 짧은 이름
      (`30Y 14-7`)으로 바뀐 자리에서 이 자가 **전부 못 맞혔고** 열둘이 「없어짐」으로
      남았다. 지금은 `data-row-id`(`measure/manifest.py::rowIds`)를 먼저 보고, 없으면
      이름에서 찾는다 — 옛 명세(손잡이를 안 쟀던 때)와도 그대로 맞는다.
    ★ `newPanel` — 줄이 **다른 판으로 옮겼을 때** 새 쪽 신원을 거기서 찾는다.
      옮긴 것 자체는 규칙이 **글자로 적어야** 통과한다(와일드카드가 아니다).
    """
    out: dict[tuple[str, str], str] = {}
    for rule in rules:
        if rule.get('kind') != 'topN_by_balance':
            continue
        panel = rule.get('panel')
        new_panel = rule.get('newPanel', panel)
        cap = int(rule.get('n', 0))
        pat = re.compile(rule.get('idPattern', r'[A-Z]{2}[0-9A-Z]{10}'))
        why = rule.get('why', '(까닭이 안 적혀 있다)')

        def ident(key: tuple[str, str], bag: dict[tuple[str, str], str] | None) -> str | None:
            #   ① 손잡이 ② 없으면 이름 — 둘 다 **같은 꼴**을 지나야 한다(섞이면 안 맞는다).
            hold = (bag or {}).get(key, '')
            for cand in (hold, key[1]):
                if not cand:
                    continue
                m = pat.search(cand)
                if m:
                    return m.group(0)
            return None

        #   새 쪽에 **살아 있는 신원**들.
        live = {i for k in n if k[0] == new_panel and (i := ident(k, n_ids))}
        #   기준 순위 — 있으면 「그 종목을 아직 고르나」를 물을 수 있다(위 `ref_rank`).
        got = ref_rank(rule)
        codes, where = got if got else (None, '')
        taken = 0
        for k in [*gone, *diff]:
            if k[0] != panel or taken >= cap:
                continue
            i = ident(k, o_ids)
            if i is None:
                continue
            #   ★ 세 갈래이고 **까닭이 다르다** — 같은 「가렸다」로 뭉치면 다음 사람이
            #     「무엇이 왜 없어졌나」를 못 읽는다.
            if i in live:
                pass
            elif codes is not None and i not in codes:
                out[k] = (f'{why} · **기준 순위가 더는 안 고르는 종목**이다'
                          f'(신원 `{i}` 가 {where} 에 없다)')
                taken += 1
                continue
            elif codes is not None:
                out[k] = (f'{why} · 기준 순위는 고르지만 **맞춤이 「외 N」 뒤로 보냈다**'
                          f'(신원 `{i}` · 줄 수는 `check_flow_hscroll.py::MIN_ROWS` 가 지킨다)')
                taken += 1
                continue
            else:
                continue
            if k in gone:
                where = '' if new_panel == panel else f' · 판이 `{new_panel}` 로 옮겼다'
                out[k] = (f'{why} · 줄 열쇠가 **이름으로 옮겼다**'
                          f'(신원 `{i}` 는 새 쪽에 살아 있다){where}')
                taken += 1
            else:
                old_v, new_v = o.get(k, []), n.get(k, [])
                #   부분 수열인가 — 「열이 빠졌다」만 통과시킨다.
                it = iter(old_v)
                #   ⚠ `new_v` 가 **비면 안 된다** — `all()` 은 빈 것에 **참**이라
                #     「값을 전부 잃은 줄」이 조용히 가려진다(심은 결함 ④ 가 잡았다).
                if new_v and len(new_v) < len(old_v) and all(v in it for v in new_v):
                    out[k] = f'{why} · 값 목록이 {len(old_v)}개 → {len(new_v)}개(열이 말풍선으로 갔다)'
                    taken += 1
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('route', help='예: home/now')
    ap.add_argument('--no-build', action='store_true')
    #   ★ 화면을 **합칠 때**: 옛 화면 여럿이 한 화면으로 온다. 그 전부를 기준선으로 삼는다.
    ap.add_argument('--also', action='append', default=[],
                    help='이 화면으로 «합쳐 들어온» 옛 화면(여러 번 쓸 수 있다)')
    #   ★ 화면을 **가를 때**(그 반대): 옛 한 화면이 새 앱에서 안쪽 보기 여럿이 된다.
    #     그 전부를 **한 화면으로 쳐서** 센다 — 안 그러면 옮긴 줄이 전부 「없어짐」이 된다.
    ap.add_argument('--view', action='append', default=[],
                    help='이 화면에서 «갈려 나간» 새 앱의 안쪽 보기(`cal/moef?v=ops`)')
    #   ★ **옛 판을 지금 다시 잰다.** 커밋된 기준선은 «뜬 날»의 수다 — 이 탭처럼 원천이
    #     `rawdata/*.csv` 이고 「이 달」·「직전 N회」가 **오늘 날짜로 움직이는** 화면은
    #     날이 바뀌면 기준선이 저절로 틀어진다(실측 2026-11-17: 중기 5~10년이 기준선에선
    #     0회, 지금은 2회). 그런 화면은 **살아 있는 둘끼리** 댄다.
    ap.add_argument('--live', action='store_true',
                    help='옛 앱(:3177)을 지금 다시 재서 기준선으로 쓴다')
    #   ★ 화면이 **섹션을 옮겼을 때**: 기준선은 옛 주소에 있다(`cal/ust` → `macro/ust`).
    ap.add_argument('--was', help='이 화면의 **옛 주소**(섹션을 옮긴 화면)')
    ap.add_argument('--tag', default='astryx')
    #   ★★★ **초록은 아무것도 증명하지 않는다.** 이 자리의 이는 「기준 순위에 없는 종목이
    #     화면에 섰다」를 잡는 것이므로, **그 결함을 심어** 빨개지는지 본다
    #     (`check_flow_hscroll.py --plant` 와 같은 관용구).
    ap.add_argument('--plant-issue', action='store_true',
                    help='새 쪽 종목 하나의 신원을 가짜로 바꿔 관문이 우는지 본다')
    a = ap.parse_args(argv)
    route, tab = a.route, a.route.split('/')[0]

    if not a.no_build:
        kill_3179()
        #   ⚠ `next` 가 가끔 **보안 업그레이드 권고**를 띄우며 빌드를 멈추고 rc 1 을 준다
        #     (「Retry the same command to continue」라고 제 입으로 적는다). 한 번 더 부르면
        #     이어서 짓는다 — 두 번째도 실패하면 진짜 실패다.
        if sh([NPM, 'run', 'build'], NEW) != 0 and sh([NPM, 'run', 'build'], NEW) != 0:
            print('STOP 빌드 실패')
            return 2
        subprocess.Popen([NPM, 'run', 'start'], cwd=NEW,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not up(f'{NEW_URL}/{route}'):
        print(f'STOP 새 앱이 안 뜬다 — {NEW_URL}/{route}')
        return 2

    #   1) 새 판의 값 — 옛 판은 커밋된 기준선을 쓴다(같은 덤프면 다시 잴 까닭이 없다)
    #   ★ **한 번에** 잰다 — 나눠 부르면 뒤 호출이 앞 기록을 덮어쓴다(자 쪽 ★ 참조).
    if sh([sys.executable, 'measure/manifest.py', '--tag', a.tag,
           '--only', ','.join([route, *a.view])], WEB,
          {'ARGUS_URL': NEW_URL}) not in (0, 1):
        print('STOP 값 명세를 못 떴다')
        return 2

    base = INV
    if a.live:
        if not up(f'{OLD_URL}/{a.was or route}', tries=5):
            print(f'STOP 옛 앱이 안 뜬다 — {OLD_URL}')
            return 2
        if sh([sys.executable, 'measure/manifest.py', '--tag', f'{a.tag}-old',
               '--only', ','.join([a.was or route, *a.also])], WEB,
              {'ARGUS_URL': OLD_URL}) not in (0, 1):
            print('STOP 옛 판을 못 쟀다')
            return 2
        base = REPO / 'diag' / 'manifest' / f'{a.tag}-old'
    was = a.was or route
    old = pick(base / f'{was.split("/")[0]}.json', was)
    new = pick(REPO / 'diag' / 'manifest' / a.tag / f'{tab}.json', route)
    if old is None or new is None:
        print(f'STOP 화면을 못 찾았다 (old={old is not None} new={new is not None})')
        return 2
    news = [new]
    for v in a.view:
        e = pick(REPO / 'diag' / 'manifest' / a.tag / f'{v.split("/")[0]}.json', v)
        if e is None:
            print(f'STOP 갈려 나간 안쪽 보기를 못 찾았다 — {v}')
            return 2
        news.append(e)
    merged = [old]
    for extra in a.also:
        e = pick(base / f'{extra.split("/")[0]}.json', extra)
        if e is None:
            print(f'STOP 합쳐 들어온 옛 화면을 못 찾았다 — {extra}')
            return 2
        merged.append(e)

    #   2) 스크린샷 — 옛(:3177) · 새(:3179)
    for tag, url in (('old', OLD_URL), ('new', NEW_URL)):
        if up(f'{url}/{route}', tries=3):
            sh([sys.executable, 'measure/shots.py', '--tag', f'{a.tag}-{tag}', '--w', '1440',
                '--only', route, '--out', str(OUT / 'screens' / f'{tab}-{tag}')], WEB,
               {'ARGUS_URL': url})
        else:
            print(f'WARN {tag} 서버가 안 떠 있다 — 스크린샷을 건너뛴다 ({url})')

    #   3) 대조표
    o: dict = {}
    o_ids: dict[tuple[str, str], str] = {}
    n_ids: dict[tuple[str, str], str] = {}
    for s in merged:
        o.update(rows_of(s, o_ids))
    n: dict = {}
    for s in news:
        n.update(rows_of(s, n_ids))
    if a.plant_issue:
        #   신원이 선 줄 **하나**의 손잡이를 가짜 ISIN 으로 바꾼다. 값은 안 건드린다 —
        #   바뀌는 것은 「이 줄이 누구인가」 하나다.
        for k in sorted(n_ids):
            n_ids[k] = 'KR0000000PLANT'[:12]
            print(f'  (심음) {k[0]} ‖ {k[1]} 의 신원을 가짜로 바꿨다')
            break
    keys = sorted(set(o) | set(n))
    same = [k for k in keys if k in o and k in n and o[k] == n[k]]
    diff = [k for k in keys if k in o and k in n and o[k] != n[k]]
    gone = [k for k in keys if k not in n]
    added = [k for k in keys if k not in o]

    ol = {}
    for s in merged:
        for k, v in leaves_of(s).items():
            ol[k] = ol.get(k, 0) + v
    nl = {}
    for s in news:
        for k, v in leaves_of(s).items():
            nl[k] = nl.get(k, 0) + v

    #   ★ 그림 — **수가 줄면 실패다**. 이 자리를 안 보던 판이 로딩 그림 하나를
    #     조용히 잃었다(2026-11-16).
    oc: list[str] = []
    for s in merged:
        oc += charts_of(s)
    nc: list[str] = []
    for s in news:
        nc += charts_of(s)
    lost_charts = [c for c in oc if c not in nc]
    #   ★ **등록된 차이**만 통과한다 — 까닭은 `reports/gate_allowance.json` 에 글자로.
    allow = {}
    #   ★ **줄 자리의 등록된 차이** — 2026-11-23 [OWNER]. 여기 없던 동안 「등록했다」는 말이
    #     사람만 읽는 산문이었고(`rows` 를 아무도 안 읽었다) 관문은 그대로 rc 1 이었다.
    #     ⇒ 열쇠는 「패널 자 ‖ 줄 이름」 **정확히 그대로**다. 와일드카드를 안 둔다 —
    #     한 줄을 가리려다 이웃 줄의 진짜 회귀를 같이 가리는 것이 이 자의 가장 나쁜 실패다.
    #     `_` 로 시작하는 열쇠는 산문(사람용)이라 건너뛴다.
    allow_rows: dict[str, str] = {}
    allow_rules: list[dict] = []
    af = OUT / 'gate_allowance.json'
    if af.exists():
        _a = json.loads(af.read_text(encoding='utf-8')).get(route, {})
        allow = _a.get('charts', {})
        allow_rows = {k: v for k, v in _a.get('rows', {}).items() if not k.startswith('_')}
        allow_rules = _a.get('rules', [])
    #   ★ **수를 빼고 댄다.** 그림 이름에는 끝 값이 들어 있어서(`대차잔량 1,845,722억원`)
    #     자료가 하루 움직이면 등록해 둔 글자가 안 맞는다 — 「등록된 차이」가 날짜 때문에
    #     되살아나는 것은 자의 결함이다(실측 2026-11-17). 수가 아닌 글자는 그대로 맞춰야
    #     한다(다른 그림과 섞이지 않는다).
    def bare(s: str) -> str:
        #   ★ **부호도 지운다** — 실측 2026-11-23. 앞 판은 `[\d,]+` 만 지워서 값이 음수로
        #     돌아서면(`은행 200억원` → `은행 -2300억원`) `#억원` ↔ `-#억원` 으로 **등록해 둔
        #     차이가 되살아났다**. 날짜 때문에 되살아나던 것과 **같은 종류의 결함**이고,
        #     그 ⚠ 가 바로 위에 적혀 있는데 부호는 안 보고 있었다.
        #     양쪽(등록한 글자·살아 있는 글자)이 **같은 자를 지나므로** 바꿔도 짝이 안 깨진다.
        return re.sub(r'[+-]?[\d,]+(\.\d+)?', '#', s)

    allow_bare = {bare(k): v for k, v in allow.items()}
    excused = [c for c in lost_charts if bare(c) in allow_bare]
    lost_charts = [c for c in lost_charts if bare(c) not in allow_bare]

    #   ★ 등록된 줄을 뺀다 — **뺀 것을 따로 찍는다**(조용히 사라지면 다음 사람이 「없었다」로 읽는다).
    def rowkey(k: tuple[str, str]) -> str:
        return f'{k[0]} ‖ {k[1]}'

    #   ① 글자 열쇠(안 썩는 줄 — 주체 이름 따위)
    excused_rows = [(k, allow_rows[rowkey(k)]) for k in [*diff, *gone] if rowkey(k) in allow_rows]
    #   ② 규칙(덤프마다 도는 줄 — 상위 N)
    by_rule = rule_rows(allow_rules, diff, gone, o, n, o_ids, n_ids)
    rank_bad = rank_complaints(allow_rules, n, n_ids)
    excused_rows += [(k, v) for k, v in by_rule.items()]
    #   ⚠ 이름을 `excused` 로 두지 마라 — **그림 쪽이 이미 쓰는 이름**이다(2026-11-23 에
    #     가려 써서 그림 보고가 `TypeError` 로 터졌다).
    excused_row_keys = {k for k, _ in excused_rows}
    diff = [k for k in diff if k not in excused_row_keys]
    gone = [k for k in gone if k not in excused_row_keys]
    #   등록해 뒀는데 **안 걸린** 열쇠 — 고쳐서 없어졌거나 열쇠를 잘못 적었다. 둘 다 알아야 한다.
    #   ★ **글자 열쇠에만** 묻는다 — 규칙은 「도는 줄」을 가리는 것이라 안 걸리는 날이 정상이다.
    hit = {rowkey(k) for k, _ in excused_rows}
    stale_rows = [k for k in allow_rows if k not in hit]

    lost_leaves = {k: v for k, v in ol.items() if nl.get(k, 0) < v}

    md = [f'# 값 대조 — `{route}` ({a.tag})', '',
          f'기준선 — ' + ' · '.join(f'`{s["route"]}`' for s in merged) + f' ↔ 새 앱 {NEW_URL}', '',
          f'| 줄 | 같은 값 | 다른 값 | 없어진 줄 | 새로 생긴 줄 |',
          f'|---|--:|--:|--:|--:|',
          f'| 합 | **{len(same)}** | **{len(diff)}** | **{len(gone)}** | **{len(added)}** |', '',
          f'그림 — 옛 {len(oc)} · 새 {len(nc)} · 사라짐 **{len(lost_charts)}**', '',
          '## 값 하나씩 (같은 것 먼저 · 다른 것은 전부)', '',
          '| # | 패널 | 줄 | 옛 값 | 새 값 | |', '|--:|---|---|---|---|---|']
    i = 0
    for k in same[:30]:
        i += 1
        md.append(f'| {i} | {k[0]} | {k[1]} | `{" ".join(o[k])}` | `{" ".join(n[k])}` | 같다 |')
    for k in diff:
        i += 1
        md.append(f'| {i} | {k[0]} | {k[1]} | `{" ".join(o[k])}` | `{" ".join(n[k])}` | **다르다** |')
    if gone:
        md += ['', '## 없어진 줄', ''] + [f'- {k[0]} ‖ {k[1]} — `{" ".join(o[k])}`' for k in gone]
    if added:
        md += ['', '## 새로 생긴 줄', ''] + [f'- {k[0]} ‖ {k[1]} — `{" ".join(n[k])}`' for k in added]
    if lost_charts:
        md += ['', '## 사라진 그림', ''] + [f'- `{c}`' for c in lost_charts]
    if excused:
        md += ['', '## 등록된 차이 — 그림', ''] + [
            f'- `{c}` — {allow_bare[bare(c)]}' for c in excused
        ]
    if excused_rows:
        md += ['', '## 등록된 차이 — 줄', ''] + [
            f'- {k[0]} ‖ {k[1]} — {why}' for k, why in excused_rows
        ]
    if stale_rows:
        md += ['', '## 등록해 뒀는데 **안 걸린** 줄 열쇠', ''] + [f'- `{k}`' for k in stale_rows]
    if lost_leaves:
        md += ['', '## 표 밖에서 사라진 글자(잎)', ''] + [
            f'- `{k}` × {v - nl.get(k, 0)}' for k, v in sorted(lost_leaves.items())][:40]

    OUT.mkdir(exist_ok=True)
    #   ★ 주소에 쿼리가 붙은 화면(`scan/rv?v=carry`)도 여기로 온다 — `?` 와 `=` 는 윈도
    #     파일 이름에 못 쓴다(실측 `OSError 22`). 안쪽 보기가 늘수록 이 길로 자주 온다.
    leaf = re.sub(r'[^0-9A-Za-z가-힣._-]+', '_', route.split('/')[-1])
    f = OUT / f'compare_{tab}_{leaf}.md'
    f.write_text('\n'.join(md) + '\n', encoding='utf-8', newline='\n')
    print(f'\n줄 {len(keys)} · 같다 {len(same)} · 다르다 {len(diff)} · 없어짐 {len(gone)} · 새로 {len(added)}')
    print(f'그림 {len(oc)} -> {len(nc)} · 사라짐 {len(lost_charts)}')
    #   ★ 린트 — 묶음 이름을 **모든 줄에** 찍으면 줄 열쇠가 뭉쳐 값이 멀쩡해도 빨개진다.
    lint = [m for s in news for m in group_label_lint(s)]
    if lint:
        print('  ⚠ 묶음 이름이 되풀이된 칸 — 그 묶음의 **첫 줄에만** 찍어야 한다')
        for m in lint[:6]:
            print(f'     {m}')
    for c in lost_charts:
        print(f'  STOP 그림이 사라졌다 — {c[:90]}')
    for c in excused:
        print(f'  (등록된 차이) {c[:70]}')
    for k, _why in excused_rows:
        print(f'  (등록된 자리) {k[0]} ‖ {k[1]}')
    for k in stale_rows:
        print(f'  ⚠ 등록해 뒀는데 안 걸린 열쇠 — {k}')
    #   ★★★ **이는 새 쪽에 있다** — 기준 순위가 안 고른 종목이 화면에 서면 빨강이다.
    for m in rank_bad:
        print(f'  STOP 기준에 없는 종목이 섰다 — {m}')
    print(f'적었다 → {f}')
    return 0 if not diff and not gone and not lost_charts and not rank_bad else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
