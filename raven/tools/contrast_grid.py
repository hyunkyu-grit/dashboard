"""방향색 후보를 Argus 표면 위에서 전수 측정한다 — 토큰 동결의 근거.

까닭: v3 는 CDS 흰 바닥(#ffffff)에서 `#de2b39/#2171eb` 를 재서 통과시켰고(worst 4.66/4.54),
desk 는 «선택 행 틴트 위»에서 다시 재 −10pt 한 `#b81d29/#125bc9` 로 내렸다(worst 4.67).
Argus 라이트 바닥은 **#F2F2F2 이지 흰색이 아니고**, v2·v3 둘 다 「회색 표면이 정확히 이 쌍이
깨지는 자리」라고 실측했다(bgAlternate #eef0f3 에서 up 4.08 · down 3.98, 수리 전).
그러니 물려받지 말고 **우리 표면에서 다시 잰다.**

재는 것: 글자색(방향색) × 바탕(표면 또는 그 위의 11% 틴트). WCAG 2.x 대비비 ≥ 4.5.
⓪ 자기검사 먼저 — 흰↔검 = 21 이 아니면 아래 수를 믿지 않는다(measure 하네스와 같은 규율).

★★★ **정정 2026-11-05 — 이 자는 「라이브」를 재야 한다.**
앞판은 표면과 채택안을 **박아 두었고 둘 다 낡았다**:
  · 표면: light `#F2F2F2`/fg `#0D2240` · dark `#011927`/`#012A41` ← **앱에 없는 값**이다
    (라이브는 `#f4f4f5`/`#27272a` · `#00193c`/`#00204d`).
  · 채택안: 후보 **E**(`#a81926`/`#0f51b5`, 적/청 — 옛 「오름/내림」 축)를 골라 놓고
    그것을 `--sr-good`/`--sr-bad` 라고 찍었다. 그런데 `theme/direction.css` 는
    2026-11-02 에 **「US 내린 안」**(`#07663d`/`#ab1a28`, 녹/적 — 좋/나쁨 축)으로 갔다.
⇒ **좋/나쁨 대비를 지킨다는 자가 몇 달째 다른 색을 다른 바닥에서 재고 초록을 줬다.**

지금은 **CSS 에서 읽는다**: 쌍은 `theme/direction.css`, 표면은 `app/globals.css`,
섞는 비율(고른 행 %·틴트 %)도 `direction.css` 의 `color-mix()` 에서 읽는다.
수를 두 자리에 적지 않는다 — 한 자리는 반드시 낡고, 낡은 쪽이 **초록을 준다**.

    uv run tools/contrast_grid.py                # 라이브 팔레트 게이트 (기본)
    uv run tools/contrast_grid.py --candidates   # 2026-11-02 의 후보 비교표(참고용)
"""

from __future__ import annotations

import sys

# ── 라이브 읽기 ─────────────────────────────────────────────────────────────
from pathlib import Path          # noqa: E402
import re                         # noqa: E402

WEB = Path(__file__).resolve().parent.parent / 'apps' / 'web'
DIRECTION = WEB / 'theme' / 'direction.css'
GLOBALS = WEB / 'app' / 'globals.css'

