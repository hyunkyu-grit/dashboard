# -*- coding: utf-8 -*-
"""CALENDAR 세 탭 — **한 창에 들어가나** · **아무것도 가려지지 않나**.

    python tools/check_cal_tabs.py                      # **이 트리의 한 포트** · 1920x911
    python tools/check_cal_tabs.py --w 1440 --h 810     # 둘째 과녁

[OWNER 2026-11-24] 「the owner's real viewport is 1920x911 (innerHeight 911, outerWidth
1920, DPR 1). Add 1920x911 as the primary target; keep 1440x810 as secondary」
[OWNER 2026-11-24] 「Empty MAY_SCROLL. No panel may scroll inside, in either direction」.

── 가로 넘침의 **정의**(`tools/check_today_rail.py` 에서 그대로 받았다) ──────────
「창이 가로로 구르나」만 재면 **아무것도 안 잡힌다** — 이 앱은 창이 안 구르고, 가려지는
일은 전부 **안쪽**에서 난다. 둘 중 **하나라도** 참이면 실패다:

  (a) **가려짐** — `overflow-x` 가 `auto|scroll|hidden|clip` 인 칸의
      `scrollWidth > clientWidth`. 그 칸은 내용을 **감추고 있다**(스크롤바와 무관).

  (b) **삐져나감** — 눈에 보이는 칸의 상자가 **제일 가까운 카드/패널 상자**를 좌우로
      `BLEED_ALLOW`(12px)보다 더 벗어남. `overflow: visible` 이면 (a) 가 조용하므로
      이 쪽으로 잡는다.

  ⚠ 허용값 12px 은 Astryx `Table` 의 **일부러인 full-bleed** 다. 그것까지 빨갛게 하면
    다음 사람이 **열 폭을 깎아** 초록을 얻고 진짜 잘림은 그대로 남는다.

── 세로는 **창도 상자도 0** ─────────────────────────────────────────────────────
[OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데」 + [OWNER 2026-11-03] 「상자 안 스크롤
유지」였다. ⇒ [OWNER 2026-11-24] **둘째 조항이 닫혔다** — 창도 상자도 안 구른다.
⚠ 들어가지 않는 표는 **들어가는 줄만** 세우고 제목 줄에 「N more」를 적는다. 줄 수는
  화면이 **잰 몸통 높이**에서 내고(`cal/_FitRows.ts`), 이 자가 「보인 줄/전체 줄」을 센다.
"""

from __future__ import annotations

import argparse
import os
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

ROUTES = ['cal/events', 'cal/moef', 'cal/bok']

#   카드 밖으로 흘러 나가도 되는 폭 — Astryx `Table` 의 full-bleed(위 ⚠).
BLEED_ALLOW = 12.0

#   ★★★ **구르는 판이 하나도 없다** [OWNER 2026-11-24 「Empty MAY_SCROLL. No panel may
#     scroll inside, in either direction」]. 들어가지 않는 표는 **들어가는 줄만** 세우고
#     제목 줄에 「N more」를 적는다 — 줄 수는 **잰 몸통 높이**에서 난다.
#   ⚠ 이 집합을 다시 채우려면 **오너 결정**이다. 비어 있는 것이 규칙이고, 한 줄이라도
#     들어오면 「상자 안 스크롤」이 조용히 다시 전부가 된다.
MAY_SCROLL: set[str] = set()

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

