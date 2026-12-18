import { expect, test } from '@playwright/test';
import { CONSOLE, LOGIN } from '../src/content';
import modules from '../src/data/modules.json';
import { TEST_EMAIL, TEST_PASSWORD } from './env';

/*  ⚠ 2026-11-24: 실패 글을 집는 자가 `#login-error` 에서 **알림 영역**으로 바뀌었다.
    로그인 화면이 Astryx `login-sso` 틀로 다시 서면서 그 글이 `TextInput` 의
    `status` 로 들어갔고(`FieldStatus` 가 `aria-live` 를 들고 있어 읽히기도 한다)
    그 자리의 id 는 부품이 짓는다. 그리고 그 글은 **두 자리에 선다** — 보이는
    `.astryx-field-status` 와 Astryx 가 몸통 끝에 두는 `role="alert"` live 영역이다
    (그래서 글자로 집으면 strict mode 가 둘을 물고 죽는다 — 실측).
    ⇒ **ARIA 로만 집는다**: 부품 클래스 이름은 판이 올라가면 바뀌고 역할은 안 바뀐다.
      ① 비밀번호 칸이 `aria-invalid` 가 된다 ② 그 글을 든 `role="alert"` 가 **하나** 있다.
    ⚠ `getByRole('alert')` 를 그냥 쓰면 Next 의 `__next-route-announcer__`(빈 alert)까지
      물어 strict mode 가 죽는다 — 그래서 글자로 **걸러서** 수를 센다(실측).
    세우는 사실은 그대로다 — **틀린 비밀번호가 거절되고 그 글이 읽힌다.** */

test.describe('the gate', () => {
  test('/app without a session redirects to /login with next', async ({ page }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
    await expect(page.getByRole('heading', { name: LOGIN.title })).toBeVisible();
  });

  test('a nested /app path keeps where it was going', async ({ page }) => {
    await page.goto('/app/anything');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fanything$/);
  });

  test('the login notice names the administrator address', async ({ page }) => {
    await page.goto('/login');
    await expect(
      page.getByText('This system is for authorized users only.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByText('Activity may be monitored and recorded.', { exact: false })).toBeVisible();
    await expect(page.getByText('Access requests:', { exact: false })).toBeVisible();
    await expect(page.getByRole('link', { name: LOGIN.forgot })).toBeVisible();
  });

  test('a wrong password shows an error and stays on /login', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(LOGIN.emailLabel).fill(TEST_EMAIL);
    await page.getByLabel(LOGIN.passwordLabel).fill('not-the-password-0000');
    await page.getByRole('button', { name: LOGIN.submit }).click();

    await expect(page.getByLabel(LOGIN.passwordLabel)).toHaveAttribute('aria-invalid', 'true');
    await expect(
      page.getByRole('alert').filter({ hasText: LOGIN.errorCredentials }),
    ).toHaveCount(1);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: LOGIN.title })).toBeVisible();
  });

  test('a failed attempt keeps the email and drops the password', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(LOGIN.emailLabel).fill(TEST_EMAIL);
    await page.getByLabel(LOGIN.passwordLabel).fill('not-the-password-0000');
    await page.getByRole('button', { name: LOGIN.submit }).click();
    await expect(page.getByLabel(LOGIN.passwordLabel)).toHaveAttribute('aria-invalid', 'true');
    await expect(
      page.getByRole('alert').filter({ hasText: LOGIN.errorCredentials }),
    ).toHaveCount(1);

    // The address survives, so a mistyped password does not cost you both.
    await expect(page.getByLabel(LOGIN.emailLabel)).toHaveValue(TEST_EMAIL);
    // The password does not survive, and is never sent back to the browser.
    await expect(page.getByLabel(LOGIN.passwordLabel)).toHaveValue('');
  });

  test('an unknown email is refused the same way', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(LOGIN.emailLabel).fill('nobody@argus.local');
    await page.getByLabel(LOGIN.passwordLabel).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: LOGIN.submit }).click();

    // The same message either way: the form does not reveal who is on the list.
    await expect(page.getByLabel(LOGIN.passwordLabel)).toHaveAttribute('aria-invalid', 'true');
    await expect(
      page.getByRole('alert').filter({ hasText: LOGIN.errorCredentials }),
    ).toHaveCount(1);
    await expect(page).toHaveURL(/\/login/);
  });

  test('the test user signs in and the console lists the real modules', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(LOGIN.emailLabel).fill(TEST_EMAIL);
    await page.getByLabel(LOGIN.passwordLabel).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: LOGIN.submit }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { name: CONSOLE.title, level: 1 })).toBeVisible();

    // One panel per module in the generated catalogue, with its source path.
    for (const entry of modules) {
      await expect(page.locator(`#module-${entry.id}`)).toHaveCount(1);
      await expect(page.getByRole('heading', { name: entry.name, level: 2 })).toBeVisible();
      await expect(page.getByText(`Source: ${entry.path}`, { exact: true })).toBeVisible();
    }

    // Panels are empty on purpose, and say so rather than showing a figure.
    const empties = page.getByText(CONSOLE.emptyPanel, { exact: true });
    await expect(empties).toHaveCount(modules.length);

    // Presence is read from the filesystem, not asserted by hand.
    const inRepo = modules.filter((m) => m.present).length;
    await expect(page.getByText(CONSOLE.presentLabel, { exact: true })).toHaveCount(inRepo);

    // robots noindex on the protected route too.
    const meta = page.locator('meta[name="robots"]');
    await expect(meta).toHaveAttribute('content', /noindex/);
  });

  test('redirects back to where it was going after signing in', async ({ page }) => {
    await page.goto('/app/tools');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Ftools$/);

    await page.getByLabel(LOGIN.emailLabel).fill(TEST_EMAIL);
    await page.getByLabel(LOGIN.passwordLabel).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: LOGIN.submit }).click();

    // /app/tools is not a route, so a 404 from the app is the correct outcome -
    // what matters is that the gate sent the request on to where it asked for,
    // instead of swallowing it.
    await expect(page).toHaveURL(/\/app\/tools$/);
  });

  test('signing out closes the console again', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(LOGIN.emailLabel).fill(TEST_EMAIL);
    await page.getByLabel(LOGIN.passwordLabel).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: LOGIN.submit }).click();
    await expect(page).toHaveURL(/\/app$/);

    await page.getByRole('button', { name: CONSOLE.signOut }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/app');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
  });
});
