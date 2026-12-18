# -*- coding: utf-8 -*-
"""**FLOW 두 탭이 한 화면에 드나** — 고르개 자리마다 · 창 셋에서 잰다. 2026-11-24.

    python tools/check_flow_hscroll.py                        # :3179
    python tools/check_flow_hscroll.py --base http://127.0.0.1:3185
    python tools/check_flow_hscroll.py --plant                # 심은 결함에 빨개지나

[OWNER 2026-11-23 둘째 판] 상시 규칙: 「어떤 꼴의 **안쪽 스크롤도 없고**, 창 스크롤도 없고,
**반 줄**도 없고, **빈 흰 자리**도 없다」. 2026-11-03 의 「상자 안 스크롤 유지」를 **대체한다**.

★★★ [OWNER 2026-11-24] **오너의 실제 창은 1920×911 이다**(innerHeight 911 · DPR 1).
  1080 은 **틀린 상수**였다 — 본문이 169px 더 짧으므로 1080 에서 초록인 배치가 오너 화면
  에서는 구를 수 있다. ⇒ **1920×911 이 으뜸**이고 1440×810 은 곁 점검, 1600×900 은 사이값이다.

이 자가 세는 것 다섯:
  ① **가로 가려짐** `scrollWidth > clientWidth`
  ② **가로 삐져나감** 칸의 오른쪽 끝이 본문 벽을 넘는다
  ③ **안쪽 세로 넘침** — `overflow-y` 가 `auto`·`scroll`(구름) **또는 `hidden`(잘림)** 인데
     `scrollHeight > clientHeight + 2`. ★ `hidden` 을 빼면 「못 구르고 잘리는」 자리가 샌다
  ④ **반 줄** 구르는 상자 안에서 줄의 밑변이 상자 밑변을 넘는다
  ⑤ **빈 흰 자리** 판 몸통 밑변 − 내용 밑변 > `BLANK_MAX`

★★★ **고르개 자리마다 잰다** — 앞 판은 기본 자리만 쟀고, 묶음을 갈면 줄 수가 달라져
  배치가 통째로 바뀐다(현물은 열하나 · 선물은 여섯). 「기본만 초록」은 증명이 아니다.
★★★ **「재지 못함」을 「통과」로 세지 않는다**(`check_scroll.py` 가 두 번 앓은 그 병).
  · 본문을 못 찾으면 **실패**다 — 0 이 아니다.
  · 표가 하나도 없으면 **실패**다(빈 화면은 당연히 안 구른다 — 가짜 0).
  · 고르개를 **못 눌렀으면 실패**다 — 조용히 기본 자리를 두 번 재지 않는다.
★★★ **초록은 아무것도 증명하지 않는다** ⇒ `--plant` 가 같은 파일에 있다. 심기와 재기를
  **한 `evaluate` 호출**에 넣는다 — 둘 사이에 React 재렌더가 끼어들면 심은 것이 지워지고
  「심어도 안 빨개진다」가 된다.
"""
from __future__ import annotations

import argparse
import json
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401
import target  # noqa: E402

#   으뜸은 **911** 이다(오너 실측). 1080 은 이 목록에 없다 — 없는 창에 맞추면 있는 창이 깨진다.
VIEWPORTS = [(1920, 911), (1600, 900), (1440, 810)]
#   판 하나가 남겨도 되는 흰 자리.
BLANK_MAX = 40

