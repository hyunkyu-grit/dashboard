# -*- coding: utf-8 -*-
"""**값 명세(manifest)** — 화면이 실제로 찍은 «패널·이름표·값·조작부»를 전부 뽑아 둔다.

    python apps/web/measure/manifest.py --tag main      # → docs/rebuild/inventory/<탭>.json
    python apps/web/measure/manifest.py --tag astryx    # → diag/manifest/astryx/<탭>.json
    python apps/web/measure/manifest.py --diff main astryx   # 비면 통과(rc 0)

왜 또 하나 있나 — `numbers.py` 는 **수 토막을 순서대로** 본다. 그래서 Astryx 재건처럼
**자리를 일부러 바꾸는** 세션에서는 전부 빨개진다(순서가 바뀌는 것이 목표다). 이 자는
같은 물음을 **자리와 무관하게** 묻는다:

    「이름표 → 값」의 **묶음(multiset)이 그대로인가 · 패널이 하나도 안 사라졌나」

⇒ 축 A(값·정의·단위·이름표·패널)는 이 자가 지키고, 축 B(배치·탭·밀도)는 **안 본다**.
  `numbers.py` 는 그대로 둔다 — 한 탭을 옮기기 **전후**로 옛 화면에서는 여전히 유효하다.

## 무엇을 열쇠로 쓰나

- **패널** = `.sr-panel` 의 제목 글자. 자리(어느 화면·어느 칸)는 **열쇠가 아니다**.
- **칸** = `표#머리줄서명 | 줄이름 | 열이름` → 찍힌 글자. 표가 어느 패널로 옮겨도 같다.
- **잎** = 표 밖의 보이는 글자(큰 수 띠·KPI·배지·축 라벨). 묶음으로만 센다.
- **조작부** = 버튼·탭·고르개·체크칸의 이름표와 **고를 수 있는 것들**.

shortcut: 제목이 같은 패널 둘은 한 바구니로 합친다 — 둘의 내용이 서로 **맞바뀌면** 못 잡는다.
          패널 제목에 `data-panel-id` 를 달면 그때 열쇠를 그것으로 올린다.

## 화면 목록은 **읽어 온다**

`lib/ia.ts` 의 50화면(+ `?v=` 속탭)을 **소스에서 센다**. ★ `numbers.py` 가 쓰는
`ROUTES` 에는 속탭이 **없다** — 그래서 `scan/ta?v=bars` 따위 일곱 화면은 수 기준선에
**한 번도 안 들어갔다**(실측 2026-11-16). 여기서는 들인다.
"""

from __future__ import annotations

import argparse
import collections
import hashlib
import json
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
REPO = WEB.parent.parent

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from dumpid import StaleBaseline, dump_id, stamp  # noqa: E402
from routes import ia_routes  # noqa: E402
from volatile import ATTR as VOL_ATTR, live_screens  # noqa: E402
from base import measure_base  # noqa: E402  — 과녁 주소는 **한 자리**에서

#   ★★★ [2026-11-30] 과녁이 **제품**이다 — 주소는 `measure/base.py` 한 자리에서 온다
#     (`text_guard` 가 5.4 S4 에서 먼저 옮겼고 이 셋만 남아 있었다). 앞 판의 기본값
#     `:3177` 은 **레거시 `@argus/web`** 이고 `measure_base()` 가 그 번호를 **거절한다** —
#     「기준선을 떴는데 다른 앱이었다」가 조용히 안 나게.
#   ⚠ `ARGUS_URL` 은 더 이상 안 읽는다. 워크트리에서는 `RAVEN_MEASURE_BASE` 다.
#   ⚠ 이 커밋 **앞의 기준선은 레거시 앱의 기준선**이고 폐기다 — 다시 떠야 한다.
BASE = measure_base()

#   ★★★ **「그리는 규칙」을 둘로 가른다.**
#
#   `dumpid.code_file`s 는 토큰·부품·서식기·레지스트리 **열한 개**를 한 해시로 묶고, 하나라도
#   바뀌면 대사를 거부한다(`_verify_code`). 그 규율은 **평소에는 옳다** — 규칙이 바뀐 채로
#   대사하면 「내 변경이 수를 움직였나」와 「규칙이 움직였나」가 한 줄에서 섞인다.
#
#   ⚠ 그런데 이 레인은 **그 규칙의 절반을 바꾸는 것이 목적**이다(배치층을 Astryx 로).
#     그대로 두면 첫 화면부터 영원히 rc 2 이고, 그러면 패리티를 **한 번도 못 잰다** —
#     장치가 있으나 마나가 된다.
#
#   ⇒ **찍히는 «글자»를 정하는 파일만** 엄격하게 본다(`FORMAT_FILES`). 소수 자리·부호·
#     천단위·단위·방향 이름이 거기서 나온다. 이 일곱이 그대로면 「같은 수는 같은 글자로
#     찍힌다」가 참이고, 그 위에서 배치가 바뀐 것은 **축 B 라 재는 대상이 아니다.**
#   ⚠ 배치층(`globals.css`·`DeltaCell` 따위)의 해시는 **버리지 않고 적는다** — 다른지
#     아닌지를 보고서가 말해야 한다. 조용히 넘기는 것과 적고 넘기는 것은 다르다.
FORMAT_FILES = [
    'lib/format.ts',            # 서식기 — 소수·부호·천단위
    'lib/registry.json',        # 계열별 소수·단위·방향
    'lib/data.ts',              # 값 입구 — 상태 넷을 정한다
    'components/prim/Unit.tsx',
    'components/prim/Num.tsx',
    'components/prim/Delta.tsx',
    'components/prim/Tint.tsx',
]


