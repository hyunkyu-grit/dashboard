# dashboard

원화 금리 데스크에서 쓰는 도구들을 한 리포에 모아 둔 곳이다. 지금은 하나가 있다.

- `rateslab/` 원화 금리 데스크 화면 (Next.js 프런트 + FastAPI 백엔드)

`raven/` 은 나중에 같은 방식으로 들어온다.

## Rateslab 이 무엇인가

트레이더 한 사람의 데스크를 그대로 화면으로 옮긴 것이다. 국고채와 IRS 커브를
한 자리에서 보고, 커브와 플라이를 눌러 보고, 북의 손익을 엔진이 실가격으로
다시 세어 보여 준다. 평균회귀, 모멘텀, 상대가치 세 갈래의 슬리브를 섞은
포트폴리오를 등록한 규칙대로 돌려 보고, 그 결과를 전진검정으로 다시 잰다.

값은 하나도 화면에서 만들지 않는다. 계산은 전부 백엔드가 하고 프런트는 받은
수를 옮겨 적기만 한다. 그래서 백엔드 없이 프런트만 띄우면 화면 대부분이
"백엔드가 필요한 화면이에요" 라고 적힌 빈 판으로 선다.

사는 화면은 https://rateslab.vercel.app 에 있다.

## 돌려 보는 두 가지 방법

### 백엔드 없이 프런트만

데이터베이스도 열쇠도 필요 없다. 화면의 생김새와 이미 구워져 있는 포트폴리오
적재물만 본다.

```sh
cd rateslab
pnpm install
NEXT_PUBLIC_API_BASE= pnpm build
pnpm start
```

`NEXT_PUBLIC_API_BASE` 를 **빈 값으로 명시**하는 것이 요점이다. 아예 빼면
프로덕션 빌드가 일부러 죽는다. 조용히 `localhost` 로 떨어져 아무도 모르게
개발용 주소가 공개 번들에 실린 사고가 한 번 있었고, 그 뒤로 시끄럽게 죽도록
바꿨다.

디자인만 보고 싶으면 `rateslab/design/mockup/` 의 `*.dc.html` 을 브라우저로
그냥 열면 된다. 아무것도 설치하지 않는다. 글꼴만 구글 폰트에서 받아 오고,
못 받아 와도 내용은 다 보인다.

### 전체

백엔드까지 띄우려면 MySQL 과 한국은행 ECOS 열쇠가 필요하다. 이 리포에는
값이 없다. 이름만 적는다.

- `BW_MYSQL_HOST` `BW_MYSQL_PORT` `BW_MYSQL_USER` `BW_MYSQL_PASSWORD` `BW_MYSQL_DB`
- `ECOS_API_KEY`
- `NEXT_PUBLIC_API_BASE`
- `SAURON_ALLOWED_ORIGINS`

이름과 각각이 없을 때 무슨 일이 생기는지는 `rateslab/.env.example` 에 줄마다
적혀 있다. 띄우는 명령과 관문 돌리는 순서는 `rateslab/README.md` 에 있다.

## 문서가 어디 있나

- `rateslab/README.md` 실행, 환경변수, 관문, 배포에서 조심할 것
- `rateslab/PRODUCT.md` 누구를 위한 화면인지
- `rateslab/DATA.md` `rateslab/BACKEND.md` `rateslab/API.md` 어떤 표에서 무엇이 오는지
- `rateslab/DECISIONS.md` `rateslab/CANON-screen-and-rules.md` 화면이 지키는 규약
- `rateslab/HANDOFF*.md` `rateslab/REPORT*.md` `rateslab/LANE-*.md` 날짜별 작업 기록.
  무엇을 재서 무엇을 골랐는지가 여기 있다
- `rateslab/docs/` 레인별 상태 문서와 리서치 기록

## 일부러 빼고 올린 것

공개 리포라서 두 가지를 뺐다.

- **데이터.** 벤더 단말에서 손으로 뽑은 엑셀, MySQL 에서 뜬 시장 시계열,
  데스크의 포지션과 손익 적재물, 그리고 그것들로 만든 연구용 CSV 를 다 뺐다.
  남긴 것은 한국은행 ECOS 와 FRED 공개 API 를 받아 둔 캐시
  (`rateslab/backend/data/raw/`) 와, 이미 공개된 화면 번들에 들어 있던
  포트폴리오 적재물뿐이다. 그래서 백엔드 시험 일부와 데이터를 읽는 스크립트는
  이 리포만으로는 돌지 않는다.
- **자격증명과 내부 주소.** 열쇠, 비밀번호, 사내 호스트 이름, 개인 PC 경로를
  뺐거나 `<mysql-host>` `<machine>.<tailnet>.ts.net` `<repo-root>` 같은
  표시자로 바꿨다. 문서에 남은 `infomax.*` `infomax_API.*` `Mirae_DB_통합.*`
  같은 이름은 데이터베이스 스키마와 표 이름이고, 코드가 그 이름으로 질의하기
  때문에 남겼다. 접속 주소가 없으므로 이름만으로는 아무 데도 닿지 않는다.