#   화면 → 고르개 자리. `None` 은 「누르지 않는다」(기본 자리).
#   ⚠ 이름표는 **화면에 보이는 글자**다 — 바뀌면 이 자가 「못 눌렀다」로 빨개진다(그게 맞다).
#   ⚠ 자리는 **고르개 하나당 한 번**이 아니라 **누르는 차례**다 — 보유 탭은 종류(셋)와
#     창(셋)이 곱해지므로 「종류 하나 + 창 하나」씩 눌러 본다.
#   ★★★ **고르개가 S5 에서 갈렸다** (2026-11-30 · FLOW 재건).
#   · `flow/recap` — 묶음 고르개(`KTB Futures`/`KTB Cash`)와 보기 고르개(`Combined`/`3Y`/
#     `10Y`)가 **토글 셋**(`3선`·`10선`·`현물`)으로 바뀌었다 [OWNER 2026-11-30 「no Combined
#     button」]. 토글은 **여러 개 켜짐**이라 누르면 **더하거나 뺀다** — 기본이 `3선+10선`
#     이므로 `('현물',)` 은 셋 다 켠 자리이고 `('3선',)` 은 10선만 남긴 자리다.
#   · `flow/holdings` — 판 이름이 `flow.lend`→`flow.byissue`, `flow.frgn`→`flow.holders` 다.
#   ⚠ 안 고치면 「고르개를 못 눌렀다」로 **열두 자리가 빨갛다**(그 자의 설계대로다).
#   ★★★ **토글은 더하고 뺀다 — 자리를 적을 때 그걸 세어야 한다.** 기본이 `3선+10선` 이라
#     `('현물',)` 은 **셋 다 켠** 자리이지 현물만 세운 자리가 아니다. 현물만 보려면 선물
#     두 다리를 **눌러서 끈다** ⇒ `('현물', '3선', '10선')`. 그 자리가 줄이 가장 많아
#     (현물 11 + PD 2) 배치가 가장 빡빡하다 — 앞 판의 `KTB Cash` 가 쟀던 그 자리다.
STATES: dict[str, list[tuple[str, ...]]] = {
    'flow/recap': [
        (),
        ('3선',),                       # 10선만
        ('10선',),                      # 3선만
        ('현물',),                      # 셋 다
        ('현물', '3선', '10선'),         # **현물만** — 가장 빡빡한 자리
    ],
    'flow/holdings': [
        (), ('국고',), ('통안',), ('전체',),
        ('1D',), ('20D',), ('60D',),
        ('국고', '20D'), ('통안', '60D'),
        #   ★ 보기 고르개(`대차 / 잔고 / 순매수`) — 잔고·순매수는 **열이 통째로 다르고**
        #     줄이 276까지 간다. 안 재면 그 두 보기가 어느 창에서도 안 재어진다
        #     (이 파일의 머리 규칙: 「재지 못함을 통과로 세지 않는다」).
        ('잔고',), ('순매수',),
        #   ⚠ 유형 고르개(전체/국고/통안)는 **대차 보기에만** 선다 — 잔고·순매수와
        #     짝지으면 「못 눌렀다」가 난다(그 고르개가 그 자리에 없는 것이 맞다).
        ('잔고', '60D'), ('순매수', '20D'),
    ],
}
#   고르개가 사는 판 — 같은 이름표가 다른 판에도 있어서 범위를 좁힌다.
#   ⚠ **`flow.byissue` 는 2026-12-01 `conform(flow)`(`ebb9fbe7`)가 `flow.holders` 로
#     이름을 바꿨다** — 그 뒤로 이 자리가 **없는 판**을 가리키고 있었다 [OWNER 2026-12-02 7.8].
#     결과는 **틀리지 않았다**(아래 고르기 고리가 범위를 못 찾으면 **판 밖 전체**로 물러난다)
#     — 다만 물러나기 전에 `click(timeout=2500)` 이 **역할 셋 × 2.5초** 를 매번 태웠다.
#     실측(레인 C · 2026-12-02): 한 바퀴가 **약 한 시간**이고 그 가운데 큰 몫이 이 기다림이다.
#   ★ 이 리포의 모양: 자가 **조용히 느려지는** 결함은 「초록이니 괜찮다」로 덮인다.
#     이름을 바꾼 커밋이 자를 같이 안 고쳐서 그 사이가 벌어졌다.
PICK_IN = {'flow/recap': '[data-panel-id="flow.monitor"]',
           'flow/holdings': '[data-panel-id="flow.holders"]'}
#   ⚠ 이제 `flow/holdings` 의 둘이 **같은 판**이다(고르개 셋이 다 그 판 머리에 선다 —
#   레인 C 가 손잡이를 한 벌로 모았다). 그래도 `PICK_ALT` 를 **지우지 않는다**: 고리가
#   `(PICK_IN, PICK_ALT, None)` 셋을 돌고, 같은 범위를 두 번 보는 값은 **거의 0**인데
#   둘째 자리를 비우면 다음 사람이 「왜 둘이었나」를 못 읽는다.
PICK_ALT = {'flow/holdings': '[data-panel-id="flow.holders"]'}

