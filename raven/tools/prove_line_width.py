# -*- coding: utf-8 -*-
"""선 폭 가드가 **네 모양**에 빨개지나 — 두 이름 × 두 자리.

── 왜 생겼나 ────────────────────────────────────────────────────────────────────
그 가드(`guards/chart-render.test.ts` §선 폭)는 머리에 「규칙은 맞는데 가드가 그 자리를
안 본다」를 **스스로 적어 두고도** 2026-11-09 에 같은 자리에서 또 눈이 멀었다:
`lineStyle: { width: … }`(ECharts 꼴)만 보는데 그날 ECharts 를 **다 뗐고** LWC 는
`lineWidth:` 를 쓴다 ⇒ **셀 대상이 0** 이라 조용히 초록이었고, 그 사이 날 수가 실제로
박혀 있었다(`CurveChart` 2 · `TimeSeries` `focus ? 2 : 1`).

⇒ 과녁을 **이름이 아니라 쓰임**으로 넓혔고, 그 뒤에 이 증명기를 지었다.
★ 라이브러리를 또 갈면 **여기 모양을 하나 더 심어 보는 것**이 할 일이다.

돌리기: `python tools/prove_line_width.py`   (rc 0 = 넷 다 빨강)
"""
import pathlib
import subprocess
import sys

NL = chr(10)
CRLF = chr(13) + chr(10)
SEP = chr(92)
WEB = pathlib.Path(
    "C:" + SEP + "Users" + SEP + "infomax" + SEP + "Desktop" + SEP + "Assistant" + SEP
    + "Project" + SEP + "02_apps" + SEP + "argus" + SEP + "apps" + SEP + "web"
)
TEST = "guards/chart-render.test.ts"

PLANTS = [
    ("LWC · 바로 뒤에 날 수",
     WEB / "components" / "charts" / "CurveChart.tsx",
     "lineWidth: strokeWidth(t.stroke),", "lineWidth: 2,"),
    ("LWC · 삼항의 가지에 날 수",
     WEB / "components" / "charts" / "TimeSeries.tsx",
     "lineWidth: strokeWidth(sr.focus ? t.stroke : t.strokeThin),",
     "lineWidth: sr.focus ? t.stroke : 1.25,"),
    ("옛 ECharts 꼴 · 바로 뒤",
     WEB / "components" / "charts" / "TimeSeries.tsx",
     "lineWidth: strokeWidth(sr.focus ? t.stroke : t.strokeThin),",
     "lineStyle: { width: 3 },"),
    ("옛 ECharts 꼴 · 삼항의 가지",
     WEB / "components" / "charts" / "TimeSeries.tsx",
     "lineWidth: strokeWidth(sr.focus ? t.stroke : t.strokeThin),",
     "lineStyle: { width: sr.focus ? t.stroke : 1.25 },"),
]


def red() -> bool:
    r = subprocess.run(
        ["npx", "vitest", "run", TEST, "--reporter=dot"],
        cwd=str(WEB), capture_output=True, text=True, shell=True, timeout=900,
    )
    return r.returncode != 0


caught = 0
for name, p, find, put in PLANTS:
    orig = p.read_bytes()
    s = orig.decode("utf-8").replace(CRLF, NL)
    assert find in s, name + " — 과녁을 못 찾음: " + find
    p.write_bytes(s.replace(find, put, 1).encode("utf-8"))
    got = red()
    p.write_bytes(orig)
    print(("  빨강  " if got else "  ⛔초록") + "  " + name)
    caught += got

print(NL + "심은 결함 " + str(caught) + "/" + str(len(PLANTS)))
sys.exit(0 if caught == len(PLANTS) else 1)
