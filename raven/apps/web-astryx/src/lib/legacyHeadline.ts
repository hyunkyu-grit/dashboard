/* 그날 나간 글(HTML)에서 **머리글과 미 국채 변화**를 꺼내는 자 — 순수 함수만.
 *
 * ★ 왜 따로 떼어 뒀나: `app/(shell)/today/_brief.ts` 는 `node:fs` 와 `@/` 별칭에 묶여 있어
 *   시험이 못 부른다. 이 파일은 **글자만** 받으므로 `apps/web/guards/` 의 vitest 가
 *   상대경로로 그대로 부른다(`legacy-headline.test.ts`).
 *
 * ⚠ **산문을 뜯는다 — 그래서 자를 좁게 둔다.** 뜯는 대상은 모델이 쓴 문장이 아니라
 *   imx-brief 의 **코드가 찍는 「Key Numbers」 줄**이다(판형이 고정이다). 그래도 판형이
 *   바뀌면 못 읽을 수 있으므로 **못 읽으면 빈손으로 돌려준다** — 부르는 쪽이 자리표를
 *   세운다. 틀린 수를 조용히 그리지 않는다.
 */

/** 태그를 떼고 공백을 한 칸으로 줄인 **글자만**. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;?/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 첫 문장 — 한국어 종결 `다` 뒤에 **공백이나 끝**이 오는 자리에서 끊는다.
 *
 * ★★★ **따옴표 안은 세지 않는다.** 머리글에는 인용이 흔하고(`무살렘 "인상 필요하다 본다"`)
 *   그 안의 `다` 에서 끊으면 머리글이 토막난다 — 시험이 그 자리를 지킨다.
 * 종결이 없으면(`美 CPI … +10.8bp`) **줄 전체가 한 문장**이다.
 */
export function firstSentence(text: string): string {
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    if (c === '"' || c === '“' || c === '”' || c === "'") {
      quoted = !quoted
      continue
    }
    if (quoted || c !== '다') continue
    const next = text[i + 1]
    if (next === undefined || /\s/.test(next)) return text.slice(0, i + 1)
  }
  return text
}

/**
 * 옛 글만 있는 날의 **머리글** — 그날 글의 첫 줄에서 꼬리표를 뗀다.
 *
 * 실측 2026-11-18 (장전 글 아홉 장):
 *   `[11/11(수) 아침 시황] : 美 CPI 예상 상회에 2년물 +17.6bp, 10년물 +10.8bp`
 *      → 꼬리표가 **이미 머리글을 끊어 준다** ⇒ 뒤쪽 전부가 머리글이다(문장 자르기 없음).
 *   `원화 FICC 브리핑 — 장전 11월 10일 ▶ 유가 급락에 … 10년이 앞섰다 미국 국채 - 2년 …`
 *      → `▶` 뒤에 머리글과 본문이 **붙어 있다** ⇒ 첫 문장에서 끊는다.
 */
export function legacyHeadline(html: string): string {
  const line = plainText(html).split(/[■\n]/)[0] ?? ''
  const tagged = line.match(/^\[[^\]]*\]\s*:\s*(.+)$/)
  if (tagged?.[1]) return tagged[1].trim()
  const arrow = line.indexOf('▶')
  return firstSentence(arrow >= 0 ? line.slice(arrow + 1) : line).trim()
}

/** 그날 글이 적은 **미 국채 테너별 전일 대비**(bp). */
export type TenorBar = {tenor: string; bp: number}

/** 그림에 세우는 테너 — 그날 글에 있는 것만 선다. */
const TENORS = [2, 5, 10, 30] as const

/*  `2년 4.804%(-3.0bp)` 와 `- 2년 4.561% (+5.0bp)` 두 판형을 함께 받는다.  */
const TENOR_RE = /(\d+)\s*년\s*[\d.,]+\s*%\s*\(\s*([+-]?[\d.]+)\s*bp\s*\)/g

/**
 * 그날 글의 **미 국채 토막**에서 테너별 변화를 꺼낸다.
 *
 * ⚠ 토막을 **좁게 자른다** — 같은 글에 국고(한국) 수가 함께 있어서, 글 전체를 훑으면
 *   한국 수가 미 국채 막대로 들어간다. 머리말(`美 국채`·`미국 국채`) 뒤 260자만 본다.
 * ⚠ **30년은 옛 판형에만 있다**(실측: 2026-11-10 까지. 11-11 부터의 Key Numbers 줄은
 *   2년·10년·2s10s 셋이다). 없는 테너는 **안 그린다** — 0 으로 채우지 않는다.
 */
export function ustBars(html: string): TenorBar[] {
  const text = plainText(html)
  const at = Math.max(text.indexOf('美 국채'), text.indexOf('미국 국채'))
  if (at < 0) return []
  const seg = text.slice(at, at + 260)
  const out: TenorBar[] = []
  TENOR_RE.lastIndex = 0
  for (let m = TENOR_RE.exec(seg); m !== null; m = TENOR_RE.exec(seg)) {
    const n = Number(m[1])
    const bp = Number(m[2])
    if (!TENORS.includes(n as (typeof TENORS)[number])) continue
    if (!Number.isFinite(bp)) continue
    if (out.some((b) => b.tenor === `${n}Y`)) continue
    out.push({tenor: `${n}Y`, bp})
  }
  return out.sort((a, b) => Number.parseInt(a.tenor, 10) - Number.parseInt(b.tenor, 10))
}
