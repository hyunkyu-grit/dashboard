/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */

/* 서식 — **다시 짜지 않는다. 같은 함수를 쓴다.**
 *
 * [브리프] 「Formatters must reproduce main's rendered strings exactly (axis A).」
 *
 * ★★★ 「똑같이 찍는다」를 **보장하는** 길은 하나뿐이다 — **같은 코드를 부르는 것**.
 *   두 번째 판본을 쓰면 `-0.0` · 반올림 경계 · `MISSING` 처리 같은 자리에서 반드시
 *   갈리고, 그 차이는 **값 명세가 잡아 줄 때까지 아무도 모른다**. 이 리포는 같은 사고를
 *   이미 겪었다(브리핑 점수판 ↔ 커브 섹션의 섹터 표기 — `CLAUDE.md`).
 *
 * ⇒ 이 파일은 **문패**다. 새 UI 는 여기서 가져오고, 몸통은 `lib/format.ts` 한 곳에 있다.
 *   값 하나의 정의가 `lib/registry.json` 한 곳인 것과 같은 규율이다.
 *
 * ⚠ 서식 **규칙**을 바꾸려면 `lib/format.ts` 를 고치고 `docs/RULE_CHANGES.md` 에 등록한다.
 *   여기에 새 함수를 더하지 마라 — 더하는 순간 「서식이 사는 자리」가 둘이 된다.
 */

export {
  BP_DIGITS,
  MISSING,
  RANGE_POS_DEF,
  RANGE_POS_HEAD,
  RANGE_POS_WORD,
  RANK_PCT_DEF,
  RANK_PCT_WORD,
  RATE_MAX_DIGITS,
  bp,
  cvBp,
  cvCheap,
  cvChg,
  cvManwon,
  cvPct,
  cvPrice,
  cvRate,
  cvRatio,
  cvSigma,
  cvSigmaChg,
  cvTail,
  cvWiden,
  eokman,
  level,
  rate,
  signed,
  unsignedDelta,
} from '@/lib/format'