HSCROLL_JS = """(allow) => {
  const root = document.querySelector('main')
    || document.querySelector('.astryx-layout-content') || document.body;
  const bad = [];
  for (const el of root.querySelectorAll('*')) {
    const dx = el.scrollWidth - el.clientWidth;
    const ox = getComputedStyle(el).overflowX;
    const hides = ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip';
    const p = el.closest('[data-panel-id]');
    const name = {tag: el.tagName, cls: (el.className || '').toString().split(' ')[0],
                  panel: p ? p.getAttribute('data-panel-id') : null};
    if (dx > 0 && hides && el.clientWidth > 1) {
      bad.push({...name, why: 'hidden', dx, cw: el.clientWidth, sw: el.scrollWidth});
      continue;
    }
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

#   ★ 판마다 **보인 줄 · 전체 줄 · 구름 · 빈자리**. 「빈자리」는 몸통 높이에서 내용이
#     쓴 높이를 뺀 것이다 — 줄을 잘라 놓고 아래가 텅 비면 자른 것이 헛일이다.
PANEL_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('[data-panel-id]')) {
    const body = el.querySelector('[data-panel-body]');
    const r = el.getBoundingClientRect();
    const t = el.querySelector('table');
    const title = el.querySelector('[data-panel-head]');
    const more = title ? /(\\d+) more/.exec(title.textContent || '') : null;
    const shown = t ? t.querySelectorAll('tbody tr').length : null;
    out.push({
      id: el.getAttribute('data-panel-id'),
      dy: body ? body.scrollHeight - body.clientHeight : 0,
      dx: body ? body.scrollWidth - body.clientWidth : 0,
      w: Math.round(r.width), h: Math.round(r.height),
      shown,
      total: shown == null ? null : shown + (more ? Number(more[1]) : 0),
      //  ★ 빈자리 — **마지막 내용의 밑변**부터 몸통 밑변까지. `clientHeight −
      //    scrollHeight` 는 안쪽이 `height:100%` 로 늘어나므로 **언제나 0** 이다.
      blank: body ? (() => {
        const b = body.getBoundingClientRect();
        let low = b.top;
        for (const el of body.querySelectorAll('tr, svg, p, span, button')) {
          const r = el.getBoundingClientRect();
          if (r.height > 0 && r.bottom > low) low = r.bottom;
        }
        return Math.max(0, Math.round(b.bottom - low));
      })() : null,
    });
  }
  return out;
}"""

