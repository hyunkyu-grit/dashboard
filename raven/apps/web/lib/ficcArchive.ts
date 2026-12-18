/* 아카이브 — 날짜별로 쌓이는 장전·장마감 브리핑.
 *
 * 어디서 오나: `imx-brief` 가 보낼 때마다 `data/<YYYYMMDD>/ficc_{pre,post}.{html,json}`
 * 을 남긴다(`brief/ficc_write.py::build`). 발송 여부와 무관하게 남기므로, 보내지
 * 못한 날도 여기엔 선다 — **「안 보낸 날」과 「안 만든 날」을 가를 수 있다.**
 *
 * ★ 왜 파일을 읽나: 이 글은 SQL 에 없다. 텔레그램으로 나간 **바로 그 글자**가
 *   파일이고, 아카이브는 그 글자를 그대로 보여야 한다. 다시 지으면 그날 모델이
 *   쓴 문장이 아니라 오늘 지은 문장이 된다.
 *
 * ★ 숫자 게이트 결과(`numbers_ok/total`·`gate`)도 같이 들고 온다. 그날 글이
 *   **검증을 통과했는지**가 글 자체만큼 중요하다 — 통과 못 한 날을 표시한다.
 */
/* ★ 이 모듈은 **서버에서만** 쓴다 — `node:fs` 를 연다.
   입구는 `lib/data.ts` 하나이고 그것을 부르는 것은 서버 부품뿐이다.
   클라이언트가 실수로 가져오면 번들러가 `node:fs` 에서 터진다(실측
   2026-11-10 Turbopack 런타임 오류) — 조용히 새지는 않는다.
   값·타입은 `ficcArchiveTypes.ts` 에 따로 있다. 클라이언트는 거기서. */
import { promises as fs } from 'node:fs'
import path from 'node:path'

/** `imx-brief` 리포. 원격이 없고 이 PC 에만 있다(의도다). */
const BRIEF_ROOT = path.join(
  process.env.USERPROFILE ?? process.env.HOME ?? '',
  'Desktop',
  'Assistant',
  'Project',
  '02_apps',
  'imx-brief',
  'data',
)

export type { ArchiveKind, ArchiveEntry } from './ficcArchiveTypes'
export { KIND_LABEL } from './ficcArchiveTypes'
import type { ArchiveEntry, ArchiveKind } from './ficcArchiveTypes'

const KINDS: ArchiveKind[] = ['ficc_pre', 'ficc_post']

function toDay(dir: string): string | null {
  return /^\d{8}$/.test(dir)
    ? `${dir.slice(0, 4)}-${dir.slice(4, 6)}-${dir.slice(6, 8)}`
    : null
}

/** 최근 `limit` 일의 브리핑. 없으면 빈 배열 — **빈손을 0 으로 꾸미지 않는다.** */
export async function readArchive(limit = 30): Promise<ArchiveEntry[]> {
  let dirs: string[]
  try {
    dirs = await fs.readdir(BRIEF_ROOT)
  } catch {
    return []
  }
  const days = dirs
    .filter((d) => toDay(d) !== null)
    .sort()
    .reverse()
    .slice(0, limit)

  const out: ArchiveEntry[] = []
  for (const dir of days) {
    for (const kind of KINDS) {
      const base = path.join(BRIEF_ROOT, dir, kind)
      let html: string
      try {
        html = await fs.readFile(`${base}.html`, 'utf8')
      } catch {
        continue // 그날 그 판은 안 나갔다
      }
      let meta: Record<string, unknown> = {}
      try {
        meta = JSON.parse(await fs.readFile(`${base}.json`, 'utf8'))
      } catch {
        // 글은 있는데 메타가 없다 — 글을 버리지 않는다
      }
      out.push({
        day: toDay(dir) as string,
        kind,
        html,
        model: String(meta.model ?? ''),
        numbersOk: Number(meta.numbers_ok ?? 0),
        numbersTotal: Number(meta.numbers_total ?? 0),
        gate: Array.isArray(meta.gate) ? (meta.gate as string[]) : [],
        refs: Array.isArray(meta.refs)
          ? (meta.refs as { title: string; url: string }[])
          : [],
      })
    }
  }
  return out
}

/* ── 장전 판이 읽는 칸별 글 ──────────────────────────────────────────────────── */

import type { MorningView } from './ficcArchiveTypes'

/** `YYYY-MM-DD` 만 폴더 이름이 된다 — 아닌 것은 `null`.
 *
 * ★★★ **바깥에서 온 글자가 경로가 된다.** `today/home?d=…` 의 값이 그대로 여기까지 온다
 *   (보안 검토 2026-11-18). 자를 안 두면 `?d=../../..` 가 `path.join` 에서 풀려 리포 밖의
 *   `view.json` 을 읽는다. 열쇠는 **글자 모양**이지 경로 비교가 아니다 — `toDay` 가 쓰는
 *   `^\d{8}$` 와 **같은 자**다(한 자리에서 같은 규칙). */
export const toDir = (iso: string): string | null => {
  const dir = iso.replace(/-/g, '')
  return /^\d{8}$/.test(dir) ? dir : null
}

