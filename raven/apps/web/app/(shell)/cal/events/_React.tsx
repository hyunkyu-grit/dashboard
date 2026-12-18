'use client'

import { useState } from 'react'
import { PeriodToggle } from '@/components/curve/controls'
import type { ReactView } from '@/lib/data'
import { MISSING, signed } from '@/lib/format'

/* 목업 10 — 「지표 서프라이즈 → 다음 날 국고 3Y 반응」 박스플롯 + 반응 요약.
 * 회차마다: 상자 = 기대(베타×z) ± 잔차 25~75% · 수염 5~95% · 점 = 실제 반응 · 아래 막대 = 서프라이즈 z.
 * 셈은 `lib/calreact.ts`. 글자는 같은 비율로 커지는 SVG(`meet`)라 찌그러지지 않는다. */

export type ReactOption = { id: string; label: string; view: ReactView }

const W = 800
const H = 240
const PAD = { l: 48, r: 16, t: 12, b: 56 }

export function Reaction({ options }: { options: readonly ReactOption[] }) {
  const [id, setId] = useState<string>(options[0]?.id ?? '')
  const cur = options.find((o) => o.id === id) ?? options[0]
  if (!cur) return null
  const v = cur.view
  const pts = v.points
  const ys = pts.flatMap((p) => [
    p.expBp + (v.band?.q05 ?? 0),
    p.expBp + (v.band?.q95 ?? 0),
    ...(p.reactBp == null ? [] : [p.reactBp]),
  ])
  const lo = Math.min(0, ...ys)
  const hi = Math.max(0, ...ys)
  const span = hi - lo || 1
  const y = (bp: number) => PAD.t + ((hi - bp) / span) * (H - PAD.t - PAD.b)
  const slot = (W - PAD.l - PAD.r) / Math.max(1, pts.length)
  const x = (i: number) => PAD.l + slot * (i + 0.5)
  const zMax = Math.max(1, ...pts.map((p) => Math.abs(p.z)))
  const zH = 18
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <PeriodToggle label="지표" options={options.map((o) => ({ id: o.id, label: o.label }))} value={cur.id} onChange={setId} />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[3fr_1fr]">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="h-full w-full" role="img" aria-label={`${cur.label} 서프라이즈와 다음 날 국고 3Y 반응`}>
          {/* 0선 */}
          <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="var(--color-line-strong)" strokeDasharray="3 3" />
          {[hi, (hi + lo) / 2, lo].map((t) => (
            <text key={t} x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-fg-muted)" className="sr-tnum">
              {`${signed(t, 0)}bp`}
            </text>
          ))}
          {pts.map((p, i) => {
            const cx = x(i)
            const b = v.band
            const last = i === pts.length - 1
            return (
              <g key={p.date}>
                {last && <rect x={cx - slot / 2} y={PAD.t} width={slot} height={H - PAD.t - PAD.b} fill="var(--color-accent-wash)" />}
                {b && (
                  <>
                    <line x1={cx} x2={cx} y1={y(p.expBp + b.q05)} y2={y(p.expBp + b.q95)} stroke="var(--color-fg-muted)" />
                    <rect
                      x={cx - 10}
                      y={Math.min(y(p.expBp + b.q25), y(p.expBp + b.q75))}
                      width={20}
                      height={Math.abs(y(p.expBp + b.q25) - y(p.expBp + b.q75)) || 1}
                      fill="var(--color-surface-2)"
                      stroke="var(--color-line-strong)"
                    />
                    <line x1={cx - 10} x2={cx + 10} y1={y(p.expBp)} y2={y(p.expBp)} stroke="var(--color-fg-secondary)" />
                  </>
                )}
                {p.reactBp != null && <circle cx={cx} cy={y(p.reactBp)} r={4} fill="var(--color-accent)" />}
                {/* 서프라이즈 z 막대 — 바닥 띠 */}
                <rect
                  x={cx - 8}
                  y={H - PAD.b + 18 - (p.z > 0 ? (Math.abs(p.z) / zMax) * zH : 0)}
                  width={16}
                  height={(Math.abs(p.z) / zMax) * zH || 1}
                  fill={p.z >= 0 ? 'var(--sr-bad)' : 'var(--sr-good)'}
                  opacity={0.6}
                />
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-fg-muted)" className="sr-tnum">
                  {p.date.slice(2, 7)}
                </text>
              </g>
            )
          })}
          <text x={W - PAD.r} y={H - PAD.b + 30} textAnchor="end" fontSize="10" fill="var(--color-fg-muted)">
            막대 = 서프라이즈 z · 빨강 = 예상 상회
          </text>
        </svg>
        <table className="sr-table self-start">
          <colgroup>
            <col />
            <col style={{ width: '45%' }} />
          </colgroup>
          <tbody>
            <tr>
              <th scope="row">표본 수</th>
              <td className="sr-num">{v.n}</td>
            </tr>
            <tr>
              <th scope="row">베타 (bp/σ)</th>
              <td className="sr-num">{v.betaBpPerSigma == null ? MISSING : signed(v.betaBpPerSigma, 1)}</td>
            </tr>
            <tr>
              <th scope="row">이번 서프라이즈</th>
              <td className="sr-num">{pts.length ? `${signed(pts[pts.length - 1]?.z ?? 0, 2)}σ` : MISSING}</td>
            </tr>
            <tr>
              <th scope="row">기대 중앙</th>
              <td className="sr-num">{pts.length ? `${signed(pts[pts.length - 1]?.expBp ?? 0, 1)}bp` : MISSING}</td>
            </tr>
            <tr>
              <th scope="row">기대 25~75%</th>
              <td className="sr-num">
                {v.band && pts.length
                  ? `${signed((pts[pts.length - 1]?.expBp ?? 0) + v.band.q25, 1)} ~ ${signed((pts[pts.length - 1]?.expBp ?? 0) + v.band.q75, 1)}bp`
                  : MISSING}
              </td>
            </tr>
            <tr>
              <th scope="row">실제 반응</th>
              <td className="sr-num">{pts[pts.length - 1]?.reactBp == null ? '대기' : `${signed(pts[pts.length - 1]?.reactBp ?? 0, 1)}bp`}</td>
            </tr>
            <tr>
              <th scope="row">과거 적중 25~75%</th>
              <td className="sr-num">{`${v.hit.q50} / ${v.hit.of}`}</td>
            </tr>
            <tr>
              <th scope="row">과거 적중 5~95%</th>
              <td className="sr-num">{`${v.hit.q90} / ${v.hit.of}`}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
