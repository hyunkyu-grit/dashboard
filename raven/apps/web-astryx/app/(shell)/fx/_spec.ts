import type {Good} from '@/lib/format'

/* FICC 두 하위 탭의 **줄 사전과 자리 셈** — 순수 모듈(그리지 않는다 · DOM·fs 를 모른다).
 *
 * ★★★ **왜 사전이 코드에 있나**: 줄의 차례·이름·단위·좋나쁨은 [OWNER 2026-11-23] 가
 *   줄마다 적어 준 **결정**이다. 덤프에서 끌어오면 덤프가 바뀌는 날 화면의 차례가
 *   조용히 바뀐다. 값은 덤프에서, **차례와 뜻은 여기서**.
 *
 * ★★★ **1440 과 1920 이 다른 줄을 세운다** [OWNER 2026-11-23 D4]:
 *   「no inner scroll · Group-header rows only at 1920」. 창 스크롤도 상자 스크롤도
 *   없으므로 **안 들어가는 줄은 안 그린다** — 그 결정은 HOME 이 2026-11-23 에 이미
 *   내렸고(`home/now/_fit.ts`) 여기가 같은 줄에 선다.
 *   ⇒ 서버는 **1440 묶음**(구역 줄 없음)을 그리고, 클라이언트가 **잰 키로** 1920 묶음으로
 *     올린다. 반대로 하면 1440 에서 한 번 넘쳐 보인 뒤 줄어든다.
 *
 * ⛔ **줄 높이를 글자로 못 박지 않는다** — `planRows` 는 높이를 **받는다**. 밀도·서체가
 *   바뀌면 실측값이 바뀌고, 박아 두면 그날 이 파일이 낡는다(실측 2026-11-23: 자료 줄
 *   30px · 구역 줄 37px · 표 머리 30px · Astryx `density="compact"`).
 */

/** 단위 **토큰** — 그림의 축을 가르는 열쇠다. 같은 토큰끼리는 한 축에 선다. */
export type UnitToken =
  | 'KRW' | 'USD' | 'JPY' | 'CNH' | 'Index'
  | '%' | 'bp'
  | 'USD/bbl' | 'USD/MMBtu' | 'EUR/MWh' | 'USD/t' | 'USc/lb' | 'USc/bu' | 'USD/oz'

/** 한 줄의 **사전** 항목. 값은 덤프가 준다. */
export type RowSpec = {
  /** 덤프 안의 열쇠(티커·id). 그림 색의 자리이자 고른 것의 신원이다. */
  id: string
  /** 화면 글자 — **짧은 영어**다 [OWNER 2026-11-23]. */
  label: string
  group: string
  unit: UnitToken
  digits: number
  good: Good
  /** 어느 덤프에서 오나. */
  from: 'bbg' | 'cross' | 'funding'
}

export type GroupSpec = {id: string; label: string; note?: string}

/* ── FX 탭 ────────────────────────────────────────────────────────────────────
 * 색의 축 [OWNER 2026-11-23]:
 *   · KRW 쌍 — **원화가 약해지면 빨강**. 호가가 「원/외화」라 수가 오르면 원화 약세다 ⇒ `down`
 *   · Majors — **색 없음**. 달러지수·교차쌍이 원화 북에 좋은지 나쁜지는 한 수로 말할 수 없다
 *   · 단기 금리 — **내리면 초록** ⇒ `down`
 *   · 차·자금(MSB−UST · CRS · Basis) — **색 없음**(차에는 좋/나쁨이 없다)
 */
/*  ★★★ **묶음이 다섯이다** — `gap` 이 2026-11-25 에 생겼다 [OWNER #10 · 목업 `FICC_FX`
    의 「Rate gap, before hedge」]. 앞 판은 그 차(差) 줄 둘이 `short` 안에 섞여 있어서
    「수준」과 「두 수준의 차」가 한 묶음에 섰다 — 묶음 머리가 말하는 것이 달라진다.
    ⚠ 「before hedge」가 이름의 절반이다: 이 차는 **헤지 비용을 빼기 전** 금리차이고,
      헤지 뒤 유인은 아래 `funding`(CRS·Basis)이 말한다. 둘을 한 묶음에 두면 그 선이 흐려진다. */
