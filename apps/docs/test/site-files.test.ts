import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { siteUrl } from '#/lib/site';
import { staticPages } from '#/lib/static-pages';

import { byPath, client, pages, read, visibleText } from './pages';

// Listed here rather than read from staticPages, so dropping an entry there
// fails instead of removing its own check.
const unlinkedFiles = [
  '404.html',
  'api/search.json',
  'llms.txt',
  'llms-full.txt',
  'sitemap.xml',
];

function titles(html: string) {
  return html
    .matchAll(/<title>(.*?)<\/title>/gu)
    .map(([, text]) => text)
    .toArray();
}

describe('prerendered site files', () => {
  it('prerenders every unlinked route', () => {
    expect(staticPages.map((page) => page.file)).toEqual(unlinkedFiles);
  });

  it.each(unlinkedFiles)('prerenders %s', (file) => {
    expect(existsSync(path.join(client, file))).toBe(true);
  });

  it('prerenders a 404 page for the host', () => {
    expect(visibleText('404.html')).toContain('Not Found');
    expect(titles(read('404.html'))).toEqual(['Page not found | oakoss/ui']);
  });

  it('lists every page in the sitemap by the address the host serves', () => {
    expect(read('robots.txt')).toContain(`Sitemap: ${siteUrl}/sitemap.xml`);
    const listed = read('sitemap.xml')
      .matchAll(/<loc>(.*?)<\/loc>/gu)
      .map(([, url = '']) => url)
      .toArray();
    const served = ['index.html', ...pages.map(({ html }) => html)].map(
      (file) => `${siteUrl}/${file.replace(/index\.html$/u, '')}`,
    );
    expect(listed.toSorted(byPath)).toEqual(served.toSorted(byPath));
  });

  it('bakes each page and the sidebar into static files for client navigation', () => {
    const cache = path.join(client, '__tsr/staticServerFnCache');
    expect(readdirSync(cache)).toHaveLength(pages.length + 1);
  });
});

describe('page head', () => {
  it.each(pages)('titles and describes $slug', ({ html, source }) => {
    const title = /^title: (.+)$/mu.exec(readFileSync(source, 'utf-8'))?.[1];
    expect(titles(read(html))).toEqual([`${title} | oakoss/ui`]);
    expect(read(html)).toMatch(/<meta content="[^"]+" name="description"/u);
  });

  const icons = read('index.html')
    .matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon)"[^>]*>/gu)
    .map(([tag]) =>
      Object.fromEntries(
        tag
          .matchAll(/([\w-]+)="([^"]*)"/gu)
          .map(([, name, value]) => [name, value]),
      ),
    )
    .toArray();

  it('links the ico, then the svg, then the touch icon', () => {
    // `sizes` on the ico keeps SVG-capable browsers on the SVG.
    expect(icons).toEqual([
      { href: '/favicon.ico', rel: 'icon', sizes: '32x32' },
      { href: '/favicon.svg', rel: 'icon', type: 'image/svg+xml' },
      { href: '/apple-touch-icon.png', rel: 'apple-touch-icon' },
    ]);
  });

  it.each(icons)('ships $href', ({ href }) => {
    const file = path.join(client, String(href));
    expect(existsSync(file)).toBe(true);
  });
});
