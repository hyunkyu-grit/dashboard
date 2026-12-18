/* 출처 줄에서 **원천 식별자를 걷는 자** — 감사 M12 [2026-11-12] 「원천 식별자는 화면에 안 적고
 * ⓘ 뒤로」. 2026-11-20 에 옛 앱 `apps/web/components/Panel.tsx` 에서 **여기로 옮겼다** — 그 파일은
 * `.tsx`(옛 UI)라 「옛 앱 UI 수입 0」 규칙에 걸렸다. 정규식은 글자 하나 안 바꿨다.
 * ⚠ 옛 앱이 아직 제 사본을 쓴다(:3177). 둘을 같이 고칠 일은 없다 — 옛 앱은 은퇴한다.
 */

/** 화면에 안 세울 출처 글자의 모양 — 파일·표·함수·포트·라틴 식별자. */
export const DEV_SOURCE =
  /infomax|bbg_data|DB_FI|\.json|\.py\b|\.parquet|::|:8\d{3}|\{[^}]*\}|[A-Za-z]+_[A-Za-z]|^public\//

/** ` · ` 로 나뉜 토막 중 식별자인 것만 걷는다 — 날짜·단위는 남는다. 전부 식별자면 `null`. */
export function stripDevSource(source: string): string | null {
  const kept = source.split(' · ').filter((part) => !DEV_SOURCE.test(part))
  return kept.length > 0 ? kept.join(' · ') : null
}