def format_id() -> str:
    """**찍히는 글자**를 정하는 파일들의 id. 없는 파일은 `-` 로 센다."""
    h = hashlib.sha256()
    for rel in FORMAT_FILES:
        f = WEB / rel
        h.update(rel.encode('utf-8'))
        h.update(hashlib.sha256(f.read_bytes()).digest() if f.exists() else b'-')
    return h.hexdigest()[:16]


def manifest_stamp() -> dict:
    """덤프 꼬리표 + **서식기 꼬리표**. 배치층 해시(`codeId`)도 같이 들고 다닌다."""
    return {**stamp(), 'formatId': format_id(), 'formatFiles': len(FORMAT_FILES)}


#   속탭(`?v=`) — **소스에서 읽는다.** 손으로 적으면 탭이 하나 늘 때 조용히 안 재진다.
_VIEWS = re.compile(r"const VIEWS\s*=\s*\[(.*?)\]\s*as const", re.S)
_VID = re.compile(r"id:\s*'([^']+)'")


def sub_views() -> dict[str, list[str]]:
    """`{'scan/ta': ['ta','bars','intraday'], …}` — **첫 번째(기본)는 뺀다**(맨 주소가 그것이다)."""
    out: dict[str, list[str]] = {}
    for p in sorted((WEB / 'app').rglob('page.tsx')):
        m = _VIEWS.search(p.read_text(encoding='utf-8'))
        if not m:
            continue
        ids = _VID.findall(m.group(1))
        if len(ids) < 2:
            continue
        #   `app/(shell)/scan/ta/page.tsx` → `scan/ta`
        rel = p.relative_to(WEB / 'app').as_posix().removesuffix('/page.tsx')
        rel = '/'.join(seg for seg in rel.split('/') if not seg.startswith('('))
        out[rel] = ids[1:]
    return out


def screen_list() -> list[str]:
    routes = ia_routes()
    subs = sub_views()
    unknown = sorted(set(subs) - set(routes))
    if unknown:
        raise SystemExit(f'⛔ 속탭이 IA 에 없는 화면에 붙어 있다: {unknown} — 자나 IA 가 낡았다')
    out: list[str] = []
    for r in routes:
        out.append(r)
        out.extend(f'{r}?v={v}' for v in subs.get(r, []))
    return out


