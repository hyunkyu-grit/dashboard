import { describe, expect, it } from 'vitest'
import { SRC_DIRS, sources } from './_source'

/* 말투는 **건조하게**, 계보는 **화면 밖으로**.
 *
 * [OWNER 2026-11-03] 「색은 우리가 맞고, **건조한 게 낫고**, **계보는 코이핀처럼** 하는 게
 * 낫고, 코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고 복제해 주는 게 좋아」
 *
 * ── 왜 가드가 둘인가 (「범위가 좁은 가드는 고친 자리만 지킨다」) ──────────────
 * 이 리포에서 되풀이된 결함 하나가 **고친 파일만 보는 가드**다. 그래서 둘로 나눈다:
 *   ① **쓸어 낸 화면**은 이름으로 못박는다 — 되돌아오면 바로 빨개진다.
 *   ② **남은 빚**은 수로 못박는다 — 「지금보다 늘지 않는다」. 다른 레인이 제 화면을
 *      쓸면 수가 줄고 시험은 **그대로 초록**이다. 늘리면 빨개진다.
 * ①만 두면 가드가 아홉 화면의 것이 되고, ②만 두면 고친 자리가 되돌아와도 수가 같아서
 * 안 걸린다. 둘이 서로를 메운다.
 *
 * ⚠ 이 파일은 `missing-glyph.test.ts` 처럼 **제 규칙을 글자로 들고 있다.** 규칙을 설명하는
 *   글이 검사에 걸리지 않도록, 훑는 쪽은 `ALLOW` 로 이 파일을 뺀다
 *   (`ban-list-read-as-code` 메모 — 「금지어를 설명한 글이 금지어로 잡힌다」).
 */

/** 2026-11-03 레인 3·2 가 쓸어 낸 화면. **되돌아오면 빨개진다.** */
const SWEPT = [
  // 레인 3 — 매크로 · 캘린더 · 커브
  'app/(shell)/macro/dash/page.tsx',
  'app/(shell)/macro/global/page.tsx',
  /* 2026-11-04 — `macro/transmission` 이 `macro/global` 로 합쳐졌다(라우트 폴더 삭제).
     ⚠ 이름을 **그냥 지우면** 쓸어 낸 자리가 가드 밖으로 나간다. 옮겨 간 코드가 사는
       두 파일을 **대신 넣는다** — 안 넣으면 「합치면서 가드를 벗는」 길이 생긴다.
     ★★★ 2026-11-09 창 스크롤 레인 — 그 둘이 **또 옮겼다.** [OWNER 2026-11-09] 「창에서
       스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로 `macro/dash`(본문 2,866px
       넘침)와 `macro/global`(2,199px)이 **여덟 화면**으로 갈렸다. 같은 규율로 **옮겨 간
       코드가 사는 파일을 전부** 넣는다 — 갈라지면서 가드를 벗는 길이 생기지 않게. */
  'app/(shell)/macro/decomp/AcmPanels.tsx',
  'app/(shell)/macro/_Spark.tsx',
  'app/(shell)/macro/ind/page.tsx',
  'app/(shell)/macro/fin/page.tsx',
  'app/(shell)/macro/moves/page.tsx',
  'app/(shell)/macro/policy/page.tsx',
  'app/(shell)/macro/decomp/page.tsx',
  'app/(shell)/macro/mpc/page.tsx',
  'app/(shell)/macro/_parts.tsx',
  'app/(shell)/cal/events/page.tsx',
  'app/(shell)/cal/auction/page.tsx',
  'app/(shell)/cal/policy/page.tsx',
  /* 2026-11-09 창 스크롤 레인 — `cal/events` 6,994px 을 질문으로 다섯으로 갈랐다
     ([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」). 옛 주소 둘은
     되보내기에서 **제 화면으로 돌아왔고**(그래서 위 둘이 다시 진짜 화면이다) 둘이 새로
     생겼다. ⚠ **새 화면을 여기 안 적으면 쓸어 낸 자리가 가드 밖으로 나간다** — 쪼개면서
     말투 규약을 벗는 길을 만들지 않는다. */
  'app/(shell)/cal/ust/page.tsx',
  'app/(shell)/cal/decisions/page.tsx',
  'app/(shell)/cal/_parts.tsx',
  'app/(shell)/curve/change/page.tsx',
  'app/(shell)/curve/vol/page.tsx',
  'app/(shell)/curve/_parts.tsx',
  // 레인 2 — 뉴스 · 크레딧
  'app/(shell)/news/live/page.tsx',
  /* 2026-11-09 창 스크롤 레인 — `news/live` 1,601px 에서 배관 둘이 나갔다. 새 화면 둘은
     **`news/live` 의 조각**이므로 같은 말투 규약을 받는다. */
  'app/(shell)/news/feeds/page.tsx',
  'app/(shell)/news/watch/page.tsx',
  'app/(shell)/news/_parts.tsx',
  'app/(shell)/curve/credit/page.tsx',
  'app/(shell)/credit/issuer/page.tsx',
  'app/(shell)/credit/_parts.tsx',
  /* 레인 5 — 「더 극단적으로 깎아라」(2026-11-04).
     ⛔ [job3 2026-11-06] `quotes/bonds/_Thickness.tsx` 는 kbond 은퇴로 파일째 지워졌다.
     `ai/soon`·`equities/soon` 은 **탭째 은퇴했다**(2026-11-06) — 「칸만 만들어두고
     안 하기로」(2026-11-03)가 한 걸음 더 간 것이다. 둘 다 이 목록에서 뺀다. */
  'app/(shell)/today/home/page.tsx',
  'app/(shell)/today/_parts.tsx',
  /* 레인 6 — 코이핀 `CURV`·`SPRD` 복제(2026-11-04). 오너가 센 일곱 중 둘이 말투였다:
     「큰 수 띠가 없습니다」·「설명 문단이 없습니다. 우리는 표 아래 둘 있습니다」.
     걷은 문단 **다섯**(겹치기 기본값 설명 · 휴장일 당김 · 못 세운 줄 · 쌍 행렬 캡션 ·
     판정어 문턱 캡션)과 계보 패널 하나. 문단이 말하던 사실은 **패널 머리 출처 한 줄**로
     옮겼다 — 지운 게 아니라 코이핀이 사실을 두는 자리로 옮긴 것이다. */
  'app/(shell)/curve/curve/page.tsx',
  'app/(shell)/curve/curve/CurveRows.tsx',
  'app/(shell)/curve/curve/Spreads.tsx',
  /* 레인 7 — 코이핀 `SPRD` **세 칸 틀**로 갈아엎음(2026-11-04). [OWNER] 「구성 자체를
     흔들어도 된다」. 행렬이 제 파일로 나왔으므로 말투도 여기서 같이 지킨다. */
  'app/(shell)/curve/curve/Matrix.tsx',
  /* ✅ **2026-11-09 창 스크롤 레인 — `news/archive` 와 `news/registry` 를 넣었다.**
     아래 ⚠ 가 안 넣은 까닭으로 적은 것은 「원장 접기가 남아 있어 `LINEAGE` 가 둘을 못
     가른다」였는데, 이 레인이 그 접기를 **펴서 제 화면으로 내보냈다**(`news/registry`·
     `news/watch`·`news/feeds`) ⇒ `news/archive` 의 `<Panel fold>` 가 **0개**가 됐고
     가를 것이 없다. 가드가 못 가르던 자리가 없어졌으니 **이름으로 못박는다.** */
  'app/(shell)/news/archive/page.tsx',
  'app/(shell)/news/registry/page.tsx',
]