export const FX_GROUPS: readonly GroupSpec[] = [
  {id: 'krw', label: 'KRW', note: 'bbg 현물 · 교차환율은 같은 날짜에서 파생'},
  {id: 'majors', label: '주요 통화', note: 'bbg 현물'},
  {id: 'short', label: '단기', note: '통안 고시 · UST bbg · KOFR OIS'},
  {id: 'gap', label: '헤지 전 금리차', note: '두 다리의 같은 날짜 교집합'},
  {id: 'funding', label: '자금', note: 'krw-crs · 손으로 받는 원천'},
]

/** 1440 의 열아홉. **차례가 오너 결정이다.** */
export const FX_ROWS: readonly RowSpec[] = [
  {id: 'USDKRW Curncy', label: 'USD/KRW', group: 'krw', unit: 'KRW', digits: 2, good: 'down', from: 'bbg'},
  {id: 'JPYKRW', label: 'JPY/KRW (100)', group: 'krw', unit: 'KRW', digits: 2, good: 'down', from: 'cross'},
  {id: 'DXY Index', label: 'DXY', group: 'majors', unit: 'Index', digits: 3, good: 'none', from: 'bbg'},
  {id: 'EURUSD Curncy', label: 'EUR/USD', group: 'majors', unit: 'USD', digits: 4, good: 'none', from: 'bbg'},
  {id: 'USDJPY Curncy', label: 'USD/JPY', group: 'majors', unit: 'JPY', digits: 2, good: 'none', from: 'bbg'},
  {id: 'GBPUSD Curncy', label: 'GBP/USD', group: 'majors', unit: 'USD', digits: 4, good: 'none', from: 'bbg'},
  {id: 'USDCNH Curncy', label: 'USD/CNH', group: 'majors', unit: 'CNH', digits: 4, good: 'none', from: 'bbg'},
  {id: 'msb-3m', label: 'MSB 3M', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  {id: 'msb-1y', label: 'MSB 1Y', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  {id: 'ust-3m', label: 'UST 3M', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  {id: 'ust-1y', label: 'UST 1Y', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  {id: 'kofr-3m', label: 'KOFR OIS 3M', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  {id: 'kofr-1y', label: 'KOFR OIS 1Y', group: 'short', unit: '%', digits: 3, good: 'down', from: 'funding'},
  /*  ★★★ **이 둘은 옮겨야 하는데 «폭이 없어서» 못 옮겼다** [2026-12-01 S5 · 실측].
   *
   *  `docs/LABEL_RULE.md` §4 「FICC 의 남은 낱말」은 글자까지 적어 둔다 —
   *    `MSB 3M - UST 3M` → `통안 3M − 미 국채 3M` (오른쪽은 **빼기표 `−`**).
   *  S4 가 이 둘을 빠뜨렸고(같은 표의 `베이시스` 는 옮겼다) 이 판이 **옮겨 봤다.**
   *  ⇒ `python tools/check_wrap.py` 가 **빨개졌다**:
   *        ⛔ fx/fx@1920x1080  cell  fx.monthly  2줄  통안 3M − 미 국채 3M
   *    왼쪽 표는 이름 천장이 **164** 라 한 줄로 서는데, **월간 판은 136**
   *    (`DENSE_LABEL_CAP` — `src/ui/data/cols`)이고 `msb-ust-1y` 가 그 판의 **못 박은
   *    줄 목록**[D5]에 들어 있어 거기서 접힌다.
   *  ⚠ `LABEL_RULE` §5 가 바로 이 자리를 적어 뒀다 — 「**글자를 줄여 통과시키지 않는다**.
   *    줄일 것은 열의 개수이고, 그 결정은 오너 몫이다」. 그래서 셋 다 안 했다:
   *    글자를 줄이지도(「미국채」로 붙이지도), 공유 상수 136 을 올리지도, D5 의 줄
   *    목록에서 빼지도 않았다. **되돌리고 적는다.**
   *  ⇒ 명세 `docs/rebuild/spec/ficc.md` §6 Q3 에 수와 같이 올렸다. 폭이 풀리는 날
   *    이 줄은 **글자 둘**이다. */
  {id: 'msb-ust-3m', label: 'MSB 3M - UST 3M', group: 'gap', unit: 'bp', digits: 1, good: 'none', from: 'funding'},
  {id: 'msb-ust-1y', label: 'MSB 1Y - UST 1Y', group: 'gap', unit: 'bp', digits: 1, good: 'none', from: 'funding'},
  /*  ★★★ [OWNER 2026-11-25 #10] 이 물은 줄 — **R-9b 가 덤프에 세운 뒤의 한 줄**이다.
      대기줄 #9 가 「덤프가 두 다리를 내면 화면은 `_spec.ts` 에 줄 하나」라 적었고 그대로다.
      ⚠ 두 다리를 **다른 덤프에서 끌어다 빼지 않았다** — 그러면 기준일이 다른 두 파일을
        빼는 것이고 「파생 수의 두 다리는 같은 파일·같은 날짜에서」를 깬다. 실측:
        KTB 3Y 3.685% · UST 3Y 4.71% · 차 **−102.5bp** · 교집합 1,165일 · 두 다리의 끝이
        **같은 날** 2026-11-27. 스프레드라 색은 **없다**(`good: 'none'` — 금리차에 좋/나쁨이
        없다. 어느 쪽이 좋은지는 포지션이 정하고 이 화면은 포지션을 모른다). */
  {id: 'ktb-ust-3y', label: 'KTB 3Y - UST 3Y', group: 'gap', unit: 'bp', digits: 1, good: 'none', from: 'funding'},
  {id: 'crs-1y', label: 'CRS 1Y', group: 'funding', unit: '%', digits: 3, good: 'none', from: 'funding'},
  {id: 'crs-3y', label: 'CRS 3Y', group: 'funding', unit: '%', digits: 3, good: 'none', from: 'funding'},
  {id: 'basis-1y', label: '베이시스 1Y', group: 'funding', unit: 'bp', digits: 1, good: 'none', from: 'funding'},
  {id: 'basis-3y', label: '베이시스 3Y', group: 'funding', unit: 'bp', digits: 1, good: 'none', from: 'funding'},
]

/** 1920 에서 **들어가는 만큼** 더 세운다 — 차례가 오너 결정이다 [D4]. */
export const FX_EXTRA: readonly RowSpec[] = [
  {id: 'BBDXY Index', label: 'BBDXY', group: 'majors', unit: 'Index', digits: 2, good: 'none', from: 'bbg'},
  {id: 'EURKRW', label: 'EUR/KRW', group: 'krw', unit: 'KRW', digits: 2, good: 'down', from: 'cross'},
  {id: 'CNHKRW', label: 'CNH/KRW', group: 'krw', unit: 'KRW', digits: 2, good: 'down', from: 'cross'},
]

/* ── Commodity 탭 ───────────────────────────────────────────────────────────── */
/*  ★ 이름에서 **단위·거래소를 뗐다**(2026-11-25) [OWNER #11 「units no longer inside the
    name」]. 「Copper (LME 3M)」의 괄호는 묶음 머리(`Industrial metals · LME 3M`)가 이미
    적는 말이고, 진짜 단위는 이제 **`Unit` 열**이 든다. */
export const CMDTY_GROUPS: readonly GroupSpec[] = [
  {id: 'energy', label: '에너지'},
  {id: 'base', label: '산업금속', note: 'LME 3M'},
  {id: 'ags', label: '농산물'},
  {id: 'precious', label: '귀금속'},
  {id: 'index', label: '지수와 운임'},
]

/** 1440 의 열아홉. ⛔ COMEX 구리(`HG1`)는 **안 세운다** [OWNER 2026-11-23]. */
export const CMDTY_ROWS: readonly RowSpec[] = [
  {id: 'CL1 Comdty', label: 'WTI', group: 'energy', unit: 'USD/bbl', digits: 2, good: 'down', from: 'bbg'},
  {id: 'CO1 Comdty', label: 'Brent', group: 'energy', unit: 'USD/bbl', digits: 2, good: 'down', from: 'bbg'},
  {id: 'NG1 Comdty', label: 'Natural gas (HH)', group: 'energy', unit: 'USD/MMBtu', digits: 3, good: 'down', from: 'bbg'},
  {id: 'TZT1 Comdty', label: 'TTF gas', group: 'energy', unit: 'EUR/MWh', digits: 2, good: 'down', from: 'bbg'},
  {id: 'LMCADS03 Comdty', label: '구리', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'LMAHDS03 Comdty', label: '알루미늄', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'LMNIDS03 Comdty', label: '니켈', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'LMZSDS03 Comdty', label: '아연', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'LMSNDS03 Comdty', label: '주석', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'C 1 Comdty', label: '옥수수', group: 'ags', unit: 'USc/bu', digits: 2, good: 'down', from: 'bbg'},
  {id: 'S 1 Comdty', label: '대두', group: 'ags', unit: 'USc/bu', digits: 2, good: 'down', from: 'bbg'},
  {id: 'W 1 Comdty', label: '소맥', group: 'ags', unit: 'USc/bu', digits: 2, good: 'down', from: 'bbg'},
  {id: 'CT1 Comdty', label: '면화', group: 'ags', unit: 'USc/lb', digits: 2, good: 'down', from: 'bbg'},
  {id: 'KC1 Comdty', label: '커피', group: 'ags', unit: 'USc/lb', digits: 2, good: 'down', from: 'bbg'},
  {id: 'SB1 Comdty', label: '원당', group: 'ags', unit: 'USc/lb', digits: 2, good: 'down', from: 'bbg'},
  {id: 'GC1 Comdty', label: '금', group: 'precious', unit: 'USD/oz', digits: 1, good: 'none', from: 'bbg'},
  {id: 'SI1 Comdty', label: '은', group: 'precious', unit: 'USD/oz', digits: 3, good: 'none', from: 'bbg'},
  {id: 'BCOM Index', label: 'BCOM', group: 'index', unit: 'Index', digits: 2, good: 'none', from: 'bbg'},
  {id: 'BDIY Index', label: '발틱 건화물', group: 'index', unit: 'Index', digits: 1, good: 'none', from: 'bbg'},
]

/** 1920 의 나머지 둘. 1440 에서는 **제목 줄에 「외 2」**로만 선다(키를 안 쓴다). */
export const CMDTY_EXTRA: readonly RowSpec[] = [
  {id: 'LMPBDS03 Comdty', label: '납', group: 'base', unit: 'USD/t', digits: 1, good: 'down', from: 'bbg'},
  {id: 'BIDY Index', label: '탱커 운임', group: 'index', unit: 'Index', digits: 1, good: 'none', from: 'bbg'},
]

/* ── Monthly Change 의 줄 — **못 박은 목록**이다 [OWNER 2026-11-23 D5] ──────────
 * 「shows a fixed row list per sub tab, not all rows」. 1440 에서 여덟이고, 1920 에서
 * **표 차례대로** 들어가는 만큼 늘린다(§1920 fill).
 * ⚠ 「고른 줄만」이 아니다 — 고른 줄을 따라가면 그림과 같은 것을 두 번 보게 되고,
 *   이 판의 질문은 「요즘 어느 달에 무슨 일이 있었나」로 **표 전체**에 걸린다.
 */
export const FX_MONTHLY: readonly string[] = [
  'USDKRW Curncy', 'JPYKRW', 'DXY Index', 'EURUSD Curncy',
  'USDJPY Curncy', 'GBPUSD Curncy', 'USDCNH Curncy', 'msb-ust-1y',
]
export const CMDTY_MONTHLY: readonly string[] = [
  'CL1 Comdty', 'CO1 Comdty', 'NG1 Comdty', 'TZT1 Comdty',
  'LMCADS03 Comdty', 'LMAHDS03 Comdty', 'GC1 Comdty', 'BCOM Index',
]

export const FX_DEFAULT_PICKS: readonly string[] = ['USDKRW Curncy', 'DXY Index']
export const CMDTY_DEFAULT_PICKS: readonly string[] = ['CO1 Comdty', 'CL1 Comdty']

/** 한 번에 켤 수 있는 줄 — `MAX_PICKS` 와 같은 여섯 [OWNER 2026-11-23]. */
export const FICC_MAX_PICKS = 6

/** 그림의 축은 **둘까지**다. 셋째 단위는 켤 수 없다(까닭을 달고 막는다). */
export const MAX_UNITS_LEVEL = 2

/* ── 자리 셈 ──────────────────────────────────────────────────────────────────── */

export type FitHeights = {
  /** 표 머리 한 줄. */
  head: number
  /** **한 줄짜리** 자료 줄 하나(변화 칸이 한 줄 — 금리·스프레드). */
  row: number
  /** 구역(묶음 머리) 줄 하나. */
  group: number
  /**
   * ★★★ **두 줄짜리** 자료 줄 하나 — `ChgCell` 이 위에 절대, 아래에 % 를 쌓는 줄이다.
   *
   * 왜 생겼나 (실측 2026-12-01): 앞 판은 자료 줄 키를 **하나**로 보고 `Math.min` 을
   * 썼다. 그런데 이 표의 줄은 **두 가지 키**다 — 금리·스프레드(`changeUnit: 'bp'`)는
   * % 줄이 안 서서 **30px**, 가격·환율(`'%'`)은 절대+% 로 **49px**. 작은 쪽으로 세면
   * 들어가는 줄 수를 **과대평가**하고, 그만큼 표가 몸통을 넘어 **조용히 잘린다**:
   *     fx/fx@1920x911        몸통 700 ↔ 표 760  (60px 잘림)
   *     fx/commodity@1920x911 몸통 700 ↔ 표 826  (126px 잘림)
   *     fx/commodity@1920x1080 몸통 869 ↔ 표 1010 (141px 잘림)
   * ⚠ **창은 안 구른다** — 그래서 `check_scroll` 이 **초록**이었다. 상자가 잘린 것이지
   *   창이 구른 것이 아니다. 「외 N」이 그만큼 **적게** 세어 트레이더는 몇 줄이
   *   사라졌는지도 모른다. FLOW 가 2026-11-30 에 같은 덫을 밟았다(보유자 표 30→46).
   */
  rowTall?: number
}

export type RowPlan = {
  /** 그릴 줄 — 사전 차례 그대로. */
  rows: readonly RowSpec[]
  /** 설 구역(묶음) 수 — **줄이 하나라도 있는 묶음**만 센다. */
  groupCount: number
  /** 안 그리는 줄 수 = **있는 줄 전부 − 그린 줄**. 제목 줄이 「외 N」으로 적는다. */
  hidden: number
  /** 이 계획이 요구하는 표 키(px). */
  height: number
}

/** 줄 n 개 + 구역 g 개가 요구하는 표 키.
 *
 * ★★★ **구역 줄은 0 이 될 수 없다** — 실측 2026-11-23. `DenseTable` 은 Astryx 의
 *   `useTableGroupedRows` 를 쓰고 그 훅은 묶음마다 **머리 줄을 반드시** 세운다. 묶음을
 *   하나로 합쳐도 그 한 줄(37px)이 남는다. ⇒ 「구역 줄 없음」은 **한 줄**을 뜻한다.
 *   0 으로 셈하면 1440 에서 **37px 을 모르고** 표가 몸통을 넘는다(그렇게 한 번 넘겼다).
 */
export function tableHeight(rows: number, groups: number, h: FitHeights): number {
  return h.head + rows * h.row + Math.max(1, groups) * h.group
}

/** 묶음이 **없는** 표의 키 — Monthly Change 가 그 꼴이다(`useTableGroupedRows` 를 안 쓴다).
 *
 *  ⚠ `tableHeight` 를 쓰면 **없는 구역 줄 37px 을 더 센다** — 실측 2026-11-23: 그래서
 *    월간 판의 빈 자리가 1440 에서 41px · 1920 에서 71px 이 됐다(천장 40). 「늘 하나는
 *    있다」는 `DenseTable` 의 사실이고 **이 표의 사실이 아니다.** 자를 섞으면 그렇게 된다. */
export function flatTableHeight(rows: number, h: FitHeights): number {
  return h.head + rows * h.row
}

/**
 * **들어가는 만큼** 세운다 — 뒤에서부터 줄을 뺀다.
 *
 * ★★★ **묶음을 접지 않는다** [OWNER 2026-11-24] 「If rows then no longer fit at 1440,
 *   show fewer rows with the "N more" count — do not flatten groups」.
 *   앞 판은 1440 에서 구역 줄을 **하나로 합쳐** 자리를 벌었다(1440 에 묶음 하나 ·
 *   1920 에 넷). 그러면 **같은 표가 창 크기에 따라 다른 모양**이 되고, 트레이더가
 *   두 화면을 견줄 때 「이 탭엔 묶음이 없네」로 읽는다. 이제 모양은 하나이고
 *   **줄 수만** 다르다.
 * ⇒ 차례: 덧줄을 뒤에서 빼고, 그래도 모자라면 **기본 줄을 뒤에서** 뺀다.
 *   줄이 다 빠진 묶음은 **머리도 같이 사라진다**(그건 접는 것이 아니라 빈 묶음이다).
 * ⚠ `avail` 이 0 이하면 **아무것도 못 잰 것**이다 — 기본 줄 전부를 돌려준다(서버가 처음
 *   그리는 묶음). 0 줄을 돌려주면 빈 표가 깜빡인다.
 */
export function planRows(
  base: readonly RowSpec[],
  extra: readonly RowSpec[],
  groups: number,
  avail: number,
  h: FitHeights,
  /**
   * ★★★ 이 줄이 **두 줄짜리**인가(`ChgCell` 이 절대+% 를 쌓는가). 안 주면 전부 한 줄로
   * 본다 — 그러면 앞 판과 **같은 수**가 나온다(되돌림이 안전하다).
   * ⚠ 키를 **합으로** 센다. 줄마다 키가 다르므로 `줄수 × 한 키` 가 성립하지 않는다.
   */
  isTall?: (s: RowSpec) => boolean,
  /** 참이면 **줄을 안 깎는다** — 패널이 세로로 구르는 자리(아래 ★★★). */
  scrollable = false,
): RowPlan {
  const total = base.length + extra.length
  const tallH = h.rowTall ?? h.row
  /** 줄 묶음이 요구하는 키 — **빈 묶음의 머리는 안 센다**. */
  const need = (rows: readonly RowSpec[]) =>
    h.head
    + rows.reduce((a, r) => a + (isTall?.(r) ? tallH : h.row), 0)
    + Math.max(1, new Set(rows.map((r) => r.group)).size) * h.group
  const plan = (rows: readonly RowSpec[]): RowPlan => ({
    rows,
    groupCount: new Set(rows.map((r) => r.group)).size,
    hidden: total - rows.length,
    height: need(rows),
  })
  if (!(avail > 0)) return plan(base)

  //   ★★★ **구르는 고르개는 줄을 안 깎는다** [OWNER 2026-12-01 10:06].
  //     깎으면 묶음이 **통째로** 사라졌다(실측 1920x911: `자금` · `헤지 전 금리차` ·
  //     `귀금속` · `지수와 운임`) ⇒ 히트맵에 선 계열을 표에서 **고를 수 없었다** —
  //     금(`GC1 Comdty`)이 `CMDTY_MONTHLY` 에 있는데 `귀금속` 묶음이 잘려 나갔다.
  //   ⇒ 다 세운다. 넘치는 키는 `DenseTable noClip`(= `FIT.noShrink`)이 위 칸으로
  //     올리고 그 칸은 이미 `overflow-y: auto` 다(`src/ui/data/fit.ts` 머리말 ·
  //     [OWNER 2026-11-03] 「상자 안 스크롤 유지 · 창만 금지」) — **세로만** 구른다.
  //   ⚠ 「외 N」은 0 이 된다: 숨긴 줄이 없으면 적을 것도 없다(`hidden` 이 그렇게 센다).
  if (scrollable) return plan([...base, ...extra])

  const all = [...base, ...extra]
  //   ① 덧줄까지 다 들어가나 → ② 뒤에서 하나씩 뺀다. **한 줄은 남긴다.**
  for (let n = all.length; n >= 1; n--) {
    if (need(all.slice(0, n)) <= avail) return plan(all.slice(0, n))
  }
  return plan(all.slice(0, 1))
}

/**
 * Monthly Change 의 줄 — 못 박은 목록에서 **들어가는 만큼**, 표 차례대로 늘린다.
 *
 * ★★★ **받은 키에 들어가는 만큼만** 세운다 — 바닥 넷.
 *
 *   D5 는 「a fixed row list per sub tab」이고 그 목록은 여덟이다. 그런데 1440 에서
 *   오른쪽 아래 칸이 받는 키는 **그 여덟이 요구하는 270px 보다 짧다**(실측: 열 653 을
 *   둘이 나눠 몸통 ~264px → **일곱 줄**). 여덟을 밀어 넣으면 12px 이 굴러야 하고
 *   그것은 D4(「no inner scroll」)를 깬다 — **D4 가 더 센 결정**이라 여기서 줄인다.
 *   몇 줄을 세웠는지는 제목 줄이 적는다(「Monthly Change · 6m · 외 N」).
 *   ⇒ 보고서 §E 에 그 어긋남을 수와 같이 적어 둔다.
 */
export function planMonthly(
  fixed: readonly string[],
  order: readonly RowSpec[],
  avail: number,
  h: FitHeights,
): readonly string[] {
  const rest = order.map((r) => r.id).filter((id) => !fixed.includes(id))
  const all = [...fixed, ...rest]
  if (!(avail > 0)) return fixed
  //   ① 늘릴 수 있나 — 표 차례대로.
  for (let n = all.length; n > fixed.length; n--) {
    if (flatTableHeight(n, h) <= avail) return all.slice(0, n)
  }
  //   ② 못 박은 목록이 드나.
  if (flatTableHeight(fixed.length, h) <= avail) return fixed
  //   ③ 안 들면 **줄인다** — 바닥 넷. 그 밑으로는 「월간 변화」라고 부를 수 없다.
  for (let n = fixed.length - 1; n >= 4; n--) {
    if (flatTableHeight(n, h) <= avail) return fixed.slice(0, n)
  }
  return fixed.slice(0, 4)
}

/** 고른 줄들의 **서로 다른 단위** 수. Level 모드의 축 수와 같다. */
export function unitsOf(rows: readonly RowSpec[], checked: readonly string[]): UnitToken[] {
  const out: UnitToken[] = []
  for (const id of checked) {
    const u = rows.find((r) => r.id === id)?.unit
    if (u && !out.includes(u)) out.push(u)
  }
  return out
}
