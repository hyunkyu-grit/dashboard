# REVIEW_BRIEF — 2026-11-05 세션

바깥 세션이 **리포 원격 없이** 리뷰할 수 있도록 적는다. `/ultrareview` 가 실패하는 까닭은
이 리포에 **원격이 없어 비교할 바탕이 없기** 때문이고, 오너 지시로 **원격을 만들지 않는다**.

- 브랜치: **`ui/interface-foundation`** (원격 없음 · `main` 아님)
- 세션 커밋 여섯: `ae0e213` → `1a1d4e9`
- 끝 상태: 시험 **1,043 초록** · `tsc` **0** · `pnpm verify` **초록(허용 0건)** ·
  심은 결함 **124/124**

---

## 1. 커밋 여섯 — 무엇을 했나

| 커밋 | 한 줄 | 꼭 볼 것 |
|---|---|---|
| `ae0e213` | 토큰 램프 새로(세로 40/36/32/32/30/26 · 반지름 2/4 · 글자 20/15/14/12/11/8) | `pnpm verify` 가 **이 리포에서 처음 초록**이 됐다. 07·08 은 **첫 커밋 `7e3079e` 부터** 빨갰다(앞 인계문의 「`ea101d4` 부터」는 **틀렸다**) |
| `80faf66` | 부품 넷(Unit·Num·Delta·Tint) + 글자 가드 규칙 넷 + ratchet 펄 | 펄 둘이 **플랜트 오류**였다(가드 구멍 아님) — 머리말에 적음 |
| `52f6dfd` | 커브 탭 수직 조각 | 수 **831개가 글자까지 같다**(커브 다섯 화면). 레지스트리에 **20/30/50년이 없던** 구멍을 찾음 |
| `610c74d` | `biome.jsonc` **설정만**(소스 0줄) | 조판기 **꺼짐**. ⛔ 리포 전체 `--write` 금지 |
| `3905e7c` | 기준선을 덤프+코드에 묶음 · 적용범위 검사 · 변화모양 ratchet · 「0은 통과 아님」 | rc 를 **셋으로** 가른다: 0 깨끗 / 1 결함 / **2 못 돌림** |
| `1a1d4e9` | 펄 전수 **13분36초 → 4분53초**(판정 동일) · 한글 단위 역할 분리 | 빠른 길 ≡ 느린 길을 `diff` 로 증명 |

---

## 2. 검사와 금지 — **무엇을 잡는다고 주장하나**

### 게이트(`pnpm verify` = `tools/gate.py`) — 커밋 전 통과해야 한다

| 검사 | 주장 | 심은 결함 |
|---|---|---|
| `check_eol.py` | 리포의 줄끝이 LF. 플랜트 숙주와 `lib/*.json` 은 **딱딱한 실패** | — (훑을 파일 0 이면 rc 2) |
| `check_registry_invariants.py` | 레지스트리 자체의 불변식(갈래·소수·원천 정밀도·소수 ≤ 원천 정밀도) | `tools/prove_registry_invariants.py` 10/10 |
| `check_registry_parity.py` | TS 로더와 **파이썬 로더가 같은 답** | `tools/prove_registry_parity.py` 3/3 |
| `check_registry_coverage.py` | **화면이 부르는 계열 id 가 레지스트리에 다 있다**(35화면) | `tools/prove_baseline_and_coverage.py` 3/3 |
| `contrast_grid.py` | 좋/나쁨 색이 **살아 있는 팔레트**에서 4.5:1 | `tools/prove_contrast_grid.py` 3/3 |
| `verify_plan.py` | 이 리포가 책임지는 사실 15가지(램프·반지름·설계문서 가리킴 등) | 내부 플랜트 + `tools/prove_gate.py` 5/5 |

### vitest 가드 27파일 — 중요한 것만

| 가드 | 주장 |
|---|---|
| `guards/prim.test.ts` | 부품 넷이 **꼭지를 없앤다**: 소수는 레지스트리 · `good` 은 `direction` · 틴트 기본 꺼짐 · 8px 은 선언된 단위만 |
| `guards/calc-import.test.ts` | 화면·부품이 **셈 모듈을 직접 import 안 한다**. 입구 넷(`data`·`registry`·`format`·`ia`)만 |
| `guards/delta-shape.test.ts` | 변화 모양이 **둘**인 동안 옛 `<DeltaCell>` 이 **안 는다** |
| `guards/plain-delta.test.ts` | 목록 표는 민무늬 · **행렬만** 틴트 · 꼬리(단위)를 짓는 곳은 **한 곳** |
| `guards/curve-section.test.ts` | 커브 섹션의 토큰·색·계열 칸 |
| `guards/no-ellipsis.test.ts` | **말줄임 금지**(`truncate`·`line-clamp`·`text-overflow`·`.slice()+'…'`) |

### 린트 금지

- **셈 import 금지** — `guards/calc-import.test.ts` (아래 ratchet)
- **화살표 글리프 금지** [OWNER C3] — `guards/missing-glyph.test.ts` ·
  `tools/check_font.py` MUST · `lib/format.ts::directionGlyph` (아직 **안 지움**, 아래 ratchet)
