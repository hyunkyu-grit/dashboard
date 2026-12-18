import {AspectRatio} from '@astryxdesign/core/AspectRatio'
import type {CSSProperties} from 'react'

/* 그림 자리 — **`course-detail`·`library` 템플릿의 자리표 그대로**.
 *
 * ★★★ 우리에겐 사진이 **한 장도 없다**(실측 2026-11-18): `view.json` 에 image/photo/thumb
 *   열쇠가 0 · 옛 HTML 아홉 장에 `<img>` 가 0 · 받아 오는 코드도 **없다**. 템플릿의 포스터도
 *   사진이 아니라 **회색 자리표 SVG** 하나다 — 그래서 「그림을 되살린다」는 곧 이 자리표를
 *   세운다는 뜻이다. 남의 사진을 끌어오거나 바깥으로 링크 걸지 않는다 [OWNER 2026-11-18].
 *
 * ⚠ 날 `<img>` 와 인라인 `style` 은 **템플릿이 스스로 적어 둔 예외**다 — Astryx 에 그림
 *   부품이 없다(#2582). 그 두 줄 말고는 공식 부품(`AspectRatio`)을 쓴다.
 */
const fill: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  borderRadius: 'var(--radius-container)',
}

/** 템플릿의 자리표 그림. 바뀌지 않는 한 자다. */
export const PLACEHOLDER_16X9 =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20400%20300%22%20preserveAspectRatio%3D%22xMidYMid%20slice%22%3E%3Crect%20width%3D%22400%22%20height%3D%22300%22%20fill%3D%22%23808080%22%20fill-opacity%3D%220.12%22%2F%3E%3Cg%20transform%3D%22translate%28200%20150%29%22%20fill%3D%22none%22%20stroke%3D%22%23808080%22%20stroke-opacity%3D%220.55%22%20stroke-width%3D%225%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%22-44%22%20y%3D%22-44%22%20width%3D%2288%22%20height%3D%2288%22%20rx%3D%2216%22%2F%3E%3Ccircle%20cx%3D%2218%22%20cy%3D%22-18%22%20r%3D%222.5%22%20fill%3D%22%23808080%22%20fill-opacity%3D%220.55%22%20stroke%3D%22none%22%2F%3E%3Cpath%20d%3D%22M-34%2030%20L-8%200%20L10%2018%20L20%208%20L34%2024%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E'

/** 16:9 그림 자리. 그림이 없으면 템플릿의 자리표가 선다. */
export function Poster({src, alt}: {src?: string; alt: string}) {
  return (
    <AspectRatio ratio={16 / 9}>
      {/* astryx-ok: 그림 부품이 없다(#2582) — 템플릿이 적어 둔 예외 그대로 */}
      <img style={fill} src={src || PLACEHOLDER_16X9} alt={alt} />
    </AspectRatio>
  )
}
