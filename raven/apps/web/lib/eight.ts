/* 우리가 보는 크레딧 — **여덟**. 그리고 **「무위험」이라는 낱말을 화면에서 지우는 곳.**
 *
 * [OWNER 2026-11-03] 「우리가 보는 크레딧은 **국고채 · 통안채 · 공사채 AAA · 산금채 AAA ·
 * 은행채 AAA · 카드채 AA+ · 캐피탈채 AA- · 회사채 AAA** 의 각 테너들만 확인하고 나머지는
 * 별로 관심 없음」 (`CLAUDE.md` §우리가 보는 크레딧 — 여덟).
 *
 * ★★ [OWNER 2026-11-03 · 정정 ①] 나머지는 **숨기는 것이 아니라 뺀다.** 「숨긴 것은 다음
 *    사람이 다시 꺼내 놓는다」. 되돌리려면 아래 `EIGHT` 한 줄이다.
 *
 * ★★★ [OWNER 2026-11-03 · 정정 ②] 「**무위험이라는 표현 자체를 없애.** 걍 국고채랑
 *     통안채만 무위험이지.」 — 엔진이 `cls: '무위험'` 으로 주더라도 **그 글자를 사람에게
 *     보여 주지 않는다.** 원천 값은 코드 안에만 있고 화면에는 우리 이름이 선다.
 *
 * ── 앞 판정이 틀렸다 (실측으로 뒤집힘) ──────────────────────────────────────
 * 이 세션이 먼저 「국고채·통안채·공사채 셋이 전부 `무위험` 으로 들어온다」고 적었다.
 * **틀렸다.** 이름을 세어 보니(실측 2026-11-03 · `무위험` 158건) 그 묶음은 거의 전부
 * **공사·지방·특수채**다:
 *     한국전력공사 21 · 농협중앙회 16 · 한국가스공사 13 · 인천도시공사 12 ·
 *     경기주택도시공사 10 · 한국토지주택공사 9 · 한국도로공사 8 · 서울특별시 ·
 *     대구광역시 · 경기도 · 한국중부발전 · 외국환평형기금채권 …
 * 국고채권은 **1건**(「국고이자」)이고 통안증권은 **0건**이다. 즉 「무위험」은 틀린 이름일
 * 뿐 아니라 **무엇이 들었는지도 안 말하는** 이름이었다. ⇒ 이름으로 가른다.
 *
 * ── 가르는 규칙은 «글자가 분명한 것»만 ──────────────────────────────────────
 * 오너: 「추측해서 배정하지 마라」. 그래서 종목 이름이 대놓고 말하는 것만 집는다.
 * 못 집은 것은 **배정하지 않고** 「가름 못 함」으로 두고, 화면이 그 건수를 적는다.
 * 「0」과 「아직 못 잰다」를 섞지 않는다 — 분류에서도 같은 규칙이다.
 */

/* ══ 원천의 계열 글자 → 우리 이름 ═════════════════════════════════════════════
 * ⚠ 왼쪽(열쇠)이 **엔진의 글자**이고 오른쪽이 **화면의 글자**다. 왼쪽을 화면에 그대로
 *   내보내면 「무위험」·「캐피탈」 같은 남의 말이 샌다. */
const BY_CLASS: Readonly<Record<string, string>> = {
  은행채: '은행채',
  카드채: '카드채',
  /** 엔진은 「채」를 안 붙인다. 오너의 낱말은 「캐피탈채」다. */
  캐피탈: '캐피탈채',
  회사채: '회사채',
  MBS: 'MBS',
}

/** 이름으로 가르는 계열 — 엔진의 묶음이 **섞여 있어서** 그대로 쓸 수 없는 둘. */
const SPLIT_BY_NAME = new Set(['무위험', '특은채'])

/**
 * 종목 이름 규칙. **위에서부터** 맞는 첫 줄이 이긴다 — 넓은 규칙(`공사|공단`)이 맨 아래다.
 *
 * ★ 이 목록이 「가를 수 있는 것」의 전부다. 늘리는 것은 **이름이 대놓고 말할 때**만이고,
 *   「아마 공사채일 것」은 까닭이 아니다.
 */
