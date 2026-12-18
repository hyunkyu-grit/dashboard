# -*- coding: utf-8 -*-
"""TODAY — **한 창에 들어가나** · **수가 한 번만 서나** · **허락된 칸만 구르나**.

    python tools/check_today_rail.py                    # 떠 있는 서버(:3179) · 1920x1080
    python tools/check_today_rail.py --w 1440 --h 810

왜 자가 필요한가 — 이 자리의 고장은 **눈으로 안 보인다**:
  · ★★★ **창은 안 구르는데 안쪽 상자가 구른다.** 이 앱에는 `<main>` 이 **없고**(실측
    2026-11-20) 구르는 것은 `.astryx-layout-content`(overflow:auto)다 ⇒
    `documentElement.scrollHeight − innerHeight` 는 **0 인데** 글은 접혀 있을 수 있다.
    두 수를 **둘 다** 적는다. 창 쪽만 재는 자는 거짓 초록을 준다.
  · ★ 열 폭은 **프롭으로 박아도 안 박힌다** — 옆 칸의 flex 기준이 max-content 면 둘이
    같이 줄어든다(실측: `width={400}` 이 1920 에서 **280** 으로 섰다) ⇒ 폭을 **재서** 센다.
  · ★★★ **같은 수가 두 칸에 서는 것은 글자로는 안 잡힌다.** 2026-11-23 까지 미 2년은
    사실 줄 칩 · `key_numbers` 글줄 · 수 타일 격자 **셋**에 동시에 섰고 가드 전부가
    초록이었다 ⇒ 여기서 **렌더된 글자를 세서** 잡는다.
  · ★ 「첫 창에 다 보인다」는 수락 기준이고 스크린샷을 눈으로 보는 것으로는 경계를 못 센다.

⚠ 2026-11-23 에 **갈아 끼웠다.** 앞 판은 지금은 없는 칸(포스터 자리 · 사실 줄 · 붙박이
  레일)을 찾고 있었다. 화면이 바뀌면 그 화면을 재는 자도 같이 바뀐다.

── 가로 넘침의 **정의** (다른 레인이 그대로 베껴 가라 · 2026-11-23) ─────────────
「창이 가로로 구르나」만 재면 **아무것도 안 잡힌다** — 이 앱은 창이 안 구르고, 가려지는
일은 전부 **안쪽**에서 난다. 둘 중 **하나라도** 참이면 실패다:

  (a) **가려짐** — `overflow-x` 가 `auto|scroll|hidden|clip` 인 칸의
      `scrollWidth > clientWidth`. 그 칸은 내용을 **감추고 있다**(스크롤바가 서든 안 서든).

  (b) **삐져나감** — 눈에 보이는 칸의 상자가 **제일 가까운 카드/패널 상자**를 좌우로
      `BLEED_ALLOW`(12px)보다 더 벗어남. `overflow: visible` 이면 (a) 가 조용하므로
      이 쪽으로 잡는다. 실제 사례(SCENARIO): **690px 패널 안의 920px 표** — 230px 이
      잘렸는데 스크롤바도 없고 `scrollWidth` 도 안 늘었다.

  ⚠ 허용값 12px 은 **Astryx `Table` 의 일부러인 full-bleed**다(표가 카드 가장자리까지
    ±12px 흘러 나간다 — 실측 2026-11-23: 표 상자 25~1415 · 담는 칸 37~1403, 표 자체는
    딱 맞고 구르지도 잘리지도 않는다). 그것까지 빨갛게 하면 다음 사람이 **열 폭을 깎아**
    초록을 얻고(해 봤다 — 표가 오른쪽에 24px 빈 자리를 남겼다) 진짜 잘림은 그대로 남는다.
  ⚠ 눈에 안 보이는 칸(`clientWidth <= 1`)은 뺀다 — `isLabelHidden` 로 숨긴 이름표가
    1→25px 로 잡혀 거짓 빨강을 준다(실측: 아카이브의 「찾기」).
  ⬜ **이 자를 앱 전체로 올리는 것은 공유 단계**다(지금은 TODAY 세 주소만 본다).

★ 서버가 안 떠 있으면 **그렇게 말하고 rc 2 로 죽는다** — 「검사를 못 돌렸다」와
  「검사가 통과했다」를 섞지 않는다(`tools/check_screens.py` 와 같은 규율).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

ROUTES = ['today/home', 'today/archive']

#   왼·오른 열의 폭 — `_BriefView.tsx::COL_W` 와 **같은 수**다.
COL_W = 400

#   구르는 것이 허락된 칸 **둘뿐**이다 [OWNER 2026-11-23].
#  ★ `today.read` 를 **뺐다** [OWNER 2026-11-24] — 제목 줄 탭으로 쪼개
#    한 번에 한 절만 서므로 1920x911 에서 속구름이 0 이다(실측).
MAY_SCROLL = {'today.archive'}

#   카드 밖으로 흘러 나가도 되는 폭 — Astryx `Table` 의 full-bleed(위 ⚠).
BLEED_ALLOW = 12.0

#   ★★★ **수 한 번 규칙의 «이름 붙인 예외» — 딱 하나다** [OWNER 2026-11-23 후속].
#   ⚠ **2026-11-23 에 근거 그림을 뺐다** ⇒ 지금 이 예외를 쓰는 자리는 **0** 이고
#   상한도 **0** 이다. 기계는 남겨 둔다 — 누가 `data-today-evidence` 를 다시 달면
#   자가 울고, 올리려면 **일부러** 올려야 한다(예외가 조용히 자라는 길을 막는다).
#   아래는 그때의 까닭이다: 근두 그림은 SNAPSHOT 에 이미 선
#   두 수(미 2년 · 국고 3년의 전일 대비)를 막대 옆에 **다시 적는다** — 그 그림이
#   말하는 것이 **두 막대의 길이 차**라 수가 옆에 있어야 읽힌다.
#   ⚠ 예외는 **이 선택자 하나**이고 **줄 둘**까지다. 늘어나면 운다 — 그렇게 안 두면
#     「예외」가 조용히 자라서 규칙이 없어진다(이 리포가 허용량에서 겪은 그 모양).
EVIDENCE_SEL = '[data-today-evidence]'
EVIDENCE_MAX = 0

#   ★ 보고서 — `pnpm test` 도 **같이 빨개지게**. 이 리포의 vitest 에는 브라우저가
#   없으므로(의존성 추가는 오너 결정) 재는 자는 파이썬이고 **시험이 그 보고서를
#   읽어 못을 박는다** — `guards/home-no-hscroll.test.ts` 가 먼저 쓴 꼴 그대로다.
#   ⚠ 크기마다 한 번 도므로 **제 열쇠만 갈아 끼운다**(다른 크기의 결과를 안 지운다).
REPORT = Path(__file__).resolve().parents[3] / 'reports' / 'today_guard.json'

#   ★★★ **오늘 자료만으로는 «내일 더 긴 수»를 못 막는다.** 지금 `+12,541계약` 이 제
#   슬롯을 왼쪽으로 넘치고도 안전한 것은 **그 줄의 이름이 짧아서**일 뿐이다 — 값이
#   커지거나 이름이 길어지면 닿는데 **오늘 찍은 자는 조용하다**.
#   ⇒ 줄마다 **3년 최악의 수**를 꽂아 다시 잰다(`--worst`). 고정물은
#     `tools/today_worst_case.json` 이고 수와 단위를 갈라 담는다 — 칸이 그날 쓰는
#     단위를 자가 붙이므로 **값 칸에서 단위를 빼도 고정물을 안 고쳐도 된다**.
WORST_FILE = Path(__file__).with_name('today_worst_case.json')

#   ★★★ SNAPSHOT 의 **수 열**이 맞나 · 이름이 **접혔나** · 칸이 안 자랐나.
#   고정 폭 슬롯(`_Snapshot.tsx::{LEVEL_W,CHG_W}`)이 하는 일이 이것뿐이라 **재야** 지켜진다.
#   ⚠ 세 가지가 **서로 묶여** 있다 — 슬롯을 넓히면 열은 맞지만 이름 칸이 줄어 이름이
#     접히고, 접히면 줄 키가 24→40 이 되어 칸이 자란다(실측 2026-11-23: LEVEL_W 80
#     에서 `+12,541계약` 이 두 줄이 돼 SNAPSHOT 이 394→410px 였다).
#     ⇒ 셋을 **한 자리에서** 같이 센다. 하나만 재면 나머지로 샌다.
ALIGN_MAX_DEV = 2.0      # 오른쪽 끝 편차 상한(px)
SNAPSHOT_MAX_H = 394     # 이 칸의 키 상한(px) — 늘리려면 오너 결정

#   ★★★ **출처 줄을 직접 잰다.** 카드 키(394)만 보면 **터진 뒤에야** 운다 — 이 자리가
#   이틀에 세 번 터졌고 세 번 다 「머리 행이 접혀 카드가 자랐다」로 뒤늦게 잡혔다.
#   머리 행은 `제목 + 출처`가 한 줄이라 **출처가 예산을 넘으면 접힌다**:
#     실측 2026-11-24(세 창 같다) — 출처 ≤246px → 머리 28 · 카드 394
#                                   출처  320px → 머리 56 · 카드 422 ⛔
#                                   출처  374px → 머리 76 · 카드 442 ⛔
#   ⇒ **폭**과 **접힘(제 줄 키가 한 줄인가)**을 둘 다 센다. 둘 중 하나만 재면 샌다.
SOURCE_MAX_W = 246       # 출처 글의 폭 상한(px) — 머리 374 − 제목 118 − 사이
SOURCE_MAX_H = 20        # 출처는 **한 줄**이다(줄 키 20px)

#   심은 결함 — 어긋난 줄이 N 개인 글을 **그 자리에 넣어** 자가 우는지 본다.
#   `--plant-odd N` 으로 부른다. 1·2 는 지금 규칙이 이름을 적고(들어야 한다),
#   3·6 은 규칙이 수로 적으므로 **이름을 억지로 이어 붙여** 넘치게 만든다.
#   ★★★ **서체를 기다린 뒤에 잰다.** 서체가 늦게 바뀌면 글이 한 줄 늘어 칸이 넘치는데,
#   자가 그 전에 재면 **영영 초록**이다(실측 2026-11-24: 아이 하나가 40px 자라자
#   1920x911 에서 14px · 1440x810 에서 19px 넘친 채로 굳었고 화면은 조용했다).
FONTS_READY_JS = "() => document.fonts.status === 'loaded'"

#   심은 결함 — 아이 하나를 40px 키운다(늦은 서체가 줄을 하나 늘리는 것과 같은 모양).
#   고친 판은 줄여서 넘침 0 을 지키고, 안 고친 판은 넘친 채로 굳는다.
PLANT_STALE_JS = """() => {
  const sec = document.querySelector(
    '[data-panel-id="today.read"] [data-read-section]');
  if (!sec || !sec.firstElementChild) return false;
  const k = sec.firstElementChild;
  k.style.minHeight = (k.getBoundingClientRect().height + 40) + 'px';
  return true;
}"""

#   ★★★ **쪽**을 센다. 「외 N건」이던 때는 숨은 것에 닿을 길이 없었고(실측 2026-11-24:
#   1440x810 에서 기사 둘과 `FX · 원자재 · 지수` 한 절을 그 창에서 못 읽었다) 자도 그것을
#   못 봤다 — 넘침만 봤기 때문이다. 이제 **모든 쪽을 돌아** 셋을 센다:
#     ① 합집합 = 전체(빠짐 0 · 겹침 0)  ② 쪽마다 넘침 0  ③ 쪽 하나면 쪽단추 없음
READ_PAGE_JS = """() => {
  const read = document.querySelector('[data-panel-id="today.read"]');
  if (!read) return null;
  const body = read.querySelector('[data-panel-body]');
  const sec = body.querySelector('[data-read-section]');
  const num = read.querySelector('[data-read-pagenum]');
  return {
    over: Math.max(0, body.scrollHeight - body.clientHeight),
    items: sec ? [...sec.querySelectorAll('[data-read-item]')]
                  .map((e) => e.getAttribute('data-read-item')) : [],
    total: sec ? Number(sec.getAttribute('data-read-total') || 0) : 0,
    pager: !!read.querySelector('[data-read-pager]'),
    label: num ? num.textContent.trim() : '1/1',
  };
}"""

#   다음 쪽으로 갈 수 있나(마지막 단추가 살아 있나).
READ_NEXT_JS = """() => {
  const bs = [...document.querySelectorAll(
    '[data-panel-id="today.read"] [data-read-pager] button')];
  if (!bs.length) return false;
  const last = bs[bs.length - 1];
  if (last.getAttribute('aria-disabled') === 'true' || last.disabled) return false;
  last.click();
  return true;
}"""

#   심은 결함 셋 — **자가 우는지** 보려고 DOM 을 건드린다. 재측정이 안 닿는 자리를 쓴다.
PLANT_PAGE_JS = """(kind) => {
  const read = document.querySelector('[data-panel-id="today.read"]');
  const body = read.querySelector('[data-panel-body]');
  const sec = body.querySelector('[data-read-section]');
  if (!sec) return false;
  if (kind === 'skip') {           // 덩이 하나의 **손잡이를 뗀다** → 합집합에 빠짐이 생긴다
    //  노드를 지우면 React 가 제 참조를 잃고 쪽이 통째로 죽는다(실측) ⇒ 속성만 뗀다.
    const k = sec.querySelector('[data-read-item]');
    if (k) k.removeAttribute('data-read-item');
    return true;
  }
  if (kind === 'overflow') {       // 잰 뒤에 붙여 **관찰 밖**에서 넘치게 한다
    const d = document.createElement('div');
    d.style.height = '200px';
    d.setAttribute('data-plant', '');
    sec.appendChild(d);
    return true;
  }
  if (kind === 'pager') {          // 쪽이 하나인데 쪽단추를 **지어 넣는다**
    const head = read.querySelector('[data-panel-head]');
    const d = document.createElement('span');
    d.setAttribute('data-read-pager', '');
    head.appendChild(d);
    return true;
  }
  return false;
}"""

PLANT_NAMES = ['국고 3Y', '외인 3선', 'KOSPI', 'KOSDAQ', '달러원', 'WTI']

SOURCE_JS = """(plant) => {
  const snap = document.querySelector('[data-panel-id="today.snapshot"]');
  if (!snap) return null;
  const src = snap.querySelector('[data-panel-source]');
  if (!src) return null;
  if (plant) src.textContent = plant;
  void snap.offsetHeight;
  const r = src.getBoundingClientRect();
  const head = snap.querySelector('[data-panel-head]').getBoundingClientRect();
  return {w: Math.round(r.width), h: Math.round(r.height),
          head: Math.round(head.height),
          card: Math.round(snap.getBoundingClientRect().height),
          text: src.textContent.trim()};
}"""

#   창과 **구르는 상자**의 넘침을 한 번에. 상자는 이름으로 안 찾는다 — `overflow` 가
#   실제로 걸린 칸을 **재서** 찾는다(클래스 이름이 바뀌어도 자가 안 멀어진다).
OVERFLOW_JS = """() => {
  let box = null;
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.clientHeight > 200) {
      if (!box || el.clientHeight > box.clientHeight) box = el;
    }
  }
  return {
    win: document.documentElement.scrollHeight - window.innerHeight,
    boxTag: box ? box.tagName + '.' + (box.className || '').toString().split(' ')[0] : null,
    boxDy: box ? box.scrollHeight - box.clientHeight : null,
    boxDx: box ? box.scrollWidth - box.clientWidth : null,
  };
}"""

#   어느 칸이 접혔나 — 패널·칸 머리의 **밑변**을 창 높이와 댄다.
SECTIONS_JS = """(h) => {
  const out = [];
  for (const el of document.querySelectorAll('[data-panel-id], h2, h3')) {
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    out.push({
      what: el.getAttribute('data-panel-id') || el.textContent.trim().slice(0, 24),
      top: Math.round(r.top), bottom: Math.round(r.bottom),
      over: Math.max(0, Math.round(r.bottom - h)),
    });
  }
  return out;
}"""

#   패널마다 **제 몸통이 구르나**. 허락된 둘 말고는 전부 0 이어야 한다.
PANEL_SCROLL_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('[data-panel-id]')) {
    const body = el.querySelector('[data-panel-body]');
    if (!body) continue;
    out.push({id: el.getAttribute('data-panel-id'),
              dy: body.scrollHeight - body.clientHeight,
              w: Math.round(el.getBoundingClientRect().width)});
  }
  return out;
}"""

