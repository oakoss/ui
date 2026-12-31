// What announce() has a screen reader say, oldest first within a priority.
export function announced(priority: 'high' | 'normal' = 'normal') {
  const nodes = document.querySelectorAll(
    `[data-slot=announcer-${CSS.escape(priority)}] > *`,
  );
  return Array.from(nodes, (node) => node.textContent);
}

// Messages stay for seconds, so the next story would read this one's.
export function clearAnnouncer() {
  for (const region of document.querySelectorAll('[data-slot^=announcer-]'))
    region.remove();
}

export function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}

export function wait(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
