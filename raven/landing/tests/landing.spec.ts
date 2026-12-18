import { expect, test } from '@playwright/test';
import { LANDING, SITE } from '../src/content';

/*  `/` 의 e2e — **2026-11-24 에 다시 썼다.**
 *
 *  앞 판은 321줄이었고 거의 전부가 **지금 없는 디자인**을 세우고 있었다: 히어로의
 *  트리맵 보드(`.tm-tile`), 제목의 마스크와 디센더 여유, 엔진 단계, 폰에서 접히는
 *  내비 단추(`#header-menu`), 「Launch Console」 이름표, `#philosophy` 같은 섹션 자.
 *  그 부품들이 이 판에서 지워졌으므로 그 시험들은 **고치는 것이 아니라 없어진다** —
 *  없는 것을 세우는 시험은 거짓으로 초록이거나 거짓으로 빨갛다.
 *
 *  남긴 것은 **디자인이 아니라 규칙**을 세우던 넷이다:
 *    · robots noindex 와 robots.txt          (디자인과 무관)
 *    · 어디에도 monospace 가 없다 + 본문 집안이 Paperlogy
 *      ★ 이 하나가 「바깥 서체를 안 받는다」의 절반을 같이 지킨다
 *    · 방향색(`--up`/`--down`)이 글자색으로 쓰이지 않는다
 *      ★ **더 세졌다** — 앞 판은 히트맵을 예외로 뺐는데 그 보드가 없어졌으니 예외도 없다
 *    · 폰 폭에서 가로로 안 구른다 (접히는 단추 부분만 빠졌다 — 새 내비는 접지 않고 감싼다)
 *
 *  더한 것: 섹션 다섯 · 글자 전수 · 링크가 `/login` 으로 가나 · 마크 셋이 **파일에서**
 *  오고 뜻한 크기로 그려지나 · 필름 둘과 그림 셋이 서나 · reduced-motion 에서 **SMIL 이
 *  멈추나** · 바깥 서체 요청이 **0** 인가.
 */

const MONOSPACE = /\bmono(space)?\b|courier|consolas|menlo|monaco|"sf mono"|ui-monospace/i;

