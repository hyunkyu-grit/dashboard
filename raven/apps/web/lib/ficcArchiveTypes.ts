/* 아카이브 — **클라이언트가 써도 되는 것만.**
 *
 * ★ 왜 갈랐나: `ficcArchive.ts` 는 `node:fs` 로 파일을 읽는다. 클라이언트 부품이
 *   거기서 타입이나 라벨 하나만 가져와도 번들러가 **`node:fs` 를 브라우저 번들에
 *   넣으려다 터진다**(실측 2026-11-10, Turbopack 런타임 오류). 타입은 지워지지만
 *   `KIND_LABEL` 같은 «값»은 안 지워지므로 모듈 자체가 끌려온다.
 * ⇒ 값과 타입은 여기, 파일 읽기는 저기.
 */
export type ArchiveKind = 'ficc_pre' | 'ficc_post'

export type ArchiveEntry = {
  day: string // YYYY-MM-DD
  kind: ArchiveKind
  /** 텔레그램으로 나간 그대로의 HTML. */
  html: string
  model: string
  numbersOk: number
  numbersTotal: number
  /** 게이트가 지적한 숫자 — 비어 있어야 정상이다. */
  gate: string[]
  refs: { title: string; url: string }[]
}

export const KIND_LABEL: Record<ArchiveKind, string> = {
  ficc_pre: '장전',
  ficc_post: '장마감',
}

/* ── 장전 판이 읽는 «칸별 글» — `view.json` (2026-11-12) ────────────────────────
 *
 * 어디서 오나: `imx-brief/brief/ficc_write.py::build` 가 **치환 직후** 같은
 * `substitute` 를 칸마다 한 번 더 돌려 `data/<YYYYMMDD>/view.json` 을 쓴다.
 *
 * ★★★ **왜 `ficc_pre.json` 이 아닌가**: 거기 든 `obj` 는 모델이 낸 **원문**이라
 *   `{UST2Y_CHG}` 같은 자리표가 그대로 있다. 그리면 사람이 중괄호를 본다.
 *   치환은 지금까지 **렌더된 텔레그램 HTML 에서만** 끝났고, 그래서 이 화면이 그
 *   HTML 을 뜯을 뻔했다 — 텔레그램 서식이 바뀌면 화면이 같이 깨진다.
 * ⚠ **없는 날이 있다.** 2026-11-12 이전 날에는 이 파일이 없다(그날 치는 손으로
 *   한 번 되뽑았다). 없으면 그 칸을 **통째로 뺀다** — [OWNER 2026-11-11 결정 11]
 *   「자료 없으면 그 칸을 그날 통째로 뺀다. 「입력에 없다」 줄 금지」. */
/** 슬리브 한 칸 — 부름 · 상품 · 근거 토큰 하나 · 한 줄 까닭. */
export type MorningSleeve = {
  call: string
  instrument: string
  /** 토큰 **이름**(중괄호 없이). 대사할 때 쓴다. */
  key: string
  /** 그 토큰의 **값 글자**(`-11.5bp`). 생성기가 레지스트리에서 찍어 보낸다 — 화면이
   *  다시 셈하지 않는다. 못 찍은 날은 `null`. */
  keyText: string | null
  /** 90자 한 줄. 치환이 끝난 글자다(토큰이 수로 바뀌어 있다). */
  why: string
}

export type MorningView = {
  day: string
  /** 머리 한 줄 — 「<원인>에 <결과 숫자>, <비교>」. */
  headline: string
  /** 코드가 찍는 줄들(모델이 아니다) — 명세의 일곱. 이미 치환돼 있다. */
  keyNumbers: string[]
  /** 「장 시작 전에 알아야 할 4가지」. 못 뽑은 날은 **빈 배열**이고 칸이 안 선다. */
  top4: string[]
  /** 「어제 국고」 한 문단 — 장전에서 한국을 말하는 **유일한** 자리. */
  krYesterday: string
  summary: string
  macro: string[]
  fixedIncome: string[]
  fx: string[]
  commodity: string[]
  equity: string[]
  /**
   * 슬리브 다섯 — 듀레이션 · 커브(IRS) · 플라이(IRS) · 스프레드(BSS/FSW) · 크레딧.
   *
   * ★ **2026-11-23 부터** `view.json` 에 선다. 그 전 날(아홉 장)에는 **없다** — 읽는 쪽이
   *   `null` 을 받으면 「이전 형식」으로 그린다. 없는 칸을 빈 슬리브로 꾸미지 않는다.
   * ⚠ `call: 'no view'` 는 **값**이다(빠진 것이 아니다). 다섯을 매일 부르라고 하면
   *   생성기가 없는 확신을 지어내므로 「안 부름」을 글자로 둔다.
   */
  sleeves: Record<string, MorningSleeve> | null
  /** 슬리브 검증이 지적한 것. 비어 있어야 정상이고, 두 번 어긴 날은 「No call」로 내려 있다. */
  sleeveGate: string[]
  /** Rates View — 트레이드 한 줄 · 테제 · 근거 셋 · 무효화. */
  pitch: {
    trade: string
    thesis: string
    rationale: string[]
    invalidation: string
  }
  /** 숫자 게이트 — 그날 글이 검증을 지났나. 글만큼 중요하다. */
  gate: { numbersOk: number | null; numbersTotal: number | null; flagged: number }
  /**
   * 그날 글이 **읽은 기사**(머리 = 매체 · 시각). `view.json` 의 `refs` 그대로다.
   *
   * ★ 2026-11-18 에 더했다 — 장전 화면의 **머리 그림 자리**가 사진이 아니라 「기사 카드」라서
   *   (파이프라인에 사진 원천이 **하나도 없다** · `docs/rebuild/DECISIONS.md`) 제목·매체·
   *   시각·링크가 필요하다. 옛 화면은 이 칸을 안 쓰므로 **더하기만** 한 것이다.
   */
  refs: { head: string; title: string; url: string }[]
}
