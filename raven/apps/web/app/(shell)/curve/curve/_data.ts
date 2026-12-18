import fs from 'node:fs'
import path from 'node:path'
import type { CurveHist } from '@/lib/curve'

/* 커브 화면의 **자료 창구** — 서버에서만 돈다.
 *
 * 왜 `lib/curve.ts` 가 아니라 여기인가: 쌍 행렬(`Spreads.tsx`)과 테너 고르개(`../_parts.tsx`)가
 * 클라이언트 컴포넌트라 `lib/curve.ts` 를 브라우저에서도 import 한다. 그 파일에 `node:fs` 가
 * 들어 있으면 번들이 터진다. ⇒ **셈은 `lib/curve.ts`**(순수) · **읽기는 이 파일**(서버).
 * `app/(shell)/scan/_data.ts` 가 같은 갈림이고 그 파일 머리에 같은 까닭이 적혀 있다.
 */

export const CURVE_HIST_SOURCE = 'public/data/curve_hist.json (scripts/dump_curve_hist.py)'

export function readCurveHist(): CurveHist | null {
  const file = path.join(process.env.ARGUS_WEB_DIR ?? process.cwd(), 'public', 'data', 'curve_hist.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as CurveHist
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다 —
       덤프를 안 돌렸는지 경로가 틀렸는지는 여기서 알 수 없다. */
    return null
  }
}
