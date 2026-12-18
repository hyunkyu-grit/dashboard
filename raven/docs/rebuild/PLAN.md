# Argus UI 재건 — 0단계 진단 (Astryx) · 2026-11-16

가지 `astryx-layout` · HEAD **`a9526a6`**(재는 동안 `42574c7` 에서 움직였다 — **다른 세션이
같은 가지에 커밋한다**, `PREEXISTING_FAILURES.md` §5) · Astryx **0.7.16**(정확한 버전 고정) ·
dev `:3177`(**내리지 않았다**) · 재건 코드 **0줄**.

| 묵은 빨강 | 판정 |
|---|---|
| `pnpm verify` 게이트 | ⛔ **검사 4개** — 브리프가 적은 그 넷이 맞다 |
| `pnpm test` | ✅ 초록 (79파일 / 1,229시험) |
| `npx tsc --noEmit` | ✅ 초록 (rc 0) |
| `pnpm build` | ⬜ **안 쟀다** — dev 서버를 내릴 수 있는 창이 필요하다 |

> **이 문서의 수는 전부 자가 센다.** 손으로 적은 수는 적는 순간부터 낡는다
> (`measure/routes.py` 머리말의 34↔35화면 사고).
> · 화면 목록 — `lib/ia.ts` + `app/**/page.tsx` 의 `const VIEWS` (`measure/manifest.py::screen_list`)
> · 밀도 표 — `python apps/web/measure/manifest_stats.py [--screens]`
> · 가드 수 — `apps/web/guards/*.test.ts` 의 `it(`
> · 템플릿 추천 — `pnpm exec astryx build "<무엇을 하는 화면>"`

## 두 축

| 축 | 무엇 | 지키는 자 |
|---|---|---|
| **A · 못 바꾼다** | 자료 · 셈 · 지표 정의 · 단위 · **지표 이름표** · **찍힌 수 전부** · **지금 있는 기능·패널 전부** | `measure/manifest.py --diff` (아래 §0.1) · `measure/numbers.py` · (a)류 가드 |
| **B · 바뀔 것** | 패널 배치 · 탭 구조 · 내비 · 흐름 · 밀도 · 시각 | 없다 — **옛 배치를 재현하지 않는다** |

---

# 0. 한 장 요약

1. ★★★ **커브 세 화면은 표가 아니다.** `curve/credit` 은 **표 0개 · 조작부 57 · 잎 314**,
   `curve/rates`·`spreads` 도 표 하나(줄 5~8)에 **잎 199·215**다. 행렬이 `div` 격자로
   손수 짜여 있다 ⇒ 감사가 센 「D 45(첫 열 들여쓰기) · H 32(머리는 왼쪽, 값은 가운데)」가
   **왜 커브에 몰렸는지**가 이것이다. **Astryx `Table` 이 그 자리를 원리상 닫는다**
   (여백·정렬이 열 정의 **한 곳**에서 나온다) ⇒ **커브를 첫 탭으로 옮긴다**(§0.3).
2. ★★★ **화면이 50 이 아니라 57 이다.** `?v=` 속탭 **일곱**(`scan/ta` 셋 · `scan/rv`·`scan/mr`·
   `scan/sleeve`·`curve/factor` 각 하나)이 `lib/ia.ts` 에 **없어서** 기존 수 기준선
   (`measure/numbers.py`)에 **한 번도 들어간 적이 없다.** 이 레인의 자는 소스에서 읽어 들인다.
3. ★★★ **`:3177` 이 재적재 고리에 있다** — 파일이 안 바뀌는데 초에 두세 번 전체 재적재를
   되풀이한다. 게이트의 `check_scroll.py` 가 「못 연 화면 63」을 내는 **까닭**이고
   (`PREEXISTING_FAILURES.md` §1.1), 값 명세 첫 판에서 **57 중 40**을 못 재게 했다.
   HMR 웹소켓을 끊어 **57/57** 을 쟀다. ⬜ 묵은 빨강은 이 판에서 **안 고친다**(브리프).
4. ★★★ **앞 세션의 테마 비계가 «옛 동결값 11개»를 이미 구워 넣고 있었다**(행 26px·
   본문 12.5px·Paperlogy·반지름 4px…). 브리프가 정면으로 금한 것이라 **걷어내고 다시
   만들었다**(`settings: []`). 11개는 한 줄도 안 버리고 `ON_HOLD_STYLE.md` 로 옮겼다.
5. **값 명세가 섰다 — 패널 167 · 표칸 11,626 · 잎 2,253 · 조작부 649 · 그림 124.**
   같은 덤프에서 두 번 떠서 **글자까지 같다**(0 흔들림). 심은 결함 **5/5 에 울리고**
   안 심은 판에는 조용하다(`measure/prove_manifest.py`).
6. ⚠ **다른 세션이 같은 가지에서 일한다.** 세션 중에 `a9526a6` 이 들어와 `risk` 화면 넷을
   고쳤다. 값 명세를 다시 떠서 댔더니 **찍히는 값은 하나도 안 바뀌었다** — 하지만 기준선은
   **한 순간의 사진**이므로 **탭을 옮기기 직전에 그 탭만 다시 떠서** 대조한다
   (`manifest.py --only <탭>`). 가지를 나눌지는 **오너 결정**이다.
