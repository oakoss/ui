import {
  createFileRoute,
  type ErrorComponentProps,
  Link,
  notFound,
  rootRouteId,
} from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  EditOnGitHub,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { BookOpen, Code } from 'lucide-react';
import { Suspense, use, useEffect } from 'react';

import { useMDXComponents } from '#/components/mdx';
import { tocSlots } from '#/components/toc-slots';
import { itemSourceUrl } from '#/lib/registry';
import { markdownUrl, pageTitle } from '#/lib/site';
import { docsClient, source } from '#/lib/source';

export const Route = createFileRoute('/docs/$')({
  component: Page,
  errorComponent: PageError,
  head: ({ loaderData }: { loaderData?: PageData }) => ({
    meta: loaderData && [
      { title: pageTitle(loaderData.title) },
      { content: loaderData.description, name: 'description' },
    ],
  }),
  loader: async ({ params }) => {
    const slugs = params._splat?.split('/').filter(Boolean) ?? [];
    // The 404 page hydrates on unknown URLs; with no baked data for them, the
    // static loader fetch would fail and replace it with an error.
    const page = clientPage(slugs);
    if (page === undefined) throw notFound({ routeId: rootRouteId });
    const [data] = await Promise.all([
      serverLoader({ data: slugs }),
      page.preload(),
    ]);
    return data;
  },
});

const serverLoader = createServerFn({ method: 'GET' })
  .validator((slugs: string[]) => slugs)
  // Bakes each page's result into a static file at prerender time, so client
  // navigation works without a server.
  .middleware([staticFunctionMiddleware])
  .handler(({ data: slugs }) => {
    const page = source.getPage(slugs);
    if (!page) throw notFound();

    const { description, item, reactAria, title } = page.data;
    return {
      description,
      markdownUrl: markdownUrl(page.slugs),
      reactAria,
      slugs: page.slugs,
      sourceUrl: item === undefined ? undefined : itemSourceUrl(item),
      title,
    };
  });

type PageData = Awaited<ReturnType<typeof serverLoader>>;

// The browser has each page's content by file path, and no list of pages.
function clientPage(slugs: string[]) {
  return (
    docsClient.getPage(`${slugs.join('/')}.mdx`) ??
    docsClient.getPage([...slugs, 'index.mdx'].join('/'))
  );
}

function Content({
  description,
  markdownUrl,
  reactAria,
  slugs,
  sourceUrl,
  title,
}: PageData) {
  // End-to-end tests wait for this: clicks and typing before hydration are lost.
  useEffect(() => {
    document.documentElement.dataset.hydrated = '';
  }, []);

  const page = clientPage(slugs);
  if (!page) throw new Error(`unknown page: ${slugs.join('/')}`);

  const { toc } = use(page.load());
  const MDX = page.body;

  return (
    <DocsPage slots={{ toc: tocSlots }} toc={toc}>
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <div className="-mt-4 flex flex-row flex-wrap items-center gap-2 border-b pb-6">
        {sourceUrl === undefined ? null : (
          <EditOnGitHub href={sourceUrl}>
            <Code className="size-3.5" />
            Source
          </EditOnGitHub>
        )}
        {reactAria === undefined ? null : (
          <EditOnGitHub href={reactAria}>
            <BookOpen className="size-3.5" />
            React Aria
          </EditOnGitHub>
        )}
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} />
      </div>
      <DocsBody>
        <MDX components={useMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

function Page() {
  const data = Route.useLoaderData();

  return (
    <>
      {/* Lets the prerender crawler find each page's Markdown version. */}
      <Link hidden to={data.markdownUrl} />
      <Suspense>
        <Content {...data} />
      </Suspense>
    </>
  );
}

// A page that fails, such as one whose chunk a later deploy replaced.
function PageError({ error }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : String(error);
  // Reloading fixes only a failed chunk import, which each browser words
  // differently (Chromium and Firefox, then Safari).
  const isStale =
    /dynamically imported module|Importing a module script failed/u.test(
      message,
    );
  return (
    <DocsPage>
      <title>{pageTitle('This page couldn’t load')}</title>
      <DocsTitle>This page couldn’t load</DocsTitle>
      <DocsDescription>
        {isStale
          ? 'The site may have been updated since you opened it.'
          : 'Something went wrong showing this page.'}
      </DocsDescription>
      <DocsBody>
        {isStale ? (
          <p>
            <button
              className="underline"
              onClick={() => location.reload()}
              type="button"
            >
              Reload the page
            </button>{' '}
            or pick another page from the sidebar.
          </p>
        ) : (
          <p>Pick another page from the sidebar.</p>
        )}
        {import.meta.env.DEV ? (
          <pre>{error instanceof Error ? error.stack : message}</pre>
        ) : null}
      </DocsBody>
    </DocsPage>
  );
}
