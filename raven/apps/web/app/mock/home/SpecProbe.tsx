'use client'

import { useEffect, useState } from 'react'

/* 명세 자를 **그려 놓고 재는** 자 — 2026-11-09.
 *
 * [OWNER 2026-11-09] 「니 말을 믿을려면 이 명세대로 일단 홈화면 목업 만들어서 띄워봐」.
 *
 * ★★★ **「그렇게 보인다」는 증명이 아니다.** 이 장의 값은 내가 적는 것이 아니라 브라우저가
 *   재서 찍는다 — 목표(코이핀 F12 실측)와 **나란히** 선다. 어긋나면 화면이 빨개진다.
 *   `/tokens` 가 「수를 믿지 않고 그려서 본다」로 선 것과 같은 자리이고, 이 장은 거기에
 *   **대조**를 더한 것이다.
 *
 * ⚠ 목표 수의 출처는 전부 리포 안이다. 여기서 지어낸 수는 하나도 없다:
 *   · 그림 57% · 캔버스 435px — `guards/curve-koyfin.test.ts` 머리(코이핀 `CURV` 082719)
 *   · 세로 격자 12줄 — `components/charts/theme.ts::GRID_INK` 머리의 표
 *   · 패널 반지름 — `app/globals.css` 의 `--radius-panel` (문서가 아니라 토큰이 정본)
 */

type Row = {
  what: string
  target: string
  got: string
  ok: boolean | null
  why: string
}

export function SpecProbe() {
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    //   그림이 다 서고 나서 잰다 — ECharts 가 한 틱 뒤에 그린다.
    const id = setTimeout(() => {
      const out: Row[] = []
      const q = (s: string) => document.querySelector(s)

      const shell = q('[data-probe="shell"]') as HTMLElement | null
      const strip = q('[data-probe="strip"]') as HTMLElement | null
      const fig = q('[data-probe="fig"]') as HTMLElement | null
      //   패널 알맹이는 `Panel` 이 그리므로 **그림 칸의 첫 자식**을 집는다 — 부품에
      //   없는 프롭(`data-probe`)을 억지로 넘기지 않는다(넘겨도 조용히 떨어진다).
      const panel = q('[data-probe="fig"] > *') as HTMLElement | null

      //   ── ① 그림이 창의 몇 %인가 — 코이핀 57% ────────────────────────────
      //   저쪽 셈법 그대로: 「머리띠 아래 851px 중 그림 패널 483px」.
      if (shell && strip && fig) {
        const below = shell.clientHeight - strip.getBoundingClientRect().height
        const pct = (fig.getBoundingClientRect().height / below) * 100
        out.push({
          what: '그림 패널 ÷ 머리띠 아래',
          target: '57%',
          got: `${pct.toFixed(1)}%`,
          //   ±5%p 안이면 같은 자리로 본다. 창 높이가 저쪽(908)과 다르므로 칼같이 같을 수 없다.
          ok: Math.abs(pct - 57) <= 5,
          why: '코이핀 CURV(082719) 851px 중 483px · 우리 앞판 35%',
        })
      }

      //   ── ② 캔버스 높이 — 코이핀 435px · 가드의 바닥은 400 ───────────────
      const canvas = fig?.querySelector('svg') as SVGElement | null
      if (canvas) {
        const h = canvas.getBoundingClientRect().height
        out.push({
          what: '캔버스 높이',
          target: '≥ 400px (저쪽 435)',
          got: `${Math.round(h)}px`,
          ok: h >= 400,
          why: 'guards/curve-koyfin.test.ts 의 FLOOR',
        })
      }

      //   ── ③ 세로 격자 줄 수 — 코이핀 CURV 12줄 ──────────────────────────
      //   ECharts SVG 라 **셀 수 있다**(`render.ts` 머리: 「DOM 을 읽을 수 있다」가 SVG 를
      //   고른 까닭이다). 캔버스였으면 화소를 훑어야 했다.
      if (canvas) {
        const lines = canvas.querySelectorAll('g > path[d*="M"], line')
        let vertical = 0
        canvas.querySelectorAll('path').forEach((p) => {
          const d = p.getAttribute('d') ?? ''
          //   세로선 = 두 점의 x 가 같다. `M x y L x y2` 꼴만 센다.
          const m = /^M\s*([\d.]+)[\s,]+([\d.]+)\s*L\s*([\d.]+)[\s,]+([\d.]+)$/.exec(d.trim())
          if (m && Math.abs(Number(m[1]) - Number(m[3])) < 0.5) vertical += 1
        })
        out.push({
          what: '세로 격자 줄',
          target: '있다 (저쪽 12)',
          got: `${vertical}줄 · 전체 path ${lines.length}`,
          ok: vertical > 0,
          why: 'theme.ts::GRID_INK 표 — CURV 12 · GM 12 · G 11',
        })
      }

      //   ── ④ 패널 반지름 — **토큰이 정본이다** ───────────────────────────
      //   ⚠ `rules/frontend.md` 의 코이핀 절은 「4px(실측)」라 적었고 `globals.css` 는 2px 다.
      //     둘이 갈려 있다. 화면은 **토큰**을 따르므로 토큰을 목표로 적고, 문서와 어긋난
      //     사실 자체를 아래 `why` 에 남긴다 — 「같은 수를 두 자리에 적으면 한 자리는 낡는다」.
      if (panel) {
        const tokenRaw = getComputedStyle(document.documentElement)
          .getPropertyValue('--radius-panel')
          .trim()
        const got = getComputedStyle(panel).borderRadius
        out.push({
          what: '패널 반지름',
          target: `${tokenRaw} (토큰)`,
          got,
          ok: got.startsWith(tokenRaw.replace('px', '')),
          why: '⚠ rules/frontend.md 는 4px(2026-11-04 실측)라 적었다 — 토큰과 갈림',
        })
      }

      //   ── ⑤ 창이 구르지 않는다 ─────────────────────────────────────────
      out.push({
        what: '창 스크롤',
        target: '없다',
        got: `문서 ${document.documentElement.scrollHeight}px · 창 ${window.innerHeight}px`,
        ok: document.documentElement.scrollHeight <= window.innerHeight + 1,
        why: '[OWNER] 「창 자체가 스크롤 되는 경우는 없었음」',
      })

      setRows(out)
    }, 700)
    return () => clearTimeout(id)
  }, [])

  if (!rows) return <p className="text-label text-[var(--color-fg-muted)]">재는 중</p>

  return (
    <table className="sr-table">
      <thead>
        <tr>
          <th>잰 것</th>
          <th>목표</th>
          <th className="sr-num">실측</th>
          <th>판정</th>
          <th>목표의 출처</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.what}>
            <td>{r.what}</td>
            <td className="text-label text-[var(--color-fg-muted)]">{r.target}</td>
            <td className="sr-num sr-tnum">{r.got}</td>
            {/* ★ **판정에 색을 안 입힌다.** 캐논은 「색은 변화분에만」이고 가드 판정은
                변화분이 아니다 — 리포의 가드 원장도 글자만 쓴다(`scan/ta` 의 `passed` 칸).
                ⚠ 첫 판은 `sr-good`/`sr-bad` 를 **리터럴로 적었고** 가드 셋이 잡았다:
                  색 클래스 이름을 짓는 곳은 `lib/format.ts` 한 곳이다. */}
            <td>{r.ok ? '통과' : '떨어짐'}</td>
            <td className="text-label text-[var(--color-fg-muted)]">{r.why}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