const strArr = (x: unknown): string[] =>
  Array.isArray(x) ? x.map((v) => String(v).trim()).filter(Boolean) : []
const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')

/**
 * 그날의 `view.json` — **치환이 끝난 칸별 글**. 없으면 `null`.
 *
 * ⚠ **지어내지 않는다.** 파일이 없거나 깨졌으면 `null` 이고, 화면은 그 칸을 통째로
 *   뺀다(결정 11). 빈 문자열로 채워 「글이 있는데 비었다」처럼 보이게 하지 않는다.
 * ⚠ 날짜를 **받는다** — 「오늘」이 아니다. 장이 열리기 전 새벽에 보면 오늘 폴더가
 *   아직 없고, 그때 어제 것을 보여줄지는 **부르는 쪽**이 정한다.
 */
export async function readMorningView(iso: string): Promise<MorningView | null> {
  const dir = toDir(iso)
  if (dir === null) return null
  const p = path.join(BRIEF_ROOT, dir, 'view.json')
  let raw: string
  try {
    raw = await fs.readFile(p, 'utf8')
  } catch {
    return null
  }
  let j: Record<string, unknown>
  try {
    j = JSON.parse(raw) as Record<string, unknown>
  } catch {
    /* 깨진 파일은 **없는 것과 같다** — 반쯤 읽어 반쯤 그리지 않는다. */
    return null
  }
  const obj = (j.obj ?? {}) as Record<string, unknown>
  const pitch = (obj.pitch ?? {}) as Record<string, unknown>
  const gate = (j.gate ?? {}) as Record<string, unknown>
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
  return {
    day: str(j.day) || iso,
    /*  ★★★ **머리글은 `obj` 안에 있다** — 이 줄이 `j.headline`(윗단)을 읽어서 **늘 빈
        글자**였고, 두 화면이 조용히 `premarketLine` 으로 떨어져 있었다(실측 2026-11-18:
        `view.json` 다섯 장 중 넷에 `obj.headline` 이 있다). 다른 칸은 전부 `obj` 를 읽는데
        이 한 줄만 윗단을 읽고 있었다. 윗단도 같이 본다 — 옛 파일이 거기 둘 수도 있다. */
    headline: str(obj.headline) || str(j.headline),
    keyNumbers: strArr(j.key_numbers),
    top4: strArr(obj.top4),
    krYesterday: str(obj.kr_yesterday),
    summary: str(obj.summary),
    macro: strArr(obj.macro),
    fixedIncome: strArr(obj.fixed_income),
    fx: strArr(obj.fx),
    commodity: strArr(obj.commodity),
    equity: strArr(obj.equity),
    /*  슬리브 — **없는 날이 있다**(2026-11-23 이전 아홉 장). 없으면 `null` 이고
        화면이 「이전 형식」으로 그린다. 빈 슬리브로 꾸미면 「뷰 없음 다섯」과 구별이 안 된다. */
    sleeves: (() => {
      const raw = j.sleeves
      if (raw == null || typeof raw !== 'object') return null
      const out: Record<string, {
        call: string; instrument: string; key: string; keyText: string | null; why: string
      }> = {}
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const o = (v ?? {}) as Record<string, unknown>
        out[k] = {
          call: str(o.call), instrument: str(o.instrument), key: str(o.key),
          keyText: typeof o.keyText === 'string' && o.keyText.trim() ? o.keyText.trim() : null,
          why: str(o.why),
        }
      }
      return Object.keys(out).length > 0 ? out : null
    })(),
    sleeveGate: strArr(j.sleeveGate),
    pitch: {
      trade: str(pitch.trade),
      thesis: str(pitch.thesis),
      rationale: strArr(pitch.rationale),
      invalidation: str(pitch.invalidation),
    },
    gate: {
      numbersOk: num(gate.numbers_ok),
      numbersTotal: num(gate.numbers_total),
      flagged: num(gate.flagged) ?? 0,
    },
    //   그날 글이 읽은 기사 — 머리(매체 · 시각) · 제목 · 링크. 없으면 빈 배열이다.
    refs: Array.isArray(j.refs)
      ? (j.refs as Record<string, unknown>[]).map((r) => ({
          head: str(r.head),
          title: str(r.title),
          url: str(r.url),
        }))
      : [],
  }
}

/**
 * 가장 최근 `view.json` — 오늘 것이 없으면 **거슬러 찾는다**(최대 `back` 일).
 * 찾은 날을 `day` 에 담아 돌려주므로 **화면이 언제 것인지 적을 수 있다.**
 * ★ 주말·휴일 아침에 「빈 화면」이 뜨는 것을 막는 자리다 — 어제 글은 어제 글이라고
 *   적으면 거짓이 아니다. 날짜를 숨기고 보여주는 것이 거짓이다.
 */
export async function readLatestMorningView(
  todayIso: string,
  back = 5,
): Promise<MorningView | null> {
  const d = new Date(`${todayIso}T00:00:00Z`)
  for (let i = 0; i <= back; i++) {
    const iso = new Date(d.getTime() - i * 86_400_000).toISOString().slice(0, 10)
    const v = await readMorningView(iso)
    if (v) return v
  }
  return null
}
