import {redirect} from 'next/navigation'

/* 커브 › PCA 는 **커브 칸으로 들어갔다** [OWNER 2026-11-16] — 주소는 살려 두고 보낸다.
 * 옛 주소를 지우면 북마크·문서·`lib/ia.ts` 를 읽는 자들이 404 를 본다.
 * ⚠ `?v=decomp` 도 같은 자리로 간다 — 분해 표가 그 화면 안에 있다. */
export default function CurveFactorMoved() {
  redirect('/curve/curve')
}
