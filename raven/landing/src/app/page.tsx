import { LANDING } from '@/content';
import { Chapter } from '@/components/landing/Chapter';
import { FilmFrame } from '@/components/landing/FilmFrame';
import { HuginnFilm } from '@/components/landing/HuginnFilm';
import { MuninnFilm } from '@/components/landing/MuninnFilm';
import { PrincipleArt, type PrincipleArtKind } from '@/components/landing/PrincipleArt';
import { RvHoldStill } from '@/components/landing/RvHoldStill';
import {
  Closing,
  Facts,
  Footer,
  Hero,
  Nav,
  PrincipleCard,
  PrinciplesHead,
} from '@/components/landing/Shell';
import { entryHref as resolveEntryHref } from '@/lib/entry';
import { mailto } from '@/lib/request-access';

/* `/` — 오너 참조본(`~/Downloads/raven-landing-reference.html`, 2026-11-24)의 배치다.
 *
 * 섹션 여덟, 참조본 순서 그대로:
 *   nav · hero(정지) · facts · 01 HUGINN · 02 MUNINN · Principles · 「Enter Raven.」 · footer
 *
 * ★★★ **이 화면은 세로로 구른다.** 「창에서 스크롤 금지」는 **콘솔(:3179)의 규칙**이고
 *   읽는 화면인 랜딩에는 걸리지 않는다. 가로로는 1920·1440·1280 에서 **안 구른다** —
 *   모든 줄이 `flex-wrap` 이고 접히는 자리에 `min-w-0` 이 있다(안 주면 flex 자식이
 *   내용 너비 아래로 안 줄어들어 가로 스크롤이 난다).
 *
 * ★ `force-static` 이 아니다. `ARGUS_ADMIN_EMAIL` 을 **요청 때** 읽어야 「Request access」
 *   가 그 주소로 간다(빌드 때 읽으면 env 를 바꿔도 안 따라온다). 읽는 것은 그 한 값이고
 *   세션·DB·네트워크는 건드리지 않는다.
 *   ⚠ 앞 판은 `force-static` 이었고 그때는 이 화면에 주소가 없었다.
 */
export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  const requestHref = mailto(process.env.ARGUS_ADMIN_EMAIL, 'Raven — access request');
  /*  ★ [OWNER S1] 로그인을 끈 판에서는 **앱으로 바로** 보낸다. 지은 자리는 한 함수
   *    (`@/lib/entry`)이고 세 조각이 같은 값을 받는다. */
  const entryHref = await resolveEntryHref();

  return (
    <div className="w-full bg-ground text-[16px] leading-[1.5] text-text">
      {/* SMIL 은 CSS 로 안 멈춘다 — reduced-motion 일 때 이 부품이 필름 시계를 세운다. */}
      <RvHoldStill />

      <Nav entryHref={entryHref} />
      <main id="main">
        <Hero requestHref={requestHref} entryHref={entryHref} />
        <Facts />

        <Chapter
          id="huginn"
          mark="huginn"
          index={LANDING.huginn.index}
          word={LANDING.huginn.word}
          heading={LANDING.huginn.heading}
          sub={LANDING.huginn.sub}
          rows={LANDING.huginn.rows}
          film={
            <FilmFrame
              title={LANDING.huginn.film.title}
              meta={LANDING.huginn.film.meta}
              length={LANDING.huginn.film.length}
            >
              <HuginnFilm />
            </FilmFrame>
          }
        />

        <Chapter
          id="muninn"
          mark="muninn"
          index={LANDING.muninn.index}
          word={LANDING.muninn.word}
          heading={LANDING.muninn.heading}
          sub={LANDING.muninn.sub}
          rows={LANDING.muninn.rows}
          film={
            <FilmFrame
              title={LANDING.muninn.film.title}
              meta={LANDING.muninn.film.meta}
              length={LANDING.muninn.film.length}
            >
              <MuninnFilm />
            </FilmFrame>
          }
        />

        <section
          id="principles"
          className="flex flex-col gap-14 border-b border-hairline px-6 py-20 md:px-16 md:py-28 lg:px-24"
        >
          <PrinciplesHead />
          <div className="flex flex-wrap gap-12">
            {LANDING.principles.cards.map((card) => (
              <PrincipleCard
                key={card.index}
                index={card.index}
                title={card.title}
                body={card.body}
                art={<PrincipleArt which={card.art as PrincipleArtKind} />}
              />
            ))}
          </div>
        </section>

        <Closing requestHref={requestHref} entryHref={entryHref} />
      </main>
      <Footer />
    </div>
  );
}
