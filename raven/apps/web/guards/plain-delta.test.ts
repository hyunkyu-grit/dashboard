import { describe, expect, it } from 'vitest'
import { lines, sources } from './_source'

/**
 * **목록형 표의 변화 칸에는 바탕이 없다.** 틴트는 «행렬»의 것이고, 켜는 자리는 원장에 적는다.
 *
 * ── 왜 생겼나 ────────────────────────────────────────────────────────────────
 * 2026-11-04 실측(`scratchpad/count_crude.py`): 39화면에 **틴트 알약 1,440개**.
 * `quotes/feed` 143 · `curve/curve` 126 · `curve/change` 114 · `macro/dash` 102.
 * 한 화면에 알약이 백 개 넘게 서면 **틴트가 아무것도 강조하지 않는다** — 전부 강조한 것은
 * 강조가 아니다.
 *
 * 코이핀 12장(`C:\Users\<user>\Desktop\koyfin\`, 오너 제공)을 재니 저쪽은 자리를 셋으로 가른다:
 *   · 목록형 표 — **민무늬.** `082311` U.S. Equity Markets 의 `+190.44`/`-197.26`
 *   · 행렬      — **농도 틴트.** `082621` Global Yield Matrix · `082311` US Equity Factors
 *   · 순위 알약 — **틴트 알약.** `082700` Performance Rankings (우리 `charts/RankPills`)
 *
 * ── 이 가드가 재는 것과 못 재는 것 ────────────────────────────────────────────
 *   잰다 — `DeltaCell` 이 **기본값에서 어떤 클래스를 내는가**(함수를 불러서 본다. 글자가
 *          아니라 결과다 — 주석에 `sr-good-tint` 라 적어 둬도 안 걸린다).
 *   잰다 — 틴트를 **켠 자리의 목록**. 원장 밖에서 켜면 빨개진다.
 *   ⛔ **못 잰다 — `apps/web-astryx` 는 아예 안 본다.** 이 자는 옛 앱의 `DeltaCell` 만
 *     들여다본다. 제품이 2026-11-25 에 `web-astryx` 로 옮겨졌으므로 **이 원장이 지키는
 *     범위 밖에서 틴트가 설 수 있다** — 그리고 2026-11-30 에 실제로 섰다:
 *     [OWNER 2026-11-30] 「no coloured text」 + 「favourable = green」 + [OWNER 2026-11-23]
 *     「이 탭은 화살표 없음」 셋을 다 지키면 CALENDAR 의 변화 칸에 남는 전달자가
 *     **바탕뿐**이다 ⇒ `app/(shell)/cal/_Tone.tsx` 가 `TONE_TINT` 로 칠했다.
 *     ⛔ **그 글은 2026-12-02 에 죽었다 — 기록으로만 남긴다.** [OWNER 2026-12-01 09:27]
 *       이 「no coloured text」를 뒤집었고(`docs/OWNER_RULES.md` §2.1), CALENDAR 만 하루
 *       넘게 옛 규칙에 남아 있었다(실측 2026-12-02: 세 탭의 **물든 글자 0**).
 *       [OWNER 2026-12-02 1.1] 「§2.1 wins … tint stays only for heatmap cells」
 *       ⇒ `_Tone.tsx` 는 이제 **글자색**(`toneColor`)이고 **바탕을 안 칠한다**.
 *       그 71칸은 **0 이 됐다** — 이 원장 밖의 틴트는 `fx/_MonthlyChange.tsx` 의
 *       열지도 보기(`mode === 'heat'`) 하나다. 지키는 자: `check_cal_tabs.py` 의 ②.
 *   못 잰다 — 켠 자리가 **정말 행렬인가.** 「행 축과 열 축이 둘 다 자료인가」는 기계가
 *            모른다. 그래서 원장에 **왜 행렬인지를 글자로** 적게 한다 — 적는 순간 사람이
 *            한 번 생각하고, 안 적힌 자리는 생각한 적이 없는 자리다(`delta-good` 과 같은 수).
 */