#   ★★★ **자리마다 최소 줄 수** [OWNER 2026-11-24]. 맞춤 자는 안 들어가는 줄을 「외 N」
#     뒤로 보내므로 **줄이 하나 숨어도 넘침이 0 이다** — 자는 초록이고 화면에서는 줄이
#     사라진다. 실제로 그 일이 났다: `개인` 의 3개월 점수가 `+11.9` 라 네 자리가 92px 칸에서
#     접혀 그 줄만 30 → 49px 이 되고, 자가 줄 하나를 「외 1」 뒤로 보냈다(2026-11-24).
#     그때 이 자는 **아무 말도 안 했다.**
#   ⇒ 첫 값은 **그날 실측**이다(머지한 머리에서 36자리). 아래보다 적게 서면 빨강이다.
#   ⚠ 이것은 **래칫**이다 — 자료가 줄어도(종목이 사라져도) 빨개진다. 그게 맞는 쪽이다:
#     「왜 줄었나」를 사람이 보고 수를 **내려 적어야** 한다. 조용히 지나가면 안 된다.
#   ⚠ 줄 수는 **묶음 머리를 포함**한다(`tbody tr` 를 센다) — 국고 현물 11 = 머리 1 + 주체 10.
#   ⚠ 표가 없는 판(그림·사분면)은 아예 안 적는다 — 하한이 없다.
MIN_ROWS: dict[tuple[str, int], dict[str, dict[str, int]]] = {
    #   ★★★ **S5 재건 뒤 다시 쟀다** (2026-11-30 · 통합자). 판 이름이 다 바뀌어
    #     (`flow.lend`→`flow.byissue` · `flow.frgn`→`flow.holders` · `flow.ranks` 는
    #     점 플롯이 되어 표가 아니다) 탭 일꾼이 이 표를 **비워서** 넘겼다. 비운 래칫은
    #     래칫이 아니다 ⇒ 채웠다. 출처는 **옮겨 적은 보고가 아니라 실측**이다:
    #       python apps/web-astryx/tools/check_flow_hscroll.py
    #         --base http://127.0.0.1:3751 --json  (argus-s5-flow · 과녁 대사 맞다 ·
    #         자리 39칸 전부 초록)
    #
    #   ★ **그림 판은 안 넣는다** — `flow.holddot`·`flow.lendchart`·`flow.score`·
    #     `flow.flow` 는 줄이 0 이다(표가 아니다). 하한 0 은 아무것도 안 지키면서
    #     「지켜진다」처럼 보인다. `min_rows` 는 **이 표에 있는 id 만** 본다.
    #
    #   ★ 수는 **그 자리에서 실제로 선 줄 수**다(「들어야 하는 줄 수」가 아니다).
    #     `flow.holders` 가 1920 에서 **7** 인 것은 주체가 아홉인데 둘이 「외 N」으로
    #     접혔다는 뜻이고, 그 7 이 6 으로 떨어지면 **빨개진다** — 그것이 이 자의 일이다.
    ('flow/holdings', 1920): {
        '*': {'flow.holders': 7, 'flow.byissue': 11},
        #   `통안` 만 종목이 적다(국고가 빠진다) ⇒ 11 이 아니라 9 다.
        '통안': {'flow.holders': 7, 'flow.byissue': 9},
        '통안 + 60D': {'flow.holders': 7, 'flow.byissue': 9},
    },
    ('flow/holdings', 1600): {
        '*': {'flow.holders': 6, 'flow.byissue': 11},
        '통안': {'flow.holders': 6, 'flow.byissue': 9},
        '통안 + 60D': {'flow.holders': 6, 'flow.byissue': 9},
    },
    ('flow/holdings', 1440): {
        '*': {'flow.holders': 4, 'flow.byissue': 8},
    },
    ('flow/recap', 1920): {
        '*': {'flow.monitor': 8},
        #   `현물` 은 투자자가 열하나라 **더** 선다 — 그 자리의 하한은 더 높다.
        '현물': {'flow.monitor': 10},
    },
    ('flow/recap', 1600): {
        '*': {'flow.monitor': 8},
        '현물': {'flow.monitor': 10},
    },
    ('flow/recap', 1440): {
        '*': {'flow.monitor': 8},
        #   ⚠ 1440 에서는 `현물` 이 **거꾸로 적다**(6) — 열이 많아 줄이 밀린다.
        #     '*' 의 8 을 그대로 두면 이 자리가 빨개진다 ⇒ 제 수를 적는다.
        '현물': {'flow.monitor': 6},
    },
}

