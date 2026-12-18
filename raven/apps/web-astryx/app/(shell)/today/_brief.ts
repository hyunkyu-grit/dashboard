import {MISSING, type Good, todayStamp} from '@/lib/format'
import {readArchive, readLatestMorningView, readMorningView} from '@/lib/data'
import type {ArchiveEntry, MorningView} from '@/lib/ficcArchiveTypes'
import {
  closeScoreboard,
  readFlowFutures,
  readSnapshot,
  v2,
  type ScoreRow,
  type SnapRow,
} from '@/app/(shell)/today/_data'
import {auctionView, eventsView, policyView, withCalExtras} from '@/app/(shell)/cal/_data'
import {legacyHeadline, plainText, type TenorBar, ustBars} from '@/src/lib/legacyHeadline'
import {curveTag, missingWeekdays, type CurveTag} from '@/src/lib/briefTable'
import type {Universe} from '@/app/(shell)/today/_data'

/* TODAY 의 **한 자료 창구** — 장전 한 장과 아카이브가 **같은 꼴**을 읽는다.
 *
 * [OWNER 2026-11-18] 「오늘부터 브리프를 **구조화된 자료**로 두고 두 화면을 거기서 그린다」.
 *
 * ── 2026-11-23 재설계 ────────────────────────────────────────────────────────
 * ★★★ **시장 수는 한 원천에서 한 번만 나온다**(SNAPSHOT). 앞판은 같은 수가 **네 자리**에
 *   섰다 — 사실 줄 칩 · `key_numbers` 글줄 · 수 타일 격자 · 산문. 앞의 셋이 전부
 *   `factTiles()` 하나에서 나왔고 그 하나가 `preScoreboard`(brief_intraday) 와
 *   `fx_bbg` 를 섞고 있었다 ⇒ `factTiles`·`factRow`·`facts`·`keyNumbers` 를 **지우고**
 *   `today_snapshot` + `curve_hist`(국고 3Y) + `flow_futures`(외국인 3선) 셋만 읽는다.
 * ★★★ **지난 날 글에는 수를 안 붙인다.** 덤프는 **오늘치 한 장**이라 2026-11-13 글 옆에
 *   오늘 수를 세우면 그 수는 그날 수인 척한다. `?d=` 로 옛 글을 열면 SNAPSHOT·LOOKING
 *   AHEAD·근거 그림이 **통째로 빠진다**(`isLatest`).
 * ★ 밤사이 줄은 `obj.top4`(모델이 쓴 한 줄 문장 넷)다. `key_numbers` 는 **안 쓴다** —
 *   SNAPSHOT 과 같은 수를 글자로 한 번 더 적는 줄이다.
 *
 * ★ 지어내지 않는다 — 이 파일은 **이미 있는 것을 모으기만** 한다:
 *     · 글(머리 · 밤사이 넷 · 칸별 문단 · Rates View · 읽은 기사) — `view.json`(imx-brief)
 *     · 수 — 우리 덤프 `today_snapshot.json` · `curve_hist.json` · `flow_futures.json`
 *     · 앞일 — 일정 창구(`cal/_data`)의 주 격자
 *     · 옛 글 — 텔레그램으로 나간 HTML 그대로(`ficc_*.html`)
 */

/** 수 한 칸 — 이름 · 수준 · 부호 붙은 변화. **글자는 여기서 짓고 화면은 안 짓는다.** */
export type SnapCell = {
  key: string
  label: string
  /** 이미 글자로 만든 수준(단위 포함). */
  value: string
  /** 색을 고르는 **날 수**. 글자가 아니라 이것이 `toneOf` 로 간다. */
  delta: number | null
  /** 이미 글자로 만든 변화(부호·단위 포함). 없으면 빈 글자. */
  deltaText: string
  /**
   * 이 줄에 **변화라는 것이 있나.**
   *
   * ★ `false` 와 「못 쟀다」는 다르다. 외국인 순매수는 **그날 센 수**라 전일 대비라는
   *   것이 애초에 없다 — 거기에 `-` 를 찍으면 수 옆에 **빼기표처럼** 서고(실측
   *   2026-11-23 스샷) 「못 받았다」로도 읽힌다. 못 잰 칸은 `true` + 빈 글자다.
   */
  hasDelta: boolean
  /** 우리에게 어느 쪽이 좋은가 — **덤프가 적어 둔 것을 그대로** 쓴다. */
  good: Good
  /** 이 줄의 기준일. */
  asof: string | null
  /** 그 칸만 날이 다를 때의 꼬리말. 없으면 빈 글자. */
  note: string
}

