import {redirect} from 'next/navigation'

/* 옛 `scan/ta` (Rule Test) — **307 로 `scan/rv` 에 되보낸다.** 새 앱에서만 그렇다.
 *
 * ── 무엇이 바뀌었나 ─────────────────────────────────────────────────────────
 * 앞 판은 **404** 였고, 그 까닭을 「없어진 것은 404 · 옮겨 간 것은 307」이라 적어 뒀다.
 * [OWNER 2026-11-24] 가 그 줄을 **뒤집었다**: 「add a redirect stub so /scan/ta answers
 * 307 to /scan/rv」. 404 가 `check_routes.py` 에서 «안 뜨는 화면»으로 서는데, 그 자를
 * 초록으로 만드는 다른 길(`lib/ia.ts` 에서 줄 지우기)은 **옛 앱의 살아 있는 화면**을
 * 같이 죽인다 — 그래서 되보내기 쪽을 골랐다.
 *
 * ★★★ **`lib/ia.ts` 는 안 건드린다.** 그 파일은 옛 앱(:3177)의 내비 정본이고, 거기서는
 *   `scan/ta` 화면이 **지금도 살아서 200** 이다(`apps/web/app/(shell)/scan/ta/` 의 네
 *   파일 · 보기 넷). 줄을 지우면 쓰는 사람이 있는 화면이 메뉴에서 사라지고, 덤으로
 *   `guards/gap-owners.test.ts` 와 `guards/country-count-literal.test.ts` 가 빨개진다
 *   (실측 2026-11-24: 지워 봤고 둘 다 빨갰다). ⇒ **새 앱 안에서만** 닫는다.
 *
 * ⚠ 새 앱 내비에서 빼는 일은 `app/(shell)/layout.tsx` 의 `REMOVED` 가 이미 한다 —
 *   ORDERBOOK 이 NEWS 자리를 받은 그 `SWAP` 과 **같은 층**(IA 에서 지은 섹션에 거르개를
 *   얹는다)이다. 이 파일은 **주소로 들어오는 사람**만 받는다.
 *
 * ⚠ **빈 파일로 두면 안 된다** — 지우면 `[top]/[sub]` 받아치기가 이 주소를 집어
 *   「아직 안 옮긴 화면」 빈 상태를 **200** 으로 그린다(실측 2026-11-23). 더 구체적인
 *   이 라우트가 이겨야 한다.
 *
 * ⚠ **되보내는 곳이 같은 것을 하지는 않는다.** `scan/rv` 는 「규칙을 과거에 올려 본다」를
 *   하지 않는다 — SCAN 의 첫 화면일 뿐이다. 지표 원장 셋은 `admin/data-status?v=recon`
 *   (FIX › 대사)이 그대로 그린다. 같이 사라진 것은 「지표 N종 — 지금 자리」 표와
 *   일봉·분봉 캔들이고, 그 사실은 `docs/RULE_CHANGES.md` 의 이 레인 절에 적혀 있다.
 */
export const dynamic = 'force-dynamic'

export default function RemovedScanTa() {
  //   `redirect` 는 307(임시)이다 — 308 을 쓰면 브라우저가 캐시해 되돌리기가 어려워진다.
  redirect('/scan/rv')
}
