/*  브랜드 마크 — **오너가 준 SVG 셋**(`public/brand/`)이고 다시 그리지 않는다.
 *
 *  랜딩(`/`)과 로그인(`/login`) 둘이 쓴다. 그래서 `components/landing/` 밖에 있다.
 *
 *  ★★★ **`width`/`height` 를 꼭 적는다.** 세 파일 전부 `width="512" height="512"` 가
 *    박혀 있어서 안 적으면 512px 로 선다(실측). 그래서 `size` 가 필수 인자다.
 *  ★ 참조본은 이 마크들을 **인라인 SVG** 로 들고 있다. 바꿔 끼운 까닭은 하나 —
 *    그 인라인 그림이 `public/brand/*.svg` 와 **같은 그림**임을 좌표로 확인했고
 *    (huginn·muninn 각 250점 완전 일치 · 꺾쇠 `path` 일치), 파일을 가리키면 그림이
 *    **한 자리**에만 있게 된다. 인라인으로 두면 같은 250점이 리포에 두 번 적힌다.
 *  ★ 호버 비행(`rv-hR`/`rv-hL`)은 `<img>` 에도 그대로 걸린다 — CSS 변형이라서다.
 *  ⚠ `alt=""` 다. 이름표 글자(`RAVEN`·`Thought`·`Memory`)가 바로 옆에 서므로 마크가
 *    같은 말을 또 하면 읽는 자가 두 번 듣는다.
 */
export function Mark({
  name,
  size,
  className,
}: {
  name: 'raven' | 'huginn' | 'muninn';
  /** px. 세 파일에 512 가 박혀 있어 **반드시** 준다. */
  size: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 602B~9.7KB SVG. next/image 는 SVG 를 최적화하지 않고 로더만 한 겹 끼운다.
    <img
      src={`/brand/${name}.svg`}
      width={size}
      height={size}
      alt=""
      className={className ? `block shrink-0 ${className}` : 'block shrink-0'}
    />
  );
}