PROBE = r"""() => {
  const VOL = '__VOL__'
  const sq = s => (s || '').replace(/\s+/g, ' ').trim()
  const vis = el => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return false
    if (cs.clipPath && cs.clipPath !== 'none') return false
    const r = el.getBoundingClientRect()
    return r.width > 1.5 && r.height > 1.5
  }
  const volOf = el => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const v = n.getAttribute(VOL)
      if (v !== null) return v || '(까닭 없음)'
    }
    return null
  }
  /*  단위 꼬리는 **값에 붙여서** 본다 — `12.3` 과 `bp` 가 다른 상자에 있어도
      사람이 읽는 것은 `12.3 bp` 한 덩이다. 자리가 바뀌어도 이 덩이는 같다. */
  const unitOf = el => {
    const u = el.querySelector('[data-unit], [data-unit-ko], [data-code]')
    return u && vis(u) ? sq(u.textContent) : ''
  }
  const cellText = el => sq(el.textContent)

  /** 한 원소 안의 **직접 글자 잎**들. `leavesIn` 과 같은 규칙이고 범위만 좁다. */
  const leavesOf = root => {
    const out = []
    for (const el of [root, ...root.querySelectorAll('*')]) {
      let direct = ''
      for (const n of el.childNodes) if (n.nodeType === 3) direct += n.nodeValue
      const t = sq(direct)
      if (t && vis(el)) out.push(t)
    }
    return out
  }

  /* ── 표 ──────────────────────────────────────────────────────────────── */
  const tableOf = t => {
    const headRows = [...t.querySelectorAll('thead tr')].filter(vis)
    const last = headRows[headRows.length - 1]
    const headers = last ? [...last.children].filter(vis).map(cellText) : []
    /*  묶음 머리(여러 줄)는 **서명**으로만 적는다 — 열이 묶음 사이를 옮기면
        그건 배치(축 B)이고, 칸의 값이 바뀌는 것은 아니다. */
    const groups = headRows.slice(0, -1).map(r => [...r.children].filter(vis).map(cellText))
    const rows = []
    const rowIds = []
    for (const tr of t.querySelectorAll('tbody tr')) {
      if (!vis(tr)) continue
      const cells = [...tr.children].filter(vis).map(td => ({
        v: cellText(td), u: unitOf(td),
        /*  ★ 칸 **안의 잎**도 따로 담는다. 한 칸에 글자가 여럿이면(묶음 머리 = 이름 +
            덧말 + 단추) `textContent` 는 그것을 **한 덩이로 붙여** 버린다 —
            실측: 「국고」·「민평」·「전부 켜기」 셋이 「국고민평 전부 켜기」 하나가 됐다.
            `text` 바구니는 이 잎들을 세므로 자리가 바뀌어도 글자가 안 사라진다. */
        leaves: leavesOf(td),
      }))
      if (cells.length) {
        rows.push(cells)
        /*  ★ **줄의 신원**(`data-row-id`) — 있으면 담고 없으면 빈 글자다. 글자가 아니라
            손잡이라 `leaves` 와 섞이지 않는다. 묶음 머리 줄에는 없다(빈 글자로 선다).
            옛 명세에는 이 열쇠가 **아예 없다** ⇒ 읽는 쪽이 「없음」을 견뎌야 한다. */
        const idEl = tr.querySelector('[data-row-id]')
        rowIds.push(idEl ? (idEl.getAttribute('data-row-id') || '') : '')
      }
    }
    const foot = [...t.querySelectorAll('tfoot tr')].filter(vis)
      .map(tr => [...tr.children].filter(vis).map(cellText))
    return { label: t.getAttribute('aria-label') || '', headers, groups, rows, rowIds, foot }
  }

  /* ── 조작부 ──────────────────────────────────────────────────────────── */
  const controlsIn = root => {
    const out = []
    const seen = new Set()
    for (const el of root.querySelectorAll('button, [role="tab"], [role="radio"], a[href], select, input, summary')) {
      if (seen.has(el)) continue
      /*  ★ 체크칸은 **원소가 안 보여도 조작부다.** 부품이 네이티브 `input` 을 가리고
          옆에 제 그림을 세우는 것이 관용구라(Astryx `CheckboxInput` 이 그렇다),
          `vis(el)` 로 거르면 **줄마다 있는 체크칸이 통째로 안 세진다**(실측 17개).
          보이는 자리는 **감싸는 이름표**다 — 그쪽으로 본다. */
      const native = el.tagName.toLowerCase() === 'input'
      const anchor = native ? (el.closest('label') || el.parentElement || el) : el
      if (!vis(anchor)) continue
      seen.add(el)
      const tag = el.tagName.toLowerCase()
      let kind = tag
      if (el.getAttribute('role') === 'tab') kind = 'tab'
      else if (tag === 'input') kind = 'input:' + (el.getAttribute('type') || 'text')
      /*  ★★★ **접근 이름을 제대로 푼다.** 옛 판은 `aria-label || textContent` 뿐이었고,
          Astryx `CheckboxInput` 은 **`<label for=…>` 로** 이름을 준다(입력에는 글자가 없다)
          ⇒ 줄마다 있는 체크칸 **열일곱이 통째로 안 세졌다**(실측 2026-11-16).
          순서는 ARIA 가 정한 것과 같다: aria-label → aria-labelledby → label[for] →
          감싸는 label → 제 글자 → placeholder. */
      const byId = (ids) => (ids || '').split(/\s+/).filter(Boolean)
        .map(i => document.getElementById(i)).filter(Boolean)
        .map(n => sq(n.textContent)).join(' ')
      const forLabel = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null
      const label = sq(
        el.getAttribute('aria-label')
        || byId(el.getAttribute('aria-labelledby'))
        || (forLabel && forLabel.textContent)
        || (native && el.closest('label') && el.closest('label').textContent)
        || el.textContent
        || el.getAttribute('placeholder')
        || '')
      const o = { kind, label }
      if (tag === 'select') o.options = [...el.options].map(x => sq(x.textContent))
      if (el.getAttribute('aria-pressed') !== null) o.on = el.getAttribute('aria-pressed') === 'true'
      if (el.getAttribute('aria-current') !== null) o.on = el.getAttribute('aria-current') !== 'false'
      if (el.getAttribute('aria-checked') !== null) o.on = el.getAttribute('aria-checked') === 'true'
      if (tag === 'input' && (el.type === 'checkbox' || el.type === 'radio')) o.on = el.checked
      if (tag === 'input' && el.type !== 'checkbox' && el.type !== 'radio') o.value = sq(el.value)
      if (!o.label && !o.options) continue
      out.push(o)
    }
    return out
  }

  /* ── 잎(표 밖의 글자) ─────────────────────────────────────────────────
      ★★★ **패널 «머리»는 잎에서 뺀다 — 양쪽 다.** 머리의 글자는 제목·출처·조작부
        이름표이고 그것들은 **제 칸으로 따로 센다**(`title`·`source`·`controls`).
        잎으로도 세면 한 글자가 두 번 세지고, 더 나쁘게는 **부품마다 다르게** 세진다:
        옛 `Panel` 은 `.sr-panel-body` 가 있어 머리가 빠졌고 옛 `DenseList` 는 없어서
        들어갔다 — 그 불일치가 새 판에서 「제목이 새 글자로 생겼다」로 찍혔다.
      ⚠ 조작부·표·그림은 **패널 전체**에서 센다. 머리에 선 고르개도 조작부다. */
  const headOf = el => el.closest('header, summary, [data-panel-head]')
  const leavesIn = root => {
    const out = []
    const vol = []
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('table')) continue
      if (headOf(el)) continue
      let direct = ''
      for (const n of el.childNodes) if (n.nodeType === 3) direct += n.nodeValue
      const t = sq(direct)
      if (!t) continue
      if (!vis(el)) continue
      const why = volOf(el)
      ;(why === null ? out : vol).push(why === null ? t : [t, why])
    }
    return { leaves: out, volatile: vol }
  }

  /* ── 그림 ──────────────────────────────────────────────────────────────
      ★★★ **`canvas` 로 세면 안 된다 — 헤드리스에서 LWC 캔버스가 서지 않는다.**
        실측 2026-11-16: `scan/ta?v=bars` 는 패널도 자료(출처 줄 「250거래일」)도 있는데
        `canvas` 가 **0개**다(`autoSize` 가 ResizeObserver 를 기다리고, 상자 높이가
        0 인 순간에 0×0 으로 선다). 크기로 거르면 **57화면에서 그림이 9개**로 세졌고
        그건 「그림이 없다」로 읽힌다.
      ⇒ 부품이 **스스로 선언한 손잡이**를 센다 — 그림마다 `role="img"` + `aria-label`
        이 있고(`Candles`·`CurveChart`·`TimeSeries`·`Scatter`·`DivergingStack`·스파크),
        그 이름표에는 **칸 수까지** 들어 있다(「3년 국채선물 캔들 250거래일」) ⇒ 축 A 다.
      ⚠ 보임 여부를 안 묻는다 — 캔버스가 0×0 이어도 **그림은 거기 있다**. 그림이
        «제대로 그려졌나»는 이 자가 아니라 **스크린샷**이 답한다(`measure/shots.py`). */
  const chartsIn = root => {
    const out = []
    for (const el of root.querySelectorAll('[role="img"][aria-label]')) {
      /*  ⚠ **꾸밈 아이콘은 그림이 아니다.** Astryx `SegmentedControl` 의 좌우 화살표가
          `<span role="img" aria-label="Left arrow">` 라서 그대로 세면 조작부 하나가
          그림 둘로 세진다(실측: 커브 한 화면에 가짜 그림 여덟). 조작부 **안**에 있거나
          아이콘 크기(24px 미만)면 뺀다. */
      if (el.closest('button, a, summary, [role="radiogroup"], [role="tablist"], label')) continue
      const r = el.getBoundingClientRect()
      if (r.width < 24 || r.height < 24) continue
      out.push({ tag: el.tagName.toLowerCase(), label: sq(el.getAttribute('aria-label')) })
    }
    return out
  }

  /* ── 패널 ────────────────────────────────────────────────────────────── */
  const panels = []
  const boxes = [...document.querySelectorAll('.sr-panel')].filter(vis)
  for (const p of boxes) {
    /*  ★ 손잡이가 **두 벌**이다 — 옛 판(`header > h2`)과 Astryx 판(`[data-panel-head]`).
        옮기는 동안 둘이 같이 서므로 자도 둘을 다 봐야 한다. 안 그러면 옮긴 패널이
        「(제목 없음)」으로 모여 **사라진 패널**로 찍힌다(축 A 위반으로 오해된다). */
    const head = p.querySelector(':scope > header, :scope > summary, [data-panel-head]')
    const h = p.querySelector(':scope > header > h2, :scope > summary > h2')
      || (head && head.querySelector('h1,h2,h3,h4,h5,h6'))
    const info = p.querySelector(':scope > header [aria-label], :scope > summary [aria-label], [data-panel-info]')
    const src = p.querySelector(':scope > header .sr-mono, :scope > summary .sr-mono, [data-panel-source]')
    const badge = p.querySelector(':scope > header > span > span:first-child, :scope > summary > span > span:first-child, [data-panel-badge]')
    const body = p
    const lv = leavesIn(body)
    //   ★ 흔들리지 않는 자 — 있으면 이것으로 줄을 가린다(제목은 보이는 글자일 뿐).
    const pid = p.getAttribute('data-panel-id') || ''
    panels.push({
      id: pid,
      title: h ? sq(h.textContent) : '(제목 없음)',
      source: src ? sq(src.textContent) : '',
      info: info ? sq(info.getAttribute('aria-label')) : '',
      badge: badge && badge !== src ? sq(badge.textContent) : '',
      tables: [...body.querySelectorAll('table')].filter(vis).map(tableOf),
      charts: chartsIn(body),
      controls: controlsIn(body),
      leaves: lv.leaves,
      volatile: lv.volatile,
    })
  }

  /*  패널 **밖** — 상단 나브·속탭·화면 머리줄. 배치가 바뀌어도 「이 조작부가 있나」는 축 A 다. */
  const main = document.querySelector('main') || document.body
  const outside = document.createElement('div')
  for (const n of main.children) if (!n.classList.contains('sr-panel')) outside.appendChild(n.cloneNode(true))
  const chrome = {
    charts: chartsIn(main).length,
    nav: [...document.querySelectorAll('nav a, nav button, [role="tablist"] a, [role="tablist"] button')]
      .filter(vis).map(el => sq(el.getAttribute('aria-label') || el.textContent)).filter(Boolean),
    title: sq(document.title),
  }
  return { panels, chrome }
}""".replace('__VOL__', VOL_ATTR)


