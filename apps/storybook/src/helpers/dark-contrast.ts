import type { StoryContext } from '@storybook/react-vite';

import axe, { type AxeResults, type RuleObject, type Spec } from 'axe-core';

type A11yParameters = {
  config?: Spec;
  context?: { exclude?: string[] };
  disable?: boolean;
  options?: { rules?: RuleObject };
  test?: 'error' | 'off' | 'todo';
};

const rule = 'color-contrast';

const last: { id?: string } = {};

// Checks a finished story's contrast in dark too, so only the stories that
// read colors themselves, tagged `dark`, need a run of their own. A story with
// its own theme keeps it.
export async function checkDarkContrast({
  globals,
  id,
  parameters,
}: Pick<StoryContext, 'globals' | 'id' | 'parameters'>) {
  const a11y: A11yParameters = parameters.a11y ?? {};
  if (
    import.meta.env.VITE_CHECK_DARK !== 'true' ||
    globals.theme !== undefined ||
    a11y.disable === true ||
    a11y.test !== 'error' ||
    isOff(a11y) === true
  ) {
    return;
  }
  last.id = id;
  const { violations } = await inDark(() => findLowContrast(a11y));
  if (violations.length > 0) throw new Error(describe(violations));
}

// The story checked last, which shows the preview still calls this.
export function lastChecked() {
  return last.id;
}

function describe(violations: AxeResults['violations']) {
  const nodes = violations.flatMap((violation) => violation.nodes);
  return [
    `Low contrast in dark, in ${nodes.length} places:`,
    ...nodes.map((node) => `${node.html}\n${node.failureSummary ?? ''}`),
  ].join('\n\n');
}

function findLowContrast({ config, context }: A11yParameters) {
  axe.reset();
  if (config) axe.configure(config);
  return axe.run(
    {
      exclude: ['.sb-wrapper', ...(context?.exclude ?? [])],
      include: document.body,
    },
    { resultTypes: ['violations'], runOnly: [rule] },
  );
}

async function inDark<T>(check: () => Promise<T>) {
  const root = document.documentElement;
  root.classList.add('dark');
  settle();
  try {
    return await check();
  } finally {
    root.classList.remove('dark');
    settle();
  }
}

function isOff({ config, options }: A11yParameters) {
  return (
    options?.rules?.[rule]?.enabled === false ||
    config?.rules?.some(({ enabled, id }) => id === rule && enabled === false)
  );
}

// Colors that change with the theme would otherwise be read mid-transition.
// Reading a style first starts the transitions.
function settle() {
  getComputedStyle(document.body).getPropertyValue('color');
  for (const animation of document.getAnimations()) {
    if (animation instanceof CSSTransition) animation.finish();
  }
}
