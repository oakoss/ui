import { expect } from 'storybook/test';

const logged: string[] = [];
const loggedBetween: string[] = [];

// Whether the last story to start has yet to reach checkConsole: one that
// failed or ended early never does.
const story = { isOpen: false };

// Fails a story that logged an error or a warning, such as React's or React
// Aria's, which a passing story's hidden output would lose. A story that logs
// one on purpose mocks the method with spyOn.
export async function checkConsole() {
  story.isOpen = false;
  await expect(logged.splice(0), 'logged to the console').toEqual([]);
}

// Records console errors and warnings, in Vitest runs. Wrapped once for the
// file, so a story's own spyOn restores to it. The cleanup fails the file for
// what was logged between stories, which a story's retry would hide.
export function recordConsole(): (() => void) | undefined {
  if (import.meta.env.MODE !== 'test') return undefined;
  const { error, warn } = console;
  Object.assign(console, { error: recorded(error), warn: recorded(warn) });
  return () => {
    if (loggedBetween.length > 0) throw new Error(loggedBetween.join('\n'));
  };
}

// Storybook unmounts a story, and runs its cleanup, as the next one starts, so
// what they log is kept here. The file's last story is never unmounted.
export function watchConsole({ id }: { id: string }) {
  const left = logged.splice(0);
  if (!story.isOpen) {
    loggedBetween.push(
      ...left.map(
        (text) =>
          `logged as ${id} loaded, or by the unmount or cleanup of the story before it: ${text}`,
      ),
    );
  }
  story.isOpen = true;
}

// Never throws, as String does on an object without a prototype; the log itself
// prints in full.
function describe(value: unknown) {
  if (value instanceof Error) return value.message;
  return typeof value === 'string' ? value : `[${typeof value}]`;
}

function recorded(log: (...args: unknown[]) => void) {
  return (...args: unknown[]) => {
    log(...args);
    logged.push(args.map((arg) => describe(arg)).join(' '));
  };
}
