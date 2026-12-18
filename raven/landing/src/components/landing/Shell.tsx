import Link from 'next/link';
import { LANDING } from '@/content';
import { Mark } from '@/components/Mark';

/*  랜딩의 작은 조각들 — 내비 · 히어로 · 숫자 줄 · 원칙 머리 · 마감 · 바닥글.
 *
 *  한 파일에 모은 까닭: 하나하나가 열 줄 안쪽이고 **아무도 재사용하지 않는다**.
 *  열 줄짜리를 여섯 파일로 가르면 읽는 사람이 여섯 번 열어야 한다. 필름과 그림은
 *  크고 기계가 옮긴 것이라 제 파일에 있다(`HuginnFilm`·`MuninnFilm`·`PrincipleArt`).
 *
 *  ★ 「Request access」 는 **서버가 지어 준 mailto** 를 받는다(`requestHref`) —
 *    로그인 화면이 쓰는 그 길이고, 주소가 없으면 `'#'` 로 돌아간다. 주소를 지어내지
 *    않는다. 참조본은 `#access` 로 가는데 그건 자기 자신으로 가는 자리표시자다.
 *  ★ 글자는 전부 `content.ts::LANDING` 이다. 이 파일에 글자를 적지 않는다.
 */

/** 색인 줄 앞의 주황 눈금 — 참조본의 18x2px. 셋이 쓴다. */
function Tick() {
  return <span aria-hidden="true" className="mr-3 inline-block h-[2px] w-[18px] bg-accent" />;
}

const SOLID =
  'inline-flex items-center rounded-[10px] bg-accent px-7 font-semibold text-on-accent';
const OUTLINE =
  'inline-flex items-center rounded-[10px] border border-control-edge px-7 font-semibold';

/*  ★ 「들어가기」의 주소는 **서버가 지어 준다**(`src/lib/entry.ts::entryHref`) —
 *    로그인을 끈 판에서는 앱으로 바로, 켠 판에서는 `'/login'`. 세 곳(내비·히어로·
 *    마감)이 **같은 값**을 받는다: 각자 짓게 두면 한 곳이 반드시 낡는다.
 *    `requestHref` 가 이미 그 꼴이라 규율을 베끼지 않고 **그대로 따랐다.** */
export function Nav({ entryHref }: { entryHref: string }) {
  return (
    <nav className="flex flex-wrap items-center gap-8 border-b border-hairline px-6 py-6 md:px-16 lg:px-24">
      <Link href="#top" className="flex items-center gap-3">
        <Mark name="raven" size={32} />
        <strong className="text-[16px] tracking-[0.24em]">{LANDING.nav.wordmark}</strong>
      </Link>
      <div className="ml-auto flex flex-wrap items-center gap-6 text-[14px] md:gap-8">
        {LANDING.nav.links.map((link) => (
          <Link key={link.href} href={link.href} className="text-body">
            {link.label}
          </Link>
        ))}
        <Link href={entryHref} className={`${SOLID} h-11`}>
          {LANDING.nav.login}
        </Link>
      </div>
    </nav>
  );
}

