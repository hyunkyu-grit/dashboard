# rateslab (sauron-v2)

원화 금리 데스크 화면입니다. Next.js 프런트와 FastAPI 백엔드가 한 저장소에
있습니다. 계산은 전부 백엔드가 합니다. 백엔드 없이 프런트만 띄우면 화면이 비어
있습니다.

- 프런트는 Vercel의 `https://rateslab.vercel.app` 입니다. 인계하는 사람의
  계정이라 2026-12-21에 닫습니다. 자기 계정으로 다시 여는 법은 저장소
  루트 README의 '처음 받는 사람이 할 일'에 있습니다.
- 백엔드는 데스크 PC의 `:8200` 이고 Tailscale Funnel로 공개합니다.
  `https://<machine>.<tailnet>.ts.net/v2` 이고 예비는 `…ts.net:8443` 입니다.

왜 이렇게 되어 있는지와 지나온 기록은 저장소 루트의 `docs/HANDOVER.md`에 있습니다.
화면과 문서의 글 규약은 `docs/STYLE.md` 입니다.

## 요구 사항

| | 판 | 확인 |
|---|---|---|
| Node | 24. `.nvmrc`는 아직 22라고 적혀 있고 데스크는 24로 실행됩니다 | `node -v` |
| pnpm | 이 저장소는 pnpm이 관리합니다 | `corepack enable` |
| Python | 3.13 계열(데스크는 Miniconda) | `python -V` |

`npm i`를 쓰지 마세요. arborist가 `node_modules/.pnpm` 트리를 못 읽어
`Cannot read properties of null (reading 'matches')`로 죽습니다. 실측 두 번입니다.
의존성을 더할 때도 `pnpm add` 입니다.

백엔드는 사내 MariaDB를 읽습니다. 사내망이나 Tailscale 안에서만 닿고, 이 저장소에는
주소도 자격증명도 없습니다.

- 읽는 스키마는 `<dbname>`(IRS 종가 `mkt_irs_close` 등)과 `infomax`(국고채와
  발행정보)와 `imx_data`(보충 시계열)입니다.
- 읽기 전용입니다. `backend/app/mysqldb.py`에 INSERT와 UPDATE와 DELETE를 낼 길이
  없습니다.
- 공개 API는 한국은행 ECOS와 FRED 입니다. 바깥으로 나가는 길이 필요합니다. 받아 둔
  캐시는 `backend/data/raw/`에 들어 있습니다.

## 환경 변수

이름만 적습니다. 값은 이 저장소 어디에도 없습니다. 줄마다 없으면 무슨 일이 나는지가
`.env.example`에 있습니다. 데스크 PC 에서는 사용자 환경 변수로 들어 있어서, 로그인
때 뜨는 예약 작업(`SauronV2Backend`)이 그대로 물려받습니다.

| 이름 | 어디에 | 없으면 |
|---|---|---|
| `NEXT_PUBLIC_API_BASE` | Vercel 대시보드, 개발은 `.env.development.local` | 프로덕션 빌드가 실패합니다. 개발에서도 멈춥니다 |
| `BW_MYSQL_HOST` `BW_MYSQL_PORT` `BW_MYSQL_USER` `BW_MYSQL_PASSWORD` `BW_MYSQL_DB` | 백엔드 셸 | SQL을 읽는 순간 이름을 대며 죽습니다 |
| `ECOS_API_KEY` | 백엔드 셸 | 조달 기준의 기준금리를 못 가져옵니다. 기본은 기준금리에 10bp를 더한 값입니다 |
| `SAURON_ALLOWED_ORIGINS` | 백엔드 셸 | 로컬 개발 오리진만 허용합니다. `rateslab*.vercel.app`은 기본 정규식이 이미 허용합니다 |
| `SAURON_TEST_BASE` | 백엔드 테스트 | `http://127.0.0.1:8200` |

`NEXT_PUBLIC_API_BASE`에는 조용한 기본값이 없습니다(2026-12-10 결정). 작업트리마다
적습니다.

