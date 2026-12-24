declare module 'vitest/browser' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation merges only with an interface
  interface BrowserCommands {
    movePointerOffscreen: () => Promise<void>;
  }
}

// Storybook's userEvent dispatches on the element itself, so it never lands
// on an overlay above it, such as a stretched link's, nor misses an element
// that moves mid-press.
export async function clickReal(element: Element) {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    throw new Error('clickReal runs only in the Vitest browser run');
  }
  await browser.userEvent.click(element, { force: true });
}

// Hovers element with the real mouse. On a plain element, hover: matches only
// :hover, which data-hovered and simulated events don't reach.
export async function hoverReal(element: Element) {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    throw new Error('hoverReal runs only in the Vitest browser run');
  }
  await browser.userEvent.hover(element);
}

// Moves the real mouse outside the viewport. Vitest's browser clicks move the
// real pointer, and a story that renders under where it stopped starts
// hovered, so :hover styles leak into its style reads. Loads Vitest's browser
// module on call, since it throws outside a Vitest run, where there's no
// pointer to park.
export async function parkPointer() {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    return;
  }
  await browser.commands.movePointerOffscreen();
}

// Presses Shift with the real keyboard. After a real click focuses an
// element, Chromium matches :focus-visible on focus moved by code only
// once the keyboard is used again, so without this an earlier story's click
// hides a later story's ring.
export async function resetFocusVisible() {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    return;
  }
  await browser.userEvent.keyboard('{Shift}');
}
