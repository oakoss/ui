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

// A new file's page can start under a mouse an earlier file moved.
const mouse = { hasMoved: true };

// Moves the real mouse outside the viewport. Loads Vitest's browser module on
// call, since it throws outside a Vitest run, where there's no mouse to park.
export async function parkPointer() {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    return;
  }
  await browser.commands.movePointerOffscreen();
}

// Runs before each story, since a real click or hover in an earlier one leaks
// into it twice. The mouse stays where it stopped, so a story that renders
// under it starts hovered. And Chromium matches :focus-visible on focus moved
// by code only once the keyboard is used again, so its ring stays hidden.
export async function resetRealInput() {
  if (!mouse.hasMoved) return;
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    return;
  }
  await parkPointer();
  await browser.userEvent.keyboard('{Shift}');
  mouse.hasMoved = false;
}

for (const type of ['pointerdown', 'pointermove', 'pointerover']) {
  addEventListener(
    type,
    ({ isTrusted }) => {
      if (isTrusted) mouse.hasMoved = true;
    },
    { capture: true },
  );
}
