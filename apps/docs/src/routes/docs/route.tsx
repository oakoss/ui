import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';
import { useFumadocsLoader } from 'fumadocs-core/source/client';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';

import { docsOptions } from '#/components/layout';
import { source } from '#/lib/source';

// The sidebar around every docs page, which stays when a page fails to load.
export const Route = createFileRoute('/docs')({
  component: Layout,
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
