# 재건 전부터 빨간 것 — 2026-11-16 실측

가지 `astryx-layout` · HEAD **`a9526a6`**(재는 동안 `42574c7` → `a9526a6` 으로 움직였다 — §5) ·
재건 코드 **0줄** 쓴 상태에서 쟀다.

> **이 목록은 「더 나빠지지 않는다」의 기준선이다.** 이 판에서 **고치지 않는다**(브리프).
> 탭을 옮길 때마다 아래 수와 **같거나 적어야** 한다. 늘면 그건 내가 만든 빨강이다.

---

## 0. 한 장

| 자 | 명령 | 판정 |
|---|---|---|
| 커밋 게이트 | `pnpm verify` (`python tools/gate.py`) | ⛔ **검사 4개 빨강** — §1 |
| 단위·가드 시험 | `pnpm test` | ✅ **초록 — 79파일 / 1,229시험 전부** (§2) |
| 타입 | `npx tsc --noEmit -p apps/web/tsconfig.json` | ✅ **초록 — rc 0 · 오류 0** (§3) |
| 빌드 | `pnpm build` | ⬜ **안 쟀다** — §4 |

★ 브리프가 적은 「4 pre-existing failures」는 **게이트의 빨간 검사 넷**이고, 그 수가 맞다.
시험과 타입은 **지금 초록**이다 — 세션 중간에 초록이 됐고 까닭은 §5 에 있다.

---

## 1. `pnpm verify` — 빨간 검사 넷

| 검사 | 무엇이 빨간가 | 뿌리 |
|---|---|---|
| `check_eol.py` | `apps/web/lib/ia.ts` · `apps/web/components/charts/series.ts` 두 파일이 **CRLF** — 「기계가 읽는 파일」인데 앵커가 조용히 SKIP 된다 | 쓴 쪽이 `write_text` 를 썼다. 체크아웃 때부터인 그 밖의 345파일은 **고치라고 하지 않는다**(자가 그렇게 적는다) |
| `check_scroll.py` | 「**못 연 화면 63~68**」 (측정마다 흔들린다) | ★★★ **아래 §1.1 — 원인을 찾았다** |
| `biome lint` | 경고 **109** + info 1 (조판기는 꺼져 있다) | 묵은 경고. `--write` 를 리포 전체에 돌리는 것은 금지돼 있다 |
| `check_dump_consumers.py` | **캐는데 읽는 자가 없는 네 자리** — `credit_curve.rangeRows3y` · `flow_daily.tenorWindow` · `flow_pd.exchangeGap` · `momentum_sleeve.scale` | 덤프가 앞서 나갔다. 그림을 세우거나 캐기를 멈추거나 `EXCUSED` 에 까닭을 적는 셋 중 하나 |

### 1.1 ★★★ `check_scroll` 이 화면을 못 여는 **까닭** — dev 서버가 재적재 고리에 있다

`:3177` 의 `next dev` 는 **페이지를 열어 두면 스스로 전체 재적재를 되풀이한다.**
실측(`scratchpad/diag_nav.py`, 2026-11-16):

```
[HMR] connected → [Fast Refresh] rebuilding → done in 22ms → NAV NAV → [HMR] connected → …
```

초에 두세 번, 끝없이. 그 사이에 `page.evaluate` 가 들어가면
`Execution context was destroyed, most likely because of a navigation` 로 죽는다.

- **파일이 바뀌어서가 아니다.** 리포 트리(`.next`·`node_modules` 뺀 1,287파일)를 6초 지켜봤고
  **변경 0건**이다. `next dev` 프로세스도 **하나**뿐이다(pid 하나 · 07:34 기동).
- 이 레인의 값 명세 자(`measure/manifest.py`)는 첫 판에서 **57화면 중 40**을 이 까닭으로
  놓쳤고, 세 바퀴를 다시 훑어도 **18**이 남았다.
- **고친 방법**(이 레인의 자에만 적용): Playwright 로 **HMR 웹소켓을 끊는다** —
  `ctx.route_web_socket('**/*', lambda ws: None)`. 끊으면 화면당 NAV 가 **1회**로 떨어지고
  **57/57 이 떴다**. HMR 은 개발 도구이고 **제품이 아니다** — 재는 자가 그것까지 재고 있었다.
- ⬜ **`tools/check_scroll.py` 에는 안 넣었다**(이 판에서 묵은 빨강을 고치지 않는다는 브리프).
  넣으면 한 줄이고, 넣는 날 「못 연 화면」이 0 으로 떨어질 것이다. **다음 레인의 몫.**

---

## 2. `pnpm test` — **초록**

