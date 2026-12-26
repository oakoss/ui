import { Toaster } from '@oakoss/ui/components/ui/feedback/toast/toast';
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { RootProvider } from 'fumadocs-ui/provider/tanstack';
import { themeOptions } from 'virtual:theme-options';

import { IconProvider } from '#/components/icon-resolver';
import { StaticSearchDialog } from '#/components/search';
import { appName } from '#/lib/site';
import { themeScript } from '#/lib/theme-state';
import appCss from '#/styles/app.css?url';

export const Route = createRootRoute({
  component: RootComponent,
  head: () => ({
    links: [
      { href: appCss, rel: 'stylesheet' },
      { href: '/favicon.ico', rel: 'icon', sizes: '32x32' },
      { href: '/favicon.svg', rel: 'icon', type: 'image/svg+xml' },
      { href: '/apple-touch-icon.png', rel: 'apple-touch-icon' },
    ],
    meta: [
      { charSet: 'utf-8' },
      { content: 'width=device-width, initial-scale=1', name: 'viewport' },
      { title: appName },
    ],
    // Applies the chosen theme before paint, so the previews don't flash
    // the default.
    scripts: [{ children: themeScript(themeOptions) }],
  }),
});

function RootComponent() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-screen flex-col">
        {/* A single-key shortcut nobody can turn off fails WCAG 2.1.4. */}
        <RootProvider
          search={{ SearchDialog: StaticSearchDialog }}
          theme={{ hotKey: false }}
        >
          <IconProvider>
            <Outlet />
            <Toaster />
          </IconProvider>
        </RootProvider>
        <Scripts />
      </body>
    </html>
  );
}
