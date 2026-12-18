/* **바깥으로 나가는 오류에는 경로를 싣지 않는다.**
 *
 * ── 왜 생겼나 (2026-11-05, 자동 보안 검토) ──────────────────────────────────
 * D7 을 고치면서 `lib/calendar.ts` 가 **절대 경로를 담은 메시지**로 죽게 만들었다.
 * 그 자체는 옳다 — 설정이 틀렸으면 무엇이 틀렸는지 말해야 한다. 그런데
 * `app/api/calendar/[view]/route.ts` 가 **`e.message` 를 그대로 응답에 싣고 있었고**,
 * 그래서 고친 결과가 이렇게 됐다:
 *
 *     GET /api/calendar/events  →  500
 *     { "error": "view_failed",
 *       "detail": "… 추측한 자리: C:\\Users\\<이름>\\Desktop\\… " }
 *
 * **앞 판은 조용히 `null` 이었다.** 곧 내 고침이 「조용한 고장」을 「말하는 고장」으로
 * 바꾸면서 **말을 밖으로** 내보냈다. 고칠 자리는 메시지가 아니라 **경계**다 —
 * 메시지 하나를 다듬으면 다음 메시지가 또 샌다.
 *
 * ⚠ 「사내 전용이라 괜찮다」로 넘기지 않는다. 사내 서비스가 바로 그런 표적이고,
 *   새는 것은 사용자 이름·디스크 배치이며, 새는 때가 **설정이 틀렸을 때**다.
 *
 * 규칙:
 *   · 서버 로그에는 **전부** 적는다(고치는 사람이 봐야 한다).
 *   · 응답에는 **갈래(`code`)만**. 자세한 글은 개발 모드에서만 붙인다.
 */

/** 설정이 틀렸다 — 공개 메시지에 **경로가 없다**. 자세한 것은 `detail` 에만. */
export class ConfigError extends Error {
  /** 사람이 고치는 데 필요한 자세한 글. **밖으로 안 나간다.** */
  readonly detail: string

  constructor(publicMessage: string, detail: string) {
    super(publicMessage)
    this.name = 'ConfigError'
    this.detail = detail
  }
}

/**
 * 자세한 글을 **응답에 실을까.** 기본은 **끄기**다.
 *
 * ★★★ **`NODE_ENV` 로 가르면 이 리포에서는 보호가 영영 안 켜진다** (실측 2026-11-05).
 *   데스크가 보는 `:3177` 은 **`next dev`** 다 — `package.json` 의 `dev` 스크립트이고,
 *   돌고 있는 서버가 제 RSC 페이로드에 `"b":"development"` 를 싣고 turbopack·HMR·
 *   `react-dom_development` 청크를 준다. 곧 `NODE_ENV !== 'production'` 이 **늘 참**이고
 *   자세한 글이 **늘 나간다**. 「프로덕션에서만 막는다」는 **한 번도 막지 않는다**는 뜻이었다.
 *   ⇒ 보호는 **어디서 돌든 기본으로 켜져** 있어야 한다. 보고 싶으면 **일부러 켠다**.
 *
 * ⚠ 이 꼭지를 켜는 것은 **그 서버의 응답에 경로가 실린다**는 뜻이다. 고칠 때만 켜고 끈다.
 * ⚠ 따로 — `next dev` 자체가 404·500 쪽에서 **절대 경로가 든 스택**을 보낸다(실측:
 *   404 응답의 `data-next-error-stack` 에 `C:\Users\…` 가 그대로 있다). 그건 우리 코드가
 *   아니라 **개발 서버의 성질**이다. 데스크를 `next start` 로 옮기는 것은 이 파일의 일이
 *   아니지만, **지금 그렇게 돌고 있다는 사실**은 여기 적어 둔다.
 */
const SHOW_DETAIL = (process.env.ARGUS_SHOW_DETAIL ?? '').toLowerCase() === 'on'

/**
 * 오류 하나를 **응답에 실어도 되는 모양**으로. 서버 로그에는 원문을 남긴다.
 *
 * `detail` 은 **개발 모드에서만** 붙는다 — 프로덕션에서는 갈래와 짧은 말뿐이다.
 */
export function publicError(e: unknown, where: string): { code: string; detail?: string } {
  const err = e instanceof Error ? e : new Error(String(e))
  const full = err instanceof ConfigError ? `${err.message}\n${err.detail}` : (err.stack ?? err.message)
  //   고치는 사람은 서버 로그를 본다. 여기서 아끼면 아무도 못 고친다.
  console.error(`[${where}] ${full}`)

  const code = err instanceof ConfigError ? 'config' : 'view_failed'
  if (!SHOW_DETAIL) return { code }
  const detail = err instanceof ConfigError ? `${err.message}\n${err.detail}` : err.message
  return { code, detail }
}