#   ★★★ **수가 몇 번 섰나.** SNAPSHOT 의 칸마다 수준·변화 글자를 꺼내고, 그 글자가 쪽
#   전체에서 몇 번 나오는지 센다. 글(OVERNIGHT · READ · RATES VIEW)은 **모델이 쓴 산문**
#   이라 같은 수를 또 적을 수 있다 — 그건 생성기의 일이므로 **따로 세어 보고만 한다**.
#   구조화된 수 칸에서 **두 번째**가 나오면 그때가 고장이다.
NUMBERS_JS = """(sel) => {
  const snap = document.querySelector('[data-panel-id="today.snapshot"]');
  if (!snap) return null;
  /*  ★★★ **잎의 «글자 전체»가 그 수일 때만** 센다 — 이어 붙인 글에서 부분글자를 세면
      「10」이 「103.807」·「10년」 안에서도 잡혀 115번이 된다(첫 판이 그랬다). 수 칸은
      잎 하나가 수 하나이고, 산문은 잎이 **문장**이라 저절로 안 걸린다.
      ⚠ `<script>`(RSC 짐)를 빼야 한다 — `body.textContent` 는 그것까지 담아서 모든 수가
      **두 번**으로 세어졌다(실측 2026-11-23). */
  const NUM = /^[+-]?[\\d,]+(?:\\.\\d+)?(?:bp|%|원|계약|pt)?$/;
  const leaves = (root) => [...root.querySelectorAll('*')].filter(
    el => el.children.length === 0 && !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName));
  const vals = new Set();
  for (const el of leaves(snap)) {
    const t = (el.textContent || '').trim();
    if (NUM.test(t) && t.replace(/[^\\d]/g, '').length >= 2) vals.add(t);
  }
  const prosePanels = ['today.overnight', 'today.read', 'today.rates'];
  const proseText = prosePanels
    .map(id => (document.querySelector(`[data-panel-id="${id}"]`) || {}).textContent || '')
    .join('\\n');
  /*  ★ 예외 상자(`sel`) 안의 잎은 **따로** 센다 — 빼기만 하면 예외가 몇 줄인지
      아무도 모르고, 그러면 그 상자가 자라도 자가 조용하다. */
  const exempt = new Set(
    [...document.querySelectorAll(sel)].flatMap(el => leaves(el)));
  const all = leaves(document.body).filter(el => !exempt.has(el))
    .map(el => (el.textContent || '').trim());
  const inBox = [...exempt].map(el => (el.textContent || '').trim())
    .filter(t => NUM.test(t) && t.replace(/[^\\d]/g, '').length >= 2);
  const out = [];
  for (const v of vals) {
    out.push({
      v,
      structured: all.filter(t => t === v).length,
      exempt: inBox.filter(t => t === v).length,
      prose: proseText.split(v).length - 1,
    });
  }
  return {rows: out, exemptCount: inBox.length};
}"""

