// Sets React Aria's state attributes, which hover:, pressed: and
// focus-visible: match, and waits for the transition.
export async function setState(
  element: HTMLElement,
  state: 'focus-visible' | 'hovered' | 'pressed' | 'resting',
) {
  delete element.dataset.focusVisible;
  delete element.dataset.hovered;
  delete element.dataset.pressed;
  if (state !== 'resting') element.toggleAttribute(`data-${state}`, true);
  await transitioned(element);
}

// Waits for the element's running transitions to finish.
export async function transitioned(element: Element) {
  await Promise.all(element.getAnimations().map((a) => a.finished));
}
