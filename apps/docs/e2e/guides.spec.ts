import { expect, type Locator, type Page, test } from '@playwright/test';

import { gotoHydrated } from './hydrated';

test('the localization demo flips direction and translates strings', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/localization');
  const demo = page.getByTestId('localized');
  await expect(demo).toHaveAttribute('dir', 'ltr');
  await expect(
    demo.getByRole('button', { name: 'Clear search' }),
  ).toBeAttached();

  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(demo).toHaveAttribute('dir', 'rtl');
  await expect(demo).toHaveAttribute('lang', 'ar-EG');
  // The app's own string, passed as a prop.
  const email = demo.getByRole('textbox', { name: 'البريد الإلكتروني' });
  await expect(email).toBeVisible();
  // A component's own string, from StringsProvider.
  await demo.getByRole('button', { name: 'حفظ' }).click();
  await expect(email).toHaveAccessibleDescription('أدخل قيمة.');
  // React Aria's built-in string, translated with no work from the app.
  await expect(demo.getByRole('button', { name: 'مسح البحث' })).toBeAttached();
  // Logical padding: the search input's end padding (room for the clear
  // button) moves to the left in RTL.
  const padding = await demo
    .getByRole('searchbox', { name: 'بحث' })
    .evaluate((input) => {
      const style = getComputedStyle(input);
      return { left: style.paddingLeft, right: style.paddingRight };
    });
  expect(padding).toEqual({ left: '36px', right: '10px' });
});

test('the TanStack Form demo validates, shows server errors and submits', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/tanstack-form');
  const name = page.getByRole('textbox', { name: 'Name' });
  const email = page.getByRole('textbox', { name: 'Email' });
  const submit = page.getByRole('button', { name: 'Sign up' });

  // Nothing validates before the first submit. A browser-invalid email still
  // reaches TanStack Form, so validationBehavior="aria" kept the submit going.
  await name.fill('A');
  await email.fill('nope');
  await expect(name).not.toHaveAttribute('aria-invalid');
  await submit.click();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  // TanStack Form's errors land after the submit; Form waits for them.
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription(
    'Enter at least 2 characters.',
  );
  await expect(email).toHaveAccessibleDescription(/Enter a valid email\./u);

  // After a submit, fixing a field clears its error as the user types, and
  // leaves the other field's error alone once async checks settle.
  await name.fill('Ada');
  await expect(name).not.toHaveAttribute('aria-invalid');
  await page.waitForTimeout(1000);
  await expect(email).toHaveAttribute('aria-invalid', 'true');

  await email.fill('taken@example.com');
  await expect(email).toHaveAccessibleDescription(
    /This email is already registered\./u,
  );

  // A taken email blocks the submit.
  await submit.click();
  await page.waitForTimeout(1000);
  await expect(page.getByText(/Signed up as/u)).toHaveCount(0);

  await email.fill('ada@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid');
  // One submit sent while Form is pending doesn't get past it.
  const submits = await countSubmits(page);
  await submit.click();
  await expect(submit).toHaveAttribute('data-pending', 'true');
  await submit.evaluate((button) => button.closest('form')?.requestSubmit());
  await expect(page.getByText('Signed up as Ada.')).toBeVisible();
  await expect(submit).not.toHaveAttribute('data-pending');
  await expect(submits).toHaveAttribute('data-submits', '1');
});

// Counts, on the body, the submits that reach the window.
async function countSubmits(page: Page) {
  await page.evaluate(() => {
    const { body } = document;
    body.dataset.submits = '0';
    addEventListener('submit', () => {
      body.dataset.submits = String(Number(body.dataset.submits) + 1);
    });
  });
  return page.locator('body');
}

async function leaveForm(page: Page) {
  await gotoHydrated(page, '/docs/guides/tanstack-form');
  const segment = (name: RegExp) => page.getByRole('spinbutton', { name });
  return {
    endDay: segment(/^day, End Date, Leave/u),
    reviewDay: segment(/^day, Manager review by/u),
    reviewMonth: segment(/^month, Manager review by/u),
    startMonth: segment(/^month, Start Date, Leave/u),
    submit: page.getByRole('button', { name: 'Request leave' }),
    type: async (target: Locator, digits: string) => {
      await target.click();
      await page.keyboard.type(digits);
    },
  };
}

test('the TanStack Form date demo checks the leave dates', async ({ page }) => {
  const { endDay, startMonth, submit, type } = await leaveForm(page);

  await submit.click();
  await expect(startMonth).toHaveAccessibleDescription(/Pick your dates\./u);

  // React Aria's own reversed-range check yields to isInvalid, so the schema
  // carries it.
  await type(startMonth, '0314202603132026');
  await expect(startMonth).toHaveAccessibleDescription(
    /End on or after the first day\./u,
  );
  await type(endDay, '14');
  await expect(startMonth).not.toHaveAttribute('aria-invalid');
  await type(endDay, '28');
  await expect(startMonth).toHaveAccessibleDescription(
    /Take 14 days at most\./u,
  );
  await type(endDay, '27');
  await expect(startMonth).not.toHaveAttribute('aria-invalid');
});

test('the TanStack Form date demo checks the review date and submits ISO strings', async ({
  page,
}) => {
  const { reviewDay, reviewMonth, startMonth, submit, type } =
    await leaveForm(page);

  await type(startMonth, '0314202603162026');
  await submit.click();
  await expect(reviewMonth).toHaveAccessibleDescription(
    /Pick a review date\./u,
  );
  // On the first day, so the rule compares with the start, not the end.
  await type(reviewMonth, '03142026');
  await expect(reviewMonth).toHaveAccessibleDescription(
    /Review before the leave starts\./u,
  );
  await type(reviewDay, '13');
  await expect(reviewMonth).not.toHaveAttribute('aria-invalid');
  await submit.click();
  await expect(
    page.getByText('Requested 2026-03-14 to 2026-03-16.'),
  ).toBeVisible();
});

