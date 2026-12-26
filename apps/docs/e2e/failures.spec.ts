import { expect, test } from '@playwright/test';

import { gotoHydrated } from './hydrated';

test('a page that fails to load keeps the sidebar', async ({ page }) => {
  await gotoHydrated(page, '/docs/components/button');
  // As when a later deploy has replaced every chunk not loaded yet; chunk
  // names are the bundler's, so none is named here.
  const aborted: string[] = [];
  await page.route('**/assets/*.js', (route) => {
    aborted.push(route.request().url());
    return route.abort();
  });
  const sidebar = page.getByRole('complementary');
  await sidebar.getByRole('link', { name: 'Text Field' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'This page couldn’t load' }),
  ).toBeVisible();
  expect(aborted, 'no chunk request was blocked').not.toHaveLength(0);
  await expect(
    sidebar.getByRole('link', { exact: true, name: 'Checkbox' }),
  ).toBeVisible();
  await expect(
    page.getByText('The site may have been updated since you opened it.'),
  ).toBeVisible();
  await page.unroute('**/assets/*.js');
  await page.getByRole('button', { name: 'Reload the page' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Text Field' }),
  ).toBeVisible();
  // The heading is prerendered, so only hydration shows the reload recovered.
  await expect(page.locator('html[data-hydrated]')).toBeAttached();
});

test('a page whose data fails to load offers no reload', async ({ page }) => {
  await gotoHydrated(page, '/docs/components/button');
  await page.route('**/__tsr/staticServerFnCache/**', (route) => route.abort());
  await page
    .getByRole('complementary')
    .getByRole('link', { name: 'Text Field' })
    .click();
  await expect(
    page.getByText('Something went wrong showing this page.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Reload the page' }),
  ).toHaveCount(0);
});

test('docs opened without the sidebar data say so', async ({ page }) => {
  await page.goto('/');
  // A click before hydration would load the docs page from the server.
  await page.waitForLoadState('networkidle');
  await page.route('**/__tsr/staticServerFnCache/**', (route) => route.abort());
  await page.getByRole('link', { name: 'Get started' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'The docs couldn’t load' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('The docs couldn’t load | oakoss/ui');
  await page.getByRole('button', { name: 'Reload the page' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Introduction' }),
  ).toBeVisible();
});

test('a Code tab whose source fails to load keeps the page', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/components/button');
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.getByRole('tab', { name: 'Code' }).first().click();
  await expect(page.getByRole('alert')).toContainText(
    'The code couldn’t be shown.',
  );
  await expect(
    page.getByRole('heading', { level: 1, name: 'Button' }),
  ).toBeVisible();
});

// The introduction is /docs, so /docs/index is as unknown as any other.
for (const url of ['/docs/does-not-exist', '/docs/index']) {
  test(`${url} shows the 404 page`, async ({ page }) => {
    const response = await page.goto(url);
    expect(response?.status()).toBe(404);
    // The 404 page hydrates and runs the docs loader, which must keep it.
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Not Found')).toBeVisible();
    await expect(page).toHaveTitle('Page not found | oakoss/ui');
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
  });
}
