# -*- coding: utf-8 -*-
"""CALENDAR — **렌더된 글자**를 훑는다

    python tools/check_cal_copy.py        # 떠 있는 서버(:3179)
훑는 것은 — 판정 문장 · 가운뎃점 · 화살표 · `- -` · 원천 식별자 · 쓰임 문장.

소스는 **한 가지만** 훑는다 — 글 프롭의 리터럴에 **손으로 적은 네 자리 수**가 있나(③).
주석은 안 본다(이 리포가 「금지어를 설명한 글이 금지어로 잡힌다」로 다섯 번 밟은 자리). [OWNER 2026-11-23] 가 금지한 것은 **화면에 서는 글자**이고, 소스에는
그 글자를 설명하는 주석이 있다(이 리포가 「금지어를 설명한 글이 금지어로 잡힌다」로 다섯 번
밟은 자리 — `ban-list-read-as-code`).
"""
import io
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

ROUTES = ['cal/events', 'cal/moef', 'cal/bok']
D = os.path.dirname(os.path.abspath(__file__))
#   보고서는 리포의 `reports/` 로 — 다음 사람이 수를 그 파일에서 읽는다.
REPORT = os.path.join(D, '..', '..', '..', 'reports', 'cal_copy.json')

#   금지 조각 — **글자 그대로**. 까닭을 같이 적는다.
#   ⚠ **원천 식별자는 뺐다** — ⓘ 에 적는 것이 규약이고(감사 M12) 이제 ⓘ 도 훑는다.
#     출처 줄에 식별자가 섰는지는 `guards/cal-rebuild.test.ts` 가 소스에서 본다.
BAN = [
    ('수요 강했다', '판정 문장'),
    ('수요 약했다', '판정 문장'),
    ('그대로 ', '판정 문장(「그대로 17,000」)'),
    ('가장 덜 나왔다', '판정 문장'),
    ('덜 나왔다', '판정 문장'),
    ('반응 뚜렷', '옛 판정 어휘'),
    ('반응 보통', '옛 판정 어휘'),
    ('반응 약함', '옛 판정 어휘'),
    (chr(0xB7), '가운뎃점 — 구분자는 `-` 하나다'),
    (chr(0x2192), '화살표'),
    (chr(0x2197), '화살표'),
    (chr(0x2198), '화살표'),
    (chr(0x2191), '화살표'),
    (chr(0x2193), '화살표'),
    ('- -', '빈 구분자 둘'),
    ('에 쓴다', '쓰임 문장'),
    ('참고하', '쓰임 문장'),
    ('읽으면', '쓰임 문장'),
    ('하면 된다', '쓰임 문장'),
]