#   라이트 뿌리 = `:root` · 다크 = `[data-scheme='dark']`. 셀렉터로 블록을 가른다 —
#   「처음 나오는 것이 라이트」로 세면 파일 순서가 바뀌는 날 조용히 틀어진다.
def _blocks(css: str) -> dict[str, str]:
    """`{'light': …, 'dark': …}` 로 가른다.

    ★★★ **「다크 블록을 빼낸 나머지가 라이트」** 로 센다. 앞의 두 판이 다 틀렸다:
      · `:root` 만 보기 → Tailwind v4 는 라이트 토큰을 **`@theme`** 에 둔다 ⇒ 0개를 읽었다.
      · `@theme` 를 더해도 안 됨 → `@theme` 블록 **안에 중첩 괄호**(주석·중첩 규칙)가 있어
        「가장 안쪽 괄호」 정규식이 그 블록을 쪼개고, `--color-bg` 가 든 토막의 셀렉터가
        `@theme` 가 아니라 **주석 꼬리**가 된다.
    ⇒ 괄호를 세지 않는다. 다크 셀렉터로 시작하는 블록만 **괄호 균형으로 잘라내고**,
      남은 글자 전체를 라이트로 본다. 파일 순서와 중첩에 둘 다 안 매인다.
    """
    dark_parts: list[str] = []
    rest = []
    i = 0
    while True:
        m = re.search(r"[^{};]*data-scheme[^{};]*dark[^{};]*\{", css[i:])
        if not m:
            rest.append(css[i:])
            break
        a = i + m.start()
        rest.append(css[i:a])
        #   여는 괄호에서 균형이 맞는 닫는 괄호까지 — 중첩을 센다.
        j = i + m.end() - 1
        depth = 0
        k = j
        while k < len(css):
            if css[k] == '{':
                depth += 1
            elif css[k] == '}':
                depth -= 1
                if depth == 0:
                    break
            k += 1
        dark_parts.append(css[j + 1:k])
        i = k + 1
    return {'light': ''.join(rest), 'dark': '\n'.join(dark_parts)}


def _token(body: str, name: str) -> str | None:
    m = re.search(rf'^[ \t]*--{name}:\s*(#[0-9a-fA-F]{{3,8}})', body, re.M)
    if not m:
        return None
    h = m.group(1)
    if len(h) == 4:                      # #abc → #aabbcc
        h = '#' + ''.join(c * 2 for c in h[1:])
    return h.lower()


def live() -> tuple[dict, dict, float, float]:
    """(쌍, 표면, 고른행 %, 틴트 %) — 전부 CSS 에서. 못 읽으면 던진다."""
    d, g = _blocks(DIRECTION.read_text(encoding='utf-8')), _blocks(GLOBALS.read_text(encoding='utf-8'))
    pair, surf = {}, {}
    for mode in ('light', 'dark'):
        good, bad = _token(d[mode], 'sr-good'), _token(d[mode], 'sr-bad')
        if not (good and bad):
            raise SystemExit(f'⛔ {mode} 의 --sr-good/--sr-bad 를 direction.css 에서 못 읽었다')
        pair[mode] = (good, bad)
        b = {k: _token(g[mode], f'color-{k}') for k in ('bg', 'card', 'fg', 'surface-2', 'surface-3')}
        missing = [k for k, v in b.items() if not v]
        if missing:
            raise SystemExit(f'⛔ {mode} 표면을 globals.css 에서 못 읽었다: {missing}')
        surf[mode] = b
    #   섞는 비율도 CSS 에서 — `[aria-current]` 의 5% 와 `.sr-*-tint` 의 11%.
    raw = DIRECTION.read_text(encoding='utf-8')
    mp = re.search(r'aria-current[^{]*\{[^}]*?color-mix\(in srgb,[^,]+?(\d+(?:\.\d+)?)%', raw, re.S)
    mt = re.search(r'\.sr-good-tint[^{]*\{[^}]*?color-mix\(in srgb,[^,]+?(\d+(?:\.\d+)?)%', raw, re.S)
    if not (mp and mt):
        raise SystemExit('⛔ 고른 행 % 나 틴트 % 를 direction.css 에서 못 읽었다')
    return pair, surf, float(mp.group(1)), float(mt.group(1))


# ── 후보 비교표 (2026-11-02) — **라이브가 아니다. `--candidates` 로만 본다.** ──
#   남겨 두는 까닭: 「왜 이 쌍인가」의 근거가 여기 있다(흰 바닥에서 통과하던 쌍이
#   회색 표면에서 24칸 중 21칸 떨어졌다). 다만 **채택을 선언하지 않는다** —
#   채택은 `theme/direction.css` 가 하고, 이 자는 그걸 **잰다**.
#   ⚠ 표면도 그때의 박힌 값이라 후보 표의 수는 **그날의 수**다. 비교에만 쓴다.
OLD_BASE = {
    "light": {"bg": "#F2F2F2", "card": "#FFFFFF", "fg": "#0D2240"},
    "dark": {"bg": "#011927", "card": "#012A41", "fg": "#FFFFFF"},
}
PICK_PCT = 5  # 후보 표 전용 기본값 — 라이브는 `live()` 가 CSS 에서 읽는다

