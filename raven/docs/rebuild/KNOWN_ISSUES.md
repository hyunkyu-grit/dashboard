# 알려진 것 — 고치지 않고 적어 두는 자리

이 판에서 **안 고친다**(브리프). 다음 사람이 같은 자리를 다시 파지 않게 **증거까지** 적는다.

---

## K1 · ★★★ `:3177` dev 서버가 **스스로 재적재를 되풀이한다**

| | |
|---|---|
| 증상 | 페이지를 열어 두면 `[Fast Refresh] rebuilding → done → **전체 재적재**`가 **초에 두세 번** |
| 잰 날 | 2026-11-16 (`scratchpad/diag_nav.py`) |
| 파일이 바뀌어서인가 | **아니다.** 리포 트리(`.next`·`node_modules` 뺀 **1,287파일**)를 6초 지켜봐서 **변경 0건** |
| 프로세스가 둘인가 | **아니다.** `next dev` 는 **하나**(07:34 기동) |

### 무엇이 망가지나 — 「그림이 없다」로 읽힌다

재적재 사이에는 **효과(effect)가 끝까지 못 돈다.** 그래서:

- `page.evaluate` 가 `Execution context was destroyed` 로 죽는다 —
  값 명세 첫 판에서 **57화면 중 40**이 그렇게 빠졌고, 세 바퀴를 돌아도 **18**이 남았다.
- **LWC 캔버스가 한 장도 안 선다.** 0단계가 「헤드리스에서 `canvas` 0」이라고 적은 것이
  실은 이 고리 때문이다 — 같은 화면이 **프로덕션 미리보기에서는 캔버스 7장**이다(실측).

### 돌아가는 길 (이 레인이 쓰는 것)

**프로덕션 미리보기 `:3178`** 에서 잰다 — `python apps/web/scripts/prod_preview.py --build`.
산출물이 `.next-base` 라 `:3177` 의 `.next` 와 **안 겹친다**. 측정기는 `ARGUS_URL` 로 가리킨다.

⬜ **`tools/check_scroll.py` 는 여전히 `:3177` 을 본다** ⇒ 게이트의 「못 연 화면 63」은
그대로다(`PREEXISTING_FAILURES.md` §1.1). 묵은 빨강은 이 판에서 안 고친다.

⛔ **이 고리를 더 파지 마라** [OWNER 2026-11-16] 「The :3177 reload loop is out of scope
(KNOWN_ISSUES.md); do not debug it further.」

---

## K2 · 테마 편집기가 **제 미리보기를 못 그린다**(앱은 멀쩡하다)

```
[warn] saved, not checked (ERR_THEME_NOT_CHECKED):
  Unknown file extension ".css" for …/themes/argus/argus.css
```

`astryx experimental theme editor set|new` 가 **설정은 저장하고** 미리보기 렌더만 건너뛴다.
CLI 가 제 안에서 부품을 그려 보려다 Node 가 `.css` import 를 못 읽는 것이고,
**앱 빌드와는 무관하다**(`pnpm build` rc 0 · 화면 정상). ⇒ `--png` 로 테마 그림을 못 본다.
이 판은 테마를 **기본값 그대로** 두므로 막히는 일이 없다 — 색을 손댈 때 다시 본다.

---

## K3 · Astryx 표 머리 칸은 **안 접히고 늘 말줄임이 켜져 있다**

`astryx component Table` 이 「Header cells always truncate」라 적는다. 이 리포는
**말줄임 금지**(캐논)라 둘이 부딪친다. 지금은 **폭을 재서 주는 것**으로 피한다
(`PATTERNS.md` §열 폭) — `th` 의 `scrollWidth > clientWidth` 를 자가 매번 센다.
원장: `GAPS.md` G5.

⚠ `text-overflow: ellipsis` 는 **칸 13개에 선언돼 있다**(Astryx 가 건다). 선언만으로는
결함이 아니다 — **실제로 잘린 칸이 0인지**를 재야 한다. 그 수를 `PROGRESS.md` 가 적는다.