/* ★ 렌더러를 안 쓴다 — 이 리포의 vitest 는 `environment: 'node'` 이고 jsdom 이 없다.
 * `DeltaCell` 은 훅이 없는 순수 함수라 **그냥 부르면** React 원소가 나오고, 그 `className` 이
 * 바로 화면에 나가는 글자다. 소스 정규식보다 세다: 주석·import 줄에 이름이 남아 있어도
 * 안 속는다(`direction-color` 가 그 함정에 한 번 빠졌다). */
type El = { props: { className?: string; children?: unknown } }

async function render(args: Record<string, unknown>): Promise<El> {
  const { DeltaCell } = (await import('../components/DeltaCell')) as {
    DeltaCell: (p: never) => El
  }
  return DeltaCell(args as never)
}

/**
 * **틴트를 켠 자리의 원장.** 새로 켜려면 여기 한 줄을 더해야 한다 — 그게 이 가드의 전부다.
 *
 * ⚠ 「행렬이다」로는 모자라고 **어느 축 × 어느 축인지**를 적는다. 모양만 격자이고 축이 하나면
 *   그건 목록을 눕힌 것이지 행렬이 아니다.
 */
const TINT_LEDGER: Record<string, string> = {
  /* 2026-11-09 — 이 행렬이 `macro/global` 에서 `macro/moves` 로 **옮겼다**(창 스크롤 레인:
     여덟 패널짜리 `macro/global` 이 네 화면으로 갈렸다). 축은 그대로다. */
  'app/(shell)/macro/moves/page.tsx': '나라(행) × 테너(열) 전일 대비 — 코이핀 gyld 행렬 자리',
}

/** 켜는 모양 — `tint` · `tint={true}` · 열 정의의 `tint: true`. `tint={false}` 는 끈 것이다.
 *
 * ★★★ **꼭지 이름이 둘이다.** `DeltaCell` 은 `tint`, 새 부품 `prim/Tint` 는
 *   `where='matrix'|'pill'` 이다(자리가 자격을 정하므로 이름이 그렇게 섰다).
 *   ⇒ 둘을 **같이** 센다. 2026-11-05 에 부품을 지으며 이 자를 안 넓혔다면 원장은
 *     **새 부품으로 켠 틴트를 한 건도 못 봤을 것**이고, 그게 이 리포에서 되풀이되는
 *     「규칙은 맞는데 가드가 그 자리를 안 본다」다 — 세 번 났고 한 번은 몇 달 조용했다.
 */
