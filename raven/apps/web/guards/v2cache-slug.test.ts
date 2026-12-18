import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { slug } from '@/lib/v2cache'

/* `:8200` 떠 둔 것의 **이름이 두 언어에서 같은가** — 레인 SPEED, 2026-12-02.
 *
 * ★★★ **왜 가드가 필요한가.** `lib/v2cache.ts::slug`(TS, 읽는 쪽)와
 *   `scripts/dump_v2_cache.py::slug`(파이썬, 쓰는 쪽)가 **같은 식**이어야 한다.
 *   한쪽만 고치면 읽는 쪽이 파일을 못 찾고 **살아 있는 `:8200`** 으로 떨어진다 ⇒
 *   값은 그대로이고 **느려지기만 한다.** 그건 이 리포가 이름을 붙여 둔 과(科)다:
 *   **아무것도 실패하지 않는 고장.** tsc 도 lint 도 화면도 전부 초록인 채 TTFB 가
 *   2,038 ms 로 돌아가고, 다음 사람은 「성능 작업이 원래 안 됐었나」로 읽는다.
 * ⇒ 그래서 **수를 두 자리에 적지 않는다**: 파이썬이 제가 쓴 파일 이름을
 *   `_index.json` 의 `file` 에 적고, 이 가드가 TS 의 `slug()` 로 **다시 계산해 맞춘다**.
 *   둘이 갈리는 날 이 자가 빨개진다.
 *
 * ⚠ 덤프가 없으면 **건너뛰지 않는다** — 이 리포의 규율이다(`candle-order.test.ts`:
 *   「덤프를 안 돌린 것은 「검사할 것이 없다」가 아니라 결함이다」). 세우는 명령은
 *   `python apps/web/scripts/dump_v2_cache.py --write` 하나다.
 */

const WEB = path.resolve(__dirname, '..')
const INDEX = path.join(WEB, 'public', 'data', 'v2_cache', '_index.json')

type Index = {
  n: number
  nFailed: number
  paths: { path: string; file: string; ms: number; bytes: number }[]
  failed: { path: string; err: string }[]
}

function index(): Index {
  expect(
    fs.existsSync(INDEX),
    '떠 둔 것이 없다: public/data/v2_cache/_index.json — '
      + 'python apps/web/scripts/dump_v2_cache.py --write',
  ).toBe(true)
  return JSON.parse(fs.readFileSync(INDEX, 'utf8')) as Index
}

