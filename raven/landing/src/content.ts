/* Every word on the landing page, in one file.
 *
 * It lives here so the claims can be audited in one read. The rule applied to
 * each line: it is either backed by a file in this repo, or it is not on the
 * page. DISCOVERY.md section 6 lists what was removed for failing that test.
 *
 * Separators are "/" and "-" only. No middle dots, no arrows, no emoji.
 * No returns, no Sharpe, no AUM, no drawdown, no team size, no client count.
 *
 * 2026-11-24: the landing copy moved to `LANDING` and the old section keys
 * (NAV HEATMAP HERO SPEC PHILOSOPHY SYSTEM COVERAGE STRATEGIES STANDARDS
 * ACCESS RISK FOOTER) were deleted with the components that read them. What
 * is left is `LANDING` (/), `LOGIN` (/login) and `SITE` + `CONSOLE` (/app).
 *
 * Length is a decision, not an accident. An institutional site says a thing once
 * and stops; an earlier draft of this file ran three or four sentences per item
 * and read as documentation. Each entry below is one sentence unless a second
 * one earns its place.
 */

export const SITE = {
  name: 'Raven',
  classification: 'RESTRICTED SYSTEM / AUTHORIZED USERS ONLY',
  discipline: 'KRW FICC / SYSTEMATIC RESEARCH',
  authorizedNotice:
    'This system is for authorized users only. Activity may be monitored and recorded.',
  noAdvice:
    'Nothing on this website constitutes an offer, a solicitation or investment advice.',
  copyright: '(c) 2026 Raven',
};

/* ── the landing page (/) ──────────────────────────────────────────────────── */
/* Every word on `/`, from the owner's reference mock
 * (`~/Downloads/raven-landing-reference.html`, 2026-11-24). It is the copy
 * source of truth for this page and the strings below are its strings.
 *
 * The rule at the top of this file still holds: no return, no Sharpe, no AUM,
 * no drawdown, no client count. The three figures the page does show - 8, 11,
 * 07:00 - are counts of things in this repo, not performance: eight agents in
 * the Huginn graph, eleven top tabs in Muninn, and the hour the daily committee
 * runs. Separators stay "/" and "-".
 */
export const LANDING = {
  nav: {
    wordmark: 'RAVEN',
    links: [
      { label: 'Huginn', href: '#huginn' },
      { label: 'Muninn', href: '#muninn' },
      { label: 'Principles', href: '#principles' },
    ],
    login: 'Desk login',
  },

  hero: {
    label: 'THOUGHT AND MEMORY',
    headline: 'Raven is a trading system for the KRW rates desk.',
    sub: 'It convenes a daily committee of agents that ends in one trade ticket, keeps the market on one screen, and tests ideas against history.',
    primary: 'Sign in',
    secondary: 'Request access',
  },

  /* Counts, not performance. Each one is checkable in the repo. */
  facts: [
    { value: '8', label: 'AGENTS IN HUGINN' },
    { value: '11', label: 'SECTIONS IN MUNINN' },
    { value: '07:00', label: 'DAILY COMMITTEE, KST' },
  ],

  huginn: {
    index: '01 - HUGINN',
    word: 'Thought',
    heading: 'Eight agents. One ticket.',
    sub: 'Huginn answers questions about the market, and convenes a committee every morning that ends in a trade ticket.',
    rows: [
      { term: 'Ask', detail: 'Rates, flow, policy, cross-asset' },
      { term: 'Committee', detail: 'Runs daily at 07:00 KST' },
      { term: 'Report', detail: 'View, Rationale I-III, Risk' },
      { term: 'Sources', detail: 'Tables and queries shown with every answer' },
    ],
    film: { title: 'COMMITTEE RUN - 07:00 KST', meta: '8 AGENTS - 6 STEPS', length: '0:24' },
  },

  muninn: {
    index: '02 - MUNINN',
    word: 'Memory',
    heading: 'Every day recorded. Every idea tested.',
    sub: 'Muninn keeps the market on one screen and tests strategies against history before they reach the book.',
    rows: [
      { term: 'Curve, Flow, Calendar', detail: 'Rates, positioning and events at a glance' },
      { term: 'Scan', detail: 'Relative value, mean reversion, momentum' },
      { term: 'Scenario', detail: 'Backtest and simulation' },
      { term: 'Orderbook', detail: 'OTC quotes for KTB and MSB' },
    ],
    film: { title: 'MARKET RECORD - DAILY', meta: '11 SECTIONS - 6 STEPS', length: '0:24' },
  },

  principles: {
    label: 'PRINCIPLES',
    heading: 'Strict about where numbers come from.',
    cards: [
      {
        art: 'tools',
        index: '01',
        title: 'Numbers come from tools',
        body: 'The model never produces a number. Every figure comes from a query or a calculation.',
      },
      {
        art: 'sources',
        index: '02',
        title: 'Every answer shows its sources',
        body: 'Each answer lists the tables it read, the queries it ran and the as-of date.',
      },
      {
        art: 'onescreen',
        index: '03',
        title: 'One screen, no scroll',
        body: 'Every screen is built to fit the desk monitor without scrolling.',
      },
    ],
  },

  closing: {
    heading: 'Enter Raven.',
    sub: 'For desk use. Request access if you do not have an account.',
    primary: 'Sign in',
    secondary: 'Request access',
  },

  footer: {
    left: 'Raven Trading System - Huginn and Muninn',
    right: 'Internal tool. Nothing on this site is investment advice.',
  },
} as const;

