export type AnnouncePriority = 'high' | 'normal';

// A screen reader can miss text added in the same moment as its live region.
const delay = 100;
// Long enough to be read, then gone, so browse mode finds no stale copy.
const lifetime = 7000;

// Has a screen reader say a short message about a change it would miss. `high`
// interrupts what it's saying.
export function announce(
  message: string,
  { priority = 'normal' }: { priority?: AnnouncePriority | undefined } = {},
) {
  const text = message.trim();
  if (text === '' || typeof document === 'undefined') return;
  const region = liveRegion(priority);
  setTimeout(() => {
    // A node of its own, so a repeated message is read again.
    const node = document.createElement('div');
    node.textContent = text;
    keepReadable(node);
    region.append(node);
    setTimeout(() => {
      node.remove();
    }, lifetime);
  }, delay);
}

// React Aria makes the page around an open dialog inert, except what has this.
// A message needs it too: after an inner dialog closes, the outer one can hide
// what's added to a region it hasn't seen.
function keepReadable(element: HTMLElement) {
  element.dataset.reactAriaTopLayer = '';
}

function liveRegion(priority: AnnouncePriority) {
  const slot = `announcer-${priority}`;
  const existing = document.querySelector(
    `body > [data-slot=${CSS.escape(slot)}]`,
  );
  if (existing) return existing;
  const region = document.createElement('div');
  region.dataset.slot = slot;
  keepReadable(region);
  region.className = 'sr-only';
  region.role = 'log';
  region.ariaLive = priority === 'high' ? 'assertive' : 'polite';
  document.body.append(region);
  return region;
}
