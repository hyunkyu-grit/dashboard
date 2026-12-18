# Argus → Raven — 무엇이 바뀌고 무엇이 **안** 바뀌었나

2026-11-24, BUILD PASS 1. 이 한 장이 정본이다. 지난 문서 574건은 **고치지 않았다** —
거기 적힌 「Argus」는 그때의 이름이고, 그걸 치환하면 옛 결정의 인용문까지 고쳐져
다음 사람이 역사를 잘못 읽는다.

## 이름 체계

| 이름 | 무엇 |
|---|---|
| **Raven Trading System** | 전체 시스템. 워드마크는 `RAVEN` |
| **MUNINN** | 오늘 있는 것 전부 — 백테스트·시뮬레이션과 상단 탭 열하나 |
| **HUGINN** | 새 AI 쪽(멀티에이전트 거시 트레이딩 대화). PASS 1 에서는 **자리만** 있다 |

## PASS 1 에서 바뀐 것

### 로고 — 다섯 파일, **다시 그리지 않았다**

`apps/web-astryx/public/brand/` 에 바이트 그대로 들어왔다. 타일은 셋 다 100×100 · `rx=22` ·
`fill=#16181B`. Ivory `#ECEBE7` = Huginn, Grey `#7D8288` = Muninn.

| 파일 | bytes | 쓰는 자리 · 크기 |
|---|---|---|
| `raven.svg` | 602 | `TopNavHeading` 로고 **28px** · `app/icon.svg`(파비콘, 같은 파일의 사본) · 로그인 화면 **48px** |
| `muninn-small.svg` | 2,055 | `MUNINN` 꼬리표 **20px** |
| `muninn.svg` | 9,693 | (아직 쓰는 자리 없음 — ≥48px 전용) |
| `huginn-small.svg` | 2,055 | `HUGINN` 꼬리표 **20px** |
| `huginn.svg` | 9,693 | (아직 쓰는 자리 없음 — ≥48px 전용) |

★ **32px 이하는 `-small`, 48px 이상은 큰 판.** 큰 판은 하프톤 점이 250개라 20px 에 넣으면
점 하나가 0.14px 이 되어 회색 뭉치로 보인다. 작은 판은 49개다.
⚠ 다섯 파일 전부 `width="512" height="512"` 가 박혀 있다 — **쓰는 자리마다 `width`/`height`
를 적어야** 한다. 안 적으면 512px 로 선다.
⚠ `muninn*.svg` 는 `huginn*.svg` 의 **정확한 x-거울**(100−x)이고 색만 다르다. 한쪽을 고치면
다른 쪽도 같이 고쳐야 짝이 맞는다.

### 글자와 식별자

| 파일 | 바뀐 것 |
|---|---|
| `package.json`(뿌리) | `"name": "argus"` → `"raven"` |
| `apps/web-astryx/package.json` | `@argus/web-astryx` → `@raven/web-astryx` |
| `apps/web-astryx/app/layout.tsx` | `title: 'Argus'` → `'Raven'` · `defineTheme({name:'argus'})` → `'raven'` |
| `apps/web-astryx/app/icon.svg` | **새 파일** — `raven.svg` 그대로(파비콘이 꺾쇠가 된다) |
| `apps/web-astryx/app/(shell)/_shell/Shell.tsx` | `label="Argus 섹션"` → `"Raven 섹션"` · `heading="Argus"` → `"RAVEN"` · 로고가 `EyeIcon` → `raven.svg` · `MUNINN`·`HUGINN` 꼬리표 추가 |
| `apps/web-astryx/app/(shell)/macro/policy/page.tsx` | **화면에 보이는 글 둘** — `Argus calc` → `Raven calc`, `Fed probability is an Argus calc` → `… is a Raven calc` |
| `apps/web-astryx/app/docs/_notes.ts` | `/docs` 화면의 글 — `이 둘은 Argus 에서` → `… Raven 에서` |
| `apps/web-astryx/app/(shell)/risk/_book/BookPanel.tsx` | 주석 — `Argus 는 브라우저 저장소를 안 쓴다` → `Raven 은 …` |
| `apps/web-astryx/tools/check_home_scroll.py` | `RAVEN_HOME_BASE` 를 **먼저** 보고 `ARGUS_HOME_BASE` 도 **계속 읽는다**(옛 이름으로 띄워 둔 셸이 조용히 기본값으로 돌아가는 것을 막는다) |
| `landing/src/app/login/*` | 로그인 화면이 Astryx `login-sso` 틀로 다시 섰고 보이는 「Argus」가 전부 「Raven」이 됐다 |

### 내비 — NEWS 가 ORDERBOOK 으로

[OWNER 2026-11-24] 상단 탭 열하나는 그대로 열하나이고 **`NEWS` 자리에 `ORDERBOOK`** 이 선다.

```
HOME  TODAY  CURVE  SCAN  SCENARIO  FLOW  CALENDAR  GLOBAL  FICC  ORDERBOOK  FIX
```

⚠ **NEWS 화면 파일은 하나도 지우지 않았다.** 주소 다섯이 다 산다:

| 주소 | 상태 |
|---|---|
| `/news/live` · `/news/archive` | 화면은 그대로 돈다. **내비에서만 빠졌다** |
| `/news/feeds` · `/news/watch` · `/news/registry` | 전부터 `/admin/data-status?v=recon` 로 리다이렉트(= FIX › 대사). 그대로 |

