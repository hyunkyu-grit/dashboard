/* 운영 달력의 **중요 표식 한 자리** — [OWNER 2026-12-02 7.8].
 *
 * > 「Ops calendar importance: **single important marker** (consistent with last night's
 * >  one-marker rule), **no 상/중/하**. Important = **국고 3·10·30년물 입찰, 통안 2년물 입찰,
 * >  국고 바이백**. Everything else unmarked.」
 *
 * ★★★ **왜 이 파일이 있나.** 2026-12-02 밤에 레인 D 가 「운영에는 중요도가 **원천에 없다**」고
 *   적고 그 자리에 **유동성 방향**(흡수·공급·중립)을 뒀다. 그 판단은 맞았다 — 원천에 없는 수를
 *   지어내지 않은 것이다. 오너가 그 **빈 자리를 규칙으로 채웠다**: 중요도는 자료가 아니라
 *   **데스크의 결정**이고, 그래서 **코드에 적는다**. 두 탭이 **같은 자**를 읽어야
 *   「기재부에서는 중요한데 한국은행에서는 아닌」 줄이 안 생긴다.
 * ⚠ 이 규칙은 **원천의 수가 아니다.** 바꾸려면 오너 결정이고, 바꿀 자리는 **이 파일 하나**다.
 *   `docs/rebuild/spec/calendar.md` 의 「운영 중요 표식」 절이 같은 규칙을 글로 적는다.
 *
 * ★ **상·중·하 를 쓰지 않는다**(오너가 「no 상/중/하」라 못박았다). 지표 탭은 원천이
 *   `EconCard.importance` 1~3 을 주므로 그쪽은 그대로다 — **운영만** 이 이진 표식이다.
 */

/** 표식 글자 — 하나뿐이다. 중요하지 않으면 **빈 글자**(「Everything else unmarked」). */
export const IMPORTANT_MARK = '중요'

/** 국고 입찰에서 중요한 만기(년). */
const KTB_TENORS = new Set([3, 10, 30])

/** 통안 입찰에서 중요한 만기(년). */
const MSB_TENOR_YEARS = 2

/**
 * 기재부(국고) 운영 한 줄이 **중요한가**.
 *
 * `kind` 는 원천의 낱말이다(실측 2026-12-02 `cal_mof.json`):
 * `경쟁` · `비경쟁` · `비경쟁(스트립)` · `조기환매` · `조기환매(교환)` · `경쟁(교환)`.
 * `tenor` 는 **년**의 글자다(`'3'` · `'10'` · `'30'` …).
 *
 * ★ **입찰 = `경쟁`** 으로 읽는다 — 비경쟁은 발행 한도 안의 배정이라 그날의 가격을
 *   정하지 않는다(오너의 「입찰」이 가리키는 것은 경쟁입찰이다).
 * ★ **바이백 = `조기환매`** 다(교환 포함) — 만기와 무관하게 중요하다(오너가 만기를 안 달았다).
 */
export function isImportantMof(kind: string | null | undefined,
                               tenor: string | number | null | undefined): boolean {
  const k = String(kind ?? '')
  if (k.startsWith('조기환매')) return true
  if (!k.startsWith('경쟁')) return false
  const y = Number(String(tenor ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(y) && KTB_TENORS.has(y)
}

/**
 * 한국은행(통안) 운영 한 줄이 **중요한가** — **통안 2년물 입찰**뿐이다.
 *
 * ★★★ **만기를 `series` 에서 읽는다 — `OmoRow` 에 `tenor` 가 없다**(실측 2026-12-02:
 *   `apps/web/lib/calendar.ts::OmoRow` 는 `kind`·`item`·`series` 를 주고 만기 열이 없다).
 *   그 대신 **정규화한 계열 이름이 만기를 품는다**(화면에서 뜬 글자 그대로):
 *     `통안 2년-02400-2707` · `통안 2년-02500-2710` · `통안 91일물-DC027-`
 *   ⇒ `2년` 이 들어 있는지로 가른다. 덤프를 고치지 않고 **있는 자료로** 되는 자리다.
 * ⚠ **`중도환매`는 입찰이 아니다** — 오너의 목록은 「통안 **2년물 입찰**」이고 바이백은
 *   **국고만** 적혀 있다(「국고 바이백」). 그래서 중도환매는 2년물이어도 표식이 없다.
 * ⚠ `91일물` 같은 단기물은 **표식이 없다**(목록에 없다) — 「Everything else unmarked」.
 */
export function isImportantBok(kind: string | null | undefined,
                               series: string | null | undefined): boolean {
  const k = String(kind ?? '')
  const s = String(series ?? '')
  //   바이백(중도환매)은 통안에서 **중요가 아니다** — 먼저 걸러야 2년물 중도환매가
  //   입찰로 세어지지 않는다.
  if (k.includes('중도환매') || s.includes('중도환매')) return false
  if (!s.includes('통안')) return false
  return new RegExp(`(^|[^0-9])${MSB_TENOR_YEARS}년`).test(s)
}