export function Hero({
  requestHref,
  entryHref,
}: {
  requestHref: string;
  entryHref: string;
}) {
  return (
    <header id="top" className="relative overflow-hidden px-6 py-28 md:px-16 md:py-32 lg:px-24 lg:pt-[9.5rem] lg:pb-[10.5rem]">
      {/*  뒤에 서는 흐린 꺾쇠 — `aria-hidden` 이고 장식이다. 움직이지 않는다
          [OWNER D1 · 2.2 「the hero is STATIC」].

          ★★★ **이 하나만 인라인이다** [OWNER 2026-11-24 · PASS 2.1]. 나머지 마크는
            전부 파일(`Mark.tsx` → `/brand/*.svg`)이고 그 규율은 그대로다.
            까닭: 참조본의 이 자리는 **타일이 없는 두 획**이다. 파일을 쓰면 둥근 네모
            타일(`--raised`)이 같이 와서, 12% 불투명에서 바탕과 1.0:1 이라 계산상
            안 보이더라도 **그 자리에 사각이 떠 보일 수 있다** — 눈으로만 잡히는 것이고
            그래서 오너가 지웠다. 두 획만 그리면 그 물음이 아예 없어진다.
          ★ 획 색은 **토큰**이다: 왼쪽 `--tertiary`(= D1 muted `#7D8288`),
            오른쪽 `--text`(= D1 `#ECEBE7`). 참조본의 그 두 색이고 hex 를 안 적는다
            (`scripts/verify-handover.mjs` 의 「colour lives in one place」).
          ⚠ 불투명도는 **SVG 전체**에 건다(참조본도 그렇다). 획마다 걸면 둘이 겹치는
            꼭지에서 색이 진해진다.
          ⚠ `<rect>` 가 **없다** — `tests/landing.spec.ts` 가 그것을 센다. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        width={720}
        height={720}
        data-rv-hero-chevron
        className="pointer-events-none absolute top-10 right-10 block opacity-[0.12]"
      >
        <path d="M20.56 96 L50 32" fill="none" stroke="var(--tertiary)" strokeWidth="12" />
        <path d="M50 32 L79.44 96" fill="none" stroke="var(--text)" strokeWidth="12" />
      </svg>

      <div className="relative flex max-w-[70rem] flex-col gap-8">
        <span className="flex items-center text-[12px] font-medium tracking-[0.22em] text-body">
          <Tick />
          {LANDING.hero.label}
        </span>
        <h1 className="text-[44px] leading-[1.04] font-semibold tracking-[-0.035em] md:text-[64px] lg:text-[84px]">
          {LANDING.hero.headline}
        </h1>
        <p className="max-w-[42.5rem] text-[20px] leading-[1.6] text-body">{LANDING.hero.sub}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={entryHref} className={`${SOLID} h-13`}>
            {LANDING.hero.primary}
          </Link>
          <a href={requestHref} className={`${OUTLINE} h-13`}>
            {LANDING.hero.secondary}
          </a>
        </div>
      </div>
    </header>
  );
}

export function Facts() {
  return (
    <section className="flex flex-wrap gap-6 border-y border-hairline px-6 py-14 md:px-16 lg:px-24">
      {LANDING.facts.map((fact) => (
        <div key={fact.label} className="flex min-w-0 flex-1 basis-60 flex-col gap-2">
          <span className="text-[48px] leading-none font-semibold tracking-[-0.03em] md:text-[64px]">
            {fact.value}
          </span>
          <span className="text-[12px] font-medium tracking-[0.22em] text-body">{fact.label}</span>
        </div>
      ))}
    </section>
  );
}

export function PrinciplesHead() {
  return (
    <div className="flex max-w-[47.5rem] flex-col gap-4">
      <span className="flex items-center text-[12px] font-medium tracking-[0.22em] text-body">
        <Tick />
        {LANDING.principles.label}
      </span>
      <h2 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.025em] md:text-[48px]">
        {LANDING.principles.heading}
      </h2>
    </div>
  );
}

export function PrincipleCard({
  index,
  title,
  body,
  art,
}: {
  index: string;
  title: string;
  body: string;
  art: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 basis-[18.75rem] flex-col gap-3">
      <div className="rounded-xl border border-hairline bg-raised p-5">{art}</div>
      <span className="mt-3 flex items-center text-[12px] font-medium tracking-[0.22em] text-body">
        <Tick />
        {index}
      </span>
      <strong className="text-[24px] font-semibold tracking-[-0.01em]">{title}</strong>
      <span className="text-[16px] leading-[1.6] text-body">{body}</span>
    </div>
  );
}

export function Closing({
  requestHref,
  entryHref,
}: {
  requestHref: string;
  entryHref: string;
}) {
  return (
    <section
      id="access"
      className="flex flex-col items-center gap-7 px-6 py-24 text-center md:px-16 md:py-32 lg:px-24"
    >
      <Mark name="raven" size={64} />
      <h2 className="text-[36px] leading-[1.05] font-semibold tracking-[-0.03em] md:text-[56px]">
        {LANDING.closing.heading}
      </h2>
      <p className="text-[17px] text-body">{LANDING.closing.sub}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={entryHref} className={`${SOLID} h-13`}>
          {LANDING.closing.primary}
        </Link>
        <a href={requestHref} className={`${OUTLINE} h-13`}>
          {LANDING.closing.secondary}
        </a>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="flex flex-wrap justify-between gap-4 border-t border-hairline px-6 py-7 text-[13px] text-body md:px-16 lg:px-24">
      <span>{LANDING.footer.left}</span>
      <span>{LANDING.footer.right}</span>
    </footer>
  );
}
