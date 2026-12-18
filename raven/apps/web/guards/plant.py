"""가드에 결함을 심어 «빨개지는지» 본다. 초록은 아무것도 증명하지 않는다.

왜 있나: 이 코퍼스에서 되풀이된 결함 하나가 **「규칙은 다 맞는데 가드가 그 자리를 안 본다」**
이고 세 번 났다. 한 번은 가드가 **존재하지 않는 절대경로**를 읽어 조용히 SKIP 하면서 몇 달간
초록으로 보였다. 그러니 가드를 짓고 나면 반드시 「이게 울 수 있나」를 먼저 묻는다.

    python guards/plant.py                   # 전수 — 펄마다 **겨눈 시험 파일만** 돈다
    python guards/plant.py --only <글자>     # 이름이나 기다리는 글자로 고른다
    python guards/plant.py --since HEAD      # **바뀐 파일을 건드리는 펄만** (매일 돌리는 길)
    python guards/plant.py --full            # 느린 길 — 펄마다 전체 묶음. **대조용**

★★★ **빠른 길과 느린 길의 판정은 같아야 한다** [OWNER 2026-11-05]. 다시 증명하는 법:

    python guards/plant.py       > /tmp/fast.log
    python guards/plant.py --full > /tmp/slow.log
    diff <(grep -E '^  (OK|FAIL|MISS)' /tmp/slow.log)          <(grep -E '^  (OK|FAIL|MISS)' /tmp/fast.log)   # 비어야 한다

  2026-11-05 실측: 둘 다 **124/124 OK** 이고 **이름·차례까지 같았다**.
  때: 느린 길 **13분 36초** → 빠른 길 **4분 53초**(2.8배).
  ⚠ 「80분」이라는 인상은 그날 **다른 일과 CPU 를 나눠 쓴** 첫 전수의 벽시계였다 —
    깨끗하게 재면 13분 36초다. 수를 적을 때는 **잰 조건**을 같이 적는다.

왜 빠른가: 펄 하나는 **검사 하나**를 겨눈다. 앞 판은 펄마다 48파일 1,043시험을 전부
돌렸다. 이제 기다리는 글자(`want`)를 들고 있는 시험 파일만 돈다(124개 중 **113개가
파일 하나**). 판정 기준은 그대로이고(`rc != 0` 이고 `want` 가 출력에 있다) 범위가 좁아
**오히려 덜 너그럽다** — 다른 파일이 대신 빨개져서 통과하는 일이 원리상 없다.

★★★ **플랜트 겨눔 규칙** [OWNER 2026-11-05 ④] — 틀리면 「심었는데 초록」이 나오고,
  그걸 **가드의 구멍으로 오진**한다. 자의 종류가 겨눌 자리를 정한다:

  | 자의 종류 | 플랜트가 깨야 하는 것 | 왜 |
  |---|---|---|
  | **한 원천을 결정과 대조** (가드 대부분 · `check_registry_invariants.py`) | **값·코드 자체** | 그 자가 보는 것이 그것이다 |
  | **두 원천 대사** (`check_registry_parity.py` · 덤프↔화면 · 웹↔브리프) | **한쪽만** | 양쪽을 같이 바꾸면 둘이 같이 틀려서 **원리상 조용하다** |
  | **기계 자신** (`prove_plant_machinery.py`) | 기계의 **rc** | 가드의 판정이 아니라 기계가 올바르게 죽는지를 본다 |

  실제로 두 번 헛디뎠다(둘 다 2026-11-05):
    · 패리티에 JSON 값을 심었다 → 두 로더가 **같이** 바뀌어 안 걸렸다.
    · 대비 자에 「바닥을 흰색으로」를 심었다 → 표면을 **밝히면** 어두운 잉크의 대비는
      **오른다** ⇒ 그 방향은 애초에 결함이 아니다.
  ⇒ **「심었는데 초록」이면 가드 구멍인지 플랜트 오류인지 먼저 가른다.**

★★ **앵커 부재는 SKIP 이 아니라 실패다**(rc 4). 「결함이 안 걸린다」보다 나쁜
  **「심지도 못했다」**이고 요약 줄에서 둘이 똑같이 보인다 — 이 리포에서 세 번 났다.
  되돌리기는 **바이트 + sha256** 으로 센다(`read_text` 는 줄끝을 번역하고, 그 번역이
  2026-11-04 에 숙주 아홉을 조용히 CRLF 로 바꿔 놓고도 점검을 통과했다).

각 결함은 파일을 고쳤다가 **반드시 되돌린다**(finally). 되돌리기가 실패하면 그걸 크게 알린다 —
심은 결함이 리포에 남는 것이 가드가 없는 것보다 나쁘다.
★★★ **앵커는 숙주의 «줄끝»을 모른다** (2026-11-09 · 이 병의 **네 번째**).
  `public/data/macro_econ.json` 이 전부 CRLF(7,226줄 · 단독 LF 0)라 여러 줄 LF 앵커를
  쓰는 펄 **넷**이 「앵커 없음」으로 떨어졌다. **앵커는 멀쩡했다** — `read_text` 로
  세면 있다고 나오고(줄끝을 번역한다) 이 자는 바이트로 읽어 없다고 본다. 둘 다 맞다.
  ⇒ **찾을 때만** 숙주의 줄끝에 맞춰 보고 **쓸 때는 숙주의 줄끝으로** 심는다.
  ⛔ 앵커를 CRLF 로 고쳐 적는 길은 틀렸다 — 숙주가 LF 로 돌아오는 날 또 깨진다.

★★★ **덤프를 겨누는 펄은 «예약 덤프»와 경쟁한다** (2026-11-09 실측). 전수를 돌던 중
  `Argus-dump-*` 가 `public/data/macro_econ.json` 을 갈아서 그 파일을 겨누는 펄 **넷**이
  「앵커 없음」으로 떨어졌다 — **앵커는 멀쩡했다**(뒤에 하나씩 세어 확인했다).
  ⇒ 전수는 **예약 덤프가 안 도는 시각**에 돌리거나, 「앵커 없음」을 보면 **정말 없는지**
    먼저 세라. 「없다」와 「그 순간 갈렸다」는 다른 사실이다.

★★★ **2026-11-09 — 낡은 펄 11개를 정리했다. 그 전까지 전수가 rc 4 로 죽어
  «아무 펄도 안 돌았다».** 즉 이 자가 지키던 가드 133개가 그날 하루 동안
  **한 번도 증명되지 않았다** — 「전수가 빨갛다」는 「하나가 빨갛다」보다 나쁘다.
  정리 기준은 **「그 사실이 아직 참인가」** 하나다:
    · 칩 여섯 · 점 라벨 하나 → 오너가 그 기능을 **폐기**해서 참일 수가 없다 ⇒ 지웠다.
    · 배지 더미 둘 → LWC 가 제 손으로 배지를 그려 그 코드가 **죽었다** ⇒ 지웠다.
    · `accounting` · 나라 수 둘 → **이름만 바뀌었고 사실은 참이다** ⇒ 겨냥만 고쳤다.
  ⛔ 「전수를 초록으로 만들려고 펄을 지운다」는 반대다. 지우는 까닭은 **과녁의 소멸**
    이어야 하고, 그 소멸이 **오너 결정이나 실측**으로 설명돼야 한다.
"""

from __future__ import annotations

import hashlib

#   줄끝 — 앵커를 숙주의 꼴로 맞출 때 쓴다(머리 ★★★ 「앵커는 숙주의 줄끝을 모른다」).
NL = chr(10)
CRLF = chr(13) + chr(10)
import re
import subprocess
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent

