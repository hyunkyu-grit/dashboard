import type { ReactNode } from 'react';
import { Mark } from '@/components/Mark';

/*  01 HUGINN 과 02 MUNINN — **한 틀 두 쓰임**이다.
 *
 *  참조본에서 두 섹션의 마크업이 글자만 빼고 같다(마크 112px · 색인 줄 · 큰 낱말 ·
 *  h2 · 한 문단 · 오른쪽 사양 네 줄 · 필름 틀). 두 번 적으면 한쪽이 반드시 낡는다.
 *
 *  ★ `rv-chapter` 는 호버/초점 울이다. 그 안의 `rv-hR`(오른쪽으로 난다) ·
 *    `rv-hL`(왼쪽으로)이 `globals.css` 의 키프레임을 받는다 — Huginn 은 오른쪽을
 *    보므로 오른쪽으로, Muninn 은 왼쪽을 보므로 왼쪽으로 난다.
 *  ★ `tabIndex={0}` 은 참조본의 것이다. 글쇠로 초점을 받아야 호버와 같은 것이 보인다
 *    (`:focus-visible` 로 받는다 — 마우스로 눌렀을 때 테두리가 번쩍이지 않게).
 *  ⚠ 비행은 **장식**이고 그 안에 정보가 없다. 그래서 reduced-motion 에서 그냥 끈다.
 */
export function Chapter({
  id,
  mark,
  index,
  word,
  heading,
  sub,
  rows,
  film,
}: {
  id: string;
  mark: 'huginn' | 'muninn';
  index: string;
  word: string;
  heading: string;
  sub: string;
  rows: readonly { readonly term: string; readonly detail: string }[];
  film: ReactNode;
}) {
  return (
    <section
      id={id}
      className="border-b border-hairline px-6 py-20 md:px-16 md:py-28 lg:px-24"
    >
      <div className="flex flex-col gap-14">
        <div
          className="rv-chapter flex flex-wrap items-start gap-x-16 gap-y-12 outline-none"
          tabIndex={0}
        >
          <div className="flex min-w-0 flex-1 basis-[32rem] flex-col gap-5">
            <div className="flex items-center gap-6">
              <Mark
                name={mark}
                size={112}
                className={mark === 'huginn' ? 'rv-hR' : 'rv-hL'}
              />
              <div>
                <div className="flex items-center text-[12px] font-medium tracking-[0.22em] text-body">
                  <span aria-hidden="true" className="mr-3 inline-block h-[2px] w-[18px] bg-accent" />
                  {index}
                </div>
                <div className="text-[44px] leading-[1.05] font-semibold tracking-[-0.03em] md:text-[64px]">
                  {word}
                </div>
              </div>
            </div>
            <h2 className="text-[26px] leading-[1.2] font-semibold tracking-[-0.02em] md:text-[32px]">
              {heading}
            </h2>
            <p className="text-[17px] leading-[1.6] text-body">{sub}</p>
          </div>

          <dl className="min-w-0 flex-1 basis-[26rem] pt-3 text-[15px]">
            {rows.map((row) => (
              <div
                key={row.term}
                className="flex justify-between gap-4 border-t border-hairline py-3"
              >
                <dt>{row.term}</dt>
                <dd className="text-right text-body">{row.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        {film}
      </div>
    </section>
  );
}
