import { MINIMAL_VIEWPORTS, type ViewportMap } from 'storybook/viewport';

export const viewports = {
  ...MINIMAL_VIEWPORTS,
  phone: {
    name: 'Phone',
    styles: { height: '900px', width: '375px' },
    type: 'mobile',
  },
} satisfies ViewportMap;

// A story's globals that run it, its Visual capture included, at a phone's
// size, upright even when the toolbar has rotated the last one.
export const phoneViewport = {
  viewport: {
    isRotated: false,
    value: 'phone' satisfies keyof typeof viewports,
  },
};

export async function atViewportSize(
  width: number,
  height: number,
  check: () => Promise<void>,
) {
  const browser = await loadBrowser();
  const { innerHeight, innerWidth } = globalThis;
  await browser.page.viewport(width, height);
  try {
    await check();
  } finally {
    await browser.page.viewport(innerWidth, innerHeight);
  }
}

// Runs check at a viewport width, so media queries such as `sm:` see it,
// then puts the viewport back. Loads Vitest's browser module on call, since
// it throws outside a Vitest run.
export async function atViewportWidth(
  width: number,
  check: () => Promise<void>,
) {
  await atViewportSize(width, innerHeight, check);
}

async function loadBrowser() {
  try {
    return await import('vitest/browser');
  } catch {
    throw new Error('Viewport helpers run only in the Vitest browser run');
  }
}