7. ⚠ **브리프의 Recharts 가 오너 결정 하나와 부딪친다** — [OWNER 2026-11-09] 「차팅은
   Chart by TradingView 로 **이걸로 고정**」이고 `guards/chart-render.test.ts` 가 **`recharts` 를
   import·`package.json` 양쪽에서 막는다**. 브리프가 더 최근이고 더 구체적이라(툴팁을 Astryx
   Card/HStack 으로, 색은 `--color-data-*`, 조밀 계열은 LWC 유지) **브리프를 따른다** —
   공식 `dashboard` 템플릿 자체가 `recharts@^3.10.1` 을 요구한다. 가드는 (b)류로 철거한다(§0.4).
   ⇒ **되돌릴 결정이면 지금 말해 주면 된다**(코드는 아직 0줄이다).
8. ⚠ **`table-filter` 템플릿은 StyleX 컴파일러 플러그인을 요구한다**(`astryx build` 가 그렇게
   적는다). 감사 게이트 2번은 「배포 패키지는 미리 컴파일돼 와서 설정이 필요 없다」였고
   그것은 **부품**에 참이다 — **템플릿 소스**를 받아 오면 다를 수 있다. §0.3 의 `cal`·`news` 가
   그 템플릿을 집으므로 **그 탭을 옮기기 전에 확인한다**(`GAPS.md` G3).

---

# 0.1 값 명세 — 축 A 의 기준선

| | |
|---|---|
| 짓는 자 | `apps/web/measure/manifest.py` (**새로 씀** · 증명 `measure/prove_manifest.py`) |
| 기준선 | `docs/rebuild/inventory/<탭>.json` **11파일** + `index.json` |
| ⛔ **그 기준선은 폐기다** (2026-11-30) | **레거시 앱(`:3177` `@argus/web`)에서 뜬 것**이라 제품(`apps/web-astryx`)과 대사할 수 없다. 뜬 날 `manifest.py`·`numbers.py`·`shots.py` 셋의 기본 주소가 `ARGUS_URL` → `http://127.0.0.1:3177` 이었다 ⇒ **세 자가 제품이 아닌 앱을 재고 있었다**(`text_guard` 는 5.4 S4 에서 먼저 제품으로 옮겨졌고 이 셋만 남아 있었다). ⇒ 셋을 `measure/base.py::measure_base()` 로 돌렸고(레거시 번호를 **거절한다**) 기준선은 **제품에서 다시 떴다**. 이 줄 위의 `_dump` 꼬리표도 그 판의 것이라 같이 죽는다. |
| ✅ **다시 떴다** (2026-11-30 밤 · RAVEN S1) | `manifest.py --tag main` 을 **제품**(워크트리 `argus-muninn-l2` 의 dev 서버 `:3283` · `/api/gate-target` 으로 과녁을 대사했다)에서 돌려 `docs/rebuild/inventory/` **12파일**을 갈았다 — 화면 **57** · 탭 **11** · 덤프 꼬리표 **`4b8bdb1089382373`**. 같이 뜬 둘: `numbers.py --tag base-2026-11-30`(수 **13,945** · 화면 50/50 · 흔들린다고 선언된 수 0) · `shots.py --tag base-2026-11-30 --w 1920`(**50장**). 이 셋이 **탭 재건의 「무엇과 견주나」**다. |
| 비교판 | `diag/manifest/<꼬리표>/` |
| 꼬리표 | `_dump = 9d19aa7a0334c6c6` (`public/data/*.json` 내용의 sha256 — **다른 덤프끼리는 대사하지 않는다**) |
| 폭 | 1440 |

## 왜 `numbers.py` 로 안 되나

`measure/numbers.py` 는 **수 토막을 순서대로** 본다. 이 레인은 **자리를 일부러 바꾸는** 레인이라
순서가 바뀌는 것이 **목표**다 ⇒ 전부 빨개진다. 그래서 같은 물음을 **자리와 무관하게** 묻는 자를
새로 세웠다: 「이름표 → 값」의 **묶음(multiset)이 그대로인가 · 패널이 하나도 안 사라졌나」.
`numbers.py` 는 **지운다**가 아니라 **그대로 둔다** — 아직 안 옮긴 탭에서는 여전히 유효하다.

## 무엇을 열쇠로 쓰나 (자리는 열쇠가 아니다)

| 바구니 | 열쇠 | 수 |
|---|---|---|
| 패널 | `.sr-panel` 의 **제목 글자** | **167** (화면에 선 것 170) |
| 칸 | `표 머리줄 서명 ‖ 줄 이름 ‖ 열 이름 = 찍힌 글자 + 단위` | **11,626** |
| 잎 | 표 밖의 보이는 글자(큰 수 띠·KPI·배지·축 라벨) | **2,253** |
| 조작부 | 버튼·탭·고르개·체크칸의 **이름표와 고를 수 있는 것들** | **649** |
| 그림 | `[role="img"][aria-label]` 의 **이름표**(칸 수까지 들어 있다) | **124** |

## 이 자가 **못 보는 것** — 적어 둔다