export type SnapGroup = {id: string; title: string; cells: SnapCell[]}

export type Story = {head: string; title: string; url: string}

export type BriefSection = {
  id: string
  title: string
  /** 문단 하나이거나 글머리 목록이다 — 둘을 섞지 않는다. */
  text: string
  items: string[]
}

/** 슬리브 한 줄 — 오른쪽 칸의 다섯 줄 가운데 하나. */
export type Sleeve = {
  id: string
  /** 화면 글자 — 듀레이션 · 커브 · 플라이 · 스프레드 · 크레딧. */
  title: string
  call: string
  instrument: string
  /** 근거 토큰의 **값 글자**(`-11.5bp`). 생성기가 찍어 보낸 것이고 화면이 다시 안 셈한다. */
  keyText: string
  /** 90자 한 줄 — **말풍선**으로 간다(줄에 다 적으면 다섯 줄이 열다섯 줄이 된다). */
  why: string
  /** 「뷰 없음」인가. 빠진 것이 아니라 **값**이다. */
  none: boolean
  /** **본 콜**이 이 슬리브인가 — 띠에서 뺀다(위에 이미 큰 글자로 서 있다). */
  isMain: boolean
}

/** 앞일 한 줄 — 「오늘」·「이번 주」. */
export type AheadLine = {id: string; label: string; items: string[]}

export type Brief = {
  day: string
  headline: string
  /** 결손 — 머리글에 섞지 않고 **배지**로 세운다(「어제 국고 10Y 미수신」). */
  gaps: string[]
  /** 이 글이 **가장 최근 글**인가. 아니면 수·앞일을 안 붙인다(위 ★★★). */
  isLatest: boolean
  /** 시장 수 — **이 화면에서 수가 서는 유일한 자리**다. */
  snapshot: SnapGroup[]
  /** SNAPSHOT 전체의 기준일(= 야간 스냅의 `asof`). 칸마다 다시 안 적는다. */
  snapAsof: string | null
  /** 밤사이 — `obj.top4` 한 줄 문장 넷. 못 뽑은 날은 빈 배열이고 `summary` 가 선다. */
  overnight: string[]
  /** `top4` 가 없는 날의 되물림 — 한 문단. 둘 다 없으면 빈 글자. */
  summary: string
  themes: string[]
  /** READ 칸 안쪽에 **펴 둔 채로** 서는 그날 글. 접는 손잡이를 쓰지 않는다. */
  sections: BriefSection[]
  rates: {call: string; thesis: string; rationale: string[]; invalidation: string} | null
  /**
   * 슬리브 다섯. **옛 날에는 `null`** 이다(2026-11-23 이전 아홉 장) — 그때는 화면이
   * 「이전 형식」이라 적는다. 빈 다섯으로 꾸미면 「뷰 없음 다섯」과 구별이 안 된다.
   */
  sleeves: Sleeve[] | null
  /** Rates View 의 **근거 그림** 두 막대 — 밤사이 美 2년 대 어제 국고 3년(bp). */
  evidence: {ust2: number | null; ktb3: number | null} | null
  stories: Story[]
  ahead: AheadLine[]
  /** 옛 글은 **쪼개지 않는다** — 나간 그대로의 HTML 을 그대로 싣는다. */
  legacyHtml: string | null
  /** 숫자 게이트 — 그날 글이 검증을 지났나. **ⓘ 뒤로 간다**(읽는 이의 칸이 아니다). */
  gate: {ok: number | null; total: number | null; flagged: number}
}

/** 자리 고정 소수 — 화면이 `toFixed` 를 직접 부르지 않게 한 곳에 둔다. */
const fmtNum = (v: number, d: number) =>
  v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d})

/** 단위 꼬리 — **`%`·`bp` 만** 남긴다(줄 이름이 이미 말하는 `pt`·`원`은 안 적는다). */
const unitTail = (u: string) => (u === '%' || u === 'bp' ? u : '')

const signedText = (v: number | null, digits: number, unit: string) =>
  v == null ? '' : `${v > 0 ? '+' : ''}${fmtNum(v, digits)}${unit}`

/**
 * 수준의 소수 자리 — **단위가 정한다.** 하나만 예외다.
 *
 * 걸린 것: `dxy` 는 덤프 단위가 `pt` 지만 앞판 화면이 **103.807**(세 자리)로 섰다. 단위
 * 규칙에 맡기면 `103.81` 이 되고 그건 **디자인 수정에서 수가 바뀌는 일**이다.
 */
