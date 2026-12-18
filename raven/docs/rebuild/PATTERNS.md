# 통한 본 — 첫 화면(`curve/rates`)에서 세우고 **나머지 56에 그대로 쓴다**

[OWNER 2026-11-16] 「record what worked in `docs/rebuild/PATTERNS.md`, and reuse it on every
screen so all 57 look like one system.」

> 새 화면을 옮길 때 **이 문서를 먼저 읽는다.** 여기 있는 본을 벗어나려면
> `DECISIONS.md` 에 한 줄로 까닭을 적는다.

---

## 0. 공유 부품 — 지금 넷뿐

| 자리 | 무엇 | 언제 쓰나 |
|---|---|---|
| `src/ui/shell/Panel.tsx` | Astryx `Card` + 머리(제목 · ⓘ · 출처 · 조작부) + 구르는 몸통 | **모든 패널** |
| `src/ui/data/DenseTable.tsx` | `Table` + `useTableGroupedRows` + 줄마다 체크칸 | 묶음 있는 목록(커브 네 탭·탐색·수급) |
| `src/ui/data/HeatTable.tsx` | `Table` + 칸 틴트 + 색 토글 셋 | 행렬(금리·스프레드·크레딧·전이) |
| `src/ui/chart/SeriesChart.tsx` | lightweight-charts + Astryx 범례 | **시간축 그림 전부** |
| `src/ui/finance/{semantics,formatters}.ts` | 좋/나쁨 토큰 · 서식기 **재수출** | 어디서나 |
| `src/ui/chart/constants.ts` | 높이·여백·축 폭 | 그림 어디서나 |

⛔ **다섯째 부품을 만들기 전에 묻는다**: 이 화면이 넷 중 무엇인가. 넷 다 아니면
`DECISIONS.md` 에 **왜 아닌지** 적고 만든다(캐논 「원시형 넷」과 같은 규율).

---

## 1. 패널 — `Panel` 하나로 감싼다

```tsx
<Panel title="금리" source={`기준 ${asof} · %`} info={LONG_DEF} actions={<HStack …/>} fill>
  …
</Panel>
```

★★★ **`className="sr-panel"` 을 뗴지 마라.** 값 명세와 글자 자가 패널을 그 글자로 집는다.
`globals.css` 에 `.sr-panel` 규칙이 **0줄**이라 Astryx 와 안 싸운다. 떼면 옮긴 화면의
패널이 명세에서 **통째로 사라져** 축 A 위반으로 찍힌다(실측: 패널 셋이 한 번에 사라졌다).
나머지 손잡이는 `data-panel-head|info|source|badge` — Astryx 가 rest props 를 흘린다.

- 머리는 **제목 하나 + 오른쪽 끝 한 줄**. 상태(「일부」·「SOON」)는 지우지 말고 `badge` 로.
- ⓘ 는 **글자 `i`** 다(옛 판과 같은 글자 — 안 맞추면 패리티에 예외가 하나 는다).
- 몸통은 `VStack` 이고 `isScrollable` 이다 ⇒ 자식에 `flex:1` 을 줄 수 있다(그림이 쓴다).

## 2. 표 — `div` 격자를 **쓰지 않는다**

옛 판은 `.cv-row` 한 격자에 `div` 를 올렸고, 그래서 머리·몸통·묶음 머리가 **각자** 격자를
다시 선언했다. `Table` 은 그 셋을 **열 정의 한 곳**에서 낸다.

```tsx
const columns: TableColumn<Row>[] = [
  { key: 'pick',  header: '',  width: pixel(36), renderCell: … },
  { key: 'label', header: '이름', width: proportional(1, { minWidth: 104 }), renderCell: … },
  …
]
<Table data={grouped.data} columns={columns} idKey={grouped.idKey}
       density="compact" dividers="rows" plugins={{ grouped: grouped.plugin }} />
```

- 묶음 머리는 `useTableGroupedRows` 가 그린다(접기 그림쇠 + 이름 + 수).
  「전부 켜기」는 `renderGroupHeader` 안의 `CheckboxInput` 이다.
