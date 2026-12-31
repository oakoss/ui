import { globSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

// Class strings several components copy instead of importing, so each
// installed file stands alone. To change one, change it here and in every
// file it lists, with how many copies each holds; a file that applies a
// recipe in several places keeps one copy in a `cn('…')` const. Each string
// is in the order oxfmt sorts it to.
const recipes = {
  fieldSurface: {
    classes:
      'w-full min-w-0 rounded-control border border-input bg-field px-control-x text-ui text-foreground transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 data-invalid:border-destructive-text forced-colors:disabled:opacity-100 pointer-coarse:text-base',
    copies: {
      'packages/ui/src/components/ui/inputs/input.tsx': 1,
      'packages/ui/src/components/ui/inputs/native-select.tsx': 1,
      'packages/ui/src/components/ui/inputs/select.tsx': 1,
      'packages/ui/src/components/ui/inputs/textarea.tsx': 1,
    },
  },
  focusRing: {
    classes:
      'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    copies: {
      'apps/docs/src/components/code-pre.tsx': 1,
      'apps/docs/src/components/prose-table.tsx': 1,
      'packages/ui/src/components/ui/data/badge.tsx': 1,
      'packages/ui/src/components/ui/data/chart/chart-legend.tsx': 1,
      'packages/ui/src/components/ui/data/table.tsx': 1,
      'packages/ui/src/components/ui/data/tag-group.tsx': 1,
      'packages/ui/src/components/ui/feedback/toast/toast-item.tsx': 1,
      'packages/ui/src/components/ui/feedback/toast/toast.tsx': 1,
      'packages/ui/src/components/ui/inputs/button.tsx': 1,
      'packages/ui/src/components/ui/inputs/select.tsx': 1,
      'packages/ui/src/components/ui/inputs/slider.tsx': 1,
      'packages/ui/src/components/ui/layout/accordion.tsx': 1,
      'packages/ui/src/components/ui/layout/collapsible.tsx': 1,
      'packages/ui/src/components/ui/layout/resizable.tsx': 1,
      'packages/ui/src/components/ui/layout/scroll-area.tsx': 1,
      'packages/ui/src/components/ui/navigation/breadcrumb.tsx': 1,
      'packages/ui/src/components/ui/navigation/navigation-tree/navigation-tree-row.tsx': 1,
      'packages/ui/src/components/ui/navigation/navigation-tree/navigation-tree.tsx': 1,
      'packages/ui/src/components/ui/navigation/sidebar-group.tsx': 1,
      'packages/ui/src/components/ui/navigation/sidebar-layout.tsx': 1,
      'packages/ui/src/components/ui/navigation/sidebar-menu.tsx': 1,
      'packages/ui/src/components/ui/navigation/stepper.tsx': 1,
      'packages/ui/src/components/ui/navigation/tabs.tsx': 2,
      'packages/ui/src/components/ui/overlays/dialog.tsx': 1,
      'packages/ui/src/components/ui/overlays/drawer.tsx': 2,
    },
  },
  inputFocusRing: {
    classes:
      'outline-none focus:outline-(length:--ring-width) focus:outline-offset-2 focus:outline-ring focus:outline-solid',
    copies: {
      'packages/ui/src/components/ui/inputs/input.tsx': 1,
      'packages/ui/src/components/ui/inputs/native-select.tsx': 1,
      'packages/ui/src/components/ui/inputs/textarea.tsx': 1,
    },
  },
  joined: {
    classes:
      '*:focus-visible:z-10 *:not-data-rac:active:scale-100 orientation-horizontal:*:not-first:-ms-px orientation-horizontal:*:not-first:rounded-s-none orientation-horizontal:*:not-last:rounded-e-none orientation-vertical:*:not-first:-mt-px orientation-vertical:*:not-first:rounded-t-none orientation-vertical:*:not-last:rounded-b-none *:pressed:scale-100',
    copies: {
      'packages/ui/src/components/ui/inputs/button-group.tsx': 1,
      'packages/ui/src/components/ui/inputs/toggle-group.tsx': 1,
    },
  },
  listItem: {
    classes:
      'relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none focus:bg-accent focus:text-accent-foreground disabled:opacity-50 forced-colors:focus:bg-[Highlight] forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100 [&_[slot=description]]:text-xs [&_[slot=description]]:text-muted-foreground focus:[&_[slot=description]]:text-inherit',
    copies: {
      'packages/ui/src/components/ui/inputs/list-box.tsx': 1,
      'packages/ui/src/components/ui/overlays/menu-item.tsx': 1,
    },
  },
  stateLayer: {
    classes:
      'bg-linear-to-b from-transparent to-transparent hover:from-current/8 hover:to-current/8 not-data-rac:active:from-current/12 not-data-rac:active:to-current/12 pressed:from-current/12 pressed:to-current/12',
    copies: {
      'packages/ui/src/components/ui/data/badge.tsx': 1,
      'packages/ui/src/components/ui/data/tag-group.tsx': 1,
      'packages/ui/src/components/ui/inputs/button.tsx': 1,
      'packages/ui/src/components/ui/inputs/number-field.tsx': 1,
      'packages/ui/src/components/ui/inputs/search-field.tsx': 1,
    },
  },
  targetSize: {
    classes:
      'relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-1/2',
    copies: {
      'packages/ui/src/components/ui/data/badge.tsx': 1,
      'packages/ui/src/components/ui/inputs/button.tsx': 1,
      'packages/ui/src/components/ui/inputs/checkbox.tsx': 1,
      'packages/ui/src/components/ui/inputs/radio-group.tsx': 1,
      'packages/ui/src/components/ui/inputs/select.tsx': 1,
      'packages/ui/src/components/ui/inputs/switch.tsx': 1,
      'packages/ui/src/components/ui/navigation/stepper.tsx': 1,
      'packages/ui/src/components/ui/overlays/drawer.tsx': 1,
    },
  },
};