| 못 보는 것 | 까닭 | 누가 답하나 |
|---|---|---|
| ★ **LWC 캔버스가 그려졌나** | 헤드리스에서 `canvas` 가 **0개**다. `scan/ta?v=bars` 는 패널·자료(출처 줄 「250거래일」)가 다 있는데 캔버스가 안 선다(`autoSize` 가 ResizeObserver 를 기다리고 상자 높이가 0 인 순간에 0×0). **크기로 세면 57화면에서 그림이 9개**로 세졌다 | **스크린샷**(`measure/shots.py` · 탭별 관문의 라이트·다크 둘). 명세는 **「그림이 거기 있나」**까지만 본다 |
| 제목이 같은 패널 둘의 **내용 맞바꿈** | 한 바구니로 합치므로 둘이 서로 바뀌면 묶음이 같다 | `data-panel-id` 를 달면 열쇠를 올린다 (`manifest.py` 의 `shortcut:` 주석) |
| 서식기(`lib/format.ts`)의 **규칙 자체** | DOM 은 결과만 준다 | `guards/registry.test.ts`(19) · `lib/format` 단위시험 — 둘 다 (a)류로 **그대로 남는다** |
| 「예쁜가」 | — | 눈 |

## 돌리는 법

```
python apps/web/measure/manifest.py --tag main            # 기준선 (문서로 커밋한다)
python apps/web/measure/manifest.py --tag astryx --only curve   # 한 탭만
python apps/web/measure/manifest.py --diff main astryx    # 비면 통과(rc 0)
python apps/web/measure/prove_manifest.py                 # 자가 울리나 — 5/5
python apps/web/measure/manifest_stats.py [--screens]     # 이 문서의 밀도 표
```

증명 결과(2026-11-16): 패널 없애기·값 바꾸기·이름표 바꾸기·조작부 빼기·그림 빼기 **5/5 에 rc 1**,
안 심은 판은 **rc 0**.

---

# 0.2 쓰기 어려움 — 탭마다 트레이더의 일과 지금 드는 비용

밀도는 **자가 센 것**이고(아래 표), 「일」과 「비용」은 `lib/ia.ts` 의 `asks` 와 화면 내용에서
**추론한 것**이다. 추론은 그렇게 표시한다.

| 탭 | 화면 | 패널 | 표 | 표줄 | 칸 | 그림 | 조작부 | 잎 | 한 화면 최대 패널 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `admin` | 1 | 2 | 2 | 17 | 95 | 0 | 0 | 2 | 2 |
| `cal` | 8 | 25 | 21 | 412 | 2791 | 1 | 76 | 286 | 4 |
| `curve` | 7 | 16 | 6 | 38 | 277 | 2 | 166 | 872 | 4 |
| `flow` | 2 | 7 | 3 | 40 | 326 | 4 | 36 | 26 | 4 |
| `fx` | 9 | 25 | 19 | 102 | 838 | 37 | 18 | 68 | 4 |
| `home` | 1 | 10 | 7 | 54 | 301 | 1 | 55 | 42 | **10** |
| `macro` | 11 | 24 | 25 | 170 | 1376 | 70 | 61 | 87 | 4 |
| `news` | 5 | 11 | 7 | 154 | 1177 | 0 | **146** | 688 | 3 |
| `risk` | 2 | 11 | 3 | 6 | 43 | 0 | 18 | 28 | 6 |
| `scan` | 10 | 33 | 20 | **596** | **4400** | 9 | 73 | 69 | 5 |
| `today` | 1 | 6 | 0 | 0 | 0 | 0 | 0 | 85 | 6 |
| **합** | **57** | **170** | **113** | **1589** | **11624** | **124** | **649** | **2253** | |

## 읽는 법 — **「잎 ÷ 칸」이 이 레인의 과녁이다**

표 안의 글자는 **칸**으로 세고, 표 밖의 글자는 **잎**으로 센다. 잎이 칸보다 많은 화면은
**격자여야 할 것을 손수 글자로 깔아 놓은 화면**이다.

| 화면 | 칸 | 잎 | 잎/칸 | 무엇인가 |
|---|---:|---:|---:|---|
| `curve/credit` | **0** | **314** | ∞ | ★★★ 표가 **없다**. 크레딧 섹터×테너가 전부 `div` + 글자 |
| `curve/spreads` | 30 | 215 | 7.2 | 행렬이 `div`. 표는 곁다리 하나 |
| `curve/rates` | 40 | 199 | 5.0 | 같음 |
| `news/live` | 0 | 248 | ∞ | 기사 목록이 카드/글자 (표가 맞는 모양이 아닐 수 있다 — §0.3) |
| `curve/vol` | 64 | 109 | 1.7 | 절반 |
| `news/archive` | 15 | 410 | 27.3 | 조작부 79 · 거르개가 화면을 먹었다 |
| `today/home` | 0 | 85 | ∞ | 설계대로다(하루 한 장) |

## 탭마다 — 일 · 지금 드는 비용 · 아픈 자리

