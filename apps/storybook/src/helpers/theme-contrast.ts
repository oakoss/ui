import type { StoryContext } from '@storybook/react-vite';

import axe, { type AxeResults, type RuleObject, type Spec } from 'axe-core';

type A11yParameters = {
  config?: Spec;
  context?: { exclude?: string[] };
  disable?: boolean;
  options?: { rules?: RuleObject };
  test?: 'error' | 'off' | 'todo';
};

type Theme = {
  // Puts the page in the theme and returns what takes it out.
  enter: (root: HTMLElement) => () => void;
  name: string;
  // The globals a story sets to choose its own look, which it keeps.
  ownGlobals: readonly string[];
};

// axe's rules that read colors.
const colorRules = ['color-contrast', 'link-in-text-block'];

const dark: Theme = {
  enter: (root) => {
    root.classList.add('dark');
    return () => {
      root.classList.remove('dark');
    };
  },
  name: 'dark',
  ownGlobals: ['theme'],
};

// The light theme with the palest text, where faded text drops under the
// minimum first.
const catppuccin: Theme = {
  enter: (root) => {
    root.dataset.family = 'catppuccin';
    return () => {
      delete root.dataset.family;
    };
  },
  name: 'Catppuccin',
  ownGlobals: ['theme', 'family', 'primary'],
};

const last: { id?: string } = {};

// Checks a finished story's contrast in other themes too, so only the stories
// that read colors themselves, tagged `dark`, need a run of their own.
export async function checkThemeContrast({
  globals,
  id,
  parameters,
}: Pick<StoryContext, 'globals' | 'id' | 'parameters'>) {
  const a11y: A11yParameters = parameters.a11y ?? {};
  if (
    import.meta.env.VITE_CHECK_THEMES !== 'true' ||
    globals.a11y?.manual === true ||
    a11y.disable === true ||
    a11y.test !== 'error'
  ) {
    return;
  }
  const rules = colorRules.filter((rule) => isOn(a11y, rule));
  if (rules.length === 0) return;
  last.id = id;
  const problemsIn = async ({ enter, name, ownGlobals }: Theme) => {
    if (ownGlobals.some((key) => globals[key] !== undefined)) return [];
    const { violations } = await within(enter, () =>
      findLowContrast(a11y, rules),
    );
    return violations.length > 0 ? [describe(name, violations)] : [];
  };
  // One after the other: each changes the whole page.
  const problems = [
    ...(await problemsIn(dark)),
    ...(await problemsIn(catppuccin)),
  ];
  if (problems.length > 0) throw new Error(problems.join('\n\n'));
}

// The story checked last, which shows the preview still calls this.
export function lastChecked() {
  return last.id;
}

function describe(theme: string, violations: AxeResults['violations']) {
  const nodes = violations.flatMap((violation) => violation.nodes);
  return [
    `Low contrast in ${theme}, in ${nodes.length} places:`,
    ...nodes.map((node) => `${node.html}\n${node.failureSummary ?? ''}`),
  ].join('\n\n');
}

function findLowContrast({ config, context }: A11yParameters, rules: string[]) {
  axe.reset();
  if (config) axe.configure(config);
  return axe.run(
    {
      exclude: ['.sb-wrapper', ...(context?.exclude ?? [])],
      include: document.body,
    },
    { resultTypes: ['violations'], runOnly: rules },
  );
}

function isOn({ config, options }: A11yParameters, rule: string) {
  return (
    options?.rules?.[rule]?.enabled !== false &&
    config?.rules?.some(
      ({ enabled, id }) => id === rule && enabled === false,
    ) !== true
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

async function within<T>(enter: Theme['enter'], check: () => Promise<T>) {
  const leave = enter(document.documentElement);
  settle();
  try {
    return await check();
  } finally {
    leave();
    settle();
  }
}