# (이름, 고칠 파일, 찾을 문자열, 바꿀 문자열, 빨개져야 할 테스트 이름의 일부)
PLANTS: list[tuple[str, str, str, str, str]] = [
    (
        # ★ 2026-11-06 — 「나라 다섯」류 하드코딩이 돌아오나.
        #   `guards/country-count-literal.test.ts` 의 ALLOW 밖에서 「N 나라」가 되살아나면
        #   잡혀야 한다. 숙주는 그 시험이 **이미 지나간 자리**(`:348` 대신 `:371` 의 `what`) —
        #   한 파일에 이 체계의 문자열이 둘 있다는 것 자체가 「파생 하나 고치고 안심하면
        #   옆이 또 샌다」는 증거다.
        "나라 수 하드코딩 되살림 — ia.ts 의 macro/global what",
        "lib/ia.ts",
        "        what: '나라를 고르면 그 나라 커브와 테너 단면 — 코이핀 세 칸 틀',",
        "        what: '다섯 나라를 고르면 그 나라 커브와 테너 단면 — 코이핀 세 칸 틀',",
        "허용 횟수를 넘는 (파일, 글자) 짝이 없다 — **새로 생긴 것**",
    ),
    (
        # ★ 2026-11-06 — 위 플랜트는 **새 자리**에 새 문구를 심는다. 이것은 **이미 허용된**
        #   문구(`macro/global/page.tsx` 의 「다섯 나라」, 허용 3회)를 **한 번 더** 심는다 —
        #   「같은 문단 안에 하나 더」가 줄 번호 허용이면 못 보고, 횟수 허용이면 보인다는
        #   것이 ALLOW 를 `file:line` 에서 `(file, snippet) → count` 로 바꾼 까닭이다.
        "나라 수 하드코딩: 이미 허용된 문구가 한 번 더 심김 — macro/global 「다섯 나라」 4번째",
        "app/(shell)/macro/global/page.tsx",
        "    </PanelGrid>\n      </div>\n    </div>\n  )\n}",
        "    </PanelGrid>\n      </div>\n    </div>\n  )\n}\n\n// [PLANT] 다섯 나라 — 이미 허용된 문구의 네 번째 자리",
        "새로 생긴 것",
    ),
    (
        "말줄임: CSS text-overflow",
        "app/globals.css",
        ".sr-axis {",
        ".sr-oops { text-overflow: ellipsis; }\n.sr-axis {",
        "어느 칸도 글자를 잘라",
    ),
    # ⚠ 2026-11-04 — 아래 다섯의 숙주가 `app/page.tsx` 였는데 그 파일은 이제 **여섯 줄짜리
    #   redirect** 다. 앵커가 하나도 안 맞아 **전부 SKIP** 이었다 — 「결함이 안 걸린다」가
    #   아니라 「심지도 못했다」이고, 요약 줄만 보면 둘이 똑같이 안 보인다.
    #   숙주를 `app/tokens/page.tsx`(토큰 견본, 실제로 뜨는 화면)로 옮긴다.
    (
        "말줄임: Tailwind truncate",
        "app/tokens/page.tsx",
        'className="text-title"',
        'className="text-title truncate"',
        "어느 칸도 글자를 잘라",
    ),
    (
        "말줄임: line-clamp",
        "app/tokens/page.tsx",
        'className="text-body"',
        'className="text-body line-clamp-2"',
        "어느 칸도 글자를 잘라",
    ),
    (
        "낱말 쪼갬: break-all",
        "app/tokens/page.tsx",
        'className="text-label">{name}',
        'className="text-label break-all">{name}',
        "낱말을 쪼개는 선언이 없다",
    ),
    (
        "keep-all 이 흩어짐",
        "app/tokens/page.tsx",
        "function Panel({",
        "const X = 'word-break: keep-all'\n\nfunction Panel({",
        "흩어져 있지 않다",
    ),
    (
        # ⚠ 앞 판은 `#a81926` 을 심었는데 그건 **지금 쓰지 않는 옛 값**이다. 가드는
        #   `direction.css` 에서 **살아 있는 값**을 읽어 찾으므로 옛 값은 당연히 안 걸린다.
        #   심는 값도 정본에서 가져온다(`--sr-bad` 라이트).
        "방향색 값을 직접 적음",
        "components/DeltaCell.tsx",
        "const glyph = directionGlyph(delta)",
        "const oops = '#ab1a28'\n  const glyph = directionGlyph(delta)",
        # 시험 이름은 「색 «값»은 direction.css 에만 산다」다. 앞 판의 기다리는 글자에
        # 「방향」이 붙어 있어 **빨개져도 FAIL 로 셌다** — 가드가 아니라 플랜트가 틀렸다.
        "색 «값»은 direction.css 에만",
    ),
    (
        "방향색을 캐리에 걸음",
        "components/DeltaCell.tsx",
        "const glyph = directionGlyph(delta)",
        "const bad = toneClass(carry)\n  const glyph = directionGlyph(delta)",
        "변화분에만 걸린다",
    ),
    (
        "방향 클래스를 리터럴로 박음",
        "app/tokens/page.tsx",
        'className="text-body"',
        "className={'sr-good'}",
        "리터럴로 박았다",
    ),
    (
        # ⚠ 2026-11-04 — 앞 판의 찾을 문자열이 `tintClass(delta)` 였는데 코드는 이미
        #   `tintClass(delta, good)` 였다. **몇 달 내내 SKIP 이었다** — 「심은 결함이 안
        #   걸린다」보다 나쁜 「심지도 못했다」다. 앵커는 코드에서 복사해 온다.
        "DeltaCell 에서 부품 하나를 뺌",
        "components/DeltaCell.tsx",
        "tintClass(delta, good)",
        "''",
        "네 부품이 한 벌",
    ),
    (
        "브랜드색을 숫자 자리에",
        "components/DeltaCell.tsx",
        "  const ink = toneClass(delta, good)",
        "  const oops = 'sr-tnum text-[var(--color-accent)]'\n  const ink = toneClass(delta, good)",
        "브랜드색을 수에 쓰지 않는다",
    ),
    # ── 목록형 표는 민무늬 · 행렬만 틴트 (2026-11-04) ────────────────────────────
    (
        "목록 표에 틴트가 돌아옴",
        "components/DeltaCell.tsx",
        "  if (!tint)\n",
        "  if (false)\n",
        "기본 변화 칸에 틴트가 깔렸다",
    ),
    (
        "틴트 칸이 다시 «알약»이 됨",
        "components/DeltaCell.tsx",
        "sr-tnum -mx-2 -my-0.5 block px-2 py-0.5",
        "sr-tnum inline-block px-1",
        "칸을 가장자리까지 안 채운다",
    ),
    (
        "원장에 없는 자리에서 틴트를 켬",
        #   ⚠ 숙주를 옮겼다(2026-11-05). 앞 숙주 `curve/change/page.tsx` 에는 이제
        #     `<DeltaCell>` 이 **한 칸도 없다** — 그래서 이 펄이 전수 실행에서 MISS 였고,
        #     「안 걸림」이 아니라 **「심지도 못함」**이었다. 살아 있는 숙주로 바꾼다.
        "app/(shell)/flow/_grid.tsx",
        "    return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} />",
        "    return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} tint />",
        "원장에 없는 틴트",
    ),
    (
        "단위 꼬리를 두 곳에서 지음",
        "components/DataTable.tsx",
        "function renderCell<T>(",
        "function Unit({ unit }: { unit: string }) {\n  return <span>{unit}</span>\n}\n\n"
        "function renderCell<T>(",
        "꼬리(단위)를 짓는 곳은 한 곳뿐",
    ),
    (
        "패널 머리에 테두리 배지가 돌아옴",
        "components/Panel.tsx",
        "{badge && <span className={badge.cls}>{badge.label}</span>}",
        "{badge && <span className={`rounded-control border px-1 ${badge.cls}`}>{badge.label}</span>}",
        "패널 머리에 테두리 배지를 달지 않는다",
    ),
    (
        # ⚠ 2026-11-04 — 앞 판은 「색«만» 바꾼다」를 기다렸는데 **그 시험이 없다.**
        #   관례 스위치(`[data-conv]`)를 지우면서 같이 사라졌고 플랜트만 남았다.
        #   지금 그 자리를 지키는 시험은 「관례 스위치는 없다」이므로 그걸 겨눈다.
        "관례 스위치가 되살아남",
        "theme/direction.css",
        ":root {\n  --sr-good:",
        "[data-conv='us'] {\n  --sr-good: #07663d;\n}\n\n:root {\n  --sr-good:",
        "관례 스위치는 없다",
    ),
    (
        "0 에 글리프를 붙임",
        "lib/format.ts",
        "  if (d === 'down') return '↘'\n  return ''",
        "  if (d === 'down') return '↘'\n  return '→'",
        "부호를 지운다",
    ),
    # ── 칩 낱말 하나 (2026-11-04) ───────────────────────────────────────────────
    #   [OWNER] 「기술지표 일원화했으면 MR보드에서 다 연결해둔다거나 이런거 다 어디갔냐」.
    #   ★★★ 아래 여섯이 **「한쪽만 고쳐도 초록」을 막는지**를 각각 증명한다. 넷은 소스,
    #     둘은 덤프다 — 소스만 심으면 자료가 갈린 날을 못 보고, 덤프만 심으면 화면이
    #     제 손으로 칩을 적은 날을 못 본다.
    # ── 코이핀 CURV·SPRD 복제 (2026-11-04) ──────────────────────────────────────
    #   오너가 코이핀 12장을 직접 찍어 「우리는 35%, 저쪽은 60%」처럼 **손으로 세어** 줬다.
    #   그 일곱은 되돌아가도 아무 시험도 안 울던 자리다. 여섯을 심어 가드를 겨눈다 —
    #   넷은 소스(그림·부품·띠·말투), 둘은 **덤프**(묶음 넷·0 과 못 잼).
    (
        "겹치기 그림이 다시 작아짐 (--chart-h 자리로)",
        "app/(shell)/curve/curve/CurveRows.tsx",
        "const FIG_H = 440",
        "const FIG_H = 176",
        "FIG_H 가 400 아래다",
    ),
    (
        "큰 수 띠가 돌아옴 (코이핀 CURV 에는 없다)",
        #   ⚠ 앵커가 `<PanelGrid>` 였는데 **수직 조각이 그 틀을 걷어냈다**(2026-11-05).
        #     내 변경이 펄을 조용히 못 쓰게 만든 자리다 — 전수 실행이 MISS 로 잡았다.
        "app/(shell)/curve/curve/page.tsx",
        '    <div className="cv-root">',
        '    <div className="cv-root">\n      <HeadlineStrip items={[]} />',
        "큰 수 띠를 안 세운다",
    ),
    (
        # 2026-11-04 레인 7 — 앞 앵커가 `{ramp && <RampKey` 였는데 그 범례를 걷었다.
        # 앵커가 사라지면 플랜트가 **조용히 SKIP** 이다(이 파일 머리의 사고와 같은 꼴).
        "설명 문단이 돌아옴",
        "app/(shell)/curve/curve/Spreads.tsx",
        "  const lagTable = picked && (",
        "  const oops = <p>행이 줄이고 열이 종별입니다.</p>\n  const lagTable = picked && (",
        "명사로 끝내라",
    ),
    (
        "덤프에서 퓨처스왑 묶음이 사라짐",
        "public/data/curve_hist.json",
        '"id":"futureswap"',
        '"id":"futureswapOops"',
        "묶음이 넷이다",
    ),
    (
        "못 센 칸을 0 으로 메움",
        "public/data/curve_hist.json",
        '"why":"국채선물은 국고채만',
        '"now":0,"why":"국채선물은 국고채만',
        "obs 0 인데 값이 있다",
    ),
    # ── 코이핀 ECON 복제 — 여섯 나라 × 지표 13 (2026-11-04) ─────────────────────
    #   이 표는 247칸 중 절반이 `-` 다. 그 상태에서 조용히 틀어지는 길 다섯을 심는다.
    #   ★ 앵커는 **수에 안 매달리게** 짰다(`"cells": ` 뒤에 값을 끼워 넣는 식) — 자료가
    #     늘면 수가 바뀌고, 수를 앵커로 쓰면 플랜트가 SKIP 으로 조용히 죽는다
    #     (이 파일 머리의 ⚠ 두 줄이 그 사고 기록이다).
    (
        "ECON: 빈 열을 지움 (「비어 보이니까」)",
        "public/data/macro_econ.json",
        '"id": "gdpq",',
        '"id": "gdpqOops",',
        "코이핀 ECON 의 열 묶음과 다르다",
    ),
    (
        #   ⚠ 앵커는 **실제로 비어 있는 칸**이어야 한다. 앞 판은 `gdp` 였는데 나라를
        #     여섯으로 줄이자 그 열이 6/6 으로 차서 **SKIP** 이 됐다 — 「안 걸린다」보다
        #     나쁜 「심지도 못했다」다. 지금 비어 있는 첫 칸은 미국의 `gdpy` 다.
        "ECON: 못 잰 칸에 0 을 메움",
        "public/data/macro_econ.json",
        '"gdpy": {\n     "v": null,',
        '"gdpy": {\n     "v": 0,',
        "에 값은 있는데 기준일이 없다",
    ),
    (
        "ECON: 오너가 안 고른 나라가 끼어듦",
        "public/data/macro_econ.json",
        #   ⚠ 앵커가 `"id": "au",` 였는데 2026-11-04 에 호주가 빠지면서 **SKIP** 이 됐다.
        #     「안 걸린다」와 「심지도 못했다」가 요약에서 똑같이 보이는 바로 그 사고다
        #     (이 파일 머리의 ⚠). 앵커를 **남는 나라**로 옮긴다 — 영국은 오너 원장의
        #     마지막 줄이라 나라가 더 줄어도 가장 늦게 사라진다.
        '"id": "gb",',
        '"id": "gbOops",',
        "나라 묶음이나 순서가 오너 결정과 다르다",
    ),
    (
        "ECON: 박자별 열 수를 손으로 적음",
        "public/data/macro_econ.json",
        '"cadences": {\n  "',
        '"cadences": {\n  "oops": 0,\n  "',
        "박자별 열 수가 다시 센 것과 다르다",
    ),
    (
        "ECON: 채운 칸 수를 손으로 적음",
        "public/data/macro_econ.json",
        '"fill": {\n  "cells": ',
        '"fill": {\n  "cells": 999,\n  "cellsOops": ',
        "칸 수가 나라 × 지표가 아니다",
    ),
    (
        "ECON: 새 열이 박자를 안 적고 들어옴",
        "public/data/macro_econ.json",
        '"cadence": "분기",',
        '"cadence": "",',
        "의 박자가 넷 밖이다",
    ),
    (
        "ECON: GMD 를 한쪽 파일만 다시 받음",
        "public/data/econ_gmd.json",
        '"gdpUsdMn": 30762098,',
        '"gdpUsdMn": 30762099,',
        "의 명목 GDP 가 두 파일에서 다르다",
    ),
    # ── 코이핀 SPRD 세 칸 틀 복제 (2026-11-04, 레인 7) ──────────────────────────
    #   [OWNER] 「이런 부분들 코이핀이랑 너무 다르잖아 … 구성 자체를 흔들어도 된다」.
    #   되돌아가도 아무 시험이 안 울던 자리 열하나. 넷은 틀·행렬, 셋은 음수 표기, 넷은 자(CSS).
    (
        "세 칸 틀을 다시 세로 더미로",
        "app/(shell)/curve/curve/Spreads.tsx",
        "      <SplitFrame",
        "      <SplitFrameOops",
        "세 칸 틀을 안 쓴다",
    ),
    (
        "오른쪽 칸이 통째로 사라짐",
        "app/(shell)/curve/curve/Spreads.tsx",
        "        right={",
        "        rightOops={",
        "SplitFrame 의 오른쪽 칸이 없다",
    ),
    (
        "줄 이름이 다시 둘이 됨 (오너가 집은 그 자리)",
        "app/(shell)/curve/curve/Matrix.tsx",
        '<th scope="row">{p.label}</th>',
        '<th scope="row">{p.label}<span>{p.id}</span></th>',
        "줄머리 칸에 이름이 둘 이상",
    ),
    (
        "단위 꼬리가 56칸 전부에 붙음",
        "app/(shell)/curve/curve/Matrix.tsx",
        'i === 0 && <span className="sr-mx-u">',
        'true && <span className="sr-mx-u">',
        "꼬리에 행 조건이 없다",
    ),
    (
        "행렬에 값 아닌 열이 돌아옴",
        "app/(shell)/curve/curve/Matrix.tsx",
        "  const lanes = d.matrix.lanes",
        "  const oops = <PctBar pct={null} />\n  const lanes = d.matrix.lanes",
        "행렬에 막대 열이 돌아왔다",
    ),
    (
        "농도 범례가 돌아옴",
        "app/(shell)/curve/curve/Matrix.tsx",
        "const STEPS = [",
        "const OOPS = RampKey\nconst STEPS = [",
        "에 범례가 돌아왔다",
    ),
    (
        "못 잰 칸에 틴트를 깔음 (「작은 값」으로 읽힌다)",
        "app/(shell)/curve/curve/Matrix.tsx",
        "style={hole ? undefined : { background: shade(ramp, c.now) }}",
        "style={{ background: shade(ramp, c.now) }}",
        "못 잰 칸에도 인라인 틴트가 깔린다",
    ),
    (
        "행렬이 다시 괄호를 씀",
        "app/(shell)/curve/curve/Matrix.tsx",
        "return mag === 0 || v > 0 ? body : `-${body}`",
        "return mag === 0 || v > 0 ? body : `(${body})`",
        "괄호가 돌아왔다",
    ),
    (
        # ★ 행렬 하나 고치려고 정본을 열면 주간 리포트 관례를 쓰는 화면이 **전부** 바뀐다.
        "리포 정본(accounting)을 같이 바꿈",
        "lib/format.ts",
        #   ⚠ **규약이 뒤집혔다**(job5 2026-11-06): 옛 `accounting()` 은 괄호였고 지금
        #     `signed()` 는 **빼기표**가 맞다 ⇒ 심을 것도 뒤집어 **괄호를** 넣는다.
        #     앞 판은 옛 방향(괄호 → 빼기표)을 심어서 **이미 맞는 것을 또 맞게** 바꿨고,
        #     그래서 앵커가 사라진 뒤로 아무것도 증명하지 않았다.
        "return value < 0 ? `-${body}` : body",
        "return value < 0 ? `(${body})` : body",
        "음수에 빼기표를 쓰고 괄호를 씌우지 않는다",
    ),
    (
        "목록의 수준 칸만 괄호로 되돌림 (한 화면에 두 모양)",
        "app/(shell)/curve/curve/Spreads.tsx",
        "{bpMinus(c?.now)}",
        "{bp(c?.now)}",
        "수준 칸은",
    ),
    (
        "행렬의 자에 날 치수를 적음",
        "app/(shell)/curve/curve/spreads.css",
        "  height: var(--row-control);",
        "  height: 30px;",
        "날 치수",
    ),
    (
        "값 칸에 가로선이 돌아옴 (틴트가 띠로 안 읽힌다)",
        "app/(shell)/curve/curve/spreads.css",
        ".sr-matrix tbody td {\n  cursor: pointer;",
        ".sr-matrix tbody td {\n  border-bottom: var(--mark-hair) solid var(--color-hairline);\n  cursor: pointer;",
        "값 칸에 가로선이 돌아왔다",
    ),
    (
        "행렬의 수가 다시 오른쪽 정렬",
        "app/(shell)/curve/curve/spreads.css",
        "  text-align: center;",
        "  text-align: right;",
        "수가 가운데가 아니다",
    ),
    # ── 그림 레인 — **ECharts 를 떼고 visx 로** (2026-11-09) ──────────────────
    #
    # ★★★ **앞 판의 이 블록 열둘 중 일곱이 «심지도 못한» 상태였다**(앵커 부재 = rc 4).
    #   `render.ts`·`ChangeChart.tsx` 는 지워졌고, `TimeSeries`·`CurveChart` 의 ECharts
    #   앵커(`initChart(box.current)`·`lineStyle: { width … }`·`showSymbol`·`symbolSize`)는
    #   같은 날 LWC 로 옮겨지며 사라졌다. **숙주가 없어진 펄은 아무것도 증명하지 않는다** —
    #   그래서 과녁을 지금 코드로 옮겨 적는다.
    # ⚠ 되돌아가면 **화면이 조용히 틀린다**(축 글자가 Arial 10px 로, 발산 스택이 한쪽으로
    #   쌓이고, 이름표가 잘린다). 전부 오류가 안 나는 고장이라 심어서 확인한다.
    (
        "ECharts 가 돌아옴 (한 자리만)",
        "components/charts/Scatter.tsx",
        "import { Circle, Line } from '@visx/shape'",
        "import { Circle, Line } from '@visx/shape'\nimport * as echarts from 'echarts/core'",
        "쫓아낸 그림 라이브러리가 돌아왔다",
    ),
    (
        "ECharts 가 의존성으로 돌아옴",
        "package.json",
        '    "lightweight-charts": "^5.2.1",',
        '    "echarts": "^6.1.0",\n    "lightweight-charts": "^5.2.1",',
        "가 아직 의존성에 있다",
    ),
    (
        # visx 축의 기본값에는 `fill:'#222'`·`fontFamily:'Arial'`·`fontSize:10` 이 박혀 있다.
        # **객체로** 넘기면 합쳐져서 그 셋이 살아남는다 — 글자 훑기로는 안 보이는 사고다.
        "축 글자를 visx 기본값에 맡김 (함수 → 객체)",
        "components/charts/Scatter.tsx",
        #   ⚠ **괄호까지 같이 바꿔야 한다.** 여는 쪽만 바꾸면 파일이 파싱조차 안 되고,
        #     그러면 시험은 빨개지지만 **가드가 잡은 것이 아니다**(PARSE_ERROR). 심은 결함이
        #     문법 오류로 떨어지는 펄은 아무것도 증명하지 않는다 — 실제로 한 번 그랬다.
        "            tickLabelProps={() => ({\n              className: 'sr-axis',\n              dy: '0.25em',\n              textAnchor: 'middle' as const,\n              fontFamily: t.font,\n            })}",
        "            tickLabelProps={{\n              className: 'sr-axis',\n              dy: '0.25em',\n              textAnchor: 'middle' as const,\n              fontFamily: t.font,\n            }}",
        #   ⚠ 기대 글자는 **먼저 터지는 단언**의 것이어야 한다. 처음엔 「Arial 이 샜다」로
        #     적었는데, 기본값 셋이 **같이** 새서 `font-size` 단언이 **먼저** 터졌고
        #     플랜트가 「빨개졌지만 다른 검사가 잡았다」로 떨어졌다. 같은 결함인데
        #     기대가 틀린 것이고, 그 둘을 안 가르면 가드 구멍으로 오진한다.
        "축 글자에 날 치수가 박혔다",
    ),
    (
        "눈금의 수를 `toFixed` 로 따로 셈 (표와 그림이 갈린다)",
        "components/charts/Scatter.tsx",
        "  const fx = unitFormatter(xUnit, tickDigits(xExt.max - xExt.min))",
        "  const fx = (v: number) => v.toFixed(1)",
        "아래 축 글자",
    ),
    (
        "격자 잉크를 손으로 셈 (rgba 를 베낌)",
        "components/charts/Scatter.tsx",
        "          <GridRows\n            scale={ys}\n            width={iw}\n            tickValues={yTicks}\n            stroke={gridInk(t)}",
        "          <GridRows\n            scale={ys}\n            width={iw}\n            tickValues={yTicks}\n            stroke=\"rgba(18, 52, 86, 0.66)\"",
        "부품이 rgba 를 손으로 짓는다",
    ),
    (
        "이름표 더미를 안 짓고 라이브러리에 맡김",
        "components/charts/Scatter.tsx",
        "  const labelDy = showLabels ? placeLabels(labelBoxes, 0, ih) : []",
        "  const labelDy = showLabels ? labelBoxes.map(() => 0) : []",
        "산점이 이름표 자리를 안 센다",
    ),
    (
        "오른쪽 끝 이름표를 안 뒤집음 (그림 밖으로 잘린다)",
        "components/charts/Scatter.tsx",
        "    const flip = rightX + w > iw",
        "    const flip = false",
        "이름표 정렬",
    ),
    (
        # ECharts 의 `stackStrategy: 'samesign'` 자리. 빠지면 음수가 양수 더미 위에서
        # 아래로 자라 **0 선이 뜻을 잃는다** — 그림은 멀쩡해 보인다.
        "발산 스택이 한쪽으로 쌓임 (`offset` 이 빠짐)",
        "components/charts/DivergingStack.tsx",
        '            offset="diverging"',
        '            offset="none"',
        "네모가 0 선을 가로지른다",
    ),
    (
        "높이 0 인 칸도 네모를 그림 (「안 샀다」가 「0 을 샀다」로)",
        "components/charts/DivergingStack.tsx",
        "                  if (!(bar.height > 0)) return null",
        "                  if (false) return null",
        "발산 스택 — DOM 으로 센다",
    ),
    (
        "세로 격자를 띠 **가운데**에 그음 (막대를 꿰뚫는다)",
        "components/charts/DivergingStack.tsx",
        "              scale={scaleLinear<number>({\n                domain: [0, categories.length],\n                range: [0, iw],\n              })}\n              tickValues={Array.from({ length: categories.length - 1 }, (_, i) => i + 1)}\n",
        "              scale={xs}\n",
        "세로 격자",
    ),
    (
        # ⛔ 눈으로 본 실측(2026-11-09)에서 **실제로 났던** 결함이다 — `flow/holdings` 의
        #   40거래일 판에서 첫 라벨이 `09-08` 대신 `3-08` 로 섰다. 가드가 없으면 다음 사람이
        #   여백을 0 으로 되돌리고 **아무 오류도 안 난다**(잘린 글자는 조용하다).
        "칸 이름의 반폭을 안 비움 (첫 글자가 잘린다)",
        "components/charts/DivergingStack.tsx",
        "  const left = halfLabel(categories[0] ?? '')",
        "  const left = 0",
        "첫 라벨의 왼쪽 끝이 그림 밖이다",
    ),
    (
        "못 잰 합계(`null`)에도 삼각을 찍음",
        "components/charts/DivergingStack.tsx",
        "              if (v == null) return null\n",
        "",
        "합계 삼각이 **잰 칸에만** 선다",
    ),
    (
        "격자선 복귀 — 잉크를 1 로 (「흐린 게 안 보여서」)",
        "components/charts/theme.ts",
        "export const GRID_INK = 0.66",
        "export const GRID_INK = 1",
        "격자가 코이핀보다 진하다",
    ),
    (
        "격자를 아주 지움 (오너 말을 글자대로 따름)",
        "components/charts/theme.ts",
        "export const GRID_INK = 0.66",
        "export const GRID_INK = 0",
        "격자를 아주 지웠다",
    ),
    (
        "0 선 꼴을 바꿈 (격자와 같은 꼴이 되면 기준으로 안 읽힌다)",
        "components/charts/theme.ts",
        "export const ZERO_DASH: [number, number] = [1, 1]",
        "export const ZERO_DASH: [number, number] = [4, 4]",
        "0 선 꼴이 바뀌었다",
    ),
    (
        "커브의 마디 점을 끔",
        "components/charts/CurveChart.tsx",
        "        pointMarkersVisible: true,",
        "        pointMarkersVisible: false,",
        "커브에서 마디 점이 꺼졌다",
    ),
    (
        "시계열에 마디 점이 켜짐 (750영업일이면 선이 띠가 된다)",
        "components/charts/TimeSeries.tsx",
        "        pointMarkersVisible: false,",
        "        pointMarkersVisible: true,",
        "시계열에 마디 점이 켜졌다",
    ),
    #   ⛔ **거둔 펄 하나 — 2026-11-10.** 「배지와 점 라벨이 서로 다른 셈을 들음」이 여기
    #     있었다. 숙주(`theme.ts::stackBadges`)와 겨눌 시험(`chart-render` 의 「더미 짓는
    #     규칙이 한 벌이다」)이 **둘 다 같은 날 사라졌다** — 끝 배지는 LWC 가 제 손으로
    #     그리고 점 라벨은 2026-11-09 에 없앴으므로 코드 소비자가 0 이었다.
    #     ★ 숙주를 지우면 그 숙주를 겨누던 펄도 같은 커밋에서 거둔다 — 안 거두면 전수가
    #       rc 4 로 죽고, 그러면 **가드 124개가 하루 동안 한 번도 증명되지 않는다**
    #       (인계문 2026-11-10 §6-⑤ 가 그 사고다. 「전수가 빨갛다」는 「하나가 빨갛다」보다
    #       나쁘다 — 아무것도 안 세고 지나간다).
    #   ── 뜨는 창의 자료(2026-11-04). 숙주가 **덤프 산출물**이다 — 이 넷이 지키는 것은
    #     코드 모양이 아니라 **실린 수**이고, 그러니 심을 자리도 그 수여야 한다.
    #     ⚠ 되돌리기가 `finally` 에서 원문을 그대로 쓰므로 JSON 도 안전하다(바이트 단위).
    #   ── 백테스트 북(2026-11-10). **서버가 거부하는 것을 화면이 제안하지 않는다** —
    #     목록에 넣어 두면 누를 때마다 422 가 나고 사람은 「고장났다」로 읽는다.
    (
        "백테스트: 포워드를 담을 수 있다고 함 (누를 때마다 422)",
        "lib/booktest.ts",
        "export const BOOKABLE_KINDS = new Set([\n  'outright',",
        "export const BOOKABLE_KINDS = new Set([\n  'forward',\n  'outright',",
        "포워드를 담을 수 있다고 적혀 있다",
    ),
    (
        "백테스트: 채권에 **매도**를 허용 (서버가 거절한다)",
        "lib/booktest.ts",
        "    if ((k === 'cashbond' || k === 'assetswap') && r.direction !== 1) return false",
        "",
        "매도가 통과했다",
    ),
    (
        "백테스트: 청산일이 빈 칸으로 **실린다** (엔진이 날짜로 읽는다)",
        "lib/booktest.ts",
        "        (v, i) => i < 4 || (typeof v === 'string' && v !== ''),",
        "        () => true,",
        "청산일이 비면",
    ),
    (
        "백테스트: 날짜를 `Date` 로 돌려 **하루를 잃음** (시간대)",
        "lib/booktest.ts",
        "  const m = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(asof)",
        "  const m = null as RegExpExecArray | null\n  void asof",
        "1년 전",
    ),
    #   ── 아카이브 소독(2026-11-11). **거르개가 아니라 허용목록**이다 — 「`<script>` 를
    #     지운다」로 지으면 빠뜨린 것이 통과하고 무엇을 빠뜨렸는지 알 길이 없다.
    #     ⚠ 숙주가 escape 그 자체라 심는 자리가 **한 줄**이다.
    (
        "아카이브: escape 를 건너뜀 (바깥 글이 태그로 선다)",
        "lib/telegramHtml.ts",
        "  let s = html.replace(/[&<>]/g, (c) => ESC[c] as string)",
        "  let s = html",
        "글자로",
    ),
    (
        "아카이브: href 에 아무 스킴이나 허용 (`javascript:` 가 링크가 된다)",
        "lib/telegramHtml.ts",
        "  return /^https?:\\/\\/[^\\s\"'<>]+$/.test(url) ? url : null",
        "  return url",
        "href 로 섰다",
    ),
    #   ── 발행 통계(2026-11-10). **한 표처럼 생겼는데 한 표가 아니다** — 구분마다
    #     실리는 열이 다르다. 섞으면 「응찰률 0배」 같은 거짓이 생긴다.
    (
        "발행: 응찰 강도 표에 **비경쟁**이 섞임 (응찰률이 빈 줄이 선다)",
        "public/data/issuance.json",
        '"bidToCover": ',
        '"bidToCoverWas": ',
        "응찰 강도가 없는 줄이 섞였다",
    ),
    (
        "발행: 「무엇이 비는지」를 덤프가 안 적음",
        "public/data/issuance.json",
        '"id": "issuance.noncomp.strength"',
        '"id": "issuance.noncomp.strengthWas"',
        "비경쟁의 빈 응찰 강도를 안 적었다",
    ),
    (
        "발행: 화면이 응찰률에 **좋/나쁨 색**을 입힘 (없는 판단을 지어낸다)",
        "app/(shell)/cal/issuance/page.tsx",
        '                    <td className="sr-num">{signed(r.bidToCover, 1)}</td>',
        '                    <td className="sr-num"><span className={toneClass(r.bidToCover, \'up\')}>{signed(r.bidToCover, 1)}</span></td>',
        "좋/나쁨 색을 입혔다",
    ),
    #   ── 시뮬레이션(2026-11-10). **옮겨 온 산술**이라 한 줄만 달라도 수가 갈린다 —
    #     실측으로 6M 마디 하나가 **8,186원**을 바꿨다.
    (
        "시뮬: 쇼크 커브에서 마디 하나를 뺌 (엔진의 보간이 달라진다)",
        "lib/simbody.ts",
        "    [20, spread10y + (spread30y - spread10y) * 0.5],\n",
        "",
        "스왑 마디 수",
    ),
    (
        "시뮬: 6M 마디를 보간 대신 **짧은 끝 그대로** (8,186원이 바뀐 자리)",
        "lib/simbody.ts",
        "  const sixMSpread = cdSpread + ((spread1y - cdSpread) * (0.5 - 0.25)) / (1.0 - 0.25)",
        "  const sixMSpread = cdSpread",
        "스왑 6M",
    ),
    (
        "시뮬: 방향 이름을 거꾸로 (+1 을 「리시브」로)",
        "lib/simbody.ts",
        "  const pay = direction > 0 ? '페이' : '리시브'",
        "  const pay = direction > 0 ? '리시브' : '페이'",
        "페이",
    ),
    (
        "시뮬: `step` 인데 경로를 같이 보냄 (엔진이 계단을 무시한다)",
        "lib/simbody.ts",
        "    customPath: shape === 'ramp' ? [{ day: 0, bp: 0 }, { day: simDays, bp: shockBp }] : [],",
        "    customPath: [{ day: 0, bp: 0 }, { day: simDays, bp: shockBp }],",
        "customPath",
    ),
    #   ── PD 인수 보정(2026-11-10). **가정이 섞인 수**를 그리는 화면이다 — 「수가 맞나」
    #     만큼 「가정이라고 말하나」가 중요하다.
    (
        "PD 보정: 가정을 **사실**로 적음 (60 이 공표된 수처럼 읽힌다)",
        "public/data/flow_pd.json",
        '"kind": "가정",',
        '"kind": "사실",',
        "60 이 가정으로 안 적혀 있다",
    ),
    (
        "PD 보정 덤프: 받은 몫을 떼어 버림 (보정이 더하기인지 못 센다)",
        "public/data/flow_pd.json",
        '"fiTake":',
        '"fiTakeWas":',
        "금투 몫",
    ),
    (
        "PD 보정: 화면이 「가정/사실」을 **안 적음**",
        "app/(shell)/flow/pd/page.tsx",
        "<td className=\"text-[var(--color-fg)]\">{basis.share.kind}</td>",
        "<td className=\"text-[var(--color-fg)]\">60%</td>",
        "`basis.share.kind` 가 표의 칸에 안 선다",
    ),
    (
        "PD 보정 덤프: 별표가 화면 글자로 샘 (JSX 는 마크다운이 아니다)",
        "public/data/flow_pd.json",
        '"supplyDefn": "경쟁',
        '"supplyDefn": "**경쟁**',
        "덤프가 싣는 글자에 별표가 있다",
    ),
    #   ── MR 계획면(2026-11-10). 돈(만원)과 금리(bp)가 **한 표에 섞여** 있고 기준일이
    #     **셋**이다 — 둘 다 틀려도 그럴듯해 보인다.
    (
        "MR 계획: 화면이 돈을 또 나눔 (덤프가 이미 만원으로 줬다)",
        "app/(shell)/scan/plan/page.tsx",
        "                        <Chg v={r.perf1y?.totalPnl} good=\"up\" digits={0} />",
        "                        <Chg v={(r.perf1y?.totalPnl ?? 0) / 10_000} good=\"up\" digits={0} />",
        "덤프가 이미 했다",
    ),
    (
        "MR 계획: 기준일 셋을 하나로 묶음 (나머지 둘이 거짓말이 된다)",
        "app/(shell)/scan/plan/page.tsx",
        "        <span className=\"text-[var(--color-fg)]\">기준일 {asofText(d.asof)}</span>",
        "        <span className=\"text-[var(--color-fg)]\">기준일 {d.asof.irs}</span>",
        "asofText",
    ),
    (
        "MR 계획 덤프: 순위에 구멍 (1위를 떼어 버림)",
        "public/data/mr_plan.json",
        '"rank": 1,',
        '"rankWas": 1,',
        "순위",
    ),
    #   ── 모멘텀 슬리브(2026-11-10). 수가 작고(명목 2.40억) 부호 규약이 뒤집혀 있어
    #     **틀려도 그럴듯해 보인다.** 그래서 「틀리는 모양」을 넷 심는다.
    (
        "슬리브: 화면이 단위를 또 나눔 (덤프가 이미 억원으로 줬다)",
        "app/(shell)/scan/sleeve/page.tsx",
        "<span className=\"text-stat sr-tnum\">{signed(d.faceTotal, 2)}</span>",
        "<span className=\"text-stat sr-tnum\">{signed((d.faceTotal ?? 0) / 1e8, 2)}</span>",
        "덤프가 이미 했다",
    ),
    (
        "슬리브: 화면이 신호를 제 손으로 뒤집음 (저쪽이 `rate` 를 주는데)",
        "app/(shell)/scan/sleeve/page.tsx",
        "      <Chg v={c.rate} good=\"down\" />",
        "      <Chg v={-(c.signal ?? 0)} good=\"down\" />",
        "`rate` 를 써라",
    ),
    (
        "슬리브: 내려간 북(`/momentum/board`)을 그림",
        "app/(shell)/scan/sleeve/page.tsx",
        "  const d = readMomentumSleeve()",
        "  const d = readMomentumSleeve() ?? (momentumBoard as never)",
        "내려간 북",
    ),
    (
        "슬리브 덤프: 신호 격자에 구멍 (룩백 하나를 떨어뜨림)",
        "public/data/momentum_sleeve.json",
        '"lookback": 20,',
        '"lookbackWas": 20,',
        "룩백 칸이 모자라다",
    ),
    #   ── `/v2` POST 허용목록(2026-11-10). 지키는 것이 **구멍의 크기**다 — 구멍은 조용히
    #     넓어진다. 셋을 심는다: 목록을 넓힘 · 막는 자리를 fetch 뒤로 옮김 · 막는 응답을
    #     404 로 바꿈. 글자 세기의 약점을 아는 가드라 **실제로 심어** 증명한다.
    (
        "`/v2` POST: 허용목록에 **북을 바꾸는 것**이 섞여 들어옴 (paper/trade)",
        "app/api/v2/[...path]/route.ts",
        "  'instruments/expand',\n  'simulate',",
        "  'instruments/expand',\n  'simulate',\n  'paper/trade',",
        "상태를 바꾸는 경로가 허용목록에 들어왔다",
    ),
    #   ★ **실제로 났던 결함**을 그대로 심는다 — 2026-11-10 에 `market-data/live` 가
    #     「live 시세」로 읽혀 계산 쪽에 들어갔고, 핸들러는 `update_live` 로 **쓴다**.
    #     보안 검토가 잡았다. 이름으로 가른 자리는 **다시 그렇게 갈린다.**
    (
        "`/v2` POST: 쓰기 엔드포인트를 **이름만 보고** 계산 쪽에 넣음 (market-data/live)",
        "app/api/v2/[...path]/route.ts",
        "  'credit-curve/series',\n]",
        "  'credit-curve/series',\n  'market-data/live',\n]",
        "상태를 바꾸는 경로가 허용목록에 들어왔다",
    ),
    (
        "`/v2` POST: **절대 금지**를 통째로 떼어 버림 (paper/ 가 열린다)",
        "app/api/v2/[...path]/route.ts",
        "const POST_NEVER: readonly string[] = ['paper/', 'market-data/live']",
        "const POST_NEVER: readonly string[] = []",
        "북을 바꾸는 경로를 막는 자가 없다",
    ),
    (
        "`/v2` POST: 절대 금지를 허용목록 **뒤로** 옮김 (목록의 실수를 못 덮는다)",
        "app/api/v2/[...path]/route.ts",
        "  if (POST_NEVER.some((p) => route === p.replace(/\\/$/, '') || route.startsWith(p))) {\n    return NextResponse.json(\n      {\n        error: 'post_forbidden',\n        target: `/api/${route}`,\n        why: '가동 중인 북을 바꾸는 경로다 — Argus 는 읽기만 한다',\n      },\n      { status: 403 },\n    )\n  }\n\n  /* 몸통은 **JSON 만** 받는다. 셋 다 JSON 을 받는 엔드포인트이고, 다른 꼴(폼·멀티파트)을\n     그대로 흘려보내면 우리가 모르는 길이 하나 열린다 — 모르는 것을 넘기지 않는다. */\n  const ctype = req.headers.get('content-type') ?? ''\n  if (!/^application\\/json\\b/i.test(ctype)) {\n    return NextResponse.json(\n      { error: 'content_type_required', target: `/api/${route}`, need: 'application/json' },\n      { status: 415 },\n    )\n  }\n\n  /* 허용목록 밖이면 **upstream 을 부르지 않는다.** 막는 자리가 여기여야 한다 —\n     저쪽에 보내 놓고 응답으로 가르면 이미 늦다. */\n  if (!POST_ALLOWED.includes(route)) {\n    return NextResponse.json(\n      { error: 'post_not_allowed', target: `/api/${route}`, allowed: POST_ALLOWED },\n      { status: 405 },\n    )\n  }",
        "  if (!POST_ALLOWED.includes(route)) {\n    return NextResponse.json(\n      { error: 'post_not_allowed', target: `/api/${route}`, allowed: POST_ALLOWED },\n      { status: 405 },\n    )\n  }\n\n  /* 몸통은 **JSON 만** 받는다. 셋 다 JSON 을 받는 엔드포인트이고, 다른 꼴(폼·멀티파트)을\n     그대로 흘려보내면 우리가 모르는 길이 하나 열린다 — 모르는 것을 넘기지 않는다. */\n  const ctype = req.headers.get('content-type') ?? ''\n  if (!/^application\\/json\\b/i.test(ctype)) {\n    return NextResponse.json(\n      { error: 'content_type_required', target: `/api/${route}`, need: 'application/json' },\n      { status: 415 },\n    )\n  }\n\n  /* 허용목록 밖이면 **upstream 을 부르지 않는다.** 막는 자리가 여기여야 한다 —\n     저쪽에 보내 놓고 응답으로 가르면 이미 늦다. */\n  if (POST_NEVER.some((p) => route === p.replace(/\\/$/, '') || route.startsWith(p))) {\n    return NextResponse.json(\n      {\n        error: 'post_forbidden',\n        target: `/api/${route}`,\n        why: '가동 중인 북을 바꾸는 경로다 — Argus 는 읽기만 한다',\n      },\n      { status: 403 },\n    )\n  }",
        "절대 금지가 허용목록보다 뒤에 있다",
    ),
    (
        "`/v2` POST: 막는 자리를 upstream 뒤로 (보내 놓고 가른다)",
        "app/api/v2/[...path]/route.ts",
        "  if (!POST_ALLOWED.includes(route)) {",
        "  if (false && !POST_ALLOWED.includes(route)) {",
        "막는 분기가 없다",
    ),
    (
        "`/v2` POST: 막을 때 405 가 아니라 404 로 답함 (「없다」로 읽힌다)",
        "app/api/v2/[...path]/route.ts",
        "      { status: 405 },",
        "      { status: 404 },",
        "405 가 아니다",
    ),
    #   ── 주체 추이(2026-11-10). 그림이 **캔버스**라 DOM 으로 못 센다 ⇒ 「그림이 맞나」가
    #     아니라 **「그림이 받는 수가 맞나」**를 지킨다. 숙주가 덤프 산출물인 까닭이 그것이다.
    #     ⚠ 앵커에 **수를 안 쓴다**(위 2026-11-04 ⚠ 와 같은 까닭) — 열쇠 **이름**만 뗀다.
    (
        "주체 추이: 계열 묶음을 통째로 떼어 버림 (묵은 덤프 꼴)",
        "public/data/flow_daily.json",
        '"series": {',
        '"seriesWas": {',
        "`series` 칸이 없다 — 덤프가 묵었다",
    ),
    (
        "주체 추이: 누적을 떼어 버림 (화면이 제 손으로 셈하게 만드는 자리)",
        "public/data/flow_daily.json",
        '"cum":',
        '"cumWas":',
        "누적",
    ),
    (
        "주체 추이: 값이 실린 날 수를 거짓으로 적음 (미수집 계열이 고를 수 있게 선다)",
        "public/data/flow_daily.json",
        '"live":',
        '"liveWas":',
        "live",
    ),
    (
        "뜨는 창: 열쇠를 회차 번호(eventId)로 되돌림",
        "public/data/calendar.json",
        '"seriesKey": "te|',
        '"seriesKeyWas": "te|',
        "seriesKey 가 없다 — 그 카드는 창이 안 열린다",
    ),
    (
        "뜨는 창: 끊은 사실을 숨김 (있는 회차 수를 떼어 버림)",
        "public/data/calendar.json",
        #   ⚠ 앵커에 **수를 쓰지 않는다.** `"rounds": 97` 로 심었다가 다음 덤프에서 97 이
        #     아니게 되면 SKIP 이 되고, 「안 걸린다」와 「심지도 못했다」가 요약에서 똑같이
        #     보인다(이 파일 머리의 2026-11-04 ⚠ 가 그 사고다). 열쇠 **이름**을 떼면
        #     수가 어떻든 심긴다. 첫 `"rounds"` 가 `econ.history` 의 합계다.
        '"rounds": ',
        '"roundsWas": ',
        "회차 합이 다시 센 것과 다르다",
    ),
    (
        "뜨는 창: 못 잰 칸에 계열을 매닮",
        "public/data/macro_econ.json",
        '"v": null,\n     "asof": null,\n     "src": "",\n     "series": []',
        '"v": null,\n     "asof": null,\n     "src": "",\n     "series": [{"t": "2026-01-01", "v": 0}]',
        "못 잰 칸인데 계열이 붙어 있다",
    ),
    (
        "뜨는 창: 계열이 선 칸을 세는 칸 자체를 떼어 버림",
        "public/data/macro_econ.json",
        #   앵커에 수를 쓰지 않는 까닭은 위와 같다. `seriesFill` 이 사라지면 화면은
        #   「값이 찬 칸」 수를 그대로 적게 되고, 그건 창이 열리는 칸 수와 다른 수다.
        '"seriesFill": {',
        '"seriesFillWas": {',
        "macro_econ.json 에 seriesFill 이 없다",
    ),
    #   ── 「못 그리는 것」 원장의 주인(2026-11-04 · `guards/gap-owners.test.ts`).
    #     이 셋은 **실제로 일어난 결함**이다 — 화면 둘을 합치고 라우트 폴더를 지웠는데
    #     `GAP_OWNERS` 의 주인 줄이 그대로 남아 상황판이 죽은 주소를 찍고 있었다. 세 줄이
    #     그랬고 **아무 검사도 안 울었다**. 그래서 가드를 짓고 셋을 심어 본다.
    (
        "원장 주인: 합쳐서 사라진 라우트를 가리킴",
        "lib/today.ts",
        "'flow_lending.json': 'flow/holdings',",
        "'flow_lending.json': 'flow/lending',",
        "IA 에 없는 화면을 주인으로 적었다",
    ),
    (
        #   원장에 안 적힌 화면이 지워지는 쪽도 막는다 — ①만 두면 그 자리는 조용하다.
        #   `tools/check_routes.py` 가 같은 것을 보지만 **dev 서버가 떠 있어야** 돈다.
        "IA 의 화면 이름이 폴더와 갈라짐",
        "lib/ia.ts",
        "id: 'mpc',",
        "id: 'mpcx',",
        "page.tsx 가 없는 화면이 IA 에 있다",
    ),
    (
        "원장 열쇠에 덤프 파일이 아닌 것을 적음",
        "lib/today.ts",
        "'news.json': 'news/watch',",
        "'news': 'news/watch',",
        "덤프 파일 이름이 아니다",
    ),
    # ── 데이터 입구 (2026-11-05 · `guards/data-entry.test.ts`) ─────────────────
    #   [OWNER 2026-11-05 결정 ①] 값으로 가는 입구는 하나이고, **어느 원천이 실제로
    #   값을 줬는지**를 그 입구가 기록한다. 소수가 통일돼 있어서 **값만 보면 어느 원천인지
    #   알 수 없다** — 그래서 기계가 세야 하고, 아래 셋이 그 기계를 센다.
    (
        #   ★ 선언을 그대로 베끼면 되돌아간 날에 **틀린 원천 이름**이 적힌다.
        '입구: 실제로 준 원천 대신 **선언**을 적는다',
        'lib/data.ts',
        '      source: name,',
        '      source: e.primarySource,',
        '기록된 원천은 **대체**다',
    ),
    (
        #   ★ 「못 쟀다」를 뒤로 넘기면 **「없다」가 다른 원천의 값으로 메워진다**.
        '입구: 원천의 「못 쟀다」를 뒤로 넘긴다',
        'lib/data.ts',
        '    if (!got || got.asof == null) continue',
        '    if (!got || got.asof == null || got.value == null) continue',
        '뒤로 안 넘긴다',
    ),
    (
        #   ★ 「아직 안 셈」과 「없다」를 섞으면 화면이 `-` 와 `…` 를 같은 뜻으로 쓴다.
        '입구: pending 을 missing 으로 눕힌다',
        'lib/data.ts',
        "usedFallback: false, status: 'pending' }",
        "usedFallback: false, status: 'missing' }",
        '**「없다」와 다르다**',
    ),
    # ── 레지스트리 (2026-11-05 · `guards/registry.test.ts`) ────────────────────
    #   재작업 헌법 A1③「값 하나의 정의는 레지스트리 한 곳」을 지키는 가드 열아홉.
    #   ⚠ 2026-11-05 늦게 **숙주가 `lib/registry.ts` → `lib/registry.json` 으로 옮겼다**
    #     (오너 결정 ②: 자료는 언어 중립 JSON, TS 는 타입과 로더만). 앵커를 안 옮기면
    #     **조용히 SKIP** 이고 그건 「안 걸린다」보다 나쁘다.
    #   ★★★ 이 가드는 **짓는 중에 이미 한 번 울었다** — 레지스트리가 모르는 계열에
    #     던지게 해 두니 첫 실행에 `fut-3y`(죽은 중복)를 잡았다. 아래 일곱은 되돌아가는 길.
    (
        '레지스트리: 방향을 lib/macro.ts 에 다시 적음 (두 벌로 되돌림)',
        'lib/macro.ts',
        '  rate: asGood(DIRECTION.rate),',
        "  rate: 'down',",
        '방향을 다시 적었다',
    ),
    (
        '레지스트리: 방향을 lib/scan.ts 에 다시 적음',
        'lib/scan.ts',
        '  rate: asGood(DIRECTION.rate),',
        "  rate: 'down',",
        '방향을 다시 적었다',
    ),
    (
        #   ★ 커브 변화에 좋/나쁨을 입히면 **「커브가 섰다」가 손익 판단으로 읽힌다**.
        '레지스트리: 커브 변화에 좋/나쁨을 입힘',
        'lib/registry.json',
        '"curve": "magnitude"',
        '"curve": "down-good"',
        '커브·플라이 변화는 좋/나쁨이 아니다',
    ),
    (
        '레지스트리: 가격 소수를 2 로 되돌림 (오너 Q2 와 갈림)',
        'lib/registry.json',
        '"price": {\n   "unit": "",\n   "decimals": 3,',
        '"price": {\n   "unit": "",\n   "decimals": 2,',
        '수익률 3 · bp 1 · 가격 3',
    ),
    (
        '레지스트리: 묵음 문턱을 1배로 (크레딧이 상시 묵음이 된다)',
        'lib/registry.json',
        '"staleMultiple": 2,',
        '"staleMultiple": 1,',
        '문턱이 박자의 **2배**다',
    ),
    (
        #   ★ 달력일로 세면 **월요일 아침마다** 금요일 자료가 묵음이 된다.
        '레지스트리: 묵음을 달력일로 셈 (주말을 안 건너뜀)',
        'lib/registry.ts',
        '    if (w !== 0 && w !== 6) n++',
        '    n++',
        '주말을 건너뛴다',
    ),
    (
        #   ⚠ 이 펄은 **가드가 아니라 가드의 «자리»** 를 고치게 만들었다 — 처음엔
        #     `registry.test.ts` 에 있었고, 레지스트리의 던짐이 import 때 나서 파일
        #     전체가 죽으며 **다른 검사가 잡았다**. 지금은 `series-map.test.ts` 가
        #     지도만 import 해서 제 이름으로 잡는다.
        '레지스트리: 죽은 중복 id 를 되살림 (한 물건이 두 이름)',
        'components/charts/series.ts',
        "  'ktb-fut-10y': 6,",
        "  'ktb-fut-10y': 6,\n  'fut-10y': 6,",
        '한 물건이 두 이름으로 산다',
    ),
    (
        '레지스트리: 계열색 hex 를 레지스트리에 적음',
        'lib/registry.ts',
        'export type Unit =',
        "const OOPS = '#0054cc'\n\nexport type Unit =",
        'hex 는 globals.css 에만 산다',
    ),
    # ── 커브 섹션 다섯 탭 (2026-11-04 · `guards/curve-section.test.ts`) ─────────
    #   가드 스물여덟을 지었는데 **심을 자리를 하나도 안 적었다** — 이 파일 머리의 사고와
    #   같은 꼴이다. ★★★ 실제로 한 번 터졌다: 글자색 가드의 정규식이 `itemStyle.color` 를
    #   오탐해 **참인 둘을 붉혔는데**, 그 상태가 「49/50 초록」과 양립해서 눈에 안 띄었다.
    #   ⇒ 가드마다 **취하는 것을 하나씩** 심어 「이게 울 수 있나」를 못 박는다.
    (
        '커브: 램프에 **13 을 되살림** (명세 §7 이 닫은 여섯을 일곱으로)',
        #   ★ 이 펄은 **뜻이 뒤집혔다**(2026-11-05). 앞 판은 「13 을 빼낸다」가 결함이었다
        #     — 그때 캐논이 「기존 램프 + 13 과 15」였기 때문이다. [OWNER 명세 §7] 이
        #     램프를 **20/15/14/12/11/8 여섯**으로 닫고 13 을 **뺐으므로**, 이제 결함은
        #     그 반대 방향이다. 기대하던 시험 이름도 같이 바뀌었다.
        #     ⇒ 규칙이 뒤집히면 **펄도 뒤집는다.** 안 뒤집으면 조용히 MISS 가 된다.
        'app/globals.css',
        '  --text-cell: 12px;',
        '  --text-cell: 13px;',
        '여섯으로 닫힌다',
    ),
    (
        '커브: 패널 반지름을 **램프 밖 값**으로',
        'app/globals.css',
        '  --radius-panel: 2px;',
        '  --radius-panel: 4px;',
        #   ⚠ 2026-11-05 에 **기대 글자가 낡았다**. 토큰 단계가 그 시험의 이름을
        #     「섹션 치수를 그 안에서만 다시 맨다」 → 「세로 램프와 반지름은 램프의
        #     값이다」로 뒤집었고(`.cv-root` 재선언을 지웠으므로), 펄은 **빨개졌지만
        #     다른 검사가 잡았다**로 떨어졌다 — 「심었는데 안 걸림」과 요약 줄에서
        #     구별되는 것이 이 하네스가 그 상태를 따로 적는 까닭이다.
        '반지름 2',
    ),
    (
        '커브: 계열색을 글자색으로 씀 (끝 배지가 돌아오는 길)',
        #   ⚠ 숙주가 옮겨졌다 — `keyItems` 는 2026-11-09 에 `components/charts/
        #     DivergingStack.tsx` 로 갔다(그 화면의 그림이 공용 부품이 됐다).
        #     겨누는 가드의 범위가 `charts/`·`curve/` 둘이라 **그대로 든다**.
        'components/charts/DivergingStack.tsx',
        '  const keyItems = useMemo(',
        '  const oops = <span style={{ color: seriesColor(t, 2) }}>3.10</span>\n'
        '  const keyItems = useMemo(',
        '글자색으로 쓰지 않는다',
    ),
    (
        '커브: 섹터 글자를 덤프 이름으로 되돌림 (브리핑 점수판이 그랬다)',
        'lib/sectors.ts',
        "  KDB: '특은채',",
        "  KDB: '산금채 AAA',",
        '일곱 코드가 다 글자를 얻는다',
    ),
    (
        '커브: 기간 열쇠를 박아 둠 (고르개가 거짓이 된다)',
        'app/(shell)/curve/rates/RatesTab.tsx',
        'cvChg(r.chgs[period])',
        'cvChg(r.chgs.d1)',
        '고정 열쇠를 박지 않았다',
    ),
    (
        '커브: 묵은 칩이 날짜를 잃고 「stale」로 되돌아감',
        'components/curve/controls.tsx',
        '      {lastAt}',
        "      {'stale'}",
        '날짜를 적는다',
    ),
    (
        '커브: 아래 패널이 제 기준일을 안 적음',
        'app/(shell)/curve/vol/VolTab.tsx',
        'meta={`기준 ${asof}`}',
        'meta={undefined}',
        '한 기준일',
    ),
    (
        '커브: 상단 내비에 크레딧 섹션이 되살아남',
        'lib/ia.ts',
        "    label: '커브',",
        "    label: '크레딧',",
        '상단 내비에 크레딧 섹션이',
    ),
    (
        '커브: 옛 주소가 엉뚱한 데로 되보냄',
        'app/(shell)/curve/change/page.tsx',
        "  redirect('/curve/rates')",
        "  redirect('/home/now')",
        '옛 주소 넷이',
    ),
    (
        '커브: 기본으로 켜지는 두 선이 같은 칸을 씀',
        'components/charts/series.ts',
        "  'ktb-10y': 9,",
        "  'ktb-10y': 6,",
        '기본으로 켜지는 것들끼리 안 겹친다',
    ),
    # ── 홈(원화 FICC) 격자 — 2026-11-04 레인 ────────────────────────────────────
    #   [OWNER 2026-11-04 명세] 코이핀 Home 격자를 원화 FICC 로. 되돌아가도 **아무 시험이
    #   안 울던** 자리 열둘. 넷은 격자·치수, 넷은 줄 목록·기준일, 넷은 그림·없는 것 짓기.
    #   ★ 전부 **화면이 멀쩡해 보이는** 결함이다 — 열이 안 접혀도, 축이 하나로 뭉개져도,
    #     크레딧에 눌리지 않는 체크박스가 서도 오류가 안 난다.
    (
        "홈: 한 열 경계에 «뷰포트» 수를 그대로 적음",
        "app/globals.css",
        "  --container-home: 1080px;",
        "  --container-home: 1280px;",
        "≠ 1280 −",
    ),
    (
        "홈: 좁은 창에서 한 열로 안 떨어짐",
        "app/(shell)/home/now/HomeBoard.tsx",
        "const ROW = '@home:flex-row'",
        "const ROW = 'flex-row'",
        "좁을 때 한 열로 떨어지는 규칙이 없다",
    ),
    (
        "홈: 남는 자리를 아무도 안 가져감 (열 바닥이 빈다)",
        "app/(shell)/home/now/HomeBoard.tsx",
        'className="grid min-h-0 min-w-0" style={{ flexGrow: weight }}',
        'className="grid min-h-0 min-w-0"',
        "남는 자리를 나누는 자리가 없다",
    ),
    (
        # 실제로 난 결함 — 빌드가 통째로 깨졌다(`node:fs` 가 브라우저 묶음으로).
        "홈: 화면이 서버 모듈을 «값으로» 가져옴",
        "app/(shell)/home/now/GlobalYields.tsx",
        "import type { homeYields } from '@/lib/home'",
        "import { type homeYields } from '@/lib/home'",
        "값으로 가져왔다",
    ),
    (
        "홈: 크레딧 여섯의 순서가 뒤바뀜 (위험 사다리가 깨진다)",
        "lib/home.ts",
        "['SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1']",
        "['KDB', 'SPB', 'BD', 'CARD', 'OFB', 'CB1']",
        "명세의 여섯 줄",
    ),
    (
        "홈: 환율에 「자료에 있으니까」 한 줄이 더 들어옴",
        "lib/home.ts",
        "  { ticker: 'DXY Index', label: 'DXY' },",
        "  { ticker: 'DXY Index', label: 'DXY' },\n  { ticker: 'AUDUSD Curncy', label: 'AUDUSD' },",
        "환율 목록이 다섯이 아니다",
    ),
    (
        "홈: 패널이 제 기준일을 잃고 하나로 묶임",
        "app/(shell)/home/now/HomeBoard.tsx",
        "source={`${p.asof ?? MISSING} · ${p.source}`}",
        "source={p.source}",
        "패널 머리가 제 asof 를 안 적는다",
    ),
    (
        "홈: 캐리의 조달금리 이름이 머리에서 사라짐",
        "app/(shell)/home/now/HomeBoard.tsx",
        "조달 ${data.factors.funding} · bp",
        "bp",
        "조달금리를 안 적으면",
    ),
    (
        "홈: 캐리의 두 다리를 날짜로 안 맞춤 (하루 어긋난 캐리)",
        "lib/home.ts",
        "if (funding[i] != null) {",
        "if (true) {",
        "교집합의 마지막 날에서 자르는 자리가 없다",
    ),
    (
        "홈: 그림 높이를 수로 박음 (1080 에서 바닥이 빈다)",
        "app/(shell)/home/now/NormChart.tsx",
        'height="fill"',
        "height={320}",
        "높이를 수로 박았다",
    ),
    (
        "홈: 덤프에 없는 기간 칸을 내걺 (눌러도 3년이 나온다)",
        "app/(shell)/home/now/NormChart.tsx",
        "'5D', '1M', '3M', '6M', 'YTD', '1Y', '3Y'",
        "'5D', '1M', '3M', '6M', 'YTD', '1Y', '3Y', '10Y'",
        "명세의 열 칸 중 **가진 일곱**이다",
    ),
    (
        "홈: 기본 기간 칸을 늘려 남의 화면을 같이 바꿈",
        "components/charts/RangeTabs.tsx",
        "export const DEFAULT_RANGE_KEYS: readonly RangeKey[] = [\n  '1M',",
        "export const DEFAULT_RANGE_KEYS: readonly RangeKey[] = [\n  '5D',\n  '1M',",
        "기본 칸이 2026-11-04 의 여섯과 다르다",
    ),
    (
        "홈: 이력 없는 줄에도 체크박스를 세움 (눌러도 아무 일이 안 난다)",
        "app/(shell)/home/now/FiccTable.tsx",
        "{row.series ? (",
        "{true ? (",
        "체크박스를 조건 없이 세운다",
    ),
    # ── 부품 넷 (Unit · Num · Delta · Tint) ────────────────────────────────
    #   ★ 자가 **한 원천을 결정과 대조**하는 종류다 ⇒ 플랜트는 **값·코드 자체**를 깬다
    #     (겨눔 규칙 표 첫째 줄). 부품이 「안 틀리게 만든 자리」를 하나씩 되살려 본다.
    (
        "Unit: 한글이 **라틴 단위라고 주장**함 (역할 나누기를 되돌림)",
        "components/prim/Unit.tsx",
        "        ? { 'data-unit-ko': '' }   // 한글 단위 — 11px 면제를 신청한다",
        "        ? { 'data-unit': '' }",
        "라틴** 단위라고 주장했다",
    ),
    (
        "Unit: 한글 꼬리도 **8px** 로 (「선언했으니 면제」로 되돌림)",
        "components/prim/Unit.tsx",
        #   ★ 자(`text_guard` ②)는 **화면**을 재므로 vitest 로는 안 운다. 그래서 이
        #     펄은 **부품의 시험**을 겨눈다 — 부품이 한글에 11 을 주는지가 그 시험의 말이고,
        #     화면 쪽은 `measure/text_guard.py` 의 `unit-not-latin` 이 따로 센다.
        "  const size = hangul ? 'text-legal' : 'text-micro'",
        "  const size = 'text-micro'",
        "라틴 8 · 한글 11",
    ),
    (
        "Unit: 8px 선언(`data-unit`)을 뗌",
        "components/prim/Unit.tsx",
        "      : { 'data-unit': '' }      // 라틴 단위 — 8px",
        "      : {}",
        "`data-unit` 을 단다",
    ),
    (
        "Num: 소수를 램프가 아니라 **박은 수**로",
        "components/prim/Num.tsx",
        #   ⚠ **둘을 같이 깬다.** `minimum` 만 1 로 내리면 `maximum` 이 램프를 그대로
        #     보므로 `2.871`·`4.12` 가 **글자까지 똑같이** 나온다 — 2026-11-05 에
        #     그렇게 겨눴다가 「심었는데 초록」을 받았고, 그것은 **플랜트 오류**였다.
        "    minimumFractionDigits: r.decimals,\n    maximumFractionDigits: r.decimals,",
        "    minimumFractionDigits: 1,\n    maximumFractionDigits: 1,",
        "소수를 `Reading` 에서 가져온다",
    ),
    (
        "Num: 「없다」와 「아직 안 셈」을 **같은 글자**로",
        "components/prim/Num.tsx",
        "export const PENDING = '…'",
        "export const PENDING = '-'",
        "다른 글자",
    ),
    (
        "Delta: 좋/나쁨을 레지스트리가 아니라 **박은 값**으로",
        "components/prim/Delta.tsx",
        "  const good = asGood(dir)",
        "  const good = 'down' as ReturnType<typeof asGood>",
        "좋/나쁨이 레지스트리에서 나온다",
    ),
    (
        "Delta: 금지된 **화살표 글리프**를 되살림 [C3]",
        "components/prim/Delta.tsx",
        "      {deltaText(r, delta)}",
        "      {none ? null : delta! < 0 ? '↘' : '↗'}\n      {deltaText(r, delta)}",
        "화살표 글리프가 없다",
    ),
    (
        "Delta: 부호를 **안 적음**(앞 규칙의 무부호로 되돌림)",
        "components/prim/Delta.tsx",
        "  return mag !== 0 && d < 0 ? `-${body}` : `+${body}`",
        "  return body",
        "부호를 안 적었다",
    ),
    (
        "Tint: 기본값을 **칠하기**로",
        "components/prim/Tint.tsx",
        "  where = 'list',",
        "  where = 'matrix',",
        "꼭지를 안 주면 바탕이 없다",
    ),
    (
        "Tint: 좋/나쁨이 없는 양도 **칠함**",
        "components/prim/Tint.tsx",
        #   ⚠ `good === 'none' ? '' :` 를 떼는 것은 **결함이 아니다** — `format::toneOf`
        #     가 `none` 에 이미 `null` 을 주므로 결과가 같다(그 조항은 덧방어다).
        #     2026-11-05 에 그렇게 겨눴다가 초록을 받았다. ⇒ `toneOf` 를 **건너뛰고**
        #     틴트를 박아서 **Tint 가 정하는 것**을 깬다.
        "    tint = good === 'none' ? '' : tintClass(delta, good)",
        "    tint = 'sr-bad-tint'",
        "켜도** 안 칠한다",
    ),
    # ── 파일별 ratchet (셈 모듈 직접 import) ──────────────────────────────
    #   ★ 이쪽은 **두 원천 대사**다(코드가 센 수 ↔ 원장의 허용량) ⇒ 플랜트는
    #     **한쪽만** 깬다. 네 규칙을 하나씩 겨눈다.
    # ── 변화 모양 ratchet (옛 `<DeltaCell>` · C3 가 글리프를 금지했다) ───────
    #   ★ 두 원천 대사다(코드가 센 수 ↔ 원장) ⇒ 플랜트는 **한쪽만** 깬다.
    (
        "모양 ①: 목록에 있는 파일이 **한도를 넘음**",
        "app/(shell)/flow/_grid.tsx",
        "    return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} />",
        "    return <><DeltaCell delta={0} good=\"down\" />return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} /></>",
        "허용량을 넘지 않는다",
    ),
    (
        "모양 ②: **목록에 없는** 파일이 옛 모양을 씀 (새 파일 허용량 0)",
        "app/(shell)/curve/curve/CurveTab.tsx",
        "{r ? <Delta r={r} delta={d.value} unit=\"\" /> : '-'}",
        "{r ? <DeltaCell delta={d.value} good=\"down\" /> : '-'}",
        "목록에 **없는** 파일은",
    ),
    (
        "모양 ③: 줄었는데 **원장을 안 내림**",
        "app/(shell)/flow/_grid.tsx",
        "    return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} />",
        "    return <span />",
        "줄었으면 원장을",
    ),
    (
        "모양: 새 부품에 **글리프를 들임** (두 모양이 조용히 하나로 보임)",
        "components/prim/Delta.tsx",
        "import { MISSING, toneClass } from '@/lib/format'",
        "import { directionGlyph, MISSING, toneClass } from '@/lib/format'\nconst _oops = directionGlyph(1)",
        "C3 는 화살표를 금지한다",
    ),
    (
        "ratchet ①: 목록에 있는 파일이 **한도를 넘음**",
        "app/(shell)/cal/_parts.tsx",
        "import { MISSING, directionGlyph } from '@/lib/format'",
        "import { MISSING, directionGlyph } from '@/lib/format'\nimport type * as _Risk from '@/lib/risk'",
        "허용량을 넘지 않는다",
    ),
    (
        "ratchet ②: **목록에 없는** 파일이 셈을 들임 (새 파일 허용량 0)",
        "components/prim/Unit.tsx",
        "import type { ReactNode } from 'react'",
        "import type { ReactNode } from 'react'\nimport type * as _Risk from '@/lib/risk'",
        "목록에 **없는** 파일은",
    ),
    (
        "ratchet ③: 줄었는데 **원장을 안 내림**",
        "app/(shell)/cal/_parts.tsx",
        "from '@/lib/calendar'",
        "from '@/lib/registry'",
        "0 이 된 파일은 목록에서",
    ),
    (
        "ratchet ④: **전역 합계는 같은데** 파일별로 틀림 (A 늘고 B 줄음)",
        "guards/calc-import-allowance.json",
        #   ★ 나란한 두 줄을 **맞바꾼다** — 합계는 109 그대로이고 파일별로만 틀어진다.
        #     [OWNER 2026-11-05] 「A 에서 하나 늘고 B 에서 하나 줄면 통과한다 — 그러면
        #     ratchet 이 ratchet 이 아니다」가 바로 이 자리다. 전역 합계 자라면
        #     **조용했을** 결함이고, 그래서 이 펄이 「파일별이다」의 유일한 증거다.
        #   ⚠ 앞 판은 한 줄만 1→0 으로 내려서 합계가 108 이 됐다 — 빨개졌지만
        #     **전역 합계 자로도 걸리는** 결함이라 아무것도 증명하지 않았다.
        #   ⚠ 들여쓰기가 2칸 → **4칸**으로 바뀌었다(원장을 다시 쓴 날). 앵커는
        #     **코드에서 복사해 온다** — 손으로 적으면 이렇게 조용히 어긋난다.
        '    "app/(shell)/cal/_parts.tsx": 1,\n    "app/(shell)/cal/auction/page.tsx": 2,',
        '    "app/(shell)/cal/_parts.tsx": 2,\n    "app/(shell)/cal/auction/page.tsx": 1,',
        "허용량을 넘지 않는다",
    ),
    (
        "ratchet: 이사가 끝났다는데 **목록이 안 비었다**",
        "guards/calc-import-allowance.json",
        '"screen-migration": false',
        '"screen-migration": true',
        "이사가 끝나면 목록은",
    ),
    #   ── Huginn BFF (PASS 3, 2026-11-24) ────────────────────────────────────
    #
    #   ★ 숙주가 **`apps/web-astryx`** 다. 가드와 이 플랜트가 `apps/web` 에 있는 까닭은
    #     재는 자(vitest)가 그쪽에만 있고 루트 `pnpm test` 가 `@argus/web` 만 돌기
    #     때문이다 — 가드는 저 파일의 **글자만 읽는다**.
    (
        #   ★ 「committee 도 읽기만 하잖아」 — `/v2` 에서 정확히 그 말로
        #     `market-data/live`(라이브 스냅샷을 **쓴다**)가 들어갔다.
        "Huginn BFF: POST 허용목록이 넓어짐 — committee 가 들어옴",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "const POST_ALLOWED: readonly string[] = ['ask', 'feedback']",
        "const POST_ALLOWED: readonly string[] = ['ask', 'feedback', 'committee']",
        "committee 와 rerun 은",
    ),
    (
        #   ★★★ 제일 중요한 펄. 위 둘(`USER` 상수·머리글)이 다 남아 있는데 **들어온 값을
        #     읽어 덮으면** 아무 소용이 없다 — 가드가 그 «반대 모양»을 세는지 본다.
        "Huginn BFF: 브라우저가 보낸 X-Raven-User 를 믿음",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "  return { accept: 'application/json', 'x-raven-user': USER, ...extra }",
        "  const sent = req.headers.get('x-raven-user')\n"
        "  return { accept: 'application/json', 'x-raven-user': sent ?? USER, ...extra }",
        "사용자는",
    ),
    (
        #   ★ 스트리밍이 죽으면 사람은 34~48초 동안 빈 화면을 보고 「고장났다」고 읽는다.
        #     쓰기로 터지지 않고 **조용히** 나빠지는 종류라 가드가 없으면 못 본다.
        "Huginn BFF: SSE 를 모아서 한 덩이로 보냄",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "    return new NextResponse(r.body, {",
        "    return new NextResponse(await r.text(), {",
        "SSE 를",
    ),
    (
        #   ★ 「막는다」와 「**먼저** 막는다」는 다른 사실이다. `ask` 뒤에는 돈이 드는
        #     경로가 있으므로 보내 놓고 응답으로 가르면 이미 늦다.
        "Huginn BFF: 허용목록 검사가 upstream 호출 **뒤로** 밀림",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "  if (!POST_ALLOWED.includes(route)) {",
        "  if (!POST_ALLOWED.includes(route) && false) {",
        "upstream 을 부르기 전에",
    ),
    (
        #   ★ 기본값이 바뀌면 콘솔이 **엉뚱한 서버**에 묻고, 502 가 아니라 **남의 답**을
        #     받을 수 있다. 조용한 쪽이라 글자로 못 박는다.
        "Huginn BFF: upstream 기본값이 로컬이 아니게 됨",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "process.env.RAVEN_HUGINN_BASE ?? 'http://127.0.0.1:8300'",
        "process.env.RAVEN_HUGINN_BASE ?? 'http://203.0.113.9:8300'",
        "환경변수 뒤에 로컬 기본값",
    ),
    (
        #   ★★★ 제일 중요한 펄. upstream 의 문지기를 BFF 가 **세탁하는** 모양이고,
        #     첫 판이 실제로 그랬다(보안 검토가 잡았다, 2026-11-24).
        "Huginn BFF: POST 가 문지기를 안 부름 (upstream 방어를 세탁)",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "export async function POST(\n  req: Request,\n"
        "  { params }: { params: Promise<{ path: string[] }> },\n"
        ") {\n  const blocked = gate(req, true)",
        "export async function POST(\n  req: Request,\n"
        "  { params }: { params: Promise<{ path: string[] }> },\n"
        ") {\n  const blocked = null as NextResponse | null",
        "문지기가 **GET·POST 둘 다**",
    ),
    (
        "Huginn BFF: GET 이 문지기를 안 부름",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "export async function GET(\n  req: Request,\n"
        "  { params }: { params: Promise<{ path: string[] }> },\n"
        ") {\n  const blocked = gate(req, false)",
        "export async function GET(\n  req: Request,\n"
        "  { params }: { params: Promise<{ path: string[] }> },\n"
        ") {\n  const blocked = null as NextResponse | null",
        "문지기가 **GET·POST 둘 다**",
    ),
    (
        #   ★ GET 허용목록이 **무엇이든** 통과하게 넓어지면. 「목록이 있다」와
        #     「목록이 좁다」는 다른 사실이다.
        "Huginn BFF: GET 허용목록이 전부 통과로 넓어짐",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "  /^health$/,",
        "  /^.*$/,\n  /^health$/,",
        "그 목록이 «좁다»",
    ),
    (
        "Huginn BFF: Sec-Fetch-Site 검사가 빠짐",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "  const site = req.headers.get('sec-fetch-site')",
        "  const site = null as string | null",
        "Host·Origin·Sec-Fetch-Site 셋",
    ),
    (
        #   ★ `0.0.0.0` 이 섞이면 **바깥 랜에서** 부를 수 있다. 「목록이 있나」만 보는
        #     가드는 이것을 못 본다 — 그래서 패턴을 돌려서 센다.
        "Huginn BFF: 루프백 목록에 0.0.0.0 이 섞임",
        '../web-astryx/app/api/huginn/[...path]/route.ts',
        "const LOOPBACK = new Set(['127.0.0.1', 'localhost'",
        "const LOOPBACK = new Set(['0.0.0.0', '127.0.0.1', 'localhost'",
        "루프백 목록이 **루프백만**",
    ),
]


