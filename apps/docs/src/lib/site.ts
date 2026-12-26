export const appName = 'oakoss/ui';
export const docsRoute = '/docs';
export const githubUrl = 'https://github.com/oakoss/ui';
// The host compresses a file by its extension; without one, the 3 MB index was
// sent whole.
export const searchIndexPath = '/api/search.json';
// The deployed site, as wrangler.jsonc's custom domain serves it.
export const siteUrl = 'https://ui.oakoss.dev';

// Inverse of markdownUrl: the page slugs for a Markdown URL's segments.
export function decodeMarkdownUrl(segments: string[]) {
  const slugs = segments.map((segment, i) =>
    i === segments.length - 1 ? segment.replace(/\.md$/u, '') : segment,
  );
  return slugs.length === 1 && slugs[0] === 'index' ? [] : slugs;
}

// The Markdown version of a docs page; the index page is /docs/index.md.
export function markdownUrl(slugs: string[]) {
  return `${docsRoute}/${slugs.length === 0 ? 'index' : slugs.join('/')}.md`;
}

// A page's name in browser tabs and search results.
export function pageTitle(title: string) {
  return `${title} | ${appName}`;
}
