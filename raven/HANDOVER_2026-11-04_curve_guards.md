# 인계 — 커브 섹션 가드·플랜트·폭 실측 (2026-11-04, 늦은 판)

앞 인계문(`HANDOVER_2026-11-04_brief_curve.md`)은 **「커밋 대기」로 끝나 있고 그건 낡았다**
([OWNER 2026-11-04] 「Commit, then start the curve section」). 이 문서가 그 뒤를 잇는다.

## 0. 한 줄

커브 섹션 다섯 탭은 서 있고, 이번 판에서 한 일은 **「초록이 무엇을 뜻하나」를 세운 것**이다.
가드 28 · 전체 시험 **979 초록** · 플랜트 **10/10** · 네 폭 실측 **20/20**.

---

## 1. ★★★ 이번 판에서 제일 값진 셋

### ① 정규식 가드가 **참인 둘을 붉혔는데 「49/50 초록」과 양립했다**

「계열색을 글자색으로 쓰지 않는다」가드가 `/color:\s*seriesColor\(/` 한 줄이었다.
ECharts 의 `itemStyle.color` · `lineStyle.color` 와 열쇠 자료 `{ name, color }` 를 전부
CSS 글자색으로 **오탐**했다(`ChangeChart` · `DivergingStack`). 그 셋은 띠·선·점이라 규약대로다.

⇒ **검사는 「그 글자가 있나」가 아니라 «사용의 모양»을 집어야 한다.** 고친 모양:

```ts
const TEXT_SLOT =
  /(?:style=\{\{|(?:textStyle|axisLabel|nameTextStyle|label)\s*:\s*\{)[^}]*?(?<![\w-])color:\s*(?:series|sector)Color\(/
```

그리고 **가드 자신이 「잡을 수 있나」를 같이 잰다** — 합성 조각 일곱(글자색 넷 · 띠·선·점 셋)을
`TEXT_SLOT` 에 먹여 넷은 잡히고 셋은 침묵하는 것을 못 박았다(`guards/curve-section.test.ts`).

### ② 플랜트가 **진짜 구멍 하나**를 찾았다 (9/10 → 고치고 10/10)

묵은 칩 가드가 `/lastAt/` 가 **파일 어디에든** 있으면 초록이었다. `lastAt` 은 꼭지 이름과
`title` 에도 있어서, 몸통의 `{lastAt}` 을 `{'stale'}` 로 바꿔도 **가드가 조용했다.**
⇒ 「이름이 있나」에서 **「몸통이 그것을 찍나」**로 옮겼다(`>{lastAt}<` + 「stale」글자 금지).

### ③ 플랜트 하네스가 **숙주의 줄끝을 조용히 갈아치웠다**

`read_text`/`write_text` 는 줄끝을 번역한다(읽을 때 CRLF→LF · 쓸 때 LF→`os.linesep`).
그래서 되돌린 숙주 아홉이 **LF→CRLF** 로 변했다. 더 나쁜 것은 되돌리기 점검이
`read_text` 로 **번역한 뒤** 비교해서 **통과했다**는 것이다.
⇒ `read_bytes`/`write_bytes` 로 고쳤다. 이 리포는 `.gitattributes` 가 다시 눕혀서 커밋은
무사했지만, 그게 없는 리포에서는 커밋 하나가 **파일 전체 줄 수만큼** 바뀐다.

---

## 2. 돌리는 법

```
cd apps/web
npx vitest run                              # 979개 · 42파일
python guards/plant.py                      # 전수 93펄 (★ 펄마다 전진 vitest ⇒ 한 시간 넘는다)
python guards/plant.py --only 커브:          # ★ 새로 넣은 거르개 — 이번 판의 열만 (약 10분)
python measure/curve_widths.py              # 1920·1440·1200·375 × 다섯 탭 (dev :3177 필요)
python measure/curve_widths.py --w 1200
```

`--only` 를 넣은 까닭: 전수가 한 시간이면 **새 가드를 지은 사람이 아예 안 돌린다.**
기본값은 그대로 전수라 CI 가 보는 수는 줄지 않는다.

⚠ `pnpm measure` 는 **깨져 있다** — `package.json` 이 `node measure/measure.mjs` 를 부르는데
그 파일이 없다(CLAUDE.md 「끝내기 전: pnpm test · pnpm measure」가 그래서 반쪽이다).
남은 것은 `measure/shot.py`(토큰 견본 대비)와 새 `measure/curve_widths.py` 둘이다.
**이번 판에서 안 고쳤다** — 꼭지를 어디로 겨눌지는 그 레인의 결정이다.