#   ★ ⓘ·말풍선도 **훑는다**(2026-11-24). 거기 적는 것이 규약인 **원천 식별자**만
#     빼고 센다(`SOURCE_OK` · `src/ui/shell/Panel.tsx` 의 그 규약).
#   ⇒ 훑는 것은 **사람이 읽는 글자 전부**다 — 보이든 말풍선 안이든.
TEXT_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('[data-panel-head], [data-panel-body], [data-panel-source]')) {
    const t = el.innerText;
    if (t) out.push(t);
  }
  //  ★★★ **말풍선도 글자다.** `aria-describedby` 가 가리키는 숨은 칸과 SVG 의
  //    `<title>`·`title` 속성에 그대로 들어 있다 — 눈에 안 보일 뿐 사람이 읽는다.
  //    앞 판이 `innerText` 만 봐서 ⓘ 안의 가운뎃점을 못 봤다(실측 2026-11-24).
  const seen = new Set();
  for (const el of document.querySelectorAll('[aria-describedby]')) {
    for (const id of (el.getAttribute('aria-describedby') || '').split(/\\s+/)) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const n = document.getElementById(id);
      if (n && n.textContent) out.push(n.textContent);
    }
  }
  for (const el of document.querySelectorAll('title, [title], [aria-label]')) {
    out.push(el.getAttribute('title') || el.getAttribute('aria-label') || el.textContent || '');
  }
  return out.join(String.fromCharCode(10));
}"""


#   레인마다 제 서버를 띄운다 — 본 체크아웃이 :3179 를 쓰므로 포트를 박지 않는다.
BASE = os.environ.get('CAL_BASE', 'http://127.0.0.1:3179').rstrip('/')



#   ── ③ 손으로 적은 네 자리 수 ────────────────────────────────────────────────
#   [OWNER 2026-11-24] 「no tooltip or label literal … may contain a number of four
#   or more digits」. 2026-11-24 에 ⓘ 에 `+23,000` 을 글자로 박았고 **다음 입찰
#   회차에 바로 낡았다** — 화면의 수는 늘 자료에서 와야 같이 바뀐다.
#
#   ★★★ 이 한 판만 **소스**를 본다. 렌더된 글자로는 못 가르기 때문이다 — 뜬 말풍선의
#     「23,000」이 덤프에서 온 것인지 손으로 적은 것인지 DOM 은 모른다. 소스에서는
#     `${...}` 를 걷어 내면 **남은 글자가 곧 손으로 적은 것**이다.
#   ⚠ 주석은 안 본다 — 프롭의 값만 집는다. 세 자리까지는 봐준다(`6회`·`300px` 같은
#     설명 상수가 글에 산다). 네 자리부터가 **값**이다.
COPY_PROPS = (
    'info', 'tooltip', 'label', 'title', 'subtitle', 'source',
    'aria-label', 'valueText', 'header', 'tip', 'placeholder',
)
COPY_RE = re.compile(r'\b(?:' + '|'.join(COPY_PROPS) + r')\s*=\s*(?:"([^"]*)"|\{`((?:[^`]|\n)*?)`\})', re.S)
EXPR_RE = re.compile(r'\$\{[^}]*}')
#   ⚠ **쉼표를 낀 수를 같이 본다** — 사람이 돈을 적을 때는 `9,260` 처럼 쓴다.
#     첫 판은 `\d{4,}` 뿐이라 심어 본 `9,260` 에 **조용했다**(실측 2026-11-24).
FOUR_RE = re.compile(r'\d{1,3}(?:,\d{3})+|\d{4,}')


def typed_numbers(root: str) -> list[str]:
    """글 프롭 리터럴에서 네 자리 이상 수를 찾는다. 빈 목록이 통과다."""
    out: list[str] = []
    seen = 0
    for base, _, files in os.walk(root):
        for f in files:
            if not f.endswith(('.ts', '.tsx')):
                continue
            p = os.path.join(base, f)
            src = io.open(p, encoding='utf-8').read()
            for m in COPY_RE.finditer(src):
                seen += 1
                lit = EXPR_RE.sub('', m.group(1) or m.group(2) or '')
                for g in FOUR_RE.finditer(lit):
                    i = max(0, g.start() - 40)
                    out.append(f'{f}: 손으로 적은 수 {g.group(0)} — ...{lit[i:g.end() + 20].strip()}...')
    if seen == 0:
        out.append('STOP 글 프롭을 하나도 못 찾았다 — 고르개가 빗나갔다')
    return out

def main() -> int:
    bad = []
    seen = {}
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={'width': 1920, 'height': 1080})
        for route in ROUTES:
            r = pg.goto(BASE + '/' + route, wait_until='networkidle', timeout=90_000)
            if r is None or r.status >= 400:
                print('STOP %s → %s' % (route, r.status if r else '무응답'))
                br.close()
                return 2
            pg.wait_for_timeout(600)
            txt = pg.evaluate(TEXT_JS)
            seen[route] = len(txt)
            for frag, why in BAN:
                if frag in txt:
                    i = txt.index(frag)
                    bad.append('%s: %r (%s) … %r' % (route, frag, why, txt[max(0, i - 40):i + 40]))
        br.close()
    io.open(REPORT, 'w', encoding='utf-8').write(
        json.dumps({'chars': seen, 'bad': bad}, ensure_ascii=False, indent=1))
    #  ③ 소스 — 손으로 적은 네 자리 수.
    cal_dir = os.path.join(D, '..', 'app', '(shell)', 'cal')
    typed = typed_numbers(cal_dir)
    bad.extend(typed)

    for b in bad:
        print('FAIL ' + b)
    print('훑은 글자 수: %s · 금지 조각 %d 중 걸린 것 %d' % (seen, len(BAN), len(bad)))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