#   ★ 말풍선이 **모든 줄·막대·스파크라인**에 붙었나. 붙는 길이 셋이라(네이티브 `<title>` ·
#     `aria-label` · Astryx `Tooltip` 의 `aria-describedby`) 셋을 다 센다.
#   ★★★ **계산된 방향색**을 센다. 토큰 «글자»만 대사하면 한 칸도 안 물든 채 초록이
#     난다 — 실측 2026-11-24: StyleX 가 낸 클래스가 `.astryx-text` 에 밀려 세 탭의
#     방향 수가 **전부 회색**이었고 글자 가드는 통과했다.
#   ⚠ 「몇 개가 빨강이냐」는 그날 자료에 달렸다 ⇒ **0 이냐 아니냐**만 본다. 0 이면
#     색 규약이 통째로 죽은 것이고, 그건 자료와 무관하게 결함이다.
#
#   ★★★ **과녁이 두 번 옮겼고 지금은 다시 «글자»다** — 아래 순서가 그 기록이다.
#     ⒈ ~2026-11-30: 글자가 물들었나.
#     ⒉ 2026-11-30: [OWNER 「no coloured text — colour lives in the cell tint」] ⇒ 바탕.
#     ⒊ **2026-12-01 09:27 에 오너가 그 지시를 뒤집었다** — 「change values are coloured
#        — favourable green, unfavourable red … replaces the 2026-11-05 "no coloured
#        text" rule」(`docs/OWNER_RULES.md` §2.1). **CALENDAR 만 ⒉ 에 남아 있었다**:
#        실측 2026-12-02 — 세 탭의 물든 글자 **0** · 물든 칸 17·15·19.
#        [OWNER 2026-12-02 1.1] 「§2.1 wins … Update clause ② and any guard pinning
#        background tint to assert text color instead; tint stays only for heatmap cells」
#     ⇒ 지금 과녁:
#       ① 물든 **글자**가 0 이면 실패 — 색 규약이 통째로 죽은 것이다.
#       ② 변화 칸에 **바탕 틴트**가 하나라도 있으면 실패 — 틴트는 **열지도에만** 남는다.
#     ⚠ 이 자리를 고칠 때는 **심은 결함으로 빨개지는지** 보라 — 2026-11-30 판은 그걸
#       안 해서 ①②가 **둘 다 공허참**이었다(아래 ★★★★).
#
#   ★★★★ **그 첫 판이 둘 다 틀렸다 — 2026-11-30 되돌려 고침. 둘 다 «공허참»이다.**
#     ① 은 「바탕이 투명하지도 희지도 않은 칸」을 셌는데 거기엔 **막대·스파크라인·
#        감싼 칸**이 걸린다 ⇒ 틴트를 **전부 지워도 137개가 남아 초록**이다. 「무엇이
#        아닌 것」을 세면 과녁이 아니라 배경을 센다 ⇒ **`ToneNum` 이 남기는 `data-tint`
#        표식**을 센다(`app/(shell)/cal/_Tone.tsx`). 틴트가 없어지면 바로 0 이다.
#     ② 는 `getComputedStyle(el).color` 만 봤는데 **SVG 는 색을 `fill` 로 받는다** ⇒
#        이 가지가 가진 **단 하나의 물든 글자**(`_NetWeeks` 막대 값 라벨, 눈에 보이는
#        초록·빨강)를 **원리상 못 봤다**. `fill` 도 같이 읽는다.
#     ⇒ 자를 고치는 사람은 **그 자가 잡아야 할 결함을 하나 심어 보고** 빨개지는지 보라
#       (`CLAUDE.md` 「새 검사는 심은 결함에 빨개지는지 먼저 본다」). 이 자리에서
#       그걸 안 해서 두 번 틀렸다.
#   ⚠ 바탕 색은 토큰을 **알파 8~40%** 로 깐 것이라(`heat.ts::TINT_PCT`) 계산값이
#     토큰과 **안 같다** — 그래서 ① 은 색이 아니라 **표식**을 센다.
TONE_JS = """() => {
  //  ★ 토큰을 **직접 파싱하지 않는다** — 값이 `light-dark(#2f7d33,#90ca90)` 꼴이라
  //    hex 로 못 읽는다(실측 2026-11-24). 탐침을 띄워 **브라우저가 푼 색**을 받는다.
  const probe = document.createElement('span');
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  document.body.appendChild(probe);
  const resolve = (name) => {
    probe.style.color = `var(${name})`;
    return getComputedStyle(probe).color.replace(/\\s/g, '');
  };
  /*  ★★★ **탐침 자신을 검사한다 — 「못 푸는 토큰」이 조용히 과녁에서 빠지는 것을 막는다.**
   *
   *  까닭(2026-11-30 검토): 「토큰이 별칭을 벗으면 ② 가 초록으로 눈이 먼다」. 맞는 걱정인데
   *  고치는 길이 **토큰을 더 넣는 것이 아니다** — 실측해 보니 `--sr-good`/`--sr-bad` 는
   *  `theme/direction.css`(레거시 `apps/web`)에 있고 **이 앱에는 없다** ⇒ `var()` 가
   *  **되물림 색(검정)으로 풀린다**. 그걸 과녁에 넣었더니 평범한 검은 수가 전부 걸려
   *  **거짓 양성 346** 이 났다. ⇒ 못 푸는 토큰은 과녁을 **넓히는 게 아니라 망친다**.
   *
   *  그래서 **없는 이름을 일부러 하나 풀어** 바닥값을 잡고, 그 값과 같아진 토큰은
   *  「못 푼다」로 따로 모아 **자를 실패시킨다**. 토큰이 사라지거나 이름이 바뀌면 자가
   *  조용히 초록이 되는 대신 **그 사실을 말한다**. */
  const UNSET = resolve('--raven-no-such-token');
  const WANT = ['--color-text-success', '--color-text-error'];
  const target = new Set();
  const blind = [];
  for (const name of WANT) {
    const v = resolve(name);
    if (v === UNSET) blind.push(name);
    else target.add(v);
  }
  probe.remove();
  //  ① 물든 칸 — **부품이 남긴 표식**을 센다(배경이 아니다).
  const tinted = document.querySelectorAll('[data-panel-body] [data-tint]').length;
  //  ② 물든 **글자** — 글자를 든 잎만 보고 `color` 와 `fill` 을 **둘 다** 읽는다.
  //     SVG 는 `color` 가 아니라 `fill` 로 칠해지고, `<title>` 은 안 보이는 말풍선이다.
  let ink = 0;
  const inked = [];
  for (const el of document.querySelectorAll('[data-panel-body] *')) {
    if (el.children.length > 0) continue;
    if (el.tagName.toLowerCase() === 'title') continue;
    const txt = (el.textContent || '').trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    const paint = [cs.color, cs.fill].map((v) => (v || '').replace(/\\s/g, ''));
    if (paint.some((v) => target.has(v))) {
      ink += 1;
      if (inked.length < 6) inked.push(el.tagName + ' ' + txt.slice(0, 12));
    }
  }
  return {tokens: [...target], colored: tinted, inked: ink, inkedWhat: inked, blind};
}"""
#   ★ 과녁(어느 트리를 재나)은 `measure/base.py` 한 곳에서 온다 — 일곱 자가 그걸 쓴다.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'apps' / 'web' / 'measure'))
from base import measure_base  # noqa: E402