/* ⚠ **`news/sentiment` 는 일부러 안 넣었다**(은퇴해서 파일이 없다). 앞 판은 여기에
 *   `news/archive` 도 같이 적혀 있었다 — 그 까닭은 위 ✅ 가 닫았다. 아래 글은 **왜 한때
 *   이름으로 못박지 않았는지**의 기록으로 남긴다. 둘 다 계보 패널
 *   (`원천` · `이 화면이 못 그리는 것`)은 빠졌지만 **원장 접기**가 남아 있다 —
 *   원천 건강 · 레지스트리 · 탐사 · 날짜별 재고 · 톤 점수 · 주제 나라 재배치.
 *   `rules/frontend.md` §세 층이 **원장을 접으라**고 적었고(「사람이 매일 볼 것이
 *   아니다」) 그건 계보가 아니라 **이 화면이 답하는 질문의 일부**다(「어느 원천이
 *   죽었나」). 아래 `LINEAGE` 는 `<Panel fold>` 를 통째로 집으므로 둘을 가르지 못한다
 *   ⇒ 이름으로 못박지 않고 **빚 천장**에만 둔다. 가드가 못 가르는 것을 가르는 척하면
 *   다음 사람이 원장을 펴 버린다(화면이 43항목짜리 문서가 된다). */

/* ⚠ **`macro/korea` 도 같은 까닭으로 안 넣었다**(2026-11-09). 창 스크롤 레인이 `macro/dash`
 *   를 넷으로 가를 때 「공표 엠바고 — 무엇을 왜 보류했나」가 그 화면으로 갔고, 캐논 §세 층이
 *   **원장은 접으라**고 해서 `<LineageRow>` + `<Panel fold>` 로 섰다. 위 `LINEAGE` 는
 *   그 둘을 통째로 집으므로 SWEPT 에 넣으면 「계보 패널이 없다」가 빨개진다 — 그런데 이것은
 *   계보가 아니라 **증거**다: ECOS 의 `date` 는 관측 기간이고 공표 시각이 아니라서, 「날짜만
 *   보고 그리지 않았다」는 주장은 화면에 원장이 있어야 주장이 된다.
 *   ⇒ `news/archive` 와 **같은 처분**: 이름으로 못박지 않고 **빚 천장**에만 둔다.
 *   ⚠ 그래서 그 화면의 말투는 **기계가 안 지킨다.** 천장을 올리지 않았으므로 다른 레인이
 *     원장을 하나 더 펴면 그 레인이 빨개진다 — 이 레인이 천장의 여유 한 칸을 썼다. */