```
# .env.development.local
NEXT_PUBLIC_API_BASE=http://localhost:8200
```

파일을 만들지 않고 셸에서 줘도 됩니다. `$env:NEXT_PUBLIC_API_BASE=`
`'http://127.0.0.1:8200'`로 띄우면 그 주소를 씁니다.

백엔드 없이 생김새만 보려면 빈 문자열을 명시합니다. `NEXT_PUBLIC_API_BASE=`는 같은
출처라는 뜻이고, 조용한 기본값과 달리 고른 것입니다.

## 설치와 실행

```sh
corepack enable
pnpm install --frozen-lockfile
```

백엔드 파이썬 의존성은 이렇게 깝니다.

```powershell
python -m pip install -r backend\requirements.txt
```

venv를 쓰려면 만들어 놓고 그 python 경로를 `SAURON_PYTHON`에 적습니다.

자료 적재 단계는 따로 없습니다. 백엔드가 뜰 때 MySQL과 캐시를 직접 읽습니다.
포트폴리오 데이터(`src/data/portfolio-backtest.json`과 `backend/output/` 아홉)는
이미 커밋돼 있고 화면과 게이트가 그것을 읽습니다.

```powershell
powershell -ExecutionPolicy Bypass -File backend\serve.ps1 -Local -Port 8200
```

```sh
pnpm dev            # :3200
pnpm build          # NEXT_PUBLIC_API_BASE 가 필요합니다
pnpm start          # :3200
```

- `serve.ps1 -Local`로 띄운 백엔드만 PID 쪽지(`backend/.cache/dev-backend.json`)를
  남기고, 백엔드 테스트는 그 쪽지가 있는 포트만 건드립니다. 공개 서비스에 테스트가
  도는 것을 막는 장치입니다. 쪽지 없이 `:8200`이 응답해도 테스트는 진행을
  거부합니다.
- 포트를 바꾸려면 `-Port`와 `.env.development.local`을 같이 바꿉니다.
- 프런트 포트를 바꾸면 `SAURON_ALLOWED_ORIGINS`도 줘야 합니다. 백엔드의 개발 허용
  목록은 `:3200`과 `:3201`과 `:3100` 셋뿐입니다(`backend/app/cors.py`). 다른 포트로
  띄우면 화면이 시장 데이터를 불러오지 못했다고 적습니다. 백엔드는 200을 주고
  있는데 브라우저가 CORS로 버리는 것이라 백엔드 로그만 보면 멀쩡해 보입니다(실측
  2026-12-14, `:3120`).

  ```powershell
  $env:SAURON_ALLOWED_ORIGINS = "http://127.0.0.1:3120,http://localhost:3120"
  powershell -ExecutionPolicy Bypass -File backend\serve.ps1 -Local -Port 8220
  ```

  이 변수는 기본 목록을 대체하지 않고 더합니다.
- `serve.ps1`은 파이썬을 `SAURON_PYTHON`에서 먼저 찾고, 없으면 PATH에서
  찾고, 둘 다 없으면 이름을 대며 멈춥니다. 고칠 줄은 없습니다. 박힌 경로가
  남아 있는 파일은 `backend/refresh.ps1` 하나이고 아래 남은 일에 있습니다.

## 테스트

```sh
pnpm test                 # vitest. 단위와 가드
pnpm lint
pnpm build                # 관문보다 먼저
npx playwright test       # e2e (픽셀 가드)
pnpm gate                 # 관문 다섯을 한 번에. 출구 코드로만 판정합니다
python tools/ko_check.py tree .        # 글 규약
python tools/ko_check.py selftest .    # 심은 결함에 빨개지나
git config core.hooksPath .githooks    # 새 클론에서 한 번
```

백엔드는 따로 `cd backend && python -m pytest -q` 입니다.

각각 따로 돌립니다. 파이프로 이으면 종료코드가 가려집니다. build를 먼저 실행합니다.
`guards/production-env.test.ts`가 빌드 산출 청크를 읽습니다.

