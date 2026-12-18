/* 캘린더 탭의 셈과 읽기 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. 세 화면(지표·발행입찰·정책)이 쓰는 모든 집계·조인·z 가
 * 여기 있고, 화면은 받은 행을 그리기만 한다. `lib/today.ts` 가 「오늘」 탭에 대해 같은
 * 자리인 것과 짝이다.
 *
 * 「0」과 「아직 못 잰다」를 섞지 않는다: 못 잰 값은 `null` 이고 **왜** 못 잤는지는
 * `absent` 가 이름으로 말한다. 빈 배열을 돌려주고 끝내지 않는다.
 *
 * ⚠ 이 파일은 **서버에서만** 돈다(`node:fs`). 클라이언트 컴포넌트에서 import 하면 번들이
 *   터진다. 브라우저는 `/api/calendar/{events,auction,policy}` 로 같은 바이트를 받는다.
 *
 * ── 열 이름은 추측하지 않았다 — 열어서 셌다 (2026-11-02) ────────────────────────
 * 이 리포의 되풀이되는 결함이 「열 이름을 추측해서 틀렸다」라 파이썬으로 먼저 열었다.
 * 아래 수는 그날 센 것이고, 코드는 **파일에서 다시 세어** 화면에 넘긴다(손으로 적은 수는
 * 다음 수집에서 낡는다). 적어 두는 것은 「무엇을 보고 이렇게 짰나」의 근거다.
 *
 *  · `03_data/collect/out/econ_calendar.csv` — 65행 × 24열 · 2026-10-27~11-07(±7일)
 *    열: bucket · cc · country_ko · date_kst · time_kst · ts_gmt · importance · event ·
 *        event_ko · actual · consensus · forecast · previous · prev_prerevision ·
 *        prev_revised · is_holiday · source · fetched_at · actual_num · consensus_num ·
 *        forecast_num · previous_num · prev_prerevision_num · event_id
 *    bucket = past 39 / today 2 / next 24 · cc = US 40 · EZ 10 · KR 7 · UK 5 · JP 3
 *    source = te 32 · investing 33 (두 원천이 **같은 지표를 각각** 들고 온다 — 중복이
 *    아니라 컨센서스가 둘이다. 합치지 않고 `source` 를 적어 둘 다 보인다.)
 *    ★ `event_ko` 가 20행 비어 있다 — 그 칸은 영문만 선다. 지어내지 않는다.
 *
 *  · `02_apps/rawdata/data/ktb_auction.csv` — 1,137행 × 19열 · 2022-11-14~2026-11-02
 *    열: 입찰일 · 발행일 · 종목명 · 종목코드 · 입찰금액 · 응찰금액 · 응찰률 ·
 *        응찰금리하한 · 응찰금리상한 · 낙찰금액 · 최저낙찰금리 · 최고낙찰금리 ·
 *        가중평균낙찰금리 · 부분낙찰률 · 인수기관수 · 구분 · 제목 · 게시일 · sn
 *    구분 = 경쟁입찰 542 · 비경쟁인수 Ⅱ 291 · 비경쟁인수 Ⅲ 208 · 교환 67 · 바이백 29
 *    ⚠ 인계문에는 「993건」이라 적혀 있었다. **파일은 1,137행이고 경쟁입찰은 542행**이다.
 *      세어서 맞는 수를 쓴다 — 아래 `counts` 는 전부 파일에서 다시 센 것이다.
 *    금액은 **억원** 저장(입찰금액 최대 58,000 = 5조 8천억).
 *    ★ `인수기관수` 는 비경쟁인수 행에만 있다(291/1,137) — 경쟁입찰 행은 전부 비어 있다.
 *
 *  · `02_apps/rawdata/data/ktb_schedule.csv` — 16행 × 6열 · 2026-10-06~11-30
 *    열: date · tenor · label · lane · source · fetched_at   (유일한 **미래** 입찰 일정)
 *
 *  · `omo.csv` 122행 × 23열(2026-06-22~11-02, 단계 전부 「결과」) ·
 *    `omo_pre.csv` 59행 × 14열(2026-08-27~11-02, 단계 전부 「공고」)
 *    구분 = 통안증권 · 통안 중도환매 · RP매각 · RP매입 · 통안계정. 금액은 **억원**.
 *    ⚠ 둘 다 **미래 행이 0** 이다(최대 날짜가 오늘). 「예정」을 여기서 못 짓는다.
 *    ⚠ 열 이름이 겹친다 — `omo.csv` 에 `낙찰금리하한`·`응찰금리하한` 이 **따로** 있다.
 *
 *  · `mpc.csv` 23행 × 8열 · 2024-01-11~2026-10-22
 *    열: 일자 · 결정 · 이전 · 이후 · 변동폭 · 요지 · 제목 · nttId
 *    ★ 금통위 **결과**의 유일한 자리다(`bok_schedule.parquet` 에는 금통위가 0건).
 *      다만 과거뿐이라 D-n 은 `policy.json` 이 댄다.
 *
 *  · `01_research/policy-season/out/policy.json` — schema 1 · asof 2026-10-22
 *    키: schema · asof · season{year,total} · policy{BOK,FED} · meetings[16] ·
 *        guidance[3] · fedwatch{asof,source,takeaway,meetings[2]}
 *
 *  · `public/data/calendar_tab.json` — `scripts/dump_calendar_tab.py` 가 쓴다.
 *    parquet 셋(bok_schedule 2,274 · fed_calendar 2,468 · treasury_announced 66×280).
 *    Next 가 parquet 을 못 읽어서 거치는 자리이고, 그 쪽 머리에 함정 넷이 적혀 있다.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Absent } from '@/lib/api'
import { cellText, missingKey } from './calfmt'
import { ConfigError } from '@/lib/errorDetail'
/*  ★ 「직전 N 회」의 N 은 **순수 모듈**에 산다 — 클라이언트 표 부품이 그 값을 쓰고,
 *    이 모듈은 `node:fs` 를 들어서 브라우저 번들에 못 들어간다(`lib/rounds.ts` 의 ★★★).
 *    여기서 **다시 내보낸다** — 기존 소비자가 `@/lib/calendar` 에서 집고 있다. */
import { PREV_MONTHS, PREV_ROUNDS } from '@/lib/rounds'
import { meanSd, tail } from '@/lib/stats'
import { CALENDAR_SOURCE, type CalEvent, dDays, nextEvents, readCalendar } from '@/lib/today'

/* ══ 어디서 읽나 ══════════════════════════════════════════════════════════════
 *
 * 자료는 **리포 밖**에 있다. 「경로는 리포 상대로」가 기본이지만 그 규칙은 리포가 **쓰는**
 * 자리에 대한 것이고, 남의 프로그램이 쓰는 자리를 가리킬 때는 리포 밖을 가리켜야 맞다
 * (web-app-build 인계문 §3-1 의 예외). 환경변수 탈출구를 둔다.
 */
let warnedGuess = false

/**
 * 리포 **밖** 자료의 뿌리.
 *
 * ★★★ **못 찾으면 조용히 넘어가지 않고 «한 줄로» 죽는다** [D7].
 *   앞 판은 `process.cwd()` 에서 **네 칸 위**를 추측했다. 그 추측은 리포가
 *   `…/Project/02_apps/argus/apps/web` 에 **정확히** 놓였을 때만 맞는다 — 갓 복제한
 *   리포를 다른 자리에 두면 엉뚱한 폴더를 가리키고, `readText` 가 그 실패를 **삼켜서**
 *   `rows: null` 이 되고, 시험 열둘이 `expected null not to be null` 로 죽는다.
 *   **무엇이 없는지 아무도 말해 주지 않는다** — 이 리포가 되풀이하는 「조용한 고장」이다.
 *
 * ⇒ 규칙: `ARGUS_PROJECT_DIR` 이 있으면 **그것만** 쓴다(없는 자리면 거기서 죽는다).
 *   없으면 옛 추측을 해 보되 **그 자리가 진짜 프로젝트 뿌리인지 확인**하고, 아니면
 *   **무엇을 설정해야 하는지 이름을 대며** 죽는다.
 */
function projectDir(): string {
  const env = process.env.ARGUS_PROJECT_DIR
  if (env) {
    if (!fs.existsSync(env)) {
      throw new ConfigError(
        'ARGUS_PROJECT_DIR 이 **없는 자리**를 가리킨다.',
        `  가리키는 자리: ${env}\n` +
          '  리포 밖 자료(달력·입찰·공개시장운영)의 뿌리를 가리켜야 한다.',
      )
    }
    return env
  }
  const guess = path.resolve(process.cwd(), '..', '..', '..', '..')
  if (looksLikeProjectRoot(guess)) {
    if (!warnedGuess) {
      warnedGuess = true
      //   추측이 맞았어도 **추측이라고 말한다** — 맞는 날과 틀리는 날이 똑같이 조용하면 안 된다.
      console.warn(
        `[calendar] ARGUS_PROJECT_DIR 이 없어서 cwd 에서 **추측**했다: ${guess}\n` +
          '  다른 자리에 복제하면 이 추측은 깨진다. 설정해 두는 쪽이 낫다.',
      )
    }
    return guess
  }
  /*  ★ 공개 메시지에는 **경로가 없다** — `ARGUS_PROJECT_DIR` 이라는 **이름**만 댄다.
      그것이 「무엇이 없는지」를 말하는 데 필요한 전부이고(D7 의 받아들이는 기준),
      어디를 들여다봤는지는 **고치는 사람**이 서버 로그에서 본다. */
  throw new ConfigError(
    '리포 밖 자료의 뿌리를 못 찾았다 — `ARGUS_PROJECT_DIR` 을 설정하라.',
    `  추측한 자리: ${guess}\n` +
      `  거기 있어야 할 것: ${EXTERNAL_ROOTS.join(' · ')}\n` +
      '  이 자료는 리포 밖에 산다(달력·국고 입찰·공개시장운영·금통위·정책). 남의 프로그램이\n' +
      '  쓰는 자리라 리포 안으로 못 옮긴다 — 그래서 **경로를 받아야** 한다.',
  )
}

/** 선언된 원천 경로들의 **첫 토막** — 「여기가 프로젝트 뿌리인가」를 그것으로 묻는다. */
const EXTERNAL_ROOTS: string[] = []

function looksLikeProjectRoot(dir: string): boolean {
  //   ★ 목록을 손으로 적지 않는다 — `SOURCE_PATHS` 가 정본이고 여기서 **파생**한다.
  //     손으로 적으면 원천이 하나 늘 때 이 확인이 조용히 낡는다.
  if (EXTERNAL_ROOTS.length === 0) {
    for (const rel of Object.values(SOURCE_PATHS)) {
      const head = rel.split('/')[0]
      if (head && !EXTERNAL_ROOTS.includes(head)) EXTERNAL_ROOTS.push(head)
    }
  }
  return EXTERNAL_ROOTS.some((head) => fs.existsSync(path.join(dir, head)))
}

/** 리포 안 — `public/data` 는 `pnpm dev` 의 cwd(`apps/web`) 기준이다. */
function webDir(): string {
  return process.env.ARGUS_WEB_DIR ?? process.cwd()
}

/**
 * 미국 휴장·조기폐장 — `날짜,명칭,시장,구분,시각ET,확인,출처`. **리포 안에서 버전이
 * 남는 표**다(`apps/web/data/`).
 *
 * ★★★ **손으로 유지한다.** 자동 수집기가 없다 ⇒ 줄마다 `확인` 과 `출처` 를 적는다:
 *   `공식` 공식 쪽에서 그대로 받았다 · `규칙` 연방공휴일 규칙과 날짜 산수로 냈다 ·
 *   `미확인` 그 해 표를 못 받아 **앞 해의 관례로 적어 둔 것**이다.
 *   화면은 `미확인` 을 **말풍선에 적는다** — 지우면 그날이 조용히 사라지고, 그냥
 *   두면 틀린 날을 사실처럼 세운다. 둘 다 나쁘므로 **표시해서 세운다.**
 * ★ 채권 = SIFMA 권고(조기폐장 14:00 · 성금요일만 12:00) · 주식 = NYSE(13:00).
 *   **둘이 갈리는 날이 있다** — 성금요일은 채권이 일찍 닫고 주식은 쉰다.
 * ⚠ 경로를 `..` 로 올라간다 — 돌리는 앱이 `apps/web` 일 수도 `apps/web-astryx`
 *   일 수도 있고, **둘 다 같은 파일을 봐야** 한다.
 */
export const US_HOLIDAYS = path.join('..', 'web', 'data', 'us_holidays.csv')

export { PREV_MONTHS, PREV_ROUNDS }

export const SOURCE_PATHS = {
  econ: '03_data/collect/out/econ_calendar.csv',
  ktbAuction: '02_apps/rawdata/data/ktb_auction.csv',
  /** 교환·매입의 **금액**. `ktb_auction.csv` 의 교환·바이백 행은 날짜와 제목만 있다
   *  (97행 전부 금액 빈칸) — 수집기가 그 둘을 **일부러 다른 파일로** 냈다. 까닭은
   *  `rawdata/src/ktbswap.py` 머리에 있다: 그 금액을 `ktb_auction.csv` 에 채우면 v2
   *  `ktb_issuance.py` 의 순발행이 **말없이** 바뀐다. */
  ktbSwap: '02_apps/rawdata/data/ktb_swap.csv',
  ktbSchedule: '02_apps/rawdata/data/ktb_schedule.csv',
  omo: '02_apps/rawdata/data/omo.csv',
  omoPre: '02_apps/rawdata/data/omo_pre.csv',
  mpc: '02_apps/rawdata/data/mpc.csv',
  /** 휴장일 — `날짜,명칭,요일`. 2020~ 796행. 주 격자의 「휴장」 줄이 여기서 난다.
   *  ★ 2026-11-23 까지 **선언만 되어 있고 아무도 안 읽던** `omoPre` 와 같은 자리였다 —
   *    파일이 있다고 화면이 보는 것이 아니다. */
  holidays: '02_apps/rawdata/data/holidays.csv',
  /*  ⚠ 미국 휴장표는 **리포 밖이 아니다** — `US_HOLIDAYS` 를 보라. 손으로 유지하는
      표라서 자료 수집기가 쓰는 자리와 성격이 다르고, **버전이 남아야** 한다. */
  policy: '01_research/policy-season/out/policy.json',
} as const

export const DUMP_PATH = 'public/data/calendar_tab.json'
export const DUMP_SCRIPT = 'scripts/dump_calendar_tab.py'

/** 원천 한 줄. 화면이 「어디서 왔나」를 말할 수 있게 **읽은 사실만** 담는다. */
export type SourceNote = {
  id: string
  file: string
  /** 실제로 센 행 수. 못 읽었으면 `null`(0 이 아니다). */
  rows: number | null
  range: string | null
  note: string
}

/**
 * 리포 밖 파일 하나. **없으면 `null`, 뿌리가 틀렸으면 죽는다** — 둘은 다른 일이다.
 *
 * ★ 앞 판은 `catch { return null }` 로 **둘을 한 칸에 넣었다**. 그래서
 *   「이 원천 파일이 아직 없다」(정상 — `SourceNote.rows: null` 이 그걸 모델한다)와
 *   「뿌리 경로가 통째로 틀렸다」(설정 사고)가 화면에서 **똑같이 보였다**.
 */
/** 리포 **안**에 들여 둔 공개 출처 사본이 사는 자리.
 *
 *  ⚠ `__dirname` 을 안 쓴다 — 번들러를 거치면 없거나 엉뚱한 자리다. 이 파일이
 *    `public/data` 를 찾을 때 이미 쓰는 `webDir()` 와 **같은 자**를 쓴다. */
function vendoredDir(): string {
  return path.join(webDir(), 'data', 'calendar')
}

/**
 * 리포 안의 사본을 읽어 본다 — **데스크의 산 파일이 없을 때만**.
 *
 * ★★★ 왜 생겼나 [인계 2026-12-14]. 이 원천들은 리포 **밖**에 살고, 위
 *   `projectDir()` 의 주석대로 **남의 프로그램이 쓰는 자리**라 원본을 옮길 수 없다.
 *   그런데 갓 복제한 트리에는 그 뿌리가 **아예 없어서** `cal/events`·`cal/moef`·
 *   `cal/bok`·`admin/data-status?v=recon` 넷이 **500** 으로 섰다(실측). 공개 사본을
 *   받은 사람에게 「무엇이 없는지」만 말하고 **아무것도 못 보여 주는** 꼴이다.
 * ⇒ 여덟을 `apps/web/data/calendar/` 에 **들여 뒀다**. 전부 기획재정부·한국은행의
 *   **공개 공고**이고 출처는 그 폴더의 `PROVENANCE.md` 에 적혀 있다.
 *   (`econ_calendar.csv` 하나는 **안 들여왔다** — 상업 벤더에서 긁은 것이라 공개
 *    리포에 다시 실을 수 없다. 그 칸은 비고 화면이 그 사실을 말한다.)
 * ⚠ **산 파일이 늘 이긴다.** 들여 둔 사본은 찍은 날에 묶여 낡는다 — 데스크에서는
 *   `ARGUS_PROJECT_DIR` 아래의 것을 읽고 사본은 **없을 때만** 쓴다. 그래야
 *   「낡은 수를 조용히 보여 주는」 일이 안 생긴다.
 */
function readVendored(rel: string): string | null {
  try {
    return fs.readFileSync(path.join(vendoredDir(), path.basename(rel)), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    //   사본이 **없다** — 이 원천은 안 들여온 것이다(예: `econ_calendar.csv`).
    //   그것은 **답**이고 고장이 아니다.
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      return null
    }
    throw e // 권한·I/O 는 삼키지 않는다 — 삼키면 「없다」가 거짓이 된다
  }
}

function readText(rel: string): string | null {
  /*  ★ 사본으로 물러서는 때는 **변수가 아예 없을 때 하나뿐이다**(갓 복제한 트리).
   *  변수가 **틀린 자리**를 가리키는 것은 **설정 사고**이므로 사본이 있든 없든
   *  그대로 죽어야 한다 — `guards/external-root.test.ts` 가 그 둘을
   *  가르는 것을 못으로 박아 뒀고, 섞으면 「고쳐 놓은 줄 알았는데 낡은 사본을
   *  보고 있었다」가 된다. */
  const rootUnset = !process.env.ARGUS_PROJECT_DIR
  let root: string
  try {
    root = projectDir() // 뿌리가 틀렸으면 **여기서** 죽는다(한 줄로)
  } catch (e) {
    if (!rootUnset) {
      throw e // 변수가 **틀렸다** — 사본으로 덮지 않는다
    }
    //   변수가 아예 없다 — 갓 복제한 트리다. 들여 둔 사본이 있으면 그것으로 선다.
    const vendored = readVendored(rel)
    if (vendored !== null) {
      return vendored
    }
    throw e // 사본도 없으면 **이름을 대며** 죽는다(종전 그대로)
  }
  try {
    return fs.readFileSync(path.join(root, rel), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    //   그 파일만 없다 — 이것은 **답**이고 고장이 아니다. 다만 들여 둔 사본이
    //   있으면 그것이 「없다」보다 낫다.
    if (code === 'ENOENT' || code === 'ENOTDIR') return readVendored(rel)
    throw e // 권한·I/O 는 삼키지 않는다
  }
}

/* ══ CSV ══════════════════════════════════════════════════════════════════════
 *
 * 다섯 파일이 전부 **UTF-8 BOM + CRLF** 이고 `제목`·`요지` 안에 쉼표가 있어 큰따옴표로
 * 묶여 있다(`"국고채 10년물(국고04250-3212,03375-3206) …"`). 그래서 줄을 `split(',')`
 * 로 쪼개면 **조용히 열이 밀린다** — 터지지 않고 그럴듯한 틀린 표가 나온다.
 * 의존성을 더할 수 없으니(package.json 은 다른 세션 것) RFC4180 을 여기서 읽는다.
 */
export function parseCsv(text: string): string[][] {
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const out: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i] as string
    if (quoted) {
      if (c !== '"') field += c
      else if (s[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = false
      continue
    }
    if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      row.push(field)
      field = ''
      out.push(row)
      row = []
    } else if (c !== '\r') field += c
  }
  /* 마지막 줄에 개행이 없을 수도 있다. 빈 꼬리는 행으로 세지 않는다. */
  if (field !== '' || row.length > 0) {
    row.push(field)
    out.push(row)
  }
  return out
}

/* 한 줄 = 열 이름 → 글자. 내장 `Record<K,V>` 를 가리지 않도록 `Row` 로 둔다 —
 * 같은 이름을 두 뜻으로 쓰면 다음 사람이 제네릭을 쓰려다 막힌다. */
export type Row = { [key: string]: string }

/** 머리줄을 열 이름으로. 열이 모자란 줄은 **버리지 않고** 빈 칸으로 채운다. */
export function records(text: string): Row[] {
  const grid = parseCsv(text)
  const head = grid[0]
  if (!head) return []
  const out: Row[] = []
  for (let r = 1; r < grid.length; r++) {
    const line = grid[r] as string[]
    const o: Row = {}
    for (let c = 0; c < head.length; c++) o[head[c] as string] = (line[c] ?? '').trim()
    out.push(o)
  }
  return out
}