- ⛔ `useTableSelection` 을 **안 쓴다** — 그 훅은 머리에 「전부 고르기」를 **반드시** 세우는데
  이 제품의 상한이 **여덟**이라 전부 고르기가 성립하지 않는다(17줄 중 8).
- ⛔ `maxLines` · `textOverflow="truncate"` 를 **쓰지 않는다**(말줄임 금지).
- 수 칸은 `<Text hasTabularNumbers>` · 못 잰 칸은 `-` 에 `color="secondary"`.

### ★ 열 폭은 **재서** 적는다 (추측 금지)

Astryx 머리 칸은 **안 접히고** 말줄임이 늘 켜져 있다(`KNOWN_ISSUES.md` K3).
⇒ 좁히면 글자가 잘리고, 잘림은 말줄임과 같은 등급의 결함이다.

재는 법 — 브라우저에서 머리 글자의 실제 폭을 캔버스로 재고 칸 여백을 더한다:

```js
const cs = getComputedStyle(th); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
need = Math.ceil(cv.measureText(th.textContent).width) + padding
```

그리고 **고친 뒤 반드시** `th.scrollWidth > th.clientWidth` 가 **0건**인지 센다.
`curve/rates` 에서 쓴 값: `수준 % 56 · Δ 1D bp 60 · % 52 · 1년 범위 위치 % 100 ·
3M C+R bp 78 · C+R/σ 56` (머리는 `Text type="supporting"`).

## 3. 행렬 — `HeatTable`

- 틴트 셈(`quartileCuts`·`quartileStep`·`stepTint`)은 **옛 `components/curve/heat.ts` 를 그대로** 쓴다.
  그 함수들이 **토큰 이름을 프롭으로 받으므로** 색만 Astryx 쪽으로 갈아 끼우면 된다.
  좋 `--color-success` · 나쁨 `--color-error` · 자리 램프 `--color-data-blue-3`.
- `dividers="grid"` · 못 잰 칸은 `-` 에 **틴트 없음** · 단위는 **첫 줄 끝에만** · 범례 없음.

## 4. 그림 — 시간축은 **lightweight-charts**, 둘레는 Astryx

[OWNER 2026-11-16] 「lightweight-charts remains the chart engine for every time-series chart …
Legends, headers and tooltips around the canvas are Astryx components.」

- 색은 `useTheme().token(seriesToken(i))` — **캔버스는 CSS 변수를 못 읽는다**.
  effect 의존성에 `mode` 를 둬서 모드가 바뀌면 다시 입힌다.
- 공유 상수는 `src/ui/chart/constants.ts` 하나(`CHART_H` · `AXIS_MARGINS` · `RIGHT_OFFSET` ·
  `Y_AXIS_W` · `AXIS_FONT` · `LINE_TYPE_SIMPLE`). **직선 · 애니메이션 없음.**
- 2026-11-03 에 LWC 를 한 번 뺀 까닭 넷(축 꼬리 단위 · 한국어 로캘 축 · 끝 라벨 잘림 ·
  안 보이는 격자)은 **설정을 그대로 옮겨** 풀어 둔다 — 안 옮기면 같은 자리에서 또 진다.
- ★★★ **끝 값은 범례가 «글자로» 적는다.** 캔버스에 그린 글자는 DOM 에 안 남아
  값 명세가 못 본다 — 옛 판이 HTML 로 얹던 끝 값이 **그냥 사라지면** 축 A 위반처럼 찍힌다.
- 그림 상자는 **여기만 날 `div`** 다(`role="img"` + `aria-label`). LWC 가 그 원소를
  제 것으로 삼고, 그 이름표가 **값 명세의 그림 손잡이**다.
- ⛔ Recharts 는 **시간축이 아닌 그림**만(테너 단면 커브 · 순위 막대 · 범주). 자리는
  `src/ui/chart/nontime/`.

## 5. 조작부 — `SegmentedControl`

기간·보기·색 토글은 전부 `SegmentedControl` + `SegmentedControlItem` 이다.
**크기를 지정하지 않는다**(Astryx 기본). `size="sm"` 은 높이 20px 라 알약이 거의 안 보였다.