#   **가라앉기를 기다린다**(재시도가 아니다). 서체가 늦게 오면 줄 높이가 바뀌고, 맞춤 자는
#   `ResizeObserver` 로 두 바퀴를 더 돈다 — 그 사이에 재면 한 번씩 빨갛다(실측 2026-11-24:
#   리베이스 직후 첫 칸만 빨갛고 그 뒤 세 번 초록). ⇒ **멈춘 것을 확인하고** 잰다.
SETTLE = """async () => {
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready } catch (e) {} }
  const main = document.querySelector('div[role=\"main\"]') || document.querySelector('main');
  if (!main) return false;
  /*  ★ 판 **키만** 보면 안 된다 — 판은 키가 고정이고 줄 다듬기는 «내용»을 바꾼다.
      그래서 키가 멈춘 뒤에도 맞춤 자가 한두 바퀴 더 돌고, 그 사이에 재면 한 번씩 빨갛다
      (실측 2026-11-24: 다섯 번 중 두 번). ⇒ **몸통의 넘침과 줄 수**까지 지문에 넣는다. */
  /*  ★★★ **본문이 아직 자라는 중**인 것을 지문이 못 봤다 — 실측 2026-11-24(머지 직후,
      서버가 그 길을 처음 짓던 첫 칸). 판 키·넘침·줄 수가 세 바퀴 그대로였는데 **재는 칸이
      451개뿐이었다(가라앉은 뒤엔 473개)** — 즉 글자와 상자가 아직 들어오고 있었고 맞춤 자는
      그 뒤에 다시 다듬었다. 자는 그 사이를 재서 `반 줄 2 · 안쪽 2` 를 보고했고 **바로 다음
      칸(같은 화면 · 고르개만 누른 자리)은 초록**이었다 ⇒ 제품이 아니라 **잰 때**였다.
      ⇒ 지문에 **본문의 상자 수와 `readyState`** 를 넣는다. 「판이 멈췄다」는 「배치가
      멈췄다」가 아니다 — 아직 안 선 판은 키도 안 바뀐다. */
  const shot = () => {
    return [document.readyState, main.querySelectorAll('*').length,
            ...[...main.querySelectorAll('[data-panel-id]')].map((c) => {
              const b = c.querySelector('[data-panel-body]');
              return [Math.round(c.getBoundingClientRect().height),
                      b ? b.scrollHeight - b.clientHeight : 0,
                      b ? b.querySelectorAll('tbody tr, [data-fitrow]').length : 0].join('/');
            })].join(',');
  };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  /*  ★ 프레임만으로는 **늦게 오는 한 번**을 못 잡는다(위 ★★★). 프레임으로 멈춘 뒤
      **한 번 더 쉬고 다시 본다** — 그 사이에 움직였으면 아직 가라앉지 않은 것이다.
      재시도가 아니다: 재는 것은 **마지막 한 번뿐**이고 그 앞은 전부 「멈췄나」를 묻는다. */
  for (let pass = 0; pass < 5; pass++) {
    let prev = shot();
    let same = 0;
    for (let i = 0; i < 150 && same < 3; i++) {
      await frame();
      await frame();
      const now = shot();
      same = now === prev ? same + 1 : 0;
      prev = now;
    }
    if (same < 3) return false;
    const before = shot();
    await nap(250);
    if (shot() === before) return true;
  }
  return false;
}"""

