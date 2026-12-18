# 화면별 진행 — 한 줄씩

[OWNER 2026-11-16] 「Append a per-screen line … screen, time taken, parity result,
custom CSS lines, GAPS/COMPOSITION_CHANGES entries, commit hash.」

관문 일곱(전부 통과해야 다음 화면): 값 패리티 · 대사 · (a)류 가드 · 시험/타입 ·
격리 빌드 · 손 CSS 기록 · 라이트 스크린샷.

| 화면 | 걸린 시간 | 패리티 | 손 CSS | GAPS / COMPOSITION | 커밋 |
|---|---:|---|---:|---|---|
| `curve/rates` | **73분** (공유 부품·측정 배관 포함) | ✅ 글자 1,214 · 조작부 166 · 그림 2 **같음** · 등록 예외 28 | **+1** (옛 층 `.cv-list` 한 줄) | G5 · C1 | `2e33922` |
| `curve/spreads` | **11분** | ✅ 글자 259 · 조작부 48 **같음** · 등록 예외 26 | 0 | — | `d353cd5` |
| `curve/credit` | **26분** | ✅ 글자 314 · 조작부 57 **같음** · 등록 예외 60 | 0 | **G5 두 번째**(마른 실행) | `ad5c443` |
| `curve/vol` | **23분** | ✅ 탭 전체 재측정 — 글자 1,078 · 조작부 174 · 그림 5 **같음** · 등록 예외 28 | 0 | — | `cb0250d` |
| `curve/curve` · `curve/factor`(+분해) | **31분** (셋을 한 번에) | ✅ 탭 전체 재측정 — **여섯 바구니 전부** 같음(글자 1,059 · 칸 894 · 잎 121 · 조작부 174 · 조작부모양 174 · 그림 6) · 등록 예외 2 | 0 | — | `630e3ba` |
| **커브 섹션 합** | **2시간 44분** (10:32~13:16) | ✅ 일곱 화면 · 여섯 바구니 전부 같음 · 등록 예외 2 | **+1** | G5 · C1 | `2100e5a` 까지 여섯 커밋 |

★ `curve/curve` 는 **눈으로 보고 한 번 더 고쳤다**(`2100e5a`) — 글자는 다 있어서 패리티가
초록이었는데 range-dot 이 통째로 안 보였다. **자가 통과시킨 결함**이고, 그래서 관문에
스크린샷이 있다.

★ **73분 중 대부분은 한 번만 드는 비용**이다 — 공유 부품 다섯(`Panel`·`DenseTable`·
`HeatTable`·`SeriesChart`·`semantics`)과 측정 배관 셋(`ab.py`·`prod_preview.py`·
값 명세의 `text` 바구니·예외 원장)을 같이 지었다. 남은 56화면은 그것을 **쓰기만** 한다.

---

## 실패해서 건너뛴 화면

| 화면 | 몇 번째 관문 | 증거 | 되돌린 커밋 |
|---|---|---|---|
| *(없다)* | | | |

---

## 재는 법 (화면마다 똑같이)

```
python apps/web/measure/ab.py --tab <화면>                 # 전·후 + 대사
python apps/web/scripts/prod_preview.py --build            # 눈으로
ARGUS_URL=http://127.0.0.1:3178 python apps/web/measure/shots.py \
  --tag after --only <화면> --w 1440 --out docs/rebuild/shots/<화면>
pnpm test && npx tsc --noEmit -p apps/web/tsconfig.json
```