---

## 3. 실측 — 네 폭 × 다섯 탭 = 20/20

표는 `CURVE_SECTION_DIAG.md` §6.2 에 있다(수를 두 자리에 안 적는다).
**1200 을 더해서 알게 된 것 하나:**

- 앞 판은 「375 에서만 끝 배지가 겹친다」라고 적었는데 **틀렸다.** 접히는 순간부터 겹친다
  (문턱 1279px ⇒ **1200 에서 이미** 금리 1 · 스프레드 1 · 크레딧 3).
- 원인은 폭이 아니라 **접힘**이다. 접히면 그림이 낮아지고, 밀어내기 틈이 `14px/176px ≈ 8%`
  라서 낮아진 그림에서 8% 가 14px 에 못 미친다.
- ⇒ 고칠 자리는 「좁은 화면」이 아니라 **밀어내기를 픽셀로 재는 것**. 그러려면 그림이
  클라이언트에서 제 높이를 알아야 한다 — **다음 판.**
- 「바닥」의 **수**(앞 판의 `1068`·`888`)는 창 **높이**에 딸린 수다 — 폭과 무관하다.
  그래서 수를 안 적고 「같음」만 적는다.

---

## 4. ECharts 는 **새로 들인 게 아니다** (물어볼 것 같아 미리 재 뒀다)

```
git log -S'"echarts"' -- apps/web/package.json
→ 7e3079e 2026-11-04 Argus — 원화 FICC 데스크 한 사이트로 (첫 커밋)
```

`echarts ^6.1.0` 은 **첫 커밋부터** 있다. 이 가지가 더한 차트 라이브러리는 **없다.**
`package.json` 은 이 가지에서 한 줄도 안 바뀌었다. 역할 분담은 이렇게 서 있다:

| | |
|---|---|
| `FitChart` (SVG · viewBox 0 0 100 100) | 커브 섹션의 PlotBox — [OWNER] 「Reuse FitChart as the PlotBox implementation」 |
| ECharts | 그 **밖**의 화면들(`TimeSeries` · `CurveChart` · `DivergingStack` · `Scatter` · 홈) · 렌더러는 **SVG 로 못박혀 있다**(`charts/render.ts` · 플랜트가 지킨다) |

---

## 5. 같이 고친 것 — **글이 코드보다 낡아 반대로 말하고 있었다**

[OWNER 2026-11-04] 「one code-to-label map used everywhere, **including the brief
scoreboard**: KDB shows 특은채, not 「산금채 AAA」」. 코드는 그렇게 모였는데(`sectorLabel()`)
글 둘이 아직 반대로 적혀 있었다:

- `CLAUDE.md` 커브 섹션 꼬리 — 「둘을 맞출지는 오너 결정이라 **안 맞췄다**」
- `lib/briefRows.ts` 머리말 — 「화면 글자는 **「산금채 AAA」** 다」

둘 다 고쳤다. **글이 코드보다 낡으면 다음 사람이 글을 믿고 되돌린다.**

---

## 6. 남은 것

| | |
|---|---|
| ⬜ **끝 배지 밀어내기를 픽셀로** | 접힌 폭(≤1279)에서 겹침 다섯. 그림이 제 높이를 알아야 한다 |
| ⬜ `pnpm measure` 꼭지 | `measure/measure.mjs` 가 없다 — `shot.py`·`curve_widths.py` 로 겨눌지 결정 |
| ⬜ 명세 시험 열다섯 | 앞 인계문의 숙제. 이번 판의 28개는 **소스·토큰·배치** 쪽이고 명세 조항별 대사는 아직 |
| ⬜ 「변동성」 탭 σ20·σ250 원천 | 아직 못 찾았다(앞 인계문 §5) |
| 🟡 biome | 리포 전체가 빨갛지만 **거의 다 `.next` 빌드 산출물**이다(158k 중). 새 파일의 서식·import 정렬은 **옆 파일들과 같은 상태**로 뒀다 — 이 가지에서 서식을 돌리면 진짜 변경이 묻힌다 |

---

## 7. 안 한 것 · 안 건드린 것

- **푸시 안 했다** (오너가 커밋만 풀었다). 가지는 `ui/curve-section`.
- `:3177` dev 서버 살아 있다.
- `apps/api/legacy/` · `02_apps/kbond` · `02_apps/imx-brief` 손대지 않았다.
- 서식 일괄 정리(biome --write) 안 돌렸다 — §6 의 🟡 참조.