- **biome** — `biome.jsonc`, 조판기 꺼짐. 오류 0 · 경고 36. C3 금지는 **여기 안 온다**
  (설정이 금지어를 글자로 들면 「규칙을 적은 글이 위반으로 잡히는」 이 리포의 되풀이 사고가 난다)

---

## 3. Ratchet·허용목록 **넷** — 만료 조건

| # | 파일 | 지금 | 규칙 | **언제 없어지나** |
|---|---|---|---|---|
| 1 | `tools/gate_allowlist.json` | **허용 0건** | 게이트의 알려진 빨강. 항목마다 `reason`+`expires` | 이미 비었다. 다시 채우려면 만료 마일스톤을 **같이** 적어야 한다 |
| 2 | `apps/web/guards/calc-import-allowance.json` | **77파일 / 109칸** | ① 한도 초과 ② 목록에 없는 파일은 0 ③ 줄면 내린다 ④ 끝나면 빈다 | `milestones.screen-migration` 이 참이 되는 날. **비면 파일을 지운다** ⇒ 금지가 절대 |
| 3 | `apps/web/guards/delta-shape-allowance.json` | **32파일 / 133칸** | 위와 **같은 네 규칙** | `milestones.delta-unified`. 넷(`format::directionGlyph`·`check_font.py` MUST·`missing-glyph.test.ts`·펄 하나)을 **같이** 고치는 날 |
| 4 | `docs/RULE_CHANGES.md` 「아직 안 바꾼 것」 표 | 다섯 줄 | 레지스트리가 이미 다르게 정해 둔 값. 바꾸는 날 **먼저** 적는다 | 각 줄이 이주하는 날 |

⚠ 2·3 은 **수가 내려가기만** 한다. 올라가면 빨강이고, 0 이 된 파일이 목록에 남아도 빨강이다.

---

## 4. 리뷰어가 **의심해 주면 좋을 자리**

1. **글자 자의 수는 아직 기준선이 아니다.** 한 줄로 두 번 돌려도 105칸 중 **6칸**이
   다르다(`today/home` 76/85/81 → 49/49/48 — 시계 화면). 라이브 입력(시계·feed)을
   고정하기 전까지 이 수를 「기준」이라 부르면 안 된다. **남은 일감이다.**
2. **수 기준선을 다시 떠야 한다.** `diag/numbers_base.json` 에 **코드 꼬리표가 없다**
   (꼬리표를 넣은 커밋보다 먼저 떴다). `prove_baseline_and_coverage.py` 가 그걸
   「MISS — 먼저 다시 떠라」로 말한다. 그래서 ①의 펄 셋 중 셋이 아직 **미증명**이다.
3. **변화 모양이 둘이다.** `prim/Delta`(부호+칠, C3) ↔ `DeltaCell`(무부호+글리프).
   둘 다 제 시험이 초록이라 **조용히 영구화될 수 있다** — ratchet 3이 그걸 막는 중이다.
4. **`codeId` 의 대가.** 토큰·부품·서식기·레지스트리·글자자 **11파일** 중 하나라도
   바뀌면 수 대사가 rc 2 로 거부한다 ⇒ 패리티 주장의 범위가 **「마지막으로 다시 뜬
   뒤로」**다. 이게 너무 센 설정인지 바깥 눈으로 봐 주면 좋겠다.
5. **커버리지 검사의 범위가 좁다.** 「부른다」를 두 모양(입구 함수에 넘긴 글자 ·
   `…_TO_ID` 표의 값)으로만 센다. 변수로 넘기는 자리는 **안 잡힌다** — 넓히면 거짓
   양성이 나고, 좁히면 구멍이 남는다. 지금은 좁은 쪽을 골랐다.
6. **내 가드가 제 설명문에 걸린 적이 두 번 있다**(이번 세션). 새 가드를 볼 때
   「글자를 찾나, 쓰임의 모양을 찾나」를 먼저 보면 같은 종류를 또 찾을 수 있다.

---

## 5. 돌려 보는 법

```bash
pnpm test                       # vitest 1,043
pnpm verify                     # 게이트 6검사 (= python tools/gate.py)
python apps/web/guards/plant.py # 심은 결함 124 — 4분 53초
python apps/web/guards/plant.py --full   # 느린 길(13분 36초) — 판정이 같아야 한다
python tools/prove_baseline_and_coverage.py
python apps/web/measure/text_guard.py    # ⚠ dev 서버(:3177) 필요 · 5분 · 위 ①을 보라
```

⚠ **예약 덤프**(`Argus-dump-{morning,evening,sql}`)가 세션 중에 돌면 기준선이 죽는다.
스냅샷을 뜰 세션은 `schtasks /Change /TN <셋> /DISABLE` 로 끄고 끝에 `/ENABLE` 하며,
**명령과 시각을 인계문에 적는다**. 이번 세션: 13:48:52 끔 → 13:56:56 켬 ·
14:08:18 다시 끔 → **15:43:26 켬**. 셋 다 「준비」로 확인했다.
