"""커브 가드가 **심은 결함 넷**에 빨개지나 — `guards/curve-koyfin.test.ts`.

「초록은 아무것도 증명하지 않는다」. 2026-11-09 에 이 증명기가 **구멍 하나를 찾았다**:
`fs.existsSync` 가 `path.join(ROOT, 'apps', 'web', …)` 를 보고 있었는데 `ROOT` 가 **이미**
`apps/web` 이라 경로가 영영 없는 곳을 가리켰다 ⇒ 전용 커브 그림을 되살려도 **초록**이었다.
시험은 통과하고 가드는 아무것도 안 지키는 상태였다(3/4).

심는 결함 넷:
  ① `CurveFig.tsx` 를 되살린다            → 「커브 자가 하나다」 red
  ② `CurveChart` 가 `curveAxis` 를 안 쓴다 → 「x 가 테너 자리」 red
  ③ `curveAxis` 가 로그 자리를 안 낸다     → 「짧은 쪽이 열려 있다」 red
  ④ 끝 배지가 `sub`(날짜)를 버린다         → 「신원 배지」 red

돌리기: `python tools/prove_curve_one_ruler.py` (rc 0 = 넷 다 빨강)
"""
import pathlib, subprocess, sys
NL = chr(10)
W = pathlib.Path("apps/web")
RUN = ["npx", "vitest", "run", "guards/curve-koyfin.test.ts", "--reporter=dot"]

def red():
    r = subprocess.run(RUN, cwd=W, capture_output=True, text=True, shell=True, timeout=600)
    return r.returncode != 0

PLANTS = [
    ("전용 그림이 다시 생겼다", W / "app/(shell)/curve/curve/CurveFig.tsx", None,
     "export function CurveFig() { return null }" + NL),
    ("자를 안 쓴다(curveAxis 지움)", W / "components/charts/CurveChart.tsx", "curveAxis(", "cUrVeAxIs("),
    ("로그 자리를 뺐다", W / "components/charts/curveAxis.ts", "logPos", "linPos"),
    ("끝 배지가 날짜를 버렸다", W / "components/charts/CurveChart.tsx", "sr.sub", "sr.name &&"),
]
ok = 0
for name, P, find, put in PLANTS:
    born = not P.exists()
    orig = None if born else P.read_bytes()
    #   ⚠ `born` 은 **타입 좁힘이 아니다** — 읽은 값 자체로 가른다. 둘이 어긋나면
    #     (파일이 그사이 생기거나 사라지면) 여기서 멈추는 쪽이 옳다.
    if orig is None:
        P.write_bytes(put.encode("utf-8"))
    else:
        t = orig.decode("utf-8")
        assert find in t, f"{name}: 과녁 글자를 못 찾음 — {find}"
        P.write_bytes(t.replace(find, put).encode("utf-8"))
    got = red()
    if born:
        P.unlink()
    else:
        P.write_bytes(orig)
    print(("  빨강  " if got else "  ⛔초록") + f"  {name}")
    ok += got
print(f"{NL}심은 결함 {ok}/{len(PLANTS)} 빨강")
sys.exit(0 if ok == len(PLANTS) else 1)