/** 이 파일 자신은 규칙을 **글자로** 들고 있어 훑으면 제 규칙에 걸린다. */
const ALLOW = ['guards/dry-and-lineage.test.ts']

/** 설명하는 말끝. 명사로 끝내는 것이 규약이다(`rules/frontend.md` 「말투 — 건조하게」). */
const PROSE = /(이에요|예요|에요|어요|입니다|습니다|합니다|합니까|세요)/

/** 계보를 화면에 세우는 모양 셋. 패널 제목과 줄 부품을 같이 본다. */
const LINEAGE = [/<LineageRow>/, /이 화면이 못 그리는 것/, /<Panel\s+fold/, /fold\b[\s\S]{0,80}title="원천"/]

/** 2026-11-04 실측 — 계보가 아직 선 파일 수. **늘리지 마라.** 줄이면 이 수를 내려 적는다.
 *  17 → 11 (레인 5 가 `ai/soon`·`equities/soon` 의 `LineageRow` 를 걷었고, 그 사이 다른
 *  레인들이 `flow`·`fx`·`scan` 쪽을 줄였다) → **10**(레인 6 이 `curve/curve` 의
 *  「이 화면이 못 그리는 것」을 걷었다). 남은 열은 아래 이름으로 뜬다.
 *  → **9**(2026-11-09 창 스크롤 레인이 `news/archive` 의 `LineageRow` + 접기 넷을 걷어
 *  제 화면 셋으로 내보냈다 — 펼쳐서 나갔으므로 다른 파일에 접기가 늘지 않았다). */
const LINEAGE_DEBT_CEILING = 9

function swept() {
  const want = new Set(SWEPT)
  const got = sources(['.tsx']).filter((f) => want.has(f.rel.replace(/\\/g, '/')))
  return got
}

describe('말투 — 건조하게', () => {
  it('쓸어 낸 파일을 다 찾는다 — 이름이 바뀌면 가드가 조용히 빈다', () => {
    expect(swept().map((f) => f.rel.replace(/\\/g, '/')).sort()).toEqual([...SWEPT].sort())
  })

  it('쓸어 낸 화면이 설명하는 문장을 쓰지 않는다', () => {
    const bad: string[] = []
    for (const f of swept()) {
      f.code.split('\n').forEach((line, i) => {
        if (PROSE.test(line)) bad.push(`${f.rel.replace(/\\/g, '/')}:${i + 1}`)
      })
    }
    expect(bad, `명사로 끝내라: ${bad.join(' · ')}`).toEqual([])
  })

  it('판정어도 명사로 끝난다 — 「1년 레인지 위쪽이에요」가 아니라 「1년 레인지 위쪽」', () => {
    const curve = sources(['.ts']).find((f) => f.rel.replace(/\\/g, '/') === 'lib/curve.ts')
    expect(curve, 'lib/curve.ts 를 못 찾음').toBeTruthy()
    const words = /RANGE_WORDS = \[([\s\S]*?)\] as const/.exec(curve!.code)
    expect(words, 'RANGE_WORDS 를 못 찾음').toBeTruthy()
    expect(PROSE.test(words![1] as string)).toBe(false)
  })
})

describe('계보 — 화면에서 뺀다', () => {
  it('쓸어 낸 화면에 계보 패널이 없다', () => {
    const bad: string[] = []
    for (const f of swept()) {
      const hit = LINEAGE.filter((re) => re.test(f.code))
      if (hit.length > 0) bad.push(`${f.rel.replace(/\\/g, '/')} ×${hit.length}`)
    }
    expect(bad, `계보는 화면 밖으로: ${bad.join(' · ')}`).toEqual([])
  })

  it('남은 빚이 늘지 않는다 — 줄면 천장을 내려 적는다', () => {
    const want = new Set(SWEPT)
    const files = sources(['.tsx']).filter((f) => {
      const rel = f.rel.replace(/\\/g, '/')
      return !want.has(rel) && !ALLOW.includes(rel) && !/\.test\.tsx?$/.test(rel)
    })
    const debt = files.filter((f) => LINEAGE.some((re) => re.test(f.code)))
    const names = debt.map((f) => f.rel.replace(/\\/g, '/')).sort()
    expect(
      debt.length,
      `계보가 선 파일 ${debt.length}개 — 천장 ${LINEAGE_DEBT_CEILING}: ${names.join(' · ')}`,
    ).toBeLessThanOrEqual(LINEAGE_DEBT_CEILING)
  })

  it('훑는 뿌리에 화면 디렉터리가 들어 있다 — 범위가 좁으면 가드가 거짓 초록을 준다', () => {
    expect(SRC_DIRS).toContain('app')
    expect(sources(['.tsx']).length).toBeGreaterThan(SWEPT.length)
  })
})