# 게이트 밖 — 보고만 한다
EXTRA = {
    "light": {"surface-2 (패널 머리)": "#EEEEEE", "surface-3 (정보 박스)": "#DFE9F1"},
    "dark": {"surface-2 (패널 머리)": "#023346"},
}


def gate_surfaces(mode: str, override: dict[str, str] | None = None,
                  base: dict[str, str] | None = None) -> dict[str, str]:
    b = dict(base if base is not None else OLD_BASE[mode])
    b.update(override or {})
    return {
        "bg          보통": b["bg"],
        "bg          고름": mix_srgb(b["fg"], PICK_PCT, b["bg"]),
        "card        보통": b["card"],
        "card        고름": mix_srgb(b["fg"], PICK_PCT, b["card"]),
    }

# 후보 쌍. 이름 → {light:(up,down), dark:(up,down), surfaces?: 표면 덮어쓰기}
# 실패가 전부 «다크 surface-2» 에 몰리므로 축 둘을 같이 민다 — 색을 밝히거나, 고른 행을 어둡게.
CANDIDATES = {
    "v3   (CDS 흰 바닥에서 통과)": {
        "light": ("#de2b39", "#2171eb"),
        "dark": ("#e86c76", "#5794f0"),
    },
    "desk (-10pt · 틴트 위 재측정)": {
        "light": ("#b81d29", "#125bc9"),
        "dark": ("#e86c76", "#5794f0"),
    },
    "desk-12 (더 내린 안)": {
        "light": ("#a81926", "#0f51b5"),
        "dark": ("#eb7b84", "#6ba0f3"),
    },
    "A: desk-12 + 다크 밝힘": {
        "light": ("#a81926", "#0f51b5"),
        "dark": ("#f0919a", "#86b2f6"),
    },
    "B: desk-12 + 다크 카드 어둡게": {
        "light": ("#a81926", "#0f51b5"),
        "dark": ("#eb7b84", "#6ba0f3"),
        "surfaces": {"dark": {"card": "#01243A"}},
    },
    "C: desk 원본 + 다크 카드 어둡게": {
        "light": ("#b81d29", "#125bc9"),
        "dark": ("#e86c76", "#5794f0"),
        "surfaces": {"dark": {"card": "#01243A"}},
    },
    "D: desk-12 + 다크 중간 + 카드 어둡게": {
        "light": ("#a81926", "#0f51b5"),
        "dark": ("#ed848d", "#79a9f4"),
        "surfaces": {"dark": {"card": "#01243A"}},
    },
    "E: desk-12 + 다크 중간(카드 그대로)": {
        "light": ("#a81926", "#0f51b5"),
        "dark": ("#ee8b94", "#80adf5"),
    },
    # ── 좋/나쁨 쌍 — 녹=좋음·적=나쁨. 같은 표면에서 같이 재야 한다.
    "US desk 원본": {
        "light": ("#087245", "#bf1d2c"),
        "dark": ("#27AD75", "#F0616D"),
    },
    "US 내린 안": {
        "light": ("#07663d", "#ab1a28"),
        "dark": ("#3cc085", "#f68d95"),
    },
}

TINT_PCT = 11  # 후보 표 전용 기본값 — 라이브는 `live()` 가 CSS 에서 읽는다
AA = 4.5


# ── 색 계산 ─────────────────────────────────────────────────────────────────
def rgb(hex_: str) -> tuple[int, int, int]:
    h = hex_.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def mix_srgb(fg: str, pct: float, bg: str) -> str:
    """CSS color-mix(in srgb, fg pct%, bg) — 감마 인코딩 값의 선형 혼합."""
    f, b = rgb(fg), rgb(bg)
    p = pct / 100.0
    out = tuple(round(f[i] * p + b[i] * (1 - p)) for i in range(3))
    return "#%02x%02x%02x" % out


