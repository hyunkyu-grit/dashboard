import type { ReactNode } from 'react';

/*  필름 틀 — 참조본의 「영상처럼 보이는 상자」다.
 *
 *  머리줄(점 하나 + 제목 + 오른쪽 메타) · 몸통(필름 SVG) · 바닥줄(재생 글리프 +
 *  24초 진행 막대 + 길이). 두 섹션이 같은 틀을 쓴다.
 *
 *  ★ 진행 막대만 CSS 로 움직인다(`rv-bar`, 24s linear infinite). 필름 자체는 SVG 안의
 *    SMIL 이고 둘의 주기가 **같은 24초**라 막대가 그림의 진행을 그대로 가리킨다.
 *    ⚠ 둘은 **서로 맞춰 시작하지 않는다** — 하나는 CSS 시계, 하나는 SVG 시계이고 같은
 *      0 에서 출발한다는 보장이 없다. 참조본도 그렇고, 막대는 「얼마나 긴 그림인가」를
 *      말하는 장식이라 그 어긋남이 뜻을 바꾸지 않는다.
 *  ★ 재생 글리프는 참조본의 `M7 5l12 7-12 7z` 그대로다 — 눌러지지 않으므로
 *    `aria-hidden` 이고 단추가 아니다. **안 눌리는 단추를 세우지 않는다**는 이 데스크의
 *    규율이고, 여기서는 「이것이 움직이는 그림이다」를 말하는 그림일 뿐이다.
 */
export function FilmFrame({
  title,
  meta,
  length,
  children,
}: {
  title: string;
  meta: string;
  length: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-raised">
      <div className="flex items-center gap-2.5 border-b border-hairline px-6 py-4 text-[12px] tracking-[0.22em] text-body">
        <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
        {/*  제목을 **제 요소**에 담는다. 맨 글자로 두면 그 줄의 글은
             「제목 + 메타」가 붙은 한 덩이가 되어 집을 수가 없다(e2e 가 그걸로 빨개졌다). */}
        <span>{title}</span>
        <span className="ml-auto">{meta}</span>
      </div>

      <div className="px-6 pt-7 pb-5">{children}</div>

      <div className="flex items-center gap-4 border-t border-hairline px-6 py-3.5 text-[12px] text-body">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
          <path d="M7 5l12 7-12 7z" fill="var(--text)" />
        </svg>
        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-hairline-strong">
          <div className="rv-bar" />
        </div>
        <span>{length}</span>
      </div>
    </div>
  );
}
