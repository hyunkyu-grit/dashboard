import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth, signOut } from '@/auth';
import { Wordmark } from '@/components/Wordmark';
import { CONSOLE, SITE } from '@/content';
import { modulesByGroup } from '@/data/modules';

export const metadata: Metadata = {
  title: 'Engine Console / Raven',
  robots: { index: false, follow: false, nocache: true },
};

export default async function ConsolePage() {
  /* middleware.ts already redirects an unauthenticated request. This is the
   * second lock: if the matcher is ever edited, the page still refuses. */
  const session = await auth();
  if (!session?.user) redirect('/login?next=%2Fapp');

  const groups = modulesByGroup();
  const signedInAs = session.user.email ?? '';

  async function endSession() {
    'use server';
    await signOut({ redirectTo: '/' });
  }

  return (
    <>
      <div className="rule-b">
        <div className="shell flex min-h-[34px] flex-wrap items-center justify-between gap-x-4 gap-y-1 py-[6px]">
          <span className="label">{SITE.classification}</span>
          <span className="label">{SITE.discipline}</span>
        </div>
      </div>

      <header className="rule-b">
        <div className="shell flex min-h-[72px] flex-wrap items-center justify-between gap-4 py-3">
          <Link href="/" aria-label="Raven home" className="link">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-4">
            {signedInAs ? <span className="label">{signedInAs}</span> : null}
            <form action={endSession}>
              <button type="submit" className="btn">
                {CONSOLE.signOut}
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="shell grid gap-10 py-[56px] lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-[56px]">
        {/* Left nav. Plain anchors: every panel is on this page, so there is no
            route to fake and nothing that pretends to load. */}
        <nav aria-label="Modules" className="lg:sticky lg:top-[96px] lg:self-start">
          {groups.map((group) => (
            <div key={group.group} className="mb-7">
              <p className="label">{group.group}</p>
              <ul className="mt-3 flex flex-col">
                {group.modules.map((module) => (
                  <li key={module.id}>
                    <a
                      href={`#module-${module.id}`}
                      className="link flex items-center gap-2 text-[13px]"
                      style={{ minHeight: 32 }}
                    >
                      <span
                        aria-hidden="true"
                        className="h-[5px] w-[5px] shrink-0"
                        style={{
                          background: module.present
                            ? 'var(--accent)'
                            : 'var(--hairline-strong)',
                        }}
                      />
                      {module.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <main id="main">
          <h1 className="h2">{CONSOLE.title}</h1>
          <p className="lede mt-5 max-w-[72ch]">{CONSOLE.lede}</p>

          <div className="mt-12 flex flex-col gap-4">
            {groups.flatMap((group) =>
              group.modules.map((module) => (
                <section
                  key={module.id}
                  id={`module-${module.id}`}
                  aria-labelledby={`module-${module.id}-name`}
                  style={{
                    background: 'var(--raised)',
                    border: '1px solid var(--hairline)',
                  }}
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                    style={{ borderBottom: '1px solid var(--hairline)' }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="label">{group.group}</span>
                      <h2 id={`module-${module.id}-name`} className="h3">
                        {module.name}
                      </h2>
                    </div>
                    <span
                      className="label"
                      style={{
                        background: 'var(--elevated)',
                        /*  2026-11-24: 팔레트가 다크로 오면서 `.label` 의 기본 잉크
                            (`--tertiary`)가 이 면에서 4.27:1 로 떨어졌다. 11px 글자가
                            앱에서 가장 밝은 면에 앉는 자리라 가장 나쁜 조합이었다.
                            면을 한 단계 어둡게 해 4.55 로 긁고 지나가는 길도 있었지만,
                            세울 것은 「수가 넘는다」가 아니라 **「글자가 읽힌다」**다.
                            `--body` 에서 7.21:1. (scripts/check-contrast.mjs 의 그 쌍도
                            같이 고쳤다.) */
                        color: 'var(--body)',
                        padding: '5px 9px',
                        textTransform: 'none',
                        letterSpacing: '0.02em',
                      }}
                    >
                      {module.present ? CONSOLE.presentLabel : CONSOLE.plannedLabel}
                    </span>
                  </div>

                  <div className="px-6 py-5">
                    <p className="prose">{module.purpose}</p>
                    <p className="prose prose-dim mt-4 text-[13px]">
                      {CONSOLE.pathLabel}: {module.path}
                    </p>
                    <p
                      className="prose prose-dim mt-5 text-[13px]"
                      style={{ borderTop: '1px solid var(--hairline)', paddingTop: 16 }}
                    >
                      {CONSOLE.emptyPanel}
                    </p>
                  </div>
                </section>
              )),
            )}
          </div>

          <p className="prose prose-dim rule-t mt-10 pt-6 text-[13px]">{CONSOLE.footnote}</p>
        </main>
      </div>

      <footer className="rule-t">
        <div className="shell py-7">
          <p className="prose prose-dim text-[13px]">{SITE.authorizedNotice}</p>
          <p className="prose prose-dim mt-3 text-[12px]">{SITE.copyright}</p>
        </div>
      </footer>
    </>
  );
}