def luminance(hex_: str) -> float:
    def ch(v: int) -> float:
        c = v / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = rgb(hex_)
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a: str, b: str) -> float:
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


# ── ⓪ 자기검사 ──────────────────────────────────────────────────────────────
def selftest() -> bool:
    checks = [
        ("흰↔검", ratio("#ffffff", "#000000"), 21.0, 0.05),
        ("같은 색", ratio("#777777", "#777777"), 1.0, 0.001),
    ]
    ok = True
    for name, got, want, tol in checks:
        good = abs(got - want) <= tol
        ok &= good
        print(f"  {'OK ' if good else 'FAIL'} {name} = {got:.3f} (기대 {want})")
    # color-mix 검산: 50% 섞으면 중간값
    m = mix_srgb("#000000", 50, "#ffffff")
    good = m in ("#808080", "#7f7f7f")
    ok &= good
    print(f"  {'OK ' if good else 'FAIL'} color-mix 50% 흑백 = {m} (기대 ~#808080)")
    return bool(ok)


# -- Astryx 새 앱의 방향색 — **이 자가 몇 달째 안 보고 있던 층** -------------
#
# ★★★ **까닭 (실측 2026-12-02).** 위의 `live()` 는 **옛 앱**의
#   `apps/web/theme/direction.css` 에서 `--sr-good`/`--sr-bad` 를 읽는다. 그런데 쓰는
#   제품은 `apps/web-astryx` 이고 그쪽 변화 칸(`src/ui/data/ChgCell.tsx`)은 그 층을
#   **안 쓴다** — Astryx 의 의미 토큰(`src/ui/finance/semantics.ts::TONE_TEXT`)을 쓴다.
#   ⇒ **대비를 지킨다는 자가 라이브 제품의 색을 한 번도 안 쟀다.** 이 리포가 이름 붙인
#     「울리지 않는 자」의 모양이고, 그래서 `ChgCell` 머리말이 **옛 층의 수**
#     (`#07663d` 에서 6.81)를 새 층의 수라고 적고 있었다. 실제는 `#2f7d33` **5.12** 다.
#
# ★ **이름을 베껴 적지 않는다** — 토큰 이름은 `semantics.ts` 에서, 값은 깔린 테마 CSS
#   에서 읽는다. 둘 중 하나가 바뀌면 이 자는 **못 읽어서 터진다**(조용히 안 건너뛴다).
# ★ 앱은 **라이트 고정**이라 `light-dark(a, b)` 의 **첫 인수**만 본다.
ASTX = Path(__file__).resolve().parent.parent / 'apps' / 'web-astryx'
ASTX_SEM = ASTX / 'src' / 'ui' / 'finance' / 'semantics.ts'
ASTX_THEME = (ASTX / 'node_modules' / '@astryxdesign' / 'theme-neutral'
              / 'dist' / 'theme.css')


def _astx_token(css: str, name: str) -> str:
    """`--name: light-dark(#light, #dark);` 또는 `--name: #hex;` 의 **라이트** 값."""
    m = re.search(r'--' + re.escape(name) + r':\s*(?:light-dark\(\s*)?(#[0-9a-fA-F]{3,8})', css)
    if not m:
        raise SystemExit('DOWN Astryx 테마에서 --%s 을 못 읽었다 — %s' % (name, ASTX_THEME))
    h = m.group(1).lower()
    return '#' + ''.join(c * 2 for c in h[1:]) if len(h) == 4 else h


