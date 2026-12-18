---
paths: ["apps/web-astryx/**/*.{ts,tsx}"]
---

# Raven 화면 규약 (Astryx 재건)

⚠ **`.claude/rules/frontend.md` 는 이 폴더에 안 걸린다** — 저 파일의 `paths:` 는 `apps/web/**`
이고 내용도 Tailwind 램프(`h-[28px]`·유틸 클래스)라 **여기서는 틀린 지도**다. 이 앱은
Astryx + StyleX 다.

**정본은 셋이고, 여기에 옮겨 적지 않는다**(옮겨 적으면 한 자리가 반드시 낡는다):
- `docs/OWNER_RULES.md` — 화면 규칙(§1) · 색(§2) · 수와 단위(§3) · 그림 문법(§4) · 글자(§5) ·
  자료(§6) · **탭별 오너 결정(§7)**. 브리프나 목업과 다르면 **더 늦은 오너 결정이 이긴다**.
- `docs/LABEL_RULE.md` — 이름표의 언어.
- `apps/web-astryx/.claude/CLAUDE.md` — Astryx 부품·테마·`astryx` CLI 규약(`<div>` 금지 ·
  날 hex/px 금지 · 템플릿에서 시작).

이 폴더에만 걸리는 사실:
- **옛 앱 UI 를 수입하지 않는다** — `@/components/**`·`@/app/**` 의 `.tsx` 는 금지이고
  `scripts/astryx-check.mjs` 가 막는다. `.ts`(자료 `_data`·`_read`, 셈 `heat`·`delta`·
  `curveAxis`)만 들여온다 — 「자료·셈은 그대로」가 이 재건의 전제다.
- **`@/*` 는 `../web/*` 다**(`tsconfig.json`). 즉 이 앱의 자료·IA 층은 **읽기 전용인 옛 앱**에
  있다. 거기를 고쳐야 하는 항목은 **고치지 말고 blocked 로 보고한다**(`.claude/hooks/raven_scope.py`
  가 쓰기를 막는다).
- **라우트 정본은 `apps/web/lib/ia.ts` + 이 앱 `app/(shell)/layout.tsx` 의 `ADDED`/`REMOVED`**
  이고, 그것을 읽는 자가 `apps/web-astryx/tools/check_screens.py::routes()` 다. **두 번째
  목록을 적지 않는다.**
- 측정 손잡이는 `src/ui/shell/Panel.tsx`(`sr-panel`·`data-panel-id`)에 있다 — 템플릿 구조로
  되돌리면 재는 자들이 눈이 먼다.
- 동적 StyleX 에 **줄임 속성**(`padding`·`margin`·`border`)을 쓰지 않는다 — 그 선언이 조용히
  사라진다(계열 색점이 재건 내내 투명했던 까닭 · `tools/check_dyn_style.py` 가 센다).

## 빈 자리는 **200px 이상일 때만** 결함이다 [OWNER 2026-12-08]

- 재는 자리는 **그린 쪽**이다 — 패널 안쪽 폭에서 그 안 **가장 넓은 표**의 폭을 뺀다.
  창은 **1920×911**. 재는 자는 `apps/web-astryx/tools/check_gap.py` 이고
  `pnpm raven:check` 의 `gap` 단계가 `--min 200 --fail` 로 문다.
- ⛔ **소스의 열 합을 그린 폭으로 읽지 마라.** 2026-12-08 에 감사 항목 둘이 그래서 죽었다 —
  `curve.trades` 는 열 합 750 인데 **그려진 표는 1036**(빈자리 94px) · `cal.bok.recent` 는
  592 인데 **932**(119px). 표는 늘어난다. **상수를 재는 것은 재는 것이 아니다.**
- 살아 있는 결함 둘(실측): `cal.moef.auctions` 1051−668 = **383px** ·
  `flow.holders` 916−616 = **300px**.
- ⚠ **문턱은 표에만 걸린다** [OWNER 2026-12-08 「The 200px threshold applies to tables only.
  Chart panels stay warning-only」]. 그림 패널의 빈자리는 **영영 경고**다(`flow.lendchart` 420px
  과 열다섯 개 더) — 열려 있던 물음이 닫혔다.
- ★★★ **관문은 「어제의 빨강」이 아니라 「오늘 새로 생긴 것」을 센다** [OWNER 2026-12-08].
  `raven/KNOWN.json` 에 적힌 결함은 **보고되고 떨어뜨리지 않는다**(그 자리마다 어느 항목이
  들고 있는지 적혀 있다 · 항목이 없으면 「항목 없음」이라 적는다). 그 밖은 떨어뜨린다.
  ⚠ 고친 항목(`passes: true`)은 알려진 목록에서 **빠진다** ⇒ 되돌아오면 관문이 떨어진다.
  ⚠ 「못 쟀다」(rc 2 · traceback)는 **언제나 실패**다 — 되돌이 규칙은 「재서 빨간 것」에만 쓴다.