const LEVEL_DIGITS: Record<string, number> = {dxy: 3}
const levelDigitsOf = (id: string, unit: string): number =>
  LEVEL_DIGITS[id] ?? (unit === '%' ? 3 : unit === 'bp' ? 1 : 2)

/** 변화의 소수 자리 — bp 는 한 자리, 나머지는 두 자리(앞판 `factTiles` 와 같은 분기). */
const deltaDigitsOf = (unit: string): number => (unit === 'bp' ? 1 : 2)

function cellOfSnap(r: SnapRow): SnapCell {
  const d = levelDigitsOf(r.id, r.unit)
  return {
    key: r.id,
    label: SHORT_LABEL[r.id] ?? r.label,
    value: r.now == null ? MISSING : `${fmtNum(r.now, d)}${unitTail(r.unit)}`,
    delta: r.delta,
    deltaText: signedText(r.delta, deltaDigitsOf(r.deltaUnit), unitTail(r.deltaUnit)),
    hasDelta: true,
    good: r.good,
    asof: r.asof,
    note: '',
  }
}

/** 국고 3년 — 장마감 점수판의 그 줄을 **고르기만** 한다(다시 셈하지 않는다). */
function cellOfScore(rows: readonly ScoreRow[], label: string, key: string): SnapCell | null {
  const r = rows.find((x) => x.label === label)
  if (!r || r.level == null) return null
  return {
    key,
    label: r.label,
    value: `${fmtNum(r.level, r.levelDigits)}${unitTail(r.levelUnit)}`,
    delta: r.delta,
    deltaText: signedText(r.delta, r.deltaDigits, unitTail(r.deltaUnit)),
    hasDelta: true,
    good: r.good,
    asof: r.asof,
    note: '',
  }
}

/**
 * 외국인 **3년 국채선물 일별 순매수**(계약).
 *
 * ★★★ **기준일을 칸에 적는다.** 장전 글의 날보다 **하루 앞**이 마지막 장이고(11-23 장전은
 *   11-20 종가를 본다) 그 날짜를 안 적으면 두 수가 한 이름으로 선다 — 그날 글의 Rationale
 *   II 는 **11-19 치 `+12,827`** 을 적고 덤프의 11-20 은 `+12,541` 이다. [OWNER] 둘 다
 *   그대로 둔다(한쪽을 조용히 고치지 않는다) ⇒ **화면이 내는 수는 덤프의 것 하나**이고
 *   기준일을 달고 선다. 글의 수는 **그 문장 안에서만** 산다.
 *   고칠 자리는 이 화면이 아니라 `imx-brief/brief/ficc_tokens.py` 다(3단계).
 *
 * ★★★ **파생 금리를 내지 않는다** [OWNER 2026-11-20]. `flow_futures.json` 의 값 쪽은
 *   **롤 조정된 연속 가격**이라 수익률로 바꾸면 오차가 10선 57bp · 3선 174bp 까지 난다.
 *   이 칸이 세우는 것은 **계약 수**뿐이고 그것은 셈이 아니라 **세는 것**이다.
 */
function cellOfFut3Y(day: string): SnapCell | null {
  const f = readFlowFutures()
  const series = f?.series['3선']?.외국인
  if (!f || !series) return null
  //   그날 **앞**의 마지막 장 — 날짜 글자가 `YYYY-MM-DD` 라 글자 비교로 순서가 맞다.
  let i = -1
  for (let k = 0; k < f.dates.length; k += 1) {
    const d = f.dates[k]
    if (d !== undefined && d < day) i = k
  }
  const v = i < 0 ? null : (series[i] ?? null)
  if (v == null) return null
  return {
    key: 'fut3y',
    label: SHORT_LABEL.fut3y as string,
    /*  ★★★ **단위를 값 칸에 넣지 않는다** [OWNER 2026-11-23 후속]. 앞판은 `f.unit`
        (「계약」)을 수 뒤에 붙였고, 그 한 줄 때문에 수준 글자가 **72.7px**(3년 최악
        `+27,304계약` 은 **77.2px**)이 되어 제 슬롯을 넘쳤다 — 지금 안 닿는 것은 그 줄의
        이름이 짧아서일 뿐이고, 값이 커지거나 이름이 길어지면 닿는다.
        ⇒ 수만 담는다. 단위는 **패널 ⓘ** 가 적는다(`unitTail` 이 `원`·`pt` 를 빼는 그 규칙과
          같은 갈래다 — 「줄 이름이 이미 말하는 단위는 값 칸에 안 적는다」).
        ⚠ 단위 슬롯을 따로 세우는 안은 **폭이 안 나온다**(실측: 이름 칸이 32~43px 로 줄어
          최장 이름 49.8px 이 접힌다). 그 길은 한 줄에 하나로 바꿀 때나 열린다. */
    value: `${v > 0 ? '+' : ''}${v.toLocaleString('en-US')}`,
    delta: null,
    deltaText: '',
    //   센 수다 — 전일 대비라는 것이 없다(위 `hasDelta` 의 ★).
    hasDelta: false,
    /*  수급은 **좋/나쁨이 없다** — 외국인이 사는 것이 우리 북에 좋은지는 포지션이 정하고
        이 화면은 포지션을 모른다. 덤프의 다른 「우리 포지션이 아닌」 줄과 같은 처분이다. */
    good: 'none',
    asof: f.dates[i] ?? null,
    /*  ★ 기준일은 **블록과 다를 때만** 꼬리말로 단다(`snapshotOf` 가 단다). 늘 달면
        400px 칸에서 이름·수·날짜가 **세 줄로 접히고**(실측 2026-11-23) 날짜가 패널
        머리의 그것과 똑같은 날에도 선다. 날은 `asof` 로 들고 있으므로 안 잃는다. */
    note: '',
  }
}

