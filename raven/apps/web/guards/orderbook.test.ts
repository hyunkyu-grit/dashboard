import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* ORDERBOOK 탭의 가드 — **산출물을 읽어서** 센다.
 *
 * ★ 이 레인의 과녁은 둘이다: ① 원문·실명 밖 자료가 JSON 에 섞이지 않는가
 *   ② 「없음」이 0 으로 새지 않는가. 둘 다 **조용히** 틀리는 종류라 글자가 아니라
 *   **산출물**을 본다.
 * ★ 허용목록이다 — 금지어 목록이 아니다. 새 칸이 생기면 **여기 한 줄**을 더해야 통과한다
 *   (지난 레인의 교훈: 금지 목록은 설명문까지 잡고, 다음 사람이 설명을 지워 초록을 얻는다).
 */

const BOOK = path.join(
  __dirname, '..', '..', 'web-astryx', 'public', 'data', 'orderbook.json',
)

type Any = Record<string, unknown>

function book(): Any | null {
  try {
    return JSON.parse(fs.readFileSync(BOOK, 'utf8')) as Any
  } catch {
    return null
  }
}

const TOP = [
  'asof', 'bookAt', 'day', 'mpRefDate', 'mpSource', 'window', 'noiseBp', 'cheapBp',
  'holdMaxMin', 'lastMsgTime', 'rooms', 'parse', 'ageSteps', 'ttlSec', 'unidentified',
  'buckets', 'issues', 'quotes', 'thickness', 'intraday', 'cheapCount', 'cheapExcluded',
]
const QUOTE_KEYS = [
  'id', 't', 'ageSec', 'code', 'group', 'side', 'kind', 'y', 'vsMpBp', 'vsConsBp',
  'z', 'dealer', 'room', 'sizeEok', 'sizeSource', 'rank', 'consSource',
]
const ISSUE_KEYS = [
  'code', 'group', 'isin', 'name', 'short', 'maturity', 'ttmYears', 'bucket',
  'tenorLabel', 'bench', 'prevBench', 'mp', 'moveBp', 'shiftSource', 'heldSince',
  'consY', 'dispersionBp',
  'nDealer', 'bidShare', 'axeBuy', 'axeSell', 'bestBidY', 'bestOfferY',
  'bestBidAgeSec', 'bestOfferAgeSec', 'midY', 'widthBp', 'lock', 'midVsConsBp',
]
const BUCKET_KEYS = ['bucket', 'shiftBp', 'shiftSource', 'heldSince', 'dispersionBp',
  'nQuote', 'nDealer']
const THICK_KEYS = ['row', 'code', 'isin', 'widthBp', 'lock', 'midVsConsBp', 'name',
  'consSource']

/** 전화번호꼴. `broker_key()` 가 만드는 그 숫자열과 본문 서명의 번호를 둘 다 잡는다. */
const TEL = /(?<!\d)(?:0\d{1,2}[-.\s]?)?\d{3,4}[-.\s]?\d{4}(?!\d)/