`pnpm gate`는 다섯을 실행하고 무엇을 검사했는지 제목에 찍습니다. 주소를 환경 변수로
명시해서 넘기세요. 안 그러면 기본값(`:3200`, 크롬 `:9222`, 백엔드 `:8200`)으로 조용히
떨어져 남의 서버를 검사하고 내 결과라고 적습니다.

```sh
SAURON_URL=http://localhost:3200 \
SAURON_E2E_URL=http://127.0.0.1:3200 \
CDP_PORT=9222 \
SAURON_API_PORT=8200 \
  pnpm gate
```

`SAURON_E2E_URL`은 `gate.mjs`가 넘겨 주지 않습니다. playwright는 그 이름만 보고,
없으면 `http://127.0.0.1:3200`으로 갑니다. 그 포트에 아무도 없으면 e2e가 7건
실패합니다. 화면 결함이 아니라 아무 데도 안 붙었다는 뜻입니다(실측
2026-12-14).

## 알려진 문제와 남은 작업

`pnpm gate` 다섯 가운데 둘이 실패입니다. 둘 다 `efe97b81`(공개 사본의 바탕)에서도
실패였습니다. 새로 생긴 실패가 아닙니다.

| 게이트 | 상태 | 이유 | 실측 시간 |
|---|---|---|---|
| `test` 단위와 가드 | 초록 | | 100초 |
| `release` 검사 버튼 | 초록 | | 28초 |
| `e2e` playwright | 초록 | 위처럼 주소를 줘야 합니다 | 27초 |
| `viewport911` 1920×911 전수 | 실패 | 카드 안 세로 스크롤, 겹친 스크롤바, 바닥 여유. 배치 결함이고 기능 고장이 아닙니다(`docs/REVIEW_2026-12-09_glance.md` 3절) | 1,433초 |
| `measure` 폭 셋과 배색 둘 | 실패 | 앞 행과 같은 배치 결함입니다(폭 1600, 1280, 1152 에서의 배치) | 약 4,700초 |

느린 둘은 dev 서버와 크롬이 떠 있어야 실행됩니다. 못 붙으면 `measure`는 rc 2로 죽고
게이트가 그것을 BLOCKED로 따로 적습니다. 화면 24개가 깨졌다가 아니라 구하지 못했다는
뜻입니다. 둘을 섞지 마세요.

gitignore 라 새 클론에 안 따라오는 것이 둘 있습니다.
`backend/.cache/mr-plan-1y-*.json`과
`backend/data/krwswapdata/raw/krwswapdata.xlsx` 입니다. 없으면 대사 테스트 둘이 스스로
건너뜁니다. 그때의 초록은 안 돌았다는 뜻입니다.

| 무엇 | 어디 | 왜 열려 있나 |
|---|---|---|
| 배치 불만 넷, Simulation과 MR 항목 | 같은 묶음 | 다섯 가운데 Portfolio 성과 잘림은 2026-12-15에 고쳤습니다. 행 비를 `[1, 1.43]`으로 올려 표가 159px을 다 받습니다(검사기 `measure/probes/rowfit.mjs`). 남은 넷은 그대로입니다 |
| 게이트 실패 둘. `viewport911`과 `measure` | `npm run gate` | 위 표에 있습니다. 집은 것 가운데 열 수 없는데 등록돼 있는 창 셋은 지우면 안 됩니다 |
| Portfolio Trading의 시뮬레이션 탭이 안내문 한 줄입니다 | `src/pm/book/BookTabs.tsx`의 `tab === 'sim'` 분기 | 탭은 탭 줄에 두고 몸통만 비웠습니다(2026-12-15 결정). 되살리려면 그 분기를 `<SimulationView />`로 되돌리고 그 파일 맨 위에 적어 둔 임포트 한 줄을 넣습니다. 엔진과 `/api/pf-sim/*`와 `src/pm/trading/`과 최상위 Simulation 화면은 그대로 있습니다 |
| `backend/refresh.ps1:76`의 박힌 파이썬 경로 | `backend/refresh.ps1` | 공개 트리에서는 표시자로 가려지므로 유출이 아니라 이식성 문제입니다. `serve.ps1`은 고쳤고 이쪽은 부탁받지 않아 안 건드렸습니다 |

