# Astryx 로 안 되는 것 — 원장

규칙(브리프): Astryx 가 진짜로 못 주는 것이면 **조용히 우회하지 않는다** —
`astryx gap-report` 를 **마른 실행**(제출하지 않는다)으로 돌리고 여기 적는다.

> ⚠ 이 원장은 `docs/GAPS.md`(제품의 「못 그리는 것」)와 **다른 파일**이다.
> 저쪽은 **자료**가 없는 것이고 이쪽은 **Astryx**가 없는 것이다.

---

## G1 · 그림이 전부 없다 — **마른 실행 돌렸다**

| | |
|---|---|
| 분류 | `missing_component` |
| 실측 | `@astryxdesign/charts`·`@astryxdesign/vega` 의 `latest` 가 **`0.0.0-bootstrap.0`** 이고 실물은 `canary` 뿐 |
| 필요한 것 | 캔들 · **로그 만기축** 커브 · 조밀 장중 계열(>5k점) · 열지도 행렬 · 발산 스택 |
| Astryx 자신의 답 | 공식 `dashboard` 템플릿이 **`recharts@^3.10.1` 에 의존한다** — 디자인 시스템이 제 가장 조밀한 면에서 밖으로 나간다 |
| 우리가 하는 것 | 브리프대로 — **Recharts**(툴팁·범례를 Astryx `Card`/`HStack`/`Icon`/`Text` 로 짓고 색은 `--color-data-*`) · 조밀 계열만 **lightweight-charts**(`useTheme().token()` 로 색, `mode` 바뀌면 다시 입힌다) · 열지도는 **Astryx `Table`**(`dashboard-cohort-funnel` 의 본) |
| 제출 | ⛔ **안 했다.** `status: consent_required · filedCount: 0` (`--confirm-public` 없이 돌렸다) |

명령(그대로 다시 돌릴 수 있다):

```
pnpm exec astryx gap-report "Charts" --category missing_component --reason "..." --additional-context "..."
```

---

## G2 · 금융 전용 부품 다섯 — 아직 **원장만**

감사 게이트 5번이 센 것 중 Astryx 에 대응물이 없는 것. **2단계에서 그 자리에 닿을 때**
하나씩 「템플릿·블록·프롭으로 되나」를 먼저 묻고, 안 되면 마른 실행을 돌려 여기 적는다.

| | 무엇 | 지금 자리 | 먼저 볼 Astryx 것 |
|---|---|---|---|
| G2a | **국기**(나라 다섯 · 유로존은 EU 기) | `components/Flag.tsx` | `Avatar`(이미지 폴백 사슬) · `Badge` |
| G2b | **열 행렬**(섹터×테너 농도 틴트) | 커브 세 화면의 `div` 격자 | `Table` + 칸 배경 — `dashboard-cohort-funnel` 이 정확히 그 본 |
| G2c | **분포 안 자리 막대**(`PctBar`) | `components/PctBar.tsx` | `Meter`/`Progress` 계열 — `astryx search` 로 먼저 센다 |
| G2d | **순위 알약**(코이핀 Performance Rankings) | `components/charts/RankPills` | Recharts 막대 + `Badge` |
| G2e | **커브 로그 가로축** | `components/charts/curveAxis.ts::logPos` | Recharts `XAxis scale` — **우리 자가 이미 값을 낸다**(그 함수는 남는다) |

---

## G3 · `table-filter` 템플릿이 **StyleX 컴파일러**를 요구한다 — ⬜ 확인 필요

`astryx build "…calendar…"` 의 출력:

> “This template uses StyleX. Your project needs a StyleX compiler plugin —
> see `pnpm exec astryx docs styling-overview` for setup steps.”

⚠ 감사 게이트 2번은 「배포 패키지는 **미리 컴파일돼** 와서 StyleX 설정이 필요 없다」였고
그것은 **부품을 쓰는 데** 참이다. **템플릿 소스를 받아 오는 것**은 다를 수 있다.