def astryx_live() -> tuple[dict[str, str], dict[str, str], dict[str, str]]:
    """(쌍, 표면, 토큰이름) — 전부 라이브에서 읽는다. 못 읽으면 던진다."""
    if not ASTX_THEME.exists():
        raise SystemExit('DOWN 깔린 Astryx 테마 CSS 가 없다 — `pnpm install` 먼저. %s'
                         % ASTX_THEME)
    sem = ASTX_SEM.read_text(encoding='utf-8')
    css = ASTX_THEME.read_text(encoding='utf-8')
    #   ★ **`TONE_TEXT` 블록 안에서만 읽는다.** 처음엔 파일 전체에서 `good:` 을 찾았는데
    #     바로 아래 `TONE_TINT` 에도 같은 열쇠가 있어서, TONE_TEXT 쪽 이름이 바뀌면
    #     **조용히 틴트 토큰을 읽어** 엉뚱한 수(1.28)를 냈다 — 심은 결함이 우연히 울린
    #     꼴이다. 블록을 집어서 읽으면 이름이 바뀔 때 **못 읽어서 터진다.**
    blk = re.search(r'TONE_TEXT\b[^=]*=\s*\{(.*?)\}', sem, re.S)
    if not blk:
        raise SystemExit('DOWN semantics.ts 에서 TONE_TEXT 블록을 못 찾았다')
    names: dict[str, str] = {}
    for tone in ('good', 'bad'):
        m = re.search(r"^\s*" + tone + r":\s*'var\(--([a-z0-9-]+)\)',", blk.group(1), re.M)
        if not m:
            raise SystemExit('DOWN semantics.ts 의 TONE_TEXT 에서 `%s` 토큰 이름을 못 읽었다'
                             % tone)
        names[tone] = m.group(1)
    pair = {k: _astx_token(css, v) for k, v in names.items()}
    #   `ChgCell` 이 실제로 서는 바탕 둘. **틴트 위에 글자를 얹는 자리는 없다** —
    #   `toneTint` 의 소비자가 0 이다(실측 2026-12-02: `grep -rn toneTint apps/web-astryx`
    #   가 선언 한 줄뿐). 없는 조합을 재서 수를 늘리지 않는다.
    surf = {k: _astx_token(css, 'color-background-' + k) for k in ('card', 'body')}
    #   ── ⛔ **고른 줄은 이제 안 잰다** [OWNER 2026-12-02 A.2] ───────────────────
    #
    #   2026-12-02 아침에 **게이트로 들였다가 같은 날 뺐다.** 뺀 까닭이 셈이 아니라 **사실**이다:
    #   ★★★ **그 표면을 칠하는 자리가 제품에 없다.** 고른 줄의 바탕은 Astryx 의
    #     `--color-accent-muted` 인데 그것을 거는 자는 `useTableSelection` 이고 **소비자가
    #     0 개**다(실측: 리포 전체 grep 이 주석 두 줄 · `.next` 캐시에만 옛 판이 남아 있다).
    #     브라우저로 세니 `aria-selected` 요소는 `Selector` 의 고르개 줄뿐이고 **투명**이다.
    #     대기줄 #24 가 실측한 표(`cal/events` 「Overseas Data」)는 그 뒤 **없어졌다**.
    #   ⇒ 없는 표면을 재는 칸은 **거짓 초록**이다 — 수가 하나 늘어 보이지만 아무것도 안 지킨다.
    #     지금 제품의 고른 줄은 **왼쪽 선**이고(갈래 ⒝ · ORDERBOOK 격자) 바탕은 투명이라
    #     변화 수가 서는 표면은 아래 `card` 다 — 그 칸이 이미 지킨다.
    #   지키는 자: `apps/web/guards/selected-row-accent.test.ts` (바탕 칠이 돌아오면 빨강).
    return pair, surf, names


