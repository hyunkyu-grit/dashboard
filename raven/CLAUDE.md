# Argus / Raven

원화 FICC 데스크 도구 하나입니다. 제출 제품은 Raven이고 `apps/web-astryx`입니다
(Astryx 재건, Huginn 채팅, Muninn 자료).

## 경계(오너 결정 2026-12-08)

재건은 `@/*`로 옛 앱의 `lib`를 읽습니다.

- `apps/web/lib/`는 공유 자료 층입니다. 승인된 항목의 증거가 그 자리를 가리킬
  때만, 그 항목에 필요한 만큼만 고칩니다.
- `apps/web`의 `lib/` 밖(옛 ARGUS UI)은 읽기 전용입니다. `02_apps/sauron-v2`
  (Rateslab), `landing/`, Funnel과 Vercel 프록시도 같습니다.
- 검사기는 `.claude/hooks/raven_scope.py`입니다(경로, 셸 글자, 스크립트 안까지).
  필요한 만큼인가는 `raven-evaluator`가 diff를 읽어서 봅니다.

만들기 전에 `docs/OWNER_RULES.md`를 읽습니다. 표준 오너 규칙과 탭별 결정이 날짜와
출처와 함께 그 한 파일에 있고, 이 문서나 브리프와 다르면 더 늦은 오너 결정이
이깁니다. 11-03부터 11-10까지의 옛 원장은 `.claude/rules/owner-decisions.md`,
자료 규약은 `.claude/rules/data.md`, 화면 규약은 `.claude/rules/frontend.md`이고,
화면 글 규약은 `docs/STYLE.md`와 `.claude/rules/screen-copy.md`입니다. 지어낸 말
금지는 README와 화면 둘 다에 걸립니다. 전에는 화면에만 걸렸습니다.

## 명령

```
pnpm --filter @raven/web-astryx dev        # 제품 :3179 (재건)
pnpm --filter @raven/web-astryx typecheck  # tsc --noEmit, 실측 7초
pnpm --filter @raven/web-astryx build      # next build
pnpm dev                                   # 옛 앱 :3177, 포트를 바꾸지 마라
#                                            (3000 과 3100 은 같은 폴더의 landing)
pnpm test                                  # vitest 2,007개, 실측 39초
pnpm raven:check                           # 전체 검사를 한 번에 실행하고 통과 여부를 알려 준다
pnpm raven:check --list                    # 무엇을 돌리고 무엇을 안 재는지
#                                            `--` 를 넣지 마라. pnpm 이 그것을
#                                            그대로 넘겨 argparse 가 거절한다
pnpm verify                                # 커밋 전 게이트(tools/gate.py)
pnpm lint                                  # biome. 포매터는 꺼져 있다
#                                            `--write` 를 리포에 돌리지 마라
uv run pytest                              # api
python tools/census_bbg.py                 # 창고 전수. 자료가 없다를 적기 전에
python tools/check_freshness.py --json      # 신선도. 박자별이고 mtime 을 안 본다
python tools/contrast_grid.py              # 좋고 나쁨 색 재측정
python tools/dirty_fingerprint.py          # 머지 전후로 같아야 한다
python tools/target.py                     # 이 워크트리가 재야 할 주소
python tools/ko_check.py tree .            # 글과 화면의 글 규약
```

`pnpm raven:check`는 orchestrator입니다(`tools/raven_check.py`). 스스로 아무것도
검사하지 않고 이미 있는 검사기들을 실행합니다. typecheck, vitest, `tools/tests` pytest,
`next build`, `check_screens`(전 화면과 묶는 창 둘, 200과 콘솔과 상자 안 넘침과
걸린 시간), `check_scroll`, `check_wrap`, `check_tip --sweep`,
`check_d4_sources`, `check_freshness`, `shots1920`. 결과는
`raven/reports/check-<때>.json`이고 rc 2는 구하지 못했다, rc 1은 실패입니다. 둘을
섞지 않습니다.

묶는 창은 둘입니다(1920×911과 1920×1080). 정의 자리는
`tools/target.py::BINDING_VIEWPORTS` 한 곳입니다. 오너 결정 2026-12-01 10:58입니다.
1440과 1280은 참고 창이라 게이트를 멈추지 않습니다. 브라우저 검사는 dev 서버가
떠 있어야 하고 한 번에 한 일꾼만 브라우저를 씁니다.

## 커밋 메시지

영어 명령형입니다. 제목 50자 아래, 한계 72자, 끝에 마침표 없음. 범위를 붙이려면
`rateslab:`, `raven:`, `export:`, `docs:`, `ui:` 가운데 하나입니다. 제목 다음에
빈 줄 한 줄, 그다음 본문에 왜 고쳤는지 적습니다.

    raven: Scope the dry-voice rule to cell values

    Help text ended in nouns and read as a fragment to a first reader.