- 이 템플릿을 집는 화면 **다섯**: `scan/rv`·`scan/rv?v=carry`·`scan/ta?v=ta`·`cal/events`·`news/archive`
- ⇒ **그 탭을 옮히기 전에** ① `docs styling-overview` 를 읽고 ② 플러그인이 정말 필요한지 재고
  ③ 필요하면 `@astryxdesign/build/next` 를 Next 설정에 넣는 것이 **오너 결정인지** 판단한다.
- 필요 없다면 그냥 쓴다. 필요하고 못 넣는다면 **다른 템플릿**(`table-page` + 거르개 블록)으로 간다.

---

## G4 · `@heroicons/react` — 템플릿의 외부 의존

`table-grouped`·`dashboard` 가 `@heroicons/react@^2.2.0` 을 요구한다. 이 리포는 아이콘이
`lucide-react` 다. **아이콘 라이브러리를 둘로 늘리지 않는다**(라이브러리 둘 고정 규율과 같은 줄)
⇒ 템플릿을 받은 뒤 **아이콘만 `lucide-react` 로 갈아 끼운다**. 그것은 Astryx 의 결함이 아니라
**우리 선택**이므로 마른 실행을 돌리지 않는다. 바꾼 자리는 `CUSTOM_CSS.md` 가 아니라
여기 한 줄로 센다.

| 받은 템플릿 | 갈아 끼운 아이콘 수 |
|---|---|
| *(아직 없다)* | — |

---

## G5 · `Table` 머리 칸이 **안 접히고 늘 말줄임**이다 — ⚠ 실제로 물렸다

| | |
|---|---|
| 분류 | `missing_variant` (머리 칸에 줄바꿈 선택지가 없다) |
| 문서 | `astryx component Table` → 「Header cells always truncate.」 `textOverflow` 는 **몸통 전용**이다 |
| 왜 문제인가 | 이 리포는 **말줄임이 금지**다(캐논 · `guards/no-ellipsis`). 긴 지표 이름(`1년 범위 위치 %`)이 **잘리면 그 이름이 거짓이 된다** |
| 실측 | `curve/rates` 에서 머리 글자가 **100px** 를 요구하는데 칸이 96px → 잘렸다. 옛 판은 **두 줄로 접어** 9ch 안에 세웠다 |
| 우리가 한 것 | ① 머리를 `Text type="supporting"` 으로 작게 ② 폭을 **재서** 박기 ③ 그래도 모자라 판 비율을 한 번 넓혔다(`COMPOSITION_CHANGES.md` C1) |
| 바라는 것 | `TableColumn` 에 `headerWrap`(또는 머리에도 듣는 `textOverflow="wrap"`). 조밀한 자료 표에서 **두 줄 머리**는 흔한 모양이다 |

### ✅ 두 번 물렸다 — **마른 실행을 돌렸다**(2026-11-16)

| | |
|---|---|
| 두 번째 | `curve/credit` — 값 열 **여덟**이 한 줄 머리로 **856px** 를 요구하는데 판은 542px. 최소 폭으로 줄여도 **828px** 다 |
| 옛 판은 어떻게 맞췄나 | 머리를 **두 줄로 접고** 11px 로 썼다. 대신 **이름 열이 폭 0 으로 눌려** 「이름」 글자가 화면에서 사라졌다 — 맞춘 것이 아니라 **다른 데를 깬 것**이다 |
| 이 화면의 답 | **6/6 보기에서는 패널 안쪽이 가로로 구른다**(상자 안 스크롤은 2026-11-03 결정으로 허용). `열 3/6` 토글이 **410px** 라 좁은 자리는 그쪽이 답이다. 판 비율을 830px 로 넓히면 오른쪽(커브 그림 + 순위 세 열)이 무너진다 |
| 제출 | ⛔ **안 했다.** `status: consent_required · filedCount: 0` |

```
pnpm exec astryx gap-report "Table" --category missing_variant --reason "TableColumn header cells always truncate and cannot wrap …"
```