| 탭 | 트레이더의 일 (IA `asks` + 추론) | 지금 드는 비용 (추론) | 아픈 자리 (**실측**) |
|---|---|---|---|
| `curve` | 「3Y 가 어디 있고 싼가」 | 한 물음에 **화면 셋**(`rates` 수준 → `spreads` 행렬 → `scan/rv` 평가) · **탭 전환 2회** | ★★★ 행렬이 표가 아니다(위) · 조작부 **166/7화면** = 화면마다 24개 · 감사의 B 29·H 32 가 전부 여기 |
| `home` | 「지금 어디 서 있나」 | 들어오는 화면 하나에 **패널 10 · 조작부 55** | 한 화면 최대 패널 **10**(다음이 6) — 「답」층이 없고 전부 근거다 |
| `scan` | 「어디가 싸고 무엇이 신호인가」 | `?v=` 속탭이 **내비에 없어** 3단계 클릭이고, 있는지조차 안 보인다 | 표줄 **596** · 칸 **4,400**(전체의 38%) · `scan/ta?v=ta` 혼자 **406줄** |
| `cal` | 「언제 무슨 일이 있나」 | 8화면이 **같은 모양의 목록**이라 어디에 무엇이 있는지 기억해야 한다 | 칸 2,791 · 조작부 76 · `cal/bok` 혼자 182줄 |
| `macro` | 「왜 움직이나」 | 11화면 · 스파크라인 **70개**가 흩어져 있다 | 그림 70 중 `macro/fin` 23 · `macro/ind` 18 — 「작은 다중」 틀이 손수 짜여 있다 |
| `fx` | 「통화·원자재가 금리를 어떻게 미나」 | 9화면 · 한 화면에 2~4패널 | 그림 37 · `fx/metal` 혼자 10 |
| `news` | 「시장이 무엇을 말하나」 | 거르개가 본문보다 크다 | 조작부 **146/5화면** · `news/archive` 혼자 79 |
| `flow` | 「누가 사고 누가 들고 있나」 | 화면 둘뿐이라 전환은 싸다 | 패널 7 · 조작부 36 |
| `risk` | 「뒤로 얼마였고 앞으로 얼마인가」 | `backtest` 패널 6 · `sim` 패널 5 인데 표줄은 **6** | 큰 수와 입력칸 중심 — 표가 거의 없다 |
| `today` | 「오늘 무슨 일이 있었나」 | 한 화면 | 설계대로. 표 0 · 잎 85 |
| `admin` | 「자료가 제대로 들어왔나」 | 한 화면 | 표 둘 |

### 한 일이 여러 화면으로 쪼개진 자리 — 넷

| 일 | 지금 걸치는 화면 | 전환 |
|---|---|---|
| 「3Y 가 싼가」 | `curve/rates` · `curve/spreads` · `curve/curve` · `scan/rv` | 탭 1회 + 하위 3회 |
| 「오늘 입찰 어땠나」 | `cal/auction` · `cal/moef` · `cal/issuance` · `flow/recap` | 탭 1회 + 하위 3회 |
| 「왜 움직였나」 | `macro/moves` · `macro/dash` · `news/live` · `fx/fx` | 탭 3회 |
| 「외국인 흐름이 바뀌었나」 | `flow/recap` · `flow/holdings` (일별 추이 화면은 **아직 없다** — `docs/GAPS.md`) | 하위 1회 |

⚠ **이 넷을 「합쳐야 한다」로 읽지 마라.** 축 A 가 패널을 못 없애므로 합치는 것은 **배치**의
일이다 — 같은 탭 안에서 **한 화면에 세 패널**로 세울 수 있는지가 §0.3 의 물음이고,
못 세우면 **지금처럼 두고 전환을 2회에서 1회로** 줄인다(속탭을 1급으로 올린다).

---

# 0.3 화면마다 — 어느 Astryx 템플릿에서 시작하나

`pnpm exec astryx build "<무엇을 하는 화면>"` 이 고른 것을 기준으로 삼고, 같은 모양의
화면을 거기에 붙였다. **템플릿의 틀·틈·여백은 그대로 둔다**(브리프).

## 실제로 물어본 셋

| 물음 | 1순위 | 다른 후보 | 비고 |
|---|---|---|---|
| 「왼쪽 테너 목록 · 오른쪽 위 시계열 · 오른쪽 아래 행렬」 | **`table-grouped`** | `shell-nav` · `dashboard-alert-rail` | `@heroicons/react` 필요 |
| 「큰 수 띠 + 조밀 패널 열 + 패널마다 기준일」 | **`dashboard`** | `dashboard-composition` | ★ **`recharts@^3.10.1` 필요** — 브리프의 Recharts 를 공식 템플릿이 확인한다 |
| 「요일 열 · 사건 카드(실제/컨센서스/전기) · 거르개 띠」 | **`table-filter`** | `form-wizard-dialog` | ⚠ **StyleX 컴파일러 필요** (`GAPS.md` G3) |

## 57화면 배정

