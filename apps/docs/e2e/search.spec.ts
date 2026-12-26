import { expect, type Page, test } from '@playwright/test';

import { gotoHydrated } from './hydrated';

async function search(page: Page) {
  await gotoHydrated(page, '/docs');
  await page
    .getByRole('button', { name: /search/iu })
    .first()
    .click();
  await page.getByRole('combobox', { name: 'Search' }).fill('validation');
}

test('search finds a component page', async ({ page }) => {
  await search(page);
  await expect(
    page.getByRole('option').filter({ hasText: 'Text Field' }).first(),
  ).toBeVisible();
});

test('search says when its index fails to load', async ({ page }) => {
  await page.route('**/api/search.json', (route) => route.abort());
  await search(page);
  await expect(page.getByText('Search failed')).toBeVisible();
});