## MODE B 울타리 둘 [OWNER 2026-12-08]

1. **항목별 확인은 그 화면만 잰다** — `pnpm raven:check --routes <화면> [<화면>…]`.
   화면 거르개를 받는 자(`screens`·`tips`·`gap`)에만 걸리고, 못 받는 자(`scroll`·`wrap`·
   `shots`)는 **건너뛰며 보고서가 그 사실을 적는다**(`gate.skipped_no_route_filter`).
   **서른다섯 분짜리 전수는 batch 1 의 마지막에 한 번** — 그것이 done 검사다.
1b. **봐주기는 「열린 항목」에만 붙는다.** `KNOWN.json` 은 글이라 가만히 있지만, 그 열쇠를
   들던 항목이 `passes: true` 가 되면 자가 **그 열쇠를 걷어낸다**(임자가 아예 없는 열쇠도
   같이) ⇒ 고친 결함이 되돌아오면 **관문이 떨어진다**. 약속을 글이 아니라 **코드가** 지킨다.
2. ⛔ **`--accept` 는 오너만 돈다.** MODE B 는 절대 안 돌린다. 알려진 집합(`raven/KNOWN.json`)은
   **줄기만** 한다 — 항목이 통과하면 그 열쇠가 빠진다. 늘리려면 **오너가 대화에서 승인**하고,
   그때만 `RAVEN_ACCEPT=owner` 를 환경에 둔다. 걸쇠가 없으면 자가 **rc 2 로 거절한다**.
   까닭: 봐주는 목록을 고치는 자가 그 목록을 쓰는 자와 같으면, 빨강은 고쳐지지 않고 **등재된다**.

### 울타리 1 정정 — 좁힌 바퀴는 **아무 자도 건너뛰지 않는다** [OWNER 2026-12-08]

처음 판은 `scroll`·`wrap`·`shots` 에 화면 거르개가 없어 **건너뛰고 보고서에 적었다**. 오너가
막았다: **batch 1 의 빈자리 항목 둘(`cal-moef-font-and-fit-1`·`flow-holdings-font-and-fit-1`)을
판정하는 자가 바로 그 셋이다** — 건너뛰면 그 항목은 확인할 자가 없다.

⇒ 세 자에 `--only <화면…>` 을 달았다: `tools/check_scroll.py`(바닥 검사 10개는 **좁히기 전**
수로 이미 한다) · `tools/check_wrap.py`(`routes_for()` 가 창마다 불리므로 거르개를 **한 자리**
`ONLY` 에 둔다) · `apps/web-astryx/tools/shots1920.py`(`--only` 가 여럿을 받는다).
**거르개가 0개를 집으면 rc 2** — 「훑을 것이 0 이면 rc 2」(`tools/scope.py` 와 같은 규율).

```
pnpm raven:check --routes cal/moef          # 항목 하나
pnpm raven:check --routes flow/holdings cal/moef
```
⚠ `tools/check_scroll.py`·`check_wrap.py` 는 재건 밖이라 **오너 지시로 훅 허용목록에 넣었다**
(`.claude/hooks/raven_scope.py::ALLOW_FILES` · `tools/` 전체를 열지 않았다).

## 경계 — `apps/web/lib` 는 공유 자료 층이다 [OWNER 2026-12-08]

| 자리 | 쓸 수 있나 |
|---|---|
| `apps/web-astryx/**` | ✅ 재건이다 |
| **`apps/web/lib/**`** | ⚠ **조건부** — **승인된 항목의 증거가 그 자리를 가리킬 때만**, **그 항목에 필요한 만큼만**. 재건이 `@/*` 로 읽는 층이라 여기를 고치면 **재건의 수가 바뀐다** |
| ⛔ `apps/web/**` 의 `lib/` 밖 | **읽기 전용**(옛 ARGUS UI) |
| ⛔ `02_apps/sauron-v2` · `landing/` · Funnel/Vercel · 리포 밖 | **읽기 전용** |

- 지키는 자: `.claude/hooks/raven_scope.py` — **경로**(Edit/Write)와 **셸 글자**, 그리고
  **명령이 부르는 `.py` 안까지** 본다(실측 2026-12-08: 그 구멍으로 `sources.json` 이 샜다).
- 훅이 **못 세는 것**: 「그 항목에 필요한 만큼인가」 — `raven-evaluator` 가 **diff 를 읽어** 본다.
- **batch 1 에서 `apps/web/lib` 가 필요한 항목은 둘**이다:
  `home-now-units-1`(`apps/web/lib/home.ts` — `pct: true` 가 :256·:424·:558) ·
  `cal-bok-units-1`(`apps/web/lib/calendar.ts:2192-2205` — 「월말」로 적힌 수가 OMO 재구성 T+0).
  나머지 **여덟은 재건 안에서** 끝난다.
