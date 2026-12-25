import type { Parameters } from '@storybook/react-vite';

import { expect } from 'storybook/test';

// The Label in Name exemption in apps/docs/e2e/a11y.spec.ts, for stories; keep
// the selectors in step with it.
const extraText = '[data-slot$="-shortcut"], [slot="description"]';
const exemptItems = `[data-slot$="-item"]:has(${extraText}):not(:has(a, button, input, select, textarea, [tabindex]))`;
const exemptAttribute = 'data-label-in-name-exempt';

const labelInNameRule = {
  id: 'label-content-name-mismatch',
  selector: `*:not([${exemptAttribute}])`,
};

type A11yParameters = {
  a11y?: { config?: { rules?: { id: string }[] } };
} & Parameters;

// Marks the exempt items for axe, which runs after this, and checks each
// one's name contains its label instead. A story's own rules replace the
// preview's, so the rule joins the story's list unless it sets one itself.
export async function checkLabelInName(parameters: A11yParameters) {
  const a11y = parameters.a11y ?? {};
  const config = a11y.config ?? {};
  const rules = config.rules ?? [];
  if (rules.every(({ id }) => id !== labelInNameRule.id)) {
    parameters.a11y = {
      ...a11y,
      config: { ...config, rules: [...rules, labelInNameRule] },
    };
  }
  const mismatched = [];
  for (const item of document.querySelectorAll<HTMLElement>(exemptItems)) {
    item.setAttribute(exemptAttribute, '');
    const visible = item.cloneNode(true);
    if (!(visible instanceof HTMLElement)) continue;
    for (const part of visible.querySelectorAll(extraText)) part.remove();
    const label = normalize(
      (visible.querySelector('[slot="label"]') ?? visible).textContent,
    );
    const name = normalize(nameOf(item));
    if (!name.includes(label)) mismatched.push(`"${name}" lacks "${label}"`);
  }
  await expect(mismatched).toEqual([]);
}

function nameOf(item: HTMLElement) {
  const ids = (item.getAttribute('aria-labelledby') ?? '')
    .split(' ')
    .filter(Boolean);
  if (ids.length === 0) return item.getAttribute('aria-label') ?? '';
  return ids
    .map(
      (id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent ?? '',
    )
    .join(' ');
}

function normalize(text: string) {
  return text.replaceAll(/\s+/gu, ' ').trim().toLowerCase();
}