검사기는 `tools/ko_check.py`이고 `.githooks/commit-msg`가 부릅니다. 새 클론에서
한 번 켭니다: `git config core.hooksPath .githooks`. 그 폴더에는 덤프와 코드를
가르는 `pre-commit`도 같이 있습니다.

오너가 용어를 고쳐 주면 같은 턴에 `docs/STYLE.md` 용어집의 금지 열에 적습니다.

## 일하는 원칙

출처는 `github.com/multica-ai/andrej-karpathy-skills`의 `CLAUDE.md`와
`skills/karpathy-guidelines/`, 커밋 `2c606141936f1eeef17fa3043a72095b4765b9c2`
입니다. 플러그인과 스크립트와 훅은 하나도 안 들였습니다.

1. 만들기 전에 생각합니다. 가정을 글로 적습니다. 규칙이 두 가지로 읽히면 둘을 적고  <!-- ko_check-ok: 가지 = 단위 명사 -->
   고르지 않습니다. 오너가 답할 때까지 기다립니다. 코드가 오너 규칙과 어긋나면 그
   사실을 보고합니다.
2. 조용한 결정은 금지입니다. 화면과 테너와 계열과 기준과 원천을 건너뛰면 이유와
   함께 보고합니다. 구하지 못했다는 통과가 아닙니다. 범위를 혼자 좁히지 않습니다.
3. 단순한 쪽을 고릅니다. 항목이 그것 없이 못 고쳐질 때만 새 추상과 래퍼와 설정
   옵션과 의존성을 들이고, 들이면 커밋 메시지에 이유를 적습니다. 200줄을 50줄로
   쓸 수 있으면 다시 씁니다.
4. 수술처럼 합니다. 그 항목이 요구하는 파일만 만집니다. 옆 코드의 재조판과 이름
   바꾸기와 리팩터는 금지입니다. 내 변경이 고아로 만든 것만 지웁니다. 남의 죽은
   코드는 보고하고 안 지웁니다.
5. 목표로 몹니다. 고치기 전에 그 항목의 검사가 지금 실패하는지 확인하고, 고친 뒤
   초록을 봅니다. 새 검사는 심은 결함에 실패하는지 먼저 봅니다. 초록은 아무것도
   증명하지 않습니다.
6. 화면은 본 것으로만 끝납니다. 1920×911 스크린샷과 패널별 점검표
   (`OWNER_RULES.md` 8.1).

## 항상

- 없다를 적기 전에 DB를 다 봅니다. 2026-11-02에 세 세션이 원자재 없음과 GDP
  없음과 서울 종가 없음을 적었고 셋 다 틀렸습니다(`store_clean`만 보고
  `bbg_data.timeseries` 247계열을 안 봤습니다). `python tools/census_bbg.py`가
  먼저입니다.
- 값 하나의 정의는 `apps/web/lib/registry.json` 한 곳입니다. 오너 결정 2026-11-05.
  화면은 읽기만 합니다. TS는 `lib/registry.ts`, 파이썬은 `tools/registry.py`,
  둘이 갈리는지 `tools/check_registry_parity.py`가 셉니다(실제로 한 번 갈렸습니다).
- 같은 수를 두 자리에 적지 않습니다. 하나는 반드시 낡습니다. 문서에 hex와 치수와
  화면 수를 옮겨 적지 마세요(2026-11-09에 화면 수가 하루에 다섯 번 낡았습니다).
- 말줄임은 금지입니다. `truncate`, `line-clamp`, `text-overflow`, `.slice()` 뒤에
  말줄임표를 붙이는 것 전부이고 허용 목록은 없습니다. 베껴 온 부품에 들어 있으면
  근원에서 지웁니다.
- 화면은 셈하지 않습니다. 집계는 `lib/windows.ts` 한 곳입니다. 0과 아직 구하지 못한 값을
  섞지 않습니다.
- 덤프와 코드를 한 커밋에 섞지 않습니다(2026-11-06에 두 번 났습니다, `1cff484`).
  `.githooks/pre-commit`이 막습니다. `--no-verify`로 넘기지 않습니다.
- 덤프가 세션 중에 실행되면 기준선이 죽습니다. 기준선 파일마다 `_dump` 꼬리표(덤프
  내용의 sha256)가 있고 다르면 대사기가 rc 2로 죽습니다. 자세히는
  `.claude/rules/data.md`에 있습니다.