ALLOWANCE = REPO / 'docs' / 'rebuild' / 'parity-allowance.json'


def allowances() -> list[dict]:
    """등록된 예외. 파일이 없으면 **예외가 없다** — 비어 있는 것이 기본이다.

    ★ 글로 적는 자리(`PARITY_EXCEPTIONS.md`)와 **기계가 읽는 자리**를 따로 두되,
      판정은 기계가 한다. 산문만 있으면 다음 사람이 그 산문을 안 읽는다.
    """
    if not ALLOWANCE.exists():
        return []
    doc = json.loads(ALLOWANCE.read_text(encoding='utf-8'))
    rows = doc.get('allow') or []
    for r in rows:
        if not r.get('why'):
            raise SystemExit(f'⛔ 까닭 없는 예외가 있다: {r}  — 까닭 없는 예외는 예외가 아니다')
    return rows


def _out_dir(tag: str) -> pathlib.Path:
    #   기준선(`main`)은 **문서**다 — 커밋한다. 비교판은 측정 산출물이라 `diag/` 로 간다.
    return (REPO / 'docs' / 'rebuild' / 'inventory') if tag == 'main' else (REPO / 'diag' / 'manifest' / tag)


def measure_one(ctx, route: str) -> dict:
    """한 화면. 못 뜨면 `error` 를 들고 돌아온다 — **빈 것으로 위장하지 않는다**."""
    rec: dict = {'route': route}
    pg = ctx.new_page()
    try:
        pg.goto(f'{BASE}/{route}', wait_until='domcontentloaded', timeout=90000)
        pg.wait_for_timeout(2000)
        rec.update(pg.evaluate(PROBE))
    except Exception as e:  # noqa: BLE001
        rec['error'] = f'{type(e).__name__}: {str(e)[:140]}'
    finally:
        pg.close()
    return rec


