// Mapped by hand per flavor; intent roles are generated instead.
export const neutralRoles = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'border',
  'input',
  'sidebar',
  'sidebar-foreground',
  'sidebar-accent',
  'sidebar-accent-foreground',
  'sidebar-border',
] as const;

export type NeutralRole = (typeof neutralRoles)[number];

export const intents = [
  'primary',
  'destructive',
  'success',
  'warning',
  'info',
] as const;

export type Intent = (typeof intents)[number];

// The generator picks each kind's step per flavor.
export const intentRoleKinds = [
  'fill',
  'hover',
  'subtle',
  'border',
  'text',
  'foreground',
] as const;

export type IntentRole =
  | `${Intent}-${Exclude<IntentRoleKind, 'fill'>}`
  | Intent;

export type IntentRoleKind = (typeof intentRoleKinds)[number];

export const derivedRoleNames = [
  'ring',
  'sidebar-primary',
  'sidebar-primary-foreground',
  'sidebar-ring',
] as const;

export type DerivedRole = (typeof derivedRoleNames)[number];

// Rings take a step of the primary scale that reads as text: the fill only has
// to pass 3:1 against the page, and fails it on dark cards and popovers.
export const ringRoles = [
  'ring',
  'sidebar-ring',
] as const satisfies readonly DerivedRole[];

// shadcn roles that follow another role rather than mapping to a primitive.
export const derivedRoles = {
  'sidebar-primary': 'primary',
  'sidebar-primary-foreground': 'primary-foreground',
} as const satisfies Record<
  Exclude<DerivedRole, (typeof ringRoles)[number]>,
  IntentRole
>;

export const chartRoles = [
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
] as const;

export type ChartRole = (typeof chartRoles)[number];

export type Role = ChartRole | DerivedRole | IntentRole | NeutralRole;

export function intentRole(intent: Intent, kind: IntentRoleKind): IntentRole {
  return kind === 'fill' ? intent : `${intent}-${kind}`;
}

export const allRoles: readonly Role[] = [
  ...neutralRoles,
  ...intents.flatMap((intent) =>
    intentRoleKinds.map((kind) => intentRole(intent, kind)),
  ),
  ...derivedRoleNames,
  ...chartRoles,
];

/**
- `text`: 4.5:1 (WCAG 2.2 SC 1.4.3)
- `non-text`: 3:1 for boundaries, fills and focus rings (SC 1.4.11)
- `decorative`: no requirement
*/
export type ContrastKind = 'decorative' | 'non-text' | 'text';

export type ContrastPair = {
  background: Role;
  foreground: Role;
  kind: ContrastKind;
};

export const contrastMinimum = {
  decorative: 0,
  'non-text': 3,
  text: 4.5,
} as const satisfies Record<ContrastKind, number>;

// Hover and press tint a control with its own text color at these opacities.
// The generator keeps intent text AA under the press layer.
export const stateLayer = { hover: 0.08, press: 0.12 } as const;

// Where Sidebar's faded group labels sit: in a sidebar, or in a menu on the
// page, which takes the page's text color.
export const labelSurfaces = [
  ['sidebar-foreground', 'sidebar'],
  ['foreground', 'background'],
  ['foreground', 'card'],
  ['foreground', 'popover'],
] as const satisfies readonly (readonly [NeutralRole, NeutralRole])[];

const neutralTextRoles: readonly (readonly [
  foreground: NeutralRole,
  background: NeutralRole,
])[] = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'muted'],
  ['muted-foreground', 'background'],
  ['accent-foreground', 'accent'],
  ['sidebar-foreground', 'sidebar'],
  ['sidebar-accent-foreground', 'sidebar-accent'],
];

const neutralTextPairs: readonly ContrastPair[] = neutralTextRoles.map(
  ([foreground, background]) => ({ background, foreground, kind: 'text' }),
);

const intentPairs: readonly ContrastPair[] = intents.flatMap((intent) => [
  {
    background: intent,
    foreground: intentRole(intent, 'foreground'),
    kind: 'text',
  },
  {
    background: intentRole(intent, 'hover'),
    foreground: intentRole(intent, 'foreground'),
    kind: 'text',
  },
  {
    background: 'background',
    foreground: intentRole(intent, 'text'),
    kind: 'text',
  },
  {
    background: intentRole(intent, 'subtle'),
    foreground: intentRole(intent, 'text'),
    kind: 'text',
  },
  { background: 'background', foreground: intent, kind: 'non-text' },
  {
    background: 'background',
    foreground: intentRole(intent, 'border'),
    kind: 'decorative',
  },
]);

const ringPairs: readonly ContrastPair[] = [
  ...(['background', 'card', 'popover'] as const).map(
    (background): ContrastPair => ({
      background,
      foreground: 'ring',
      kind: 'non-text',
    }),
  ),
  { background: 'sidebar', foreground: 'sidebar-ring', kind: 'non-text' },
];

// A control's border identifies it (WCAG 1.4.11). Invalid borders use
// `destructive-text`: the `destructive` fill drops under 3:1 on dark cards.
const controlPairs: readonly ContrastPair[] = (
  ['background', 'card', 'popover'] as const
).flatMap((background): ContrastPair[] => [
  { background, foreground: 'input', kind: 'non-text' },
  { background, foreground: 'destructive-text', kind: 'non-text' },
]);

export const contrastPairs: readonly ContrastPair[] = [
  ...neutralTextPairs,
  ...intentPairs,
  ...ringPairs,
  ...controlPairs,
  { background: 'background', foreground: 'border', kind: 'decorative' },
];

// Hover and press only help if people see the change.
export const distinctMinimum = 2;

// Chart series stay this far apart (colorBlindDifference) in every theme.
// shadcn-style Tailwind 500s fall to about 1–3; the default palette holds 15.
export const chartDistinctMinimum = 10;

export type DistinctPair = readonly [from: Role, to: Role];

// A solid fill swaps to its hover color, a soft fill shows on the surfaces it
// sits on, and an action's text isn't mistaken for muted text.
export const distinctPairs: readonly DistinctPair[] = intents.flatMap(
  (intent): DistinctPair[] => [
    [intent, intentRole(intent, 'hover')],
    ['background', intentRole(intent, 'subtle')],
    ['card', intentRole(intent, 'subtle')],
    ['popover', intentRole(intent, 'subtle')],
    ['muted-foreground', intentRole(intent, 'text')],
  ],
);

// Each surface a state layer tints, with the text color that tints it: soft
// controls sit on `subtle`, outline and ghost on the page.
export type LayeredSurface = readonly [surface: Role, text: Role];

export const layeredSurfaces: readonly LayeredSurface[] = intents.flatMap(
  (intent): LayeredSurface[] => [
    ['background', intentRole(intent, 'text')],
    [intentRole(intent, 'subtle'), intentRole(intent, 'text')],
  ],
);
