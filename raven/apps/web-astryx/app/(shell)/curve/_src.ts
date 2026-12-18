import fs from 'node:fs'
import path from 'node:path'

/* `curve_src.json` 의 **읽기 창구** — 서버에서만 돈다.
 *
 * 이 파일은 2026-11-26 D4 가 깔아 둔 덤프(「원천은 있는데 화면이 안 읽던 것」)를 CURVE 탭이
 * 처음 읽는 자리다. `docs/TAB_WIRING.md` 의 CURVE ⬜ 스무 칸 중 열넷이 여기서 나온다.
 *
 * ★ 길은 `fx/_rows.ts` 와 **같다**(`process.cwd()/public/data/*.json`). 새 길을 안 만든다 —
 *   `apps/web-astryx/public/data` 는 `apps/web/public/data` 로 걸린 정션이다.
 * ⚠ `'use client'` 인 파일이 이것을 import 하면 **번들이 터진다**(`node:fs`). 프롭으로 흘려라.
 *
 * ★★★ **여기서 셈하지 않는다.** 아래 함수들은 전부 「덤프의 배열을 줄로 접는」 모양 바꾸기다.
 *   한 군데 예외가 `ratio()` 인데 그것은 `lib/risk.ts::decompRows` 가 이미 하는 일이라
 *   거기 것을 쓰고 여기서는 안 적는다.
 */

/** 테너 한 칸 — 덤프가 이름과 햇수를 같이 준다. */
export type SrcTenor = {tenor: string; years: number}

export type CurveSrc = {
  generated: string
  today: string
  asof: {credit: string; spreads: string; irs: string; ois: string}
  /** 금투협 격자 — 등급 축 43줄 + 국고 한 줄. 테너는 **열여섯**이다(21 이 아니다). */
  credit: {
    asof: string
    prev: string
    tenors: SrcTenor[]
    /** 화면이 아직 안 그리던 국고 테너 셋. */
    newTenors: string[]
    rows: {secCd: string; large: string; type: string; grade: string; nComp: number;
           levels: (number | null)[]; d1Bp: (number | null)[]}[]
    govt: {levels: (number | null)[]; d1Bp: (number | null)[]}
  }
  /** 원천이 적어 주는 섹터 스프레드 — **증인으로만 쓴다**(화면의 수를 안 간다). */
  spreads: {
    asof: string
    source: string
    tenors: string[]
    rows: {kind: string; code: string; bp: (number | null)[]; d1Bp: (number | null)[]}[]
    /*  ★★★ **두 꼴이다 — 못 댄 날은 짧다** [고침 2026-12-02].
        `dump_curve_src.compare_spreads` 는 성공이면 아래 전부를 주고, **대사를 못 돌리면**
        `{asofOurs, ok:false, why}` **셋만** 준다(원천이 그날 줄을 안 올렸을 때 · 실측
        2026-12-02 「⛔ 대사 못 함 — 원천에 2026-12-01 줄이 없다」).
        ⇒ 성공에만 있는 열을 **`?`** 로 적는다. 앞 판은 전부 필수라 적어 두어서
          `compare.excluded[code]` 가 **타입상 안전해 보였고**, 실제로는 그날 `/curve/credit`
          이 500 으로 죽었다 — **타입이 거짓말을 하면 컴파일러가 그 결함을 숨긴다.**
          (이 리포가 「`v as View` 캐스트가 틀린 글자를 무사건으로 만들었다」라 적은 그 부류.) */
    compare: {
      ok: boolean
      asofOurs: string
      /** 못 댄 까닭 — 짧은 꼴에만 있다. */
      why?: string
      asofSource?: string
      thresholdBp?: number
      n?: number
      nWithin?: number
      baseSwitch?: string
      verdict?: string
      excluded?: Record<string, string>
      cells?: {code: string; kind: string; tenor: string;
               source: number | null; ours: number | null; diffBp: number | null}[]
    }
  }
  /** `irs_infomax` — 테너 열아홉. **일별 이력이 없다**(오늘 수준과 전일 대비뿐). */
  irs: {
    asof: string
    prev: string
    tenors: SrcTenor[]
    newTenors: string[]
    levels: (number | null)[]
    d1Bp: (number | null)[]
    /** 오늘의 장중 경로 — 이 탭이 **안 그린다**(장중 축은 `flow/intraday` 것이다). */
    intraday: {date: string; ticks: number}
    /** 「거래일 204 — 1년·3년 백분위는 원리상 못 만든다」. 화면이 그대로 적는다. */
    shallow: string
  }
  /* `swap_hist` `PB@KRWIRSA5Q03C*` — IRS **일별 종가의 긴 이력**(2,317거래일 · 테너 열넷).
   *
   * ★★★ **위의 `irs` 와 «다른 자리»다 — 섞지 않는다.** `irs` 는 `irs_infomax` 라서 테너가
   *   열아홉인데 **거래일이 208**이고(1년에 92) 장중 줄이다 ⇒ 긴 창을 못 만든다. 이쪽은
   *   테너가 **열넷**이고 거래일이 **2,317**이다 ⇒ PCA 적합창(500) + z 꼬리(261)가 선다.
   * ★ 모양이 `risk.json::swap` 과 **같다**(`[테너][날짜]`) — `curvePcaModel` 이 둘 중
   *   어느 쪽이든 그대로 먹는다. 그 덤프를 **안 고치고** 이 탭만 옮겨 탄 까닭이 그것이다
   *   (`risk.json::swap` 은 `curve/rates`·`spreads`·`vol`·홈이 같이 읽는다).
   * ★ 같은 커브임을 **쟀다**: 2026-12-01 에 `mkt_irs_close`(:8200 이 흘리는 그 표)와
   *   겹치는 테너 열에서 **0.00bp**. 덤프의 `sameCurveAs` 가 그 문장을 든다.
   */
  irsHist: {
    label: string
    table: string
    unit: string
    asof: string
    from: string
    obs: number
    tenors: string[]
    years: number[]
    dates: string[]
    /** `[테너][날짜]` 수준(%). 테너가 **전부 있는 날만** 들어 있다. */
    levels: (number | null)[][]
    /** 명세에 있으나 **창고에 없는** 테너(3M · 50Y). 화면이 글자로 적는다. */
    absentTenors: string[]
    /** 창고에 있으나 **명세에 없는** 테너 → 거래일 수. 더하려면 오너 결정이다. */
    spareTenors: Record<string, number>
    sameCurveAs: string
  }
  /** `daily_data_pool_v3` — OIS 1W~10Y 열일곱 + KOFR. */
  ois: {
    asof: string
    prev: string
    tenors: SrcTenor[]
    levels: (number | null)[]
    d1Bp: (number | null)[]
    kofr: {now: number | null; d1Bp: number | null}
  }
}