| 화면 | 템플릿 | 왜 |
|---|---|---|
| `home/now` | `dashboard` | 큰 수 띠 → 그림 → 받치는 표 **세 띠**가 「답·근거·계보」 셋과 그대로 맞는다. 패널 10을 한 화면에 쌓는 지금 모양이 「답」층이 없는 까닭 |
| `today/home` | `dashboard-scorecard` | 하루를 한 장 · 표 0 · 큰 수와 타임라인 |
| `curve/rates` | `table-grouped` | 상품×테너 **행렬**. 묶음 머리(국고/IRS/크레딧)가 접힌다 |
| `curve/spreads` | `table-grouped` | 테너×테너 빼기표 |
| `curve/credit` | `table-grouped` | 섹터+등급 **여덟**이 묶음. ★ 지금은 표가 아예 없다 |
| `curve/curve` | `table-comparison` | 왼쪽 표 · 오른쪽 range-dot — 「고른 것끼리 나란히」 |
| `curve/vol` | `dashboard-alert-rail` | σ 추이 + 상태 타일 |
| `curve/factor` · `?v=decomp` | `dashboard-composition` | PC1·2·3 **구성의 시간 변화** |
| `scan/rv` · `?v=carry` | `table-filter` | 표줄 34·66 + 거르개. 산점은 블록으로 |
| `scan/mr` | `table-page` | 한 표 + 조작부 |
| `scan/mr?v=plan` | `table-grouped` | 계획 네 패널 = 네 묶음 |
| `scan/sleeve` · `?v=sleeve` | `dashboard-progress` | 신호 상태 + 주문 목록 |
| `scan/ta` (규칙) | `form-two-column` | 왼쪽 조건(≤3) · 오른쪽 결과 — **입력이 있는 유일한 탐색 화면** |
| `scan/ta?v=ta` | `table-filter` | ★ **406줄**. 거르개가 본체다 |
| `scan/ta?v=bars` · `?v=intraday` | `blank` + 그림 블록 | 캔들 둘뿐. 템플릿이 줄 것이 없다 ⇒ **LWC 유지**(조밀 계열) |
| `risk/backtest` | `dashboard-scorecard` | KPI 넷 + 기여 분해 |
| `risk/sim` | `form-two-column` | 왼쪽 입력(테너×명목) · 오른쪽 결과 |
| `flow/recap` | `dashboard-alert-rail` | 음영 문턱 = 경보. 그 템플릿의 「triage rail」 자리 |
| `flow/holdings` | `dashboard-composition` | 주체별 보유 **구성** |
| `cal/events` | `table-filter` | 사건 카드 + 거르개 |
| `cal/moef` · `bok` · `auction` · `issuance` · `ust` | `table-page` | 전부 **한 표 + 기간**. 같은 틀을 다섯 번 쓰는 것이 맞다 |
| `cal/policy` · `decisions` | `table-comparison` | 「한은 vs 6회」·결정 대조 |
| `macro/dash` | `dashboard` | 세 띠 |
| `macro/ind` · `fin` | `library`(카드 격자) | ★ 스파크 **18·23** = 코이핀 「작은 다중」. 타일 격자가 정확히 이 틀 |
| `macro/korea` · `global` · `moves` | `dashboard-comparison` | 나라 다섯 나란히 |
| `macro/policy` · `decomp` | `dashboard-composition` | 분해 |
| `macro/fomc` · `mpc` · `mpclog` | `table-page` | 한 표 |
| `fx/fx` | `dashboard` | 표 다섯 + 그림 넷 |
| `fx/ccy` · `reer` · `basis` · `commodity` · `gold` · `metal` · `ags` | `library`(카드 격자) | 그림 2~10 + 짧은 표 — `macro/ind` 와 **같은 틀** |
| `fx/basishist` | `dashboard-alert-rail` | 기간 탭 + 한 그림 |
| `news/live` | `table-inbox` (Split Pane) | 목록 왼쪽 · 본문 오른쪽. ★ 지금 잎 248 이 전부 목록 글자 |
| `news/feeds` · `watch` · `registry` | `table-page` | 한 표 |
| `news/archive` | `table-filter` | 조작부 79 |
| `admin/data-status` | `table-page` | 표 둘 |

**쓰는 템플릿은 열두 가지**(`dashboard` 3 · `table-page` 11 · `table-grouped` 5 ·
`table-filter` 5 · `library` 9 · `dashboard-composition` 6 · `dashboard-alert-rail` 4 ·
`dashboard-scorecard` 2 · `dashboard-comparison` 3 · `table-comparison` 3 ·
`form-two-column` 2 · `dashboard-progress` 2 · `blank` 2).
⇒ ★ **57화면이 열두 틀이다.** `.claude/rules/frontend.md` 의 「45개가 실은 네 개다 …
우리는 반대로 했다 — 39화면을 39번 따로 지었고 39개 전부가 `<table>` 을 손으로 쓴다」가
닫히는 자리다.

## 전후 — 클릭·전환

| | 지금 | 뒤 | 어떻게 |
|---|---|---|---|
| 내비 깊이 | **3단**(상단 탭 → 하위 → 속탭 `?v=`) | **2단** | 속탭 일곱을 **하위 탭으로 올린다**(§0.5) |
| `scan/ta?v=bars` 에 닿기 | 클릭 **3** · 그중 하나는 **내비에 안 보인다** | 클릭 **2** · 전부 보인다 | 같음 |
| 「3Y 가 싼가」 | 화면 4 · 전환 4 | 화면 **2** · 전환 **1** | `curve/rates` 를 `table-grouped` 의 묶음 셋(국고·IRS·크레딧)으로 **한 화면**에 세우고 `spreads` 를 그 아래 띠로. `scan/rv` 는 그대로 |
| 「오늘 입찰 어땠나」 | 화면 4 · 전환 4 | 화면 **3** · 전환 **2** | `cal/auction`+`cal/issuance` 가 `table-page` 의 같은 틀 ⇒ 묶음 머리로 합칠 수 있다. `flow/recap` 은 탭이 달라 남는다 |
| 한 화면 최대 패널 | **10** (`home/now`) | **≤6** | `dashboard` 의 세 띠 — 큰 수는 타일로 내려가고 패널 수로 안 센다 |

