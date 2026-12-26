import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';
import { useFumadocsLoader } from 'fumadocs-core/source/client';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { HomeLayout } from 'fumadocs-ui/layouts/home';

import { baseOptions, docsOptions } from '#/components/layout';
import { ReloadButton } from '#/components/reload-button';
import { pageTitle } from '#/lib/site';
import { source } from '#/lib/source';

// The sidebar around every docs page, which stays when a page fails to load.
export const Route = createFileRoute('/docs')({
  component: Layout,
  errorComponent: LayoutError,
  loader: () => serverLoader(),
  // The page tree is the same for every page.
  staleTime: Infinity,
});

const serverLoader = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .handler(async () => ({
    pageTree: await source.serializePageTree(source.getPageTree()),
  }));

function Layout() {
  const { pageTree } = useFumadocsLoader(Route.useLoaderData());
  return (
    <DocsLayout {...docsOptions()} tree={pageTree}>
      <Outlet />
    </DocsLayout>
  );
}

// Entering the docs from another page without the sidebar's data.
function LayoutError() {
  return (
    <HomeLayout {...baseOptions()}>
      <title>{pageTitle('The docs couldn’t load')}</title>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-semibold">The docs couldn’t load</h1>
        <p className="text-fd-muted-foreground">Something went wrong.</p>
        <ReloadButton />
      </div>
    </HomeLayout>
  );
}