## 6. 한국어 — `InternationalizationProvider` 를 뿌리에 한 번

안 감싸면 부품이 **영어를 내보낸다**(실측: 묶음 접기 단추가 `Collapse group 국고`).
`app/layout.tsx` 에서 `locale="ko-KR"` + `@astryxdesign/core/locales/ko-KR.json`.

## 7. 재는 순서 — 화면마다 **그대로**

```
python apps/web/measure/ab.py --tab <탭|화면>      # 전·후를 같은 서버·같은 자로
python apps/web/scripts/prod_preview.py --build    # 눈으로 볼 때
ARGUS_URL=http://127.0.0.1:3178 python apps/web/measure/shots.py \
    --tag after --only <화면> --w 1440 --out docs/rebuild/shots/<화면>
```

- **`:3177` 은 안 쓴다**(`KNOWN_ISSUES.md` K1) · **안 건드린다**(오너 상시 법).
- 차이가 나오면 **글로 설명하고 `docs/rebuild/parity-allowance.json` 에 등록**한다.
  등록 안 된 차이는 실패다.
- 표현만 바뀐 것(`cells`·`leaves`·`controlshape`)은 **판정하지 않는다** — `div` → `Table`
  이 바로 그 이동이기 때문이다. 판정은 `text`·`controls`·`charts` 가 한다.

---

## 8. 자리잡기 — **성김은 디자인이 아니라 배치다** [OWNER 2026-11-18]

[OWNER] 「화면이 성겨 보이는 건 내용을 Astryx 템플릿에 **느슨하게 얹어서**다 — 좁은 표
하나를 전폭 카드에 늘여 놓고 밀도는 기본값인 자리. **디자인 체계가 아니라 얹는 법을 고친다.**」

실측(2026-11-18 · `tools/check_density.py` · 카드 487 · 1920·1440 둘):
**틈>48px 356 · 빈자리>45% 377.** 가장 나쁜 열다섯이 전부 **3~7열 표를 1,872px 카드에
늘인 것**이고 이웃 칸 사이가 **1,176~1,728px** 벌어져 있었다.

### 규칙 넷

1. **표는 `density="compact"`** — 자료 표는 예외 없다.
2. **열 폭은 내용에 맞춘다.** 이름 열이 남는 폭을 **다 먹지 않는다**(`proportional(1)` 한
   열에 몰면 이웃 칸이 1,000px 넘게 벌어진다). 이웃 칸 사이 **48px 넘지 않게**.
3. **패널 줄은 `Grid`/`GridSpan`** — 좁은 패널 둘은 한 줄을 나눈다.
   **혼자 선 좁은 패널은 전폭으로 늘이지 않는다.** 표가 제 카드의 60%도 못 채우면
   그 표는 **그림 옆**에 선다(그림 2~3 : 표 1~2).
4. **카드 머리 오른쪽은 출처와 기준일만**(짧게). 기술 메타는 이미 있는 ⓘ 뒤로.

### 재는 자
· `tools/check_density.py` — 카드마다 **빈자리 비율 · 칸 사이 최대 틈 · 표폭÷카드폭**.
  문턱: 틈 **48px** · 빈자리 **45%**. 두 폭(1920·1440)에서 잰다.
· `scripts/astryx-check.mjs` — `<Table` 에 `density="compact"` 가 **빠진 자리**.
⚠ 밀도는 **DOM 에 안 나온다**(클래스로만 선다) ⇒ 그건 **소스 검사**의 몫이다. 둘을 한
자에서 보려다 「compact 아님 0」이라는 **거짓 초록**을 한 번 찍었다.

### ⛔ 벗어나는 법
Astryx **공식 프롭 · 템플릿 슬롯 · 배치 부품**(Grid · GridSpan · Stack · Layout)으로 안 되면
**멈추고 보고한다.** 테마 토큰을 새로 만들거나 부품 속을 덮어쓰지 않는다 [OWNER 2026-11-18].