PROBE = """(plant) => {
  const main = document.querySelector('div[role="main"]') || document.querySelector('main');
  if (!main) return {err: '본문을 못 찾았다'};
  let seed = null;
  if (plant) {
    //   가로 하나(넓은 내용) + 세로 하나(구르는 상자 안에 긴 내용 · 반 줄까지).
    seed = document.createElement('div');
    const wide = document.createElement('div');
    wide.style.cssText = 'overflow-x:auto;width:200px;height:20px';
    const inner = document.createElement('div');
    inner.style.cssText = 'width:900px;height:20px';
    wide.appendChild(inner);
    const tall = document.createElement('div');
    tall.style.cssText = 'overflow-y:auto;width:200px;height:40px';
    for (let i = 0; i < 4; i++) {
      const row = document.createElement('div');
      row.setAttribute('data-fitrow', '');
      row.style.cssText = 'height:30px';
      row.textContent = 'plant';
      tall.appendChild(row);
    }
    seed.appendChild(wide);
    seed.appendChild(tall);
    main.appendChild(seed);
  }
  const clean = (s) => (s || '').slice(0, 34).split(String.fromCharCode(10)).join('|');
  const bad = [];
  let boxes = 0;
  const edge = main.getBoundingClientRect().right;
  for (const el of main.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 8) continue;   // 숨은 이름표·0 높이 칸은 재는 대상이 아니다
    boxes += 1;
    const txt = clean(el.innerText);
    //   ① **가려짐** — `overflow-x: visible` 인 칸은 아무것도 자르지 않고 넘침이 조상으로
    //      전파되므로 뺀다(조상도 같이 돈다).
    if (cs.overflowX !== 'visible') {
      const dx = el.scrollWidth - el.clientWidth;
      if (dx > 0) bad.push({kind: '가려짐', tag: el.tagName, dx, w: Math.round(r.width),
                            txt});
    }
    //   ② **삐져나감** — 자르는 조상이 없으면 ①로는 안 잡힌다.
    const over = Math.round(r.right - edge);
    if (over > 1) bad.push({kind: '삐져나감', tag: el.tagName, dx: over,
                            w: Math.round(r.width), txt});
    //   ③ **안쪽 세로 넘침** · ④ **반 줄**
    //   ★★★ `hidden` 도 센다 — 거기 넘친 내용은 **구를 수도 없이 잘린다**. 앞 판은
    //      `auto|scroll` 만 봤고, 그래서 `flow.monitor` 가 1600×900 에서 12px 를 **잘라
    //      먹는데도 초록**이었다(실측 2026-11-24 · 묶음 머리가 두 줄로 접힌 자리).
    //      못 구르는 넘침이 구르는 넘침보다 낫지 않다.
    if (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || cs.overflowY === 'hidden') {
      const dy = el.scrollHeight - el.clientHeight;
      const how = cs.overflowY === 'hidden' ? '잘림' : '안쪽 스크롤';
      if (dy > 2) bad.push({kind: how, tag: el.tagName, dx: dy,
                            w: Math.round(r.width), txt});
      const bot = r.bottom;
      for (const row of el.querySelectorAll('tr, [data-fitrow]')) {
        const rr = row.getBoundingClientRect();
        if (rr.height < 4) continue;
        if (rr.bottom - bot > 1 && rr.top < bot - 1) {
          bad.push({kind: '반 줄', tag: row.tagName, dx: Math.round(rr.bottom - bot),
                    w: Math.round(rr.width), txt: clean(row.innerText)});
        }
      }
    }
  }
  //   ⑤ **빈 흰 자리** — 판마다 몸통 밑변 − 내용 밑변.
  const panels = [];
  for (const c of main.querySelectorAll('[data-panel-id]')) {
    const body = c.querySelector('[data-panel-body]');
    if (!body) continue;
    const br = body.getBoundingClientRect();
    /*  ★ 몸통이 `overflow-y: visible` 이면 **아무것도 안 숨는다** — 넘친 만큼은 구르는
        조상이 그대로 받는다(실측 2026-11-24: 몸통 ch 373 ← sh 385 인데 조상이 385 라
        잘리지도 구르지도 않았다). 그 자리를 「안쪽 12 · 빈 −12」로 적으면 **자가 거짓말**을
        한다. ⇒ 가두는 몸통만 `clientHeight` 로 재고, 아니면 제 내용 키로 잰다. */
    const bcs = getComputedStyle(body);
    const traps = bcs.overflowY !== 'visible';
    const boxH = traps ? body.clientHeight : Math.max(body.clientHeight, body.scrollHeight);
    let last = br.top;
    for (const e of body.querySelectorAll('*')) {
      const q = e.getBoundingClientRect();
      if (q.height < 2 || q.width < 2) continue;
      if (q.bottom > last) last = q.bottom;
    }
    panels.push({id: c.getAttribute('data-panel-id'),
                 h: Math.round(c.getBoundingClientRect().height),
                 rows: body.querySelectorAll('tbody tr, [data-fitrow]').length,
                 inner: traps ? body.scrollHeight - body.clientHeight : 0,
                 blank: Math.round(br.top + boxH - last)});
  }
  const de = document.documentElement;
  const tables = main.querySelectorAll('table').length;
  if (seed) seed.remove();
  return {bad, boxes, tables, panels, win: de.scrollHeight - de.clientHeight,
          mainH: Math.round(main.getBoundingClientRect().height)};
}"""