ALIGN_JS = """() => {
  const snap = document.querySelector('[data-panel-id="today.snapshot"]');
  if (!snap) return null;
  const body = snap.querySelector('[data-panel-body]');
  const rows = [];
  for (const grid of body.querySelectorAll('div')) {
    if (getComputedStyle(grid).display !== 'grid') continue;
    [...grid.children].forEach((cell, i) => {
      const leaves = [...cell.querySelectorAll('*')].filter(
        e => e.children.length === 0 && (e.textContent || '').trim());
      if (!leaves.length) return;
      const lab = leaves[0];
      const rg = document.createRange();
      rg.selectNodeContents(lab);
      const lvl = leaves[1] ? leaves[1].getBoundingClientRect() : null;
      const chg = leaves[2] ? leaves[2].getBoundingClientRect() : null;
      //  수가 **제 슬롯 밖으로** 나갔나 — 슬롯은 수 글자의 부모(고정 폭 VStack)다.
      const over = (e) => {
        if (!e) return 0;
        const box = e.parentElement.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return Math.max(0, Math.round((r.width - box.width) * 10) / 10);
      };
      rows.push({
        slot: i % 2,
        label: lab.textContent.trim(),
        lvlOver: over(leaves[1]),
        chgOver: over(leaves[2]),
        lvlText: leaves[1] ? leaves[1].textContent.trim() : '',
        lines: rg.getClientRects().length,
        labRight: lab.getBoundingClientRect().right,
        lvlLeft: lvl ? lvl.left : null,
        lvlRight: lvl ? lvl.right : null,
        chgRight: chg ? chg.right : null,
        h: Math.round(cell.getBoundingClientRect().height),
      });
    });
  }
  return {rows, h: Math.round(snap.getBoundingClientRect().height)};
}"""

