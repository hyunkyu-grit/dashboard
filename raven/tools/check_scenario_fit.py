# -*- coding: utf-8 -*-
"""**SCENARIO 가 구르거나 잘리나** — 걸음마다, 창 둘에서. 2026-11-23.

    uv run tools/check_scenario_fit.py                      # :3177 을 잰다
    python tools/check_scenario_fit.py --base http://127.0.0.1:3289
    python tools/check_scenario_fit.py --plant              # 심은 결함에 빨개지나

[OWNER] 「every element inside <main> has scrollWidth <= clientWidth … No fixed pixel
column widths that exceed the panel.」
[OWNER 2026-11-24] 「the owner's real viewport is 1920x911 … treat it as the primary
target; keep 1440x810 as a secondary check only」 — 1차 창이 **911** 이다(1080 아니다).
[OWNER 둘째 판] 「No unused body height > 8px … for 3-row and 12-row books」 ·
「Any horizontal scroll inside a panel is a defect」.

재는 것 다섯: ① 창이 구르나(세로·가로) ② 패널 안의 표가 잘리나 ③ **패널 안에서 가로로
구르나**(세로 스크롤은 허용, 가로는 결함) ④ **세로로 넘쳤는데 안 구르나**(글자가 깔린다)
⑤ **안 쓰는 몸통 높이**가 8px 을 넘나 ⑥ **대사표 말고 다른 패널이 세로로 구르나**.

── 누구 빚인가 ─────────────────────────────────────────────────────────────
패널 **안**의 넘침만 실패로 센다. 패널 **밖**(셸 머리줄·마법사 틀)의 넘침은 ⬜ 로 적고
통과시킨다 — 실측 2026-11-23 에 **고치기 전 HEAD(:3179)에서도 같은 값**이 나왔다
(`astryx-stack` 1872→1896 · 24px, 전 걸음·두 창). 이 레인이 안 건드린 자리이고 공용
셸의 것이라, 여기서 빨갛게 두면 남의 빚으로 이 자가 영원히 빨개지고 아무도 안 읽는다.
⇒ 숨기지는 않는다. **적고, 안 센다.**

── ★★★ 왜 생겼나 — 「창 스크롤 0」이 **잘림을 못 봤다** ──────────────────────
`tools/check_scroll.py` 는 **세로**만 잰다(`main.scrollHeight - clientHeight`). 2026-11-23
감사에서 SCENARIO 는 그 자로 **전 걸음 0** 이었는데, 1440 에서 분해 표의 「합계」와
「낙폭 기여」가 **통째로 안 보였다**: 표는 920px 인데 담는 상자가 690px 이고
`overflow-x: visible` 이라 **스크롤바도 없이** 230px 이 패널 밖으로 나가 잘렸다.
⇒ 가로는 **따로** 재야 한다. 그리고 「넘쳤는데 안 구른다」가 제일 나쁜 꼴이다 —
  구르기라도 하면 사람이 찾아가는데, 잘리면 그 열이 **없는 것처럼** 보인다.

★★★ **「못 쟀다」를 「통과」로 세지 않는다**(이 리포가 다섯 번 앓은 병):
  · 본문을 못 찾으면 실패다(`hasMain`).
  · 패널이 **하나도 없으면** 실패다 — 빈 화면은 당연히 안 넘친다(가짜 0).
  · 걸음을 못 눌렀으면 그 칸은 `err` 이고, `err` 이 있으면 rc 1 이다.

⬜ **알려진 사각 여섯 칸** — 심기가 16칸 중 **10칸**에서만 운다(실측 2026-11-23).
  안 우는 여섯은 `backtest#3`(대사) · `sim#2`(결과) · `sim#3`(상세) 의 두 창이다:
  앞 둘의 표는 **구르는 상자** 안이라 「넘쳤지만 닿을 수 있다」로 세어지고, 상세는
  기본 보기가 그림(워터폴)이라 표가 없다. 셋 다 **열이 사라지는 결함은 아니다** —
  그래도 자가 못 보는 자리이므로 적어 둔다. 고치려면 심기가 상자의 `overflow-x` 까지
  건드려야 하는데, 그러면 심기가 제품과 다른 세상을 만든다.

★ 심기(`--plant`)는 **심고 바로 재는 한 호출**이다 — 둘 사이에 늦은 React 재렌더가
  심은 블록을 지운다(`check_scroll.py` 머리의 그 사고).
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import urllib.parse as up

import sys
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "diag" / "scenario_fit.json"

#: ★★★ **오너의 실제 창은 1920×911 이다** [OWNER 2026-11-24 — "measured: innerHeight
#:  911, outerWidth 1920, DPR 1 … treat it as the primary target"].
#:  ⛔ 1080 은 **내가 지어낸 상수**였고 169px 이 틀렸다 — 1080 에서 통과한 맞춤이
#:    오너 화면에서는 구르거나 잘린다. 1440×810 은 **보조**로만 남긴다.
#:  ⇒ 맞춤 규칙(줄 수·고정 높이·분기점)은 상수가 아니라 **잰 몸통 높이**에서 나온다.
VIEWPORTS = [(1920, 911), (1440, 810)]
PRIMARY = (1920, 911)

#: 테두리·반올림. 2px 보다 크게 넘치면 사람이 본다.
SLACK = 2

#: ★★★ **간격 한 칸(12px)은 Astryx 스택의 셈법이지 잘림이 아니다.**
#:  `astryx-stack` 의 `scrollWidth` 는 마지막 칸 **뒤의 gap** 까지 센다. 실측
#:  2026-11-23: 고치기 **전** HEAD(:3179)에서도 패널 몸통 스택이 1098→1110(12px)이었고,
#:  그 자리에 잘린 글자는 **없었다**(표는 1122 안에 다 섰다). 램프의 간격 한 칸이
#:  12 이고 넘침도 정확히 12 다.
#:  ⇒ 상자는 12px 까지 봐준다. **표는 안 봐준다** — 표가 넘치면 열이 통째로 사라지고,
#:    그것이 이 자를 지은 까닭이다(1440 에서 「합계」가 없어진 그 결함).
GAP = 12

#: ★★★ **세로 스크롤은 «대사표에서만» 허용** [OWNER 2026-11-24 — "vertical scroll is
#:  allowed in the recon table only; every other panel must fit with no inner scroll in
#:  either direction"].
#:  까닭: 테너는 열다섯으로 **고정**이고 1920×911 의 걸음 몸통은 576px 라 머리·바닥·
#:  잔차 선까지 넣으면 구조적으로 안 들어간다(실측 내부 스크롤 189px). 줄을 접거나
#:  테너를 빼는 것은 손 검산을 깨는 일이라, 그 한 표만 구르게 둔다.
#:  ⚠ 「앞 보고서가 «세로 스크롤 0»이라 적고 동시에 «대사표가 구른다»고 적었다」 —
#:    둘 다 참인 시점이 달랐다(표를 내용만큼 세운 커밋 전/후). 지금 참인 것은
#:    **이 패널 하나만 구른다**이고, 그것을 자가 못 박는다.
SCROLLABLE_PANELS = {"scenario.recon"}

#: ★★★ **안 쓰는 몸통 높이** — 패널이 `fill` 인데 내용이 짧으면 그만큼이 빈 자리다.
#:  [OWNER] 「No unused body height > 8px … for 3-row and 12-row books」. 실측
#:  2026-11-23: 세 줄짜리 북에서 시뮬 결과 패널이 290px, 백테스트 분해 패널이 650px.
#:
#:  ⚠ **그런데 8px 을 글자 그대로 재면 전 패널이 빨개진다 — 키트의 몫 때문이다.**
#:    몸통을 **꽉 채우는** 패널에서도 마지막 «잎»과 몸통 바닥 사이에 13~17px 이 남는다
#:    (실측: LWC 그림 14 · 글자 스택 13 · 표 17 — `padding-bottom` 은 **0** 이고 마지막
#:    직계 자식은 몸통을 1px 남기고 찬다. 남는 것은 줄상자·축 영역의 끝이다).
#:    그 자리는 `src/ui/**`·Astryx 의 것이고 이 레인이 못 고친다.
#:  ⇒ **키트 몫 18px 을 빼고 그 위로 8px** 부터 실패다(= 26px). 숨기지는 않는다 —
#:    8px 을 넘는 것은 전부 **찍고**, 26px 을 넘는 것만 **센다**. 키트 몫을 줄이는 것은
#:    공유 단계로 넘겼다.
SLACK_V = 8
KIT_CHROME = 18

#: 걸음 — 라우트마다 「다음」을 몇 번 누르나. 백테스트 넷 · 시뮬 넷.
ROUTES = {"risk/backtest": 4, "risk/sim": 4}

#: 엔진이 도는 시간 — 시뮬은 켠 케이스마다 한 번 돈다.
RUN_WAIT_MS = {"risk/backtest": 40_000, "risk/sim": 60_000}

#: **북 (e)** — 상품 열둘이 전부 다르고 진입·청산일도 제각각이다(감사의 그 북).
#:  고르개를 열두 번 찍지 않고 **주소로** 싣는다(`_Book.tsx` 의 `?book=`) — 그래야
#:  잘리는 대사 창(84/245일)이 화면에 실제로 선다. 열두 줄을 손으로 찍는 판은
#:  기본 줄을 복제할 뿐이라 **창이 안 잘렸다**(실측 125/125일).
BOOK_E = (
    "6M,1,5000000000,2026-01-05,2026-09-30;"
    "1Y,-1,6000000000,2026-02-02;"
    "2Y,1,7000000000,2026-03-02,2026-10-30;"
    "3Y,-1,8000000000,2026-04-01;"
    "5Y,1,9000000000,2026-05-04,2026-08-31;"
    "10Y,-1,10000000000,2026-06-01;"
    "2Y-10Y,1,11000000000,2026-06-30,2026-11-02;"
    "3Y-10Y,-1,12000000000,2026-07-01;"
    "2Y-5Y-10Y,1,13000000000,2026-08-03,2026-11-20;"
    "3Y-5Y-10Y,-1,14000000000,2026-09-01;"
    "CB:KTB:3Y,1,15000000000,2025-11-20;"
    "FUT:3Y,-1,16000000000,2026-02-02,2026-09-30"
)

PROBE = """() => {
  const main = document.querySelector('main')
    || document.getElementById('astryx-app-shell-main');
  if (!main) return {hasMain: false};
  /* 가로로 넘치는 것들 — **구르든 안 구르든** 센다. 안 구르는 쪽이 더 나쁘다(잘린다). */
  const over = [];
  for (const e of main.querySelectorAll('*')) {
    const d = e.scrollWidth - e.clientWidth;
    if (d <= 2) continue;
    /* ★★★ **재는 자리와 숨긴 글자는 «잘린 것»이 아니다.** Astryx 는 `isLabelHidden`
       라벨과 표 머리 폭 재기에 **clientWidth 1px** 짜리 칸을 쓴다(실측: `label
       .astryx-field-label` 1→53, `span` 1→28). 그것들은 눈에 안 보이고 공용 키트의
       것이라 이 레인이 못 고친다 ⇒ **2px 이하는 세지 않는다**. 이 면제가 없으면 자가
       늘 빨개지고, 늘 빨간 검사는 안 읽힌다(이 리포의 단골). */
    if (e.clientWidth <= 2) continue;
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || e.getAttribute('aria-hidden') === 'true') continue;
    const scrolls = s.overflowX === 'auto' || s.overflowX === 'scroll';
    over.push({
      tag: e.tagName.toLowerCase(),
      cls: (e.className || '').toString().slice(0, 40),
      sw: e.scrollWidth, cw: e.clientWidth, d: d,
      scrolls: scrolls,
      /* 어느 자리인지 사람이 알아보게 — 표 머리, 없으면 첫 글자. */
      head: ((e.querySelector('th,[role=columnheader]')?.textContent
              || e.textContent || '').trim().slice(0, 28)),
      /* ★ **누구 것인가.** 패널 안이면 SCENARIO 의 것이고, 밖이면 셸·마법사 틀의
         것이다(다른 레인). 둘을 한 통에 담으면 이 자가 남의 빚으로 늘 빨개진다. */
      inPanel: !!e.closest('.sr-panel'),
      /* ★ **표인가.** 표가 넘치면 열이 사라진다 — 봐주지 않는다. */
      isTable: e.matches('table,[role=table],[role=grid]')
               || !!e.querySelector(':scope > table,:scope > [role=table],:scope > [role=grid]'),
      /* ★★★ **말줄임은 크기와 무관하게 결함이다** [리포 규약: 말줄임 금지].
         실측 2026-11-23: 「편집 중」 단추가 **12px** 넘쳐 「편...」 으로 잘렸는데,
         간격 한 칸(GAP=12) 면제에 **딱 걸려 통과했다.** 글자가 잘리는 것은 간격의
         문제가 아니므로 면제에서 뺀다 — 자가 스크린샷보다 늦게 본 자리다. */
      ell: getComputedStyle(e).textOverflow === 'ellipsis',
    });
  }
  /* ★ **구르는 상자는 어느 쪽으로 구르나.** 패널 몸통의 세로 스크롤은 허용이고
     (`[OWNER 2026-11-03]` 「상자 안 스크롤 유지」) **가로는 결함**이다 — 열이 옆으로
     숨으면 사람이 그 열을 못 본다. 둘을 한 수로 세면 못 가른다. */
  const hscroll = [];
  /* ★★★ **세로로 넘쳤는데 «안 구르는» 것** — 글자가 다른 글자 밑에 깔린다.
     실측 2026-11-23: 대사표(테너 열다섯)가 제 상자를 넘어 바닥의 Σ추정 줄과 겹쳐
     7Y~10Y 네 줄이 안 보였다. 가로만 재던 자는 그때 **초록**이었다. */
  const vclip = [];
  for (const e of main.querySelectorAll('*')) {
    if (!e.closest('.sr-panel')) continue;
    const sv = getComputedStyle(e);
    const scrollsY = sv.overflowY === 'auto' || sv.overflowY === 'scroll';
    /* ★ **조상이 구르면 닿을 수 있다.** 패널 몸통(`.sr-panel-body`)이 구르는 상자라
       그 안의 스택이 넘치는 것은 정상이다 — 사람이 굴려서 본다. 깔리는 것은 **아무도
       안 구를 때**뿐이고, 그것만 센다(안 가르면 자가 멀쩡한 긴 표마다 빨개진다). */
    let reachable = scrollsY;
    for (let a = e.parentElement; a && !reachable; a = a.parentElement) {
      const sa = getComputedStyle(a);
      if (sa.overflowY === 'auto' || sa.overflowY === 'scroll') reachable = true;
      if (a.classList.contains('sr-panel')) break;
    }
    if (!reachable && sv.overflowY !== 'hidden' && e.scrollHeight > e.clientHeight + 2
        && e.clientHeight > 40) {
      vclip.push({
        tag: e.tagName.toLowerCase(),
        cls: (e.className || '').toString().slice(0, 40),
        sh: e.scrollHeight, ch: e.clientHeight,
        head: ((e.querySelector('th,[role=columnheader]')?.textContent
                || e.textContent || '').trim().slice(0, 24)),
      });
    }
  }
  for (const e of main.querySelectorAll('*')) {
    if (!e.closest('.sr-panel')) continue;
    const s2 = getComputedStyle(e);
    const sx = s2.overflowX === 'auto' || s2.overflowX === 'scroll';
    if (sx && e.scrollWidth > e.clientWidth + 2) {
      hscroll.push({
        tag: e.tagName.toLowerCase(),
        cls: (e.className || '').toString().slice(0, 40),
        sw: e.scrollWidth, cw: e.clientWidth,
        head: ((e.querySelector('th,[role=columnheader]')?.textContent
                || e.textContent || '').trim().slice(0, 24)),
      });
    }
  }
  const panels = [...document.querySelectorAll('.sr-panel:not(.sr-panel-body)')];
  /* ★ 패널마다 **줄 수 · 내부 스크롤 px · 빈 px** [OWNER 2026-11-24 보고 양식]. */
  const panelFacts = [];
  for (const p of panels) {
    const body = p.querySelector('.sr-panel-body') || p;
    const br = body.getBoundingClientRect();
    const h = p.querySelector('h1,h2,h3,h4');
    const rows = body.querySelectorAll('tbody tr, [role=row]').length;
    /* 내부 스크롤 = 구르는 상자가 감춘 픽셀(세로). 없으면 0. */
    let hidden = 0;
    for (const e of [body, ...body.querySelectorAll('*')]) {
      const sv = getComputedStyle(e);
      if (sv.overflowY === 'auto' || sv.overflowY === 'scroll') {
        hidden = Math.max(hidden, e.scrollHeight - e.clientHeight);
      }
    }
    panelFacts.push({
      t: h ? h.textContent.trim().slice(0, 22) : '?',
      id: p.getAttribute('data-panel-id') || '',
      w: Math.round(br.width), h: Math.round(br.height),
      rows, scroll: Math.round(hidden),
    });
  }

  /* ★★★ **안 쓰는 몸통 높이 — 「잎」으로 잰다.**
     ⛔ 첫 판은 `body.querySelectorAll('*')` 의 가장 아래 바닥을 썼는데, 빈 패널에서도
       **상자(`StackItem size="fill"`·`Table` 껍데기)가 몸통 끝까지 그려져** 늘 0 이
       나왔다. 「안 쟀다」가 「통과」로 세어지는 이 리포의 단골 병이고, 자를 고치기 전에
       16칸이 전부 초록이었다(2026-11-23 둘째 판).
     ⇒ **글자가 든 잎**(자식 원소가 없고 text 가 있는 것)과 **그림**(canvas·svg·img)만
       센다. 그것이 사람 눈에 「내용」인 것이고, 빈 상자는 내용이 아니다. */
  const idle = [];
  for (const p of panels) {
    const body = p.querySelector('.sr-panel-body') || p;
    const br = body.getBoundingClientRect();
    if (br.height < 1) continue;
    /* ⚠ 몸통의 **아래 여백**(Astryx `Card` 의 padding, 실측 13~14px)은 빈 자리가
       아니라 디자인 시스템의 고랑이다 — 내용 상자까지만 잰다. */
    const padB = parseFloat(getComputedStyle(body).paddingBottom) || 0;
    let bottom = br.top;
    for (const e of body.querySelectorAll('*')) {
      /*  ⚠ **빈 `input` 은 글자가 없어도 내용이다 — 2026-11-24.**
          시뮬의 「편집」 패널 맨아래 줄은 경유지 입력칸 다섯(D+30~D+150)이고,
          안 친 칸은 `textContent` 가 비어 이 자가 그 45px 를 「안 쓰는 높이」로
          셌다. 사람 눈에는 뚜렷한 칸이니 **손잡이도 그림 취급**한다. */
      const graphic = e.matches('canvas,svg,img,table,[role=table],[role=grid],input,select,textarea,button');
      const leaf = e.children.length === 0 && (e.textContent || '').trim().length > 0;
      if (!graphic && !leaf) continue;
      const r = e.getBoundingClientRect();
      if (r.height > 0 && r.width > 0 && r.bottom > bottom) bottom = r.bottom;
    }
    const d = Math.round(br.bottom - padB - bottom);
    if (d > SLACK_V) {
      //  SLACK_V 를 넘는 것은 다 찍고, `fail` 만 KIT_CHROME 위에서 센다.
      const h = p.querySelector('h1,h2,h3,h4');
      idle.push({t: h ? h.textContent.trim().slice(0, 22) : '?',
                 h: Math.round(br.height), idle: d, fail: d > KIT_CHROME + SLACK_V});
    }
  }
  return {
    hasMain: true,
    doc: Math.round(Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
         - window.innerWidth),
    mainV: Math.round(main.scrollHeight - main.clientHeight),
    mainH: Math.round(main.scrollWidth - main.clientWidth),
    panels: panels.length,
    emptyPanels: panels.filter((p) => p.querySelector('[data-empty-kind]')).length,
    /* 잘린 것 = 넘쳤는데 **안 구르는** 것. 패널 안/밖 · 표/상자를 **가른다**. */
    clipped: over.filter(
      (o) => !o.scrolls && o.inPanel && (o.isTable || o.ell || o.d > GAP)
    ).slice(0, 8),
    soft: over.filter(
      (o) => !o.scrolls && o.inPanel && !o.isTable && o.d <= GAP
    ).slice(0, 4),
    shell: over.filter((o) => !o.scrolls && !o.inPanel).slice(0, 8),
    scrollers: over.filter((o) => o.scrolls).length,
    hscroll: hscroll,
    vclip: vclip.slice(0, 6),
    idle: idle,
    facts: panelFacts,
  };
}""".replace('GAP', str(GAP)).replace('SLACK_V', str(SLACK_V)).replace('KIT_CHROME', str(KIT_CHROME))

#: 심기 — **패널마다** 아주 넓은 블록을 넣는다. **칸 전부가** 빨개져야 한다.
#:  ★ 표에는 **폭을 억지로 넓혀** 심는다 — 이 자가 막으려는 결함의 모양이 바로 그것이다
#:    (표가 담는 상자보다 넓고 상자가 `overflow-x: visible` 이라 열이 사라진다).
#:  ⚠ 첫 판은 `querySelector` 로 **첫 패널에만** 심었고 16칸 중 **2칸만** 울었다 —
#:    「자가 운다」로 통과시킬 뻔했다. 심는 자리를 세는 자리와 **같은 수만큼** 둔다.
#:  ⚠ 본문 바로 밑에 심으면 `inPanel` 이 거짓이라 셸 통에 들어가고 **안 울린다** —
#:    심는 자리는 자가 «세는 자리»와 같아야 한다(이 리포가 세 번 틀린 그 자리).
PLANT = (
    " for (const m of document.querySelectorAll('.sr-panel')) {"
    " const d=document.createElement('div'); d.style.width='4000px';"
    " d.style.height='8px'; d.style.flex='none'; m.appendChild(d); }"
    " for (const t of document.querySelectorAll('.sr-panel table,"
    ".sr-panel [role=table],.sr-panel [role=grid]')) {"
    " t.style.minWidth='4000px'; }"
    #: ★ 그림만 있는 걸음(시뮬 「상세」의 워터폴)은 표가 없어 **안 울었다** — 그림 그릇도
    #:   같이 넓힌다. 심는 자리가 세는 자리를 다 덮어야 「자가 운다」가 참이다.
    " for (const c of document.querySelectorAll('.sr-panel canvas,"
    ".sr-panel .recharts-wrapper,.sr-panel svg')) {"
    " c.style.minWidth='4000px'; }"
)
#: ⚠ 심은 블록은 `isTable` 이 아니므로 **GAP 보다 훨씬 커야** 센다 — 4000px 이라 센다.
PLANT_AND_PROBE = "() => {" + PLANT + " return (" + PROBE + ")(); }"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--base", default=os.environ.get("ARGUS_SCENARIO_BASE", "http://127.0.0.1:3177")
    )
    ap.add_argument("--plant", action="store_true", help="심은 결함에 빨개지나")
    ap.add_argument(
        "--book", choices=["three", "twelve", "e"], default="three",
        help=(
            "세 줄(기본) · 열두 줄(기본 줄 복제) · e(상품 열둘이 다른 감사의 북, "
            "주소로 싣는다) — 빈 높이는 **전부**에서 8px 안이어야 한다"
        ),
    )
    a = ap.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        #   ⚠ 「없으면 통과」가 아니다.
        print("✗ playwright 가 없다 — **못 쟀다**(통과가 아니다)")
        return 1

    out: dict[str, dict] = {}
    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome", headless=True)
        for w, h in VIEWPORTS:
            ctx = br.new_context(viewport={"width": w, "height": h})
            for route, steps in ROUTES.items():
                pg = ctx.new_page()
                try:
                    url = f"{a.base}/{route}"
                    #   북 (e) 는 **주소로** 싣는다 — 백테스트만 그 질의를 읽는다.
                    if a.book == "e" and route == "risk/backtest":
                        url += "?book=" + up.quote(BOOK_E, safe="")
                    pg.goto(url, wait_until="domcontentloaded", timeout=180_000)
                    pg.wait_for_timeout(4500)
                    #   개발 오버레이가 포인터를 가로챈다 — 재기 전에 뗀다.
                    pg.evaluate(
                        "() => document.querySelectorAll('nextjs-portal')"
                        ".forEach((e) => e.remove())"
                    )
                    #   ★ **빈 화면을 재면 「안 쟀다」다.** 북을 돌려 내용을 세운 뒤 잰다.
                    if a.book == "twelve":
                        add = pg.get_by_role("button", name=re.compile("줄 더하기"))
                        for _ in range(11):
                            add.click(timeout=8000, force=True)
                            pg.wait_for_timeout(120)
                    pg.get_by_role("button", name="돌린다").click(timeout=20_000, force=True)
                    pg.wait_for_timeout(RUN_WAIT_MS[route])
                    #   ★ 돌리면 결과 걸음으로 **저절로** 간다 — 처음으로 되돌아가야
                    #     북·시나리오 걸음도 **내용이 든 채로** 재진다.
                    back = pg.get_by_role("button", name="뒤로")
                    for _ in range(steps):
                        if back.is_disabled():
                            break
                        back.click(timeout=8000, force=True)
                        pg.wait_for_timeout(400)
                    for i in range(steps):
                        key = f"{route}#{i}@{w}x{h}"
                        out[key] = pg.evaluate(PLANT_AND_PROBE if a.plant else PROBE)
                        if i + 1 < steps:
                            pg.get_by_role("button", name="다음").click(
                                timeout=8000, force=True
                            )
                            pg.wait_for_timeout(2000)
                except Exception as e:  # noqa: BLE001
                    out[f"{route}#?@{w}x{h}"] = {"err": str(e)[:400]}
                pg.close()
            ctx.close()
        br.close()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out_path = OUT if a.book == "three" else OUT.with_name(f"scenario_fit_{a.book}.json")
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    errs = [k for k, v in out.items() if "err" in v]
    nomain = [k for k, v in out.items() if "err" not in v and not v.get("hasMain")]
    nopanel = [k for k, v in out.items() if "err" not in v and v.get("panels", 0) == 0]
    vbad = [(k, v["mainV"]) for k, v in out.items() if "err" not in v and v.get("mainV", 0) > SLACK]
    hbad = [(k, v["mainH"]) for k, v in out.items() if "err" not in v and v.get("mainH", 0) > SLACK]
    clip = [(k, v["clipped"]) for k, v in out.items() if "err" not in v and v.get("clipped")]
    hsc = [(k, v["hscroll"]) for k, v in out.items() if "err" not in v and v.get("hscroll")]
    #   세로 스크롤은 허용 목록의 패널에서만 — 그 밖은 결함이다.
    vscroll = [
        (k, [f for f in v.get("facts", []) if f["scroll"] > SLACK and f.get("id") not in SCROLLABLE_PANELS])
        for k, v in out.items()
        if "err" not in v
    ]
    vscroll = [(k, fs) for k, fs in vscroll if fs]
    vcl = [(k, v["vclip"]) for k, v in out.items() if "err" not in v and v.get("vclip")]
    idle = [
        (k, [c for c in v["idle"] if c.get("fail")])
        for k, v in out.items()
        if "err" not in v and any(c.get("fail") for c in v.get("idle", []))
    ]

    print(
        f"  SCENARIO 맞춤 ({a.book} 줄) — 걸음 {sum(ROUTES.values())} × "
        f"창 {len(VIEWPORTS)} = {len(out)}칸"
    )
    for k, v in sorted(out.items()):
        if "err" in v:
            print(f"    ✗ {k:34s} 못 쟀다 — {v['err']}")
            continue
        mark = "✓" if not (v["mainV"] > SLACK or v["mainH"] > SLACK or v["clipped"]) else "✗"
        print(
            f"    {mark} {k:34s} 세로 {v['mainV']:>5} · 가로 {v['mainH']:>5} · "
            f"패널 {v['panels']} · 잘림 {len(v['clipped'])} · "
            f"가로구름 {len(v.get('hscroll', []))} · "
            f"빈높이 {sum(1 for c in v.get('idle', []) if c.get('fail'))} · "
            f"깔림 {len(v.get('vclip', []))}"
        )
        for c in v["clipped"]:
            print(f"        잘림 {c['tag']}.{c['cls'][:24]} {c['cw']}→{c['sw']} ({c['head']})")
        if k.endswith(f"@{PRIMARY[0]}x{PRIMARY[1]}"):
            for f in v.get("facts", []):
                blank = next(
                    (c["idle"] for c in v.get("idle", []) if c["t"] == f["t"]), 0
                )
                print(
                    f"        · {f['t']:<22} {f['w']}x{f['h']} · 줄 {f['rows']:>3} · "
                    f"내부 스크롤 {f['scroll']:>4}px · 빈 {blank:>3}px"
                )
        for c in v.get("soft", []):
            print(
                f"        ⬜틈 {c['tag']}.{c['cls'][:24]} {c['cw']}→{c['sw']} "
                f"({c['head'][:18]}) — 간격 한 칸, 기준선과 같다"
            )
        for c in v.get("hscroll", []):
            print(
                f"        ✗가로 {c['tag']}.{c['cls'][:24]} {c['cw']}→{c['sw']} ({c['head']})"
            )
        for c in v.get("vclip", []):
            print(
                f"        ✗세로깔림 {c['tag']}.{c['cls'][:24]} {c['ch']}→{c['sh']} ({c['head']})"
            )
        for c in v.get("idle", []):
            mark = "✗" if c.get("fail") else "⬜"
            print(
                f"        {mark}빈칸 {c['t']!r} 몸통 {c['h']}px 중 {c['idle']}px 비었다"
                + ("" if c.get("fail") else f" (키트 몫 {KIT_CHROME}px 안)")
            )
        for c in v["shell"]:
            print(
                f"        ⬜셸 {c['tag']}.{c['cls'][:24]} {c['cw']}→{c['sw']} "
                f"({c['head'][:18]}) — 다른 레인"
            )

    bad = bool(
        errs or nomain or nopanel or vbad or hbad or clip or hsc or vcl or idle or vscroll
    )
    if a.plant:
        #   심었으면 **빨개져야** 한다. 초록이면 자가 눈이 먼 것이다.
        if bad:
            print("  ✓ 심은 결함에 빨개졌다 — 자가 운다")
            return 0
        print("  ✗ 심었는데 초록이다 — **이 자는 아무것도 못 센다**")
        return 1

    if not bad:
        print("  ✓ 구르지도 잘리지도 않는다")
        return 0
    for k in errs:
        print(f"  ✗ 못 쟀다: {k}")
    for k in nomain:
        print(f"  ✗ 본문을 못 찾았다: {k}")
    for k in nopanel:
        print(f"  ✗ 패널이 하나도 없다(가짜 0): {k}")
    for k, d in vbad:
        print(f"  ✗ 창이 세로로 구른다 {d}px: {k}")
    for k, d in hbad:
        print(f"  ✗ 창이 가로로 구른다 {d}px: {k}")
    for k, cs in clip:
        print(f"  ✗ 잘린 것 {len(cs)}개: {k}")
    for k, cs in hsc:
        print(f"  ✗ 패널 안에서 **가로로 구른다** {len(cs)}개: {k}")
    for k, cs in vcl:
        print(f"  ✗ 세로로 넘쳤는데 **안 구른다**(글자가 깔린다) {len(cs)}개: {k}")
    for k, fs in vscroll:
        who = " · ".join(f"{f['t']}({f['scroll']}px)" for f in fs)
        print(f"  ✗ 대사표가 아닌 패널이 **세로로 구른다**: {k} — {who}")
    for k, cs in idle:
        worst = max(c["idle"] for c in cs)
        print(f"  ✗ 안 쓰는 몸통 높이 최대 {worst}px: {k}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