const BY_NAME: readonly { rx: RegExp; sector: string }[] = [
  { rx: /^국고/, sector: '국고채권' },
  { rx: /^통안/, sector: '통안증권' },
  /* 특은채 셋은 발행기관이 셋뿐이고 이름이 그대로 말한다(실측: 한국산업은행 20 ·
     IBK기업은행 12 · 한국수출입은행 3). 오너의 여덟이 「산금채 AAA」라고 콕 집으므로
     「특은채 ⊇ 산금채」로 뭉뚱그리면 여덟이 여덟이 아니게 된다. */
  { rx: /^한국산업은행/, sector: '산금채' },
  { rx: /^(IBK기업은행|중소기업은행)/, sector: '중금채' },
  { rx: /^한국수출입은행/, sector: '수은채' },
  /* 이름 어디에든 `공사`·`공단` 이 있으면 공사채다. 「끝에만」으로 좁혔더니
     「부산교통공사녹」·「한국자산관리공사사」처럼 꼬리가 붙은 이름을 놓쳤다(실측). */
  { rx: /(공사|공단)/, sector: '공사채' },
]

/** 이름으로도 못 가른 줄. **「무위험」이 아니다** — 무엇인지 모른다는 뜻이다. */
export const UNSORTED = '가름 못 함'

/**
 * 등급이라는 **개념이 없는** 계열. 「미상」(모른다)과 섞지 않는다 — 국고채권·통안증권은
 * 신용등급을 안 받는 것이지 등급을 못 읽은 것이 아니다. 캐논의 「0 과 아직 못 잰다를
 * 섞지 않는다」가 분류 축에서도 같은 모양으로 선다.
 */
const UNRATED = new Set(['국고채권', '통안증권'])

/** 등급이 비었을 때 적는 글자. 「없다」가 아니라 「못 읽었다」다. */
export const GRADE_UNKNOWN = '미상'

/**
 * 화면에 설 **계열 이름**. 원천의 `cls` 는 여기서 끝나고 밖으로 안 나간다.
 *
 * @param cls  엔진의 계열 글자(`무위험`·`특은채`·`은행채`…)
 * @param name 종목 이름. 가르는 데 쓰는 **유일한** 단서다.
 */
export function sectorOf(cls: string | null | undefined, name: string | null | undefined): string {
  const c = cls ?? ''
  if (SPLIT_BY_NAME.has(c)) {
    const n = name ?? ''
    for (const rule of BY_NAME) if (rule.rx.test(n)) return rule.sector
    /* 특은채는 원천 이름이 **틀리지는 않았다** — 좁히지 못했을 뿐이라 그대로 둔다.
       「무위험」은 틀린 이름이므로 못 좁히면 `가름 못 함` 이다. */
    return c === '특은채' ? '특은채' : UNSORTED
  }
  return BY_CLASS[c] ?? c ?? UNSORTED
}

/**
 * 화면에 설 **한 칸** — [OWNER] 「섹터가 아니라 섹터+등급이 한 칸이다」.
 * 등급이 없는 계열(국고채권·통안증권)은 계열만 적는다.
 */
export function sectorKey(
  cls: string | null | undefined,
  name: string | null | undefined,
  rt: string | null | undefined,
): string {
  const sector = sectorOf(cls, name)
  if (UNRATED.has(sector)) return sector
  return `${sector} ${rt || GRADE_UNKNOWN}`
}

/* ══ 여덟 ═════════════════════════════════════════════════════════════════════ */

/** 한 칸 = 계열 + 등급. `grade: null` 은 **등급 축이 없는** 계열이다(아무 등급이나가 아니다). */
export type EightEntry = { sector: string; grade: string | null }