TEST_DIRS = ("guards", "lib", "components", "app")


def _test_files() -> list[Path]:
    out: list[Path] = []
    for d in TEST_DIRS:
        base = WEB / d
        if base.exists():
            out += [p for p in base.rglob("*.test.ts")] + [p for p in base.rglob("*.test.tsx")]
    return sorted(out)


def owners(want: str) -> list[str]:
    """`want`(빨개져야 할 시험 이름의 일부)를 **들고 있는 시험 파일**.

    ★★★ **펄 하나는 검사 하나를 겨눈다** [OWNER 2026-11-05]. 그런데 앞 판은 펄마다
      **전체 묶음**(48파일 1,043시험)을 돌렸다 — 124펄 × 전체 = 한 바퀴 **80분**이고,
      남은 세션이 여덟~열이면 그 기다림만 열다섯 시간이다.
      ⇒ 겨눈 시험이 사는 파일만 돌린다. 판정 기준은 **그대로**다
        (`rc != 0` 이고 `want` 가 출력에 있다) — 범위가 좁아지면 오히려 **덜 너그럽다**:
        다른 파일이 대신 빨개져서 통과하는 일이 원리상 없어진다.
    ⚠ **0개면 못 겨눈 것**이다. 「전체를 돌린다」로 눅이지 않는다 — 그러면 느린 길로
      조용히 되돌아가고, 왜 느린지 아무도 모른다.
    """
    hits: list[str] = []
    for p in _test_files():
        try:
            text = p.read_text(encoding="utf-8")
        except OSError:
            continue
        if want in text or _matches_template(text, want):
            hits.append(str(p.relative_to(WEB)).replace("\\", "/"))
    return hits