test('the dates guide demo prints each conversion of the value', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/dates');
  const values = page.locator('dd');
  await expect(values).toHaveText([
    '2026-03-14T09:30:00-04:00[America/New_York]',
    '2026-03-14T13:30:00.000Z',
    '2026-03-14T13:30:00.000Z',
  ]);
  await page.getByRole('spinbutton', { name: /^hour, Meeting/u }).click();
  await page.keyboard.press('ArrowUp');
  await expect(values).toHaveText([
    '2026-03-14T10:30:00-04:00[America/New_York]',
    '2026-03-14T14:30:00.000Z',
    '2026-03-14T14:30:00.000Z',
  ]);
});

test('the person picker recovers from a failed search and adds someone', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/long-lists');
  const field = page.getByRole('combobox', { name: 'Person' });
  await field.fill('smith  jo ');
  await page
    .getByRole('option', { name: 'John Smith' })
    .filter({ hasText: 'Leeds' })
    .click();
  await expect(field).toHaveValue('John Smith');
  await expect(field).toHaveAccessibleDescription(/1871–1938 · Leeds/u);

  // A failed search, then leaving the field, keeps the chosen person.
  const offline = page.getByRole('switch', { name: 'Go offline' });
  await offline.focus();
  await page.keyboard.press('Space');
  await field.fill('mary');
  const retry = page.getByRole('option', { name: /Try again/u });
  await expect(retry).toBeVisible();
  await field.press('Escape');
  await expect(field).toHaveValue('John Smith');

  // A failed save keeps the dialog and what was typed.
  const add = page.getByRole('button', { name: 'Add someone new' });
  await add.press('Enter');
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Bo Brandt');
  const born = page.getByRole('textbox', { name: 'Born' });
  const died = page.getByRole('textbox', { name: 'Died' });
  const place = page.getByRole('textbox', { name: 'Place' });
  await born.fill('1880');
  await died.fill('1851');
  await place.fill('Bremen');
  await place.press('Enter');
  await expect(died).toHaveAccessibleDescription(/before Born/u);
  await died.fill('1951');
  await place.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Couldn’t save.');
  await expect(name).toHaveValue('Bo Brandt');
  await page.keyboard.press('Escape');
  await expect(add).toBeFocused();

  await offline.focus();
  await page.keyboard.press('Space');
  await add.press('Enter');
  await name.fill('Bo Brandt');
  await born.fill('1880');
  await place.fill('Bremen');
  await place.press('Enter');
  // Escape doesn't close the dialog on a save that's still running.
  await page.keyboard.press('Escape');
  await expect(name).toBeVisible();
  await expect(field).toHaveValue('Bo Brandt');
  await expect(field).toHaveAccessibleDescription(/Born 1880 · Bremen/u);
  await expect(add).toBeFocused();

  await add.press('Enter');
  await name.fill('Bo Brandt');
  await born.fill('1902');
  await died.fill('1976');
  await place.fill('Boston');
  await place.press('Enter');
  await expect(field).toHaveAccessibleDescription(/1902–1976 · Boston/u);
});

test('the uncertain dates guide saves the word with a typed date', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/uncertain-dates');
  const field = page.getByRole('textbox', { name: 'Date of birth' });
  const saved = page.locator('pre', { hasText: '"text"' }).first();
  const line = page.locator('[data-slot=partial-date-line]').first();
  await field.fill('abt 1902');
  await expect(line).toHaveText('About 1902');
  await expect(saved).toContainText('"kind": "about"');

  await field.fill('between 1880 and 1885');
  await expect(line).toHaveText('Between 1880 and 1885');
  await expect(saved).toContainText(/"latest": \{\s+"year": 1885/u);
  await field.fill('between 1885 and 1880');
  await expect(field).toHaveAccessibleDescription(/earlier date first/u);

  await field.fill('before 3/4/1902');
  await page.getByRole('button', { name: 'Before April 3, 1902' }).click();
  await expect(saved).toContainText('"kind": "before"');

  await field.fill('between 5 January and 10 February 1880');
  await expect(line).toHaveText('Kept as written');
  await field.fill('the week before Easter');
  await expect(line).toHaveText('Kept as written');
  await expect(field).not.toHaveAttribute('aria-invalid');
});

test('the uncertain dates menu keeps both dates of a between', async ({
  page,
}) => {
  await gotoHydrated(page, '/docs/guides/uncertain-dates');
  const kind = page.getByRole('button', { name: /How sure/u });
  const choose = async (name: string) => {
    await kind.click();
    await page.getByRole('option', { exact: true, name }).click();
  };
  const saved = page.locator('pre', { hasText: '"text"' }).last();
  await choose('Between');
  await page.getByRole('textbox', { name: 'Earliest date' }).fill('1880');
  await expect(saved).toContainText('"text": ""');
  const latest = page.getByRole('textbox', { name: 'Latest date' });
  await latest.fill('1870');
  await expect(latest).toHaveAccessibleDescription(/after the earliest/u);
  await latest.fill('1885');
  await expect(saved).toContainText('"text": "Between 1880 and 1885"');

  await choose('About');
  await expect(latest).toBeHidden();
  await expect(saved).toContainText('"text": "About 1880"');
  await expect(saved).toContainText('"latest": null');
  await choose('Between');
  await expect(latest).toHaveValue('1885');
});