/** 2s10s — 두 수준의 차. **같은 블록·같은 날**이라 섞이지 않는다. */
function cellOf2s10s(two: SnapRow | undefined, ten: SnapRow | undefined): SnapCell | null {
  if (!two || !ten || two.now == null || ten.now == null) return null
  const level = Math.round((ten.now - two.now) * 100 * 10) / 10
  const delta =
    two.delta == null || ten.delta == null ? null : Math.round((ten.delta - two.delta) * 10) / 10
  return {
    key: 'ust-2s10s',
    //   ★ 이름 체계는 **이웃을 따른다** — 옆이 「미 2Y·미 10Y·미 30Y」(덤프의 이름)인데
    //     이 줄만 「UST …」였다. 한 묶음 안에서 두 체계가 서면 다른 물건처럼 읽힌다.
    label: '미 2s10s',
    value: `${fmtNum(level, 1)}bp`,
    delta,
    deltaText: signedText(delta, 1, 'bp'),
    hasDelta: true,
    /*  커브 기울기는 **좋/나쁨이 없다** — 스팁이 좋은지 플랫이 좋은지는 포지션이 정한다
        (`rules/frontend.md`). 앞판 `preScoreboard` 도 같은 글자를 적고 있었다. */
    good: 'none',
    asof: ten.asof,
    note: '',
  }
}

/**
 * **이름을 줄이는 자리 — 한 곳**. 고정 폭 슬롯(수준 60 · 변화 54)을 쓰면 이름 칸이
 * **63px** 이고(실측 1440x810: 칸 185 − 60 − 54 − 간격 8), 그보다 긴 이름은 **두 줄로
 * 접혀** 줄 키를 늘린다. 이 리포는 말줄임이 금지이므로 **줄이는 쪽**이 답이다.
 *
 * 잰 폭(실측 2026-11-23): `나스닥종합` 60px · `외국인 3선` 57.8px — 슬롯을 82 로 잡던
 * 판(이름 칸 51px)에서 둘이 접혔다. 슬롯을 60 으로 내린 지금은 63px 이라 여유가 있지만,
 * **줄인 이름을 되돌리지 마라** — 되돌리면 그 둘이 다시 턱걸이가 된다.
 * 나머지 최장은 `달러지수` 48px 로 들어간다.
 * ⚠ 여기 없는 이름은 **덤프의 이름 그대로** 쓴다. 지도를 늘리려면 **폭을 재고** 늘린다.
 */
const SHORT_LABEL: Record<string, string> = {
  //   덤프는 `나스닥종합`(CCMP Index) — 앞판 화면의 글자가 `나스닥` 이었고 거기로 돌아간다.
  ndx: '나스닥',
  //   `외국인` → `외인` 은 이 데스크의 흔한 줄임이다(원천 글자는 `series.3선.외국인` 그대로).
  fut3y: '외인 3선',
}

/**
 * 묶음과 **차례** — 한 곳에서만 정한다. 덤프의 `id` 가 열쇠다.
 *
 * [OWNER 2026-11-23] 자산군 **다섯**이다 — 美 국채 · 국내 · 환율 · 원자재 · 美 지수.
 * ⚠ 야간 스냅에는 **일 10Y · 독 10Y · 미 10Y BEI** 도 있는데 **여기 안 세운다**: 저 셋은
 *   다섯 어디에도 안 들어가고, 1440x810 에서 이 열은 묶음 다섯까지만 **안 구르고** 선다
 *   (실측 2026-11-23: 여섯이면 47px 넘친다). 덤프에 있다고 다 세우는 것이 아니다 —
 *   세우려면 묶음을 늘리는 **오너 결정**이고 그때 이 줄에 한 칸을 더한다.
 */