#   `` `… ${…} …` `` 안의 구멍을 **빈칸**으로 보고 맞춰 본다.
_TEMPLATE = re.compile(r"`([^`]*\$\{[^`]*)`", re.S)
_HOLE = re.compile(r"\$\{[^}]*\}")


def _matches_template(text: str, want: str) -> bool:
    """`want` 가 **틀로 지은 메시지**인가.

    ★ 실측 2026-11-05: 펄 하나가 `'FIG_H 가 400 아래다'` 를 기다리는데 소스에는
      `` `FIG_H 가 ${FLOOR} 아래다` `` 밖에 없다(FLOOR = 400). 글자 찾기만 하면
      **겨눌 파일이 없다**로 떨어진다 — 느린 길은 전체를 도느라 이 사실을 몰랐다.
    """
    for lit in _TEMPLATE.findall(text):
        #   ⚠ `` `${x}` `` 처럼 **고정 글자가 거의 없는 틀**은 아무것이나 맞는다 —
        #     그걸 허용하면 범위 좁히기가 도로 넓어진다. 고정 글자 6자 이상만 본다.
        if len(_HOLE.sub('', lit).strip()) < 6:
            continue
        pat = "".join(
            ".*" if _HOLE.fullmatch(part) else re.escape(part)
            for part in re.split(r"(\$\{[^}]*\})", lit)
            if part
        )
        try:
            if re.fullmatch(pat, want, re.S):
                return True
        except re.error:
            continue
    return False