⚠ **「뒤」는 목표이고 측정이 아니다.** 탭마다 옮긴 뒤 다시 세어 적는다(브리프의 탭별 보고).

---

# 0.4 가드 분류 — **42파일 · 413시험** 전부

★ **「47」은 낡은 수다.** 감사 머리말이 47이라 적었고 §2.1 에서 스스로 42로 고쳤다.
디스크의 `apps/web/guards/*.test.ts` 는 **42파일**이고 `it(` 는 **413개**다. 조용히 지우는
가드는 **하나도 없다.**

## (a) 값·셈 — 그대로 두고 **계속 초록이어야 한다** · 26파일 · 192시험

`calc-import`(6) · `candle-koyfin`(8) · `candle-order`(16) · `catchall-static`(4) ·
`country-count-literal`(7) · `curve-koyfin`(13) · `curve-spec`(11) · `curve-tenor`(9) ·
`data-entry`(9) · `delta-good`(4) · `dry-and-lineage`(11) · `econ-cells`(9) · `econ-series`(12) ·
`error-leak`(6) · `external-root`(4) · `flow-pd`(5) · `flow-series`(4) · `gap-owners`(5) ·
`issuance`(5) · `live-screens`(5) · `missing-glyph`(4) · `mr-plan`(4) · `registry`(19) ·
`series-map`(3) · `sleeve`(4) · `v2-post`(5)

이들은 **마크업을 안 본다** — 레지스트리·서식·덤프·계산·라우트를 본다. 재건이 건드릴 자리가 아니고,
**빨개지면 그것은 축 A 위반이다.**

## (b) 옛 마크업·CSS — **철거**하고 무엇이 대신하는지 적는다 · 3파일 · 20시험

| 가드 | 무엇을 보고 있었나 | 무엇이 대신하나 |
|---|---|---|
| `home-table-rows` (12) | `tbody` 안 **모든 칸**이 `th`/`td` 이고 수식 클래스가 `th`·`td` **둘 다**에 선을 긋고 마지막 줄에서만 끈다 — **DOM 과 `globals.css` 를 이어서** 본다 | **Astryx 보증** — `Table` 의 `dividers` 가 줄선을 한 자리에서 낸다(열마다 베끼는 자리가 없어진다) + **값 명세의 표줄 패리티**(표 머리 서명 × 줄 이름 × 열 이름) |
| `panel-body-pad` (5) | `.sr-panel-body` 가 `p-3` 을 두르는가 — `globals.css` 의 `width: calc(100% + 2*12px); margin-inline: -12px` 전폭 수법이 **그 전제 위에 선다** | **그 수법 자체가 없어진다.** Astryx `Card` 의 몸통 여백은 테마 토큰이고 `Table` 이 가장자리 처리를 제 안에서 한다 ⇒ 되돌릴 음수 마진이 없다. 지키는 자는 **`CUSTOM_CSS.md` 가 비어 있다는 사실** |
| `dead-color-utility` (3) | `globals.css` 가 `@theme { --color-*: initial }` 로 지운 Tailwind 기본 색 유틸(`text-white`…)을 쓰지 않는가 | **3단계까지 산다.** Tailwind 층이 없어지면 전제가 사라진다 ⇒ 그때 철거하고, 「날 hex·날 px 0」은 Astryx 스타일 프롭 + 새 가드가 받는다. ⛔ **그 전에 지우면** 한 달 깨진 채 지났던 그 사고(`Shell.tsx` 의 `text-white`)가 Tailwind 가 살아 있는 동안 다시 열린다 |

## (c) 뜻은 살았다 — **새 DOM 에 맞춰 다시 쓴다** · 13파일 · 201시험

