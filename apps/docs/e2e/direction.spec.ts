import { expect, test } from '@playwright/test';

import { gotoHydrated } from './hydrated';

const right = '14px';
const left = '-14px';

// Vite rewrites selectors older browsers lack, so only a built page shows what
// an app gets.
for (const { lang, page: pageDir, part, thumb } of [
  { lang: 'en', page: 'ltr', part: '', thumb: right },
  { lang: 'ar', page: 'rtl', part: '', thumb: left },
  { lang: '', page: 'rtl', part: '', thumb: left },
  { lang: 'ar', page: 'rtl', part: 'ltr', thumb: right },
  { lang: 'en', page: 'ltr', part: 'rtl', thumb: left },
  { lang: 'en', page: '', part: '', thumb: right },
  { lang: 'ar', page: 'rtl', part: 'ltr rtl', thumb: left },
]) {
  test(`a switch follows dir="${part}" in a page with dir="${pageDir}" lang="${lang}"`, async ({
    page,
  }) => {
    await gotoHydrated(page, '/docs/components/switch');
    const field = page.locator('[data-slot=switch-field]').first();
    await field.getByRole('switch').check({ force: true });
    await field.evaluate(
      (element, [dir = '', language = '', own = '']) => {
        const root = document.documentElement;
        for (const parent of document.querySelectorAll('[dir]')) {
          parent.removeAttribute('dir');
        }
        if (dir) root.dir = dir;
        root.lang = language;
        let around = element.parentElement;
        for (const next of own.split(' ').toReversed()) {
          if (next) around?.setAttribute('dir', next);
          around = around?.parentElement ?? null;
        }
      },
      [pageDir, lang, part],
    );
    // The thumb slides from where it was, which the check would accept.
    await field.evaluate((element) =>
      Promise.all(
        element
          .getAnimations({ subtree: true })
          .map(({ finished }) => finished),
      ),
    );
    await expect(field.locator('[data-slot=switch-thumb]')).toHaveCSS(
      'translate',
      thumb,
    );
  });
}