def run_vitest(files: list[str] | None = None) -> tuple[int, str]:
    #   ★★★ **`pnpm` 이 아니라 `npx` 다 — 2026-11-09.** `pnpm vitest` 는 먼저 「의존성이
    #     최신인가」를 보고 `pnpm install` 을 부르는데, 워크트리의 `node_modules` 는
    #     **정션**이라 그 install 이 **정션을 지우려 들고** TTY 가 없어 멈�춘다
    #     (`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`). 그러면 플랜트가 **첫 줄에서**
    #     「깨끗한 상태에서 이미 빨갛다」로 죽는다 — 가드가 아니라 배관이 낸 빨강이고,
    #     그걸 가드의 빨강으로 오진하면 엉뚱한 자리를 고친다.
    #   ⚠ `CI=true` 로 눅이지 마라 — 그건 **정션을 정말 지우라**는 뜻이다.
    cmd = ["npx", "vitest", "run"]
    if files:
        cmd += files
    r = subprocess.run(
        cmd,
        cwd=str(WEB),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        shell=True,
        timeout=300,
    )
    return r.returncode, (r.stdout or "") + (r.stderr or "")


def changed_since(ref: str) -> set[str]:
    """`ref` 뒤로 바뀐 파일(리포 상대경로). 매일 돌릴 때 **바뀐 검사만** 고르는 재료."""
    r = subprocess.run(
        ["git", "diff", "--name-only", ref, "--"],
        cwd=str(WEB.parent.parent), capture_output=True, text=True,
        encoding="utf-8", errors="replace",
    )
    out = {ln.strip() for ln in (r.stdout or "").splitlines() if ln.strip()}
    r2 = subprocess.run(
        ["git", "status", "--porcelain"],
        cwd=str(WEB.parent.parent), capture_output=True, text=True,
        encoding="utf-8", errors="replace",
    )
    out |= {ln[3:].strip() for ln in (r2.stdout or "").splitlines() if ln[3:].strip()}
    return {p[len("apps/web/"):] for p in out if p.startswith("apps/web/")}