export const LOGIN = {
  /*  ★ 글자는 Astryx `login-sso` 템플릿의 것을 그대로 받는다 [OWNER 2026-11-24].
      「Sign in」을 머리와 단추에 두 번 적지 않으려고 머리는 템플릿의 「Welcome back」이고
      제품 이름은 그 아래 `subheading` 한 줄이 말한다. */
  title: 'Welcome back',
  subheading: 'Sign in to Raven Trading System',
  //   ⬜ `lede` 는 로그인 화면이 Astryx 틀로 바뀌며 설 자리가 없어졌다(2026-11-24).
  //      지우지 않고 둔다 — 되돌릴 때 글을 다시 쓰지 않으려면 남아 있어야 한다.
  lede: 'Credentials are verified against the authorized user list.',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  submit: 'Sign in',
  submitting: 'Checking',
  //   템플릿의 글자. 「비밀번호를 잊었나」보다 넓다 — 셀프 리셋이 없으니 어차피 사람에게 간다.
  forgot: 'Having trouble signing in?',
  //   `ARGUS_ADMIN_EMAIL` 이 없을 때의 **되돌아갈 자리**. 있으면 `page.tsx` 가 mailto 를 짓는다.
  forgotHref: '#',
  forgotNote: 'Self-service reset is not enabled. Contact the administrator.',
  noAccount: "Don't have an account?",
  requestAccess: 'Request access',
  /* The address is read from ARGUS_ADMIN_EMAIL. If it is unset the page shows
   * the literal placeholder rather than inventing an address. */
  noticePrefix:
    'This system is for authorized users only. Activity may be monitored and recorded. Access requests: ',
  adminPlaceholder: '[ADMIN EMAIL]',
  errorGeneric: 'Sign in could not be completed. Try again.',
  errorCredentials: 'Those credentials are not authorized for this system.',
};

export const CONSOLE = {
  title: 'Engine Console',
  lede: 'The components of our platform and their current status. A panel carries no data until its component is live.',
  signOut: 'Sign out',
  presentLabel: 'operational',
  plannedLabel: 'specified',
  pathLabel: 'Source',
  emptyPanel: 'No data is bound to this panel.',
  footnote:
    'Status is read from the filesystem at build time rather than maintained by hand, so this list cannot report a component that is not there.',
};