def report(rec: dict) -> None:
    np_ = len(rec.get('panels', []))
    nm = sum(len(t['rows']) for pa in rec.get('panels', []) for t in pa['tables'])
    print(f'  {rec["route"]:26s} 패널 {np_:3d} · 표줄 {nm:4d}'
          + ('  ✗ 못 떴다' if 'error' in rec else ''))


def shoot(tag: str, width: int, only: str | None) -> int:
    before = manifest_stamp()
    screens = screen_list()
    if only:
        #   ★ **쉼표로 여럿**을 받는다 — 한 번에 재야 한 파일에 같이 적힌다. 나눠 부르면
        #     뒤 호출이 앞 호출의 기록을 **덮어쓴다**(실측 2026-11-17: 갈린 보기를 따로
        #     재니 맨 주소가 사라져 관문이 「화면을 못 찾았다」로 죽었다).
        wants = [w.strip() for w in only.split(',') if w.strip()]
        got = [s for s in screens if any(s.split('?')[0].split('/')[0] == w or s.startswith(w) for w in wants)]
        #   ★ 목록(`ia_routes`+`sub_views`)은 **옛 앱**을 훑는다. 새 앱에서만 생긴 화면
        #     (안쪽 보기 `cal/moef?v=stats` · 섹션을 옮긴 `macro/ust`)은 거기 없으므로
        #     **주소 꼴이면 통째로** 받는다 — 재는 자는 어차피 `ARGUS_URL` 이 가리키는
        #     앱을 잰다. 오타는 「✗ 못 떴다」로 시끄럽게 드러난다.
        got += [w for w in wants if '/' in w and w not in got]
        screens = got
        if not screens:
            raise SystemExit(f'⛔ `--only {only}` 에 걸리는 화면이 없다')
    live = live_screens()
    per_tab: dict[str, list[dict]] = collections.OrderedDict()
    failed: list[str] = []
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        ctx = br.new_context(viewport={'width': width, 'height': 1000})
        #   ★★★ **dev HMR 소켓을 끊는다 — 안 끊으면 화면의 3분의 1을 못 잰다.**
        #     실측 2026-11-16: `:3177` 의 `next dev` 가 페이지를 열어 두면 「Fast Refresh
        #     rebuilding → done → **전체 재적재**」를 초에 두세 번 되풀이한다(파일은 하나도
        #     안 바뀐다 — 디스크를 6초 지켜봐서 0건). 그 사이에 `evaluate` 가 들어가면
        #     `Execution context was destroyed` 로 죽고, 첫 판에서 **57화면 중 40**이,
        #     세 바퀴를 돌아도 **18**이 그렇게 빠졌다.
        #   ⇒ 소켓을 **받되 서버로 잇지 않는다**(핸들러가 아무것도 안 한다). HMR 은
        #     개발 도구이고 **제품이 아니다** — 재는 자가 그것까지 재고 있었다.
        #     소켓을 끊으면 NAV 가 화면당 **1회**로 떨어진다(실측 4화면 4/4).
        #   ⚠ 이것이 `tools/check_scroll.py` 가 게이트에서 「못 연 화면 63」을 내는 **까닭
        #     이기도 하다**. 이 판에서는 **고치지 않는다**(브리프: 묵은 빨강은 그대로 둔다).
        ctx.route_web_socket('**/*', lambda ws: None)
        for route in screens:
            tab = route.split('/')[0]
            if route in live:
                print(f'  {route:26s} — 라이브(안 담음)')
                continue
            rec = measure_one(ctx, route)
            if 'error' in rec:
                failed.append(route)
            report(rec)
            per_tab.setdefault(tab, []).append(rec)

        #   ★★★ **못 뜬 것은 다시 훑는다 — 세 바퀴까지.** `next dev` 는 라우트를 **처음
        #     열 때** 컴파일하고, 그 사이 Fast Refresh 가 「full reload」를 걸면
        #     `location.reload()` 가 돌아 읽던 문맥이 사라진다(`Execution context was
        #     destroyed`). 첫 판에서 57화면 중 **40**이 그렇게 빠졌다. 두 번째 방문은
        #     이미 컴파일돼 있어 그 창이 없다 — **실패의 까닭이 「처음이라서」이기 때문**이다.
        #   ⚠ 「패널 0개」로 적히면 다음 사람은 「그 화면엔 패널이 없다」로 읽는다 —
        #     **못 쟀다와 비었다를 섞지 않는다.** 그래서 끝까지 못 뜨면 `error` 로 남긴다.
        for sweep in (2, 3):
            if not failed:
                break
            print(f'\n— {sweep}바퀴: 못 뜬 {len(failed)}개만 다시 (첫 방문이 컴파일을 끝냈다)')
            again, failed = failed, []
            for route in again:
                rec = measure_one(ctx, route)
                if 'error' in rec:
                    failed.append(route)
                report(rec)
                recs = per_tab[route.split('/')[0]]
                for i, prev in enumerate(recs):
                    if prev['route'] == route:
                        recs[i] = rec
                        break
        ctx.close()
        br.close()

    meta = manifest_stamp()
    if meta['dumpId'] != before['dumpId']:
        print('\n⛔ **재는 동안 자료가 바뀌었다 — 이 판은 버린다**(rc 2)')
        print(f'   앞 {before["dumpId"]} ({before["dumpAsof"]}) → 뒤 {meta["dumpId"]} ({meta["dumpAsof"]})')
        return 2

    out = _out_dir(tag)
    out.mkdir(parents=True, exist_ok=True)
    for tab, recs in per_tab.items():
        (out / f'{tab}.json').write_text(
            json.dumps({'_tab': tab, '_dump': meta, '_width': width, 'screens': recs},
                       ensure_ascii=False, indent=1),
            encoding='utf-8', newline='\n',
        )
    idx = {
        '_dump': meta, '_width': width,
        'tabs': {t: [r['route'] for r in rs] for t, rs in per_tab.items()},
        'screens': sum(len(v) for v in per_tab.values()),
        'failed': failed,
    }
    (out / 'index.json').write_text(json.dumps(idx, ensure_ascii=False, indent=1),
                                    encoding='utf-8', newline='\n')
    print(f'\n화면 {idx["screens"]} · 탭 {len(per_tab)} → {out}  [덤프 {meta["dumpId"]}]')
    if failed:
        print(f'⛔ 못 뜬 화면 {len(failed)}: ' + ' · '.join(failed))
        return 1
    return 0