`설명` 탭은 2026-12-15에 내려갔습니다. 짝 넷(`src/ui/nav.ts`, `src/app/page.tsx`,
`measure/surfaces.mjs`, `typography-ratchet`의 `CEILING` 228에서 215)을 같은
커밋에서 고쳤고, 옛 주소 `?g=help`는 `MOVED` 한 줄로 Main으로 갑니다. 404가 나지
않습니다.

## 저장소에서 제외한 항목

- 자료. 벤더 단말에서 손으로 뽑은 엑셀, MySQL에서 뜬 시장 시계열, 데스크의 포지션과
  손익 데이터, 그것들로 만든 연구용 CSV. 남긴 것은 ECOS와 FRED 공개 API 캐시
  (`backend/data/raw/`)와 이미 공개된 화면 번들의 포트폴리오 데이터뿐입니다. 그래서
  백엔드 테스트 일부와 자료를 읽는 스크립트는 이 저장소만으로는 돌지 않습니다.
- 자격증명과 내부 주소. API 키, 비밀번호, 사내 호스트, Tailscale 이름, 개인 PC 경로를
  뺐거나 `<mysql-host>`, `<machine>.<tailnet>.ts.net`, `<repo-root>`, `<user>` 같은
  표시자로 바꿨습니다.
- 남은 `infomax.*`, `imx_data.*`, `<dbname>.*`, `인포맥스소분류`는 스키마와 표와 열
  이름이고 코드가 그 이름으로 질의합니다. 접속 주소가 없으므로 이름만으로는 아무
  데도 닿지 않습니다.

## 알아 둘 것

- `.env.local`에 값을 적지 마세요. `next build`도 그 파일을 읽습니다. 개발 전용
  값은 `.env.development.local`에 둡니다.
- `vercel link`가 `.env.local`을 만듭니다(OIDC 토큰). 지우면 됩니다. 안 지우면
  가드가 실패합니다.
- Funnel의 443 루트(`/`)는 v1(swap-monitor에서 `:8100`)이 씁니다. v2는 같은 443의
  `/v2` 경로에 얹혀 있고 Tailscale이 접두사를 벗겨 넘깁니다. 443 이라 포트를 막는
  망에서도 열립니다. `:8443`도 같은 백엔드를 무는 예비 주소입니다.
- 백엔드는 `SauronV2Backend` 예약 작업이 로그인 때 띄웁니다. `BW_MYSQL_*`는 사용자
  환경 변수라 작업이 물려받습니다.
- 디자인만 보고 싶으면 `design/mockup/`의 `*.dc.html`을 브라우저로 그냥 엽니다.
  아무것도 설치하지 않습니다. 글꼴만 구글 폰트에서 받아 오고, 못 받아 와도 내용은 다
  보입니다.

## 파일

| | |
|---|---|
| `src/lib/apiBase.ts` | 백엔드 주소가 정해지는 곳 |
| `src/lib/staticPaths.ts` | 모든 API URL |
| `backend/app/cors.py` | 허용 오리진 |
| `backend/app/main.py` | 라우트 |
| `backend/app/mysqldb.py` | MySQL 리더(읽기 전용) |
| `guards/` | 소스와 산출물 검사 |
| `scripts/gate.mjs` | 게이트 다섯 |
| `tools/ko_check.py` | 글 규약 검사기 |
| `docs/STYLE.md` | 화면과 문서의 글 규약과 용어집 |
| `BACKEND.md` | 백엔드는 braveworld 복사본입니다. 차이 목록 |
| `CLAUDE.md`, `CANON-screen-and-rules.md`, `DECISIONS.md` | 세션 규칙과 화면 규약 |
| `HANDOFF-*.md` | 레인별 인계 |
