import { createFileRoute } from '@tanstack/react-router';
import { createFromSource } from 'fumadocs-core/search/server';

import { source } from '#/lib/source';

const server = createFromSource(source, { language: 'english' });

// Prerendered as a static index that the browser searches; see search.tsx.
export const Route = createFileRoute('/api/search.json')({
  server: { handlers: { GET: () => server.staticGET() } },
});