/** 빈 칸은 **0 이 아니라 못 잰 것**이다. */
export function numOf(v: string | undefined): number | null {
  if (v == null) return null
  const t = v.trim()
  if (t === '') return null
  const n = Number(t.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

function intOf(v: string | undefined): number | null {
  const n = numOf(v)
  return n == null ? null : Math.round(n)
}

/** D-n 라벨. 데스크는 **달력일**로 센다(`dDays` 가 그 규칙이다).
 *  「0」과 「못 잰다」를 섞지 않는다 — 날짜를 못 읽으면 `null` 이고 빈 글자다. */
export function dLabel(dn: number | null | undefined): string {
  if (dn == null) return ''
  if (dn === 0) return 'D-0'
  return dn > 0 ? `D-${dn}` : `D+${-dn}`
}

/* ══ 주 단위 달력 — 코이핀 `ecal` 복제 ═══════════════════════════════════════
 *
 * [OWNER 2026-11-03] 「코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고 복제」.
 * `scratchpad/koyfin_live/ecal_달력주단위.jpg` 를 열고 옆에 놓고 맞춘 것:
 *   **요일이 열**이고 사건이 **카드**다. 카드는 이름 · 나라 · 시각 배지 뒤에
 *   `Actual / Consensus / Previous` **세 줄**이고 모르는 값은 `-` 한 글자다.
 *   사건이 없는 요일은 빈 칸이 아니라 **「자료 없음」 칸**이다 — 빈 칸은 「안 봤다」로 읽힌다.
 *
 * ★★ 자료가 **있다.** 2026-11-03 에 앞 레인이 `public/data/calendar.json` 에 `econ` 키를
 *   실었고 네 열이 다 찼다(중요도 68/68 · 이전치 59 · 컨센서스 48 · 실제치 33).
 *   그 전까지 이 탭은 「예상·이전치가 비어 있다」고 적고 있었는데 **그게 거짓이었다** —
 *   「없다」를 적기 전에 창고를 다 본다(CLAUDE.md).
 *
 * ★ **글자와 숫자를 짝으로** 싣는다. 원천이 `"676K"` 와 `676000` 을 둘 다 주므로
 *   **글자 쪽을 보여 주고 숫자 쪽으로 잰다.** 숫자만 쓰면 `676K` 가 `676` 이 되어
 *   백만 배 틀리고, 글자만 쓰면 실제−컨센서스를 못 센다.
 *
 * ⚠ 서프라이즈를 **한 열로 모으지 않는다.** 행마다 단위가 %·K·M 이라 한 열에 모으면
 *   그 열은 어떤 단위도 아니게 된다. 카드 **안에서만** 실제와 컨센서스를 견준다 —
 *   한 카드 안에서는 셋이 같은 단위다. 색은 안 입힌다(좋/나쁨은 포지션이 말한다).
 */

/** 달력 카드 한 장. 글자와 숫자가 **짝**이다. */
export type EconCard = {
  id: string
  date: string
  /** KST. 원천이 이미 KST 로 준다. */
  time: string
  cc: string
  country: string
  /** 1~3. 원천에 없으면 `null`. */
  importance: number | null
  event: string
  eventKo: string | null
  /** 칸에 서는 짧은 이름 — 주 격자의 한 줄이 이것이다(`econShort`). */
  short: string
  /** 원천 글자 그대로 — 단위가 붙어 있다(`"2.9%"` · `"676K"`). 숫자로 바꾸지 않는다. */
  actual: string | null
  consensus: string | null
  previous: string | null
  /** 같은 수의 숫자 쪽. **정렬·비교만** 이쪽으로 한다. */
  actualNum: number | null
  consensusNum: number | null
  previousNum: number | null
  source: string
  /** `econ.history.series` 를 집는 열쇠. **덤프가 짓는다**(`eventId` 가 아니다 — 아래
   *  `EconHistory` 머리 ★★★). 못 지은 카드는 `null` 이고 뜨는 창이 안 열린다. */
  seriesKey: string | null
}

/** 입찰 예정·정책 회의 한 줄 — [job3 2026-11-06] cal 세 라우트를 한 주 격자로 합치며 생겼다.
 *  `EconCard` 를 안 쓴다 — 실제·컨센서스·전기가 **구조적으로 없는** 사건에 그 셋을 null 로
 *  채우면 「아직 못 쟀다」(미래의 econ 카드와 같은 모양)로 읽혀 거짓말이 된다. */
/** 주 격자의 **줄 종류**. 격자가 이 다섯으로 묶어 그린다 — 입찰 · 한은 · 정책 · 지표 · 휴장.
 *
 *  ★ `econ` 은 `extra` 에 안 들어간다(지표는 `EconDay.cards` 에 산다). 그래도 이 열거에
 *    드는 까닭은 **격자가 다섯을 한 자로 묶기** 때문이다 — 종류가 두 자리에 갈려 적히면
 *    한 자리는 반드시 낡는다. */
export type ExtraKind = 'auction' | 'bok' | 'policy' | 'econ' | 'holiday'

export type ExtraCard = {
  id: string
  label: string
  kind: ExtraKind
  /** 예정 금액(억원). 한은 공고에만 있다 — 국고채 달력은 **금액을 안 준다**. */
  planEok?: number | null
  /** 만기일 — 통안증권 공고에만 있다(`omo_pre.csv` 의 `만기일`). 없으면 빈 글자. */
  maturity?: string
  /** 발표 안 된 값으로 세운 줄. **점선**으로 그리고 좋/나쁨 색을 절대 안 쓴다. */
  assumed?: boolean
  /** 입찰 시각(KST). 국고채 달력은 안 준다 — 한은 공고에만 있다. */
  time?: string
  /** 줄 오른쪽에 적는 값 글자. `23,000` · `공고 전` · 빈 글자. */
  valueText?: string
  /** 말풍선 한 줄. */
  tip?: string
  /**
   * 입찰의 **꼬리 줄** — 응찰배수와 6회 평균. 흐리게 한 줄 더 선다.
   *
   * ★ 물량과 수요(응찰배수)는 **다른 수**라 한 줄에 둘을 적으면 어느 쪽이 큰지 모른다.
   *   목업이 둘째 줄로 가른 까닭이고, `delta` 에만 색이 붙는다.
   */
  sub?: { name: string; value: string; delta: number | null } | null
}

/** 그날이 금리에 **얼마나 걸리나**. 열 머리의 농도가 이 셋을 따른다. */
export type DaySense = 'quiet' | 'normal' | 'sensitive'

/**
 * 하루의 민감도 — [OWNER 2026-11-23] 가 준 **간단한 자**다(베타 합이 아니다).
 *
 *   sensitive — 그날 **정책 회의**(금통위·FOMC)가 있거나, **같은 KST 시각**에 지표가 셋 이상
 *   normal    — 입찰·한은 운영·지표가 하나라도 있다
 *   quiet     — 아무것도 없다
 *
 * ★ **휴장만 있는 날은 `quiet`** 이다 — 휴장은 셋 중 어느 것도 아니다.
 * ★ 시각이 빈 지표는 **한 묶음으로 안 센다** — 시각을 모르는 것을 「같은 시각」이라 세면
 *   없는 동시성을 지어낸다.
 */
export function daySense(cards: readonly EconCard[], extra: readonly ExtraCard[]): DaySense {
  if (extra.some((x) => x.kind === 'policy')) return 'sensitive'
  const byTime = new Map<string, number>()
  for (const c of cards) {
    if (!c.time) continue
    byTime.set(c.time, (byTime.get(c.time) ?? 0) + 1)
  }
  for (const n of byTime.values()) if (n >= 3) return 'sensitive'
  if (cards.length > 0) return 'normal'
  if (extra.some((x) => x.kind === 'auction' || x.kind === 'bok')) return 'normal'
  return 'quiet'
}

export type EconDay = {
  date: string
  /** `11-03 (화)`. */
  label: string
  today: boolean
  cards: EconCard[]
  /** 그날의 입찰 예정·정책 회의. `withCalExtras()` 가 채운다 — econ 전용 주는 늘 `[]`. */
  extra: ExtraCard[]
  /** 민감도 — `daySense()` 가 센다. 화면은 읽기만 한다(캐논 「화면은 셈하지 않는다」). */
  sense: DaySense
}

export type EconWeek = {
  id: string
  /** `11-02 ~ 11-08`. */
  label: string
  /** 오늘이 든 주인가. */
  current: boolean
  /** `이번 주` · `다음 주` · `지난 주` · `2주 뒤`. 주가 셋 넘게 서므로 이름이 필요하다. */
  rel: string
  /** 이번 주에서 몇 주 떨어졌나. 음수가 과거다. */
  offset: number
  days: EconDay[]
  count: number
  /** **이 주**의 네 열이 몇 건에 찼나. 창 전체(±7일) 수를 쓰면 격자에 안 보이는 사건까지
   *  센 것이 되어 「25건인데 69건이라 적힌」 어긋남이 난다. 화면이 세지 않게 여기서 센다. */
  filled: { importance: number; previous: number; consensus: number; actual: number }
}

/* ══ 뜨는 창의 과거 회차 ═════════════════════════════════════════════════════
 * [OWNER 2026-11-04] 「누르면 그 **과거 이력**들이 쭉 나오는 거야 — 창 하나가 위에 새로
 * 떠서」. 부품은 `components/Sheet.tsx` 하나이고 여기가 그 창에 들어가는 자료다.
 *
 * ★★★ **`eventId` 로 묶지 마라.** 원천의 `event_id` 는 계열 번호가 아니라 **회차 번호**다
 *   (실측 2026-11-04 — 미 실업수당 청구: 10-15 558719 · 10-22 559167 · 10-29 559749).
 *   그걸로 묶으면 모든 묶음이 한 회차짜리가 되고 창이 늘 빈다. 그리고 그 결함은 화면에서
 *   「아직 자료가 안 쌓였다」와 **구별이 안 된다**.
 * ⇒ 묶는 열쇠는 카드의 `seriesKey`(= `source|cc|접미 뗀 이름`)이고 **덤프가 짓는다.**
 *   화면이 제 손으로 열쇠를 만들면 접미 규칙이 두 자리에 생긴다.
 */

/** 한 회차. 코이핀 `ecal` 카드와 같은 셋(실제·컨센서스·전기) + 개정 횟수. */
export type EconRound = {
  date: string
  /** 원천 글자 그대로 — 단위가 붙어 있다(`"2.9%"` · `"676K"`). */
  actual: string | null
  consensus: string | null
  previous: string | null
  /** 같은 수의 숫자 쪽. 비교·그림만 이쪽으로 한다. */
  actualNum: number | null
  consensusNum: number | null
  previousNum: number | null
  /** 이 회차를 몇 번 다시 받았나. **1 이면 개정을 못 본 것**이고 0 이 아니다. */
  vintages: number
}

export type EconSeries = {
  key: string
  source: string
  cc: string
  country: string
  event: string
  eventKo: string | null
  /** 이력에 **있는** 회차 수. `shown` 보다 클 수 있다 — 끊었다는 사실을 숨기지 않는다. */
  rounds: number
  /** 실제로 실은 회차 수. 화면이 「97개 중 48」을 적을 수 있다(코이핀 식). */
  shown: number
  /** **이력에 있는 전부**의 폭. 끊었으면 `minDate < shownFrom` 이다 — 그 어긋남이
   *  「97개 중 48」을 말하게 하는 자리라서 실은 쪽으로 맞춰 적지 않는다. */
  minDate: string | null
  maxDate: string | null
  /** **실은** 회차의 폭. 화면이 `points[0]` 을 더듬지 않게 같이 싣는다. */
  shownFrom: string | null
  shownTo: string | null
  points: EconRound[]
}

export type EconHistory = {
  keys: number
  rounds: number
  shown: number
  /** 열쇠마다 끊은 회차 수. 화면이 이 수를 손으로 적지 않게 덤프가 싣는다. */
  cap: number
  /** 이력 파일의 행수·폭. 창(±7일)과 다른 수다. */
  rows: number
  minDate: string | null
  maxDate: string | null
  /** 이력에만 있고 ±7일 창에 카드가 없어서 **안 실은** 열쇠 수. 「없다」와 다르다. */
  unlinkedKeys: number
  series: Record<string, EconSeries>
}

export type EconView = {
  weeks: EconWeek[]
  rows: number
  minDate: string | null
  maxDate: string | null
  /** 네 열이 실제로 찬 행 수. 「0」과 「아직 못 잼」을 가르는 수다. */
  filled: { importance: number; previous: number; consensus: number; actual: number }
  /** 원천별 건수 — 둘(te · investing)이 같은 지표를 각각 들고 온다. */
  bySource: { id: string; n: number }[]
  /** 뜨는 창이 띄울 계열. 덤프가 없으면 `null` — 빈 객체로 메우지 않는다. */
  history: EconHistory | null
}

/** 월요일 시작 주의 월요일. 날짜 글자만 쓰고 지역 시간대를 타지 않는다(UTC 로 센다). */
function mondayOf(iso: string): string | null {
  const t = Date.parse(`${iso}T00:00:00Z`)
  if (Number.isNaN(t)) return null
  const d = new Date(t)
  /* `getUTCDay()` 는 일요일이 0 이다 — 월요일 시작으로 옮긴다. */
  const shift = (d.getUTCDay() + 6) % 7
  return new Date(t - shift * DAY_MS_CAL).toISOString().slice(0, 10)
}

const DAY_MS_CAL = 86_400_000
const DOW_KO = ['월', '화', '수', '목', '금', '토', '일'] as const

function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS_CAL).toISOString().slice(0, 10)
}

/** `2026-11-03` → `11-03`. 해는 주 머리에서 한 번만 말한다. */
function md(iso: string): string {
  return iso.slice(5)
}

/** 이번 주에서 떨어진 주 수 → 이름. 수만 적으면 `-1` 이 과거인지 미래인지 안 보인다. */
function relWeek(offset: number): string {
  if (offset === 0) return '이번 주'
  if (offset === 1) return '다음 주'
  if (offset === -1) return '지난 주'
  return offset > 0 ? `${offset}주 뒤` : `${-offset}주 전`
}

/** 덤프가 싣는 한 줄. 열 이름은 `scripts/dump_calendar.py` 가 정한다. */
type EconRaw = {
  date?: string
  time?: string
  cc?: string
  country?: string
  importance?: number | null
  event?: string
  eventKo?: string | null
  actual?: string | null
  actualNum?: number | null
  consensus?: string | null
  consensusNum?: number | null
  previous?: string | null
  previousNum?: number | null
  source?: string
  eventId?: string
  seriesKey?: string
}

type EconDump = {
  rows?: number
  minDate?: string
  maxDate?: string
  filled?: Partial<EconView['filled']>
  sources?: Record<string, number>
  events?: EconRaw[]
  history?: EconHistory
}

/** 빈 글자는 **못 잰 것**이다 — `''` 와 `null` 을 한 자리로 모은다. */
function strOrNull(v: string | null | undefined): string | null {
  const t = (v ?? '').trim()
  return t === '' ? null : t
}

function econCard(r: EconRaw): EconCard {
  const date = r.date ?? ''
  return {
    id: `${r.source ?? ''}-${r.eventId ?? ''}-${date}-${r.time ?? ''}`,
    date,
    time: r.time ?? '',
    cc: r.cc ?? '',
    country: r.country ?? '',
    importance: r.importance ?? null,
    event: r.event ?? '',
    eventKo: strOrNull(r.eventKo),
    short: econShort(String(r.event ?? '')),
    actual: strOrNull(r.actual),
    consensus: strOrNull(r.consensus),
    previous: strOrNull(r.previous),
    actualNum: r.actualNum ?? null,
    consensusNum: r.consensusNum ?? null,
    previousNum: r.previousNum ?? null,
    source: r.source ?? '',
    /* ⛔ 없으면 **지어내지 않는다.** 여기서 `source|cc|event` 를 만들면 접미를 떼는
       규칙이 화면에도 생기고, 덤프와 한 글자만 달라도 창이 영영 빈다. */
    seriesKey: strOrNull(r.seriesKey),
  }
}

/**
 * `public/data/calendar.json` 의 `econ` 블록 → 주 × 요일 격자.
 *
 * 주는 **자료가 있는 주 전부**다. 코이핀은 한 주만 보이고 화살표로 넘기는데, 우리 수집기는
 * ±7일만 들고 오므로 주가 둘~셋뿐이다 ⇒ 넘기는 단추를 만들 자리가 아니다. 안 보이는 주가
 * 생기면 그 주의 사건이 화면에서 사라지고, 사라진 것은 「없는 것」으로 읽힌다.
 */
/** 한 주의 네 열이 몇 건에 찼나. **`''`(안 온 것)만 빈 것으로 센다** — `0` 은 값이다. */
function countFilled(days: EconDay[]): {
  importance: number
  previous: number
  consensus: number
  actual: number
} {
  let importance = 0
  let previous = 0
  let consensus = 0
  let actual = 0
  for (const d of days) {
    for (const c of d.cards) {
      if (c.importance != null) importance++
      if (c.previous !== '') previous++
      if (c.consensus !== '') consensus++
      if (c.actual !== '') actual++
    }
  }
  return { importance, previous, consensus, actual }
}

export function econView(cal: unknown, todayIso: string): EconView | null {
  const block = (cal as { econ?: EconDump } | null)?.econ
  const raw = block?.events
  if (!Array.isArray(raw)) return null

  const cards = raw.map(econCard).filter((c) => c.date !== '')
  const dates = cards.map((c) => c.date).sort()
  const minDate = dates[0] ?? null
  const maxDate = dates[dates.length - 1] ?? null

  /* 주의 범위는 **자료의 범위 ∪ 오늘**이다. 오늘이 자료 밖에 있어도 이번 주는 선다 —
     빈 주를 안 세우면 「오늘은 아무 일도 없다」와 「수집이 멈췄다」가 같아 보인다. */
  const first = mondayOf(minDate && minDate < todayIso ? minDate : todayIso)
  const lastSeed = maxDate && maxDate > todayIso ? maxDate : todayIso
  const last = mondayOf(lastSeed)
  const thisWeek = mondayOf(todayIso)

  const weeks: EconWeek[] = []
  if (first != null && last != null) {
    for (let mon = first; mon <= last; mon = addDays(mon, 7)) {
      const days: EconDay[] = []
      for (let i = 0; i < 7; i++) {
        const date = addDays(mon, i)
        const mine = cards
          .filter((c) => c.date === date)
          .sort((a, b) => a.time.localeCompare(b.time) || a.event.localeCompare(b.event))
        days.push({
          date,
          label: `${md(date)} (${DOW_KO[i]})`,
          today: date === todayIso,
          cards: mine,
          extra: [],
          sense: daySense(mine, []),
        })
      }
      const offset =
        thisWeek == null ? 0 : Math.round((Date.parse(mon) - Date.parse(thisWeek)) / (7 * DAY_MS_CAL))
      weeks.push({
        id: mon,
        label: `${md(mon)} ~ ${md(addDays(mon, 6))}`,
        current: offset === 0,
        rel: relWeek(offset),
        offset,
        days,
        count: days.reduce((n, d) => n + d.cards.length, 0),
        filled: countFilled(days),
      })
    }
  }

  /* ★ **이번 주가 맨 위다.** 날짜순으로 두면 열자마자 보이는 것이 «지난 주»가 되고, 그건
     이 화면이 답하는 질문(「이번 주에 무엇이 언제 나오나」)의 답이 아니다. 코이핀 `ecal` 도
     이번 주로 열고 화살표로 넘긴다 — 우리는 넘길 주가 둘뿐이라 아래에 이어 둔다.
     순서: 이번 주 → 앞으로(가까운 것부터) → 지난(가까운 것부터). */
  weeks.sort((a, b) => {
    if (a.offset === b.offset) return 0
    if (a.offset >= 0 && b.offset >= 0) return a.offset - b.offset
    if (a.offset < 0 && b.offset < 0) return b.offset - a.offset
    return a.offset >= 0 ? -1 : 1
  })

  const count = (pick: (c: EconCard) => unknown) => cards.filter((c) => pick(c) != null).length
  const bySource = Object.entries(block?.sources ?? {}).map(([id, n]) => ({ id, n: Number(n) }))

  return {
    weeks,
    rows: block?.rows ?? cards.length,
    minDate,
    maxDate,
    filled: {
      importance: block?.filled?.importance ?? count((c) => c.importance),
      previous: block?.filled?.previous ?? count((c) => c.previous),
      consensus: block?.filled?.consensus ?? count((c) => c.consensus),
      actual: block?.filled?.actual ?? count((c) => c.actual),
    },
    bySource,
    history: block?.history ?? null,
  }
}

/** 카드 → 그 카드의 과거 회차. **고르기이지 셈이 아니다.**
 *
 * 화면이 `history.series[card.seriesKey!]` 를 손으로 쓰면 자리마다 기본값이 갈린다
 * (`?? {}` 와 `?? null` 이 섞인다) — 그러면 「회차 0회」와 「열쇠가 없다」가 같아 보인다.
 * 둘은 다르다: 앞은 쌓을 것이 없는 것이고 뒤는 **배선이 끊긴 것**이다. */
export function econSeriesOf(view: EconView | null, card: EconCard | null): EconSeries | null {
  if (view?.history == null || card?.seriesKey == null) return null
  return view.history.series[card.seriesKey] ?? null
}

/* ══ z — 입찰 규약 ════════════════════════════════════════════════════════════
 *
 * 정본은 `03_data/auction/src/derive.py` 머리글이다. 그 글자를 그대로 옮긴다:
 *
 *   창 = [t−730d, t) · `closed='left'` ⇒ **당일 행과 같은 날 형제 행을 둘 다 제외**한다
 *   (미리 보기 없음 · 같은 날 오염 없음) · 표준편차 `ddof=1` · 최소 8관측 · 테너별.
 *   부호: **`surprise_std` 양수 = 약한(약세) 입찰.** KR 은 `−btc_z`.
 *
 * ★ 「당일 제외」를 `<=` 로 쓰면 같은 날 다른 회차(이중 트랜치)가 서로의 창에 들어간다.
 *   날짜 비교를 `<` 로 두는 것이 그 조항의 전부다.
 * ★ `dealer_takeup_z` 는 **US 전용**이다(`primary_dealer_pct`). KR 원천에 PD 비중이
 *   없으므로 KR 행에서는 지어내지 않고 `null` 로 두고 `absent` 가 까닭을 적는다.
 */
export const Z_WINDOW_DAYS = 730
export const Z_MIN_OBS = 8
export const Z_SPEC = '테너별 730일 롤링 · 당일 제외(closed-left) · 최소 8관측 · ddof=1'

/** 한 테너의 시계열에 롤링 z. 입력은 **날짜 오름차순**이어야 한다. */
export function rollingZ(points: { date: string; value: number | null }[]): (number | null)[] {
  return points.map((p, i) => {
    if (p.value == null) return null
    const past: number[] = []
    for (let j = 0; j < i; j++) {
      const q = points[j] as { date: string; value: number | null }
      if (q.value == null) continue
      const gap = dDays(q.date, p.date)
      /* `gap > 0` 이 「같은 날 제외」이고 `gap <= 730` 이 창의 폭이다. */
      if (gap == null || gap <= 0 || gap > Z_WINDOW_DAYS) continue
      past.push(q.value)
    }
    if (past.length < Z_MIN_OBS) return null
    const mean = past.reduce((a, b) => a + b, 0) / past.length
    const varr = past.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (past.length - 1)
    if (!(varr > 0)) return null
    return (p.value - mean) / Math.sqrt(varr)
  })
}

/* ══ 지표 화면 ════════════════════════════════════════════════════════════════ */

export type EventRow = {
  id: string
  date: string
  /** KST. 원천이 이미 KST 로 준다(`date_kst`·`time_kst`). */
  time: string
  cc: string
  country: string
  /** 1~3. 원천에 없으면 `null`. */
  importance: number | null
  event: string
  eventKo: string
  /** 원천 글자 그대로 — 단위가 붙어 있다("2.9%" · "63K" · "7.13M"). 숫자로 바꾸지 않는다. */
  actual: string
  consensus: string
  previous: string
  source: string
  dn: number | null
}

export type BokRow = { date: string; hhmm: string; atKst: string; kind: string; target: string }

export type BokFacts = {
  rows: number | null
  minDate: string | null
  maxDate: string | null
  kinds: number | null
  mpcKinds: number | null
  futureRows: number | null
  minuteRows: number | null
  /** 그 분 단위 행들이 **어느 시기에** 있나. 실측하니 2013~2018 뿐이고 최근은 전부 정시다 —
   *  이 칸이 없으면 「요즘도 분까지 찍힌다」로 읽힌다. */
  minuteRange: string | null
  distinctTimes: number | null
}

export type EventsView = {
  today: string
  /** 덤프 생성 시각. parquet 쪽만 해당한다. */
  generated: string | null
  upcoming: EventRow[]
  recent: EventRow[]
  counts: { rows: number | null; past: number | null; today: number | null; next: number | null }
  window: { min: string | null; max: string | null }
  bok: BokFacts
  bokRecent: BokRow[]
  /** 실제로 분이 00 이 아닌 행들. 최근 창만 보이면 전부 정시라 「분 단위」라는 말이
   *  화면에 없는 말이 된다 — 골라낸 줄임을 패널이 같이 적는다. */
  bokMinute: BokRow[]
  /** Fed · BLS · 한은 **공식 발표 일정**. `econ_calendar.csv` 가 ±7일뿐이라 그 밖을 메운다.
   *
   *  ★ 이걸 다시 짜지 않았다. 「오늘」 탭 세션이 `scripts/dump_calendar.py` 로 이미
   *  `public/data/calendar.json` 을 떨구고 `lib/today.ts` 가 읽는 함수까지 갖고 있다.
   *  같은 parquet 을 두 번 펼치면 두 덤프가 갈리고, 갈린 뒤에는 어느 쪽이 맞는지 화면에서
   *  알 수 없다. 읽는 함수까지 **그 파일 것을 그대로** 부른다. */
  official: (CalEvent & { dn: number | null })[]
  /** 주 × 요일 격자 — 코이핀 `ecal` 복제. 덤프에 `econ` 이 없으면 `null`(0 이 아니다). */
  econ: EconView | null
  sources: SourceNote[]
  absent: Absent[]
}

type Dump = {
  generated?: string
  today?: string
  bok?: Partial<BokFacts> & { recent?: BokRow[]; minuteOnly?: BokRow[] }
  fomc?: { rows?: number; fomcRows?: number; expanded?: number; future?: number; events?: FomcEvent[] }
  ust?: {
    rows?: number
    cols?: number
    minDate?: string
    maxDate?: string
    auctionDateFilled?: number
    btcFilled?: number
    maxPerTerm?: number
    auctions?: UstRow[]
  }
  absent?: Absent[]
}