# ── 대사 ──────────────────────────────────────────────────────────────────────

def _fold(tag: str) -> tuple[dict, dict[str, collections.Counter], set[str]]:
    """스냅샷 → (꼬리표, 묶음 넷, 패널 제목 집합)."""
    d = _out_dir(tag)
    files = sorted(d.glob('*.json'))
    files = [f for f in files if f.name != 'index.json']
    if not files:
        raise SystemExit(f'⛔ `{d}` 에 스냅샷이 없다 — `--tag {tag}` 로 먼저 떠라')
    bags = {k: collections.Counter() for k in ('text', 'cells', 'leaves', 'controls', 'controlshape', 'charts')}
    titles: set[str] = set()
    meta: dict = {}
    for f in files:
        doc = json.loads(f.read_text(encoding='utf-8'))
        meta = doc.get('_dump') or meta
        for sc in doc['screens']:
            for pa in sc.get('panels', []):
                t = pa['title']
                titles.add(t)
                for tb in pa['tables']:
                    sig = '|'.join(tb['headers'])
                    for h in tb['headers']:
                        if h:
                            bags['text'][h] += 1
                    for row in tb['rows']:
                        name = row[0]['v'] if row else ''
                        for ci, c in enumerate(row):
                            col = tb['headers'][ci] if ci < len(tb['headers']) else f'c{ci}'
                            bags['cells'][f'{sig}‖{name}‖{col} = {c["v"]} {c["u"]}'.rstrip()] += 1
                            #   ⚠ **빈 `leaves` 를 「없다」로 읽고 `v` 로 떨어지면 안 된다.**
                            #     `v` 는 `textContent` 라 **안 보이는 글자까지** 담는다
                            #     (Astryx 가 체크칸 이름표를 1×1 로 가려 둔다) ⇒ 줄 이름이
                            #     두 번 세졌다. `leaves` 는 보이는 잎만이고 그게 맞는 수다.
                            for lf in c.get('leaves') or []:
                                bags['text'][lf] += 1
                            if c['u']:
                                bags['text'][c['u']] += 1
                    for fr in tb['foot']:
                        bags['cells'][f'{sig}‖«발»‖{" / ".join(fr)}'] += 1
                        for v in fr:
                            if v:
                                bags['text'][v] += 1
                for lf in pa['leaves']:
                    bags['leaves'][lf] += 1
                    bags['text'][lf] += 1
                for c in pa['controls']:
                    #   ★ 판정은 **이름표와 고를 것**으로 한다 — `kind` 는 표현이다
                    #     (손수 `button` → Astryx `tab`/`radio` 로 바뀌는 것이 이 레인의 목적).
                    opts = ' / '.join(c.get('options') or [])
                    bags['controls'][c['label'] + ((' [' + opts + ']') if opts else '')] += 1
                    bags['controlshape'][json.dumps(c, ensure_ascii=False, sort_keys=True)] += 1
                for c in pa['charts']:
                    bags['charts'][f'{t} :: {c["tag"]} {c["label"]}'] += 1
    return meta, bags, titles