const GROUPS: readonly {id: string; title: string; keys: readonly string[]}[] = [
  {id: 'ust', title: '美 국채', keys: ['us2y', 'us10y', 'us30y', 'ust-2s10s']},
  {id: 'kr', title: '국내', keys: ['ktb3y', 'fut3y', 'kospi', 'kosdaq']},
  {id: 'fx', title: '환율', keys: ['usdkrw', 'dxy']},
  {id: 'cmdty', title: '원자재', keys: ['wti', 'gold']},
  {id: 'eq', title: '美 지수', keys: ['spx', 'ndx', 'vix']},
]

/**
 * SNAPSHOT — **이 화면에서 시장 수가 서는 유일한 자리.**
 *
 * ⚠ 원천이 셋이지만 **한 기준일**이다(실측 2026-11-23: 야간 스냅 · `curve_hist` · 선물
 *   셋 다 2026-11-20). 어긋나는 줄이 생기면 그 줄만 `note` 로 제 날을 단다.
 * ⚠ 덤프에 **브렌트가 없다** — 앞판은 `brief_intraday` 에서 끌어왔다. 원천을 하나로
 *   모으면서 빠졌고, 없는 수를 다른 원천에서 메우지 않는다(그게 기준일을 섞는 길이다).
 */
function snapshotOf(day: string): {groups: SnapGroup[]; asof: string | null} {
  const snap = readSnapshot()
  const rows: SnapRow[] = [...(snap?.overnight.rows ?? []), ...(snap?.kr.rows ?? [])]
  const by = new Map(rows.map((r) => [r.id, r] as const))

  const cells = new Map<string, SnapCell>()
  for (const r of rows) cells.set(r.id, cellOfSnap(r))
  const two = cellOf2s10s(by.get('us2y'), by.get('us10y'))
  if (two) cells.set(two.key, two)
  const ktb = cellOfScore(closeScoreboard(), '국고 3Y', 'ktb3y')
  if (ktb) cells.set(ktb.key, ktb)
  const fut = cellOfFut3Y(day)
  if (fut) cells.set(fut.key, fut)

  const blockAsof = snap?.overnight.asof ?? null
  const groups: SnapGroup[] = []
  for (const g of GROUPS) {
    const picked = g.keys.map((k) => cells.get(k)).filter((c): c is SnapCell => c !== undefined)
    /*  ★ 제 날이 **블록과 다른 줄만** 꼬리말을 단다. 「장전 날보다 이르면」으로 재면
        장전 글은 늘 전 장을 보므로 **모든 줄이 매일** 꼬리말을 달고, 그러면 꼬리말이
        아무것도 못 가린다. 블록의 날은 패널 머리가 한 번 적는다. */
    for (const c of picked) {
      if (!c.note && c.asof && blockAsof && c.asof !== blockAsof) c.note = `${c.asof} 기준`
    }
    if (picked.length > 0) groups.push({id: g.id, title: g.title, cells: picked})
  }
  return {groups, asof: blockAsof}
}

/** 주제 칩 — 글이 **실제로 말한 것**에서 고른다. 없는 주제를 지어내지 않는다. */
function themesIn(text: string): string[] {
  const hits: string[] = []
  const put = (word: string, re: RegExp) => {
    if (re.test(text) && !hits.includes(word)) hits.push(word)
  }
  put('소매판매', /소매판매/)
  put('FOMC', /FOMC|페드워치|연은|금리 인상/)
  put('국채', /국채|국고|수익률|금리/)
  put('달러', /달러/)
  put('유가', /WTI|브렌트|원유/)
  put('주식', /S&P|나스닥|코스피|증시/)
  return hits.slice(0, 4)
}

/**
 * 앞일 두 줄 — **일정 탭과 같은 자료**(`cal/_data`)를 지난다.
 *
 * ★ 여기서 일정을 다시 긁지 않는다. `cal/events` 가 쓰는 그 주 격자를 받아 **오늘 칸과
 *   남은 평일 칸**만 꺼낸다. 일정 탭에 꿰인 가지(지표 · 국고 입찰 · 정책 회의)가 그대로
 *   따라오고, 거기에 공휴일이 꿰이면 **이 줄도 저절로 는다**.
 * ⚠ 「휴장」 줄은 **아직 안 세운다** — `withCalExtras` 가 공휴일을 받을 수 있는데
 *   `cal/events` 가 아직 안 넘기고 있다(실측 2026-11-23). 저쪽에 안 선 것을 여기서
 *   혼자 세우면 두 화면이 다른 달력을 말한다.
 */