def min_rows(route: str, w: int, state: str) -> dict[str, int]:
    """그 자리의 **최소 줄 수**. 자리에 따로 적은 것이 없으면 `*` 를 쓴다."""
    tab = MIN_ROWS.get((route, w), {})
    return tab.get(state, tab.get('*', {}))


def cell(pg, route: str, state: tuple[str, ...], plant: bool) -> dict[str, object]:
    """한 자리를 재고 그 결과를 돌려준다. 못 누르면 `err` 를 담는다."""
    for want in state:
        hit = False
        #   ★ 갈래가 **둘**이다 — `SegmentedControl` 은 `radio` 이고 `ToggleButton`(S5 의
        #     3선/10선/현물 토글)은 `aria-pressed` 가 붙은 **`button`** 이다. 하나만 보면
        #     토글 쪽을 「못 눌렀다」로 읽는다(실측 2026-11-30: recap 아홉 자리).
        #   ★★★ **`button` 은 `aria-pressed` 가 있는 것만** 센다 — 안 좁히면 판 밖 아무
        #     단추나 이름만 맞으면 눌린 것으로 세고, 그러면 「고르개를 눌렀다」가 거짓이
        #     된다(이 파일이 막으려는 바로 그 꼴 · 리뷰 2026-11-30).
        for scope in (PICK_IN.get(route), PICK_ALT.get(route), None):
            for role, extra in (('radio', {}), ('button', {'pressed': False}),
                                ('button', {'pressed': True})):
                try:
                    loc = pg.locator(scope) if scope else pg
                    loc.get_by_role(role, name=want, exact=True, **extra).first.click(timeout=2500)
                    hit = True
                    break
                except Exception:  # noqa: BLE001, S112
                    continue
            if hit:
                break
        if not hit:
            return {'err': f'고르개 「{want}」 를 못 눌렀다'}
    #   **가라앉기를 기다린다** — 시간을 재지 않고 «판 키가 두 프레임 그대로»를 본다.
    if not pg.evaluate(SETTLE):
        return {'err': '배치가 안 가라앉았다 (150프레임)'}
    return dict(pg.evaluate(PROBE, plant))