def gate_astryx() -> int:
    """새 앱의 변화 칸 색을 그 앱 표면 위에서 잰다 — 게이트는 card·body 넷."""
    pair, surfaces, names = astryx_live()
    print('=' * 78)
    print('새 앱(web-astryx) — ChgCell 의 의미 토큰을 깔린 테마에서 읽어 잰다')
    for tone in ('good', 'bad'):
        print('  %-4s --%-24s light %s' % (tone, names[tone], pair[tone]))
    fails: list[tuple[str, float]] = []
    worst = (999.0, '')
    for tone in ('good', 'bad'):
        for sname, bgc in surfaces.items():
            r = ratio(pair[tone], bgc)
            if '참고' in sname:
                mark, scope = ('   ·' if r >= AA else '  (낮음)'), '참고  '
            else:
                mark, scope = ('ok  ' if r >= AA else 'FAIL'), '게이트'
                if r < AA:
                    fails.append(('astryx/%s/%s' % (tone, sname), r))
                if r < worst[0]:
                    worst = (r, 'astryx/%s/%s' % (tone, sname))
            print('  %s %s %-4s %s on %s %-30s = %.2f'
                  % (mark, scope, tone, pair[tone], bgc, sname, r))
    #   ★ 칸 수를 **세어서** 적는다 — 손으로 「4칸」이라 적어 두면 표면이 늘어난 날
    #     (2026-12-02 에 고른 줄이 게이트로 들어왔다) 글이 조용히 낡는다.
    gated = 2 * sum(1 for s in surfaces if '참고' not in s)
    print('게이트 %d칸 — 최악 %.2f (%s) · 실패 %d건'
          % (gated, worst[0], worst[1], len(fails)))
    if fails:
        for tag, r in fails:
            print('  x %s = %.2f  (문턱 %s)' % (tag, r, AA))
        print('')
        print('DOWN 새 앱의 변화 칸 색이 그 앱 표면에서 AA 를 못 넘는다.')
        return 1
    print('OK 새 앱 %d/%d 통과' % (gated, gated))
    return 0


# ── 라이브 게이트 (기본) ────────────────────────────────────────────────────
def gate_live() -> int:
    """`theme/direction.css` 의 쌍을 `app/globals.css` 의 표면 위에서 잰다.

    게이트 = {bg, card} × {보통, 고른 행} × {민 글자, 11% 틴트 위 글자} × {light, dark}.
    `surface-2`(패널 머리)·`surface-3`(정보 박스)은 방향색 **수가 서는 자리가 아니라**
    보고만 한다 — 「게이트와 참고를 섞지 않는다」(이 리포의 규율).
    """
    print('⓪ 자기검사')
    if not selftest():
        print('\n자기검사 실패 — 아래 대비값을 믿지 말 것.')
        return 2
    pair, surf, pick_pct, tint_pct = live()
    print(f'\n라이브 읽음 — direction.css 의 쌍 · globals.css 의 표면 · 고른 행 {pick_pct:g}% · 틴트 {tint_pct:g}%')
    print(f'  --sr-good  light {pair["light"][0]}   dark {pair["dark"][0]}')
    print(f'  --sr-bad   light {pair["light"][1]}   dark {pair["dark"][1]}')

    fails: list[tuple[str, float]] = []
    worst = (999.0, '')
    for mode in ('light', 'dark'):
        good, bad = pair[mode]
        b = surf[mode]
        gated = {
            'bg          보통': b['bg'],
            'bg          고름': mix_srgb(b['fg'], pick_pct, b['bg']),
            'card        보통': b['card'],
            'card        고름': mix_srgb(b['fg'], pick_pct, b['card']),
        }
        extra = {
            'surface-2 (패널 머리)': b['surface-2'],
            'surface-3 (정보 박스)': b['surface-3'],
        }
        print('=' * 78)
        for dirname, color in (('good', good), ('bad ', bad)):
            for scope, surfaces in (('게이트', gated), ('참고', extra)):
                for sname, bgc in surfaces.items():
                    tint = mix_srgb(color, tint_pct, bgc)
                    for kind, r, shown in (
                        ('민', ratio(color, bgc), bgc),
                        ('틴트', ratio(color, tint), tint),
                    ):
                        tag = f'{mode}/{dirname}/{sname}/{kind}'
                        if scope == '게이트':
                            mark = 'ok  ' if r >= AA else 'FAIL'
                            if r < AA:
                                fails.append((tag, r))
                            if r < worst[0]:
                                worst = (r, tag)
                        else:
                            mark = '   ·' if r >= AA else '  (낮음)'
                        print(f'  {mark} {scope} {mode:5} {dirname} {color} on '
                              f'{shown} {sname:20} {kind:4} = {r:.2f}')

    print('=' * 78)
    print(f'게이트 16칸 — 최악 {worst[0]:.2f} ({worst[1]}) · 실패 {len(fails)}건')
    if fails:
        for tag, r in fails:
            print(f'  ✗ {tag} = {r:.2f}  (문턱 {AA})')
        print('\n⛔ 라이브 팔레트가 라이브 표면에서 AA 를 못 넘는다 — 색이나 표면을 고칠 것.')
        print('   후보 비교가 필요하면 `--candidates`.')
        return 1
    print('\n✓ 라이브 팔레트 16/16 통과')
    #   ★ 여기서 멈추지 않는다 — **지금 쓰는 제품의 층**을 이어서 재다.
    return gate_astryx()