def _routes(tag: str) -> set[str]:
    """그 스냅샷이 담은 화면들 — 예외의 **범위**를 가리는 데 쓴다."""
    d = _out_dir(tag)
    out: set[str] = set()
    for f in sorted(d.glob('*.json')):
        if f.name == 'index.json':
            continue
        for sc in json.loads(f.read_text(encoding='utf-8'))['screens']:
            out.add(sc['route'])
            out.add(sc['route'].split('?')[0])
            out.add(sc['route'].split('/')[0])
    return out


def in_scope(row: dict, routes: set[str]) -> bool:
    """예외의 `screens` 가 이 판이 잰 화면에 걸리나. 안 적었으면 **어디서나**."""
    want = row.get('screens')
    return True if not want else any(w.strip() in routes for w in str(want).split('·'))


def diff(a: str, b: str) -> int:
    ma, ba, ta = _fold(a)
    mb, bb, tb = _fold(b)
    routes = _routes(a) | _routes(b)
    now_dump, now_fmt = dump_id(), format_id()
    try:
        for tag, m in ((a, ma), (b, mb)):
            got = (m or {}).get('dumpId')
            if got != now_dump:
                raise StaleBaseline(
                    f'manifest/{tag}: 기준선은 덤프 **{got}** 것이고 지금은 **{now_dump}** 다.'
                    + chr(10) + '  ⇒ 자료가 움직인 화면을 「차이」로 적지 않는다. 다시 떠라.')
            fid = (m or {}).get('formatId')
            if fid is None:
                raise StaleBaseline(
                    f'manifest/{tag}: **서식기 꼬리표가 없다**(지금 {now_fmt}).'
                    + chr(10) + '  ⇒ 꼬리표가 붙기 전에 뜬 파일이다. 다시 떠라.')
            if fid != now_fmt:
                raise StaleBaseline(
                    f'manifest/{tag}: **서식기가 바뀌었다** — 기준선 {fid} · 지금 {now_fmt}.'
                    + chr(10) + '  (소수·부호·천단위·단위를 정하는 파일 일곱)'
                    + chr(10) + '  ⇒ 먼저 `docs/RULE_CHANGES.md` 에 적고 기준선을 다시 떠라.')
    except StaleBaseline as e:
        print(f'⛔ 묵은 기준선 — **대사를 안 돌렸다**\n{e}')
        return 2
    #   배치층은 **바뀌는 것이 목적**이다. 조용히 넘기지 않고 적는다.
    if ma.get('codeId') != mb.get('codeId'):
        print(f'ℹ 배치층이 바뀌었다 — {ma.get("codeId")} → {mb.get("codeId")}'
              '  (이 레인의 목적이다 · 서식기는 같다)')

    bad = 0
    gone = sorted(ta - tb)
    new = sorted(tb - ta)
    if gone:
        bad += len(gone)
        print(f'⛔ **사라진 패널 {len(gone)}** (축 A 위반 — 패널은 안 없어진다):')
        for t in gone:
            print(f'     − {t}')
    if new:
        print(f'ℹ 새 패널 {len(new)}: ' + ' · '.join(new[:8]) + (' …' if len(new) > 8 else ''))
    #   ★★★ **판정은 `text`·`controls`·`charts` 로 한다 — `cells`·`leaves` 는 «표현»이다.**
    #     이 재건은 `div` 격자를 `Table` 로 바꾼다. 같은 글자가 「잎」에서 「칸」으로 **자리만**
    #     옮기는데, 바구니를 나눠 세면 그것이 「없어짐 N · 새로 생김 N」으로 찍힌다 —
    #     실측: `curve/rates` 의 표줄이 8 → 31 로 늘었고 **값은 하나도 안 바뀌었다**.
    #   ⇒ 축 A 가 묻는 것은 **「그 글자가 화면에 있나」**이지 어느 태그에 있나가 아니다.
    #     `text` 는 표 머리·칸·단위·잎을 **한 묶음**으로 센다(표현에 안 매인다).
    #     `cells`·`leaves` 는 **알림**으로 남긴다 — 자리가 바뀐 것을 조용히 넘기지 않는다.
    JUDGED = ('text', 'controls', 'charts')
    allow = allowances()
    used: collections.Counter = collections.Counter()
    for k in ('text', 'cells', 'leaves', 'controls', 'controlshape', 'charts'):
        miss = ba[k] - bb[k]
        extra = bb[k] - ba[k]
        judged = k in JUDGED
        if judged:
            #   등록된 예외를 **뺀다**. 쓴 만큼만 빼고, 안 쓴 예외는 아래에서 알린다.
            for i, row in enumerate(allow):
                if row.get('bucket') != k or not in_scope(row, routes):
                    continue
                bag = miss if row.get('side') == 'gone' else extra
                cap = int(row.get('max', 0))
                #   ★ `text` 는 **정확히 같은 글자**, `match` 는 **정규식**이다.
                #     정규식은 그림 축 눈금처럼 «한 줄로 묶이는» 것에만 쓰고
                #     `max` 를 **실측 개수에 딱 맞춘다** — 하나라도 더 사라지면 그때는 실패다.
                keys = ([row['text']] if 'text' in row
                        else [t for t in list(bag) if re.fullmatch(row.get('match', ''), t)])
                left = cap
                for key in keys:
                    if left <= 0:
                        break
                    take = min(bag.get(key, 0), left)
                    if take:
                        bag[key] -= take
                        if bag[key] <= 0:
                            del bag[key]
                        used[i] += take
                        left -= take
        if not miss and not extra:
            print(f'  ✓ {k:8s} {sum(ba[k].values()):6d} 개가 **글자까지** 같다')
            continue
        mark = '✗' if judged else 'ℹ'
        if judged:
            bad += sum(miss.values()) + sum(extra.values())
        print(f'  {mark} {k:8s} 없어짐 {sum(miss.values())} · 새로 생김 {sum(extra.values())}'
              + ('' if judged else '  (표현만 — 판정 안 함)'))
        for txt, n in list(miss.most_common())[:12]:
            print(f'      − ({n}) {txt[:150]}')
        for txt, n in list(extra.most_common())[:12]:
            print(f'      + ({n}) {txt[:150]}')
    #   ★ **이 판이 안 본 화면의 예외는 「안 쓰였다」가 아니다.** 한 화면만 재는 날
    #     다른 화면의 예외 스물이 경고로 뜨면 그 경고를 아무도 안 읽는다.
    spare = [r for i, r in enumerate(allow)
             if in_scope(r, routes) and used[i] < int(r.get('max', 0))]
    if spare:
        print(f'ℹ 안 쓰인 예외 {len(spare)} — 낡았으면 `parity-allowance.json` 에서 빼라:')
        for r in spare[:8]:
            print(f'      · [{r.get("bucket")}/{r.get("side")}] {str(r.get("text"))[:60]}')
    if used:
        print(f'ℹ 등록된 예외로 통과시킨 것 {sum(used.values())} 건 '
              f'(`docs/rebuild/parity-allowance.json`)')
    if bad == 0:
        print(f'\n값 명세 대사 **비었다** — 패널 {len(ta)} · 글자 {sum(ba["text"].values())} 가 같다')
    else:
        print(f'\n⛔ 어긋남 {bad} — `docs/rebuild/PARITY_EXCEPTIONS.md` 에 등록된 것만 통과한다')
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag')
    ap.add_argument('--width', type=int, default=1440)
    ap.add_argument('--only', help='한 탭(`curve`)이나 한 화면(`curve/rates`)만')
    ap.add_argument('--diff', nargs=2, metavar=('A', 'B'))
    a = ap.parse_args(argv)
    if a.diff:
        return diff(*a.diff)
    if not a.tag:
        ap.error('--tag 나 --diff 가 필요하다')
    return shoot(a.tag, a.width, a.only)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