describe('v2 떠 둔 것 — 이름', () => {
  it('slug 가 질의 글자를 **파일 이름으로 바꾼다** (TS 쪽을 못 박는다)', () => {
    //   한 줄에 한 가지만 바뀌게 골랐다 — 틀리면 어느 글자가 샜는지 바로 보인다.
    expect(slug('mr/board')).toBe('mr_board.json')
    expect(slug('rv/analysis')).toBe('rv_analysis.json')
    expect(slug('rv/analysis?h=3')).toBe('rv_analysis_h_3.json')
    expect(slug('lab/creditdts')).toBe('lab_creditdts.json')
    //   `.` 과 `-` 는 **남는다**(테너 `1.5Y` · 계열 `IRC-1Y-2Y`).
    expect(slug('rv/history?sector=BD&tenor=1.5Y&window=52w'))
      .toBe('rv_history_sector_BD_tenor_1.5Y_window_52w.json')
    expect(slug('mr/history/IRC-1Y-2Y?window=20&k=2.0'))
      .toBe('mr_history_IRC-1Y-2Y_window_20_k_2.0.json')
  })

  it('파이썬이 쓴 이름과 TS 가 센 이름이 **줄마다 같다**', () => {
    const idx = index()
    const bad = idx.paths.filter((r) => slug(r.path) !== r.file)
    expect(
      bad.map((r) => `${r.path}: 파이썬 ${r.file} ≠ TS ${slug(r.path)}`),
      '두 언어의 slug 가 갈렸다 — 읽는 쪽이 파일을 못 찾아 **느려지기만** 한다',
    ).toEqual([])
    expect(bad.length).toBe(0)
  })

  it('떠 둔 파일이 **실제로 디스크에 있다**', () => {
    const idx = index()
    const missing = idx.paths.filter(
      (r) => !fs.existsSync(path.join(path.dirname(INDEX), r.file)),
    )
    expect(missing.map((r) => r.file), '색인에 적힌 파일이 없다').toEqual([])
  })

  it('세 화면이 기다리던 경로가 **빠짐없이** 떠 있다', () => {
    const idx = index()
    const have = new Set(idx.paths.map((r) => r.path))
    //   ★ 이 넷은 화면이 **반드시** 부르는 것이다(`scan/rv` 둘 · `curve/credit` 하나 ·
    //     `scan/mr` 하나). 하나라도 없으면 그 화면이 조용히 옛 속도로 돌아간다.
    for (const p of ['rv/analysis', 'rv/analysis?h=3', 'lab/creditdts', 'mr/board']) {
      expect(have.has(p), `${p} 가 안 떠 있다 — 그 화면이 :8200 을 다시 기다린다`).toBe(true)
    }
    //   ★ 격자 쪽은 **수를 못 박지 않는다**(섹터·테너·보드 줄은 저쪽이 정한다) —
    //     「한 묶음이 통째로 빠졌나」만 본다. `:8200` 이 덤프 중에 죽으면 여기가 빈다.
    const rvHist = idx.paths.filter((r) => r.path.startsWith('rv/history?')).length
    const mrHist = idx.paths.filter((r) => r.path.startsWith('mr/history/')).length
    expect(rvHist, 'rv/history 격자가 통째로 안 떴다').toBeGreaterThan(40)
    expect(mrHist, 'mr/history 25벌이 통째로 안 떴다').toBeGreaterThan(15)
  })

  /* ★★★ **이 시험이 이 파일에서 가장 센 것이다 — 앞의 넷이 놓친 결함을 잡는다.**
   *
   * 실측 2026-12-02: 첫 판의 가드는 **파이썬이 적은 `path` ↔ 파이썬이 적은 `file`** 만
   *   맞췄다. 둘은 같은 자가 같은 식으로 지은 것이라 **언제나 맞는다** — 즉 그 시험은
   *   「파이썬이 제 말과 일치하나」를 물었고, 정작 물어야 할 것은 **「부르는 쪽이 짓는
   *   글자로 그 파일이 있나」**였다.
   *   그 틈으로 결함이 그대로 지나갔다: `:8200` 의 `params.k` 는 JSON 실수 `2.0` 이고
   *   파이썬 `str(2.0)` 은 **`'2.0'`** 인데 `mrHistory` 의 `String(2.0)` 은 **`'2'`** 다 ⇒
   *   **이력 25벌을 하나도 못 찾았다.** 가드 5/5 초록 · tsc 0 · lint 0 · 화면의 수는 정상
   *   (살아 있는 `:8200` 으로 떨어지므로) · `scan/mr` 만 **조용히 안 빨라졌다**.
   *   잡은 것은 가드가 아니라 **after 측정의 TTFB**(511 → 679·838)였다.
   * ⇒ 그래서 여기서는 **부르는 쪽과 같은 도구로** 질의를 짓는다 — `URLSearchParams` 와
   *   `String()`. 파이썬이 수를 한 글자라도 다르게 적으면 이 자가 빨개진다.
   * ⚠ 질의를 짓는 식을 **여기 베껴 적는 것이 이 시험의 값**이다. 부르는 쪽에서 import
   *   하면 둘이 같은 함수를 쓰므로 **갈림을 원리상 못 본다**(그게 방금 밟은 그 덫이다).
   *   부르는 쪽의 식이 바뀌면 이 줄도 같이 바뀌어야 하고, 그 사실을 아래 머리말에 적는다.
   */
  it('★ **부르는 쪽이 짓는 질의**로 파일이 있다 — 수의 글자까지', () => {
    const idx = index()
    const dir = path.dirname(INDEX)
    const read = <T,>(p: string): T =>
      (JSON.parse(fs.readFileSync(path.join(dir, slug(p)), 'utf8')) as { payload: T }).payload

    //   ── `mr/history` — `app/(shell)/scan/_data.ts::mrHistory(id, window, k)` 의 식
    const board = read<{
      params: { window: number; k: number }
      rows: { id: string }[]
    }>('mr/board')
    const missingMr: string[] = []
    for (const row of board.rows) {
      const q = new URLSearchParams()
      q.set('window', String(board.params.window))
      q.set('k', String(board.params.k))
      const p = `mr/history/${row.id}?${q.toString()}`
      if (!fs.existsSync(path.join(dir, slug(p)))) missingMr.push(p)
    }
    expect(
      missingMr,
      `mr/history 를 부르는 쪽 글자로 못 찾는다(${board.rows.length}벌 중 ${missingMr.length}) `
        + '— 파이썬이 수를 다르게 적었다. `scan/mr` 이 조용히 :8200 을 다시 기다린다',
    ).toEqual([])

    //   ── `rv/history` — `scan/rv/page.tsx` 가 `rvHistory(sector, tenor, '52w')` 로 부른다
    const rv = read<{
      heat: { tenors: string[]; sectors: { id: string }[] }
    }>('rv/analysis')
    const missingRv: string[] = []
    for (const s of rv.heat.sectors) {
      for (const t of rv.heat.tenors) {
        const q = new URLSearchParams({ sector: s.id, tenor: t, window: '52w' })
        const p = `rv/history?${q.toString()}`
        if (!fs.existsSync(path.join(dir, slug(p)))) missingRv.push(p)
      }
    }
    expect(
      missingRv,
      `rv/history 를 부르는 쪽 글자로 못 찾는다(${missingRv.length}칸)`,
    ).toEqual([])

    //   ★ 세어서 적는다 — 「0 개를 다 찾았다」가 초록이 되지 않게.
    expect(board.rows.length, 'mr 보드 줄이 없다').toBeGreaterThan(15)
    expect(rv.heat.sectors.length * rv.heat.tenors.length, 'rv 격자가 없다').toBeGreaterThan(40)
    expect(idx.n).toBeGreaterThanOrEqual(board.rows.length + 4)
  })

  it('못 뜬 경로를 **0 으로 메우지 않는다** — 적어 두고 비운다', () => {
    const idx = index()
    //   못 뜬 것이 있어도 **파일을 안 쓴다**(읽는 쪽이 살아 있는 :8200 으로 떨어진다).
    //   그 사실이 색인에 남아 있어야 사람이 알아본다.
    for (const f of idx.failed) {
      expect(f.err, '못 뜬 줄에 까닭이 없다').toBeTruthy()
      expect(
        fs.existsSync(path.join(path.dirname(INDEX), slug(f.path))),
        `${f.path} 는 못 떴는데 파일이 있다 — 반쪽 봉투가 남았다`,
      ).toBe(false)
    }
    expect(idx.nFailed).toBe(idx.failed.length)
  })
})