404 로 떨어뜨리지 않는 까닭은 이 리포가 늘 지키는 그것이다 — 「없어졌다」와 「옮겼다」를
쓰는 사람이 구별할 수 있어야 한다.

## PASS 1 에서 **안** 바꾼 것 — 자리별 까닭

| 자리 | 건 | 까닭 |
|---|---|---|
| `apps/web` 전부 (코드·테마·가드·measure·scripts) | ~230 | `lib/ia.ts`(라우트 정본)·`lib/*.ts`(셈 정본)·`public/data/`(덤프 정본)를 `web-astryx` 가 가리킨다. 식별자를 바꾸면 **두 앱이 같이 터진다** |
| `apps/web/themes/argus/*` · `src/themes/argus/*` | 71 | 「@generated — do not edit manually」. `astryx theme add` 가 되돌린다 |
| `landing/` 의 **auth 로직과 env 이름** (`ARGUS_USERS`·`ARGUS_ADMIN_EMAIL`·`ARGUS_TEST_*`) | — | 오너 `.env.local` 의 **실제 값**이다. 바꾸면 로그인이 막힌다. [OWNER] 가 「보이는 UI 만」이라 못 박았다 |
| 예약작업 `Argus-dump-morning/sql/evening` · `Argus-web-prod` | 23 | 이름을 바꾸면 세 작업을 재등록해야 하고 그 사이 아침 덤프가 안 돈다. 감시가 접두 `Argus-dump-` 로 묶어 센다 |
| `BW_MYSQL_*` | — | Argus 이름이 아니다(braveworld). 세 리포가 공유한다 |
| 리포 폴더 이름 `02_apps/argus/` | — | 예약작업 경로 · env 25건 · `.claude` 신뢰 경로 · 세션 기록 683개 경로가 걸린다 |
| `apps/web-astryx/src/ui/shell/sticky.ts:18` `NS = 'argus:'` | 1 | **공유 부품이라 맨 끝이다**(PASS 1 범위 밖). 바꾸는 날 브라우저에 저장된 사용자 상태(열 접힘·탭 선택)가 **리셋된다** |
| `apps/web-astryx/app/(shell)/home/now/_fmt.tsx:35` 「옛 Argus 의 `--sr-good/--sr-bad`」 | 1 | 그 「옛 Argus」는 **`apps/web`(:3177)** 를 가리키고 그 앱은 안 바뀌었다 ⇒ 글이 지금도 맞다 |
| `apps/web-astryx/app/fonts/LICENSE-Paperlogy.md:18` 「The Argus canon」 | 1 | 라이선스 고지 파일. 지난 문서와 같은 취급 |
| 지난 문서 574건 | 574 | 위 머리말 |


## PASS 2 결정 — 2026-11-24

| | 결정 | 뜻 |
|---|---|---|
| **D1** | 랜딩과 로그인은 **한 다크 면**을 쓴다 | `--ground #121315` · `--text #ECEBE7` · secondary `#A3A7AD` · muted `#7D8288` · hairline `#2A2D31` · tile `#16181B` · accent **오렌지 `#F58220`** 에 글자 `#121315`.<br>★ **오렌지는 랜딩과 로그인에만** 쓴다. 콘솔(:3179)은 **라이트 그대로**이고 그쪽 강조색은 **안 건드린다**.<br>⚠ reference 의 외곽선 단추 테두리 `#4A4E54` 는 이 바탕에서 **2.22:1** 이라 이 앱의 문턱(컨트롤 테두리 3:1)을 못 넘는다 ⇒ D1 이 이미 준 **muted `#7D8288`**(4.80)을 테두리로 쓴다. 새 색을 짓지 않았다. `globals.css` 가 같은 상황을 한 번 겪고 적어 둔 길(「색조는 두고 밝기를 올려 넘을 때까지」)과 같은 판단이다. |
| **D2** | `MUNINN` 꼬리표는 **지금 그대로** | 묶음 꼬리표와 그 안의 탭이 **같이** 켜진다. 바꾸지 않는다 |
| **D3** | `/news/live` · `/news/archive` **그대로** | 주소는 살아 있고 내비에만 없다. 옮기지 않는다 |
| **D4** | Huginn 서버와 대화 화면은 **이 판 밖** | `/huginn` 은 「아직 안 지음」 한 장으로 남는다 |

### PASS 2 에서 바뀐 것

- **랜딩(`/`)을 오너 참조본(`raven-landing-reference.html`)대로 다시 지었다.** 섹션 여덟:
  nav · hero(정지) · facts(8 / 11 / 07:00) · 01 HUGINN Thought · 02 MUNINN Memory ·
  Principles 셋 · 「Enter Raven.」 · footer.
- ⛔ **참조본의 구글 폰트 링크는 안 가져왔다**(`fonts.googleapis.com` Inter). 이 앱이 이미
  자급하는 **Paperlogy** 를 쓴다 — 바깥 서체 요청 **0** 이 이 리포의 규율이다.
- ✓ **마크는 다시 그리지 않았다.** 참조본의 인라인 마크가 `public/brand/*.svg` 와 **같은
  그림**임을 좌표로 확인했다(huginn·muninn 각 250점 완전 일치 · 꺾쇠 `path` 일치) ⇒
  `<img src="/brand/…">` 로 바꿨고 그림은 **파일 그대로**다.
- 로그인이 D1 면으로 왔다. Astryx **테마 토큰 덮어쓰기**로 했다(`defineTheme` 가 공식으로
  받는 길) — **루트 레이아웃을 안 건드렸다**, 그래서 다른 라우트에 영향이 없다.