```
Test Files  79 passed (79)
     Tests  1229 passed (1229)
```

가드(`apps/web/guards/`)는 **42파일 · 413시험 전부 초록**이다.

⚠ **세션 처음에는 시험 둘이 빨갰다** — `apps/web/lib/__parity_v2.test.ts`
(「v2 ↔ Argus — 백테스트 북」)의 `runnable`(`TypeError: isBondKind is not a function`)과
`yearBefore`(`'2023-02-28'` vs `'2023-03-01'`). 그 파일은 **git 에 한 번도 들어온 적 없는
미추적 파일**이었고(§5) 지금은 디스크에 없다. ⇒ **Argus 코드의 결함이 아니었다.**

---

## 3. `tsc --noEmit` — **초록 (rc 0)**

⚠ 세션 처음에는 **45줄**이었고 **전부 §2 의 그 미추적 파일과 그것이 가져오던 옆 리포**
(`../../../sauron-v2/src/{sim,backtest,lib}`) 에서 났다. 파일이 사라지자 **0** 이 됐다.
`apps/web` 의 화면·부품·`lib` 에서 나는 타입 오류는 **처음부터 0** 이었다.

---

## 4. `pnpm build` — 안 쟀다

★ **정직하게 적는다: 이 세션은 `next build` 를 돌리지 않았다.** 돌리면 `.next` 를 다시 쓰고
그 대량 재컴파일이 `:3177` dev 서버를 **죽인 전례**가 있다
(`tools/devserver.py` 머리말 — [OWNER 2026-11-05 ②] 「`:3177` 을 죽이지 않는다」가 상시 법).
게다가 이 리포에는 **다른 세션이 같은 가지에서 일하고 있다**(§5) — 그 서버를 끄는 것은
내 혼자 결정이 아니다.

⇒ 빌드 기준선은 **dev 서버를 내릴 수 있는 창에서** 떠야 하고, 그때까지 「빌드가 초록이다」를
적지 않는다. 브리프의 탭별 관문에 `build` 가 있으므로 **첫 탭을 옮기기 전에** 떠야 한다.

---

## 5. ★★★ 재는 동안 **다른 세션이 같은 가지에 커밋했다**

| | |
|---|---|
| 세션 시작 HEAD | `42574c7` (「말풍선 전 그림 — 기록」) |
| 지금 HEAD | **`a9526a6`** 「v2 패리티 — 백테스트·시뮬 요청 셋을 맞추고 둘은 안 맞춘 까닭을 적다」 · **09:45:36** · (amend 두 번) |
| 건드린 파일 | `risk/_book/BookPanel.tsx` · `risk/backtest/{Book,page}.tsx` · `risk/sim/Sim.tsx` · `lib/{booktest,scenariobook}.{ts,test.ts}` · `docs/RULE_CHANGES.md` — **9파일 +196/−15** |
| 같이 사라진 것 | 미추적 `apps/web/lib/__parity_v2.test.ts` (§2·§3 의 빨강이 전부 거기였다) |

**영향 — 값 명세 기준선은 괜찮다.** 기준선은 **09:52:06** 에 떴으므로 이미 그 커밋 **뒤**다.
그리고 바로 다시 떠서 댔더니 **패널 167 · 칸 11,626 · 잎 2,253 · 조작부 649 · 그림 124 가
글자까지 같다** ⇒ 그 커밋은 **찍히는 값을 하나도 안 바꿨다**.

⚠ **그래도 이것이 이 레인의 가장 큰 운영 위험이다**:
- 내 기준선은 **한 순간의 사진**이고, 옆 세션이 화면을 고치면 **그 차이가 내 탭 관문에서
  「내가 깼다」로 찍힌다**.
- ⇒ 탭을 옮기기 **직전에** `--tag <탭>before` 를 다시 떠서 **그 탭만** 대조한다
  (`manifest.py --only <탭>`). 「세션 시작 때 뜬 기준선」을 믿고 하루를 보내지 않는다.
- ⇒ 가지를 나누거나 순서를 맞추는 것은 **오너 결정**이다. 여기서는 사실만 적는다.

---

## 6. 이 세션이 **고친** 것 하나 (게이트 밖)

`pnpm-workspace.yaml` 의 `allowBuilds` 가 `astryx init` 이 남긴 **글자 그대로의 자리표**
(`set this to true or false`)였고, 그 때문에 **`pnpm` 의 모든 명령이 rc 1 로 죽었다**
(`pnpm test` 조차 못 돌았다). 둘 다 `false` 로 적었다 — 승인하지 않는다(`INIT_DIFF.md` §3).
