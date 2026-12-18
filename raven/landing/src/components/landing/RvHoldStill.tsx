'use client';

import { useEffect } from 'react';

/*  `prefers-reduced-motion` 일 때 필름을 **세우는** 자. 아무것도 그리지 않는다.
 *
 *  ★★★ **왜 CSS 로 안 되나.** `globals.css` 의 reduced-motion 블록은 CSS 애니메이션을
 *    0.01ms 로 얼리는데, 필름 안에서 움직이는 것은 **SMIL `<animate>`** 다. SMIL 은 CSS
 *    애니메이션이 아니라서 그 규칙이 닿지 않고, 브라우저의 reduced-motion 처리도 SMIL 을
 *    멈추지 않는다. 멈추는 길은 `SVGSVGElement.pauseAnimations()` 하나다.
 *  ★ 세우는 자리를 **22초**로 잡았다(24초 가운데). 0 이나 24 에서 세우면 여섯 단계가 전부
 *    꺼진 칸이 서고(`values` 가 `0;…;0` 으로 돌아온다) 「고장난 그림」처럼 보인다. 22초는
 *    마지막 단계(`Sign` · `Decompose`)가 켜진 칸이라 **그림이 무엇을 말하는지 남는다.**
 *    12초짜리 원칙 그림도 같은 자리(마지막 단계)에 선다.
 *  ★ 미디어 질의의 **변화도 듣는다** — OS 설정을 켜고 끄면 따라간다. 끄면 다시 돌린다.
 *  ⚠ 클라이언트 부품은 이것 하나다. 필름 SVG(66KB)는 **서버 부품**으로 남아 HTML 로
 *    가고, 이 파일만 자바스크립트로 간다.
 */
const QUERY = '(prefers-reduced-motion: reduce)';
/** 세워 둘 시각 — 24초 필름의 마지막 단계 안. 12초 그림은 그 절반 자리에 선다. */
const HOLD_LONG = 22;
const HOLD_SHORT = 11;

export function RvHoldStill() {
  useEffect(() => {
    const media = window.matchMedia(QUERY);

    const apply = () => {
      const films = document.querySelectorAll<SVGSVGElement>('svg[data-rv-film]');
      for (const svg of films) {
        /* `pauseAnimations` 는 SVG 1.1 의 것이고 타입에는 있다. 아주 옛 브라우저를
           대비해 있는지 보고 부른다 — 없으면 그림이 계속 돌지만 터지지는 않는다. */
        if (typeof svg.pauseAnimations !== 'function') continue;
        if (media.matches) {
          const box = svg.getAttribute('viewBox') ?? '';
          svg.setCurrentTime(box.endsWith('660') ? HOLD_LONG : HOLD_SHORT);
          svg.pauseAnimations();
        } else {
          svg.unpauseAnimations();
        }
      }
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  return null;
}