| 가드 | 살아 있는 뜻 | 과녁을 어디로 옮기나 |
|---|---|---|
| `direction-color` (15) | 좋/나쁨 색은 **변화분에만** · 캐리·DV01·z 에는 안 입힌다 | ★ **`src/ui/finance/semantics.ts` 한 모듈**(브리프). 지금은 `theme/direction.css` 를 읽는다 |
| `plain-delta` (9) | 목록형 표는 **민무늬**, 틴트는 **행렬만** · 켠 자리는 **원장**에 적는다 | 같은 모듈. 원장(어느 축 × 어느 축)은 **그대로 옮긴다** — 없으면 한 달 뒤 또 1,440개가 된다 |
| `prim` (24) | `Unit`·`Delta` 가 내는 **결과**(클래스·단위 꼬리 선언) | 같은 모듈 + Astryx `Text`/`Badge` 프롭 |
| `chart-render` (24) | 라이브러리를 **둘로 고정**하고 나머지를 막는다 | ⚠ **`recharts` 금지를 뺀다**(브리프 §Charts) · `visx` 를 **빼고** Recharts 를 넣는다 · `uPlot`·`Nivo`·`Chart.js` 금지는 **남긴다** · LWC 는 **조밀 계열(>5k점) 전용**으로 좁힌다 |
| `chart-dom` (26) | 그림을 **렌더해서 DOM 으로 센다**(칸 수·색·축 글자·격자) — 「그려 봐야 아는 것」으로 되돌아가지 않게 | **Recharts 출력**으로. 그림 부품이 「크기와 토큰을 **받는** 순수 부품」인 모양은 **그대로 지킨다** |
| `fit-chart` (11) | 늘어나는 좌표계 안에 `<text>`·`<circle>` 을 두지 않는다 · 모든 선에 `vector-effect` | FitChart 를 Recharts 로 바꾸면 **전제가 사라진다** ⇒ 그 자리를 공유 상수(높이·여백·y축 폭)와 「애니메이션 없음·직선」 검사로 **바꿔 쓴다** |
| `curve-section` (31) | `sectorLabel()` **한 지도** · 덤프 이름을 화면에 안 쓴다 · 세 탭이 **같은 기간**을 읽는다 · 패널이 **한 기준일**을 적는다 | 대부분 **(a) 성격**이라 그대로 산다. `spreads.css` 토큰 검사 두 줄만 테마로 옮긴다 |
| `spread-matrix` (17) | 세 칸 틀의 **순서** · 범례 없음 · 값 아닌 열 없음 · 단위 꼬리는 **첫 행에만** · 빼기표 | Astryx `Table`/`Grid` 로. ★ 지금 이 화면은 **표가 아니라 `div` 격자**라 가드가 보는 DOM 이 통째로 바뀐다 |
| `home-grid` (24) | 줄 목록이 명세와 같나 · 크레딧 여섯 이름 · **패널마다 제 기준일** · `@/lib/home` 을 **타입으로만** 가져오나 · 그림 높이를 수로 안 박나 | 값 쪽 시험은 (a)로 산다. 격자·CSS 를 보는 셋만 `dashboard` 템플릿의 띠에 맞춰 다시 쓴다 |
| `panel-head` (4) | 패널 머리는 **제목 하나 + 오른쪽 끝 한 줄** · 테두리 배지 금지 · 상태는 **지우지 말고** 출처 줄 앞 낱말로 | Astryx `Card` 머리로. **「지우는 게 아니라 옮기는 것」이 뜻**이고 그것이 축 A 다 |
| `no-ellipsis` (6) | **말줄임 금지** — 허용 목록 없음 | 과녁을 **넓힌다**: 우리 소스 훑기 + **Astryx 부품에 자르는 프롭을 넘기지 않나** + 렌더된 DOM. 지금은 소스만 본다 |
| `no-midword-break` (8) | `break-all`·`wrap-anywhere` 금지 · `keep-all` 은 `body` 에 한 번 | 소스 훑기는 산다. `globals.css` 를 읽는 절반을 **테마**로 옮긴다 |
| `cal-tabs` (2) | 캘린더 탭 구조 | 하위 탭을 Astryx `TabList` 로 지으면 선택자가 바뀐다 |

## 셈이 맞나

```
(a) 26 + (b) 3 + (c) 13 = 42 파일
192 + 20 + 201 = 413 시험
```

⬜ **가드 밖의 시험 37파일**(`lib/*.test.ts` · `components/**/*.test.ts` · `app/**/*.test.ts`)은
**이 분류에 없다.** 거의 다 셈·서식이라 (a) 성격이지만, `components/DataTable.test.ts` 와
`components/charts/*.test.ts` 는 **부품이 사라지면 같이 사라진다** — 그 부품을 옮기는 탭에서
같이 판정한다.

---

# 0.5 상단 내비 — MECE 지도

Astryx 템플릿: **`shell-top-nav`** (`Shell - Top Nav`) · 블록 `AppShellTopNavOnly`.
메가 메뉴와 스토어 부분은 **걷는다**(브리프).

## 11 × (1~11) = **57**, 그리고 3단을 2단으로 접는다

| TopNavItem | 하위 탭 | 수 |
|---|---|---|
| 홈 | — (`home/now` 하나) | 1 |
| 오늘 | — (`today/home` 하나) | 1 |
| 커브 | PCA**로딩** · PCA**분해** · 커브 · 금리 · 스프레드 · 크레딧 · 변동성 | 7 |
| 탐색 | RV**싼쪽** · RV**버티는폭** · MR**보드** · MR**계획** · **추세신호** · **슬리브주문** · TA**규칙** · TA**지표** · TA**일봉** · TA**분봉** | 10 |
| Scenario | 백테스트 · 시뮬레이션 | 2 |
| 수급 | 요약 · 보유 | 2 |
| 캘린더 | 사건 · 기재부 · 한은 · 입찰 · 발행 · 미국채 · 정책 · 결정 | 8 |
| 매크로 | 대시 · 지표 · 한국 · 금융 · 글로벌 · 움직임 · 정책 · 분해 · FOMC · 금통위 · 금통위록 | 11 |
| FX · 원자재 | FX · 통화 · 실효환율 · 베이시스 · 베이시스이력 · 원자재 · 금 · 비금속 · 농산물 | 9 |
| 뉴스 | 라이브 · 피드 · 보관 · 감시 · 레지스트리 | 5 |
| 운영 | — (`admin/data-status` 하나) | 1 |
| | **합** | **57** |

**굵은 글자 일곱**이 지금 `?v=` 로 숨어 있는 속탭이고 **하위 탭으로 올린다.**

