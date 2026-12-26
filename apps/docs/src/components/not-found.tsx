import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { DefaultNotFound } from 'fumadocs-ui/layouts/home/not-found';

import { baseOptions } from '#/components/layout';
import { pageTitle } from '#/lib/site';

// It titles itself, since the router takes no page's head for an unknown URL.
export function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <title>{pageTitle('Page not found')}</title>
      <DefaultNotFound />
    </HomeLayout>
  );
}