WORST_JS = """(worst) => {
  const snap = document.querySelector('[data-panel-id="today.snapshot"]');
  if (!snap) return 0;
  const body = snap.querySelector('[data-panel-body]');
  const UNITS = ['계약', 'bp', '%'];
  const tailOf = (t) => UNITS.find(u => t.endsWith(u)) || "";
  let n = 0;
  for (const grid of body.querySelectorAll('div')) {
    if (getComputedStyle(grid).display !== 'grid') continue;
    for (const cell of grid.children) {
      const ls = [...cell.querySelectorAll('*')].filter(
        e => e.children.length === 0 && (e.textContent || '').trim());
      if (ls.length < 2) continue;
      const key = cell.getAttribute("data-row") || ls[0].textContent.trim();
      const w = worst[key];
      if (!w) continue;
      if (w.level) {
        ls[1].textContent = w.level + tailOf(ls[1].textContent.trim()); n += 1;
      }
      if (ls[2] && w.change) {
        ls[2].textContent = w.change + tailOf(ls[2].textContent.trim()); n += 1;
      }
    }
  }
  return n;
}"""

#   ★★★ **가로 스크롤은 세로와 달리 아무도 안 찾는다** — 오른쪽 끝 열이 조용히
#   잘린다. `<main>` 이 없는 앱이라(실측 2026-11-20) 구르는 상자를 뿌리로 잡고
#   **그 안의 모든 칸**을 센다.
#   ⚠ **`overflow-x: visible` 인 칸은 안 센다** — 밖으로 나가도 가리는 게 없다.
#   ⚠ 눈에 안 보이는 칸(`clientWidth <= 1`)은 뺀다 — `isLabelHidden` 로 숨긴 이름표가
#     1→25px 로 잡혀 거짓 빨강을 준다(실측: 아카이브의 「찾기」).
HSCROLL_JS = """(allow) => {
  const root = document.querySelector('main')
    || document.querySelector('.astryx-layout-content') || document.body;
  const bad = [];
  for (const el of root.querySelectorAll('*')) {
    const dx = el.scrollWidth - el.clientWidth;
    //  ★★★ **「넘쳤나」가 아니라 「가려지나」를 묻는다.** `overflow-x: visible` 인 칸은
    //    자식이 밖으로 나가도 **아무것도 안 가린다** — Astryx `Table` 은 일부러 카드
    //    가장자리까지 ±12px 흘러나간다(실측 2026-11-23: 표 상자 25~1415, 담는 칸
    //    37~1403 · 표 자체는 1,366 으로 **딱 맞고** 구르지도 잘리지도 않는다).
    //    그것까지 빨갛게 하면 다음 사람이 **열 폭을 깎아** 초록을 얻고(해 봤다 — 표가
    //    오른쪽에 24px 빈 자리를 남겼다) 진짜 잘림은 그대로 남는다.
    const ox = getComputedStyle(el).overflowX;
    const hides = ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip';
    const p = el.closest('[data-panel-id]');
    const name = {tag: el.tagName, cls: (el.className || '').toString().split(' ')[0],
                  panel: p ? p.getAttribute('data-panel-id') : null};
    //  (a) 가려짐
    if (dx > 0 && hides && el.clientWidth > 1) {
      bad.push({...name, why: 'hidden', dx, cw: el.clientWidth, sw: el.scrollWidth});
      continue;
    }
    //  (b) 삐져나감 — 제일 가까운 **카드/패널** 상자를 좌우로 얼마나 벗어났나.
    if (el.clientWidth <= 1) continue;
    const card = el.parentElement
      ? el.parentElement.closest('.astryx-card, [data-panel-id]') : null;
    if (!card || card === el) continue;
    const a = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (a.width === 0 || a.height === 0) continue;
    const out = Math.max(c.left - a.left, a.right - c.right);
    if (out > allow) {
      bad.push({...name, why: 'bleed', dx: Math.round(out * 10) / 10,
                cw: Math.round(a.width), sw: Math.round(c.width)});
    }
  }
  return bad;
}"""

