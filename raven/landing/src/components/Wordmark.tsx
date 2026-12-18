import { SITE } from '@/content';

/*  워드마크 — 콘솔(`/app`)의 머리줄이 쓰는 하나. 랜딩은 쓰지 않는다
 *  (랜딩의 것은 `components/landing/Shell.tsx::Nav` 에 있다).
 *
 *  ★★★ **마크를 다시 그리지 않는다.** 2026-11-24 까지 이 파일은 눈(aperture)을 손으로
 *    그리고 있었다 — Argus 가 「백 개의 눈을 가진 파수꾼」이라 그게 맞는 그림이었다.
 *    이름이 **Raven** 이 된 뒤로 그 눈은 맞는 그림이 아니고, 오너가 준 꺾쇠가 있다.
 *    ⇒ 손으로 그린 SVG 를 지우고 `public/brand/raven.svg` 를 가리킨다.
 *  ⚠ `width`/`height` 를 **적어야** 한다 — 그 파일에 `width="512"` 가 박혀 있다.
 *  ⚠ `alt=""` — 바로 옆에 이름이 글자로 서므로 마크가 같은 말을 또 하지 않는다.
 */
export function WordmarkMark({ size = 26 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 602B SVG. next/image 는 SVG 를 최적화하지 않고 로더만 한 겹 끼운다.
    <img
      src="/brand/raven.svg"
      width={size}
      height={size}
      alt=""
      className="block shrink-0"
    />
  );
}

/* 이름과 마크. 마크가 이름의 오른쪽 위에 **참조 기호처럼** 앉는다 — 앞에 두면 「아이콘에
 * 캡션」으로 읽히고, 뒤에 올려 두면 이름이 앞서고 마크가 끝맺는다. */
export function Wordmark() {
  return (
    <span className="inline-flex items-start gap-[5px]">
      <span
        className="text-[22px] leading-[26px] font-semibold tracking-[-0.01em]"
        style={{ color: 'var(--text)' }}
      >
        {SITE.name}
      </span>
      <WordmarkMark size={13} />
    </span>
  );
}