function aheadOf(iso: string): AheadLine[] {
  const e = eventsView(iso).econ
  if (e == null) return []
  const weeks = withCalExtras(e.weeks, auctionView(iso).schedule, policyView(iso).upcoming)
  const week = weeks.find((w) => w.current) ?? weeks[0]
  if (!week) return []
  const label = (d: (typeof week.days)[number]) => [
    ...d.cards.map((c) => c.eventKo || c.event),
    ...d.extra.map((x) => x.label),
  ]
  /*  ★★★ **날짜마다 한 줄** [OWNER 2026-11-25 #12 「Looking Ahead as dated rows」 ·
      목업 `TODAY` 의 「11-24 화 · 11-25 수 …」]. 앞 판은 줄이 **둘**이었고(「오늘」과
      「이번 주」) 남은 나흘이 한 칸에 이어 붙어 「외 N건」으로 끊겼다 — 어느 날 무엇이
      있는지가 사라졌다.
      ⚠ 오늘 줄의 이름은 **「오늘」 그대로**다 — 날짜를 또 적으면 패널 머리의 기준일과
        같은 수를 두 번 적는 것이고, 「오늘」이 더 빨리 읽힌다. */
  const today = week.days.find((d) => d.date === iso)
  const rest = week.days.filter((d) => d.date > iso)
  return [
    {id: 'today', label: '오늘', items: today ? label(today) : []},
    /*  ⚠ **빈 날은 안 세운다** — 주말이 「11-28 토 없음」으로 두 줄을 먹는다(실측
        2026-11-25). 「오늘」 줄은 비어도 선다(그날 일정이 없다는 것이 답이다). */
    ...rest
      .map((d) => ({
        id: d.date,
        label: `${d.date.slice(5)} ${DOW[new Date(`${d.date}T00:00:00Z`).getUTCDay()]}`,
        items: label(d),
      }))
      .filter((r) => r.items.length > 0),
  ]
}

/** 요일 한 자 — `Date` 의 0=일 차례 그대로. */
const DOW = ['일', '월', '화', '수', '목', '금', '토'] as const

/** 슬리브 이름 — 화면 글자. 차례도 여기서 정한다. */
const SLEEVE_TITLE: readonly {id: string; title: string}[] = [
  {id: 'duration', title: '듀레이션'},
  {id: 'curve', title: '커브'},
  {id: 'fly', title: '플라이'},
  {id: 'spread', title: '스프레드'},
  {id: 'credit', title: '크레딧'},
]

/** 「뷰 없음」의 꼴 — 생성기가 빈 글자 대신 `-` 를 넣는 날이 있다(스키마가 1자를 요구하던 판). */
const BLANK = new Set(['', '-', 'no view'])

function sleevesOf(raw: MorningView['sleeves'], trade: string): Sleeve[] | null {
  if (!raw) return null
  const out: Sleeve[] = []
  for (const {id, title} of SLEEVE_TITLE) {
    const v = raw[id]
    if (!v) continue
    const none = BLANK.has(v.call.trim())
    const line = `${v.instrument.trim()} ${v.call.trim()}`.trim()
    out.push({
      id,
      title,
      call: none ? '' : v.call.trim(),
      instrument: none ? '' : v.instrument.trim(),
      keyText: none ? '' : (v.keyText ?? ''),
      why: none || BLANK.has(v.why.trim()) ? '' : v.why.trim(),
      none,
      //   본 콜과 **글자가 같은** 슬리브. 생성기가 `pitch.trade` 를 그렇게 짓는다.
      isMain: !none && line !== '' && line === trade.trim(),
    })
  }
  return out.length > 0 ? out : null
}