const TINT_ON =
  /\btint(?:\s*=\s*\{\s*true\s*\}|\s*:\s*true|(?=[\s/>]))|\bwhere\s*=\s*\{?['"](?:matrix|pill)['"]/

describe('목록형 표는 민무늬 · 행렬만 틴트', () => {
  it('기본값은 **바탕이 없다** — 색·글리프·무부호는 그대로', async () => {
    const el = await render({ delta: -2.4, good: 'down' })
    const cls = el.props.className ?? ''
    expect(cls, `기본 변화 칸에 틴트가 깔렸다: ${cls}`).not.toMatch(/-tint\b/)
    /* 뺀 것이 틴트«뿐»인지 같이 단언한다. 셋 중 하나라도 같이 사라지면 그건 다른 고장이다. */
    expect(cls, '좋/나쁨 잉크가 사라졌다').toMatch(/\bsr-good\b/)
    expect(JSON.stringify(el.props.children), '부호가 사라졌다').toContain('-2.4')
    expect(JSON.stringify(el.props.children), '화살표 글리프는 C3 가 금지한다').not.toMatch(/[↗↘]/)
  })

  it('`tint` 를 켜면 바탕이 깔리고 칸을 가장자리까지 채운다', async () => {
    const el = await render({ delta: -2.4, good: 'down', tint: true })
    const cls = el.props.className ?? ''
    expect(cls, `틴트를 켰는데 바탕이 없다: ${cls}`).toMatch(/\bsr-good-tint\b/)
    /* 알약이 아니라 **칸**이다 — `.sr-table td` 의 좌우 여백 8px 을 음수 마진으로 되먹는다.
       이게 없으면 코이핀 행렬이 아니라 우리가 지우려던 알약 모양 그대로다. */
    expect(cls, '칸을 가장자리까지 안 채운다 (-mx-2 px-2 가 없다)').toMatch(/-mx-2/)
    expect(cls, '칸을 가장자리까지 안 채운다 (block 이 아니다)').toMatch(/\bblock\b/)
  })

  it('좋/나쁨이 없는 양은 켜도 바탕이 없다 — 없는 판단을 농도로 지어내지 않는다', async () => {
    const el = await render({ delta: -2.4, good: 'none', tint: true })
    expect(el.props.className ?? '').not.toMatch(/-tint\b/)
  })

  it('틴트를 켠 자리는 원장에 적힌 곳뿐이다', () => {
    const hits: string[] = []
    for (const s of sources(['.ts', '.tsx'])) {
      if (s.rel.startsWith('guards/') || s.rel === 'components/DeltaCell.tsx') continue
      if (s.rel === 'components/DataTable.tsx') continue // 꼭지를 **전달**하는 자리이지 켜는 자리가 아니다
      //   `prim/Tint.tsx` 는 꼭지를 **짓는** 자리다. 기본값이 `list`(안 칠함)이고,
      //   켜는 것은 부르는 화면이다 — 그 화면이 원장에 적힌다.
      if (s.rel === 'components/prim/Tint.tsx') continue
      for (const { n, text } of lines(s)) {
        if (!TINT_ON.test(text)) continue
        if (TINT_LEDGER[s.rel]) continue
        hits.push(`${s.rel}:${n} — 원장에 없는 틴트. 행렬이면 TINT_LEDGER 에 축을 적어라`)
      }
    }
    expect(hits, hits.join('\n')).toEqual([])
  })

  it('원장이 낡지 않는다 — 적힌 자리에 실제로 켜져 있다', () => {
    /* ★ 반대 방향도 센다. 원장만 남고 코드에서 꺼지면 다음 사람이 「여긴 켜져 있다」고 믿는다.
     * 「0 위반으로 영영 초록」을 막는 자리이기도 하다 — 셀 대상이 사라지면 빨개진다. */
    const srcs = sources(['.ts', '.tsx'])
    for (const rel of Object.keys(TINT_LEDGER)) {
      const s = srcs.find((x) => x.rel === rel)
      expect(s, `원장의 파일이 없다: ${rel}`).toBeDefined()
      expect(TINT_ON.test(s?.code ?? ''), `원장에 적힌 ${rel} 에 틴트가 안 켜져 있다`).toBe(true)
    }
  })

  it('꼬리(단위)를 짓는 곳은 한 곳뿐이다', () => {
    /* `DeltaCell::Unit` 으로 올렸다. 화면이나 표 부품이 제 사삿 복사본을 다시 만들면 틴트 칸의
     * 꼬리와 목록 칸의 꼬리가 갈린다 — 이 리포에서 되풀이된 「같은 일을 두 자리에서 다르게」다.
     *
     * ★ **인자 이름을 안 본다.** 첫 판은 `function Unit({ unit` 만 집었는데, 같은 날
     *   `home/now/HomeTable.tsx` 가 `function Unit({ children` 로 한 벌을 더 짓고 있었고
     *   **가드를 그대로 지나갔다.** 이름이 아니라 **「한 벌 더 지었나」**를 센다. */
    const where = sources(['.tsx'])
      .filter((s) => /\bfunction Unit\s*\(/.test(s.code))
      .map((s) => s.rel)
    /*  ★ 한 곳이 **`components/prim/Unit.tsx` 로 옮겨졌다**(2026-11-05). 변화 셀이
        꼬리를 들고 있으면 새 부품 넷이 변화 셀을 import 해야 해서 방향이 거꾸로였고,
        무엇보다 그 판은 `data-unit` 을 **안 달아서** 8px 면제를 못 받았다
        (35화면 1,356건). `DeltaCell` 은 이제 재내보내기만 한다. */
    expect(where, where.join(' · ')).toEqual(['components/prim/Unit.tsx'])
  })
})