def main() -> int:
    #   ★ `--only <글자>` — 이름이나 기다리는 글자에 그 말이 든 펄만 심는다. 전수는 한 펄마다
    #     전진 vitest 를 돌리므로 한 시간이 넘는다 — 그러면 새 가드를 지은 사람이 **아예 안
    #     돌린다**. 기본값은 그대로 전수다(CI 가 보는 수는 줄지 않는다).
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1]
    #   ★ `--full` — 펄마다 **전체 묶음**을 돌린다. 느린 길이고, **빠른 길과 판정이
    #     같은지 대조할 때만** 쓴다(그 대조가 빠른 길의 유일한 근거다).
    full = '--full' in sys.argv
    #   ★ `--since <ref>` — 그 뒤로 **바뀐 파일을 건드리는 펄만**. 매일 돌리는 길이다.
    #     [OWNER 2026-11-05] 「매일 돌릴 때는 바뀐 검사의 펄만. 전수는 세션 끝에 한 번.」
    since = None
    if '--since' in sys.argv:
        since = sys.argv[sys.argv.index('--since') + 1]

    plants = [p for p in PLANTS if only is None or only in p[0] or only in p[4]]
    if since:
        touched = changed_since(since)
        #   숙주가 바뀌었거나, 겨눈 시험이 사는 파일이 바뀌었으면 고른다.
        picked = []
        for p in plants:
            if p[1] in touched or any(f in touched for f in owners(p[4])):
                picked.append(p)
        print(f'--since {since}: 바뀐 파일 {len(touched)}개 → 펄 {len(picked)}/{len(plants)}')
        #   ⚠ **0 개를 「통과」로 읽지 않는다**(`tools/scope.py` 와 같은 규칙).
        if not picked:
            print('  훑을 펄이 **0** 이다 — 바뀐 것이 정말 없나, 아니면 고르기가 틀렸나.')
            print('  ⇒ 판정이 아니다(rc 2). 전수는 `python guards/plant.py` 다.')
            return 2
        plants = picked
    if not plants:
        print(f'--only {only!r} 에 맞는 펄이 없다')
        return 2
    code, out = run_vitest()
    if code != 0:
        print("깨끗한 상태에서 이미 빨갛다 — 결함을 심기 전에 그것부터 고친다.\n")
        print(out[-2000:])
        return 2
    print(f"깨끗한 상태 초록 확인. 결함 {len(plants)}개를 하나씩 심는다.\n")

    red = 0
    missing: list[tuple[str, str, str]] = []
    #   겨눈 시험이 **어느 파일에 사는지**를 먼저 다 찾아 둔다. 못 찾으면 그 펄은
    #   「심지도 못함」과 같은 종류의 실패다 — 겨눌 자리를 모르는 것이기 때문이다.
    scope: dict[str, list[str]] = {}
    for _n, _r, _f, _p, want in plants:
        if want not in scope:
            scope[want] = owners(want)
    blind = [(n, w) for (n, _r, _f, _p, w) in plants if not scope[w]]
    if blind:
        print(f"⛔ 겨눌 시험 파일을 못 찾은 펄 **{len(blind)}개** — 기대 글자가 낡았나?")
        for n, w in blind:
            print(f"   · {n}  ← {w!r}")
        return 4
    if not full:
        wide = sorted({w for w in scope if len(scope[w]) > 2})
        if wide:
            print(f"  (기대 글자 {len(wide)}개가 시험 파일 셋 이상에 걸린다 — 그만큼 넓게 돈다)")

    for name, rel, find, repl, want in plants:
        f = WEB / rel
        #   ★★★ **바이트로 읽고 바이트로 되돌린다.** 앞 판은 `read_text`/`write_text` 였고
        #     그 둘은 줄끝을 번역한다(읽을 때 CRLF→LF · 쓸 때 LF→os.linesep). 그래서
        #     **되돌린 파일이 LF 에서 CRLF 로 바뀌었다** — 숙주 아홉이 그렇게 변했다.
        #     더 나쁜 것은 아래 되돌리기 점검이 `read_text` 로 **번역한 뒤** 비교해서
        #     **통과했다**는 것이다. 이 리포가 되풀이하는 「조용히 틀어짐」의 교과서다.
        #     (여기서는 `.gitattributes` 가 다시 눕혀서 커밋은 무사했다 — 그게 없는
        #      리포에서는 커밋 하나가 파일 전체 줄 수만큼 바뀐다.)
        if not f.exists():
            #   ★★★ **파일이 없는 것은 SKIP 이 아니다.** 숙주가 옮겨졌거나 지워졌으면
            #     그 펄은 **아무것도 증명하지 않는다** — 그런데 앞 판은 넘어가고 요약 줄에
            #     「n/m」 만 적어서 「안 걸린다」와 **구별이 안 됐다**.
            print(f"  MISS {name}  ← 숙주 파일이 없다 ({rel})")
            missing.append((name, rel, '파일 없음'))
            continue
        raw = f.read_bytes()
        before = hashlib.sha256(raw).hexdigest()
        original = raw.decode("utf-8")
        #   ★★★ **앵커는 숙주의 줄끝을 모른다** (2026-11-09 · 이 병의 네 번째).
        #     `macro_econ.json` 이 전부 CRLF 라 여러 줄 LF 앵커가 **영영 안 맞았다** —
        #     앵커는 멀쩡했고(`read_text` 로 세면 있다) 이 자는 바이트로 읽어 없다고 봤다.
        #     ⇒ 찾을 때만 숙주의 줄끝에 맞춰 보고, **쓸 때는 숙주의 줄끝으로** 심는다.
        #     ⛔ 앵커를 CRLF 로 고쳐 적는 길은 틀렸다 — 숙주가 LF 로 돌아오면 또 깨진다.
        host_crlf = CRLF.encode("utf-8") in raw
        if find not in original and host_crlf:
            find = find.replace(NL, CRLF)
            repl = repl.replace(NL, CRLF)
        if find not in original:
            #   ★★★ **앵커 부재는 SKIP 이 아니라 실패다.** [OWNER 2026-11-05]
            #     「an anchor that is not found is never a SKIP」.
            #     까닭: 「결함이 안 걸린다」보다 나쁜 **「심지도 못했다」**이고, 요약 줄에서
            #     둘이 똑같이 보인다. 이 리포에서 그 사고가 **세 번** 났다(숙주가 여섯 줄짜리
            #     redirect 가 됐을 때 다섯 펄이 전부 SKIP · 2026-11-04 · 그리고 레지스트리를
            #     JSON 으로 옮기며 줄끝 때문에 하나).
            print(f"  MISS {name}  ← 심을 자리를 못 찾음 ({rel}) — 앵커를 코드에서 복사해 와라")
            missing.append((name, rel, '앵커 없음'))
            continue
        try:
            planted_bytes = original.replace(find, repl, 1).encode("utf-8")
            #   ⚠ 심으면서 **줄끝이 바뀌면** 그 자체가 결함이다(앞 판이 숙주 아홉을
            #     LF → CRLF 로 바꿔 놓고 조용히 통과한 적이 있다 — 머리 ★★★).
            if planted_bytes.count(CRLF.encode("utf-8")) != raw.count(CRLF.encode("utf-8")) + (
                repl.count(CRLF) - find.count(CRLF)
            ):
                print(f"  MISS {name}  ← 심으면서 줄끝이 바뀌었다 ({rel})")
                missing.append((name, rel, '심는 중 줄끝 변함'))
                continue
            f.write_bytes(planted_bytes)
            code, out = run_vitest(None if full else scope[want])
            caught = code != 0 and want in out
            red += caught
            if caught:
                print(f"  OK   {name}")
            elif code != 0:
                print(f"  FAIL {name}  ← 빨개졌지만 «다른» 검사가 잡았다 (기대: {want})")
            else:
                print(f"  FAIL {name}  ← 결함을 심었는데 초록이다")
        finally:
            f.write_bytes(raw)
            #   ★ 되돌리기를 **해시로** 확인한다. 바이트 비교로도 되지만 해시는 「무엇이
            #     달랐나」를 요약 줄에 적을 수 있고, 무엇보다 **비교를 건너뛸 수 없다**.
            after = hashlib.sha256(f.read_bytes()).hexdigest()
            if after != before:
                print(f"  ⛔ 되돌리기 실패: {rel}")
                print(f"     sha256 {before[:12]} → {after[:12]} — 손으로 확인할 것")
                return 3

    print(f"\n{red}/{len(plants)} 결함이 올바른 가드에 잡혔다")
    #   ★ 전체 묶음은 **끝에 한 번** 돈다 — 되돌리기가 온전한지 보는 것이 그 일이다.
    code, _ = run_vitest()
    print("복구 후 상태:", "초록" if code == 0 else "⛔ 빨강 — 되돌리기를 확인할 것")

    #   ★★★ **심으려 한 수 == 심은 수.** [OWNER 2026-11-05] 둘이 다르면 그 차이만큼
    #     **아무것도 증명하지 않았다**. 앞 판은 그 차이를 요약에 안 적어서 「8/8」 처럼
    #     보이는 줄이 실은 「8 중 1 은 심지도 못했다」였다.
    if missing:
        print(f"\n⛔ 심지도 못한 펄 **{len(missing)}개** — 심으려 한 {len(plants)} ≠ 심은 {len(plants) - len(missing)}")
        for name, rel, why in missing:
            print(f"   · {name}  ({rel}) — {why}")
        print("   앵커는 **코드에서 복사해 온다**. 숙주가 옮겨졌으면 경로를 고친다.")
        return 4

    return 0 if red == len(plants) and code == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
