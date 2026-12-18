"""토큰 견본을 두 테마로 찍고 **렌더된 DOM 에서** 대비를 다시 잰다.

왜 또 재나: `tools/contrast_grid.py` 는 «적힌 값»으로 계산한다. 여기서는 브라우저가
`color-mix` 를 실제로 푼 결과를 읽는다. 둘이 어긋나면 내가 푼 식이 틀린 것이다.
⓪ 흰↔검 = 21 자기검사를 먼저 한다 — 안 맞으면 아래 수를 믿지 않는다.
(단계 1 에서 sauron-v2 의 의존성 0 CDP 하네스로 갈아탄다. 이건 눈으로 보기 위한 임시판.)
"""
import os, pathlib
from playwright.sync_api import sync_playwright

import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from base import measure_base  # noqa: E402

#   ★★★ [5.4 S4] 과녁이 **제품**이다 — 레거시 :3177 은 거절된다.
URL = measure_base() + '/'
OUT = pathlib.Path(__file__).parent / "out"
OUT.mkdir(exist_ok=True)

PROBE = r"""() => {
  const lum = (c) => { const f=(v)=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4)};
    return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]); };
  const parse = (s) => { const m = s.match(/-?[\d.]+/g); if(!m) return null;
    const n = m.slice(0,3).map(Number);
    return s.startsWith('color(') ? n.map(v=>Math.round(v*255)) : n; };
  const ratio = (a,b) => { const la=lum(a), lb=lum(b);
    return (Math.max(la,lb)+0.05)/(Math.min(la,lb)+0.05); };
  const self = ratio([255,255,255],[0,0,0]);
  if (Math.abs(self-21) > 0.05) return {selftest:self, rows:[]};
  const opaque = (s) => s && !/rgba?\([^)]*,\s*0\s*\)/.test(s) && s!=='transparent';
  const bgOf = (el) => { for(let n=el;n;n=n.parentElement){ const s=getComputedStyle(n).backgroundColor;
      if(opaque(s)) return parse(s); } return parse(getComputedStyle(document.body).backgroundColor); };
  const rows=[];
  for (const el of document.querySelectorAll('.sr-up, .sr-down')) {
    rows.push({cls:[...el.classList].filter(c=>c.startsWith('sr-')).join('.'),
      picked: !!el.closest('[aria-current="true"]'),
      r: +ratio(parse(getComputedStyle(el).color), bgOf(el)).toFixed(2)});
  }
  return {selftest:+self.toFixed(3), rows};
}"""

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome", headless=True)
    for scheme in ("dark", "light"):
        ctx = br.new_context(viewport={"width": 1152, "height": 1400})
        pg = ctx.new_page()
        errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(URL, wait_until="networkidle", timeout=60000)
        pg.evaluate("(s)=>document.documentElement.setAttribute('data-scheme',s)", scheme)
        pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / f"tokens_{scheme}.png"), full_page=True)
        res = pg.evaluate(PROBE)
        bad = [r for r in res["rows"] if r["r"] < 4.5]
        print(f"[{scheme}] 자기검사 {res['selftest']} · 방향색 {len(res['rows'])}칸 · 미달 {len(bad)}")
        for b in bad:
            print(f"   FAIL {b['cls']} picked={b['picked']} = {b['r']}")
        print(f"   콘솔 오류: {errs[:3] if errs else '없음'}")
        ctx.close()
    br.close()