/** 그날 글 한 장 — `day` 를 안 주면 **가장 최근**(최대 닷새 거슬러). */
export async function readBrief(day?: string): Promise<Brief | null> {
  const v = day ? await readMorningView(day) : await readLatestMorningView(todayIso())
  const archive = await readArchive(60)
  const newest = archive[0]?.day ?? null
  const legacy: ArchiveEntry | undefined = day ? archive.find((e) => e.day === day) : undefined

  if (!v) {
    //   글은 없고 **옛 HTML 만** 있는 날 — 쪼개지 않고 그대로 싣는다.
    if (!legacy) return null
    return {
      day: legacy.day,
      headline: legacyHeadline(legacy.html) || `${legacy.day} 브리핑`,
      gaps: [],
      isLatest: false,
      snapshot: [],
      snapAsof: null,
      overnight: [],
      summary: '',
      themes: themesIn(plainText(legacy.html)),
      sections: [],
      rates: null,
      sleeves: null,
      evidence: null,
      stories: legacy.refs.map((r) => ({head: '', title: r.title, url: r.url})),
      ahead: [],
      legacyHtml: legacy.html,
      gate: {ok: legacy.numbersOk, total: legacy.numbersTotal, flagged: legacy.gate.length},
    }
  }

  const sections: BriefSection[] = []
  const put = (id: string, title: string, text = '', items: string[] = []) => {
    if (!text && items.length === 0) return
    sections.push({id, title, text, items})
  }
  /*  ★★★ **목업 `TODAY` 의 색 띠 소제목 넷** [OWNER 2026-11-25 #12]:
      Macroeconomics · Rates · Equity · FX and Commodity.
      앞 판은 셋이었고 마지막 칸이 「FX · 원자재 · 지수」로 **주식을 품고 있었다** —
      목업은 주식을 제 칸으로 세운다. 원천(`view.json`)이 이미 다섯으로 갈라 주므로
      (`fx` · `commodity` · `equity`) **자료를 안 고치고** 묶는 법만 바꿨다.
      ⚠ 「Fixed Income」을 **Rates** 로 적는다 — 목업의 글자다. 칸 자(`fi`)는 안 바꾼다
        (`DOMESTIC`·쪽 나눔의 열쇠이고, 이름이 아니라 자가 그 일을 한다).
      ⚠ 빈 칸은 `put` 이 알아서 안 세운다 — 오늘(2026-11-25)은 `commodity` 가 0 건이라
        「FX and Commodity」가 FX 셋만 든다. 빈 소제목을 세우지 않는다. */
  put('kr', '어제 국고', v.krYesterday)
  put('macro', 'Macroeconomics', '', v.macro)
  put('fi', 'Rates', '', v.fixedIncome)
  put('eq', 'Equity', '', v.equity)
  put('fx', 'FX and Commodity', '', [...v.fx, ...v.commodity])

  /*  ★★★ 가장 최근 글일 때만 수를 붙인다 — 덤프는 오늘치 한 장이다(위 머리말). */
  const isLatest = newest == null || v.day >= newest
  const snap = isLatest ? snapshotOf(v.day) : {groups: [], asof: null}
  const find = (k: string) =>
    snap.groups.flatMap((g) => g.cells).find((c) => c.key === k)?.delta ?? null

  return {
    day: v.day,
    //   머리글이 빈 날(옛 `view.json`)은 그날 **첫 요점**이 제목을 대신한다.
    headline: v.headline || v.top4[0] || `${v.day} 브리핑`,
    gaps: await gapsOf(),
    isLatest,
    snapshot: snap.groups,
    snapAsof: snap.asof,
    //   밤사이 — 모델이 쓴 **한 줄 문장 넷**. 더 와도 넷에서 끊는다.
    overnight: v.top4.slice(0, 4),
    summary: v.summary,
    themes: themesIn([...v.macro, ...v.fixedIncome, ...v.fx].join(' ')),
    sections,
    rates: {
      call: v.pitch.trade || 'No call',
      thesis: v.pitch.thesis,
      rationale: v.pitch.rationale,
      invalidation: v.pitch.invalidation,
    },
    sleeves: sleevesOf(v.sleeves, v.pitch.trade),
    evidence: isLatest ? {ust2: find('us2y'), ktb3: find('ktb3y')} : null,
    stories: v.refs,
    ahead: isLatest ? aheadOf(v.day) : [],
    legacyHtml: null,
    gate: {ok: v.gate.numbersOk, total: v.gate.numbersTotal, flagged: v.gate.flagged},
  }
}

/**
 * 결손 — **못 받은 것만** 적는다.
 *
 * ★★★ 2026-11-18 실측: 머리글이 늘 「어제 국고 10Y 미수신」이었다. 까닭은 자료가 아니라
 *   **이관 때 빠뜨린 호출** — 옛 화면은 `v2('universe')` 를 불러 그 수를 썼는데 새 화면이
 *   `null` 을 넘겼다. 레거시가 답하면 **수가 선다**(국고 10Y 1.1bp 내림).
 */