#   ★ 오른쪽 칸의 최악 — 캡까지 채운 본 콜 + **슬리브 다섯이 모두 뷰**.
#   모델 글은 길이가 날마다 다르다 ⇒ **캡으로** 재야 「오늘은 들어갔다」가 아니라
#   「어떤 날도 들어간다」를 말할 수 있다.
TICKET_JS = """(t) => {
  const p = document.querySelector('[data-panel-id="today.rates"]');
  if (!p) return 0;
  const kids = [...p.querySelector('[data-panel-body]').children[0].children];
  let n = 0;
  const h1 = p.querySelector('h1');
  if (h1) { h1.textContent = t.trade; n += 1; }
  //  본문 토막 — 테제 · 근거 셋 · 무효화 차례로 꽂는다.
  const texts = kids.filter(k => k.tagName !== 'H1');
  const thesis = texts[0];
  if (thesis) { thesis.textContent = t.thesis; n += 1; }
  const rats = p.querySelectorAll('[data-rationale]');
  rats.forEach((el, i) => { el.textContent = t.rationale[i] || t.rationale[0]; n += 1; });
  const inv = p.querySelector('[data-invalidation]');
  if (inv) { inv.textContent = t.invalidation; n += 1; }
  const rows = p.querySelectorAll('[data-sleeve]');
  rows.forEach((el, i) => {
    const w = t.sleeves[i] || t.sleeves[0];
    const leaves = [...el.querySelectorAll('*')].filter(
      e => e.children.length === 0);
    if (leaves[1]) leaves[1].textContent = w.line;
    if (leaves[2]) leaves[2].textContent = w.key;
    n += 1;
  });
  return n;
}"""