describe('ORDERBOOK — 산출물 가드', () => {
  const b = book()

  it('덤프가 있어야 나머지를 셀 수 있다', () => {
    expect(b, `${BOOK} 가 없다 — python apps/web/scripts/dump_orderbook.py --write`).not.toBeNull()
  })
  if (b == null) return

  /* ① 허용목록 — 상위 열쇠와 줄 열쇠. 원문·전화 칸은 **이름부터** 없다. */
  it('① 상위 열쇠가 허용목록 그대로다', () => {
    expect(Object.keys(b).sort()).toEqual([...TOP].sort())
  })

  it('① 줄의 열쇠가 허용목록 안에 있다 — Message·QuoteRaw·BrokerKey 는 이름도 없다', () => {
    const bad: string[] = []
    const check = (rows: unknown, allow: string[], what: string) => {
      for (const r of (rows as Any[]) ?? []) {
        for (const k of Object.keys(r)) if (!allow.includes(k)) bad.push(`${what}.${k}`)
      }
    }
    check(b.quotes, QUOTE_KEYS, 'quote')
    check(b.issues, ISSUE_KEYS, 'issue')
    check(b.buckets, BUCKET_KEYS, 'bucket')
    check(b.thickness, THICK_KEYS, 'thick')
    expect([...new Set(bad)]).toEqual([])
  })

  /*  ★ 숫자꼴이 **허용목록 칸**인 자리는 과녁에서 뺀다 — ISIN·날짜·시각이 그것이다.
      처음엔 안 뺐고 `issues[].isin` 둘이 걸렸다(`KR…` 뒤 숫자열이 번호꼴과 겹친다).
      그건 자료 결함이 아니라 **내 과녁이 틀린 것**이었다. 뺄 자리를 «이름으로» 적어 두면
      새 칸이 생겨도 과녁이 저절로 넓어진다(기본이 「검사한다」 쪽이다). */
  const NUMERIC_OK = new Set(['isin', 'asof', 'day', 'mpRefDate', 'lastMsgTime', 't'])

  it('① 어느 글자 칸에도 전화번호꼴이 없다', () => {
    const hits: string[] = []
    const walk = (v: unknown, where: string) => {
      if (typeof v === 'string') {
        const leaf = where.slice(where.lastIndexOf('.') + 1)
        if (!NUMERIC_OK.has(leaf) && TEL.test(v)) hits.push(where)
        return
      }
      if (Array.isArray(v)) {
        v.forEach((x, i) => walk(x, `${where}[${i}]`))
        return
      }
      if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v as Any)) walk(x, `${where}.${k}`)
      }
    }
    //   날짜·시각은 숫자라 제외한다 — 그 둘은 허용목록 칸이고 꼴이 겹칠 수 있다.
    const {asof: _a, day: _d, mpRefDate: _m, lastMsgTime: _l, intraday: _i, ...rest} = b
    walk(rest, 'book')
    expect(hits.slice(0, 8)).toEqual([])
  })

  /* ② 「없음」은 null 이고 0 이 아니다. */
  it('② sizeEok 는 default 사이즈에 서지 않는다', () => {
    const OK = ['stated', 'implied', 'oddlot', 'bare']
    const bad = ((b.quotes as Any[]) ?? []).filter(
      (q) => q.sizeEok != null && !OK.includes(String(q.sizeSource)),
    )
    expect(bad.length, '기본값 사이즈가 수로 섰다').toBe(0)
  })

  it('② 금리가 없는 줄은 비교값도 0 이 아니라 없다', () => {
    const bad = ((b.quotes as Any[]) ?? []).filter(
      (q) => q.y == null && (q.vsMpBp === 0 || q.vsConsBp === 0 || q.z === 0),
    )
    expect(bad.length).toBe(0)
  })

  it('② 한쪽만 선 종목은 widthBp·midY 가 없다 — 0 이 아니다', () => {
    const bad = ((b.issues as Any[]) ?? []).filter(
      (r) =>
        (r.bestBidY == null || r.bestOfferY == null) &&
        (r.widthBp === 0 || r.midY === 0 || r.widthBp != null || r.midY != null),
    )
    expect(bad.map((r) => r.code)).toEqual([])
  })

  /* ③ 민평은 **엄격히 앞선** 날이다 — 같은날을 쓰면 look-ahead 다. */
  it('③ mpRefDate < day', () => {
    expect(String(b.mpRefDate) < String(b.day)).toBe(true)
  })

  /* ④ KTB·MSB 뿐. */
  it('④ group 은 KTB·MSB 뿐이다', () => {
    const g = new Set<string>()
    for (const r of (b.issues as Any[]) ?? []) g.add(String(r.group))
    for (const r of (b.quotes as Any[]) ?? []) g.add(String(r.group))
    expect([...g].sort()).toEqual(['KTB', 'MSB'])
  })

  /* ⑤ 락은 폭 0 으로 적지 않는다. */
  it('⑤ 락은 widthBp 0 이 아니라 lock:true 다', () => {
    const bad = [
      ...((b.issues as Any[]) ?? []).filter((r) => r.widthBp === 0),
      ...((b.thickness as Any[]) ?? []).filter((r) => r.widthBp === 0),
    ]
    expect(bad.length, '락을 폭 0 으로 적었다').toBe(0)
    for (const r of ((b.thickness as Any[]) ?? []).filter((x) => x.lock === true)) {
      expect(r.widthBp, `${r.code}: 락인데 폭이 수로 섰다`).toBeNull()
    }
  })

  /* ⑥ 레벨 없는 줄은 순위에 못 든다 — 금리가 없어 **원리상** 줄을 세울 수 없다. */
  it('⑥ atMp·noLevel·axe·inquiry 는 금리가 없다', () => {
    const bad = ((b.quotes as Any[]) ?? []).filter(
      (q) => q.kind !== 'quote' && q.y != null,
    )
    expect(bad.length).toBe(0)
  })

  it('⑥ 순위에 드는 줄(kind=quote)은 금리가 있다', () => {
    const bad = ((b.quotes as Any[]) ?? []).filter(
      (q) => q.kind === 'quote' && q.y == null,
    )
    expect(bad.length).toBe(0)
  })

  /* ⑧ 테너마다 **직전 지표물**이 선다 — 하나뿐인 테너만 예외다. */
  it('⑧ 지표물이 있는 테너에는 직전 지표물도 있다', () => {
    const iss = (b.issues as Any[]) ?? []
    const bm = iss.filter((r) => r.bench === true)
    const prevByTenor = new Set(
      iss.filter((r) => r.prevBench === true).map((r) => String(r.tenorLabel)),
    )
    //   ★ 「지표지정 이력이 한 번뿐인 테너」는 직전이 **원리상 없다**(위 주석) — 그 조건
    //     하나만 면제한다. 가드를 지우는 것이 아니라 **주석이 적은 옳은 조건으로 좁힌** 것이다.
    //   ⚠ 같은 주석의 「실측 2026-11-20 에는 만기 일곱 전부 직전이 있었다」는 **묵은 원천**
    //     (`infomax.ontherun_schedule`, 2026-09-10 에서 멈춘 표)으로 잰 수다. 2026-11-26 D1 에
    //     `bench_pairs()` 가 `kbond.krx_main_bond` 로 갈아탔고 거기서 50Y 는 줄이 **하나**다
    //     (실측 2026-12-01 전수: `sec='50Y'` 는 `2026-10-01 · 26-11 · main_yn=Y` 뿐) ⇒ 50Y 는
    //     **첫 지표지정**이고 뽑는 자가 고장난 것이 아니다.
    //   ★ 남은 여섯(2·3·5·10·20·30Y)에는 가드가 그대로 이가 서 있다. 50Y 에 둘째 지정이
    //     붙으면 `prevByTenor` 가 채워져 면제가 **저절로 무른다** — 지울 줄이 남지 않는다.
    const SINGLE_DESIGNATION = new Set(['50Y'])
    const missing = bm
      .map((r) => String(r.tenorLabel))
      .filter((t) => !prevByTenor.has(t) && !SINGLE_DESIGNATION.has(t))
    expect(missing, '직전 지표물이 빠진 테너').toEqual([])
    expect(bm.length, '지표물이 하나도 없다').toBeGreaterThan(0)
  })

  /* ⑨ 붙든 흐름은 **60분보다 묵지 않는다.** */
  it('⑨ held 흐름이 60분을 넘지 않는다', () => {
    const cap = Number(b.holdMaxMin ?? 60)
    //   ⚠ `split()` 의 칸은 **있다고 보장되지 않는다**(`noUncheckedIndexedAccess`).
    //     `'00:00'` 이 기본값이라 늘 둘이지만 **타입이 그걸 모른다** ⇒ 자리에서 받는다.
    const [atH = 0, atM = 0] = String(b.bookAt ?? '00:00').split(':').map(Number)
    const nowM = atH * 60 + atM
    const bad: string[] = []
    for (const r of (b.buckets as Any[]) ?? []) {
      if (r.shiftSource !== 'held') continue
      expect(r.heldSince, `${r.bucket}: held 인데 heldSince 가 없다`).toBeTruthy()
      const [hH = 0, hM = 0] = String(r.heldSince).split(':').map(Number)
      if (nowM - (hH * 60 + hM) > cap) bad.push(String(r.bucket))
    }
    expect(bad, `${cap}분보다 묵은 흐름을 들고 있다`).toEqual([])
  })

  /* ⑩ `<1Y` 는 **제 호가로 낸 것**이 아니면 비어 있다. */
  it('⑩ <1Y 는 shiftSource 가 bucket 이 아니면 shiftBp 가 null 이다', () => {
    const r = ((b.buckets as Any[]) ?? []).find((x) => x.bucket === '<1Y')
    expect(r, '<1Y 칸이 없다 — 줄은 늘 서야 한다').toBeTruthy()
    //   ⚠ 위 `expect` 가 **먼저** 좋은 말로 떨어진다. 이 줄은 타입을 좁히는 몫이고,
    //     `return` 으로 넘기면 칸이 없을 때 **조용히 초록**이 되므로 던진다.
    if (!r) throw new Error('<1Y 칸이 없다')
    if (r.shiftSource !== 'bucket') {
      expect(r.shiftBp, '<1Y 에 보간값이 섰다 — 그 칸 보간 오차는 5.28bp 였다').toBeNull()
      expect(r.shiftSource).toBeNull()
    }
  })

  /*  ★★★ **화면이 묶는 열쇠로도 물어야 한다** [OWNER 2026-12-01 16:16 2].
   *  ⑪ 은 `isin` 으로 묻는다. 그런데 `/orderbook` 의 `_Col1.tsx:208` 과 `_Col2.tsx:52` 는
   *  `new Map(book.issues.map(r => [r.code, r]))` 로 **`code` 를 열쇠로** 모은다
   *  ⇒ **가드와 화면이 서로 다른 동일성을 쓰고 있었다.**
   *  실측 2026-12-01: `code` 는 95줄에서 **겹침 0** 이라 화면 쪽 열쇠로는 중복이 **원리상**
   *  안 걸리고, 그 둘은 `name` 도 `mp` 도 같아 **글자까지 똑같은 두 줄**로 섰다
   *  (`KR103501GG62` · `26-5` / `26-05`).
   *  ⇒ **정규화한 `code`** 로도 유일함을 묻는다. 그래야 **화면이 지는 쪽**의 중복이 걸린다.
   *  ⚠ 고칠 것은 **표기를 하나 고르는 것이 아니다** — 묶을 때 정규화하는 것이고, 참된
   *    동일성은 `isin` 이다. 그래서 둘을 **같이** 묻는다. */
  const normCode = (c: string): string =>
    c.split('-').map((p) => (/^[0-9]+$/.test(p) ? String(Number(p)) : p)).join('-')

  it('⑪b 정규화한 code 로 묶어도 유일하다 — 화면이 쓰는 열쇠', () => {
    const seen = new Map<string, string[]>()
    for (const r of (b.issues as Any[]) ?? []) {
      const raw = String(r.code ?? '')
      if (!raw) continue
      const k = normCode(raw)
      seen.set(k, [...(seen.get(k) ?? []), raw])
    }
    const dup = [...seen.entries()].filter(([, v]) => v.length > 1)
    expect(dup.map(([k, v]) => k + ': ' + v.join(' / '))).toEqual([])
  })

  /* ⑪ 한 채권이 **두 줄로 서지 않는다.** */
  it('⑪ 같은 ISIN 이 issues 에 두 번 서지 않는다', () => {
    //   ★ 실측 11-24: 정적 지표물 줄의 통안 코드를 **만기일 전체**(`2028-10-02`)로 적었는데
    //     `resolve()` 는 세기를 뗀 꼴(`28-10-02`)을 쓴다 ⇒ 같은 ISIN 이 두 줄로 서고
    //     트리맵 칸도 둘이 됐다. 「같아 보이는 코드」는 가드가 못 보지만 ISIN 은 본다.
    const seen = new Map<string, string[]>()
    for (const r of (b.issues as Any[]) ?? []) {
      const k = String(r.isin ?? '')
      if (!k) continue
      seen.set(k, [...(seen.get(k) ?? []), String(r.code)])
    }
    const dup = [...seen.entries()].filter(([, v]) => v.length > 1)
    expect(dup.map(([k, v]) => `${k}: ${v.join(' / ')}`)).toEqual([])
  })

  /* ⑫ **+2bp 셈은 제 칸 호가로 낸 자로 잰 것만** 센다. */
  it('⑫ cheapCount 에 대체값 출처(interp·curve·held)가 섞이지 않는다', () => {
    //   ★ 까닭: 자의 실측 오차가 제 칸 호가 **0.76bp** 대 보간 최악 **5.28bp** 다. 문턱이
    //     2.0bp 이므로 대체값으로 재면 **오차가 문턱만 한** 자리에서 셈이 선다.
    const cheap = Number(b.cheapBp ?? 2)
    const live = ((b.quotes as Any[]) ?? []).filter(
      //   ⚠ `Any = Record<string, unknown>` 이라 `q.vsConsBp ?? -99` 가 `{}` 다.
      //     비교 전에 **수로 바꾼다** — 옆 줄들이 `String()`·`Number()` 로 하는 그 꼴.
      (q) => q.rank && q.side === 'OFFER' && Number(q.vsConsBp ?? -99) >= cheap,
    )
    const counted = live.filter((q) => q.consSource === 'bucket')
    const fallback = live.filter((q) => q.consSource !== 'bucket')
    expect(b.cheapCount, '센 수가 제 칸 출처 수와 다르다').toBe(counted.length)
    expect(b.cheapExcluded, '떨어낸 수가 안 맞는다').toBe(fallback.length)
    //   값과 꼬리표가 **같이** 서야 한다 — 값만 있고 출처가 없으면 셈이 못 가른다.
    const orphan = ((b.quotes as Any[]) ?? []).filter(
      (q) => q.vsConsBp != null && q.consSource == null,
    )
    expect(orphan.length, 'vs Cons 가 있는데 출처가 없는 줄').toBe(0)
  })

  /* ⑬ 정적 줄은 **빈 줄로 서지 않는다** — ISIN 과 MP 가 있어야 줄일 자격이 있다. */
  it('⑬ 지표물·직전지표물 줄에 ISIN 과 MP 가 있다', () => {
    //   ★ 통안 코드를 짧은 꼴로 맞추면서 마스터 조회를 긴 꼴로 둔 적이 있다(11-24). 호가가
    //     있는 통안물은 파서에서 ISIN 이 와서 안 들켰고 **호가 없는 하나만** 통째로 비었다.
    //     「없음은 null」 가드는 그걸 통과시킨다 — 빈 줄은 **정직한 null 의 모양**이라서다.
    //     ⇒ 「서기로 한 줄은 채워져 있어야 한다」를 따로 센다.
    const bad = ((b.issues as Any[]) ?? [])
      .filter((r) => (r.bench || r.prevBench) && (r.isin == null || r.mp == null))
      .map((r) => `${r.tenorLabel} ${r.code}`)
    expect(bad, '정적 줄인데 ISIN 이나 MP 가 없다').toEqual([])
  })

  /* ⑦ 상위 열쇠마다 읽는 자가 있나 — `check_dump_consumers` 와 같은 물음을 탭 안에서. */
  it('⑦ 상위 열쇠를 읽는 자가 화면에 있다', () => {
    const dir = path.join(__dirname, '..', '..', 'web-astryx', 'app', '(shell)', 'orderbook')
    const src = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
      .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
      .join('\n')
    const unread = TOP.filter((k) => !src.includes(k))
    expect(unread, '이 열쇠를 캐는데 읽는 화면이 없다').toEqual([])
  })
})