export type FomcEvent = { date: string; time: string; tz: string; title: string; link: string }

export type UstRow = {
  date: string
  announced: string
  cusip: string
  kind: string
  term: string
  offerUsd: number | null
  btc: number | null
  highRate: number | null
  highYield: number | null
  pdPct: number | null
  reopening: string
  maturity: string
}

/** 지난 지표는 몇 줄까지 보이나. 「다음」은 다 보이고(그게 화면의 일) 「지난」은 끊는다.
 *  ★ 끊은 수는 `counts.past` 에 그대로 남아 있어 화면이 「39건 중 16」을 말할 수 있다 —
 *  조용히 자르면 읽는 사람이 끊긴 자리를 자료의 끝으로 읽는다. */
const RECENT_EVENTS = 16

/** 공식 발표 일정은 앞에서 몇 건까지. 날짜가 ±7일 밖으로 나가므로 수로 끊는다. */
const OFFICIAL_LIMIT = 24

/**
 * 리포 **안**의 덤프. **없으면 `null`, 깨졌으면 죽는다** — 둘은 다른 일이다.
 *
 * ★ 앞 판은 모두 삼켰다. 그래서 **반쯤 쓰다 만 JSON** 이나 권한 사고가 화면에서
 *   「덤프가 아직 없다」(`DUMP_MISSING`)와 **똑같이** 보였다 — 「덤프를 돌려라」라고
 *   적힌 안내를 보고 돌려도 안 고쳐지는 자리다.
 */
/**
 * **화면이 읽는 열쇠 전부.** 하나라도 없으면 리더가 「없음」(`null`)을 돌린다.
 *
 * ★★★ 형 **바로 옆**에 둔다 — 칸을 더하면서 이 줄을 안 고치면, 다음 덤프 주기까지
 *   화면이 죽는다(2026-11-24 실측: 본 체크아웃의 `cal/moef` 가 그래서 500 이었다).
 * ⚠ 「값이 `null`」과 「열쇠가 없음」은 다르다 — 앞엣것은 답이고 뒤엣것만 막는다.
 */
export const DUMP_KEYS = [
  'generated',
  'today',
  'absent',
  'bok.mpcKinds',
  'bok.futureRows',
  'bok.minuteRows',
  'bok.recent',
  'fomc.events',
  'ust.maxPerTerm',
  'ust.auctions',
] as const

