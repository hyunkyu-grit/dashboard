import {HuginnChat} from './_Chat'

/**
 * Huginn 화면의 **서버 껍데기** — 하는 일은 하나다: 열쇠가 있나를 보고 넘긴다.
 *
 * ★★★ **왜 껍데기를 따로 두나** [OWNER 2026-12-14]. Anthropic API 열쇠를 일부러
 *   폐기했고 다시 넣지 않는다 — Huginn 은 **뼈대로** 인계된다. 그때 화면은 **뜨고**
 *   「열쇠가 설정되지 않았습니다」를 평범하게 적어야 한다(터지지 않는다).
 *   그런데 `_Chat.tsx` 는 `'use client'` 라 **env 를 못 본다** ⇒ 서버 쪽에서 한 번
 *   보고 프롭으로 내린다. 이 파일이 그 한 줄이다.
 *
 * ⚠ **BFF 에서 막지 않는다.** 처음에는 `app/api/huginn/[...path]/route.ts` 에서
 *   열쇠를 보고 503 을 돌려주게 했는데, `apps/web/guards/huginn-bff-origin.test.ts`
 *   와 `huginn-feedback-origin.test.ts` 가 그 라우트를 **직접 import 해서** 제대로 된
 *   같은 출처 요청에 **200** 이 나오는지로 문지기를 잰다. 열쇠가 없는 환경에서 그
 *   검사들이 전부 503 을 받아 **문지기 시험 일곱이 깨졌다**(실측). 문지기를 재는
 *   시험을 「설정이 없다」로 덮으면 **막는 자가 사는지 아무도 못 본다** ⇒ 라우트는
 *   되돌리고 상태는 **화면 층**에서 말한다. (그 시험들은 읽기 전용 구역이라 고칠
 *   수도 없다 — 고칠 수 있어도 고치면 안 되는 쪽이었다.)
 *
 * ⚠ 열쇠는 **읽지 않는다** — 있나 없나만 본다. 값은 어디에도 안 적는다.
 */
export const dynamic = 'force-dynamic'

/** 이 이름 하나가 Huginn 을 켠다. README 가 같은 이름을 적는다. */
const API_KEY_ENV = 'ANTHROPIC_API_KEY'

export default function HuginnPage() {
  return <HuginnChat noKey={!process.env[API_KEY_ENV]} />
}