def run(base: str, plant: bool) -> tuple[int, list[dict]]:
    rows: list[dict[str, object]] = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for route, states in STATES.items():
            for w, h in VIEWPORTS:
                for st in states:
                    pg = b.new_page(viewport={'width': w, 'height': h})
                    try:
                        pg.goto(f'{base.rstrip("/")}/{route}', wait_until='networkidle',
                                timeout=90000)
                        r = cell(pg, route, st, plant)
                    except Exception as e:  # noqa: BLE001
                        r = {'err': f'{type(e).__name__}: {e}'[:120]}
                    r['route'], r['w'], r['h'] = route, w, h
                    r['state'] = ' + '.join(st) if st else '기본'
                    rows.append(r)
                    pg.close()
        b.close()

    fails = 0
    for r in rows:
        tag = f"{r['route']}@{r['w']}x{r['h']} · {r['state']}"
        if r.get('err'):
            print(f'  ⛔ {tag:40s} {r["err"]}')
            fails += 1
            continue
        if r['tables'] == 0 or r['boxes'] < 5:
            print(f'  ⛔ {tag:40s} 잴 것이 없다 (표 {r["tables"]} · 칸 {r["boxes"]}) — 빈 화면')
            fails += 1
            continue
        bad = list(r['bad'])
        if r['win'] > 0:
            bad.append({'kind': '창 스크롤', 'tag': 'HTML', 'dx': r['win'], 'w': r['w'],
                        'txt': ''})
        blanks = [q for q in r['panels'] if q['blank'] > BLANK_MAX]
        #   ★ **숨은 줄** — 하한보다 적게 서면 빨강이다(위 ★★★). `--plant` 는 하한을
        #     하나씩 올려 **이 축도 우는지** 본다(심은 결함과 같은 뜻).
        want = min_rows(r['route'], int(r['w']), str(r['state']))
        short = [(q, want[q['id']] + (1 if plant else 0))
                 for q in r['panels']
                 if q['id'] in want and q['rows'] < want[q['id']] + (1 if plant else 0)]
        if bad or blanks or short:
            fails += 1
            kinds: dict[str, int] = {}
            for c in bad:
                kinds[c['kind']] = kinds.get(c['kind'], 0) + 1
            if blanks:
                kinds['빈 자리'] = len(blanks)
            if short:
                kinds['숨은 줄'] = len(short)
            note = ' · '.join(f'{k} {v}' for k, v in sorted(kinds.items()))
            print(f'  ⛔ {tag:40s} {note}  (칸 {r["boxes"]})')
            for c in bad:
                print(f'       {c["kind"]}  dx={c["dx"]:4d}  폭 {c["w"]:5d}  '
                      f'{c["tag"]:6s} {c["txt"]}')
            for q in blanks:
                print(f'       빈 자리  {q["blank"]:4d}px  {q["id"]}')
            for q, wn in short:
                print(f'       숨은 줄  {q["id"]} 줄 {q["rows"]} < 하한 {wn}')
        else:
            print(f'  ✓  {tag:40s} 칸 {r["boxes"]} · 본문 {r["mainH"]}')
        for q in r['panels']:
            print(f'        {q["id"]:16s} 판 {q["h"]:4d}  줄 {q["rows"]:3d}  '
                  f'안쪽 {q["inner"]:3d}  빈 {q["blank"]:4d}')
    return fails, rows


def main() -> int:
    ap = argparse.ArgumentParser()
    #   ★★★ 기본값이 **`:3179`(본 체크아웃)** 이었다 — 그 자리가 오늘 세 번, 「워크트리를
    #     잰다」면서 **남의 나무를 채점하고 초록을 돌려준** 그 덫이다. S2a 가
    #     `shots1920.py`·`measure/base.py` 의 박힌 주소를 걷었는데 이 자는 빠져 있었다.
    #     ⇒ 포트는 **이 나무가 정하고**(`target.resolve_base`), 재기 전에 **서버에게
    #     제 자리를 물어 대사한다**(`require_target`). 「못 쟀다」는 「통과」가 아니고,
    #     「딴 데를 쟀다」는 그보다 나쁘다.
    ap.add_argument('--base', default=None)
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--json', default=None)
    a = ap.parse_args()
    a.base = target.resolve_base(a.base)
    target.require_target(a.base, who='check_flow_hscroll')

    cells = sum(len(v) for v in STATES.values()) * len(VIEWPORTS)
    print(f'  FLOW 한 화면 자 — 자리 {cells}칸 (창 {len(VIEWPORTS)} × 고르개) · {a.base}')
    print(f'  으뜸 창 {VIEWPORTS[0][0]}x{VIEWPORTS[0][1]} (오너 실측) · '
          f'빈 자리 천장 {BLANK_MAX}px')
    fails, rows = run(a.base, a.plant)

    if a.plant:
        #   심은 칸은 **모든 자리**에서 울어야 한다. 하나라도 조용하면 자가 눈이 먼 것이다.
        print(f'\n  심은 결함 {fails}/{cells}')
        if fails < cells:
            print('  ⛔ 안 운 자리가 있다 — 자를 먼저 고쳐라')
            return 1
        print('  ✓ 자가 운다')
        return 0

    if a.json:
        with open(a.json, 'w', encoding='utf-8') as fh:
            json.dump(rows, fh, ensure_ascii=False, indent=1)
    if fails:
        print(f'\n  ⛔ 한 화면에 안 드는 자리 {fails} — 열이 숨거나 줄이 잘리거나 비어 있다')
        return 1
    print('\n  ✓ 모든 자리 — 창 0 · 가로 0 · 안쪽 스크롤 0 · 반 줄 0 · '
          f'빈 자리 ≤ {BLANK_MAX}px')
    return 0


if __name__ == '__main__':
    sys.exit(main())