const root = new URL('../../../', import.meta.url);
const sources = globSync(
  ['packages/ui/src/**/*.{ts,tsx}', 'apps/docs/src/**/*.{ts,tsx}'],
  { cwd: root, exclude: (file) => file.endsWith('.test.ts') },
).map((file) => ({
  file,
  literals: readFileSync(new URL(file, root), 'utf-8')
    .matchAll(/(['"`])((?:(?!\1)[^\n])*)\1/gu)
    .map((match) => match[2] ?? '')
    .toArray(),
}));

function copiesOf(classes: string) {
  return Object.fromEntries(
    sources
      .map(({ file, literals }) => [
        file,
        literals.filter((literal) => literal === classes).length,
      ])
      .filter(([, count]) => count !== 0),
  );
}

// A copy edited away from the recipe still shares most of its classes.
function driftsFrom(classes: string) {
  const wanted = new Set(classes.split(' '));
  const isDrift = (literal: string) =>
    literal !== classes &&
    literal.split(' ').filter((name) => wanted.has(name)).length >=
      wanted.size * 0.75;
  return sources.flatMap(({ file, literals }) =>
    literals
      .filter((literal) => isDrift(literal))
      .map((literal) => `${file}: ${literal}`),
  );
}

describe.each(Object.entries(recipes))('%s', (_, { classes, copies }) => {
  test('each file holds the copies listed', () => {
    expect(copiesOf(classes)).toEqual(copies);
  });

  test('no string drifts from it', () => {
    expect(driftsFrom(classes)).toEqual([]);
  });
});

// Tailwind paints that class in forced colors at all times, so every control
// would look focused.
test('no class hides an outline that forced colors then paint', () => {
  const found = sources.filter(({ literals }) =>
    literals.some((literal) => literal.split(' ').includes('outline-hidden')),
  );
  expect(found.map(({ file }) => file)).toEqual([]);
});