function readDump(): Dump | null {
  let text: string
  try {
    text = fs.readFileSync(path.join(webDir(), DUMP_PATH), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT' || code === 'ENOTDIR') return null // 아직 안 돌렸다 — 답이다
    throw e
  }
  try {
    const d = JSON.parse(text) as Dump
    //  모양까지 본다 — 「읽혔다」와 「쓸 수 있다」는 다른 물음이다.
    return missingKey(d, DUMP_KEYS) == null ? d : null
  } catch (e) {
    throw new Error(
      `${DUMP_PATH} 가 깨졌다 — 「없다」가 아니라 «읽을 수 없다»다.
` +
        `  다시 만들려면: python ${DUMP_SCRIPT}
` +
        `  원래 오류: ${(e as Error).message}`,
    )
  }
}

const DUMP_MISSING: Absent = {
  id: 'calendar_tab_dump',
  label: 'parquet 원천 (bok_schedule · fed_calendar · treasury_announced)',
  reason: `\`${DUMP_PATH}\` 를 못 읽었어요. Next 는 parquet 을 직접 못 읽으니 \`python ${DUMP_SCRIPT} --write\` 를 한 번 돌려야 해요.`,
}

/** 이벤트 한 줄 → 화면 행. 「0」과 빈 칸을 섞지 않으려고 숫자는 `null` 로 떨군다. */
function eventRow(r: Row, today: string): EventRow {
  const date = r['date_kst'] ?? ''
  return {
    id: r['event_id'] || `${date}-${r['source'] ?? ''}-${r['event'] ?? ''}`,
    date,
    time: r['time_kst'] ?? '',
    cc: r['cc'] ?? '',
    country: r['country_ko'] ?? '',
    importance: intOf(r['importance']),
    event: r['event'] ?? '',
    eventKo: r['event_ko'] ?? '',
    actual: r['actual'] ?? '',
    consensus: r['consensus'] ?? '',
    previous: r['previous'] ?? '',
    source: r['source'] ?? '',
    dn: dDays(today, date),
  }
}

export function eventsView(todayIso: string): EventsView {
  const sources: SourceNote[] = []
  const absent: Absent[] = []

  const raw = readText(SOURCE_PATHS.econ)
  let upcoming: EventRow[] = []
  let recent: EventRow[] = []
  let counts: EventsView['counts'] = { rows: null, past: null, today: null, next: null }
  let window: EventsView['window'] = { min: null, max: null }

  if (raw == null) {
    sources.push({ id: 'econ_calendar', file: SOURCE_PATHS.econ, rows: null, range: null, note: '못 읽었어요' })
    absent.push({
      id: 'econ_calendar',
      label: '지표 캘린더 (TE · Investing)',
      reason: `\`${SOURCE_PATHS.econ}\` 를 못 읽었어요. 리포 밖 경로라 \`ARGUS_PROJECT_DIR\` 로 덮을 수 있어요.`,
    })
  } else {
    const rows = records(raw).map((r) => eventRow(r, todayIso))
    const dates = rows.map((r) => r.date).sort()
    /* 「오늘 이후」와 「지난 것」을 **날짜**로 가른다 — 원천의 `bucket` 은 수집 시점
     * 기준이라 수집이 하루 밀리면 오늘 것이 `next` 에 남는다. 날짜가 사실이다. */
    upcoming = rows.filter((r) => r.dn != null && r.dn >= 0).sort(byDateTime)
    recent = rows
      .filter((r) => r.dn != null && r.dn < 0)
      .sort(byDateTimeDesc)
      .slice(0, RECENT_EVENTS)
    counts = {
      rows: rows.length,
      past: rows.filter((r) => r.dn != null && r.dn < 0).length,
      today: rows.filter((r) => r.dn === 0).length,
      next: rows.filter((r) => r.dn != null && r.dn > 0).length,
    }
    window = { min: dates[0] ?? null, max: dates[dates.length - 1] ?? null }
    sources.push({
      id: 'econ_calendar',
      file: SOURCE_PATHS.econ,
      rows: rows.length,
      range: window.min && window.max ? `${window.min} ~ ${window.max}` : null,
      note: 'TE + Investing 두 원천이 같은 지표를 각각 들고 온다 — 합치지 않고 둘 다 보인다',
    })
    if (upcoming.length === 0)
      absent.push({
        id: 'econ_calendar_future',
        label: '다음 지표',
        reason: `\`econ_calendar.csv\` ${rows.length}행이 ${window.min}~${window.max} 뿐이라 오늘(${todayIso}) 이후가 0건이에요. 수집기가 ±7일만 들고 와요.`,
      })
    /* 서프라이즈(실제−컨센서스) 열을 두지 않은 까닭을 이름으로 적는다. */
    absent.push({
      id: 'surprise_column',
      label: '서프라이즈 (실제 − 컨센서스)',
      reason:
        '한 열에 %·K·M 이 섞여 있어 행마다 단위가 달라요. 차를 한 열에 모으면 그 열은 어떤 단위도 아니게 돼서, 실제·컨센서스를 나란히 두고 읽는 쪽을 골랐어요.',
    })
  }

  const dump = readDump()
  const bokBlock = dump?.bok
  const bok: BokFacts = {
    rows: bokBlock?.rows ?? null,
    minDate: bokBlock?.minDate ?? null,
    maxDate: bokBlock?.maxDate ?? null,
    kinds: bokBlock?.kinds ?? null,
    mpcKinds: bokBlock?.mpcKinds ?? null,
    futureRows: bokBlock?.futureRows ?? null,
    minuteRows: bokBlock?.minuteRows ?? null,
    minuteRange: bokBlock?.minuteRange ?? null,
    distinctTimes: bokBlock?.distinctTimes ?? null,
  }
  if (dump == null) absent.push(DUMP_MISSING)
  else {
    sources.push({
      id: 'bok_schedule',
      file: `${DUMP_PATH} ← bok_schedule.parquet`,
      rows: bok.rows,
      range: bok.minDate && bok.maxDate ? `${bok.minDate} ~ ${bok.maxDate}` : null,
      note: `publict_at_kst — 국내 유일의 분 단위 공표시각(시각 ${bok.distinctTimes ?? '?'}종 중 :00 아닌 행 ${bok.minuteRows ?? '?'}, ${bok.minuteRange ?? '범위 모름'})`,
    })
    for (const a of dump.absent ?? []) if (a.id === 'bok_schedule_mpc') absent.push(a)
  }

  /* ── 공식 발표 일정 — 「오늘」 탭 덤프를 그대로 쓴다 ───────────────────────── */
  const cal = readCalendar()
  const official = cal == null ? [] : nextEvents(cal, todayIso, OFFICIAL_LIMIT)
  /* 같은 파일을 두 번 읽지 않는다 — `readCalendar()` 가 연 것을 그대로 넘긴다.
     `Calendar` 타입에 `econ` 이 없는 까닭은 그 타입이 「오늘」 탭 것이기 때문이고,
     그 파일은 다른 레인 소유라 여기서 안 고친다. 모르는 모양은 `econView` 가 가린다. */
  const econ = econView(cal, todayIso)
  if (econ != null)
    sources.push({
      id: 'econ_json',
      file: `${CALENDAR_SOURCE} ← econ`,
      rows: econ.rows,
      range: econ.minDate && econ.maxDate ? `${econ.minDate} ~ ${econ.maxDate}` : null,
      note: `중요도 ${econ.filled.importance} · 이전치 ${econ.filled.previous} · 컨센서스 ${econ.filled.consensus} · 실제치 ${econ.filled.actual}`,
    })
  else
    absent.push({
      id: 'econ_json',
      label: '주 단위 달력 (econ)',
      reason: `\`${CALENDAR_SOURCE}\` 에 econ 키가 없다. \`python scripts/dump_calendar.py --write\` 한 번.`,
    })
  if (cal == null)
    absent.push({
      id: 'calendar_json',
      label: '공식 발표 일정 (Fed · BLS · 한은)',
      reason: `\`${CALENDAR_SOURCE}\` 를 못 읽었어요. 「오늘」 탭 세션의 덤프라 \`python scripts/dump_calendar.py --write\` 가 한 번 돌아야 해요.`,
    })
  else
    sources.push({
      id: 'calendar_json',
      file: CALENDAR_SOURCE,
      rows: cal.events.length,
      range: cal.today ? `today ${cal.today}` : null,
      note: '오늘 탭 세션이 fed_calendar·bls_schedule·bok_schedule 을 펼쳐 둔 것 — 같은 parquet 을 두 번 펼치지 않는다',
    })

  return {
    today: todayIso,
    generated: dump?.generated ?? null,
    upcoming,
    recent,
    counts,
    window,
    bok,
    bokRecent: bokBlock?.recent ?? [],
    bokMinute: bokBlock?.minuteOnly ?? [],
    official,
    econ,
    sources,
    absent,
  }
}

/** [job3 2026-11-06] 세 라우트(이벤트·발행·정책)를 **한 주 격자**로 합친다 — 입찰 예정과
 *  정책 회의를 그 날짜의 `EconDay.extra` 에 꽂는다. `weeks` 는 안 바꾸고 **새 배열**을 돌려준다
 *  (조각이 제 덤프를 제가 읽는다 — 셋 다 다른 뷰 모델에서 왔다는 사실이 호출부에 남는다). */
/** 입찰·운영의 **값**을 격자 줄에 붙이려면 이것이 더 필요하다. 없으면 이름만 선다.
 *  ★ 한 묶음으로 받는 까닭: 자리 인자를 셋 더 늘리면 옆 레인의 호출(`today/_brief`)이
 *    긴 꼬리를 끌고 다녀야 한다. 묶음 하나는 **안 주면 그만**이다. */
export type CalExtraFacts = {
  /** 끝난 회차 — 그날 결과가 있으면 줄이 **결과**를 적는다. */
  auctions?: readonly AuctionRow[]
  /** 앞으로 설 회차 + 같은 테너의 직전 회차. */
  next?: readonly NextAuction[]
  /** 공개시장운영 **결과 전부** — 「공고 전」 줄이 만기일을 여기서 센다. */
  omo?: readonly OmoRow[]
}

export function withCalExtras(
  weeks: EconWeek[],
  schedule: ScheduleRow[],
  meetings: Meeting[],
  notices: readonly OmoRow[] = [],
  holidays: readonly Holiday[] = [],
  facts: CalExtraFacts = {},
): EconWeek[] {
  const byDate = new Map<string, ExtraCard[]>()
  const push = (date: string, card: ExtraCard) => {
    const list = byDate.get(date) ?? []
    list.push(card)
    byDate.set(date, list)
  }
  /*  입찰 줄 — **끝난 회차는 결과를, 앞으로 설 회차는 직전 회차를** 적는다.

      ★★★ 물량이 **원천에 없다**(`ktb_schedule.csv` 는 날짜·테너뿐). 앞으로 설 회차의
        수는 직전 회차의 입찰금액이고, 줄이 그 사실을 **흐린 글자와 말풍선**으로 적는다
        — 「예고」로 읽히면 안 된다.
      ★ 꼬리 줄의 6회 평균은 `prevCover.mean` 이고 **그 회차 앞 여섯**만 든다
        (point-in-time — `prevOf` 머리 참조). */
  for (const r of schedule) {
    const nm = `국고 ${r.tenor.replace(/물$/, '')}`
    const done = (facts.auctions ?? []).find((a) => a.date === r.date && a.tenor === r.tenor) ?? null
    const prev = (facts.next ?? []).find((x) => x.date === r.date && x.tenor === r.tenor)?.prev ?? null
    const shown = done ?? prev
    const cover = shown?.bidToCover ?? null
    const eok = done?.offerEok ?? prev?.offerEok ?? null
    push(r.date, {
      id: `auction-${r.date}-${r.tenor}`,
      label: nm,
      kind: 'auction',
      planEok: eok,
      assumed: done == null,
      valueText: cellText(eok),
      tip:
        done != null
          ? `${nm} 낙찰 ${cellText(done.awardEok)} - 입찰 ${cellText(done.offerEok)}`
          : `${nm} - 물량은 원천에 없다 - 직전 회차 입찰 ${cellText(prev?.offerEok)}`,
      sub:
        cover == null
          ? null
          : {
              name: `${done == null ? '직전 ' : ''}응찰 ${cellText(cover, 2)}배 - 6회 평균 ${cellText(shown?.prevCover.mean, 2)}`,
              value: cellText(shown?.prevCover.delta, 2, true),
              delta: shown?.prevCover.delta ?? null,
            },
    })
  }
  /*  한은 공고 — `auctionView().notices`(= `omo_pre.csv` 의 「공고」 행). **`omo.csv` 에는
      공고가 0 행이다**(실측 2026-11-23: 141행이 전부 「결과」)라 공고는 저 파일에만 있다.
      2026-11-23 까지 주 격자는 **국고채 입찰과 정책 회의 둘만** 받았고, 그래서 통안증권·
      RP·통안계정이 달력에서 **한 번도 안 보였다** — 자료가 없어서가 아니라 안 꿰어서다. */
  for (const n of notices)
    push(n.date, {
      id: `bok-${n.id}`,
      label: n.series,
      kind: 'bok',
      planEok: n.planEok,
      maturity: n.maturity,
      time: n.bidTime,
      valueText: cellText(n.planEok),
      tip: `${n.series} 공고 ${cellText(n.planEok)}${n.maturity ? ' - 만기 ' + n.maturity : ''}`,
    })
  /*  ★★★ **「공고 전」 줄** — 흡수 둘(RP매각·통안계정)은 만기일에 굴린다. 그날이 이 주
      안이고 공고가 아직 없으면 줄을 **세우고 「공고 전」이라 적는다.**

      ⚠ 이 줄은 **만기일이라는 사실**에서 났고 박자를 점친 것이 아니다. 금액은 줄에
        **안 적는다** — 직전 회차 금액은 말풍선에만 둔다. 0 이나 직전 금액을 줄에 적으면
        「그만큼 공고됐다」로 읽힌다.
      ⚠ 공고가 그날 아침에 나므로 **주 중반 이후는 거의 늘 이 줄**이다(실측 2026-11-23:
        `omo_pre.csv` 의 공고가 이번 주에 사흘치뿐). 그 사실이 이 줄의 까닭이다. */
  for (const k of ABSORB_STOCK) {
    const asc = (facts.omo ?? [])
      .filter((o) => o.stage === '결과' && o.kind === k && o.awardEok != null && o.date !== '')
      .sort((a, b) => a.date.localeCompare(b.date))
    const last = asc[asc.length - 1]
    if (last == null) continue
    const days = omoDays(last.item)
    if (days == null) continue
    const due = addDays(last.date, days)
    if (notices.some((o) => o.date === due && o.kind === k)) continue
    push(due, {
      id: `bok-due-${k}-${due}`,
      label: `${k} ${days}일`,
      kind: 'bok',
      assumed: true,
      valueText: '공고 전',
      tip: `${k} ${days}일 - 그날 직전 회차 ${cellText(last.awardEok)} 만기 - 공고 전`,
    })
  }
  /*  ★ 오너 말의 글자를 쓴다 — 「금통위」·「FOMC」. 원천의 `org` 는 `BOK`·`FED` 다.       */
  for (const m of meetings)
    push(m.date, {
      id: `policy-${m.date}-${m.org}`,
      label: ORG_KO[m.org] ?? m.org,
      kind: 'policy',
      tip: `${ORG_KO[m.org] ?? m.org} ${m.date}`,
    })
  /*  ★ 나라를 **이름에** 적는다 [OWNER 2026-11-24 「Label the country」] — 한 칸에
      두 나라가 서므로 「추수감사절」만으로는 어느 장이 쉬는지 모른다.
      ★ 조기폐장은 **값 칸**에 그 낱말이 선다(휴장과 다른 사실이다). */
  for (const h of holidays)
    push(h.date, {
      id: `holiday-${h.date}-${h.country ?? '한국'}`,
      label: `${h.country ?? '한국'} ${h.name}`,
      kind: 'holiday',
      /*  ★ 「미확인」은 **카드에도** 선다 — 말풍선에만 적으면 띄워 본 사람만 안다.
          공식 일정과 우리가 규칙으로 낸 날을 눈으로 가를 수 있어야 한다. */
      valueText:
        (h.kind === '조기폐장' ? '조기폐장' : '') +
        (isUnconfirmed(h) ? (h.kind === '조기폐장' ? ' - 미확인' : '미확인') : ''),
      tip:
        `${h.country ?? '한국'} ${h.name} - ${h.kind ?? '휴장'}` +
        (h.market ? ` - ${marketAt(h)}` : '') +
        (isUnconfirmed(h) ? ' - 미확인 (공식 일정표를 아직 못 받았다)' : ''),
    })
  return weeks.map((w) => ({
    ...w,
    days: w.days.map((d) => {
      const extra = byDate.get(d.date) ?? []
      return { ...d, extra, sense: daySense(d.cards, extra) }
    }),
  }))
}

/** 원천의 기관 코드 → 화면 글자. 자리는 **여기 하나**다. */
const ORG_KO: Record<string, string> = { BOK: '금통위', FED: 'FOMC' }

/** 두 시장을 **안에서** 묶는 글자. 화면에 안 나간다 — 보이는 구분자는 `-` 하나다.
 *  ⚠ 가운뎃점을 쓰면 `guards/missing-glyph` 가 **값 자리의 글자**로 읽는다. */
const SEP = '|'

/** 시장과 시각을 **짝지어** 적는다 — `채권 14:00 ET - 주식 13:00 ET`.
 *  시각이 하나뿐이거나 없으면 시장 이름만 적는다. */
/**
 * **이 줄이 확인된 일정인가.** `확인` 칸이 `미확인` 을 들고 있으면 거짓이다.
 *
 * ★★★ 날짜 목록을 **부품에 박지 마라** [OWNER 2026-11-24] — 2027 조기폐장 넷이
 *   그런 자리다. 공식 표가 올라오면 **CSV 의 `확인` 칸만** 고치면 되고, 화면 코드는
 *   안 만진다. 코드에 날짜를 박으면 그때 고칠 자리가 둘이 되고 한 곳이 낡는다.
 * ⚠ 한 날에 두 시장이 서면 `확인` 이 `공식|미확인` 처럼 묶인다 — **하나라도**
 *   미확인이면 미확인이다(둘 중 하나가 틀렸으면 그 줄은 못 믿는다).
 */
export function isUnconfirmed(h: {checked?: string}): boolean {
  return (h.checked ?? '').includes('미확인')
}

function marketAt(h: Holiday): string {
  const ms = (h.market ?? '').split(SEP).filter(Boolean)
  const ts = (h.at ?? '').split(SEP).filter(Boolean)
  const names = ms.join(' - ')
  if (ts.length === 0) return `${names} 시장`
  if (ts.length === 1) return `${names} 시장 ${ts[0]} ET`
  return ms.map((m, i) => `${m} ${ts[i] ?? ts[0]} ET`).join(' - ')
}

/** 휴장일 하루. **나라를 적는다** — 한 격자에 두 나라가 선다. */
export type Holiday = {
  date: string
  name: string
  /** `한국` · `미국`. 안 주면 한국이다(옛 호출을 안 깬다). */
  country?: string
  /** `휴장` · `조기폐장`. 안 주면 휴장. */
  kind?: string
  /** `채권` - `주식` - 둘 다면 둘을 `SEP` 로 묶는다. 한국 줄은 빈 글자다. */
  market?: string
  /** 조기폐장 시각(ET). 휴장이면 빈 글자. */
  at?: string
  /** `공식` · `규칙` · `미확인`. 말풍선이 그대로 적는다. */
  checked?: string
}

/**
 * 휴장일 — `holidays.csv`(`날짜,명칭,요일`).
 *
 * ★ **못 읽으면 빈 배열이다.** 휴장은 「있으면 그린다」짜리라 없다고 화면이 멈출 것이 아니고,
 *   파일이 통째로 없는 사실은 `auctionView` 의 `absent` 가 아니라 **여기 부르는 쪽**이 적는다.
 * ⚠ 0 과 「못 읽었다」를 가르고 싶으면 `null` 이어야 하는데, 이 자료는 **달력의 장식**이라
 *   그 가름이 화면에서 쓸모가 없다 — 쓸 자리가 생기면 그때 가른다.
 */
export function holidayRows(): Holiday[] {
  const kr = records(readText(SOURCE_PATHS.holidays) ?? '')
    .map((r) => ({ date: r['날짜'] ?? '', name: r['명칭'] ?? '', country: '한국', kind: '휴장' }))
    .filter((h) => h.date !== '')
  let usText: string | null = null
  try {
    usText = fs.readFileSync(path.join(webDir(), US_HOLIDAYS), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    if (code !== 'ENOENT' && code !== 'ENOTDIR') throw e
  }
  const usRaw = records(usText ?? '')
    .map((r) => ({
      date: r['날짜'] ?? '',
      name: r['명칭'] ?? '',
      country: '미국',
      kind: r['구분'] ?? '휴장',
      market: r['시장'] ?? '',
      at: r['시각ET'] ?? '',
      checked: r['확인'] ?? '',
    }))
    .filter((h) => h.date !== '')
  /*  ★ 같은 날 **같은 이름·같은 꼴**이면 한 줄로 합치고 시장을 둘 다 적는다 — 안 그러면
      격자에 「미국 추수감사절」이 두 번 선다(채권 줄 · 주식 줄).
      ★★★ **열쇠에 시각을 넣으면 안 된다** — 조기폐장은 채권 14:00 · 주식 13:00 이라
        시각까지 묶으면 11-27 에 **같은 줄이 두 번** 선다(실측 2026-11-24 스크린샷).
        시장마다 다른 시각은 **말풍선**이 적는다.
      ⚠ 꼴이 **갈리는 날**(성금요일: 채권 조기폐장 · 주식 휴장)은 **두 줄로 남는다** —
        그건 두 시장이 실제로 다르게 여는 날이고, 합치면 한쪽이 거짓이 된다. */
  const merged = new Map<string, Holiday>()
  for (const h of usRaw) {
    const key = `${h.date}|${h.name}|${h.kind}`
    const got = merged.get(key)
    if (got) {
      got.market = `${got.market}${SEP}${h.market}`
      got.at = got.at === h.at ? got.at : `${got.at}${SEP}${h.at}`
      got.checked =
        got.checked === h.checked ? got.checked : `${got.checked}${SEP}${h.checked}`
    } else merged.set(key, { ...h })
  }
  const us = [...merged.values()]
  return [...kr, ...us]
}





/* ══ 국고채 **상환**과 **순발행** ════════════════════════════════════════════
 *
 * [OWNER 2026-11-24] 「add redemption and net issuance columns to the year-to-date
 * supply panel」. 덤프는 `scripts/dump_ktb_redemption.py` 이고 원천은 사내
 * `infomax.국고통_상장잔액` 이다(그 쪽 머리에 단위·테너 추정의 ★★★ 가 적혀 있다).
 *
 * ★★★ **순발행 = 발행 − 만기 상환**이고 바이백은 **안 빠져 있다.** 테너를 못 매기기
 *   때문이다(살아 있는 종목은 수명이 안 끝났다) ⇒ 그 합계를 `earlyRedeemEok` 으로
 *   따로 싣고 화면의 ⓘ 가 **수를 글자로** 적는다. 「대략 맞다」로 두지 않는다.
 * ⚠ 파일이 없는 것은 예외가 아니다 — 덤프를 아직 안 뜬 PC 에서는 정상이고, 그때
 *   화면은 상환 열을 **`n/a`** 로 세운다(0 이 아니다).
 */
export const REDEMPTION_FILE = 'public/data/ktb_redemption.json'
export const REDEMPTION_HOWTO = 'python scripts/dump_ktb_redemption.py --write'

/**
 * 테너 한 칸 — **입찰발행 + 교환발행 − 상환 − 매입**.
 *
 * ★ 발행 둘은 **입찰 원천**(`ktb_auction_result`)에서, 상환·매입은 **상장잔액**에서 온다.
 *   두 자의 차이는 **미결제 하나**이고(`recon.unsettledEok`) 그것이 `netEok` 의 합과
 *   총잔액 변화 사이의 **유일한** 간격이다 — 덤프가 그 항등식을 검산하고, 안 닫히면 터진다.
 * ★ 교환발행은 그 줄의 `만기물` 이 비어 있어도 `isin` 으로 테너가 풀린다(실측 100%).
 */
export type RedemptionGroup = {
  /** `issuance.json` 의 그것과 같은 글자(`3` · `10` · `물가`). */
  tenor: string
  auctionEok: number
  exchangeEok: number
  /** 입찰발행 + 교환발행. */
  issuanceEok: number
  redeemEok: number
  buybackEok: number
  /** 발행 − 상환 − 매입. **테너 줄을 다 더하면 합계 줄이 된다.** */
  netEok: number
  /** 잔액으로 되짚은 발행 — 대사용이고 화면은 안 쓴다. */
  balanceGrossEok: number
}

/** 올해 합계 + **매입이 테너에 몇 % 매겨졌나**. */
export type RedemptionTotal = {
  auctionEok: number
  exchangeEok: number
  issuanceEok: number
  redeemEok: number
  buybackEok: number
  netEok: number
  balanceGrossEok: number
  /** 매입·교환발행이 테너에 몇 % 매겨졌나. 실측 2026-11-24: 둘 다 100. */
  buybackAttributedPct: number
  exchangeAttributedPct: number
}

/** 입찰 원천과의 **다리**. 둘은 기준이 달라(입찰일 ↔ 결제일 · 교환 포함) 섞지 않는다. */
/**
 * 미결제 한 줄 — **낙찰 − 상장증가**. 부호가 둘 다 난다:
 *   `+` 낙찰은 됐는데 아직 상장잔액에 안 잡혔다 · `-` 상장은 됐는데 입찰표에 없다.
 * ⚠ 이 목록은 미결제 총액과 **안 맞는다** — `unattributedEok` 를 보라.
 */
export type UnsettledItem = {
  code: string
  firstAuction: string
  awardedEok: number
  listedEok: number
  diffEok: number
  tenor: string | null
}

export type RedemptionRecon = {
  auctionSupplyEok: number
  auctionExchangeEok: number
  balanceGrossEok: number
  /** 낙찰은 됐는데 아직 상장잔액에 안 잡힌 양. **두 자의 유일한 차이**다. */
  unsettledEok: number
  /** 테너 순 합 − (총잔액 변화 + 미결제). 덤프가 0 이 아니면 **터진다**. */
  identityGapEok: number
  /**
   * 미결제의 **종목별 내역**. 화면이 큰 것 둘을 **읽어서** 적는다.
   * ★★★ 화면에 수를 손으로 적지 마라 — 2026-11-24 에 ⓘ 에 `+23,000` 을 글자로
   *   박았고 **다음 입찰 회차에 바로 낡았다**. 수는 덤프가 들고 온다.
   */
  unsettledItems: UnsettledItem[]
  /** 종목을 못 매긴 낙찰 — 위 목록이 미결제와 **안 맞는 까닭**이다. */
  unattributedEok: number
  unattributedRows: number
  asof: string
}

export type Redemption = {
  generated: string
  today: string
  year: string
  unit: string
  source: { table: string; rows: number; codes: number; min: string; max: string }
  byTenor: RedemptionGroup[]
  total: RedemptionTotal
  recon: RedemptionRecon
  /** 올해 총잔액의 변화. **`total.netEok` 과 같아야** 한다 — 덤프가 검산한다. */
  tieOutEok: number
  /*  ⛔ **`redeemedCount` 는 뺐다 — 2026-11-24.** 올해 상환된 종목 수인데
      **읽는 화면이 하나도 없었다**(`tools/check_dump_consumers.py` 가 ⛔ 로
      세고 있었다). 세우지 않을 수를 계속 뜨면 ① 덤프가 느려지고 ② 다음 사람이
      「어딘가 쓰겠지」 하고 안 지운다. 상환의 **양**은 `total.redeemEok` 이고
      늦게 빠진 줄은 `lateDropCount` 라 **세는 자리는 이미 둘 다 있다**.
      되살리려면 화면에 세울 자리를 먼저 정한다 — 칸이 먼저가 아니다. */
  /** 만기해가 다른데 올해 표에서 빠진 줄 — 표가 늦게 지운 것이다. */
  lateDropCount: number
  lateDropEok: number
  absent: Absent[]
}
/**
 * **화면이 읽는 열쇠 전부.** 하나라도 없으면 리더가 「없음」(`null`)을 돌린다.
 *
 * ★★★ 형 **바로 옆**에 둔다 — 칸을 더하면서 이 줄을 안 고치면, 다음 덤프 주기까지
 *   화면이 죽는다(2026-11-24 실측: 본 체크아웃의 `cal/moef` 가 그래서 500 이었다).
 * ⚠ 「값이 `null`」과 「열쇠가 없음」은 다르다 — 앞엣것은 답이고 뒤엣것만 막는다.
 */
export const REDEMPTION_KEYS = [
  'generated',
  'today',
  'year',
  'unit',
  'source.table',
  'byTenor.[].tenor',
  'byTenor.[].auctionEok',
  'byTenor.[].exchangeEok',
  'byTenor.[].issuanceEok',
  'byTenor.[].redeemEok',
  'byTenor.[].buybackEok',
  'byTenor.[].netEok',
  'total.auctionEok',
  'total.exchangeEok',
  'total.issuanceEok',
  'total.redeemEok',
  'total.buybackEok',
  'total.netEok',
  'total.buybackAttributedPct',
  'total.exchangeAttributedPct',
  'recon.unsettledEok',
  'recon.unsettledItems',
  'recon.unattributedEok',
  'recon.asof',
  'tieOutEok',
  'lateDropCount',
  'lateDropEok',
] as const

export function readRedemption(): Redemption | null {
  let text: string
  try {
    text = fs.readFileSync(path.join(process.cwd(), REDEMPTION_FILE), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    //   아직 안 돌렸다 — **답**이고 고장이 아니다.
    if (code === 'ENOENT' || code === 'ENOTDIR') return null
    throw e // 권한·I/O 는 삼키지 않는다 — 삼키면 화면이 조용히 「상환 n/a」로 선다
  }
  const d = JSON.parse(text) as Redemption
  /*  ★★★ **모양까지 본다.** 파일이 있어도 **낡았으면 없는 것으로** 친다 — 옛 덤프엔
      `issuanceEok` 가 없고(그때는 `grossEok` 뿐이었다) 화면이 그 칸을 글자로 만들다
      터진다(실측 2026-11-24: 머지 직후 main 의 `cal/moef` 가 500 이었다).
      `null` 이면 화면이 「n/a + 뜨는 법」을 그리는 길이 이미 있다 — 그 길로 보낸다.
      ⚠ 덤프에 새 칸을 더하면 **이 줄도 같이** 고친다. */
  //  ⚠ 열쇠 **전부**를 본다 — 앞 판은 `issuanceEok` 하나만 봤고, 그 틈으로
  //    다른 칸이 빠진 덤프가 들어오면 같은 사고가 또 난다.
  return missingKey(d, REDEMPTION_KEYS) == null ? d : null
}
/* ══ 차이를 **그 지표의 단위로** ═══════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「the number 컨센서스 minus 전기 **in the indicator's unit**」.
 *
 * ★★★ 덤프의 숫자 쪽은 **풀어 놓은 수**다(`203K` → `203000`). 그대로 빼면 `-2,000.00`
 *   이 되어 ① 글자가 길어 칸이 두 줄로 접히고(실측 2026-11-23: 열 줄 중 둘이 49px)
 *   ② 읽는 사람이 그 지표를 `203K` 로 알고 있어 **단위가 어긋난다**.
 * ⇒ 글자 쪽(`203K`)에서 **꼬리와 소수 자리를 읽어** 같은 꼴로 되돌린다. 꼬리가 없으면
 *   배수 1 이고 그대로다. 지어내는 것이 아니라 **원천이 쓴 꼴을 따라 적는** 것이다.
 */
const UNIT_SCALE: Record<string, number> = {K: 1e3, M: 1e6, B: 1e9, T: 1e12}

/** 글자에서 꼬리·배수·소수 자리를 읽는다. `"3.380M"` → `{suffix:"M", scale:1e6, digits:3}`. */
export function econUnitOf(text: string | null): {suffix: string; scale: number; digits: number} {
  const t = (text ?? '').trim()
  const m = /^-?[\d,]+(?:\.(\d+))?\s*([A-Za-z%]*)$/.exec(t)
  if (m == null) return {suffix: '', scale: 1, digits: 2}
  const suffix = m[2] ?? ''
  const scale = UNIT_SCALE[suffix.toUpperCase()] ?? 1
  return {suffix, scale, digits: (m[1] ?? '').length}
}

/**
 * 컨센서스 − 전기를 **그 지표의 꼴**로. 둘 중 하나가 없으면 `null`(0 이 아니다).
 *
 * ★ 꼴은 **컨센서스 글자**에서 읽고, 없으면 전기 글자에서 읽는다 — 둘은 늘 같은 단위다.
 */
export function econDiffText(
  consensusNum: number | null,
  previousNum: number | null,
  consensus: string | null,
  previous: string | null,
): string | null {
  if (consensusNum == null || previousNum == null) return null
  const u = econUnitOf(consensus ?? previous)
  const v = (consensusNum - previousNum) / u.scale
  /*  ⚠ 서식기(`lib/format::signed`)를 **안 부른다** — 이 모듈은 셈이고 그 쪽을 들이면
      고리가 생긴다. 꼴은 천 단위 구분 없는 고정 소수 하나이고, 부호는 양수에만 붙인다
      (`Delta` 가 음수 부호를 제 서식기로 그리던 자리와 같은 규약). */
  const body = v.toFixed(u.digits)
  return `${v > 0 ? '+' : ''}${body}${u.suffix}`
}
/* ══ 지표 **짧은 이름**과 **기준월** ════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「지표: short display name … reference month in its own narrow
 * column, not inside the name … Put the mapping in one place in apps/web/lib …
 * never truncate with ellipsis」.
 *
 * ★★★ 원천 이름이 **길고 기준월을 품고 있다**(`S&P Global Manufacturing PMI  (Nov)`).
 *   그대로 칸에 넣으면 세 줄로 접히고(실측 2026-11-23: 열 줄 중 **셋만** 보였다), 자르면
 *   말줄임 금지를 깬다 ⇒ **짧은 이름을 손으로 적고** 기준월은 떼어 제 열로 보낸다.
 * ★ 열쇠는 **접미를 뗀 원문 이름**이다 — `eventKo` 는 비는 날이 있다(실측 20건 중 6건).
 * ⚠ 목록에 없는 지표는 **접미만 뗀 원문**이 선다. 지어내지 않고, 길면 칸이 넓어질 뿐이다.
 */
const ECON_SHORT: Record<string, string> = {
  'Fed Chair Warsh Speaks': '워시 의장 연설',
  'Core Retail Sales (MoM)': '근원 소매판매 MoM',
  'Retail Sales (MoM)': '소매판매 MoM',
  'CPI (YoY)': 'CPI YoY',
  'Crude Oil Inventories': '원유재고',
  'FOMC Meeting Minutes': 'FOMC 의사록',
  'Initial Jobless Claims': '신규 실업수당',
  'Philadelphia Fed Manufacturing Index': '필라델피아 제조업',
  'S&P Global Manufacturing PMI': 'S&P 제조업 PMI',
  'S&P Global Services PMI': 'S&P 서비스 PMI',
  'CB Consumer Confidence': 'CB 소비자심리',
  'Core PCE Price Index (MoM)': '근원 PCE MoM',
  'Core PCE Price Index (YoY)': '근원 PCE YoY',
  'Durable Goods Orders (MoM)': '내구재 수주 MoM',
  'GDP (QoQ)': 'GDP QoQ',
  'New Home Sales': '신규주택 판매',
  'Chicago PMI': '시카고 PMI',
}

/** 영문 월 접미 → 한국어. `(Q3)` 는 분기라 그대로 쓴다. */
const MONTH_KO: Record<string, string> = {
  Jan: '1월', Feb: '2월', Mar: '3월', Apr: '4월', May: '5월', Jun: '6월',
  Jul: '7월', Aug: '8월', Sep: '9월', Oct: '10월', Nov: '11월', Dec: '12월',
}

/** 이름 끝의 `(Oct)`·`(Q3)`·`(11월)` 을 떼어 **기준월**로 돌려준다. 없으면 빈 글자. */
export function econRefMonth(event: string): string {
  const m = /\(([^()]+)\)\s*$/.exec(event)
  if (m == null) return ''
  const raw = (m[1] ?? '').trim()
  if (MONTH_KO[raw]) return MONTH_KO[raw] as string
  if (/^Q[1-4]$/.test(raw)) return raw
  if (/^\d{1,2}월$/.test(raw)) return raw
  return ''
}

/** 칸에 설 **짧은 이름**. 목록에 없으면 접미만 뗀 원문이다(지어내지 않는다). */
export function econShort(event: string): string {
  const bare = econRefMonth(event)
    ? event.replace(/\s*\([^()]+\)\s*$/, '').trim()
    : event.trim()
  return ECON_SHORT[bare] ?? bare
}
/**
 * 「해외 지표」 표 한 줄 — 이번 주에 **발표가 있는** 지표만.
 *
 * ★★★ **같은 시각 묶음은 «표시»일 뿐이다.** `groupN` 은 그 KST 시각에 몇 건이 같이 나오는지
 *   센 수이고, 「그 묶음의 반응이 이만큼이었다」로 쓰면 안 된다 — 이력(`EconSeries.points`)에
 *   **장중 시각이 없어서**(날짜뿐) 묶음 단위 반응을 과거로 되돌려 잴 수가 없다
 *   [OWNER 2026-11-23] 「Show the same-timestamp group marker only」.
 * ★ `consMinusPrev` 는 **한 줄 안**에서만 뜻이 있다(행마다 단위가 %·K·M 으로 다르다).
 *   그래서 화면의 막대는 **방향만** 그리고 길이로 줄끼리 견주지 않는다.
 */
export type EconRow = {
  id: string
  date: string
  time: string
  cc: string
  label: string
  /** 칸에 서는 짧은 이름 — `econShort` 가 짓는다. */
  short: string
  /** 기준월(`10월`·`Q3`). 이름에서 떼어 **제 열**로 보낸 것이고, 없으면 빈 글자다. */
  refMonth: string
  previous: string | null
  consensus: string | null
  /**
   * **이미 나온 값**. 안 나왔으면 `null` — 0 도 아니고 `n/a` 도 아니다.
   *
   * ★ 2026-12-02 에 더했다 [OWNER 3.3] 「Unreleased values: no "n/a"; empty value,
   *   consensus in the tooltip if it exists」. 주 격자의 값 칸이 **컨센서스**를 적고
   *   없으면 `n/a` 를 적고 있었다 — 「아직 안 나왔다」와 「컨센서스가 없다」가 **한
   *   글자로** 뭉개진 자리다. 값 칸은 **나온 값**만 적고 나머지는 말풍선이 진다.
   */
  actual: string | null
  consMinusPrev: number | null
  /** 같은 차이를 **그 지표의 꼴**로 적은 글자(`-2K`·`+0.1%`). 못 재면 `null`. */
  diffText: string | null
  /** 같은 날 같은 시각에 선 건수. 1 이면 묶음이 아니다. */
  groupN: number
  seriesKey: string | null
  importance: number | null
}

export function econWeekRows(days: readonly EconDay[]): EconRow[] {
  const all = days.flatMap((d) => d.cards)
  const n = new Map<string, number>()
  for (const c of all) {
    if (!c.time) continue
    const k = `${c.date} ${c.time}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  return all.map((c) => ({
    id: c.id,
    date: c.date,
    time: c.time,
    cc: c.cc,
    label: c.eventKo ?? c.event,
    short: econShort(c.event),
    refMonth: econRefMonth(c.event),
    previous: c.previous,
    consensus: c.consensus,
    //   ⚠ 원천이 **빈 글자**로 「아직」을 적는 자리가 있다(`dump` 의 `actual: r['actual'] ?? ''`)
    //     ⇒ 빈 글자를 `null` 로 눕힌다. 안 그러면 「나왔는데 값이 빈 것」처럼 읽힌다.
    actual: c.actual == null || c.actual === '' ? null : c.actual,
    consMinusPrev:
      c.consensusNum == null || c.previousNum == null ? null : c.consensusNum - c.previousNum,
    diffText: econDiffText(c.consensusNum, c.previousNum, c.consensus, c.previous),
    groupN: c.time ? (n.get(`${c.date} ${c.time}`) ?? 1) : 1,
    seriesKey: c.seriesKey,
    importance: c.importance,
  }))
}

/**
 * 격자에 **세우는 요일** — 평일 다섯은 늘, 주말은 **사건이 있을 때만**.
 *
 * [OWNER 2026-11-23] 「5 weekday columns, weekend only when it has events」.
 * ★ 평일은 비어도 칸이 선다 — 칸을 빼면 요일이 밀려 「없다」가 사라진다(옛 판의 까닭 그대로).
 */
export function shownDays(week: EconWeek): EconDay[] {
  return week.days.filter((d, i) => i < 5 || d.cards.length > 0 || d.extra.length > 0)
}

function byDateTime(a: { date: string; time: string }, b: { date: string; time: string }): number {
  return a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date)
}
function byDateTimeDesc(a: { date: string; time: string }, b: { date: string; time: string }): number {
  return -byDateTime(a, b)
}

/* ══ 발행 · 입찰 화면 ═════════════════════════════════════════════════════════
 *
 * ⛔ **회사채는 넣지 않는다** [OWNER 2026-10-16]. 같은 폴더에 `financial_bond_master.csv`
 *    와 `issuance_pipeline.csv` 가 있어서 손이 가기 쉬운데, 그 결정이 이 화면의 경계다.
 */

/* ══ 직전 N 회차 — 「이번 회차가 센가 약한가」의 자 ═══════════════════════════
 *
 * 이 탭이 묻는 것은 수준이 아니라 **또래 대비**다. 같은 테너의 직전 여섯 회차와 견준다.
 *
 * ★ **왜 z 가 아니라 「직전 6회」인가.** 이미 `rollingZ`(730일·최소 8관측)가 있고 남는다 —
 *   둘은 다른 물음이다. z 는 「2년 분포에서 몇 σ」이고 이쪽은 「요즘 여섯 번과 비교해」다.
 *   30년물은 한 해에 열 번쯤 서므로 730일 창이 분기 서른 번을 섞는데, 트레이더가 아침에
 *   묻는 것은 **직전 몇 번**이다. 수를 둘 다 싣고 열 이름이 어느 쪽인지 말한다.
 *
 * ★ **「앞」만 본다.** `prior` 는 호출하는 쪽이 `sorted.slice(0, i)` 로 자른 **제 회차 앞**이다.
 *   제 값을 평균에 넣으면 센 회차가 제 손으로 문턱을 올려 차이가 줄어든다(point-in-time).
 *
 * ★ **모자라면 `null` 이고 0 이 아니다.** `tail` 이 여섯을 못 채우면 `null` 을 주고, 화면은
 *   `MISSING` 한 글자를 그린다 — 「차이가 없다」와 「못 쟀다」는 다른 말이다.
 */


export type Prev = {
  /** 평균에 든 관측 수. 늘 `PREV_ROUNDS` 이거나, 못 채웠으면 0 이다. */
  n: number
  mean: number | null
  sd: number | null
  /** 이번 회차 − 직전 평균. 둘 중 하나가 없으면 `null`. */
  delta: number | null
  /** 이번 회차가 직전 여섯의 ±1σ 밖인가. σ 를 못 재면 `false` 가 아니라 `null`. */
  outside1Sd: boolean | null
}

const PREV_NONE: Prev = { n: 0, mean: null, sd: null, delta: null, outside1Sd: null }
/** 「못 쟀다」 한 벌. 공고 행처럼 **아직 값이 없는** 줄이 쓴다. */
export const PREV_NONE_PUBLIC: Prev = PREV_NONE

/** 직전 `rounds` 회차의 평균·σ 와 이번 회차의 차이. `prior` 는 **앞 회차만**.
 *
 *  ★ `rounds` 는 **기본이 `PREV_ROUNDS`(6)** 이고 부르는 쪽이 줄일 수 있다 — 원천이 짧아
 *    여섯을 못 채우는 자리가 있다(실측 2026-11-17: 발행 통계 덤프는 최근 40회뿐이라 테너
 *    하나당 다섯 남짓이고, 여섯으로 재면 **전부 `-`** 가 된다). 줄이면 **화면이 몇 회인지
 *    글자로 적는다** — 열 머리에 수를 박아 두면 둘이 갈린다. */
export function prevOf(
  prior: readonly (number | null | undefined)[],
  now: number | null,
  rounds: number = PREV_ROUNDS,
): Prev {
  const six = tail(prior, rounds)
  if (six == null) return PREV_NONE
  const st = meanSd(six)
  if (st == null) return PREV_NONE
  const delta = now == null ? null : now - st.mean
  return {
    n: six.length,
    mean: st.mean,
    sd: st.sd,
    delta,
    /* σ 가 0 이면(여섯 번이 똑같았다) 밖/안을 가를 수 없다 — `false` 로 적으면
       「안에 있다」가 되어 거짓이다. */
    outside1Sd: delta == null || st.sd === 0 ? null : Math.abs(delta) > st.sd,
  }
}

/* ══ 만기 버킷 ════════════════════════════════════════════════════════════════
 *
 * 원천의 `종목명` 이 경쟁입찰 행에서는 테너 라벨 그대로다(`3년물`·`재정증권`). 그 글자를
 * 버킷으로 접는다 — 여기 한 곳에서만 접는다(두 자리에 적으면 한 자리는 낡는다).
 *
 * ★ **재정증권은 제 버킷이고 국고채 막대에 절대 섞지 않는다.** 할인채 63일물이라
 *   만기도 발행 목적도 다르고, 섞으면 「단기 공급이 늘었다」가 거짓으로 커진다.
 * ★ **물가연동도 따로** 둔다 — 명목 공급과 같은 자에 세울 수 없다.
 */
export const TENOR_BUCKETS = [
  { id: 'short', label: '단기 2~3년', tenors: ['2년물', '3년물'] },
  /*  ★★★ **「1년물」은 국고채가 아니다 — 22행이 전부 외평채다**(실측 2026-11-12:
      `종목코드` 접두가 `외평` 22 · `국고` 0). 기재부가 같은 경쟁입찰 달력에 올리므로
      원천에서는 한 `구분` 에 섞여 있지만, **발행 목적과 발행체가 다르다**(외국환평형기금).
      단기 버킷에 넣으면 「단기 국고 공급이 늘었다」가 거짓으로 커진다 — 재정증권을 가른
      것과 같은 까닭이다. ⇒ **제 버킷**이고 이름도 원천 글자(`1년물`)가 아니라 실체로 적는다. */
  { id: 'fx', label: '외평 1년', tenors: ['1년물'] },
  { id: 'medium', label: '중기 5~10년', tenors: ['5년물', '10년물'] },
  { id: 'long', label: '장기 20~30년', tenors: ['20년물', '30년물'] },
  { id: 'ultra', label: '초장기 50년', tenors: ['50년물'] },
  { id: 'linker', label: '물가연동', tenors: ['물가연동국고채'] },
  { id: 'tbill', label: '재정증권', tenors: ['재정증권'] },
] as const

export type BucketId = (typeof TENOR_BUCKETS)[number]['id']

/** `종목명` → 버킷. 목록에 없는 라벨은 `null` — **어림짐작으로 넣지 않는다.** */
export function bucketOf(tenor: string): BucketId | null {
  for (const b of TENOR_BUCKETS) if ((b.tenors as readonly string[]).includes(tenor)) return b.id
  return null
}

/**
 * 버킷별 **이 달 발행 vs 직전 여섯 달의 달평균.**
 *
 * ★ 달의 분모는 **달력 달**이고 거래일 수로 나누지 않는다 — 국고 입찰은 달마다 테너별로
 *   한 번씩 서는 일정이라 달이 자연스러운 단위다.
 * ★ **입찰이 없던 달은 0 으로 센다.** 그게 사실이다(그 달엔 그 테너를 안 찍었다).
 *   빼면 분모가 작아져 달평균이 부풀고, 「이 달이 적다」가 거짓으로 커진다.
 *   다만 **원천이 시작되기 전의 달은 안 센다** — 그건 0 이 아니라 모르는 것이다.
 */
export function bucketRows(rows: readonly AuctionRow[], todayIso: string): BucketRow[] {
  const thisMonth = todayIso.slice(0, 7)
  /* 직전 여섯 달의 이름(이 달 제외). 날짜 산술을 안 쓰고 달 번호로 센다. */
  const [y, m] = [Number(thisMonth.slice(0, 4)), Number(thisMonth.slice(5, 7))]
  const prevMonths: string[] = []
  for (let k = 1; k <= PREV_MONTHS; k++) {
    const t = y * 12 + (m - 1) - k
    prevMonths.push(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`)
  }
  /* 원천이 어디서 시작하나 — 그 앞의 달은 「0」이 아니라 「모른다」다. */
  const firstMonth = rows.reduce<string | null>(
    (lo, r) => (r.date && (lo == null || r.date < lo) ? r.date : lo),
    null,
  )?.slice(0, 7)

  return TENOR_BUCKETS.map((b) => {
    const mine = rows.filter((r) => bucketOf(r.tenor) === b.id)
    const sumOf = (month: string) => {
      const inMonth = mine.filter((r) => r.date.slice(0, 7) === month)
      const vals = inMonth.map((r) => r.awardEok).filter((v): v is number => v != null)
      return { eok: vals.length ? vals.reduce((a, c) => a + c, 0) : null, rounds: inMonth.length }
    }
    const now = sumOf(thisMonth)
    /* 원천 시작 전의 달을 뺀 뒤, 입찰이 없던 달은 0 으로 센다(위 ★). */
    const known = prevMonths.filter((mm) => firstMonth != null && mm >= firstMonth)
    const prevAvg =
      known.length < PREV_MONTHS
        ? null
        : known.reduce((a, mm) => a + (sumOf(mm).eok ?? 0), 0) / known.length
    return {
      id: b.id,
      label: b.label,
      thisMonthEok: now.eok,
      prev6MonthAvgEok: prevAvg,
      deltaEok: now.eok == null || prevAvg == null ? null : now.eok - prevAvg,
      rounds: now.rounds,
    }
  })
}

/** `ktb_swap.csv` → 회차. `구분`+`회차` 로 묶고 합계는 **한 줄에서** 읽는다. */
export function swapRounds(rows: readonly Row[]): SwapRound[] {
  const by = new Map<string, Row[]>()
  for (const r of rows) {
    const key = `${r['구분'] ?? ''}-${r['회차'] ?? ''}`
    const got = by.get(key)
    if (got) got.push(r)
    else by.set(key, [r])
  }
  const made: SwapRound[] = []
  for (const [key, list] of by) {
    const head = list[0]
    if (head == null) continue
    const plan = numOf(head['총예정금액'])
    const bid = numOf(head['총응찰금액'])
    const issue = list.find((r) => r['역할'] === '발행대상')
    made.push({
      id: key,
      date: head['입찰일'] ?? '',
      kind: head['구분'] ?? '',
      round: numOf(head['회차']),
      legs: list.filter((r) => r['역할'] === '매입대상').length,
      issueCode: issue?.['종목코드'] ?? '',
      issueRatePct: numOf(head['발행대상금리']),
      planEok: plan,
      bidEok: bid,
      awardEok: numOf(head['총낙찰금액']),
      /* 원천의 `응찰률` 을 **그대로** 쓴다 — 우리가 다시 셈하면 저쪽 공시와 수가 갈린다.
         없으면 예정으로 나눠 보되 예정이 0 이면 `null`. */
      coverPct:
        numOf(head['응찰률']) ?? (plan == null || plan === 0 || bid == null ? null : (bid / plan) * 100),
      prevCover: PREV_NONE,
      settle: head['결제일'] ?? '',
    })
  }
  /* 구분마다 날짜순으로 「직전 6회」를 매긴다 — 교환과 매입은 다른 계열이다. */
  for (const kind of new Set(made.map((m) => m.kind))) {
    const asc = made.filter((m) => m.kind === kind).sort((a, b) => a.date.localeCompare(b.date))
    const covers = asc.map((m) => m.coverPct)
    asc.forEach((m, i) => {
      m.prevCover = prevOf(covers.slice(0, i), m.coverPct)
    })
  }
  return made.sort((a, b) => b.date.localeCompare(a.date))
}

/** 흡수 잔액 재구성 — 자세한 가정은 `AbsorbRow` 의 ★★★ 와 ⚠ 둘에 있다. */
export function absorbRows(omo: readonly OmoRow[], todayIso: string): AbsorbRow[] {
  const live = omo.filter(
    (o) => o.stage === '결과' && (o.kind === 'RP매각' || o.kind === '통안계정') && o.awardEok != null,
  )
  if (live.length === 0) return []
  const rp = new Map<string, number>()
  const acct = new Map<string, number>()
  let first: string | null = null
  for (const o of live) {
    const days = omoDays(o.item)
    /* 일수를 못 읽으면 **그 회차를 안 깐다.** 기본값(7일 따위)을 지어 넣으면 잔액이
       조용히 부풀고, 어느 회차가 지어진 것인지 뒤에서 못 가른다. */
    if (days == null || !o.date) continue
    if (first == null || o.date < first) first = o.date
    const bag = o.kind === 'RP매각' ? rp : acct
    for (let k = 0; k < days; k++) {
      const d = addDays(o.date, k)
      if (d > todayIso) break
      bag.set(d, (bag.get(d) ?? 0) + (o.awardEok ?? 0))
    }
  }
  if (first == null) return []
  const out: AbsorbRow[] = []
  for (let d = first; d <= todayIso; d = addDays(d, 1)) {
    const a = rp.get(d) ?? null
    const b = acct.get(d) ?? null
    /* 둘 다 없는 날은 **잔액 0** 이다(만기가 다 지났다) — 모르는 것이 아니라 사실이다.
       원천 시작 «앞»의 날은 애초에 이 창에 안 든다. */
    out.push({ date: d, rpSellEok: a, msbAccountEok: b, totalEok: (a ?? 0) + (b ?? 0) })
  }
  return out.reverse()
}

export type AuctionRow = {
  id: string
  /** 입찰일. */
  date: string
  tenor: string
  code: string
  /** 억원. 열 머리에 단위를 두고 셀은 정수다. */
  offerEok: number | null
  bidEok: number | null
  awardEok: number | null
  /** 응찰률(%). 원천이 262.6 꼴로 준다 — `bidToCover` 는 그 100분의 1이다. */
  bidRatioPct: number | null
  bidToCover: number | null
  /** 프록시. 진짜 tail 이 아니다. */
  btcZ: number | null
  /** `−btcZ`. 양수 = 약세. */
  surpriseStd: number | null
  /** US 전용이라 KR 행은 언제나 `null`. */
  dealerTakeupZ: null
  /** 민평이 무료 원천에 없다 — **의도적 NULL**. 0 으로 채우지 않는다. */
  mmpYieldPct: null
  tailVsMmpBp: null
  avgYieldPct: number | null
  highYieldPct: number | null
  partialPct: number | null
  /** 같은 테너의 **앞** 여섯 회차 대비. 셋 다 같은 자(`prevOf`)로 잰다. */
  prevCover: Prev
  prevYield: Prev
  prevPartial: Prev
  /** 입찰 **안**에서 잰 꼬리 — `최고낙찰금리 − 가중평균낙찰금리`(bp).
   *
   * ★ 이것이 민평 대비 tail 의 **대체물이 아니다.** 민평 대비는 밤새 움직임이 섞이고
   *   (이 데스크에 장중 민평이 없다) 이쪽은 **그 입찰 안에서만** 재므로 섞이지 않는다.
   *   둘은 다른 수이고 열 이름이 어느 쪽인지 말한다. */
  spreadBp: number | null
}

/**
 * 만기 버킷 한 줄 — **이 달 발행액과 직전 여섯 달의 달평균.**
 *
 * ★★★ **이것은 「순공급」이 아니다.** 순공급은 `발행 − 상환 − 매입`이고, 그 셋 중
 *   **상환**(만기일의 종목별 상장잔액)이 이 탭의 원천에 없다 — 사내 DB 의
 *   `infomax.국고통_상장잔액` 에 2005~ 5,239일로 있지만 이 화면은 리포 밖 CSV 만 읽는다.
 *   그래서 열 이름과 패널 제목이 **발행**이라고 적는다. 「순」이라 적고 뺄셈을 안 하면
 *   읽는 사람은 상환이 0 이었다고 읽는다.
 *
 * ★ **경쟁입찰만 센다.** 비경쟁Ⅱ·Ⅲ 행은 `종목명` 이 테너 라벨이 아니라 종목코드
 *   (`국고03625-2809`)라 버킷을 못 맨다. 제목 글자에서 「2년물」을 긁어낼 수도 있지만
 *   그건 우리가 지어내는 분류다 — 세는 범위를 좁히고 **무엇을 안 셌는지 적는다.**
 */
export type BucketRow = {
  id: BucketId
  label: string
  /** 이 달 낙찰액 합(억원). 아직 입찰이 없으면 0 이 아니라 `null`. */
  thisMonthEok: number | null
  /** 직전 여섯 달의 **달평균** 낙찰액. 여섯 달을 못 채우면 `null`. */
  prev6MonthAvgEok: number | null
  /** 이 달 − 직전 평균. */
  deltaEok: number | null
  /** 이 달에 선 회차 수. */
  rounds: number
}

/**
 * 국고채 **교환·매입** 한 회차 — `ktb_swap.csv`.
 *
 * ★ 한 회차 = `구분` + `회차`. 한 회차가 여러 줄인데(매입대상 N 종목 + 교환이면 발행대상 1)
 *   **회차 합계 네 열(`총예정·총응찰·총낙찰·응찰률`)이 모든 줄에 되풀이**되므로 한 줄에서
 *   읽는다. 줄을 더하면 합계를 종목 수만큼 겹쳐 센다.
 * ★ **발행대상 줄은 금액이 비어 있다**(실측 5/5) — 종목코드와 `발행대상금리` 하나뿐이다.
 *   그래서 다리 수는 **매입대상만** 센다.
 * ⚠ 원천이 **2026-08-19 부터**다(교환 5회 · 매입 4회). 「직전 6회」가 아직 안 찬다 —
 *   `prevCover.n` 이 0 이면 화면이 `-` 를 그린다. 더 긴 판은 사내 DB 에 2015~ 있다.
 */
export type SwapRound = {
  id: string
  date: string
  /** `교환` 또는 `바이백`. */
  kind: string
  round: number | null
  /** 매입 대상 종목 수. */
  legs: number
  /** 교환이면 새로 찍는 종목, 매입이면 빈 글자. */
  issueCode: string
  issueRatePct: number | null
  planEok: number | null
  bidEok: number | null
  awardEok: number | null
  coverPct: number | null
  prevCover: Prev
  settle: string
}

/**
 * 한은 **유동성 흡수 잔액** 하루 — `RP매각 잔액 + 통안계정 잔액`.
 *
 * ★★★ **재구성한 수이고 공표된 계열이 아니다.** 한은은 일별 공개시장운영 잔액을 안 내고
 *   ECOS 에는 **월말 잔액**(`103Y002`)만 있다. 여기서는 회차마다 「`일자` 부터 `일자 + N일`
 *   까지 살아 있다」로 깔아 더한다 — N 은 `종목`(`7일물`)에서 읽는다.
 * ⚠ **결제 T+0 가정이다**(`omo.csv` 의 RP 행에 `결제일` 이 0건). 하루 어긋나면 잔액이
 *   하루 밀린다 — 수준은 맞고 **경계일이 틀릴 수 있다.**
 * ⚠ 원천이 **2026-06-22 부터**라 그 앞은 0 이 아니라 **모르는 구간**이다. 그 구간은
 *   줄을 아예 안 만든다 — 0 으로 깔면 그림이 「흡수가 없었다」로 읽힌다.
 */
export type AbsorbRow = {
  date: string
  rpSellEok: number | null
  msbAccountEok: number | null
  totalEok: number | null
}

export type ScheduleRow = { date: string; tenor: string; label: string; dn: number | null }

/**
 * **다음 입찰 한 회차** — 달력이 아는 미래와, 같은 테너의 **직전 회차**를 붙인 것.
 *
 * ★★★ **규모는 원천에 없다.** `ktb_schedule.csv` 는 `date,tenor,label` 뿐이고 기재부가
 *   그 달력에 금액을 안 싣는다 ⇒ `prevOfferEok` 는 **직전 회차의 입찰금액**이고 다음 회차의
 *   예고가 아니다. 화면은 그것을 **점선**으로 그리고 「직전」이라 적는다
 *   [OWNER 2026-11-23] — 빨강·초록을 절대 안 쓴다.
 * ⚠ 2026-11-23 까지 「기재부」 화면이 이 수를 **「다음 입찰 …」 이름표 밑에** 세우고 있었다.
 *   수는 맞고 **이름표가 틀렸다** — 그 모양이 가장 고치기 어려운 결함이다.
 */
export type NextAuction = {
  date: string
  tenor: string
  dn: number | null
  /** 같은 테너의 직전 회차. **잘린 20줄이 아니라 전부**에서 찾는다. */
  prev: AuctionRow | null
  prevOfferEok: number | null
}

/**
 * 흡수 잔액의 **다리** — 지금 · 이번 주 만기 · 재공급 · 그 뒤.
 *
 * ★★★ **`reoffered` 는 공고된 것만이다.** 한은 공고는 입찰 **당일 아침**에 나오므로 주 중반
 *   이후는 거의 늘 비어 있다 ⇒ `reofferAssumed` 가 참이면 화면이 **점선**으로 그리고
 *   빨강·초록을 **안 쓴다**. 0 으로 깔면 「재공급이 없을 것」이라는 **없는 예보**가 된다.
 * ⚠ `absorbRows` 와 같은 가정 위에 선다(결제 T+0 · 일수는 `종목` 에서 읽는다).
 */
export type AbsorbBridge = {
  weekEnd: string
  nowEok: number | null
  maturingEok: number | null
  reofferedEok: number | null
  reofferAssumed: boolean
  afterEok: number | null
}

export function absorbBridge(
  omo: readonly OmoRow[],
  todayIso: string,
  weekEnd: string,
): AbsorbBridge {
  const rows = absorbRows(omo, todayIso)
  const now = rows[0]?.totalEok ?? null
  const live = omo.filter(
    (o) => o.stage === '결과' && (o.kind === 'RP매각' || o.kind === '통안계정') && o.awardEok != null,
  )
  let maturing: number | null = null
  for (const o of live) {
    const days = omoDays(o.item)
    if (days == null || !o.date) continue
    //   마지막으로 살아 있는 날. 그 다음 날 잔액에서 빠진다.
    const last = addDays(o.date, days - 1)
    if (last < todayIso || last > weekEnd) continue
    maturing = (maturing ?? 0) + (o.awardEok ?? 0)
  }
  let reoffered: number | null = null
  for (const o of omo) {
    if (o.stage !== '공고' || (o.kind !== 'RP매각' && o.kind !== '통안계정')) continue
    if (o.date < todayIso || o.date > weekEnd || o.planEok == null) continue
    reoffered = (reoffered ?? 0) + o.planEok
  }
  const after = now == null ? null : now - (maturing ?? 0) + (reoffered ?? 0)
  return {
    weekEnd,
    nowEok: now,
    maturingEok: maturing,
    reofferedEok: reoffered,
    reofferAssumed: reoffered == null,
    afterEok: after,
  }
}



/** 유동성을 **되돌려 주는** 쪽. 축 아래로 가고 색이 뒤집힌다. */
export const ABSORB_REDEEM = '통안 중도환매'

/* ── 순수한 자들은 **`lib/calfmt.ts`** 에 산다 ─────────────────────────────
 *
 * 막대 자(`barScale`·`barPct`) · 빈칸 글자(`NA`·`cellText`) · 색 방향
 * (`liquidityGood`·`AUCTION_GOOD`) · 격자 줄(`KIND_KO`·`KIND_ORDER`·`gridLines`).
 * 이 모듈이 `node:fs` 를 타므로 **클라이언트가 여기서 못 들여온다** ⇒ 그 자들만 읽지
 * 않는 모듈로 옮기고 여기서 **재수출**한다(옛 이름이 그대로 산다).
 */
export {
  AUCTION_GOOD,
  KIND_KO,
  KIND_ORDER,
  NA,
  barPct,
  barScale,
  cellText,
  gridLines,
  liquidityGood,
} from './calfmt'
export type { GridLine } from './calfmt'
/* ══ 한은 — **잔액과 순변화** · **주간 순흡수** · **계열별 최근 8회** ═══════════
 *
 * [OWNER 2026-11-23 목업] 「Liquidity as stock and net change … weekly net absorption
 * bars around 0. No gross stacked bars by instrument.」
 *
 * ★★★ **총액(gross)이 아니라 순(net)이다.** 한 주에 통안 5,500 을 찍고 같은 주에 7,000 이
 *   만기되면 유동성은 **늘어난** 것이다. 총액 막대는 그 주를 「흡수 5,500」이라 적어
 *   부호를 거꾸로 말한다 — 앞 판의 쌓은 막대가 그랬다.
 * ★ 잔액은 `absorbRows` 와 **같은 방법**으로 깐다(회차마다 `일자`~`일자+N일`). 결제 T+0
 *   가정도 같다 — 두 자리에서 다르게 깔면 같은 화면의 두 수가 안 맞는다.
 */

/** 하루치 잔액 — 구분 하나. 날짜 → 억원. */
function layerOne(omo: readonly OmoRow[], kind: string, todayIso: string): Map<string, number> {
  const bag = new Map<string, number>()
  for (const o of omo) {
    if (o.stage !== '결과' || o.kind !== kind || o.awardEok == null || !o.date) continue
    const days = omoDays(o.item)
    //   일수를 못 읽으면 **안 깐다** — 기본값을 지어 넣으면 잔액이 조용히 부푼다.
    if (days == null) continue
    for (let k = 0; k < days; k++) {
      const d = addDays(o.date, k)
      if (d > todayIso) break
      bag.set(d, (bag.get(d) ?? 0) + o.awardEok)
    }
  }
  return bag
}

/** 잔액표 한 줄. 공급 쪽(RP매입·중도환매)은 `isSupply` 가 참이고 색이 뒤집힌다. */
export type BalanceRow = {
  id: string
  name: string
  /** 오늘 잔액(억원). 쌓이는 물건이 아니면 `null`. */
  balanceEok: number | null
  /** 이번 주에 **빠지는** 양 — 음수로 담는다. */
  maturingEok: number | null
  w1Eok: number | null
  w4Eok: number | null
  isSupply: boolean
  isTotal: boolean
  /**
   * **왜 이 줄의 수가 없나** — 있으면 화면이 그 글을 말풍선에 적고 줄을 흐리게 세운다.
   * 「0 이다」도 「쌓이는 물건이 아니다」도 아닌 **「아직 못 받았다」**를 가르는 칸이다
   * (`ECOS_TRIO` 가 쓴다). 안 주면 지금까지와 똑같다.
   */
  absent?: string
}

/** 흡수 쪽 둘 — 이 둘만 「흡수 잔액」에 더한다(`absorbRows` 와 같은 범위). */
export const ABSORB_STOCK = ['RP매각', '통안계정'] as const

export function bokBalances(
  omo: readonly OmoRow[],
  todayIso: string,
  weekEnd: string,
): BalanceRow[] {
  const at = (bag: Map<string, number>, d: string) => bag.get(d) ?? 0
  const w1 = addDays(todayIso, -7)
  const w4 = addDays(todayIso, -28)

  const maturing = (kind: string) => {
    let sum: number | null = null
    for (const o of omo) {
      if (o.stage !== '결과' || o.kind !== kind || o.awardEok == null || !o.date) continue
      const days = omoDays(o.item)
      if (days == null) continue
      const last = addDays(o.date, days - 1)
      if (last < todayIso || last > weekEnd) continue
      sum = (sum ?? 0) - o.awardEok
    }
    return sum
  }

  const rows: BalanceRow[] = []
  const bags = new Map<string, Map<string, number>>()
  for (const k of ABSORB_STOCK) bags.set(k, layerOne(omo, k, todayIso))
  for (const k of ABSORB_STOCK) {
    const bag = bags.get(k) as Map<string, number>
    rows.push({
      id: k,
      name: k === 'RP매각' ? 'RP매각 7일' : '통안계정 28일',
      balanceEok: at(bag, todayIso),
      maturingEok: maturing(k),
      w1Eok: at(bag, todayIso) - at(bag, w1),
      w4Eok: at(bag, todayIso) - at(bag, w4),
      isSupply: false,
      isTotal: false,
    })
  }
  //   합계 줄 — **더한 수이지 받은 수가 아니다**(한은은 일별 잔액을 안 낸다).
  const sum = (pick: (r: BalanceRow) => number | null) =>
    rows.reduce((n, r) => n + (pick(r) ?? 0), 0)
  rows.push({
    id: 'total',
    name: '흡수 잔액',
    balanceEok: sum((r) => r.balanceEok),
    maturingEok: rows.some((r) => r.maturingEok != null) ? sum((r) => r.maturingEok) : null,
    w1Eok: sum((r) => r.w1Eok),
    w4Eok: sum((r) => r.w4Eok),
    isSupply: false,
    isTotal: true,
  })

  const rp = layerOne(omo, 'RP매입', todayIso)
  rows.push({
    id: 'RP매입',
    name: 'RP매입 (공급)',
    balanceEok: at(rp, todayIso),
    maturingEok: maturing('RP매입'),
    w1Eok: at(rp, todayIso) - at(rp, w1),
    w4Eok: at(rp, todayIso) - at(rp, w4),
    isSupply: true,
    isTotal: false,
  })

  /*  ★ 중도환매는 **쌓이는 물건이 아니다** — 되사 주고 끝이라 잔액이 없다(`null`).
      순변화는 그 창에 되산 양이다(공급이므로 양수가 유동성 공급). */
  const redeemIn = (from: string) => {
    let sum: number | null = null
    for (const o of omo) {
      if (o.stage !== '결과' || o.kind !== ABSORB_REDEEM || o.awardEok == null) continue
      if (o.date <= from || o.date > todayIso) continue
      sum = (sum ?? 0) + o.awardEok
    }
    return sum
  }
  rows.push({
    id: ABSORB_REDEEM,
    name: `${ABSORB_REDEEM} (공급)`,
    balanceEok: null,
    maturingEok: null,
    w1Eok: redeemIn(w1),
    w4Eok: redeemIn(w4),
    isSupply: true,
    isTotal: false,
  })
  return rows
}

/** 한 주의 **순흡수** — 낙찰 − 만기 − 중도환매. 양수면 유동성을 빨아들였다. */
export type NetWeek = {
  week: string
  label: string
  netEok: number
  awardEok: number
  maturedEok: number
  redeemedEok: number
  /** 아직 안 끝난 주. 화면이 점선으로 그린다. */
  isCurrent: boolean
}

export function weeklyNetAbsorb(
  omo: readonly OmoRow[],
  todayIso: string,
  weeks = 8,
): NetWeek[] {
  const thisMon = mondayOf(todayIso)
  if (thisMon == null) return []
  const from = addDays(thisMon, -7 * (weeks - 1))
  const mk = () => ({ award: 0, matured: 0, redeemed: 0 })
  const bag = new Map<string, ReturnType<typeof mk>>()
  const slot = (mon: string) => {
    const got = bag.get(mon)
    if (got) return got
    const made = mk()
    bag.set(mon, made)
    return made
  }
  for (const o of omo) {
    if (o.stage !== '결과' || o.awardEok == null || !o.date) continue
    if (o.kind === ABSORB_REDEEM) {
      const mon = mondayOf(o.date)
      if (mon != null && mon >= from && mon <= thisMon) slot(mon).redeemed += o.awardEok
      continue
    }
    if (!(ABSORB_STOCK as readonly string[]).includes(o.kind)) continue
    const mon = mondayOf(o.date)
    if (mon != null && mon >= from && mon <= thisMon) slot(mon).award += o.awardEok
    //   만기는 **마지막으로 살아 있는 날**이 든 주에 센다.
    const days = omoDays(o.item)
    if (days == null) continue
    const outMon = mondayOf(addDays(o.date, days))
    if (outMon != null && outMon >= from && outMon <= thisMon) slot(outMon).matured += o.awardEok
  }
  const out: NetWeek[] = []
  for (let mon = from; mon <= thisMon; mon = addDays(mon, 7)) {
    const v = bag.get(mon) ?? mk()
    out.push({
      week: mon,
      label: md(mon),
      awardEok: v.award,
      maturedEok: v.matured,
      redeemedEok: v.redeemed,
      netEok: v.award - v.matured - v.redeemed,
      isCurrent: mon === thisMon,
    })
  }
  return out
}

/** 계열 한 줄 — 최근 회차 + **최근 여덟 회**의 응모율·금리(스파크라인용). */
export type SeriesLatest = {
  id: string
  series: string
  /** 흡수 / 공급. 색의 방향이 여기서 갈린다. */
  side: string
  asof: string
  coverPct: number | null
  coverVsAvg: number | null
  ratePct: number | null
  rateChgBp: number | null
  coverHist: (number | null)[]
  rateHist: (number | null)[]
}

/** 유동성을 **푸는** 구분. 색이 뒤집힌다. */
export const OMO_SUPPLY = ['RP매입', ABSORB_REDEEM] as const

export function bokSeriesLatest(omo: readonly OmoRow[], last = 8): SeriesLatest[] {
  const by = new Map<string, OmoRow[]>()
  for (const o of omo) {
    if (o.stage !== '결과') continue
    const got = by.get(o.series)
    if (got) got.push(o)
    else by.set(o.series, [o])
  }
  const out: SeriesLatest[] = []
  for (const [series, list] of by) {
    const asc = [...list].sort((a, b) => a.date.localeCompare(b.date))
    const cur = asc[asc.length - 1]
    const prev = asc[asc.length - 2]
    if (cur == null) continue
    const tail = asc.slice(-last)
    out.push({
      id: series,
      series,
      side: (OMO_SUPPLY as readonly string[]).includes(cur.kind) ? '공급' : '흡수',
      asof: cur.date,
      coverPct: cur.coverPct,
      coverVsAvg: cur.prevCover.delta,
      ratePct: cur.ratePct,
      rateChgBp:
        cur.ratePct == null || prev?.ratePct == null
          ? null
          : Math.round((cur.ratePct - prev.ratePct) * 1000) / 10,
      coverHist: tail.map((o) => o.coverPct),
      rateHist: tail.map((o) => o.ratePct),
    })
  }
  /*  **흡수 먼저, 그 안에서 회차가 많은 계열이 위.**
      ★ 방향(흡수/공급)이 **색의 자를 뒤집는 축**이라 섞여 있으면 같은 `+` 가 줄마다
        다른 색으로 서고, 읽는 사람이 한 줄씩 「방향」 칸을 다시 봐야 한다. */
  const side = (x: SeriesLatest) => (x.side === '흡수' ? 0 : 1)
  return out.sort(
    (a, b) =>
      side(a) - side(b) ||
      b.coverHist.length - a.coverHist.length ||
      a.series.localeCompare(b.series),
  )
}
/** 한 주의 **상품별 흡수**. 중도환매는 축 아래로 간다(음수로 담는다). */
export type WeekAbsorb = {
  /** 그 주의 월요일. */
  week: string
  label: string
  /** 상품 → 낙찰액(억원). 흡수는 양수, 중도환매는 **음수**. */
  byKind: { kind: string; eok: number }[]
  grossEok: number
  redeemEok: number
}

/**
 * 주간 흡수에 **세우는 상품 셋**. 순서가 쌓는 순서다.
 *
 * ★★★ **`RP매입` 은 뺐다** [OWNER 2026-11-23] — 흡수가 아니라 **공급**이고(한은이 돈을
 *   내준다), 수가 한 자릿수 크다(실측 2026-11-23: 한 주 430,000억 ↔ 통안증권 5,500억).
 *   같은 막대에 쌓으면 ① 뜻이 섞이고 ② 나머지 둘이 **눈에 안 보이는 실선**이 된다.
 *   ⇒ 그림에서 빼고 **「계열별 최근 관측」 표에는 그대로** 둔다(그 표는 전 계열을 센다).
 */
export const ABSORB_KINDS = ['통안증권', 'RP매각', '통안계정'] as const

/**
 * 최근 `weeks` 주의 상품별 흡수.
 *
 * ★ **주는 월요일로 묶는다**(`mondayOf`) — 달로 묶으면 한 주가 두 달에 걸칠 때 막대가 쪼개진다.
 * ★ 낙찰액이 `null` 인 회차는 **안 센다** — 0 으로 세면 「그 주에 0 이었다」가 된다.
 */
export function weeklyAbsorb(
  omo: readonly OmoRow[],
  todayIso: string,
  weeks = 8,
): WeekAbsorb[] {
  const thisMon = mondayOf(todayIso)
  if (thisMon == null) return []
  const from = addDays(thisMon, -7 * (weeks - 1))
  const bag = new Map<string, Map<string, number>>()
  for (const o of omo) {
    if (o.stage !== '결과' || o.awardEok == null || !o.date) continue
    const isRedeem = o.kind === ABSORB_REDEEM
    if (!isRedeem && !(ABSORB_KINDS as readonly string[]).includes(o.kind)) continue
    const mon = mondayOf(o.date)
    if (mon == null || mon < from || mon > thisMon) continue
    const row = bag.get(mon) ?? new Map<string, number>()
    const key = isRedeem ? ABSORB_REDEEM : o.kind
    row.set(key, (row.get(key) ?? 0) + (isRedeem ? -o.awardEok : o.awardEok))
    bag.set(mon, row)
  }
  const out: WeekAbsorb[] = []
  for (let mon = from; mon <= thisMon; mon = addDays(mon, 7)) {
    const row = bag.get(mon) ?? new Map<string, number>()
    const byKind = [...ABSORB_KINDS, ABSORB_REDEEM]
      .filter((k) => row.has(k))
      .map((k) => ({ kind: k, eok: row.get(k) as number }))
    out.push({
      week: mon,
      label: md(mon),
      byKind,
      grossEok: byKind.filter((x) => x.eok > 0).reduce((n, x) => n + x.eok, 0),
      redeemEok: byKind.filter((x) => x.eok < 0).reduce((n, x) => n + x.eok, 0),
    })
  }
  return out
}

/* ══ 공개시장운영 — 계열 이름 정규화 ════════════════════════════════════════
 *
 * ★★★ **원천의 `종목` 이 같은 물건을 세 글자로 적는다.** 실측 2026-11-12(`omo.csv` 132행):
 *   `통안 2년` 12 · `통안 2년물` 7 · `통안 정례 2년물` 5 — 셋이 **한 계열**인데 글자가 셋이라
 *   그대로 묶으면 2년물 회차가 12/7/5 로 쪼개지고 **「직전 6회」가 어느 쪽에서도 안 찬다.**
 *   정규화 없이 센 수는 셋 다 틀린 수다.
 *
 * ★ **「정례」를 뗀다.** 정례모집은 입찰 방식이 다르지만 **같은 테너의 같은 증권**이고,
 *   트레이더가 묻는 「2년 통안이 얼마나 나왔나」는 방식을 가리지 않는다. 방식이 궁금하면
 *   `kind`(구분) 열이 그대로 있다 — 계열을 쪼개는 대신 열로 남긴다.
 *
 * ★ **RP매입은 테너를 묶는다.** 실측: 14일 11 · 12일 3 · 9일 2 · 16일 2 · 7일 1 — 공고마다
 *   일수가 달라 테너별로는 **어느 것도 6회를 못 채운다.** RP매입은 「만기를 골라 가며 넣는」
 *   운영이라 테너가 계열의 이름이 아니다. 반대로 **RP매각 7일(18회)과 통안계정 28일(17회)은
 *   제 계열로 선다** — 그 둘은 테너가 고정이다.
 */
const OMO_POOLED = new Set(['RP매입'])

/** 일수만 뽑는다(`7일물` → `7`). 없으면 `null` — 글자를 지어내지 않는다. */
export function omoDays(item: string): number | null {
  const m = /(\d+)\s*일/.exec(item)
  return m ? Number(m[1]) : null
}

/**
 * 「직전 6회」를 묶는 **계열 열쇠**. 화면이 쓰는 이름도 이것이다.
 *
 * `구분` + 정규화한 테너. 묶는 구분(`RP매입`)은 테너를 떼고 구분만 쓴다.
 */
export function omoSeriesKey(kind: string, item: string): string {
  if (OMO_POOLED.has(kind)) return kind
  const days = omoDays(item)
  if (days != null) return `${kind} ${days}일`
  /* 통안증권·중도환매는 연 단위다. 「정례」와 「물」을 떼고 연수만 남긴다. */
  const y = /(\d+)\s*년/.exec(item)
  if (y != null) return `${kind} ${y[1]}년`
  return kind
}

export type OmoRow = {
  id: string
  date: string
  stage: string
  kind: string
  item: string
  /** 정규화한 계열 이름 — 세 글자로 적힌 같은 물건을 하나로 묶는다(위 ★★★). */
  series: string
  /** 같은 계열의 **앞** 여섯 회차 대비. 결과 행에만 선다(공고 행은 낙찰이 없다). */
  prevBid: Prev
  prevRate: Prev
  /** 응모율 = 응찰 ÷ 예정. 원천이 이 열을 안 주므로 여기서 센다. */
  coverPct: number | null
  prevCover: Prev
  planEok: number | null
  bidEok: number | null
  awardEok: number | null
  ratePct: number | null
  partialPct: number | null
  bidders: number | null
  /** 공고에만 있다. */
  bidTime: string
  maturity: string
}

export type AuctionView = {
  today: string
  generated: string | null
  schedule: ScheduleRow[]
  auctions: AuctionRow[]
  counts: {
    rows: number | null
    competitive: number | null
    nonComp: number | null
    exchange: number | null
    buyback: number | null
    zScored: number | null
  }
  range: { min: string | null; max: string | null }
  /** 만기 버킷별 **발행**(순공급이 아니다 — 아래 타입의 ★ 를 읽어라). */
  buckets: BucketRow[]
  /** 재정증권 — **국고채 표에서 뺀 제 계열**이다(할인채 63일물). */
  tbills: AuctionRow[]
  /** 재정증권이 멈춘 날. 원천이 살아 있으면 `null`. */
  tbillStaleSince: string | null
  /** 국고채 교환·매입 회차. */
  swaps: SwapRound[]
  /** 한은 유동성 흡수 일별 잔액(재구성). */
  absorb: AbsorbRow[]
  /** 최근 `RECENT_OMO` 줄 — 옛 `cal/auction` 한 표가 읽는다. */
  omo: OmoRow[]
  /**
   * **안 자른** 공개시장운영 줄 전부.
   *
   * ★★★ 왜 둘인가 (실측 2026-11-12). `cal/bok` 은 줄을 **발행과 운영으로 가르고** 계열별
   *   회차를 센다. 그런데 `omo` 는 이미 16줄로 잘려 있어서 ① 두 패널이 각각 그 조각만
   *   받고 ② **계열별 회차가 「통안 91일 1회」로 찍혔다** — 실제 21회다. 화면에 **틀린
   *   수**가 선 것이고, 자른 배열로 센 것이 까닭이다.
   *   ⇒ 자르는 자리는 **화면**이다(패널마다 다르다). 셈은 전부를 본다.
   * ⚠ `omo` 를 넓히지 않은 까닭: 그 쪽은 옛 화면의 표이고 줄 수를 바꾸면 그 화면의
   *   렌더가 바뀐다(스냅샷 패리티). 새 자리를 하나 더 내는 쪽이 조용하다.
   */
  omoAll: OmoRow[]
  /** 한은 **공고** 행만, **날짜 오름차순**. 주 격자와 「한은 예정」이 이것을 받는다.
   *  ★ 거르는 자리가 화면이면 화면이 셈하는 것이다 — 자는 여기 하나다. */
  notices: OmoRow[]
  /** 오늘 이후의 입찰 예정 — **직전 동일 테너**를 붙여 놓은 것. */
  next: NextAuction[]
  omoCounts: { result: number | null; notice: number | null; future: number | null }
  ust: UstRow[]
  ustFacts: { rows: number | null; cols: number | null; auctionDateFilled: number | null; maxPerTerm: number | null; range: string | null }
  sources: SourceNote[]
  absent: Absent[]
}

/** 최근 몇 줄을 보이나. **날짜로 끊지 않는다** — 원천이 멈춘 날엔 0 줄이 되고,
 *  0 줄은 화면에서 「자료가 없다」와 구별되지 않는다. */
const RECENT_AUCTIONS = 20
const RECENT_OMO = 16
/** 재정증권은 주 1회라 20 이면 다섯 달이다 — 멈춘 원천이라 끝에서 센다. */
const RECENT_TBILLS = 20
const RECENT_UST = 18

export function auctionView(todayIso: string): AuctionView {
  const sources: SourceNote[] = []
  const absent: Absent[] = []

  /* ── 예정 — 유일한 미래 일정 ─────────────────────────────────────────────── */
  let schedule: ScheduleRow[] = []
  const schedRaw = readText(SOURCE_PATHS.ktbSchedule)
  if (schedRaw == null) {
    absent.push({
      id: 'ktb_schedule',
      label: '국고채 입찰 예정',
      reason: `\`${SOURCE_PATHS.ktbSchedule}\` 를 못 읽었어요.`,
    })
    sources.push({ id: 'ktb_schedule', file: SOURCE_PATHS.ktbSchedule, rows: null, range: null, note: '못 읽었어요' })
  } else {
    const all = records(schedRaw)
    schedule = all
      .map((r) => ({
        date: r['date'] ?? '',
        tenor: r['tenor'] ?? '',
        label: r['label'] ?? '',
        dn: dDays(todayIso, r['date'] ?? ''),
      }))
      .filter((r) => r.dn != null && r.dn >= 0)
      .sort((a, b) => a.date.localeCompare(b.date))
    const dates = all.map((r) => r['date'] ?? '').sort()
    sources.push({
      id: 'ktb_schedule',
      file: SOURCE_PATHS.ktbSchedule,
      rows: all.length,
      range: dates.length ? `${dates[0]} ~ ${dates[dates.length - 1]}` : null,
      note: 'ktb.moef.go.kr 월별 발행계획 — 이 탭에서 미래를 아는 유일한 원천',
    })
    if (schedule.length === 0)
      absent.push({
        id: 'ktb_schedule_future',
        label: '국고채 입찰 예정',
        reason: `\`ktb_schedule.csv\` ${all.length}행이 ${dates[0]}~${dates[dates.length - 1]} 뿐이라 오늘(${todayIso}) 이후가 0건이에요.`,
      })
  }

  /* ── 결과 — 경쟁입찰 + z ─────────────────────────────────────────────────── */
  let auctions: AuctionRow[] = []
  let nextAuctions: NextAuction[] = []
  let buckets: BucketRow[] = []
  let tbills: AuctionRow[] = []
  let tbillStaleSince: string | null = null
  let swaps: SwapRound[] = []
  let counts: AuctionView['counts'] = {
    rows: null,
    competitive: null,
    nonComp: null,
    exchange: null,
    buyback: null,
    zScored: null,
  }
  let range: AuctionView['range'] = { min: null, max: null }

  const aucRaw = readText(SOURCE_PATHS.ktbAuction)
  if (aucRaw == null) {
    absent.push({
      id: 'ktb_auction',
      label: '국고채 입찰 결과',
      reason: `\`${SOURCE_PATHS.ktbAuction}\` 를 못 읽었어요.`,
    })
    sources.push({ id: 'ktb_auction', file: SOURCE_PATHS.ktbAuction, rows: null, range: null, note: '못 읽었어요' })
  } else {
    const all = records(aucRaw)
    const dates = all.map((r) => r['입찰일'] ?? '').sort()
    range = { min: dates[0] ?? null, max: dates[dates.length - 1] ?? null }
    const comp = all.filter((r) => r['구분'] === '경쟁입찰')

    /* z 는 **테너별**이다. 같은 날 같은 테너의 다른 종목코드는 이중 트랜치지 중복이
     * 아니므로(규약) 둘 다 남기고, 서로의 창에는 안 들어간다(`rollingZ` 가 `gap > 0`). */
    const byTenor = new Map<string, Row[]>()
    for (const r of comp) {
      const t = r['종목명'] ?? ''
      const list = byTenor.get(t)
      if (list) list.push(r)
      else byTenor.set(t, [r])
    }
    const rows: AuctionRow[] = []
    for (const [tenor, list] of byTenor) {
      const sorted = [...list].sort((a, b) => (a['입찰일'] ?? '').localeCompare(b['입찰일'] ?? ''))
      /* 응찰률(%)을 100 으로 나눠 `bid_to_cover` 로 되돌린 뒤 z 를 잡는다 — 정본
       * (`derive.py`)이 비율로 재므로 같은 양에 같은 규약을 걸어야 비교가 선다.
       * (z 는 단위에 안 변하지만, 여기서 맞춰 두면 다음 사람이 두 수를 대사할 수 있다.) */
      const z = rollingZ(
        sorted.map((r) => {
          const pct = numOf(r['응찰률'])
          return { date: r['입찰일'] ?? '', value: pct == null ? null : pct / 100 }
        }),
      )
      /* 직전 여섯 회차의 입력 — **같은 테너의 날짜 오름차순**이라 `slice(0, i)` 가 그대로
         「제 회차 앞」이다. 세 계열을 미리 뽑아 두고 `i` 로 자른다(루프 안에서 다시 돌지
         않게). 응찰배수는 `bid_to_cover`(배수)로 잰다 — 화면의 열과 같은 단위여야 차이를
         그 열에서 바로 읽을 수 있다. */
      const covers = sorted.map((r) => {
        const p = numOf(r['응찰률'])
        return p == null ? null : p / 100
      })
      const yields = sorted.map((r) => numOf(r['가중평균낙찰금리']))
      const partials = sorted.map((r) => numOf(r['부분낙찰률']))

      sorted.forEach((r, i) => {
        const pct = numOf(r['응찰률'])
        const btcZ = z[i] ?? null
        const avg = numOf(r['가중평균낙찰금리'])
        const high = numOf(r['최고낙찰금리'])
        rows.push({
          prevCover: prevOf(covers.slice(0, i), pct == null ? null : pct / 100),
          prevYield: prevOf(yields.slice(0, i), avg),
          prevPartial: prevOf(partials.slice(0, i), partials[i] ?? null),
          /* %p → bp. 둘 중 하나가 없으면 `null` 이고 0 이 아니다. */
          spreadBp: avg == null || high == null ? null : (high - avg) * 100,
          id: r['sn'] || `${r['입찰일']}-${tenor}-${r['종목코드']}`,
          date: r['입찰일'] ?? '',
          tenor,
          code: r['종목코드'] ?? '',
          offerEok: numOf(r['입찰금액']),
          bidEok: numOf(r['응찰금액']),
          awardEok: numOf(r['낙찰금액']),
          bidRatioPct: pct,
          bidToCover: pct == null ? null : pct / 100,
          btcZ,
          /* 부호 규약: 양수 = 약세. KR 은 `−btc_z` 하나다. */
          surpriseStd: btcZ == null ? null : -btcZ,
          dealerTakeupZ: null,
          mmpYieldPct: null,
          tailVsMmpBp: null,
          avgYieldPct: numOf(r['가중평균낙찰금리']),
          highYieldPct: numOf(r['최고낙찰금리']),
          partialPct: numOf(r['부분낙찰률']),
        })
      })
    }
    rows.sort((a, b) => (a.date === b.date ? a.tenor.localeCompare(b.tenor) : b.date.localeCompare(a.date)))
    /*  ★★★ **재정증권을 국고채 표에서 뺀다.** 원천에서 둘은 같은 `구분='경쟁입찰'` 이고
        `종목명` 만 다르다(`3년물` ↔ `재정증권`). 한 표에 두면 ① 「직전 6회」가 63일 할인채와
        30년 이표채를 같은 자로 재고 ② 버킷 막대에서 단기 공급이 거짓으로 커진다.
        원천의 분류를 **화면에서 다시 가르는 것**이라, 그 사실을 패널이 글자로 적는다.    */
    const isTbill = (r: AuctionRow) => r.tenor === '재정증권'
    const ktbRows = rows.filter((r) => !isTbill(r))
    auctions = ktbRows.slice(0, RECENT_AUCTIONS)
    tbills = rows.filter(isTbill).slice(0, RECENT_TBILLS)
    /*  ★★★ **다음 입찰은 «전부»에서 찾는다.** `auctions` 는 최근 20줄이고 50년물은 분기에
        한 번이라 그 창에 **안 들어오는 테너가 생긴다** — 잘린 배열에서 찾으면 「직전 회차가
        없다」가 되고, 그건 「원천에 없다」와 화면에서 구별되지 않는다.                   */
    nextAuctions = schedule
      .filter((s) => s.date >= todayIso)
      .map((s) => {
        const prev = ktbRows.find((r) => r.tenor === s.tenor) ?? null
        return { date: s.date, tenor: s.tenor, dn: s.dn, prev, prevOfferEok: prev?.offerEok ?? null }
      })
    /*  멈춘 날 — **원천이 마지막으로 준 날**이다. 「오늘부터 며칠 전」이 아니라 그 날짜를
        적는다(상대 일수는 보는 날마다 달라져서 스냅샷이 매일 어긋난다).             */
    tbillStaleSince = tbills[0]?.date ?? null
    //  버킷은 **자른 줄이 아니라 전부**로 센다 — 달 합계는 화면에 보이는
    //  줄 수와 아무 상관이 없다. 잘린 배열로 세면 이 달 합이 조용히 작아진다.
    buckets = bucketRows(rows, todayIso)
    counts = {
      rows: all.length,
      competitive: comp.length,
      nonComp: all.filter((r) => (r['구분'] ?? '').startsWith('비경쟁인수')).length,
      exchange: all.filter((r) => r['구분'] === '교환').length,
      buyback: all.filter((r) => r['구분'] === '바이백').length,
      zScored: rows.filter((r) => r.btcZ != null).length,
    }
    sources.push({
      id: 'ktb_auction',
      file: SOURCE_PATHS.ktbAuction,
      rows: all.length,
      range: range.min && range.max ? `${range.min} ~ ${range.max}` : null,
      note: `경쟁입찰 ${comp.length} · 비경쟁인수 ${counts.nonComp} · 교환 ${counts.exchange} · 바이백 ${counts.buyback} · 금액 억원`,
    })
    absent.push({
      id: 'auction_tail',
      label: '진짜 auction tail (낙찰 − 1pm WI)',
      reason:
        '낙찰금리를 입찰 직전 시장금리와 견주는 수인데, WI(when-issued)·민평이 무료 원천에 없어요. `btc_z`·`surprise_std` 는 응찰률로 만든 프록시고 tail 이 아니에요.',
    })
    absent.push({
      id: 'mmp_fields',
      label: 'mmp_yield_pct · tail_vs_mmp_bp',
      reason:
        '민평은 사내 단말에서 나중에 조인하기로 한 자리라 수집기가 의도적으로 NULL 로 둬요. 0 으로 채우면 「양보가 0bp 였다」는 틀린 말이 돼요.',
    })
    absent.push({
      id: 'dealer_takeup_kr',
      label: 'dealer_takeup_z (국고채)',
      reason: `정본(\`03_data/auction/src/derive.py\`)에서 \`dealer_takeup_z\` 는 US 전용(\`primary_dealer_pct\`)이에요. \`ktb_auction.csv\` 의 \`인수기관수\` 는 비경쟁인수 행에만 있고(${counts.nonComp ?? '?'}건) 경쟁입찰 행은 전부 비어 있어서 입찰별 PD 비중을 못 만들어요.`,
    })
  }

  /* ── 교환 · 매입 — **다른 파일**이다(`SOURCE_PATHS.ktbSwap` 의 주석) ───────── */
  const swapRaw = readText(SOURCE_PATHS.ktbSwap)
  if (swapRaw == null) {
    absent.push({
      id: 'ktb_swap',
      label: '국고채 교환 · 매입 금액',
      reason: `\`${SOURCE_PATHS.ktbSwap}\` 를 못 읽었어요. \`ktb_auction.csv\` 의 교환·바이백 행은 날짜와 제목만 있어요.`,
    })
  } else {
    const all = records(swapRaw)
    swaps = swapRounds(all)
    const ds = swaps.map((x) => x.date).sort()
    sources.push({
      id: 'ktb_swap',
      file: SOURCE_PATHS.ktbSwap,
      rows: all.length,
      range: ds.length ? `${ds[0]} ~ ${ds[ds.length - 1]}` : null,
      note: `회차 ${swaps.length} · 금액 억원 · 회차 합계는 줄마다 되풀이돼서 한 줄에서 읽어요`,
    })
    /*  「직전 6회」가 안 차는 계열을 **이름으로** 적는다. 화면의 `-` 만으로는 「원천이
        짧다」와 「셈이 틀렸다」가 구별되지 않는다.                                   */
    const thin = [...new Set(swaps.filter((x) => x.prevCover.n === 0).map((x) => x.kind))]
    if (thin.length > 0)
      absent.push({
        id: 'ktb_swap_prev6',
        label: `교환 · 매입의 직전 6회 (${thin.join(' · ')})`,
        reason: `\`${SOURCE_PATHS.ktbSwap}\` 가 ${ds[0] ?? '?'} 부터예요 — 회차가 ${swaps.length}건이라 여섯을 못 채워요.`,
      })
  }

  /* ── 통안 · RP ───────────────────────────────────────────────────────────── */
  const omo: OmoRow[] = []
  let omoCounts: AuctionView['omoCounts'] = { result: null, notice: null, future: null }
  const omoRaw = readText(SOURCE_PATHS.omo)
  const preRaw = readText(SOURCE_PATHS.omoPre)
  if (omoRaw == null && preRaw == null) {
    absent.push({
      id: 'omo',
      label: '통안증권 · RP (공개시장운영)',
      reason: `\`${SOURCE_PATHS.omo}\` 와 \`${SOURCE_PATHS.omoPre}\` 를 둘 다 못 읽었어요.`,
    })
  } else {
    const res = omoRaw == null ? [] : records(omoRaw)
    const pre = preRaw == null ? [] : records(preRaw)
    /*  ★ 결과 행은 **계열별로 모아 날짜순으로** 돌려야 「직전 여섯 회」가 선다. 그래서
        두 벌로 나눈다: 먼저 계열 열쇠를 붙인 날 행을 모으고(`raw`), 그다음 계열마다
        오름차순으로 `prevOf` 를 매긴다. 한 벌로 하면 뒤 회차가 앞 회차를 못 본다.      */
    type RawOmo = { r: Row; series: string; cover: number | null }
    const raw: RawOmo[] = res.map((r) => {
      const plan = numOf(r['예정금액'])
      const bid = numOf(r['응찰금액'])
      return {
        r,
        series: omoSeriesKey(r['구분'] ?? '', r['종목'] ?? ''),
        /*  응모율은 **예정이 0 이면 셈하지 않는다** — 0 으로 나눈 Infinity 가 화면에서
            「응모율 ∞」로 서거나 정렬을 깨뜨린다. 못 잰 것은 `null` 이다.            */
        cover: plan == null || plan === 0 || bid == null ? null : (bid / plan) * 100,
      }
    })
    const bySeries = new Map<string, RawOmo[]>()
    for (const x of raw) {
      const got = bySeries.get(x.series)
      if (got) got.push(x)
      else bySeries.set(x.series, [x])
    }
    for (const [series, list] of bySeries) {
      const asc = [...list].sort((a, b) => (a.r['일자'] ?? '').localeCompare(b.r['일자'] ?? ''))
      const bids = asc.map((x) => numOf(x.r['응찰금액']))
      const rates = asc.map((x) => numOf(x.r['금리']))
      const covers = asc.map((x) => x.cover)
      asc.forEach((x, i) => {
        const r = x.r
        omo.push({
          id: `r-${r['nttId']}-${r['종목'] ?? ''}-${r['종목코드'] ?? ''}`,
          date: r['일자'] ?? '',
          stage: r['단계'] ?? '결과',
          kind: r['구분'] ?? '',
          item: r['종목'] ?? '',
          series,
          planEok: numOf(r['예정금액']),
          bidEok: bids[i] ?? null,
          awardEok: numOf(r['낙찰금액']),
          ratePct: rates[i] ?? null,
          partialPct: numOf(r['부분낙찰률']),
          bidders: intOf(r['응찰기관수']),
          bidTime: '',
          maturity: '',
          coverPct: x.cover,
          prevBid: prevOf(bids.slice(0, i), bids[i] ?? null),
          prevRate: prevOf(rates.slice(0, i), rates[i] ?? null),
          prevCover: prevOf(covers.slice(0, i), x.cover),
        })
      })
    }
    for (const r of pre)
      omo.push({
        id: `p-${r['nttId']}-${r['종목'] ?? ''}-${r['종목코드'] ?? ''}`,
        date: r['일자'] ?? '',
        stage: r['단계'] ?? '공고',
        kind: r['구분'] ?? '',
        item: r['종목'] ?? '',
        series: omoSeriesKey(r['구분'] ?? '', r['종목'] ?? ''),
        planEok: numOf(r['예정금액']),
        bidEok: null,
        awardEok: null,
        ratePct: numOf(r['금리']),
        partialPct: null,
        /*  공고 행은 응찰이 아직 없다 — 셋 다 「못 잼」이고 0 이 아니다.          */
        coverPct: null,
        prevBid: PREV_NONE_PUBLIC,
        prevRate: PREV_NONE_PUBLIC,
        prevCover: PREV_NONE_PUBLIC,
        bidders: null,
        bidTime: r['입찰시각'] ?? '',
        maturity: r['만기일'] ?? '',
      })
    omo.sort((a, b) => (a.date === b.date ? a.stage.localeCompare(b.stage) : b.date.localeCompare(a.date)))
    const future = omo.filter((r) => {
      const dn = dDays(todayIso, r.date)
      return dn != null && dn > 0
    }).length
    omoCounts = { result: res.length, notice: pre.length, future }
    const dates = omo.map((r) => r.date).sort()
    sources.push({
      id: 'omo',
      file: `${SOURCE_PATHS.omo} · ${SOURCE_PATHS.omoPre}`,
      rows: res.length + pre.length,
      range: dates.length ? `${dates[0]} ~ ${dates[dates.length - 1]}` : null,
      note: `결과 ${res.length} · 공고 ${pre.length} · 통안증권·통안 중도환매·통안계정·RP매입·RP매각 · 금액 억원`,
    })
    if (future === 0)
      absent.push({
        id: 'omo_future',
        label: '통안 · RP 예정',
        reason: `\`omo.csv\`(결과 ${res.length}) 와 \`omo_pre.csv\`(공고 ${pre.length}) 는 최대 날짜가 ${dates[dates.length - 1]} 로 오늘까지예요 — 미래 행이 ${future}건이라 「예정」을 못 그려요. 한은 공고가 입찰 당일 아침에 나오는 자료라 그래요.`,
      })
  }

  /* ── 미국 ────────────────────────────────────────────────────────────────── */
  const dump = readDump()
  const ustBlock = dump?.ust
  const ust = (ustBlock?.auctions ?? []).slice(-RECENT_UST).reverse()
  const ustFacts = {
    rows: ustBlock?.rows ?? null,
    cols: ustBlock?.cols ?? null,
    auctionDateFilled: ustBlock?.auctionDateFilled ?? null,
    maxPerTerm: ustBlock?.maxPerTerm ?? null,
    range: ustBlock?.minDate && ustBlock?.maxDate ? `${ustBlock.minDate} ~ ${ustBlock.maxDate}` : null,
  }
  if (dump == null) absent.push(DUMP_MISSING)
  else {
    sources.push({
      id: 'treasury_announced',
      file: `${DUMP_PATH} ← treasury_announced.parquet`,
      rows: ustFacts.rows,
      range: ustFacts.range,
      note: `280열 중 13열 · auctionDate 는 ${ustFacts.auctionDateFilled ?? '?'}/${ustFacts.rows ?? '?'} 만 차 있어 발행일(date)로 세웠다 · 금액 달러`,
    })
    for (const a of dump.absent ?? []) if (a.id === 'ust_z') absent.push(a)
  }

  absent.push({
    id: 'corporate',
    label: '회사채 발행',
    reason:
      '[OWNER 2026-10-16] 캘린더에 회사채를 넣지 않기로 했어요. 같은 폴더에 `financial_bond_master.csv`·`issuance_pipeline.csv` 가 있지만 이 화면은 국고·통안·RP·미국채까지예요.',
  })

  return {
    today: todayIso,
    generated: dump?.generated ?? null,
    schedule,
    auctions,
    buckets,
    tbills,
    tbillStaleSince,
    swaps,
    /*  흡수는 `omo` 가 **다 찬 뒤에** 센다 — 위에서 세면 빈 배열을 깔아 0 이 된다.  */
    absorb: absorbRows(omo, todayIso),
    counts,
    range,
    omo: omo.slice(0, RECENT_OMO),
    omoAll: omo,
    /*  `omo` 는 **날짜 내림차순**으로 정렬돼 있다 — 달력은 올라가는 쪽으로 읽으므로
        여기서 뒤집는다. 화면이 뒤집으면 두 화면이 서로 다른 순서를 쥔다.            */
    next: nextAuctions,
    notices: omo
      .filter((o) => o.stage === '공고')
      .sort((a, b) => a.date.localeCompare(b.date) || a.series.localeCompare(b.series)),
    omoCounts,
    ust,
    ustFacts,
    sources,
    absent,
  }
}

/* ══ 정책 화면 ════════════════════════════════════════════════════════════════ */

export type Meeting = {
  n: number | null
  org: string
  date: string
  kst: string
  status: string
  result: string
  rateAfter: number | null
  deltaBp: number | null
  vote: string
  note: string
  dn: number | null
}

export type MpcRow = {
  date: string
  decision: string
  before: number | null
  after: number | null
  /** 기준금리 변동폭(bp). **변화분이라 방향색이 붙는 유일한 수**다. */
  deltaBp: number | null
  summary: string
}

export type FedWatchRow = { date: string; ease: number | null; hold: number | null; hike: number | null; dn: number | null }

export type GuidanceRow = { date: string; org: string; vote: string; move: string; text: string; change: string }

/** 대사 한 줄. `ok: false` 면 두 자리가 어긋났다는 뜻이고 화면이 그걸 말해야 한다. */
export type Check = { id: string; ok: boolean; text: string }

export type PolicyView = {
  today: string
  asof: string | null
  season: { year: number | null; total: number | null }
  bok: { rate: number | null; lastMove: string; deltaBp: number | null; vote: string } | null
  fed: { lower: number | null; upper: number | null; lastMove: string; deltaBp: number | null; vote: string } | null
  upcoming: Meeting[]
  fomc: FomcEvent[]
  fedwatch: { asof: string; source: string; takeaway: string; rows: FedWatchRow[] } | null
  mpc: MpcRow[]
  /** 결정문 요지 — 긴 글이라 표 칸에 넣지 않는다(`.sr-table td` 는 줄을 안 바꾼다). */
  summaries: MpcRow[]
  mpcCounts: { rows: number | null; hike: number | null; hold: number | null; cut: number | null }
  guidance: GuidanceRow[]
  /** 두 자리에 적힌 같은 사실을 대사한 결과. 어긋나면 화면이 그걸 말한다. */
  reconcile: Check[]
  /** 그중 어긋난 수. **화면이 세지 않는다** — `filter().length` 도 셈이다. */
  reconcileBroken: number
  sources: SourceNote[]
  absent: Absent[]
}

type PolicyJson = {
  schema?: number
  asof?: string
  season?: { year?: number; total?: number }
  policy?: {
    BOK?: { rate?: number; last_move?: string; delta_bp?: number; vote?: string }
    FED?: { lower?: number; upper?: number; last_move?: string; delta_bp?: number; vote?: string }
  }
  meetings?: {
    n?: number
    org?: string
    date?: string
    kst?: string
    status?: string
    result?: string
    rate_after?: number
    delta_bp?: number
    vote?: string
    note?: string
  }[]
  guidance?: { date?: string; org?: string; vote?: string | null; move?: string | null; text?: string | null; change?: string | null }[]
  fedwatch?: {
    asof?: string
    source?: string
    takeaway?: string
    meetings?: { date?: string; ease?: number; hold?: number; hike?: number }[]
  }
}

export function policyView(todayIso: string): PolicyView {
  const sources: SourceNote[] = []
  const absent: Absent[] = []
  const reconcile: Check[] = []

  /* ── 금통위 결과 — 과거의 유일한 자리 ──────────────────────────────────── */
  let mpc: MpcRow[] = []
  let mpcCounts: PolicyView['mpcCounts'] = { rows: null, hike: null, hold: null, cut: null }
  const mpcRaw = readText(SOURCE_PATHS.mpc)
  if (mpcRaw == null) {
    absent.push({ id: 'mpc', label: '금통위 결정 이력', reason: `\`${SOURCE_PATHS.mpc}\` 를 못 읽었어요.` })
    sources.push({ id: 'mpc', file: SOURCE_PATHS.mpc, rows: null, range: null, note: '못 읽었어요' })
  } else {
    const all = records(mpcRaw)
    mpc = all
      .map((r) => ({
        date: r['일자'] ?? '',
        decision: r['결정'] ?? '',
        before: numOf(r['이전']),
        after: numOf(r['이후']),
        /* 원천은 %p(0.25)로 준다. bp 로 올려 넘긴다 — 열 머리가 bp 라고 적는다. */
        deltaBp: (() => {
          const pp = numOf(r['변동폭'])
          return pp == null ? null : Math.round(pp * 100)
        })(),
        summary: r['요지'] ?? '',
      }))
      .sort((a, b) => b.date.localeCompare(a.date))
    mpcCounts = {
      rows: all.length,
      hike: mpc.filter((r) => r.decision === '인상').length,
      hold: mpc.filter((r) => r.decision === '동결').length,
      cut: mpc.filter((r) => r.decision === '인하').length,
    }
    const dates = mpc.map((r) => r.date).sort()
    sources.push({
      id: 'mpc',
      file: SOURCE_PATHS.mpc,
      rows: all.length,
      range: dates.length ? `${dates[0]} ~ ${dates[dates.length - 1]}` : null,
      note: `결정·이전·이후·변동폭·요지 — 인상 ${mpcCounts.hike} · 동결 ${mpcCounts.hold} · 인하 ${mpcCounts.cut} (앞쪽 ${all.length - (mpcCounts.hike ?? 0) - (mpcCounts.hold ?? 0) - (mpcCounts.cut ?? 0)}행은 결정 칸이 비어 있다)`,
    })
  }

  /* ── policy.json ─────────────────────────────────────────────────────────── */
  let doc: PolicyJson | null = null
  const polRaw = readText(SOURCE_PATHS.policy)
  if (polRaw != null) {
    try {
      doc = JSON.parse(polRaw) as PolicyJson
    } catch {
      doc = null
    }
  }
  if (doc == null) {
    absent.push({
      id: 'policy_json',
      label: '정책 회의 일정 · FedWatch',
      reason: `\`${SOURCE_PATHS.policy}\` 를 못 읽었어요. 정책회의 특집 레인이 쓰는 파일이라 그 레인이 돌지 않으면 비어요.`,
    })
    sources.push({ id: 'policy_json', file: SOURCE_PATHS.policy, rows: null, range: null, note: '못 읽었어요' })
  }

  const meetingsRaw = doc?.meetings ?? []
  const meetings: Meeting[] = meetingsRaw.map((m) => ({
    n: m.n ?? null,
    org: m.org ?? '',
    date: m.date ?? '',
    kst: m.kst ?? '',
    status: m.status ?? '',
    result: m.result ?? '',
    rateAfter: m.rate_after ?? null,
    deltaBp: m.delta_bp ?? null,
    vote: m.vote ?? '',
    note: m.note ?? '',
    dn: dDays(todayIso, m.date ?? ''),
  }))
  const upcoming = meetings.filter((m) => m.dn != null && m.dn >= 0).sort((a, b) => a.date.localeCompare(b.date))

  if (doc != null) {
    sources.push({
      id: 'policy_json',
      file: SOURCE_PATHS.policy,
      rows: meetings.length,
      range: `asof ${doc.asof ?? '?'} · ${doc.season?.year ?? '?'}년 ${doc.season?.total ?? '?'}회`,
      note: 'policy · meetings · guidance · fedwatch 네 블록',
    })

    /* ★ 대사 — 같은 사실이 두 자리에 적혀 있으면 한 자리는 반드시 낡는다.
     *   ① 지난 날짜인데 `status` 가 아직 `scheduled` 인 회의
     *   ② `policy.BOK.rate` 와 `mpc.csv` 의 마지막 `이후` */
    const stale = meetings.filter((m) => m.dn != null && m.dn < 0 && m.status === 'scheduled')
    reconcile.push(
      stale.length === 0
        ? {
            id: 'meeting_status',
            ok: true,
            text: `지난 회의가 모두 결과로 바뀌어 있어요 (asof ${doc.asof ?? '?'}).`,
          }
        : {
            id: 'meeting_status',
            ok: false,
            text: `회의 ${stale.length}건이 날짜가 지났는데 아직 「scheduled」예요 (${stale.map((m) => `${m.date} ${m.org}`).join(' · ')}). 파일의 asof 가 ${doc.asof ?? '?'} 라 그 뒤 결과가 안 들어왔어요.`,
          },
    )
    const bokRate = doc.policy?.BOK?.rate ?? null
    const latest = mpc[0]
    /*  ★★★ **같은 시점끼리 견준다** [OWNER 2026-11-26 U5].
        앞 판은 리서치 스냅샷(`policy.json` · 제 `asof` 를 들고 있다)을 **오늘의** 결정과
        견줬다 — 그러면 금통위가 열릴 때마다 빨개지고 고치는 길이 「사람이 그 파일을 다시
        뜨는 것」뿐이다(오너: 손으로 고치지 말라). 스냅샷은 **제 시점에 대해** 맞으면 맞다.
        ⇒ `asof` 보다 뒤의 결정은 빼고 견준다. 낡음은 **어긋남이 아니라 낡음**이고
          아래 `bok_rate_fresh` 가 그 사실을 따로 적는다(감추지 않는다).
        ⚠ `mpc` 는 **최신이 먼저**(내림차순)다 — `mpc[0]` 이 가장 새 결정이다. */
    const asof = doc.asof ?? null
    const asOfLatest = asof ? mpc.find((m) => m.date <= asof) : latest
    if (bokRate != null && asOfLatest?.after != null) {
      const same = Math.abs(bokRate - asOfLatest.after) < 1e-9
      reconcile.push({
        id: 'bok_rate',
        ok: same,
        text: same
          ? `기준금리가 두 자리에서 같아요 — policy.json ${bokRate.toFixed(2)}% (asof ${asof ?? '?'}) 와 그 시점의 마지막 결정 ${asOfLatest.date} 의 이후 ${asOfLatest.after.toFixed(2)}%.`
          : `기준금리가 어긋나요 — policy.json ${bokRate.toFixed(2)}% (asof ${asof ?? '?'}) 대 그 시점의 마지막 결정 ${asOfLatest.date} 의 이후 ${asOfLatest.after.toFixed(2)}%. 같은 날인데 수가 다르면 둘 중 하나가 틀렸어요.`,
      })
    }
    /*  ★ **낡음은 따로 적는다.** 결정이 스냅샷보다 새로운 것은 설계상 그런 것이라
        `ok` 가 참이다 — 다만 화면이 「화면의 기준금리는 저 결정에서 온다」를 말해야 한다.
        제품의 기준금리 자리는 리서치 파일이 아니라 **덤프**(`macro_bbg` 의 결정 우선
        갈아쓰기 · `dump_macro_bbg.py::apply_mpc`)에서 온다. */
    if (latest?.after != null && asof) {
      const newer = latest.date > asof
      reconcile.push({
        id: 'bok_rate_fresh',
        ok: true,
        text: newer
          ? `리서치 스냅샷보다 새 결정이 있어요 — ${latest.date} ${latest.decision ?? ''} 이후 ${latest.after.toFixed(2)}% (policy.json 은 asof ${asof}). 제품 화면의 기준금리는 덤프가 mpc.csv 의 이 결정을 써요.`
          : `가장 새 결정(${latest.date})이 리서치 스냅샷 asof(${asof}) 안에 있어요.`,
      })
    }
    if (upcoming.length === 0)
      absent.push({
        id: 'policy_upcoming',
        label: '남은 정책 회의',
        reason: `\`policy.json\` 의 회의 ${meetings.length}건이 모두 오늘(${todayIso}) 이전이에요. ${doc.season?.year ?? '?'}년 ${doc.season?.total ?? '?'}회차가 끝났다는 뜻이라 다음 해 일정이 들어와야 해요.`,
      })
  }

  const fw = doc?.fedwatch
  const fedwatch = fw
    ? {
        asof: fw.asof ?? '',
        /* [OWNER 2026-10-22] 선물 확률은 **무조건 CME FedWatch**. 원천 이름을 지우지 않는다. */
        source: fw.source ?? 'CME FedWatch',
        takeaway: fw.takeaway ?? '',
        rows: (fw.meetings ?? []).map((m) => ({
          date: m.date ?? '',
          ease: m.ease ?? null,
          hold: m.hold ?? null,
          hike: m.hike ?? null,
          dn: dDays(todayIso, m.date ?? ''),
        })),
      }
    : null
  if (fedwatch) {
    const past = fedwatch.rows.filter((r) => r.dn != null && r.dn < 0)
    reconcile.push(
      past.length === 0
        ? { id: 'fedwatch_asof', ok: true, text: `FedWatch 확률이 전부 다음 회의예요 (${fedwatch.asof}).` }
        : {
            id: 'fedwatch_asof',
            ok: false,
            text: `FedWatch 확률 ${past.length}건이 이미 지난 회의예요 (${past.map((r) => r.date).join(' · ')}). 찍힌 시점이 ${fedwatch.asof} 라 그 뒤로 안 갱신됐어요.`,
          },
    )
  }

  const guidance: GuidanceRow[] = (doc?.guidance ?? []).map((g) => ({
    date: g.date ?? '',
    org: g.org ?? '',
    vote: g.vote ?? '',
    move: g.move ?? '',
    text: g.text ?? '',
    change: g.change ?? '',
  }))

  /* ── FOMC 일정 — parquet 에서 펼친 것 ────────────────────────────────────── */
  const dump = readDump()
  const fomc = dump?.fomc?.events ?? []
  if (dump == null) absent.push(DUMP_MISSING)
  else {
    sources.push({
      id: 'fed_calendar',
      file: `${DUMP_PATH} ← fed_calendar.parquet`,
      rows: dump.fomc?.rows ?? null,
      range: `FOMC ${dump.fomc?.fomcRows ?? '?'}행 → 펼쳐 ${dump.fomc?.expanded ?? '?'}건 · 미래 ${dump.fomc?.future ?? '?'}건`,
      note: 'date 는 그 달 1일이라 month + days 를 펼쳐야 실제 날짜가 나온다 · 시각은 ET 그대로',
    })
    for (const a of dump.absent ?? []) if (a.id === 'bok_schedule_mpc') absent.push(a)
  }

  return {
    today: todayIso,
    asof: doc?.asof ?? null,
    season: { year: doc?.season?.year ?? null, total: doc?.season?.total ?? null },
    bok: doc?.policy?.BOK
      ? {
          rate: doc.policy.BOK.rate ?? null,
          lastMove: doc.policy.BOK.last_move ?? '',
          deltaBp: doc.policy.BOK.delta_bp ?? null,
          vote: doc.policy.BOK.vote ?? '',
        }
      : null,
    fed: doc?.policy?.FED
      ? {
          lower: doc.policy.FED.lower ?? null,
          upper: doc.policy.FED.upper ?? null,
          lastMove: doc.policy.FED.last_move ?? '',
          deltaBp: doc.policy.FED.delta_bp ?? null,
          vote: doc.policy.FED.vote ?? '',
        }
      : null,
    upcoming,
    fomc,
    fedwatch,
    mpc,
    /* 요지가 있는 최근 셋. 「몇 줄을 보이나」를 화면이 고르면 두 화면이 다른 수를 든다. */
    summaries: mpc.filter((r) => r.summary !== '').slice(0, 3),
    mpcCounts,
    guidance,
    reconcile,
    reconcileBroken: reconcile.filter((c) => !c.ok).length,
    sources,
    absent,
  }
}

/* ══ D4 덤프 둘 — `cal_mof.json` · `cal_bok.json` ═════════════════════════════
 *
 * [OWNER 2026-11-26 D4] 가 깔아 둔 원천을 **화면이 처음으로 읽는 자리**다. 읽기 시작하는
 * 커밋에서 `tools/check_dump_consumers.py::D4_PREPARED` 의 그 줄을 지우고
 * `docs/TAB_WIRING.md`·`docs/DATA_MAP.md` 의 ⬜ 를 ✅ 로 바꾼다 — 셋을 같이.
 *
 * ★★★ **단위가 한 파일 안에서 두 가지다** (실측 2026-11-30).
 *   `cal_mof` 의 금액 칸(`planned`·`won`·`recent[].outstanding`)은 **백만원**이고
 *   `cal_mof.outstanding.rows[].outstanding` 만 **만원**이다 — 덤프가 뒤엣것에만 단위를
 *   적는다. 알아낸 길은 짐작이 아니라 **맞댄 것**이다: `cal_mof.recent` 와
 *   `issuance.recent` 를 같은 날짜·같은 테너로 놓으니(11-24 20년 800,000 ↔ 8,000억 ·
 *   11-23 5년 2,300,000 ↔ 23,000억) 비가 **정확히 100.0** 이었고, 같은 코드의 두 잔액도
 *   11,051,000 ↔ 1,105,100,000 으로 **정확히 100** 이었다.
 *   ⇒ **환산은 여기 한 곳**이고 화면에 서는 금액은 전부 억원이다. 두 수를 같은 칸에
 *     세우면 100배 틀린 수가 선다.
 * ⚠ 같은 코드 `KR103504GG93` 의 11-27 잔액이 두 원천에서 **3,320억 다르다**
 *   (`국채_입찰.상장잔액` ↔ `국고통_상장잔액`). **같은 칸에 안 세운다** — 쓰는 것은
 *   `outstanding` 하나이고 어느 쪽을 썼는지 말풍선이 적는다.
 */

export const MOF_FILE = 'public/data/cal_mof.json'
export const BOK_FILE = 'public/data/cal_bok.json'
export const MOF_HOWTO = 'python scripts/dump_cal_mof.py --write'
export const BOK_HOWTO = 'python scripts/dump_cal_bok.py --write'

/** `cal_mof` 의 금액 칸(백만원) → 억원. */
const MOF_PER_EOK = 100
/** `cal_mof.outstanding` 만 만원이다 → 억원. */
const MOF_OUT_PER_EOK = 10_000
/** RP·CD 원천은 **원** 단위다 → 억원. */
const WON_PER_EOK = 100_000_000

const MOF_KEYS = ['asof', 'forward', 'issueInfo', 'outstanding', 'recent'] as const
const BOK_KEYS = ['asof', 'msb', 'rp', 'cd', 'mmf', 'blocked'] as const

/** 덤프 한 장. **없으면 `null`** — 아직 안 돌린 것은 답이고 고장이 아니다. */
function readDumpFile<T>(rel: string, keys: readonly string[]): T | null {
  let text: string
  try {
    text = fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT' || code === 'ENOTDIR') return null
    throw e // 권한·I/O 는 삼키지 않는다 — 삼키면 화면이 조용히 빈칸으로 선다
  }
  const d = JSON.parse(text) as T
  //  모양까지 본다 — 낡은 덤프는 **없는 것**으로 친다(`readRedemption` 과 같은 규율).
  return missingKey(d, keys) == null ? d : null
}

type MofDump = {
  asof: {flow: string; outstanding: string; auction: string}
  forward: {
    date: string
    code: string
    name: string
    tenor: string
    kind: string
    planned: number | null
  }[]
  issueInfo: {
    code: string
    name: string
    issued: string | null
    maturity: string | null
    coupon: number | null
    preSale: string | null
    period: string | null
    sub: string | null
  }[]
  outstanding: {
    asof: string
    unit: string
    codes: number
    rows: {code: string; outstanding: number | null}[]
  }
  /**
   * 정부예금(TGA 유사) — ECOS 103Y002/BCAA213 「중앙정부예금」. **월간 말잔**이다.
   *
   * ⚠ **덤프가 이 열쇠를 안 담을 수 있다** — 2026-12-02 전의 `cal_mof.json` 에는 없다.
   *   그래서 `MOF_KEYS`(모양 검사)에 **넣지 않는다**: 넣으면 묶은 덤프를 들고 있는
   *   체크아웃에서 `mofExtras()` 가 통째로 `null` 이 되어 **판 넷이 다 빈다.**
   *   이 한 판만 비는 것이 맞다.
   */
  govDeposit?: {
    table: string
    cadence: string
    /** 원천이 적은 단위. **「십억원」이 아니면 읽는 쪽이 버린다**(아래). */
    unit: string | null
    asof: string
    monthly: {ym: string; bn: number | null}[]
  } | null
}

/** 확정된 **앞날 입찰** 한 줄. 물량은 억원으로 환산해 담는다. */
export type MofForward = {
  date: string
  /** `2` · `20` — `ScheduleRow.tenor` 와 같은 글자꼴. */
  tenor: string
  kind: string
  name: string
  code: string
  /** 확정 물량(억원). 원천에 없으면 `null` — 0 이 아니다. */
  amtEok: number | null
}

/** 종목의 **신원**. 입찰 표의 열이 아니라 **누르면 뜨는 창**의 내용이다. */
export type MofIssue = {
  code: string
  name: string
  issued: string | null
  maturity: string | null
  /** 표면이율 %. */
  coupon: number | null
  /** 이자지급기간 — `06M`. */
  period: string | null
  preSale: string | null
  sub: string | null
}

export type MofExtras = {
  /** 세 블록의 기준일. **판마다 제 날짜**를 적는 데 쓴다. */
  asof: MofDump['asof']
  forward: MofForward[]
  /** 표준코드 → 제원. 원천이 최근 24종목뿐이라 **없는 종목이 흔하다**(0 이 아니라 없음). */
  issue: Record<string, MofIssue>
  /** 표준코드 → 상장잔액(억원). 293종목. */
  outstandingEok: Record<string, number>
  /** `outstanding` 블록의 제 기준일. */
  outstandingAsof: string | null
  /**
   * 정부예금 — **월간 말잔**을 조원으로. 덤프에 없거나 단위가 다르면 `null` 이고
   * 화면은 **표준 빈 상태**로 선다(0 이 아니다).
   */
  govDeposit: MofGovDeposit | null
}

/** 정부예금 월말잔 — `yms[i]` 와 `jo[i]` 가 **같은 길이**다. */
export type MofGovDeposit = {
  /** `2026-09` — 월말 점의 꼬리표. */
  yms: string[]
  /** 조원. 원천은 십억원이라 1,000 으로 나눈다. */
  jo: (number | null)[]
  /** 가장 늦은 달 — `2026-09`. */
  asof: string
  table: string
}

/**
 * `cal_mof.json` 의 **화면이 아직 안 읽던 세 블록**.
 *
 * ⚠ `issueInfo` 는 **최근 24종목**뿐이다 — 오래된 종목은 제원이 **없고**, 화면은 그 칸을
 *   `n/a` 로 세운다. 「0 이다」가 아니라 「원천이 거기까지 안 준다」이다.
 * ⚠ `forward` 는 **지금 1줄**이고 그것이 정상이다 — 월 단위 발행계획은 원천에 없다
 *   (`cal_mof.absent['cal_mof.forward.month']`). 「비었다」와 「안 받았다」를 가르는 것은
 *   **덤프가 있느냐**(이 함수가 `null` 이냐)이지 줄 수가 아니다.
 */
export function mofExtras(): MofExtras | null {
  const d = readDumpFile<MofDump>(MOF_FILE, MOF_KEYS)
  if (d == null) return null
  const issue: Record<string, MofIssue> = {}
  for (const r of d.issueInfo ?? []) {
    issue[r.code] = {
      code: r.code,
      name: r.name,
      issued: r.issued ?? null,
      maturity: r.maturity ?? null,
      coupon: r.coupon ?? null,
      period: r.period ?? null,
      preSale: r.preSale ?? null,
      sub: r.sub ?? null,
    }
  }
  const outstandingEok: Record<string, number> = {}
  for (const r of d.outstanding?.rows ?? []) {
    if (r.outstanding != null) outstandingEok[r.code] = r.outstanding / MOF_OUT_PER_EOK
  }
  return {
    asof: d.asof,
    forward: (d.forward ?? []).map((r) => ({
      date: r.date,
      tenor: r.tenor,
      kind: r.kind,
      name: r.name,
      code: r.code,
      amtEok: r.planned == null ? null : r.planned / MOF_PER_EOK,
    })),
    issue,
    outstandingEok,
    outstandingAsof: d.outstanding?.asof ?? null,
    govDeposit: govDepositOf(d.govDeposit),
  }
}

/** 조원으로 환산. 원천 1,000 십억원 = 1조원. */
const GOV_BN_PER_JO = 1_000

/**
 * 정부예금 블록 → 화면이 쓰는 꼴. **못 믿을 것은 `null` 로 떨어뜨린다.**
 *
 * ★★★ **단위를 보고 환산을 멈춘다.** 원천(`ecos.series.unit_name`)이 「십억원」이 아니면
 *   1,000 으로 나누는 것이 **조용히 1,000배 틀린 수**를 그린다. 빈 판이 낫다 —
 *   이 리포의 「모르는 것에 색을 입히면 거짓말이다」와 같은 줄이다.
 * ⛔ **월간을 주간으로 펴지 않는다** — 덤프 머리말의 그 ⛔. 점은 월말 하나뿐이다.
 */
export function govDepositOf(g: MofDump['govDeposit']): MofGovDeposit | null {
  if (g == null || g.unit !== '십억원' || !Array.isArray(g.monthly)) return null
  const pts = g.monthly.filter((m) => /^\d{6}$/.test(m?.ym ?? ''))
  if (pts.length === 0) return null
  return {
    yms: pts.map((m) => `${m.ym.slice(0, 4)}-${m.ym.slice(4, 6)}`),
    jo: pts.map((m) => (m.bn == null ? null : m.bn / GOV_BN_PER_JO)),
    asof: g.asof,
    table: g.table,
  }
}

type BokDump = {
  asof: Record<string, string>
  rp: {
    asof: string
    ageDays: number
    axes: {note: string}
    byPeriod: {days: number; rate: number | null; amount: number | null}[]
    byInst: {code: number; label: string | null; rate: number | null; amount: number | null}[]
  }
  cd: {
    asof: string
    ageDays: number
    byBucket: {
      code: string
      label: string
      amount: number | null
      rate: number | null
      issues: number
    }[]
    rateNote: string
  }
  mmf: {
    asof: string
    ageDays: number
    unit: string
    daily: {date: string; principal: number | null; nav: number | null; funds: number | null}[]
  }
  blocked: {id: string; table: string; asof: string; ageDays: number; why: string}[]
}

/** RP 한 줄 — 기간별이든 기관별이든 같은 꼴이다. */
export type RpRow = {
  id: string
  /** 「1일」 · 「기관 1」. ★ 기관 이름은 **원천에 없다** — 지어내지 않는다. */
  label: string
  /** 금액(억원). 원천은 원 단위다. */
  amtEok: number | null
  /** 원천이 준 금리 그대로. */
  rate: number | null
  /** 전체 대비 비중 %. */
  sharePct: number | null
}

export type ShortFundingRow = {
  id: string
  label: string
  amtEok: number | null
  rate: number | null
  issues: number | null
}

export type BokExtras = {
  rp: {asof: string; ageDays: number; note: string; byPeriod: RpRow[]; byInst: RpRow[]}
  cd: {asof: string; ageDays: number; note: string; buckets: ShortFundingRow[]}
  mmf: {
    asof: string
    ageDays: number
    daily: {date: string; principal: number | null; nav: number | null}[]
  }
  /** 멈춘 블록 — 화면이 **나이와 까닭**을 그대로 적는다. */
  blocked: Record<string, {asof: string; ageDays: number; why: string; table: string}>
}

/**
 * `cal_bok.json` 의 **화면이 아직 안 읽던 네 블록**(RP 기간·기관 · CD · MMF · blocked).
 *
 * ★★★ **`period_type` 1000 은 1(익일물)과 같은 줄이다.** 기간별을 그릴 때 `0`(합)과
 *   `1000` 을 **둘 다** 빼야 하고, 안 빼면 익일물이 두 번 들어가 합이 두 배가 된다.
 *   ⇒ **덤프가 이미 빼고 온다**(실측 2026-11-30: `byPeriod` 의 `days` 가
 *     1·2·3·4·11·13·14·15·17 — 1000 이 없다). **여기서 또 빼지 마라** — 또 빼면
 *     익일물이 사라진다. 적어 두지 않으면 다음 사람이 함정 쪽만 읽고 한 번 더 뺀다.
 * ★★★ **`inst_cd` 1·2·3 이 어느 기관인지 못 풀었다** — `label` 이 `null` 이다.
 *   화면 글자는 「기관 1/2/3」이고 **이름을 지어내지 않는다**(`rp.axes.note`).
 * ⛔ **CD 와 MMF 는 멈췄다**(둘 다 2026-11-13). `blocked` 가 그 사실을 들고 있고 화면이
 *   **기준일과 나이**를 같이 적는다 — 그것이 그 판의 절반이다.
 */
export function bokExtras(): BokExtras | null {
  const d = readDumpFile<BokDump>(BOK_FILE, BOK_KEYS)
  if (d == null) return null
  //  `code 0` 은 전체 합이라 **줄이 아니다** — 비중의 분모로만 쓴다(`rp.proof` 가 매 바퀴
  //  1+2+3 = 0 을 증명한다).
  const instAll = d.rp.byInst.find((r) => r.code === 0)?.amount ?? null
  const periodAll = d.rp.byPeriod.reduce((s, r) => s + (r.amount ?? 0), 0) || null
  const share = (amount: number | null, all: number | null): number | null =>
    amount == null || all == null || all === 0 ? null : (amount / all) * 100
  return {
    rp: {
      asof: d.rp.asof,
      ageDays: d.rp.ageDays,
      note: d.rp.axes.note,
      byPeriod: d.rp.byPeriod.map((r) => ({
        id: `p${r.days}`,
        label: `${r.days}일`,
        amtEok: r.amount == null ? null : r.amount / WON_PER_EOK,
        rate: r.rate ?? null,
        sharePct: share(r.amount ?? null, periodAll),
      })),
      byInst: d.rp.byInst
        .filter((r) => r.code !== 0)
        .map((r) => ({
          id: `i${r.code}`,
          //  ★ 원천에 이름이 없다 — 코드를 그대로 적는다.
          label: `기관 ${r.code}`,
          amtEok: r.amount == null ? null : r.amount / WON_PER_EOK,
          rate: r.rate ?? null,
          sharePct: share(r.amount ?? null, instAll),
        })),
    },
    cd: {
      asof: d.cd.asof,
      ageDays: d.cd.ageDays,
      note: d.cd.rateNote,
      buckets: d.cd.byBucket.map((r) => ({
        id: `cd${r.code}`,
        label: r.label,
        amtEok: r.amount == null ? null : r.amount / WON_PER_EOK,
        rate: r.rate ?? null,
        issues: r.issues ?? null,
      })),
    },
    mmf: {
      asof: d.mmf.asof,
      ageDays: d.mmf.ageDays,
      //  `mmf` 는 원천 단위가 **억원**이다(덤프가 적는다) — 환산하지 않는다.
      daily: d.mmf.daily.map((r) => ({
        date: r.date,
        principal: r.principal ?? null,
        nav: r.nav ?? null,
      })),
    },
    blocked: Object.fromEntries(
      d.blocked.map((b) => [b.id, {asof: b.asof, ageDays: b.ageDays, why: b.why, table: b.table}]),
    ),
  }
}

/**
 * 「시장에 돈이 얼마나 있나」의 **원화판 삼총사** — 이름만 세운 줄 셋.
 *
 * [OWNER 2026-11-30] 「MOF and BOK: how much liquidity is in the market, in the spirit of
 * the US **Reserves / TGA / ON RRP** trio … **ECOS monthly statistics** with the weekly
 * change from operations」.
 *
 * ★★★ **셋 다 수가 `null` 이지만 까닭이 같지 않다**(실측 2026-12-09, 덤프 전수).
 *   · `102Y001`·`814Y001` — 창고에 있고 `lib/sources.json` 에 `live` 인데 **어느 덤프에도
 *     안 실린다**(세 코드 문자열 0건).
 *   · `103Y002` — **`cal_mof.json.govDeposit` 에 실려 있다**(월말잔 · 기준 2026-09 · 기재부
 *     탭이 그 선을 그린다). 없어서가 아니라 **월말잔이라** 이 판의 T+0 일별 칸과 박자가
 *     달라 못 세운다. 줄마다 `absent` 가 제 까닭을 적는다.
 *   ⇒ 수는 `null` 이고 **이름과 원천을 적은 줄로 세운다.**
 * ⛔ **흡수 잔액으로 삼총사를 재구성해서 그 이름을 붙이지 않는다.** 흡수 잔액은 ON RRP
 *   쪽 한 다리일 뿐이고, 나머지 둘을 거기서 끌어내면 **없는 수를 지어내는 것**이다.
 *   이름 있는 빈 줄은 정직하고 지어낸 삼총사는 아니다.
 * ⇒ 102Y001·814Y001 은 덤프에 실리는 날 수만 채우면 줄이 그대로 산다. 103Y002 는 **일별이
 *   오는 날** 그렇다 — 월말잔은 이미 있다.
 */
export const ECOS_TRIO: readonly BalanceRow[] = [
  {
    id: 'ecos-102Y001',
    name: '본원통화',
    balanceEok: null,
    maturingEok: null,
    w1Eok: null,
    w4Eok: null,
    isSupply: true,
    isTotal: false,
    absent: 'ECOS 102Y001 본원통화 구성내역(말잔) - 월간 - 창고에 있고 덤프에 아직 없다',
  },
  {
    id: 'ecos-814Y001',
    name: '지급준비액',
    balanceEok: null,
    maturingEok: null,
    w1Eok: null,
    w4Eok: null,
    isSupply: true,
    isTotal: false,
    absent: 'ECOS 814Y001 예금은행 지급준비액(신기준, 평잔) - 월간 - 창고에 있고 덤프에 아직 없다',
  },
  {
    id: 'ecos-103Y002',
    name: '정부예금',
    balanceEok: null,
    maturingEok: null,
    w1Eok: null,
    w4Eok: null,
    isSupply: false,
    isTotal: false,
    /*  ⚠ **이 글은 낡아 있었다** [cal-bok-units-1 · 실측 2026-12-09]. 「덤프에 아직 없다」라
        적었는데 그 계열은 `cal_mof.json.govDeposit` 으로 **실려 있다** — 같은 103Y002 다
        (`ecos.series 103Y002/BCAA213 중앙정부예금` · 월말잔 · 십억원 · 180점 · 기준 2026-09)
        이고 기재부 탭이 그 선을 그린다. 전 덤프를 훑어 그 하나뿐인 것도 확인했다.
        ⇒ 「없다」가 아니라 **「월말잔뿐이다」**가 참이다. 한은 유동성 판은 T+0 일별이라
          월말잔을 같은 줄에 못 세운다(§6 — 박자가 다른 수를 안 섞는다). 그래서 이 타일은
          여전히 수 없이 서지만, **까닭이 바뀐다**. 형제 둘(102Y001·814Y001)은 참으로 없다. */
    absent: 'ECOS 103Y002 중앙정부예금 - cal_mof.json 에 월말잔으로 있다(기준 2026-09) - 이 판은 T+0 일별이라 박자가 달라 못 섞는다',
  },
]