- 패널마다 제 기준일을 적고 기준일 다른 패널끼리 빼지 않습니다(덤프 다섯이
  사흘치인 날이 있었습니다).
- 칸을 만들기 전 질문이 셋입니다. 원천에 있나, 적재됐나, 매일 오나(영란은행 3M은
  분기에 한 번입니다).
- 여럿이 같이 일하면 `docs/INTEGRATION.md`가 정본입니다. 머지는 한 사람이 하고
  일꾼은 제 브랜치에 커밋만 합니다. 한 워크트리에 한 포트입니다(`tools/target.py`,
  띄우는 것은 `tools/devstart.py`). 이유는 2026-11-30에 있었습니다. 워크트리의
  검사기가 남의 트리를 세 번 검사했고 게이트 기본값 넷이 전부 그 수였습니다.
  게이트가 초록을 주면서 아무것도 안 지키고 있었습니다.
- 수락 기준은 스냅샷 패리티입니다. 오너 결정 2026-11-05. 값은 정확히 같아야 하고
  어긋나면 실패입니다. 렌더 글자의 차이는 `docs/RULE_CHANGES.md`에 등재된 규칙
  변경이 설명할 때만 통과하고, 차이마다 그 규칙을 적습니다. 검사기는
  `apps/web/measure/numbers.py`와 `tools/brief_snapshot.py`입니다.
- 막히면 우회하지 않습니다. 오너 결정 2026-12-01 10:28입니다. 이름 바꾸기와 다른 경로와
  트리거 탐색은 전부 금지입니다. 막힌 것을 보고하고 다음 항목으로 갑니다.

## 함정, 코드가 말해 주지 않는 것

- :3178 프로덕션은 실행되지 않습니다(2026-11-03부터, 작업이 Disabled). 지금 쓰는
  것은 dev 서버입니다. `register_prod_task.ps1`과 `ARGUS_DIST=.next-prod`는 죽은
  배선입니다.
- PCA는 :8200이 안 셈합니다. 레거시는 `/api/surface3d`로 레벨만 줍니다. PCA는
  `scripts/dump_risk_factor.py::pca`(numpy)가 덤프 시각에 로컬로 실행됩니다.
- `/v2`에 POST는 읽기 셋만 됩니다(`instruments/expand`, `simulate`,
  `credit-curve/series`). `paper/*`와 `market-data/live`는 영구 금지입니다
  (`POST_NEVER`가 허용목록보다 먼저 실행됩니다). 이름이 live 시세로 읽혀서 한 번
  잘못 갈랐습니다. 경로 이름이 아니라 핸들러가 무엇을 하는지를 읽으세요.
- 역슬래시가 든 heredoc을 쓰지 마세요. 훅이 막습니다. 파일은 Write로 씁니다.
- `.ps1`은 BOM이 있어야 합니다(PS 5.1이 CP949로 읽어 주석이 다음 줄을 삼킵니다).
- 예약작업에서 `conhost --headless`는 자식 종료코드를 삼켜 늘 0입니다. rc를
  읽어야 하면 `pythonw.exe`로 부릅니다(창 0, rc 보존).
- CRS와 NDF와 스왑포인트는 범위 밖입니다. 오너 결정 2026-11-30. 찾지도, 등록하지도,
  화면과 신호와 검사를 만들지도 않습니다. 이번에 코드와 자료를 지우지도 않습니다.
- 채점된 트레이딩 신호의 손익은 어디에도 안 보입니다. 화면과 덤프와 Huginn
  어디서도 질의조차 안 합니다. 한 번은 화면에서 걷은 뒤에도 RSC payload로 실려
  나갔습니다(타입 경계에서 끊었습니다).
- Huginn은 UI만 검사합니다. 자동 검사 안에서 모델을 부르지 않고, 채팅 화면은
  라우터와 도구 호출과 모델 이름과 신선도와 토큰과 진단문을 아무것도 안 보입니다.
- 원격이 없습니다. `master`는 뒤처져 있고 지금 제품은 작업 브랜치입니다
  (`STATE.md` 5절).

## 하지 않는다

- 앱(Capacitor)과 공개판(kfi-public)은 범위 밖입니다.
- `apps/live`의 라이브 책 재구현은 하지 않습니다. 메모리에만 있는 상태라 DB로
  재현이 안 됩니다. 터널로 씁니다.
- 관심 목록과 CSV 내보내기와 3차원 표면은 오너가 안 넣는다고 정했습니다.
- `/huginn`을 지우지 마세요. 상단 내비의 HUGINN 꼬리표가 그리로 갑니다.
- 수동 배포는 하지 않습니다. 공개 사이트는 테스트를 통과한 자동 갱신으로만 바뀝니다.
