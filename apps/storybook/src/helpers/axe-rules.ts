import type { Parameters } from '@storybook/react-vite';

import { labelInNameRule } from '#/helpers/label-in-name';

type A11yParameters = {
  a11y?: { config?: { rules?: { id: string }[] } };
} & Parameters;

// WCAG 2.5.8, which axe leaves off. A date's segments are one editable area,
// where a press places the cursor, so their widths don't count.
const targetSizeRule = {
  enabled: true,
  id: 'target-size',
  selector: '*:not([data-slot="date-segment"])',
};

// Adds our axe rules to the story's, since its own list replaces the
// preview's. A rule the story sets itself is left alone.
export function addAxeRules(parameters: A11yParameters) {
  const a11y = parameters.a11y ?? {};
  const config = a11y.config ?? {};
  const rules = config.rules ?? [];
  const added = [labelInNameRule, targetSizeRule].filter(({ id }) =>
    rules.every((rule) => rule.id !== id),
  );
  parameters.a11y = {
    ...a11y,
    config: { ...config, rules: [...rules, ...added] },
  };
}
