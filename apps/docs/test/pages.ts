import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const client = path.join(import.meta.dirname, '../dist/client');
const content = path.join(import.meta.dirname, '../content/docs');

type ContentPage = {
  html: string;
  markdown: string;
  slug: string;
  source: string;
};

export function byPath(a: string, b: string) {
  return a.localeCompare(b);
}

// A built file's text.
export function read(file: string) {
  return readFileSync(path.join(client, file), 'utf-8');
}

// Text a visitor sees, without the hydration payload in <script> tags.
export function visibleText(file: string) {
  return read(file)
    .replaceAll(/<script[\s\S]*?<\/script>/gu, '')
    .replaceAll(/<[^>]+>/gu, ' ');
}

function contentPages(dir = content, prefix = ''): ContentPage[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const slug = path.join(prefix, entry.name.replace(/\.mdx$/u, ''));
    if (entry.isDirectory()) {
      return contentPages(path.join(dir, entry.name), slug);
    }
    if (!entry.name.endsWith('.mdx')) return [];
    return {
      html: slug === 'index' ? 'docs/index.html' : `docs/${slug}/index.html`,
      markdown: `docs/${slug}.md`,
      slug,
      source: path.join(dir, entry.name),
    };
  });
}

// Each content page with its source file and the files it prerenders to.
export const pages = contentPages();