async function gapsOf(): Promise<string[]> {
  try {
    const u = await v2<Universe>('universe')
    const g = u.rows.find((r) => r.kind === 'govt' && r.label.includes('10Y'))
    return g ? [] : ['어제 국고 10Y 미수신']
  } catch {
    return ['어제 국고 10Y 미수신 · 레거시 :8200 무응답']
  }
}

/** 아카이브 표 한 줄이 쓰는 것. */
export type BriefDay = {
  day: string
  headline: string
  themes: string[]
  legacy: boolean
  /** 글이 아예 없는 평일 — 「미발행」 줄. */
  absent: boolean
  /** 그날 글이 적은 **미 국채 전일 대비**(bp). 못 읽으면 `null` — 0 이 아니다. */
  bp2: number | null
  bp10: number | null
  /** 10Y − 2Y. 둘 다 있어야 선다. */
  slope: number | null
  tag: CurveTag | null
}

const barOf = (bars: readonly TenorBar[], tenor: string): number | null =>
  bars.find((b) => b.tenor === tenor)?.bp ?? null

/** 아카이브가 쓸 날 목록 — 글이 있는 날 · 옛 글만 있는 날 · **빠진 평일**을 합쳐 최신순. */
export async function listBriefDays(limit = 60): Promise<BriefDay[]> {
  const archive = await readArchive(limit)
  const days = [...new Set(archive.map((e) => e.day))].sort().reverse()
  const out: BriefDay[] = []
  for (const day of days) {
    /*  막대는 **그날 나간 글**에서만 온다 — 칸별 글(`view.json`)에는 테너별 수가 없고,
        우리 덤프는 **오늘치 한 장**이라 지난 날을 못 센다(실측 2026-11-18). */
    const old = archive.find((e) => e.day === day)
    const bars = old ? ustBars(old.html) : []
    const bp2 = barOf(bars, '2Y')
    const bp10 = barOf(bars, '10Y')
    const row = {
      bp2,
      bp10,
      slope: bp2 == null || bp10 == null ? null : Math.round((bp10 - bp2) * 10) / 10,
      tag: curveTag(bp2, bp10),
      absent: false,
    }
    const v = await readMorningView(day)
    if (v) {
      out.push({
        day,
        headline: v.headline || v.top4[0] || `${day} 브리핑`,
        themes: themesIn([...v.macro, ...v.fixedIncome, ...v.fx].join(' ')),
        legacy: false,
        ...row,
      })
      continue
    }
    //  칸별 글이 없는 날 — **그날 나간 글**에서 머리글과 주제를 꺼낸다(날짜로 안 떨어진다).
    out.push({
      day,
      headline: (old ? legacyHeadline(old.html) : '') || `${day} 브리핑`,
      themes: themesIn(old ? plainText(old.html) : ''),
      legacy: true,
      ...row,
    })
  }
  /*  ★ **안 나간 평일**도 줄로 선다 — 목록에서 그냥 사라지면 「그날은 쉬었나 안 보냈나」를
      아무도 못 묻는다(「조용히 아무것도 안 나가는 게 제일 나쁜 실패」).
      ⚠ 글자는 「휴장」이 아니라 **「미발행」**이다 — 공휴일 달력이 이 층에 아직 안 꿰여
      있어서 쉰 날인지 안 보낸 날인지 **우리가 모른다**. */
  for (const day of missingWeekdays(days)) {
    out.push({
      day,
      headline: '미발행',
      themes: [],
      legacy: false,
      absent: true,
      bp2: null,
      bp10: null,
      slope: null,
      tag: null,
    })
  }
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
}

/** 오늘 — `lib/format::todayStamp` **바로 그것**이다(서버 시계, 현지 날짜).
 *
 * ★★★ 앞 판은 `new Date().toISOString().slice(0,10)` 이었고 그것은 **UTC** 다.
 *   KST 는 UTC+9 이므로 **00:00~09:00 아홉 시간 동안 「어제」**를 묻는다. 장전 글이
 *   **07:30 에 나가는데** 그때 이 화면은 어제 글을 집고, 아카이브는 오늘 글을 이미 봐서
 *   `isLatest` 가 거짓이 된다 ⇒ **「지난 글」 딱지 + SNAPSHOT·AHEAD 통째로 빔**(실측
 *   2026-11-24 08:13 KST: `toISOString` = `2026-11-23`). 데스크가 글을 읽는 바로 그
 *   시간대라 아홉 시 전에는 **매일** 그랬다.
 *   ⇒ 날짜는 **한 자리**(`todayStamp`)에서만 온다. 여기서 또 셈하지 않는다.
 */
function todayIso(): string {
  return todayStamp().iso
}
