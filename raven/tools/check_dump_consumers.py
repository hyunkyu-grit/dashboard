# -*- coding: utf-8 -*-
"""덤프가 캐는 **상위 열쇠**를 읽는 자가 있나 — 「지었다는 착각」을 센다.

    python tools/check_dump_consumers.py          # rc 0 깨끗 · 1 소비자 0 발견 · 2 못 훑음
    python tools/check_dump_consumers.py --list   # 열쇠마다 누가 읽나

── 왜 생겼나 ──────────────────────────────────────────────────────────────────
2026-11-11, `flow_intraday.json` 에 그날 분봉 가격을 붙이다가 **`paths` 를 읽는 화면이
0개**인 것을 알았다. 그 블록은 밤마다 DB 를 두 번 더 때리고 **아무 값도 안 낸다** — 그런데
덤프는 rc 0 이고 화면도 멀쩡하다. 「조용한 낭비」이고, 더 나쁜 것은 **「장중 경로를 지었다」는
착각**이 인계문에 남는 것이다.

★ `paths` 는 **우연히** 걸렸다(가격을 붙이려다 봤다). 우연에 기대지 않으려고 자를 둔다.

── 무엇을 세나 ────────────────────────────────────────────────────────────────
`public/data/*.json` 의 **상위 열쇠**마다 그 이름을 읽는 코드가 있나.
읽는 쪽은 `lib/*.ts`·`app/**` 이고, 쓰는 쪽(`scripts/dump_*.py`)은 **빼고 센다** —
쓰는 자가 제 열쇠를 적은 것은 소비자가 아니다.

⚠ **이 자는 「쓸모없다」고 말하지 않는다.** 열쇠를 읽는 «글자»가 없다는 것만 말한다.
  그다음은 사람이 가른다 — 그림을 세우거나, 캐기를 멈추거나, 「곧 쓴다」를 여기 적거나.

⚠ **낱말 적중이다.** `d.paths` 처럼 점으로 닿는 것도, `['paths']` 도 같은 글자로 잡힌다.
  그래서 **거짓 음성**(안 걸렸는데 실은 안 읽음)은 있을 수 있고 **거짓 양성**은 드물다 —
  이 자가 빨개지면 거의 늘 진짜다. 2026-11-10 의 교훈(「낱말 적중을 「있다」로 세지 마라」)은
  **반대 방향**이라 여기서는 안전한 쪽으로 기운다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scope import require  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'apps' / 'web' / 'public' / 'data'
#   ★★★ **`apps/web-astryx` 가 빠져 있었다**(2026-11-24 수리). 덤프를 읽는 앱이 둘인데
#     이 자는 옛 앱만 훑어서, 새 앱만 읽는 열쇠를 **전부 「읽는 자가 없다」로 셌다**
#     (GLOBAL 의 정책 경로 칸이 그렇게 빨개졌다 — `macro/policy/page.tsx` 가 읽는데도).
#     거짓 양성은 사람의 시간을 먹고, 몇 건이면 다음 사람이 자를 끈다.
#   ⚠ 아래 `SELF` 를 같이 보라 — 이 주석에 열쇠 이름을 **글자로 적으면** 그 글자가
#     「읽는 자」로 세어져 제 빨강을 지운다. 그래서 여기서는 이름을 안 적는다.
#: **이 파일** — blob 에서 뺀다(위 `SELF` 주석). 제 까닭글이 제 검사를 통과시킨다.
SELF = Path(__file__).resolve()

READERS = [ROOT / 'apps' / 'web' / 'lib', ROOT / 'apps' / 'web' / 'app',
           ROOT / 'apps' / 'web' / 'components',
           ROOT / 'apps' / 'web-astryx' / 'app', ROOT / 'apps' / 'web-astryx' / 'src',
           ROOT / 'apps' / 'web-astryx' / 'lib', ROOT / 'tools']

#: 세지 않는 열쇠 — **모든 덤프의 공통 머리**다. 읽는 자가 따로 없어도 뜻이 있다.
COMMON = {'generated', 'today', 'asof', 'sources', 'absent', 'source', 'unit', 'note',
          'window', 'days', 'from', 'to', 'count', 'rows', 'counted', 'guards',
          'dataDefects', 'store', 'prev', 'recon', 'checks'}

#: **이름이 흔해 글자로는 못 가리는 열쇠.** 다른 뜻으로 쓰인 같은 글자가 「읽는다」로 세어진다.
#: ★★★ 이 칸이 생긴 까닭 — 이 자를 만들게 한 바로 그 열쇠(`flow_intraday.paths`)가 **스스로를
#:   피해 갔다.** `lib/ia.ts` 의 라우트 `path` 가 `.paths` 에 걸려 「읽는다」가 됐다. 자가 제
#:   동기를 못 잡으면 그건 자가 아니다 ⇒ 숨기지 말고 **세 번째 칸**으로 내보낸다.
#:   사람이 눈으로 가른다 — 빨갛게는 안 하되 **조용히 통과도 안 한다.**
WEAK = {'paths', 'path', 'types', 'order', 'meta', 'kind', 'label', 'value', 'items',
        'data', 'list', 'keys', 'name', 'cells', 'series', 'points', 'levels'}

#: 「약한 이름이지만 **눈으로 확인한 읽는 자리**가 있다」 — `file:line` 을 적는다.
#: ★ 글자가 아니라 사람이 센 것이므로 **코드가 움직이면 낡는다.** 낡은 줄을 믿지 않으려면
#:   여기 적힌 자리를 한 번 열어 보는 것이 이 칸을 읽는 법이다.
WEAK_READ: dict[str, str] = {
    'credit_curve.types': (
        '2026-11-11 실측 — `lib/credit.ts:780` `for (const t of d.types)` · `:834` '
        '`d.types.find((x) => x.code === code)`. 커브 갈래 목록이고 화면이 전부 돈다.'
    ),
    'news.items': (
        '2026-11-11 실측 — `lib/news.ts:309` `raw.items.filter((r) => r.relevant)` 이하 '
        '다섯 줄이 **셈의 원천**이다(골라낸 수 · 공식 · 시각 모름 · 접은 수).'
    ),
    'flow_intraday.paths': (
        '2026-11-11 실측 — `app/(shell)/flow/path/PathBoard.tsx:30-31`(상품 고르기) · '
        '`:67`(단추 줄). ★ **이 자를 만들게 한 바로 그 열쇠**이고 오늘 화면을 받았다 — '
        '`lib/ia.ts` 의 라우트 글자 `path` 에 걸려 첫 판에서 제 동기를 못 잡았던 자리다.'
    ),
    'flow_futures.series': (
        '2026-11-12 실측 — `lib/flowpanel.ts:220` `const per = fut.series[product]` 이고 '
        '그 아래가 주체 묶음을 돌며 `per[g]` 를 `flowRow()` 에 넣는다. Panel A 의 선물 줄 '
        '열둘(3선·10선 × 주체 여섯)이 **전부 이 칸에서 나온다**.'
    ),
    'flow_credit.series': (
        '2026-11-12 실측 — `lib/flowpanel.ts:256` '
        '`const values = cre.series[sector]?.[cre.investorTotal]`. 섹터 여덟 줄이 이 칸에서 '
        '나온다. ⚠ 같은 파일 `:255` 가 `sectorTotal` 줄을 **건너뛴다** — 합계를 섹터와 '
        '같이 세우면 두 번 센다(`lib/flowpanel.test.ts` 가 그 사실을 지킨다).'
    ),
    'scan_intraday.order': (
        '2026-11-23 — **읽는 화면이 없어졌다.** SCAN 의 Rule Test 탭(`scan/ta?v=intraday`)이 '
        '빠지면서 1분봉 캔들을 그리는 자리가 리포에 0 이 됐다. ⚠ **읽는 자가 아예 없지는 '
        '않다** — `guards/candle-order.test.ts` 가 덤프의 열 순서를 그대로 지키고 있고, '
        '그 자는 **화면이 아니라 덤프**를 본다(그래서 안 지웠다). ⚠ **덤프도 안 끈다** — '
        '`scripts/dump_all.py` 의 `scan_intraday` 단계(900초)는 그대로 돌고, 이제 '
        '**읽는 자가 하나도 없다**. 끄는 것은 덤프 주인의 결정이라 이 레인이 안 건드렸다.'
    ),
}

#: ★★★ **D4 가 미리 깐 원천 — 아직 화면이 없다** (2026-11-26).
#:   [OWNER 2026-11-26 D4] 「Prepare them now so the tab rebuilds can consume them;
#:   **do not change any screen in this part**」 ⇒ 새 덤프 다섯은 **설계상** 읽는 자가 0 이다.
#:   그래서 이 자가 다섯을 전부 빨갛게 세는데, 그 빨강은 「고칠 것」이 아니라 「다음 판에
#:   할 일」이다 — 섞이면 **새 빨강이 안 보인다.**
#:   ⚠ **지우는 때**: 그 탭이 그 칸을 읽기 시작하는 커밋에서 **줄째 지운다.** 지도가 한
#:     자리라 지울 곳도 한 자리다. 남아 있으면 「읽는데 안 읽는다고 적힌」 거짓이 된다.
#:   ⚠ **열쇠를 더 만들어도 자동으로 면제되지 않는다** — 이름을 여기 적어야 한다. 그래야
#:     이 다섯 덤프에 **새로** 생긴 칸도 다음 사람 눈에 걸린다.
D4_PREPARED: dict[str, str] = {
    'flow_src.meta': 'FLOW 보유 — 표 열여덟의 대사표(행수·날짜수·종목수·범위)',
    'cal_supply.series': 'CALENDAR 발행·만기 — 섹터 열둘',
    'cal_supply.realized': 'CALENDAR 발행·만기 — 실적 구간(발행·만기·순발행·잔액)',
    'cal_supply.forward': 'CALENDAR 발행·만기 — 앞날 만기(월 묶음)',
    'cal_supply.outstanding': 'CALENDAR 발행·만기 — 섹터별 마지막 실적 잔액',
}

#: 「읽는 자가 없어도 둔다」 — 까닭을 **여기 적는다**. 적지 않으면 빨갛다.
EXCUSED: dict[str, str] = {
    #   ── 2026-11-26 [OWNER C3 「make it green or add a named, dated exemption inside
    #      the check so the gate returns 0 while NEW failures still fail」] ──────────
    #   ⚠ 둘 다 **이 레인이 만든 것이 아니다** — 부모 커밋에서도 빨갰다. 둘 다 값이
    #     아니라 **계보**(덤프가 무엇을 캤나 · 제 셈의 분모)라 화면이 안 읽는 것이
    #     정상이고, 지우면 그 사실을 코드만 아는 상태가 된다.
    'flow_futures.products': (
        '2026-11-26 — **덤프가 «무엇을 캤나»를 적은 칸.** 값은 상품 목록이고(실측: 둘) '
        '화면은 같은 둘을 제 지도(`lib/flowpanel.ts`)로 들고 `series[product]` 를 읽는다 '
        '⇒ 이 칸은 「그날 실제로 받은 상품이 그 둘인가」를 **대조할 때** 여는 자리다. '
        '지우면 받은 것과 그리는 것을 댈 길이 없어진다 — 남긴다.'
    ),
    'ktb_redemption.redeemedCount': (
        '2026-11-26 — **덤프가 제 셈의 분모를 적은 칸.** 값은 갚은 종목 수(실측: 열)이고 '
        '화면은 줄을 그린다 ⇒ 「몇 종목에서 나온 표인가」를 의심할 때 읽는 자리다. '
        '`credit_curve.rangeRows3y` 와 같은 갈래이고 같은 까닭으로 남긴다.'
    ),
    #   ── 2026-11-23 에 가른 넷 [OWNER 2026-11-23 「넷을 가르고 기록」] ──────────────
    #   ⚠ 넷 다 **이 레인(TODAY·FLOW 재건)이 만든 것이 아니다** — 넷 다 `b2835a2` 의 덤프에
    #     이미 있었고 읽는 코드가 `9e177b7` ↔ 지금 한 글자도 안 다르다(실측).
    'credit_curve.rangeRows3y': (
        '2026-11-23 — **덤프가 제 셈의 «범위»를 적은 칸.** 값은 `756`(= `dump_credit_curve.py` 의 '
        '`RANGE_ROWS_3Y` 상수 — 3Y 범위 창이 몇 줄을 보나). 화면이 안 읽는 것이 정상이고, 사람이 '
        '「이 범위가 며칠이냐」를 의심할 때 파일을 열어 읽는다. ⇒ 지우면 **그 창의 크기를 코드만 '
        '아는 상태**가 된다 — 남긴다.'
    ),
    'flow_pd.exchangeGap': (
        '2026-11-23 — **깨진 날 원장이고 지금 비어 있다**(`{}`). PD 교환의 상쇄 항등식이 깨진 날만 '
        '채워지고, 덤프가 그때 제 로그에 ⚠ 를 찍는다(`dump_flow_pd.py:263-265`). ⇒ **비어 있는 것이 '
        '건강한 상태**라 화면에 세울 칸이 없다(세우면 늘 빈 카드가 선다). ⬜ 다만 차는 날에는 '
        '**로그만 알고 화면은 모른다** — 그날 사람이 봐야 하는 수이므로, 차면 그때 칸을 세운다. '
        '「비었을 때 숨고 찰 때 서는 칸」이 이 리포의 `Absent` 관용구다.'
    ),
    #   ───────────────────────────────────────────────────────────────────────────
    'momentum_sleeve.registration': (
        '2026-12-01 — **사전등록의 «증거»이고 화면 payload 가 아니다** [OWNER 2026-12-01 08:24 조건부 승인]. '
        '값은 **글자 한 줄**(`docs/REREG_sleeve_2026-11-30.md`) — 객체가 아니라 스칼라이고 **수가 0개**다 '
        '⇒ 채점된 손익이 들어갈 자리가 **원리상 없다**(오너 조건을 두 번 실측: 08:40 과 마감 때). '
        '계보는 `sleeve_inputs.registration` 과 **글자가 같다** — `dump_momentum_sleeve.py` 가 영수증에서 '
        '창 시작과 함께 가져온 그 값이다(이 파일 위 `RECEIPT_KEYS` 머리말이 그 경로를 적어 뒀다) ⇒ 같은 갈래, 같은 까닭. '
        '읽는 사람은 화면이 아니라 **감사하는 사람**이고, 지우면 「그날 어느 등록으로 돌았나」를 코드만 아는 상태가 된다. '
        '⚠ 이 경로는 **Argus 에 없다** — 가리키는 문서는 `sauron-v2/docs/` 에 산다(실측 2026-12-01). '
        '그러므로 화면에 세울 수도 없다: 상대경로가 이 리포에서 **풀리지 않는다**. 그 자체가 「payload 가 아니다」의 증거다. '
        '⚠ 그 문서 본문에도 **평가창의 채점된 손익이 없다**(읽어서 확인 — 창이 2026-11-30 에 시작해 '
        '첫 판정일이 2027-11 이고, §6.3 이 「화면·덤프·Huginn 어디서도 질의조차 안 한다」를 명시한다). '
        '지키는 자는 `apps/web/guards/sleeve.test.ts` 다.'
    ),
    'momentum_sleeve.scale': (
        '2026-11-23 — **상위 엔진이 주는 둘째 배수이고 지금 중립(1.0)이다.** 화면이 그리는 「배수」는 '
        '`mult`(실측 11.8891)이고 이것과 **다른 수**다. 1.0 이면 아무 것도 안 바꾸므로 칸을 세우지 '
        '않는다. ⚠ 그런데 1.0 을 벗어나면 **화면의 사이징이 그 배만큼 조용히 틀린다** ⇒ '
        '`guards/sleeve-scale.test.ts` 가 **1.0 인지 지킨다**. 움직이는 날 검사가 빨개지고, '
        '그때 칸을 세운다 — 「나중에」가 아니라 **자가 지키는 나중에**다.'
    ),
    #   ───────────────────────────────────────────────────────────────────────────
    'flow_daily.series': (
        '2026-11-11 — **덤프가 제 셈의 «범위»를 적은 칸**(창 250거래일 · 날짜 목록 — 비율의 '
        '분모다). 화면은 `byDate`·`cum` 을 그리고 이 칸은 그 수가 **몇 날에서 나왔나**를 '
        '들고 있다. 지우면 「250일」이 어디서 왔는지 잃는다.'
    ),
    'flow_intraday.series': (
        '2026-11-11 — **덤프가 제 셈의 «범위·문턱»을 적은 칸**(문턱 100계약 · 창 20거래일 × '
        '상품 3 · 그린 주체 10 · 쪼갠 주체 6). 화면은 주체별 수를 그리고 이 칸은 「무엇을 '
        '그리기로 했나」다. ⚠ `flow_intraday.paths`(읽음)와 **다른 칸**이다.'
    ),
    'flow_holdings.unitHead': '2026-11-13 보유 화면 재건(감사 C7)으로 메타 줄이 빠졌다 — 머리 단위는 `unit` 하나로 적는다. 덤프는 그대로 둔다(브리프가 읽을 수 있다).',
    'flow_holdings.windows': '2026-11-13 — 표의 창은 `lib/flowholdings.ts::HOLD_WINDOWS`(1D·20D·60D) 가 정한다. 덤프의 창(d5 포함)은 `rows[].chg` 의 열쇠로만 산다.',
    'flow_lending.unitHead': '2026-11-13 — 보유 화면 메타 줄이 빠지면서 안 읽는다(위 flow_holdings.unitHead 와 같은 까닭).',
    'flow_holdings.meta': (
        '2026-11-11 — **원천 표마다의 대사표**(주체 9 × 표 이름 · 행수 · 날짜수 · 코드수 · '
        '범위 · **음수 비율**). 화면이 그릴 것이 아니고 **수를 의심할 때 여는 칸**이다 — '
        '`negShare` 0.1% 같은 수는 「잔고에 음수가 있다」를 설명하는 유일한 자리다.'
    ),
    'flow_lending.meta': (
        '2026-11-11 — 〃 대차 네 항목(당일·전일 대차잔량 등 · 각 60만 행 · 2005-09-23~). '
        '★ 2026-11-10 에 내가 **빈 열 `ratio` 를 집어 「9월에 멈췄다」고 틀리게 판정**한 '
        '바로 그 자리의 답이 이 칸이다 — 지우면 그 오독을 막을 길이 없다.'
    ),
    'scan_ta.levels': (
        '2026-11-11 — **덤프가 들고 온 낱말풀이**(`any` = 부호 무관 · `positive` = 0 을 지나지 '
        '않는 계열만). `needs` 풀이와 **짝**이고 둘 다 「화면이 번역하지 않게」 덤프가 '
        '들고 온다. ⬜ 그런데 `scan/ta` 는 **계열의 요구를 아직 한 칸도 안 그린다**(종목·'
        '측정만 그린다) — 풀이가 아니라 **그릴 칸이 없는 것**이 먼저다. 가족 표를 세우면 '
        '그때 이 두 풀이가 같이 선다. 먼저 지우면 화면이 번역을 **직접 적게** 된다.'
    ),
    'credit_curve.rangeRows': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (1년 레인지를 센 행 수 252 '
        '— `range1y` 의 분모다)'
    ),
    'curve_hist.rangeRows': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (〃)'
    ),
    'econ_gmd.frequency': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (GMD 원천의 박자)'
    ),
    'econ_gmd.countriesMatched': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (이름으로 짝지은 나라 수 — 못 '
        '짝지으면 칸이 빈다)'
    ),
    'gdp.frequency': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다.'
    ),
    'gdp.minYear': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (GMD 의 연 범위 — 트리맵이 '
        '지워진 뒤에도 원천 범위는 사실이다)'
    ),
    'gdp.maxYear': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다.'
    ),
    'gdp.countriesMatched': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다.'
    ),
    'gdp.scaleToUsd': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (조달러로 옮긴 배수 — 단위가 '
        '의심될 때 보는 수)'
    ),
    'macro_econ.seriesFill': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (65칸 중 몇 칸이 찼나 — '
        '화면은 칸을 그리고 이건 그 «채움률»이다)'
    ),
    'macro_econ.seriesAbsent': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (못 채운 칸과 까닭 — '
        '`absent` 와 같은 갈래)'
    ),
    'macro_bbg.unused': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. ★ 이 칸은 **특히 지우면 안 '
        '된다** — 창고 247계열 중 «안 쓴 것»의 목록이고, 2026-11-02 에 세 세션이 「자료가 없다」를 세 번 틀리게 적은 바로 그 자리의 답이다.'
    ),
    'scan_intraday.sessionsShipped': (
        '2026-11-23 — **읽는 화면이 없어졌다**(`scan_intraday.order` 와 같은 까닭 · Rule Test '
        '탭 제거). 그 전의 사유는 「덤프가 제 셈의 범위를 적은 칸」이었고 그것도 여전히 '
        '참이지만, 이제는 **그 파일을 여는 화면 자체가 없다**는 것이 먼저다. 덤프 단계를 '
        '끌지는 덤프 주인이 정한다.'
    ),
    'flow_intraday.monoBreaks': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (단조성이 깨진 칸 수 0 — '
        '덤프가 제 대사를 적은 수)'
    ),
    'brief_intraday.asofAll': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (원천마다의 기준일 — 섞여 '
        '있으면 여기서 보인다)'
    ),
    'news.schema': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (덤프 모양 판 번호 — 바뀌면 '
        '읽는 쪽이 터진다)'
    ),
    'momentum_sleeve.marginSource': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. (증거금 규칙의 출처·관례 — '
        '수가 의심될 때 본다)'
    ),
    'momentum_sleeve.ledger': (
        '2026-11-11 — **덤프가 제 셈의 «범위·원천»을 적은 칸.** 화면이 안 읽는 것이 정상이고, 사람이 수를 의심할 때 파일을 열어 읽는다(`_` '
        '로 시작하는 열쇠와 같은 갈래). ⇒ 캐기를 멈추면 **「그 수가 어디서 몇 개로 나왔나」를 잃는다** — 지우지 않는다. ⚠ 지금 `scoredRows` '
        '가 0 이다(`absent` 에 적혀 있다 — 북이 2026-09-15 에 동결됐고 채점이 아직 안 쌓였다). 쌓이면 **그때 화면을 세운다.**'
    ),
    'flow_intraday.products': (
        '2026-11-11 — 상품 목록(3). 화면은 `paths`·`ohlc` 가 **제 안에 label 을 들고** 있어서 이 목록을 따로 안 읽는다. ⇒ '
        '지우면 두 블록이 **이름을 각자 적게** 되고 그때 갈린다 — 원장으로 남긴다.'
    ),
    'news.published': (
        '2026-11-11 — **일자별 기사 수 340일.** 진짜 내용물이고 그림이 없다. ⬜ 세울 만하다 — `news/archive` 에 막대 '
        "하나(`TimeSeries kind='bars'`)면 「요즘 적게 들어온다」가 보인다. 오늘 안 세운 까닭은 **그 화면의 질문이 「무엇이 들어왔나」이지 "
        '「얼마나 들어왔나」가 아니어서**다 — 패널을 더하면 창이 구를 수 있어 먼저 재야 한다(`tools/check_scroll.py`).'
    ),
}

#: 사전등록 **영수증** — 화면 payload 가 아니라 **증거**다. 열두 칸을 한 자리에서 편다.
#
#   ★★★ `sleeve_inputs.json` 은 그리라고 캐는 파일이 **아니다.** 슬리브 사전등록이
#     「그날 어느 등록으로 · 어떤 지문으로 · 원장이 돌았나 · 채점된 손익이 없나」를
#     **남기는** 자리이고, 읽는 사람은 화면이 아니라 **감사하는 사람**이다
#     (`docs/REREG_sleeve_2026-11-30.md` §7 「자기 기록」이 가리키는 그 파일).
#   ⚠ 그리면 **안 되는** 칸이 섞여 있다 — `ledger` 와 `noScoredPnl` 은 채점 창 **앞**의
#     무효 이력을 들고 있고, 그것을 화면에 세우면 재등록이 금지한 「이어지는 성적」이 된다.
#   ⇒ 화면이 안 읽는 것이 **정상**이고, 지우면 그 사실을 **코드만 아는 상태**가 된다.
#   ★ 예외 둘: `registration`·`windowStart` 는 **덤프가 읽는다**
#     (`dump_momentum_sleeve.py` 가 화면에 넘길 창 시작을 여기서 가져간다) — 그래도
#     이 자는 **화면**만 세므로 같이 면제한다.
RECEIPT_KEYS = (
    'registration', 'registrationLanded', 'windowStart', 'amendment', 'amendmentLanded',
    'themesAsOf', 'ratesAsOf', 'neerAsOf', 'fingerprints', 'ledger', 'ledgerRun',
    'pit', 'noScoredPnl',
)
for _rk in RECEIPT_KEYS:
    _key = f'sleeve_inputs.{_rk}'
    assert _key not in EXCUSED, _key
    EXCUSED[_key] = (
        '2026-11-30 S2 — **사전등록 영수증이지 화면 payload 가 아니다.** 슬리브 재등록이 '
        '「어느 등록 · 어떤 지문 · 원장이 돌았나 · 채점된 손익이 없나」를 남기는 자리이고 '
        '읽는 사람은 **감사하는 사람**이다(`docs/REREG_sleeve_2026-11-30.md` §7). '
        '⚠ `ledger`·`noScoredPnl` 은 채점 창 **앞**의 무효 이력이라 **화면에 세우면 안 된다** — '
        '재등록이 금지한 「이어지는 성적」이 된다. '
        '⇒ 화면이 붙을 칸이 아니므로 이 면제는 **안 없어진다.** 영수증이 사라지는 날 같이 지운다.'
    )

#   ★ 위 지도를 `EXCUSED` 로 펼친다. 까닭글이 **어느 탭이 읽을 것인가**를 들고 있어서,
#     면제를 읽는 사람이 「그럼 누가 쓰나」를 바로 안다. 손으로 열두 줄을 적지 않는 까닭은
#     화면이 붙는 날 **지울 자리를 하나로** 두려는 것이다(흩어 놓으면 하나는 반드시 남는다).
for _k, _tab in D4_PREPARED.items():
    assert _k not in EXCUSED, _k
    EXCUSED[_k] = (f'2026-11-26 D4 — **미리 깐 원천, 화면은 다음 판.** 쓸 자리: {_tab}. '
                   '[OWNER D4] 「prepare them now … do not change any screen in this part」. '
                   '⚠ 그 탭이 이 칸을 읽는 커밋에서 `D4_PREPARED` 의 이 줄을 **지워라.**')


def keys_of(path: Path) -> list[str]:
    try:
        d = json.loads(path.read_text(encoding='utf-8'))
    except Exception:  # noqa: BLE001
        return []
    return [k for k in d] if isinstance(d, dict) else []


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--list', action='store_true')
    a = ap.parse_args(argv)

    dumps = sorted(DATA.glob('*.json'))
    require(len(dumps), '덤프 파일')

    blob = []
    for d in READERS:
        if not d.exists():
            continue
        for f in list(d.rglob('*.ts')) + list(d.rglob('*.tsx')) + list(d.rglob('*.py')):
            if '.test.' in f.name or 'node_modules' in str(f):
                continue
            #   ★★★ **자가 자기 자신을 읽으면 제 빨강을 지운다**(2026-11-24 발견).
            #     `tools/` 가 독자 목록에 있어서, 아래 `EXCUSED` 의 까닭글과 이 파일의
            #     주석에 적힌 **열쇠 이름 글자**가 「읽는 자」로 세어졌다 — 즉 **까닭을
            #     적는 행위 자체가 그 열쇠를 초록으로 만들었다.** 「어디서 읽나」를
            #     물어야 하는 자가 「어디서 이름이 적혔나」를 세고 있었던 것이다.
            #     ⇒ **이 파일은 blob 에서 뺀다.** 리포의 다른 자들도 같은 병을 앓을 수
            #       있다(「금지어를 설명한 글이 금지어로 잡힌다」의 뒤집힌 꼴).
            if f.resolve() == SELF:
                continue
            try:
                blob.append(f.read_text(encoding='utf-8', errors='replace'))
            except OSError:
                pass
    text = '\n'.join(blob)
    require(len(text), '읽는 쪽 소스')

    orphan: list[tuple[str, str]] = []
    weak: list[str] = []
    seen = 0
    for p in dumps:
        for k in keys_of(p):
            #   `_` 로 시작하는 열쇠는 **덤프가 스스로에게 적은 글**이다(`_왜`·`_trap`) —
            #   읽는 자가 없는 것이 정상이고, 사람이 파일을 열 때 읽는다.
            if k in COMMON or k.startswith('_') or not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', k):
                continue
            seen += 1
            if k in WEAK:
                weak.append(f'{p.stem}.{k}')
                continue
            #   읽는 모양 **둘**:
            #     ① `d.k` · `d['k']`
            #     ② **구조분해** `const { a, k, b } = d` — ★ 첫 판이 이걸 못 봤다(2026-11-11).
            #        `scan/sleeve` 가 `const { registry, legs, signals, perf, unit } = d` 로
            #        읽는데 `momentum_sleeve.perf` 가 **고아로 세어졌다.** 거짓 양성은 사람의
            #        시간을 먹고, 몇 건이면 다음 사람이 자를 끈다.
            #   ⚠ 첫 판은 끝을 `[\'"\]\b]` 로 적었는데 **문자클래스 안의 `\b` 는 백스페이스**다
            #     — `d.families.map(…)` 처럼 뒤에 점이 오면 안 걸려서 **144/203 이 거짓 양성**이
            #     됐다. 끝은 「낱말이 거기서 끝난다」이지 특정 글자가 아니다.
            kk = re.escape(k)
            hit = (re.search(r'(?:\.|\[\s*[\'"])' + kk + r'(?![A-Za-z0-9_])', text)
                   or re.search(r'\{[^{}\n]*\b' + kk + r'\b[^{}\n]*\}\s*=', text))
            if a.list:
                print(f"  {'읽음' if hit else '⛔ 0 '}  {p.stem}.{k}")
            if not hit:
                orphan.append((f'{p.stem}.{k}', EXCUSED.get(f'{p.stem}.{k}', '')))
    require(seen, '셀 열쇠')

    #   ── ratchet ────────────────────────────────────────────────────────────
    #   오늘 41건을 한 번에 가를 수는 없다(그림을 세울지 캐기를 멈출지는 **값을 재고** 정할
    #   일이다). 이 리포의 관용구대로 **지금을 굳히고 새로 생기는 것만 막는다** —
    #   `calc-import-allowance` 와 같은 모양이고, 목록은 **줄기만 한다**.
    base_path = ROOT / 'tools' / 'dump-consumer-allowance.json'
    base: dict = json.loads(base_path.read_text(encoding='utf-8')) if base_path.exists() else {}
    known = set(base.get('orphans', []))
    fresh = [k for k, why in orphan if not why and k not in known]
    #   ★ 약한 이름도 **닫아야 한다.** 「못 가름」은 판정이 아니라 보류이고, 보류를
    #     목록으로 들고 다니면 다음 사람은 매번 눈으로 다시 가른다(= 아무도 안 가른다).
    #     ⇒ 읽는 자리(WEAK_READ)든 까닭(EXCUSED)이든 **적히지 않은 것은 빨갛다.**
    undeclared = [k for k in weak if k not in EXCUSED and k not in WEAK_READ]
    fresh += [k for k in undeclared if k not in known]
    gone = sorted(known - {k for k, _ in orphan})

    bad = [(k, '') for k in fresh]
    print(f'\n덤프 {len(dumps)} · 센 열쇠 {seen} · 읽는 자 없는 열쇠 {len(orphan)}'
          f' (까닭 적힌 것 {len(orphan) - len(bad)}) · 못 가름 {len(weak)}')
    for k, why in orphan:
        print(f'  {"⛔" if not why else "·  "} {k}' + (f'\n       {why}' if why else ''))
    if weak:
        print(f'\n이름이 흔해 글자로는 못 가리는 열쇠 {len(weak)}'
              f' — **눈으로 갈라 적은 것 {len(weak) - len(undeclared)}**:')
        for k in weak:
            if k in WEAK_READ:
                print(f'  읽음  {k}\n       {WEAK_READ[k]}')
            elif k in EXCUSED:
                print(f'  ·     {k}\n       {EXCUSED[k]}')
            else:
                print(f'  ⛔    {k}  — 읽는 자리도 까닭도 안 적혔다')
    if gone:
        print('\n⛔ 원장이 실제보다 **느슨하다** — 아래가 읽히게 됐거나 사라졌다.'
              ' `dump-consumer-allowance.json` 에서 지워라(목록은 줄기만 한다):')
        for k in gone:
            print(f'  ·  {k}')
        return 1
    if bad:
        print('\n⛔ **새로** 캐는데 읽는 자가 없다. 그림을 세우거나, 캐기를 멈추거나,'
              ' `EXCUSED` 에 까닭을 적어라:')
        for k, _ in bad:
            print(f'  ⛔ {k}')
        return 1
    print(f'\n✓ 새로 생긴 고아 0 — 원장의 {len(known)}건은 그대로다(줄여야 할 빚)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