SCROLL_JS = """() => {
  let box = null;
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.clientHeight > 200) {
      if (!box || el.clientHeight > box.clientHeight) box = el;
    }
  }
  (box ?? document.scrollingElement).scrollTop = 1e6;
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--w', type=int, default=1920)
    ap.add_argument('--h', type=int, default=1080)
    ap.add_argument('--plant-page', choices=('skip', 'overflow', 'pager'),
                    help='심은 결함: 쪽 검사 셋이 **우는지** 본다')
    ap.add_argument('--late-font', type=int, default=0, metavar='MS',
                    help='서체 요청을 MS 밀리초 붙들었다 놓는다 — 서체가 **잰 뒤에** 오는 '
                         '아침을 흉내 낸다. 그래도 넘침 0 이어야 한다')
    ap.add_argument('--plant-stale', action='store_true',
                    help='심은 결함: 아이 하나를 40px 키워 **묵은 캐시**를 만든다')
    ap.add_argument('--plant-odd', type=int, default=0, metavar='N',
                    help='심은 결함: 어긋난 줄 N 개짜리 출처 글을 넣어 자가 우는지 본다')
    ap.add_argument('--worst', action='store_true',
                    help='3년 최악의 수를 꽂고 다시 잰다 (today_worst_case.json)')
    a = ap.parse_args(argv)
    worst = ticket = None
    if a.worst:
        _fx = json.loads(WORST_FILE.read_text(encoding='utf-8'))
        worst, ticket = _fx['rows'], _fx.get('ticket')

    bad: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={'width': a.w, 'height': a.h})
        if a.late_font:
            import time as _t
            _t0 = _t.time()
            #  서체 요청을 붙들었다 놓는다 — 쪽이 **대체 서체로 먼저 서고** 뒤에 바뀐다.
            pg.route(
                '**/*.{woff,woff2,ttf,otf}',
                lambda r: (
                    _t.sleep(max(0.0, a.late_font / 1000 - (_t.time() - _t0))),
                    r.continue_(),
                ),
            )
        for route in ROUTES:
            try:
                r = pg.goto(f'{a.base}/{route}', wait_until='networkidle', timeout=60_000)
            except Exception as e:  # noqa: BLE001 — 안 떠 있는 것과 통과를 안 섞는다
                print(f'STOP 서버에 못 붙었다 ({a.base}) — {e}')
                br.close()
                return 2
            #  ★ 서체가 **다 온 뒤에** 잰다. 안 그러면 늦은 서체가 글을 늘려도 조용하다.
            try:
                pg.wait_for_function(FONTS_READY_JS, timeout=30_000)
            except Exception:  # noqa: BLE001 — 서체가 없는 쪽도 있다
                pass
            pg.wait_for_timeout(400)
            if a.plant_stale and route == 'today/home':
                pg.evaluate(PLANT_STALE_JS)
                pg.wait_for_timeout(900)
            if r is None or r.status >= 400:
                print(f'STOP {route} 가 {r.status if r else "무응답"} 로 답했다')
                br.close()
                return 2
            pg.wait_for_timeout(500)

            #  ① 넘침 — 창(오너가 0 을 요구한 수) **과** 구르는 상자(실제로 접히는 자리).
            o = pg.evaluate(OVERFLOW_JS)
            print(
                f'{route} {a.w}x{a.h} — 창 넘침(documentElement.scrollHeight − innerHeight) '
                f'**{o["win"]}** · 구르는 상자 {o["boxTag"]} 세로 {o["boxDy"]} 가로 {o["boxDx"]}'
            )
            if o['win'] != 0:
                bad.append(f'{route}: 창이 {o["win"]}px 넘친다 — 0 이어야 한다')
            if o['boxDy']:
                bad.append(
                    f'{route}: 쪽 상자가 {o["boxDy"]}px 구른다 — 긴 목록은 **제 패널 안에서만** 구른다'
                )
            over = [s for s in pg.evaluate(SECTIONS_JS, a.h) if s['over'] > 0]
            for s in over:
                print(f'    접힌 칸 — {s["what"]!r} 밑변 {s["bottom"]} (첫 창 밖 +{s["over"]})')

            #  ② 허락된 칸만 구른다.
            for x in pg.evaluate(PANEL_SCROLL_JS):
                if x['dy'] > 0 and x['id'] not in MAY_SCROLL:
                    bad.append(
                        f'{route}: 패널 {x["id"]} 몸통이 {x["dy"]}px 구른다 — '
                        f'구를 수 있는 칸은 {sorted(MAY_SCROLL)} 뿐이다'
                    )
                elif x['dy'] > 0:
                    print(f'    제 안에서 구른다(허락됨) — {x["id"]} +{x["dy"]}')

            #  ③ 가로 넘침 — **모든 칸**이 제 폭 안에 있나.
            hs = pg.evaluate(HSCROLL_JS, BLEED_ALLOW)
            print(f'    가로 — 어긴 칸 {len(hs)} (가려짐 '
                  f'{sum(1 for x in hs if x["why"] == "hidden")} · 삐져나감 '
                  f'{sum(1 for x in hs if x["why"] == "bleed")})')
            for x in hs:
                if x['why'] == 'hidden':
                    bad.append(
                        f'{route}: {x["tag"]}.{x["cls"]} [{x["panel"]}] 가 가로로 '
                        f'{x["dx"]}px **가려진다** ({x["cw"]}→{x["sw"]}) — 스크롤바가 서든 '
                        '안 서든 내용이 감춰진다'
                    )
                else:
                    bad.append(
                        f'{route}: {x["tag"]}.{x["cls"]} [{x["panel"]}] 가 카드 밖으로 '
                        f'{x["dx"]}px **삐져나갔다** (칸 {x["cw"]} · 카드 {x["sw"]}) — '
                        f'허용은 {BLEED_ALLOW}px(Astryx Table full-bleed)뿐이다'
                    )

            if route != 'today/home':
                continue

            #  ④ 열 폭 — 왼·오른이 **박힌 400**. 「남은 것」이 되면 운다.
            for pid in ('today.snapshot', 'today.rates'):
                loc = pg.locator(f'[data-panel-id="{pid}"]')
                if loc.count() != 1:
                    print(f'STOP 손잡이({pid})가 {loc.count()}개다 — 재는 자리가 없다')
                    br.close()
                    return 2
                box = loc.bounding_box()
                assert box is not None
                if abs(box['width'] - COL_W) > 1:
                    bad.append(
                        f'{pid} 폭이 {box["width"]:.0f} 다 — {COL_W} 이어야 한다'
                        '(옆 칸의 flex 기준이 max-content 라 같이 줄어든 것이다)'
                    )
                else:
                    print(f'    열 폭 — {pid} {box["width"]:.0f}')

            #  ⑤ 첫 창(굴리기 **전**) — 적어 둔 글자가 전부 h 안에 있나.
            want = [
                ('배지', pg.get_by_text('장전', exact=False)),
                #   머리글은 **첫 h1** 이다(둘째 h1 은 RATES VIEW 의 콜이다).
                ('머리글', pg.locator('h1')),
                ('SNAPSHOT', pg.get_by_text('SNAPSHOT', exact=True)),
                #   ★ 손잡이로 집는다 — 글자로 집으면 패널 ⓘ 의 설명문까지 걸린다(실측).
                ('외인 3선', pg.locator('[data-row="fut3y"]')),
                ('LOOKING AHEAD', pg.get_by_text('LOOKING AHEAD', exact=True)),
                ('OVERNIGHT', pg.get_by_text('OVERNIGHT', exact=True)),
                ('READ', pg.get_by_text('READ', exact=True)),
                ('RATES VIEW', pg.get_by_text('RATES VIEW', exact=True)),
                #   ★ 근거는 이제 「III 글…」 **한 흐름**이라 글자로 못 집는다 — 손잡이로
                #      셋째를 집는다. 셋이 다 창 안이라는 뜻은 셋째가 창 안이라는 것.
                ('근거 III', pg.locator('[data-rationale]').nth(2)),
                #   ⛔ 「지난 장전 뷰」 링크를 뺐다 [OWNER 2026-11-23] — 아카이브로 가는 길은
                #      내비의 탭이 받고, 그 탭은 **접힌 메가 메뉴 안**이라 첫 창에 상자가
                #      없다(실측). 그래서 이 목록이 아니라 ROUTES 가 `today/archive` 를
                #      직접 열어 그 길이 사는지를 본다.
            ]
            for name, loc in want:
                el = loc.first
                if el.count() == 0:
                    bad.append(f'첫 창에 「{name}」 가 **없다**')
                    continue
                b = el.bounding_box()
                if b is None:
                    bad.append(f'「{name}」 가 안 보인다(상자가 없다)')
                elif b['y'] + b['height'] > a.h:
                    bad.append(f'「{name}」 가 {b["y"] + b["height"]:.0f}px 로 첫 창({a.h}) 밖이다')
                else:
                    print(f'    첫 창 — {name} 밑변 {b["y"] + b["height"]:.0f} ≤ {a.h}')

            #  ⑥ ★★★ 수가 **구조화된 칸에서 한 번만** 섰나.
            got = pg.evaluate(NUMBERS_JS, EVIDENCE_SEL)
            if got is None:
                bad.append('SNAPSHOT 이 없어서 수를 못 셌다')
            else:
                nums, n_ex = got['rows'], got['exemptCount']
                dup = [n for n in nums if n['structured'] != 1]
                in_prose = [n for n in nums if n['prose'] > 0]
                print(
                    f'    수 — SNAPSHOT 에 {len(nums)}개 · 구조화된 칸에서 두 번 선 것 '
                    f'{len(dup)}개 · 이름 붙인 예외({EVIDENCE_SEL}) {n_ex}줄'
                )
                for n in dup:
                    bad.append(
                        f'수 {n["v"]!r} 가 구조화된 칸에 {n["structured"]}번 섰다 — 한 번이어야 한다'
                    )
                #  ★ 예외가 **자라면 운다** — 「예외 하나」가 규칙을 먹는 길을 막는다.
                if n_ex > EVIDENCE_MAX:
                    bad.append(
                        f'이름 붙인 예외가 {n_ex}줄이다 — {EVIDENCE_MAX}줄까지다'
                        f'(근거 그림 두 줄). 늘리려면 오너 결정이다'
                    )
                #  ★ 예외 안의 수는 **SNAPSHOT 의 그 수여야** 한다 — 아무 수나 숨기는
                #    자리가 아니다.
                for n in nums:
                    if n['exempt'] and n['structured'] != 1:
                        bad.append(f'예외 안의 수 {n["v"]!r} 가 SNAPSHOT 에 한 번 안 섰다')
                #   산문의 되풀이는 **보고만** 한다 — 고칠 자리가 화면이 아니라 생성기다.
                if in_prose:
                    print(
                        f'    ⬜ 글(OVERNIGHT·READ·RATES)이 같은 수를 또 적은 것 {len(in_prose)}개: '
                        + ' · '.join(n['v'] for n in in_prose[:8])
                    )

            #  ⑧ ★★★ SNAPSHOT 의 수 열 · 이름 접힘 · 슬롯 넘침 · 칸 키 — **같이** 센다.
            if worst is not None:
                n_set = pg.evaluate(WORST_JS, worst)
                n_tk = pg.evaluate(TICKET_JS, ticket) if ticket else 0
                pg.wait_for_timeout(150)
                print(f'    최악 — 수 칸 {n_set}개 · 티켓 {n_tk}칸에 캡까지 꽂았다')
                if n_set == 0:
                    bad.append('최악의 수를 한 칸도 못 꽂았다 — 고정물의 열쇠가 이름과 안 맞는다')
            al = pg.evaluate(ALIGN_JS)
            if al is None:
                print('    정렬 — SNAPSHOT 이 없다(지난 글이면 정상)')
            else:
                rows = al['rows']
                for r in rows:
                    for key, what in (('lvlOver', '수준'), ('chgOver', '변화')):
                        if r[key] > 0:
                            bad.append(
                                f'{r["label"]!r} 의 {what} {r.get("lvlText", "")!r} 가 제 슬롯을 '
                                f'{r[key]}px 넘쳤다 — 슬롯 안에 들어와야 한다'
                            )
                    if r['lines'] > 1:
                        bad.append(
                            f'이름 {r["label"]!r} 가 {r["lines"]}줄로 접혔다 — '
                            '한 줄이어야 한다(줄이려면 `_brief.ts::SHORT_LABEL`)'
                        )
                    if r['lvlLeft'] is not None and r['labRight'] > r['lvlLeft'] + 0.5:
                        bad.append(
                            f'이름 {r["label"]!r} 가 수 슬롯을 침범했다 '
                            f'({r["labRight"]:.1f} > {r["lvlLeft"]:.1f})'
                        )
                devs = []
                for slot in (0, 1):
                    for name, key in (('수준', 'lvlRight'), ('변화', 'chgRight')):
                        xs = [r[key] for r in rows if r['slot'] == slot and r[key] is not None]
                        if len(xs) < 2:
                            continue
                        dev = max(xs) - min(xs)
                        devs.append((slot, name, dev))
                        if dev > ALIGN_MAX_DEV:
                            bad.append(
                                f'자리{slot} {name} 칸의 오른쪽 끝 편차가 {dev:.1f}px 다 '
                                f'— {ALIGN_MAX_DEV}px 까지다'
                            )
                print(
                    '    정렬 — '
                    + ' · '.join(f'자리{s_} {n} {d:.1f}px' for s_, n, d in devs)
                    + f" · 줄 키 최대 {max(r['h'] for r in rows)}"
                )
                if al['h'] > SNAPSHOT_MAX_H:
                    bad.append(
                        f'SNAPSHOT 이 {al["h"]}px 다 — {SNAPSHOT_MAX_H}px 까지다'
                        '(이름이 접혔거나 슬롯이 넓어진 것이다)'
                    )
                else:
                    print(f'    키 — SNAPSHOT {al["h"]} ≤ {SNAPSHOT_MAX_H}')

                #  ⑧b **출처 줄** — 폭과 접힘을 직접.
                plant = ''
                if a.plant_odd:
                    plant = '2026-11-20 종가 · ' + ' · '.join(
                        f'{x} 11-23' for x in PLANT_NAMES[:a.plant_odd])
                sl = pg.evaluate(SOURCE_JS, plant)
                if sl is None:
                    bad.append('SNAPSHOT 출처 줄을 못 찾았다')
                else:
                    if sl['w'] > SOURCE_MAX_W:
                        bad.append(
                            f'출처 줄이 {sl["w"]}px 다 — {SOURCE_MAX_W}px 까지다'
                            f'(머리 행이 접힌다 · 머리 {sl["head"]} · 카드 {sl["card"]})'
                        )
                    if sl['h'] > SOURCE_MAX_H:
                        bad.append(
                            f'출처 줄이 {sl["h"]}px — **접혔다**(한 줄 {SOURCE_MAX_H}px)'
                        )
                    if sl['w'] <= SOURCE_MAX_W and sl['h'] <= SOURCE_MAX_H:
                        print(f'    출처 — {sl["w"]}px ≤ {SOURCE_MAX_W} · 한 줄'
                              f' · 「{sl["text"]}」')

                #  ⑧c **쪽** — 모든 쪽을 돌며 셋을 센다(위 ★★★).
                tabs = pg.locator(
                    '[data-panel-id="today.read"] [data-panel-head] [role="radio"]')
                names = [t.strip() for t in tabs.all_inner_texts() if t.strip()]
                for nm in names or ['(하나)']:
                    if names:
                        pg.locator(
                            '[data-panel-id="today.read"] [data-panel-head]'
                        ).get_by_text(nm, exact=True).click()
                        pg.wait_for_timeout(450)
                    seen: list[str] = []
                    first = pg.evaluate(READ_PAGE_JS)
                    if first is None:
                        bad.append('READ 패널을 못 찾았다')
                        break
                    if a.plant_page:
                        pg.evaluate(PLANT_PAGE_JS, a.plant_page)
                        pg.wait_for_timeout(700)
                    hops = 0
                    while True:
                        d = pg.evaluate(READ_PAGE_JS)
                        if d is None:
                            bad.append(f'READ 「{nm}」 가 쪽을 넘기다 사라졌다')
                            break
                        seen += d['items']
                        if d['over'] > 0:
                            bad.append(
                                f'READ 「{nm}」 {d["label"]} 쪽이 {d["over"]}px 넘친다'
                            )
                        if d['label'] == '1/1' and d['pager']:
                            bad.append(f'READ 「{nm}」 는 쪽이 하나인데 쪽단추가 있다')
                        if not pg.evaluate(READ_NEXT_JS):
                            break
                        pg.wait_for_timeout(450)
                        hops += 1
                        if hops > 20:
                            bad.append(f'READ 「{nm}」 쪽이 20 을 넘는다 — 멈춘다')
                            break
                    want = first['total']
                    if want and len(set(seen)) != want:
                        bad.append(
                            f'READ 「{nm}」 모든 쪽을 합쳐도 덩이가 {len(set(seen))}/{want}'
                            ' — 어느 쪽에도 안 선 것이 있다'
                        )
                    if len(seen) != len(set(seen)):
                        bad.append(
                            f'READ 「{nm}」 같은 덩이가 두 쪽에 섰다'
                            f'({len(seen) - len(set(seen))}개)'
                        )
                    if want and len(set(seen)) == want and len(seen) == len(set(seen)):
                        print(f'    쪽 — 「{nm}」 덩이 {want} 가 빠짐 0 · 겹침 0 으로 선다')
            #  ⑨ 굴린 뒤 — 쪽이 **안 움직인다**(붙박이가 필요 없는 까닭).
            head = pg.locator('[data-panel-id="today.head"]')
            before = head.bounding_box()
            assert before is not None
            pg.evaluate(SCROLL_JS)
            pg.wait_for_timeout(400)
            after = head.bounding_box()
            if after is None:
                bad.append('굴린 뒤 머리 줄이 사라졌다')
            else:
                moved = after['y'] - before['y']
                if abs(moved) > 1:
                    bad.append(
                        f'굴렸더니 머리 줄이 {moved:+.0f}px 움직였다 — 쪽은 안 굴러야 한다'
                    )
                print(f'    굴린 뒤 머리 줄 움직임 {moved:+.0f}')
        br.close()

    #  보고서 — 크기마다 제 열쇠. 최악 판은 따로 적는다(평소 판을 안 덮는다).
    key = f'{a.w}x{a.h}' + ('@worst' if a.worst else '') + ('@latefont' if a.late_font else '') + ('@stale' if a.plant_stale else '') + (f'@plant-{a.plant_page}' if a.plant_page else '')
    doc = {}
    if REPORT.exists():
        try:
            doc = json.loads(REPORT.read_text(encoding='utf-8'))
        except json.JSONDecodeError:
            doc = {}
    doc[key] = {'fail': bad, 'at': f'{a.w}x{a.h}', 'worst': bool(a.worst)}
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding='utf-8')

    for m in bad:
        print(f'  STOP {m}')
    print(f'{a.w}x{a.h} — 어긴 자리 {len(bad)} · 보고서 {REPORT.name}[{key}]')
    return 1 if bad else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