TIP_JS = """() => {
  const root = document.querySelectorAll('[data-panel-body]');
  const need = [];
  for (const body of root) {
    for (const el of body.querySelectorAll('svg, [tabindex=\"0\"], [data-cal-row]')) {
      //  ★ **눈에 안 보이는 칸은 안 센다.** `useTableSelection` 이 머리에 다는 빈
      //    체크칸(폭 0 짜리 `svg`)이 거짓 빨강을 준다 — 그 칸은 그림이 아니다.
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      //  ⚠ `aria-hidden` 인 막대도 **센다** — 옆에 수가 글자로 서 있어서 가려 둔 것일
      //    뿐이고, 말풍선은 그 막대에도 있어야 한다(감싼 칸의 `aria-describedby`).
      need.push(el);
    }
  }
  let withTip = 0;
  const naked = [];
  for (const el of need) {
    const ok = el.querySelector(':scope > title') != null
      || el.getAttribute('aria-label') != null
      || el.getAttribute('aria-describedby') != null
      || el.getAttribute('title') != null
      || el.closest('[aria-describedby],[title]') != null;
    if (ok) withTip += 1;
    else naked.push(el.tagName + '.' + (el.getAttribute('class') || '').split(' ')[0]);
  }
  return {of: need.length, withTip, naked: naked.slice(0, 8)};
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    #   ★★★ **기본값이 `:3179` 였다 — 그건 «본 체크아웃»이다.** 워크트리에서 돌리면
    #     이 자가 **남의 트리**를 재고 초록을 줬다(실측 2026-11-30: `s5-cal` 에서 돌렸는데
    #     판 셋에 `cal.bok.price 1872x486` 이 나왔다 — 이 트리의 그 판은 다섯이고 980 이다).
    #     `tools/target.py` 가 바로 이 사고 때문에 생겼고 이 자만 안 지나고 있었다.
    #     ⇒ `measure/base.py::measure_base()` 를 지난다 — 그 자가 `/api/gate-target` 으로
    #       서버에게 제 자리를 물어 **내 트리와 대사**하고, 어긋나면 rc 2 로 죽는다.
    ap.add_argument('--base', default=os.environ.get('CAL_BASE') or measure_base())
    #   ★ 기본값이 **오너의 실제 창**이다(실측 2026-11-24 · innerHeight 911 · DPR 1).
    ap.add_argument('--w', type=int, default=1920)
    ap.add_argument('--h', type=int, default=911)
    a = ap.parse_args(argv)

    bad: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={'width': a.w, 'height': a.h})
        for route in ROUTES:
            try:
                r = pg.goto(f'{a.base}/{route}', wait_until='networkidle', timeout=90_000)
            except Exception as e:  # noqa: BLE001 — 안 떠 있는 것과 통과를 안 섞는다
                print(f'STOP 서버에 못 붙었다 ({a.base}) — {e}')
                br.close()
                return 2
            if r is None or r.status >= 400:
                print(f'STOP {route} 가 {r.status if r else "무응답"} 로 답했다')
                br.close()
                return 2
            pg.wait_for_timeout(600)

            o = pg.evaluate(OVERFLOW_JS)
            print(
                f'{route} {a.w}x{a.h} — 창 넘침 **{o["win"]}** · '
                f'구르는 상자 {o["boxTag"]} 세로 {o["boxDy"]} 가로 {o["boxDx"]}'
            )
            if o['win'] != 0:
                bad.append(f'{route}: 창이 {o["win"]}px 넘친다 — 0 이어야 한다')
            if o['boxDy']:
                bad.append(
                    f'{route}: 쪽 상자가 {o["boxDy"]}px 구른다 — 긴 표는 **제 패널 안에서만** 구른다'
                )

            for x in pg.evaluate(PANEL_JS):
                rows = '' if x['shown'] is None else f' · 줄 {x["shown"]}/{x["total"]}'
                print(f'    판 {x["id"]} {x["w"]}x{x["h"]}{rows}'
                      f' · 구름 {x["dy"]}/{x["dx"]} · 빈자리 {x["blank"]}')
                #   ⚠ 가로 12px 은 Astryx `Table` 의 **일부러인 full-bleed** 다(머리글의 ⚠).
                #      가려지는 것이 아니라 카드 가장자리까지 흘러나가는 것이고, 칸 단위
                #      (a) 검사가 0 이라는 것이 그 증거다 ⇒ 그만큼은 세로와 달리 봐준다.
                for way, n, allow in (('세로', x['dy'], 0), ('가로', x['dx'], BLEED_ALLOW)):
                    if n > allow and x['id'] not in MAY_SCROLL:
                        bad.append(
                            f'{route}: 패널 {x["id"]} 몸통이 {way}로 {n}px 구른다 — '
                            '구를 수 있는 판은 **없다**'
                        )

            hs = pg.evaluate(HSCROLL_JS, BLEED_ALLOW)
            print(f'    가로 — 어긴 칸 {len(hs)} (가려짐 '
                  f'{sum(1 for x in hs if x["why"] == "hidden")} · 삐져나감 '
                  f'{sum(1 for x in hs if x["why"] == "bleed")})')
            for x in hs:
                if x['why'] == 'hidden':
                    bad.append(
                        f'{route}: {x["tag"]}.{x["cls"]} [{x["panel"]}] 가 가로로 '
                        f'{x["dx"]}px **가려진다** ({x["cw"]}→{x["sw"]})'
                    )
                else:
                    bad.append(
                        f'{route}: {x["tag"]}.{x["cls"]} [{x["panel"]}] 가 카드 밖으로 '
                        f'{x["dx"]}px **삐져나갔다** (칸 {x["cw"]} · 카드 {x["sw"]})'
                    )

            t = pg.evaluate(TIP_JS)
            print(f'    말풍선 — {t["withTip"]}/{t["of"]}')

            tone = pg.evaluate(TONE_JS)
            print(
                f'    방향색 — 물든 칸 {tone["colored"]}(`data-tint`) · '
                f'물든 글자 {tone["inked"]} (토큰 {tone["tokens"]})'
            )
            if tone['blind']:
                bad.append(
                    f'{route}: **자가 방향색 토큰을 못 푼다** {tone["blind"]} — '
                    '그 이름이 없어졌거나 바뀌었다. 과녁이 좁아진 채 초록이 나는 것을 '
                    '막으려고 실패시킨다(토큰을 고치거나 `WANT` 를 고쳐라)'
                )
            #   ★★★ **과녁이 2026-12-02 에 «바탕»에서 다시 «글자»로 돌아왔다** — 위 ②.
            if tone['inked'] == 0:
                bad.append(
                    f'{route}: 변화 값에 **글자색이 한 칸도 안 들어갔다** — '
                    f'토큰 {tone["tokens"]}. `OWNER_RULES` §2.1 '
                    '(클래스는 붙어도 밀릴 수 있다 — 계산된 색을 센다)'
                )
            if tone['colored'] > 0:
                bad.append(
                    f'{route}: **변화 칸에 바탕 틴트가 들었다** {tone["colored"]}칸 '
                    '(`data-tint`). 틴트는 **열지도 칸에만** 남는다 '
                    '(`fx/_MonthlyChange.tsx` 의 `mode === 'heat'`) — '
                    '목록형 표는 민무늬이고 색은 글자가 진다(`OWNER_RULES` §2.1)'
                )
            if t['of'] > 0 and t['withTip'] < t['of']:
                bad.append(
                    f'{route}: 말풍선 없는 그림/줄 {t["of"] - t["withTip"]}개 — {t["naked"]}'
                )
        br.close()

    if bad:
        print()
        for b in bad:
            print('FAIL ' + b)
        return 1
    print(f'\n세 탭 {a.w}x{a.h} — 창 넘침 0 · 가려짐 0 · 삐져나감 0 · 말풍선 전부')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