test.describe('landing', () => {
  test('every section, heading and line from LANDING is on the page', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(LANDING.hero.headline);
    await expect(page.getByText(LANDING.hero.label)).toBeVisible();
    await expect(page.getByText(LANDING.hero.sub)).toBeVisible();

    for (const id of ['top', 'huginn', 'muninn', 'principles', 'access']) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }

    for (const fact of LANDING.facts) {
      await expect(page.getByText(fact.label, { exact: true })).toBeVisible();
      await expect(page.getByText(fact.value, { exact: true }).first()).toBeVisible();
    }

    for (const chapter of [LANDING.huginn, LANDING.muninn]) {
      await expect(page.getByRole('heading', { name: chapter.heading })).toBeVisible();
      await expect(page.getByText(chapter.index, { exact: true })).toBeVisible();
      await expect(page.getByText(chapter.word, { exact: true })).toBeVisible();
      await expect(page.getByText(chapter.film.title, { exact: true })).toBeVisible();
      await expect(page.getByText(chapter.film.meta, { exact: true })).toBeVisible();
      for (const row of chapter.rows) {
        await expect(page.getByText(row.detail, { exact: true })).toBeVisible();
      }
    }

    await expect(
      page.getByRole('heading', { name: LANDING.principles.heading }),
    ).toBeVisible();
    for (const card of LANDING.principles.cards) {
      await expect(page.getByText(card.title, { exact: true })).toBeVisible();
      await expect(page.getByText(card.body, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('heading', { name: LANDING.closing.heading })).toBeVisible();
    await expect(page.getByText(LANDING.footer.left)).toBeVisible();
    await expect(page.getByText(LANDING.footer.right)).toBeVisible();
  });

  test('no figure on the page is a percentage or a price', async ({ page }) => {
    await page.goto('/');
    /* 이 화면은 시장 수를 띄우지 않는다. 보이는 수는 8 · 11 · 07:00 셋이고 그것은
       이 리포에서 셀 수 있는 개수다. 퍼센트나 bp 가 나타나면 누군가 수를 들여온 것이다. */
    const body = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    expect(body, 'a percentage appeared on the landing page').not.toMatch(/\d([.,]\d+)?\s*%/);
    expect(body, 'a basis-point figure appeared on the landing page').not.toMatch(/\d\s*bp\b/i);
  });

  test('every sign-in control points at /login', async ({ page }) => {
    await page.goto('/');
    const names = [LANDING.nav.login, LANDING.hero.primary, LANDING.closing.primary];
    for (const name of names) {
      const links = page.getByRole('link', { name, exact: true });
      const count = await links.count();
      expect(count, `no link named ${name}`).toBeGreaterThan(0);
      for (let i = 0; i < count; i += 1) {
        await expect(links.nth(i)).toHaveAttribute('href', '/login');
      }
    }
    await page.getByRole('link', { name: LANDING.hero.primary, exact: true }).first().click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('Request access goes to the administrator, never to an invented address', async ({
    page,
  }) => {
    await page.goto('/');
    const links = page.getByRole('link', { name: LANDING.hero.secondary, exact: true });
    await expect(links).toHaveCount(2); // hero and closing
    for (let i = 0; i < 2; i += 1) {
      const href = await links.nth(i).getAttribute('href');
      /* 둘 중 하나다: 관리자에게 가는 mailto, 또는 주소가 설정돼 있지 않을 때의 `#`.
         그 밖의 것이 나오면 누군가 주소를 지어낸 것이다. 값은 찍지 않는다. */
      expect(href === '#' || href?.startsWith('mailto:')).toBe(true);
    }
  });

  test('the three marks come from the brand files and are drawn at their intended size', async ({
    page,
  }) => {
    await page.goto('/');
    const marks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img')).map((img) => ({
        src: new URL(img.src).pathname,
        w: Math.round(img.getBoundingClientRect().width),
        natural: img.naturalWidth,
        broken: img.naturalWidth === 0,
      })),
    );
    /* 그림이 하나도 안 깨졌나 — `naturalWidth` 0 은 「못 받았다」다. */
    expect(marks.filter((m) => m.broken), 'a brand mark failed to load').toHaveLength(0);
    /* 전부 `/brand/` 에서 온다. 다른 데서 온 그림은 이 화면에 없다. */
    for (const mark of marks) {
      expect(mark.src, `unexpected image ${mark.src}`).toMatch(/^\/brand\/(raven|huginn|muninn)\.svg$/);
    }
    const sizes = marks.map((m) => `${m.src.split('/').pop()}@${m.w}`).sort();
    /* 참조본의 크기: 내비 32 · 두 장 112 · 마감 64.
       ★ 히어로 뒤 720px 꺾쇠는 **파일이 아니다** — 참조본처럼 타일 없이 두 획만
         그린 인라인 SVG 다(PASS 2.1). 그래서 이 목록에 넷만 선다. */
    expect(sizes).toEqual(
      ['huginn.svg@112', 'muninn.svg@112', 'raven.svg@32', 'raven.svg@64'].sort(),
    );
  });

  test('the hero chevron is two strokes with no tile behind them', async ({ page }) => {
    await page.goto('/');
    const chevron = page.locator('[data-rv-hero-chevron]');
    await expect(chevron).toHaveCount(1);
    const shape = await chevron.evaluate((el) => ({
      rects: el.querySelectorAll('rect').length,
      paths: Array.from(el.querySelectorAll('path')).map((p) => ({
        d: p.getAttribute('d'),
        stroke: getComputedStyle(p).stroke,
        width: p.getAttribute('stroke-width'),
      })),
      opacity: getComputedStyle(el).opacity,
      box: el.getAttribute('viewBox'),
      w: Math.round(el.getBoundingClientRect().width),
      hidden: el.getAttribute('aria-hidden'),
    }));
    /* ★★★ 타일이 **없다**. 파일(`raven.svg`)을 쓰면 `<rect rx=22>` 가 같이 오고,
       오너가 지운 것이 바로 그 사각이다. 이 줄이 그것이 돌아오는 것을 막는다. */
    expect(shape.rects, 'the hero chevron must have no tile rect').toBe(0);
    expect(shape.paths).toHaveLength(2);
    expect(shape.paths.map((p) => p.d)).toEqual(['M20.56 96 L50 32', 'M50 32 L79.44 96']);
    expect(shape.paths.map((p) => p.width)).toEqual(['12', '12']);
    /* 두 획이 **다른** 색이다 — 왼쪽 muted, 오른쪽 text. 같아지면 꺾쇠가 한 색이 된다. */
    expect(shape.paths[0]?.stroke).not.toBe(shape.paths[1]?.stroke);
    expect(shape.opacity).toBe('0.12');
    expect(shape.box).toBe('0 0 100 100');
    expect(shape.w).toBe(720);
    expect(shape.hidden).toBe('true');
  });

  test('the two films and the three illustrations are on the page', async ({ page }) => {
    await page.goto('/');
    const films = page.locator('svg[data-rv-film]');
    await expect(films).toHaveCount(5);
    /* 필름 둘은 1600x660, 그림 셋은 520x210 — 참조본의 틀이다. */
    const boxes = await films.evaluateAll((els) =>
      els.map((el) => el.getAttribute('viewBox')),
    );
    expect(boxes.filter((b) => b === '0 0 1600 660')).toHaveLength(2);
    expect(boxes.filter((b) => b === '0 0 520 210')).toHaveLength(3);
    /* 24초 · 12초 — 박자가 참조본 그대로인가. */
    const durations = await films.evaluateAll((els) =>
      els.map((el) => {
        const a = el.querySelector('animate');
        return a?.getAttribute('dur') ?? null;
      }),
    );
    expect(durations.filter((d) => d === '24s')).toHaveLength(2);
    expect(durations.filter((d) => d === '12s')).toHaveLength(3);
  });

  test('nothing is fetched from outside this origin', async ({ page }) => {
    const outside: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
        outside.push(request.url());
      }
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    /* 참조본은 구글 폰트를 링크한다. 그것을 가져오지 않았다는 것이 이 줄이다 —
       서체 하나가 아니라 **바깥 요청 전부**를 센다. */
    expect(outside, `outside request(s): ${outside.join(' , ')}`).toHaveLength(0);
  });

  test('no element uses a monospace font family', async ({ page }) => {
    await page.goto('/');
    const offenders = await page.evaluate(() =>
      Array.from(document.querySelectorAll('*')).map(
        (el) => `${el.tagName.toLowerCase()}|${window.getComputedStyle(el).fontFamily}`,
      ),
    );
    const found = offenders.filter((entry) => MONOSPACE.test(entry));
    expect(found, `monospace font found on: ${found.slice(0, 5).join(' , ')}`).toHaveLength(0);
    const bodyFamily = await page.evaluate(() => window.getComputedStyle(document.body).fontFamily);
    expect(bodyFamily.toLowerCase()).toContain('paperlogy');
  });

  test('direction colour is used nowhere on this page', async ({ page }) => {
    await page.goto('/');
    /* 캐논은 방향색을 **변화값**에만 허용한다. 이 화면에는 변화값이 없다 — 앞 판은
       히트맵을 예외로 뺐는데 그 보드가 없어졌으니 예외도 없다. */
    const hit = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const up = root.getPropertyValue('--up').trim().toLowerCase();
      const down = root.getPropertyValue('--down').trim().toLowerCase();
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll('*'))) {
        const colour = getComputedStyle(el).color.replace(/\s/g, '').toLowerCase();
        if (colour === up || colour === down) out.push(el.tagName.toLowerCase());
      }
      return out;
    });
    expect(hit, 'direction colour used as text on the landing page').toHaveLength(0);
  });

  test('the surface is the dark palette, not the old navy', async ({ page }) => {
    await page.goto('/');
    const tokens = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const pick = (name: string) => root.getPropertyValue(name).trim().toLowerCase();
      return {
        ground: pick('--ground'),
        raised: pick('--raised'),
        accent: pick('--accent'),
        onAccent: pick('--on-accent'),
        text: pick('--text'),
      };
    });
    /* [OWNER D1 2026-11-24]. 이 다섯이 바뀌면 콘솔과 로그인의 면이 같이 갈린다. */
    expect(tokens).toEqual({
      ground: '#121315',
      raised: '#16181b',
      accent: '#f58220',
      onAccent: '#121315',
      text: '#ecebe7',
    });
  });

  test('robots noindex is present', async ({ page }) => {
    for (const route of ['/', '/login']) {
      const response = await page.goto(route);
      const meta = page.locator('meta[name="robots"]');
      await expect(meta).toHaveAttribute('content', /noindex/);
      await expect(meta).toHaveAttribute('content', /nofollow/);
      expect(response?.headers()['x-robots-tag'] ?? '').toContain('noindex');
    }
  });

  test('robots.txt disallows everything', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('User-agent: *');
    expect(body).toContain('Disallow: /');
  });

  test('the console still reads SITE, and SITE says Raven', async ({ page }) => {
    /* `SITE` 는 `/app` 이 읽으므로 이 판에서 지우지 않았다. 보이는 글자만 Raven 이 됐고,
       그 둘이 바닥글에 실제로 서는지는 로그인을 지나야 보인다 ⇒ 여기서는 **상수**를 센다.
       화면에서 세는 것은 오너의 실제 로그인 뒤 일이다. */
    expect(SITE.name).toBe('Raven');
    expect(SITE.copyright).toContain('Raven');
    await page.goto('/');
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the films hold still and nothing flies', async ({ page }) => {
    await page.goto('/');

    /* ★★★ **SMIL 은 CSS 로 멈추지 않는다.** `globals.css` 의 reduced-motion 블록은 CSS
       애니메이션만 얼린다 ⇒ `RvHoldStill` 이 `pauseAnimations()` 를 불러야 필름이 선다.
       이 줄이 그 부품이 실제로 돌았는지를 센다 — 지우면 필름이 조용히 계속 움직인다. */
    const paused = await page.locator('svg[data-rv-film]').evaluateAll((els) =>
      els.map((el) => (el as SVGSVGElement).animationsPaused()),
    );
    expect(paused).toHaveLength(5);
    expect(paused.every(Boolean), 'a film kept running under reduced motion').toBe(true);

    /* 진행 막대는 CSS 라 위 블록이 잡는다 — 멈춘 뒤 **꽉 찬** 상태로 선다. */
    const bar = await page.locator('.rv-bar').first().evaluate((el) => {
      const s = getComputedStyle(el);
      return { name: s.animationName, width: el.getBoundingClientRect().width };
    });
    expect(bar.name).toBe('none');
    expect(bar.width).toBeGreaterThan(0);

    /* 호버 비행도 꺼진다. 울에 커서를 올리고 마크의 애니메이션 이름을 본다. */
    const chapter = page.locator('.rv-chapter').first();
    await chapter.hover();
    const flight = await page
      .locator('.rv-hR')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(flight).toBe('none');
  });

  test('every line is readable, nothing is left at opacity 0', async ({ page }) => {
    await page.goto('/');
    const effectiveOpacity = async (text: string) =>
      page
        .getByText(text, { exact: true })
        .first()
        .evaluate((el) => {
          let node: Element | null = el;
          let min = 1;
          while (node && node !== document.body) {
            min = Math.min(min, Number.parseFloat(window.getComputedStyle(node).opacity));
            node = node.parentElement;
          }
          return min;
        });

    expect(await effectiveOpacity(LANDING.closing.heading)).toBe(1);
    expect(await effectiveOpacity(LANDING.principles.cards[2]?.title ?? '')).toBe(1);
    expect(await effectiveOpacity(LANDING.footer.right)).toBe(1);
  });
});

/* 가로로 안 구르나 — 데스크 셋과 폰 하나. 콘솔의 「창에서 안 구른다」는 **세로** 규칙이고
 * 랜딩에는 걸리지 않는다(읽는 화면이다). 가로는 어느 폭에서도 안 구른다. */
for (const size of [
  { name: '1920', width: 1920, height: 911 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1280', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
]) {
  test.describe(`width ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('no horizontal scroll', async ({ page }) => {
      await page.goto('/');
      const measured = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(measured.scrollWidth).toBeLessThanOrEqual(measured.innerWidth + 1);
    });
  });
}
