import { createFileRoute } from '@tanstack/react-router';

import { siteUrl } from '#/lib/site';
import { source } from '#/lib/source';

// TanStack Start's own sitemap would list every crawled address, section links
// and Markdown files included, each as changed on the day of the build.
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        new Response(sitemap(), {
          headers: { 'Content-Type': 'application/xml' },
        }),
    },
  },
});

// The host redirects a page's address to the one with a trailing slash.
function sitemap() {
  const paths = ['/', ...source.getPages().map((page) => `${page.url}/`)];
  const urls = paths.map((path) => `<url><loc>${siteUrl}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