# ── 후보 비교표 (`--candidates`) — **라이브가 아니다** ──────────────────────
def run_candidates() -> int:
    print("⓪ 자기검사")
    if not selftest():
        print("\n자기검사 실패 — 아래 대비값을 믿지 말 것.")
        return 2
    print()

    verdicts: dict[str, list[tuple[str, float]]] = {}

    for cand, spec in CANDIDATES.items():
        print("=" * 78)
        print(f"[{cand}]")
        fails: list[tuple[str, float]] = []
        worst = (999.0, "")
        override = spec.get("surfaces", {})

        for mode in ("light", "dark"):
            up, down = spec[mode]
            gated = gate_surfaces(mode, override.get(mode))
            extra = dict(EXTRA[mode])
            extra.update(
                {k: v for k, v in (override.get(mode) or {}).items() if k in extra}
            )
            for dirname, color in (("up  ", up), ("down", down)):
                for scope, surfaces in (("게이트", gated), ("참고", extra)):
                    for sname, surf in surfaces.items():
                        tint = mix_srgb(color, TINT_PCT, surf)
                        for kind, r, bgshown in (
                            ("민", ratio(color, surf), surf),
                            ("틴트", ratio(color, tint), tint),
                        ):
                            tag = f"{mode}/{dirname}/{sname}/{kind}"
                            if scope == "게이트":
                                mark = "ok  " if r >= AA else "FAIL"
                                if r < AA:
                                    fails.append((tag, r))
                                if r < worst[0]:
                                    worst = (r, tag)
                            else:
                                mark = "   ·" if r >= AA else "  (낮음)"
                            print(
                                f"  {mark} {scope} {mode:5} {dirname} {color} on "
                                f"{bgshown} {sname:20} {kind:4} = {r:.2f}"
                            )
        verdicts[cand] = fails
        print(f"  → worst {worst[0]:.2f}  ({worst[1]})   실패 {len(fails)}건")
        print()

    print("=" * 78)
    print("판정")
    passing = [c for c, f in verdicts.items() if not f]
    for cand, fails in verdicts.items():
        if fails:
            print(f"  ✗ {cand} — 실패 {len(fails)}: " + ", ".join(
                f"{t}={r:.2f}" for t, r in fails[:4]
            ) + ("…" if len(fails) > 4 else ""))
        else:
            print(f"  ✓ {cand} — 8/8 통과")
    if not passing:
        print("\n통과 후보 0 — 더 내린 쌍을 더해 다시 돌린다.")
        return 1

    print('\n⚠ 이 표는 **2026-11-02 의 박힌 표면** 위에서 잰 수다(그때의 기록).')
    print('   라이브 판정은 `uv run tools/contrast_grid.py`(인수 없이) 가 한다 —')
    print('   **채택은 `theme/direction.css` 가 하고 이 자는 그걸 잰다.**')
    return 0


def run() -> int:
    if '--candidates' in sys.argv:
        return run_candidates()
    return gate_live()


if __name__ == "__main__":
    sys.exit(run())
