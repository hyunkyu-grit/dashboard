/* 크레딧 섹터 — **코드가 열쇠이고, 보이는 글자는 여기 한 자리에서만 나온다.**
 *
 * [OWNER 2026-11-04] 「join by code (SPB, KDB, BD, CARD, OFB, CB1, MSB), not display name」
 * 「one code-to-label map used by every screen, brief scoreboard included: … KDB 특은채 …
 *  Do not show dump names such as 「산금채 AAA」」
 *
 * ★★★ **왜 코드로 잇나.** `KDB` 의 덤프 이름은 「산금채 AAA」이고 오너가 부르는 이름은
 *   「특은채」다. 이름으로 이었으면 **이 한 줄이 조용히 빠진다** — 빠진 줄은 빨개지지
 *   않는다. 화면에 일곱 줄 대신 여섯 줄이 서고 아무도 모른다.
 *
 * ★★ **덤프 이름을 화면에 쓰지 않는다.** 덤프는 원천이 부르는 이름이고 데스크가 부르는
 *   이름이 아니다. 둘이 갈리면 같은 물건이 화면마다 다른 이름으로 서고, 트레이더가
 *   「산금채와 특은채 중 어느 쪽이 우리 줄인가」를 묻게 된다. `guards/sector-label.test.ts`
 *   가 소스에서 덤프 이름을 찾으면 빨개진다.
 *
 * ⚠ 등급을 떼지 않는다 — 「은행채」가 아니라 「은행채 AAA」가 한 칸이다(CLAUDE.md).
 *   다만 **표기는 오너가 준 짧은 꼴**을 쓴다(「카드AA+」). 등급은 글자에 붙어 있다.
 */

/** 우리가 보는 섹터 **일곱**. 순서 = 화면에 서는 순서(신용 사다리 순). */
export const SECTOR_CODES = ['MSB', 'SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1'] as const

export type SectorCode = (typeof SECTOR_CODES)[number]

/** 기준선. 섹터 일곱과 **나란히 서지 않는다** — 스프레드를 재는 바닥이다. */
export const BASE_CODE = 'KTB' as const

/** 코드 → **화면에 쓰는 글자**. [OWNER 2026-11-04] 의 목록 그대로. */
const LABEL: Record<SectorCode | typeof BASE_CODE, string> = {
  KTB: '국고채',
  MSB: '통안',
  SPB: '공사채',
  KDB: '특은채',
  BD: '은행채',
  CARD: '카드AA+',
  OFB: '캐피탈AA-',
  CB1: '회사채AAA',
}

/** 덤프가 쓰는 이름들 — **화면에 나오면 안 되는 글자.** 가드가 이 목록을 읽는다.
 *
 * ⚠ 이 상수는 **금지어 목록이 아니라 지도의 반대쪽**이다. 가드는 이 글자가 «쓰이는 모양»
 *   (JSX 안의 글자·`label` 로 넘기는 글자)을 잡지, 이 파일 자신이나 주석을 잡지 않는다. */
export const DUMP_LABELS: Record<SectorCode | typeof BASE_CODE, string> = {
  KTB: '국고채',
  MSB: '통안증권',
  SPB: '공사채 AAA',
  KDB: '산금채 AAA',
  BD: '은행채 AAA',
  CARD: '카드채 AA+',
  OFB: '캐피탈채 AA-',
  CB1: '회사채 AAA',
}

/** 코드로 글자를 얻는다. **모르는 코드는 던진다** — 조용히 코드를 화면에 찍지 않는다. */
export function sectorLabel(code: string): string {
  const hit = (LABEL as Record<string, string>)[code]
  if (hit === undefined) {
    throw new Error(
      `섹터 코드 '${code}' 가 지도에 없다. lib/sectors.ts 의 LABEL 에 더하라 — ` +
        '코드를 그대로 화면에 찍으면 트레이더가 읽을 수 없다.',
    )
  }
  return hit
}

/** 덤프 줄(코드를 든 것)에서 **우리가 보는 일곱**만 골라 원래 순서로 세운다.
 *
 * ⚠ 덤프에 없는 코드는 **줄을 지우지 않고 `null` 자료로 세운다** —
 *   [OWNER] 「show the row as missing and report it; no substitutes」. */
export function bySector<T extends { code: string }>(
  rows: readonly T[],
): { code: SectorCode; label: string; row: T | null }[] {
  return SECTOR_CODES.map((code) => ({
    code,
    label: LABEL[code],
    row: rows.find((r) => r.code === code) ?? null,
  }))
}

/** 못 받은 코드 — 보고에 적는다. */
export function missingSectors<T extends { code: string }>(rows: readonly T[]): SectorCode[] {
  return SECTOR_CODES.filter((c) => !rows.some((r) => r.code === c))
}