export const CURVE_SRC = 'public/data/curve_src.json'

export function readCurveSrc(): CurveSrc | null {
  const file = path.join(process.cwd(), 'public', 'data', 'curve_src.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as CurveSrc
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

/** 한 줄 — 수준과 전일 대비뿐인 줄(이력이 없어 그림에 못 선다). */
export type SrcRow = {tenor: string; level: number | null; d1: number | null}

function pick(tenors: readonly SrcTenor[], levels: readonly (number | null)[],
              d1: readonly (number | null)[], want: readonly string[]): SrcRow[] {
  return want.flatMap((t) => {
    const i = tenors.findIndex((x) => x.tenor === t)
    //   ⚠ 없는 테너는 **줄을 안 만든다** — 빈 줄을 세우면 「받았는데 0 이다」로 읽힌다.
    return i < 0 ? [] : [{tenor: t, level: levels[i] ?? null, d1: d1[i] ?? null}]
  })
}

/** 국고 — 화면의 아홉(6M~10Y)에 **없는** 테너만. `TAB_WIRING` ⬜ 의 3M·4Y·15Y·50Y 다. */
export function govtExtra(d: CurveSrc, want: readonly string[]): SrcRow[] {
  return pick(d.credit.tenors, d.credit.govt.levels, d.credit.govt.d1Bp, want)
}

/** IRS — 화면의 여덟에 **없는** 테너 열(4Y·6Y·8Y·9Y·11Y·12Y·15Y·20Y·25Y·30Y). */
export function irsExtra(d: CurveSrc, want: readonly string[]): SrcRow[] {
  return pick(d.irs.tenors, d.irs.levels, d.irs.d1Bp, want)
}

/** OIS 열일곱 + KOFR 한 줄. KOFR 은 테너가 아니라 **하루짜리 금리**라 맨 위에 선다. */
export function oisRows(d: CurveSrc): SrcRow[] {
  return [
    {tenor: 'KOFR', level: d.ois.kofr.now, d1: d.ois.kofr.d1Bp},
    ...d.ois.tenors.map((t, i) => ({
      tenor: t.tenor,
      level: d.ois.levels[i] ?? null,
      d1: d.ois.d1Bp[i] ?? null,
    })),
  ]
}

/**
 * 섹터 한 줄의 **증인 문장** — 원천이 그 칸을 몇으로 적나.
 *
 * ★★★ **수를 갈지 않는다.** `compare.verdict` 가 적는 그대로다: 2.5Y 이상은 0.0bp 로 같아
 *   갈 까닭이 없고, 2Y 아래는 **원천이 통안을 빼고 우리는 국고를 뺀다**. 회사채는 원천 쪽이
 *   **AA** 라 아예 다른 물건이다(`compare.excluded.CB1`).
 * ⇒ 돌려주는 것은 말풍선 한 줄이고, 화면의 어떤 수도 이 함수를 지나지 않는다.
 */
export function spreadWitness(d: CurveSrc, code: string, tenor: string): string | null {
  /*  ★★★ **대사가 못 돌면 `compare` 의 꼴이 다르다 — 그때 이 함수가 500 을 냈다**
      (고침 2026-12-02 · 관문 ④ 가 `curve/credit status=500` 으로 잡았다).

      `dump_curve_src.compare_spreads` 는 **두 꼴**을 낸다: 성공이면
      `{excluded, cells, verdict, …}` 이고, 못 대면 **`{asofOurs, ok:false, why}`** 뿐이다.
      이 함수는 성공 꼴만 가정해 `compare.excluded[code]` 를 읽었고, 그 자리가 `undefined`
      가 되면 `Cannot read properties of undefined (reading 'MSB')` 로 **화면 전체가 죽는다**.
      ⇒ 실측 2026-12-02 08:55 아침 덤프: 「⛔ 대사 못 함 — 원천에 2026-12-01 줄이 없다」
        ⇒ `compare = {asofOurs, ok, why}` ⇒ `/curve/credit` 이 **500**.
      ★ 까닭이 결함이 아니다 — 원천(코파이/민평)이 그날 줄을 아직 안 올린 것이고, 덤프는
        **정직하게** 「못 댔다」를 적었다. 틀린 것은 **그 꼴을 안 받는 읽는 쪽**이다.
      ⇒ 증인이 없을 뿐이므로 `null` 을 준다(말풍선에 그 줄이 안 선다). 화면의 어떤 수도
        이 함수를 지나지 않으므로 **잃는 수가 없다**.
      ⚠ 「0 과 못 잼을 섞지 않는다」의 꼴: 「차 0.0bp」라 적지 않고 **아무 말도 안 한다**. */
  const cmp = d.spreads?.compare
  if (!cmp || cmp.ok === false || !cmp.excluded || !cmp.cells) return null
  const ex = cmp.excluded[code]
  if (ex) return `원천 대사 제외 · ${ex}`
  const c = cmp.cells.find((x) => x.code === code && x.tenor === tenor)
  if (!c || c.source == null) return null
  const diff = c.diffBp == null ? '-' : `${c.diffBp > 0 ? '+' : ''}${c.diffBp.toFixed(1)}bp`
  //   2Y 아래는 **기준선이 다르다** — 차가 0 이 아닌 까닭을 같은 줄에 적는다.
  const why = ['3M', '6M', '9M', '1Y', '1.5Y', '2Y'].includes(tenor)
    ? ' · 원천은 이 구간에서 통안을 빼고 우리는 국고를 뺀다'
    : ''
  return `원천(${d.spreads.source}) ${c.source.toFixed(1)}bp · 우리 ${c.ours?.toFixed(1) ?? '-'}bp · 차 ${diff}${why}`
}