/** 되돌리는 자리는 **여기 한 곳**이다. */
export const EIGHT: readonly EightEntry[] = [
  { sector: '국고채권', grade: null },
  { sector: '통안증권', grade: null },
  { sector: '공사채', grade: 'AAA' },
  { sector: '산금채', grade: 'AAA' },
  { sector: '은행채', grade: 'AAA' },
  { sector: '카드채', grade: 'AA+' },
  { sector: '캐피탈채', grade: 'AA-' },
  { sector: '회사채', grade: 'AAA' },
]

/** 여덟을 사람이 읽는 한 줄로. 화면이 「무엇이 기본인가」를 말할 때 쓴다. */
export const EIGHT_TEXT = EIGHT.map((e) => (e.grade ? `${e.sector} ${e.grade}` : e.sector)).join(
  ' · ',
)

/** 우리가 보는 여덟에 드는 줄인가. */
export function inEight(
  cls: string | null | undefined,
  name: string | null | undefined,
  rt: string | null | undefined,
): boolean {
  const sector = sectorOf(cls, name)
  const grade = rt || GRADE_UNKNOWN
  return EIGHT.some((e) => e.sector === sector && (e.grade == null || e.grade === grade))
}

/* ══ 가른 결과를 세는 것 ══════════════════════════════════════════════════════
 * ⚠ 캐논 「화면은 셈하지 않는다 — 집계는 한 곳」. 그래서 **화면이 아니라 여기서** 센다.
 *   화면은 이 함수가 낸 줄을 그대로 적는다. 「조용히 줄면 안 된다」(오너)의 손이다. */

export type SectorTally = { sector: string; n: number; grades: string }

/**
 * 계열별 건수. 큰 쪽부터. **못 가른 것을 빼지 않는다** — 그게 이 표의 요점이다.
 *
 * `grades` 는 그 계열 안의 등급 분포를 글자로 — 「무엇이 들었나」를 묻는 사람에게
 * 수를 한 번 더 보이는 자리다.
 */
export function tallyBySector(
  offers: readonly { cls?: string | null; name?: string | null; rt?: string | null }[],
): SectorTally[] {
  const bySector = new Map<string, Map<string, number>>()
  for (const o of offers) {
    const sector = sectorOf(o.cls, o.name)
    const grade = o.rt || GRADE_UNKNOWN
    const g = bySector.get(sector) ?? new Map<string, number>()
    g.set(grade, (g.get(grade) ?? 0) + 1)
    bySector.set(sector, g)
  }
  return [...bySector.entries()]
    .map(([sector, g]) => ({
      sector,
      n: [...g.values()].reduce((a, b) => a + b, 0),
      grades: [...g.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v}`)
        .join(' · '),
    }))
    .sort((a, b) => b.n - a.n || a.sector.localeCompare(b.sector, 'ko'))
}

/* ══ 격자 줄 이름 고치기 ══════════════════════════════════════════════════════
 * 위 격자(`components/charts/CreditLadder.tsx`)는 `lib/credit.ts::ladderGrid` 가 낸
 * `label` 을 그대로 그리고, 그 글자가 「무위험 AAA」다. 두 파일 다 **이 레인 밖**이라
 * (차트는 레인 C · `lib/credit.ts` 는 여러 화면이 같이 쓴다) 화면이 **넘기기 전에**
 * 이름만 고친다.
 *
 * ⚠ 격자의 줄은 **오퍼가 아니라 엔진 버킷**이라 이름으로 못 가른다 — 한 줄 안에
 *   공사채·지방채·발전사·농협이 섞여 있다. 그래서 여기서는 **가르지 않고**, 틀린 이름을
 *   «무엇이 섞였는지 말하는» 이름으로 바꾸기만 한다. 제대로 된 고침은 `lib/credit.ts`
 *   에서 버킷을 쪼개는 것이고 그건 다른 레인의 일이다.
 */
export const MIXED_BUCKET = '공사·지방·특수채'

export function fixBucketLabel(label: string): string {
  return label.startsWith('무위험') ? label.replace('무위험', MIXED_BUCKET) : label
}
