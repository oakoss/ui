// Presses keys on the real keyboard. Storybook's userEvent dispatches the
// events itself, so it misses what the browser does with a key, such as
// submitting a form or following focus a component moved.
export async function keyReal(keys: string) {
  let browser;
  try {
    browser = await import('vitest/browser');
  } catch {
    throw new Error('Real keys work only in the Vitest browser run');
  }
  await browser.userEvent.keyboard(keys);
}

// For a component that moves focus on Tab and leaves the rest to the browser,
// as React Aria's toolbar does.
export function tabReal({ shift = false } = {}) {
  return keyReal(shift ? '{Shift>}{Tab}{/Shift}' : '{Tab}');
}