| 왜 올리나 | |
|---|---|
| 기능이 안 늘고 안 줄어든다 | 그 화면들은 **이미 있다**. 바뀌는 것은 **내비에서 보이나**뿐 ⇒ 축 B |
| 3단이 없어진다 | 지금은 상단 → 하위 → 속탭. 올리면 **상단 → 하위** 둘 |
| 오너 결정과 같은 줄 | [OWNER 2026-11-09] 「양이 넘치면 **상단탭이나 좌측탭에 양을 늘리면 그만임**」 |
| 수 기준선의 구멍이 메워진다 | 일곱이 `lib/ia.ts` 에 없어서 `measure/numbers.py` 가 **한 번도 안 쟀다** |

하위가 10~11 인 탭이 둘(`탐색`·`매크로`)이지만 `캘린더` 8 · `FX` 9 가 **이미 그 수준**이라
새 밀도가 아니다.

## ⚠ 축 A 충돌 — **없다.** 그래서 **묻지 않고 간다**

브리프: “Stop and ask ONLY if 0.5 forces merging or removing an existing feature.”

- 합치는 패널 **0** · 없애는 화면 **0** · 없애는 패널 **0**.
- 57화면이 **57** 그대로 서고, 패널 **167 제목**이 전부 남는다(값 명세가 센다).
- 바뀌는 것은 **어느 탭의 몇째 하위인가**뿐이고 그것은 축 B 다.

## `lib/ia.ts` 는 **그대로 라우트 정본**이다

속탭을 1급으로 올리면 `const VIEWS` 가 `lib/ia.ts` 의 `subs` 로 **이사한다** ⇒
`tools/check_routes.py`·`measure/routes.py`·`measure/manifest.py` 가 **세는 수가 50 → 57** 로
맞아떨어지고, 「두 자리에 적힌 수가 갈린다」가 한 자리로 줄어든다.

---

# ⬜ 3단계 전에 반드시 — **화면 뼈대 클래스를 Astryx `Layout` 으로 옮긴다**

`globals.css` 에는 패널 안쪽 규칙 말고 **화면 뼈대**가 따로 산다:

| 클래스 | 무엇 | 쓰는 화면 |
|---|---|---|
| `.cv-root` | 셸이 준 높이를 받는 세로 흐름 | 커브 일곱 |
| `.cv-body` | 왼쪽 목록 ↔ 오른쪽 열의 가로 흐름 | 같음 |
| `.cv-list` · `.cv-right` | 그 둘의 비율(`flex`) · 1280 아래에서 접힘 | 같음 |
| `.cv-row` | 옛 `div` 격자 — **옮긴 화면에서는 안 쓴다** | 아직 안 옮긴 화면 |

★★★ **패널 «안»을 다 옮겨도 이 뼈대가 남으면 Tailwind·`globals.css` 를 못 지운다**(3단계).
그리고 2026-11-16 의 C1 처럼 **치수 하나를 옛 층에서 고치는 일**이 계속 생긴다 —
`CUSTOM_CSS.md` 의 줄 수가 거기서 는다.

⇒ 3단계 **직전**에 `.cv-*` 를 Astryx `Layout`/`Grid`(`LayoutPanel`·`Resizable`)로 옮기고,
  그때 C1 의 비율도 **프롭으로** 적는다. 지금 옮기지 않는 까닭은 하나다: 뼈대를 먼저 바꾸면
  아직 안 옮긴 화면 여섯이 같이 흔들려 **어느 쪽이 깼는지 못 가린다**.

---

# 1단계 — 바탕 (다음에 할 것)

| 순서 | 무엇 | 비고 |
|---|---|---|
| 1 | `pnpm build` 기준선 — **dev 서버를 내릴 수 있는 창에서** | `PREEXISTING_FAILURES.md` §4. 지금은 「빌드 초록」이라 적지 않았다 |
| 2 | `app/layout.tsx` 에 `<Theme theme={themes[defaultThemeSlug]}>` 배선 + `@astryxdesign/core/reset.css`·`astryx.css` | `astryx doctor` 의 warn 하나가 닫힌다 |
| 3 | `shell-top-nav` 템플릿으로 셸 — 메가 메뉴·스토어 걷기 | `AppShell` + `TopNav` |
| 4 | `src/ui/finance/semantics.ts` — 좋/나쁨을 **Astryx 토큰**으로, 한 곳에 | 축 A 의 **뜻**을 그대로 옮긴다 |
| 5 | `src/ui/finance/formatters.ts` — `lib/format.ts` 의 **찍힌 글자를 그대로** 낸다 | 값 명세가 센다 |
| 6 | `src/ui/chart/` — `ChartFrame`·`Sparkline`·`DenseSeries` + 공유 상수(높이·여백·y축 폭) | `dashboard-alert-rail` 의 본 · **직선·애니메이션 없음** · x 는 수치 축이고 정의역을 **자료에서 센다**(기본 `dashboard` 템플릿은 **틀린 정의역을 박아 두므로 베끼지 않는다**) |
| 7 | 자료·계산 층은 **손대지 않는다.** UI 는 **타입 붙은 어댑터**로 읽는다 | 셈이 부품으로 들어오면 그 자리에서 거부 |

⛔ 공유 키트는 **템플릿이 반복될 때만** 만든다(브리프). `src/ui/chart` 와 `src/ui/finance`
**둘뿐**이고, 그 밖의 것을 만들려면 **왜 템플릿으로 안 되는지**를 먼저 적는다.
