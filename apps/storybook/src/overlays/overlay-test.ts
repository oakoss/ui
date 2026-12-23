import { setInteractionModality } from 'react-aria-components';
import { expect, screen, spyOn, userEvent, waitFor } from 'storybook/test';

// Long enough for a delayed open or close on a busy CI runner.
export const slowTimeout = 3000;

// How far the popup drifts from its trigger as the trigger slides across and
// down with no resize, then as it jumps back while React Aria places the popup
// itself, on a resize.
export async function driftAsTriggerMoves(
  popup: HTMLElement,
  trigger: HTMLElement,
) {
  const gap = () => {
    const box = popup.getBoundingClientRect();
    const target = trigger.getBoundingClientRect();
    return { x: box.left - target.left, y: box.top - target.top };
  };
  const rest = gap();
  const drift = async () => {
    await wait(300);
    const { x, y } = gap();
    return Math.round(Math.hypot(x - rest.x, y - rest.y));
  };
  trigger.style.transition = 'margin 100ms';
  trigger.style.marginInlineStart = '200px';
  const across = await drift();
  trigger.style.marginBlockStart = '100px';
  const down = await drift();
  trigger.style.transition = 'none';
  trigger.style.margin = '0px';
  dispatchEvent(new Event('resize'));
  return { across, down, resized: await drift() };
}

// Resolves once the element starts its exit, which marks when a close delay
// ended; the element stays mounted until the transition finishes.
export async function exitStarted(element: HTMLElement) {
  await waitFor(
    async () => {
      await expect(element).toHaveAttribute('data-exiting');
    },
    { timeout: slowTimeout },
  );
}

// Resolves `find` and checks at least `delay` ms passed since `start`. Only a
// lower bound holds: a slow runner stretches time, never shortens it.
export async function expectAfter<T>(
  start: number,
  delay: number,
  find: () => Promise<T>,
) {
  const result = await find();
  await expect(performance.now() - start).toBeGreaterThanOrEqual(delay - 5);
  return result;
}

// Runs nothing each frame, as a page with no popup open should.
export async function expectIdle() {
  const frames = spyOn(globalThis, 'requestAnimationFrame');
  await wait(200);
  await expect(frames).not.toHaveBeenCalled();
  frames.mockRestore();
}

// The element enters from, and exits toward, `translate`, fading and scaling
// from 95%.
export async function expectSlide(element: HTMLElement, translate: string) {
  const hidden = { opacity: '0', scale: '0.95', translate };
  await expect(await inState(element, 'entering', slideStyle)).toEqual(hidden);
  await expect(await inState(element, 'exiting', slideStyle)).toEqual(hidden);
}

// Jumps every finite animation on the page to its end rather than waiting
// them out, so a trigger's or backdrop's own transition ends too. An infinite
// one never ends, and finish() throws on it.
export async function finished(element: HTMLElement) {
  const animations = element.ownerDocument
    .getAnimations()
    .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
  for (const animation of animations) animation.finish();
  await Promise.all(animations.map((a) => a.finished));
}

// Moves the pointer onto the element's center. userEvent.hover reports it at
// (0,0), outside a warm-opened overlay's safe area, which closes the overlay.
export async function hoverAt(element: HTMLElement) {
  const { height, left, top, width } = element.getBoundingClientRect();
  await userEvent.pointer({
    coords: { clientX: left + width / 2, clientY: top + height / 2 },
    target: element,
  });
}

// Hovers as a fresh pointer and returns when the hover began. React Aria opens
// a tooltip or hover card on hover only after pointer input, which a
// pointerenter alone doesn't record, and they share one warm-up that cools
// down 500ms after a close is requested, never on unmount; it also ignores
// mouse hovers for 500ms after a touch, such as a previous story's tap. So
// this waits out both, and a hover story ends with `leave`.
export async function hoverFresh(element: HTMLElement) {
  await wait(600);
  setInteractionModality('pointer');
  const start = performance.now();
  await userEvent.hover(element);
  return start;
}

// Reads a settled element with React Aria's entering or exiting attribute set,
// since the real state has ended by the time a story can measure.
export async function inState<T>(
  element: HTMLElement,
  state: 'entering' | 'exiting',
  read: (element: HTMLElement) => T,
) {
  element.toggleAttribute(`data-${state}`, true);
  await finished(element);
  const value = read(element);
  element.toggleAttribute(`data-${state}`, false);
  await finished(element);
  return value;
}

// Unhovers, which requests the close that starts the shared cooldown, and
// waits for the overlay to unmount.
export async function leave(element: HTMLElement, role: 'dialog' | 'tooltip') {
  await userEvent.unhover(element);
  await waitFor(
    async () => {
      await expect(screen.queryByRole(role)).toBeNull();
    },
    { timeout: slowTimeout },
  );
}

// Resolves once the enter transition finishes, so measurements read the
// element where it rests.
export async function settled(element: HTMLElement) {
  await waitFor(async () => {
    await expect(element).not.toHaveAttribute('data-entering');
  });
  await finished(element);
}

export function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function slideStyle(element: HTMLElement) {
  const { opacity, scale, translate } = getComputedStyle(element);
  return { opacity, scale, translate };
}
