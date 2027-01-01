import base from '@oakoss/oxlint-config/base';
import { compose } from '@oakoss/oxlint-config/compose';
import react from '@oakoss/oxlint-config/react';
import tailwind from '@oakoss/oxlint-config/tailwind';
import vitest from '@oakoss/oxlint-config/vitest';
import { defineConfig, type OxlintOverride } from 'oxlint';

const intents = ['primary', 'destructive', 'success', 'warning', 'info'];
const roleSuffixes = [
  '',
  '-hover',
  '-subtle',
  '-border',
  '-text',
  '-foreground',
];
const intentColors = intents.flatMap((intent) =>
  roleSuffixes.map((s) => `${intent}${s}`),
);

// Lists each color because the plugin's `*` also matches `,#f00`, which would
// let a hardcoded fallback through.
function colorVariables(prefix: string, neutralColors: string[] = []) {
  return [...intentColors, ...neutralColors].map(
    (color) => `[--${prefix}-*:var(--color-${color})]`,
  );
}

const selectionColors = [
  'ButtonText',
  'GrayText',
  'Highlight',
  'HighlightText',
];

// Forced colors repaint a selected control's fill as the page color, so each
// state takes a system color the mode keeps. A selected or current control
// opted out of forced colors sets its own focus outline color.
const selectionStates = selectionColors.flatMap((color) => [
  ...['bg', 'border', 'text'].flatMap((property) => [
    `forced-colors:${property}-[${color}]`,
    `forced-colors:current:${property}-[${color}]`,
    `forced-colors:disabled:${property}-[${color}]`,
    `forced-colors:selected:${property}-[${color}]`,
    `forced-colors:selected:not-disabled:${property}-[${color}]`,
  ]),
  `forced-colors:current:focus-visible:outline-[${color}]`,
  `forced-colors:selected:focus-visible:outline-[${color}]`,
  `forced-colors:selected:not-disabled:focus-visible:outline-[${color}]`,
]);

// Neutral has no hover role: its fill fades instead.
const neutralHover = (prefix: string) =>
  `[--${prefix}-hover:color-mix(in_oklab,var(--color-foreground)_90%,transparent)]`;

// Forced colors gray a disabled control that isn't a native button (a link
// styled as a button or badge, a number field's stepper), like a native
// disabled button.
const disabledGray = ['forced-colors:disabled:text-[GrayText]'];

// The fill grows to the value, and no utility transitions width alone;
// forced colors repaint the fill as the page color.
const valueFill = ['transition-[width]', 'forced-colors:bg-[Highlight]'];

// A list scrolls within the height React Aria gives its popover.
const scrollsInPopover = ['max-h-[inherit]'];

// A focused option opts out of forced colors on a Highlight fill, and a
// disabled one grays itself (the listItem recipe).
const listOption = [
  'forced-colors:focus:bg-[Highlight]',
  'forced-colors:focus:text-[HighlightText]',
  ...disabledGray,
];

// A disclosure panel animates the height React Aria sets, and no transition
// utility covers height alone.
const disclosurePanel = ['transition-[height]'];

// Forced colors repaint borders but not SVG fills, so an overlay's arrow
// takes the system colors itself.
const overlayArrow = [
  'forced-colors:fill-[Canvas]',
  'forced-colors:stroke-[CanvasText]',
];

// Each file gets one allow list: oxlint replaces a rule's options when a
// later override matches the same file, so lists combine here rather than
// across overrides.
const arbitraryValues: Record<string, string[]> = {
  'src/components/ui/data/badge.tsx': [
    ...colorVariables('badge', [
      'background',
      'border',
      'foreground',
      'secondary',
    ]),
    neutralHover('badge'),
    ...disabledGray,
  ],
  // TanStack reads --ts-chart-*; SVG strokes keep --chart-focus* in forced
  // colors, so those take system colors there. The marker replaces the outline.
  // The dashed tooltip indicator matches shadcn's.
  'src/components/ui/data/chart/chart.tsx': [
    'border-[1.5px]',
    'not-has-data-[slot=chart-empty]:[&_svg]:outline-none',
    ...[1, 2, 3, 4, 5].map((n) => `[--ts-chart-${n}:var(--color-chart-${n})]`),
    '[--ts-chart-6:var(--color-muted-foreground)]',
    '[--chart-focus-fill:var(--color-background)]',
    '[--chart-focus:var(--color-foreground)]',
    'forced-colors:[--chart-focus-fill:Canvas]',
    'forced-colors:[--chart-focus:CanvasText]',
  ],
  // One label column shared by every item.
  'src/components/ui/data/description-list.tsx': [
    'sm:grid-cols-[fit-content(40%)_minmax(0,1fr)]',
  ],
  // As many cards as fit, one a line on a phone.
  'src/components/ui/data/item-list.tsx': [
    'grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]',
    'forced-colors:data-selected:border-[Highlight]',
  ],
  // Forced colors repaint a transparent border, so the default look takes
  // the page color to stay borderless.
  'src/components/ui/data/item.tsx': ['forced-colors:border-[Canvas]'],
  // Sticky cells paint --table-bg, which any ancestor can set, or the page
  // color. Forced colors repaint the tints, so a selected row takes
  // Highlight and a linked row or cell takes Mark.
  'src/components/ui/data/table.tsx': [
    'first:bg-[var(--table-bg,var(--color-background))]',
    '*:*:bg-[var(--table-bg,var(--color-background))]',
    'forced-colors:aria-selected:*:bg-[Highlight]',
    'forced-colors:aria-selected:*:text-[HighlightText]',
    'forced-colors:linked:bg-[Mark]!',
    'forced-colors:linked:text-[MarkText]!',
    'forced-colors:linked:*:bg-[Mark]!',
    'forced-colors:linked:*:text-[MarkText]!',
  ],
  'src/components/ui/data/tag-group.tsx': [
    ...colorVariables('tag', ['background', 'foreground', 'secondary']),
    neutralHover('tag'),
    // A selected tag's remove button sets its own focus outline.
    'forced-colors:focus-visible:outline-[Highlight]',
    'forced-colors:disabled:selected:text-[GrayText]',
    ...selectionStates,
  ],
  'src/components/ui/data/timeline.tsx': [
    'grid-cols-[fit-content(33%)_auto_minmax(0,1fr)]',
    // Half the dot, in rem. The background fills what rounding or a larger dot
    // leaves, since a hollow dot means something else.
    'border-[0.3125rem]',
    '[print-color-adjust:exact]',
    'forced-colors:bg-[CanvasText]',
    '[--line-above:none]',
    '[--line-below:solid]',
    'last:[--line-below:none]',
    'data-[line=dashed]:not-last:[--line-below:dashed]',
    'data-[line=none]:[--line-below:none]',
    '[[data-line=dashed]+&]:[--line-above:dashed]',
    '[[data-line=solid]+&]:[--line-above:solid]',
    'before:[border-inline-start-style:var(--line-above)]',
    'after:[border-inline-start-style:var(--line-below)]',
  ],
  'src/components/ui/data/tree-row.tsx': [
    '[--tree-fill:var(--color-accent)]',
    '[--tree-fill-foreground:var(--color-accent-foreground)]',
    'in-data-[slot=sidebar]:[--tree-fill:var(--color-sidebar-accent)]',
    'in-data-[slot=sidebar]:[--tree-fill-foreground:var(--color-sidebar-accent-foreground)]',
    // The bar marking the current page takes the system's colors on its fill.
    'forced-colors:bg-[CanvasText]',
    'forced-colors:data-[marker=current]:bg-[HighlightText]',
    'forced-colors:data-[marker=selected]:bg-[Highlight]',
    'forced-colors:disabled:text-[GrayText]',
  ],
  'src/components/ui/feedback/alert.tsx': [
    ...colorVariables('alert', [
      'border',
      'card',
      'card-foreground',
      'muted-foreground',
    ]),
    // The icon column, beside text that a long word can't widen.
    'grid-cols-[auto_minmax(0,1fr)]',
  ],
  'src/components/ui/feedback/meter.tsx': [
    ...colorVariables('meter'),
    ...valueFill,
  ],
  'src/components/ui/feedback/progress.tsx': [
    ...colorVariables('progress'),
    ...valueFill,
  ],
  // The stack clears a notched phone's insets and its on-screen keyboard.
  'src/components/ui/feedback/toast/toast.tsx': [
    'max-h-[calc(var(--toaster-viewport,100dvh)-env(safe-area-inset-top)-env(safe-area-inset-bottom))]',
    'px-[max(env(safe-area-inset-left),env(safe-area-inset-right))]',
    'bottom-[max(env(safe-area-inset-bottom),var(--toaster-bottom,0px))]',
    'top-[max(env(safe-area-inset-top),var(--toaster-top,0px))]',
  ],
  'src/components/ui/inputs/button.tsx': [
    ...colorVariables('btn', [
      'background',
      'border',
      'foreground',
      'secondary',
    ]),
    // The label's gap-[inherit] lets size and className gaps reach the icon
    // spacing.
    'gap-[inherit]',
    neutralHover('btn'),
    ...disabledGray,
  ],
  // A selected day opts out of forced colors and sets its own outline, and an
  // invalid one takes Mark, as an invalid selection does elsewhere.
  'src/components/ui/inputs/calendar.tsx': [
    ...selectionStates,
    'forced-colors:bg-[Mark]',
    'forced-colors:group-data-focus-visible/cell:outline-[Highlight]',
    'forced-colors:text-[MarkText]',
  ],
  'src/components/ui/inputs/checkbox-group.tsx': selectionStates,
  'src/components/ui/inputs/checkbox.tsx': selectionStates,
  // A focused segment opts out of forced colors on a Highlight fill; a
  // disabled one is a span, so it grays itself. The segments of a long
  // locale scroll without a scrollbar.
  'src/components/ui/inputs/date-field.tsx': [
    'forced-colors:data-disabled:text-[GrayText]',
    'forced-colors:focus:before:bg-[Highlight]',
    'forced-colors:focus:text-[HighlightText]',
    '[scrollbar-width:none]',
  ],
  // Forced colors drop the drop target's fill.
  'src/components/ui/inputs/file-field/file-field.tsx': [
    'forced-colors:data-drop-target:border-[Highlight]',
  ],
  // A disabled field's addons gray like its native disabled input.
  'src/components/ui/inputs/input-group.tsx': [
    'forced-colors:has-[>:disabled,>[data-slot=date-range-input]>:disabled]:[&>[data-slot=input-group-addon]]:text-[GrayText]',
  ],
  // Slots are divs, so a disabled field's slots gray themselves.
  'src/components/ui/inputs/input-otp.tsx': [
    'forced-colors:group-data-disabled/otp:text-[GrayText]',
  ],
  // The list stays inside React Aria's 12px viewport padding on each side.
  'src/components/ui/inputs/list-box.tsx': [
    ...scrollsInPopover,
    ...listOption,
    'max-w-[calc(100%-24px)]',
    'min-w-[min(var(--trigger-width),calc(100%-24px))]',
  ],
  'src/components/ui/inputs/number-field.tsx': disabledGray,
  'src/components/ui/inputs/radio-group.tsx': selectionStates,
  'src/components/ui/inputs/slider.tsx': selectionStates,
  'src/components/ui/inputs/switch.tsx': selectionStates,
  // Heights and padding derive from the control height and line height, so
  // one row lines up with an Input of the same size.
  'src/components/ui/inputs/textarea.tsx': [
    '[--textarea-height:var(--spacing-control)]',
    '[--textarea-height:var(--spacing-control-lg)]',
    '[--textarea-height:var(--spacing-control-sm)]',
    'max-h-[calc(var(--textarea-height)+(var(--textarea-max-rows)-1)*1lh)]',
    'min-h-[calc(var(--textarea-height)+(var(--textarea-min-rows)-1)*1lh)]',
    'py-[calc((var(--textarea-height)-1lh-2px)/2)]',
  ],
  'src/components/ui/inputs/toggle-group.tsx': selectionStates,
  'src/components/ui/inputs/toggle.tsx': selectionStates,
  'src/components/ui/layout/accordion.tsx': disclosurePanel,
  'src/components/ui/layout/collapsible.tsx': disclosurePanel,
  'src/components/ui/navigation/navigation-tree/navigation-tree.tsx':
    selectionStates,
  'src/components/ui/navigation/pagination.tsx': selectionStates,
  'src/components/ui/navigation/sidebar/sidebar-menu.tsx': [
    // The page's colors, for a menu outside a sidebar.
    '[--sidebar-accent-foreground:var(--accent-foreground)]',
    '[--sidebar-accent:var(--accent)]',
    '[--sidebar-border:var(--border)]',
    '[--sidebar-foreground:var(--foreground)]',
    // A theme from elsewhere sets no strength for group labels.
    'text-sidebar-foreground/[var(--sidebar-label-opacity,70%)]',
    // Icon mode fades a group label out, then takes it out of the tab order.
    'transition-[margin,opacity,visibility]',
    'transition-[width,height,padding]',
    // The dot on a closed group, or an item, that hides the current page.
    'forced-colors:before:bg-[CanvasText]',
    'forced-colors:not-current:before:bg-[CanvasText]',
    ...selectionStates,
  ],
  'src/components/ui/navigation/sidebar/sidebar.tsx': [
    '[--ring:var(--sidebar-ring)]',
    // Widths a consumer's style can override; the floating rail adds padding.
    '[--sidebar-width-icon:3rem]',
    '[--sidebar-width-mobile:18rem]',
    '[--sidebar-width:16rem]',
    'transition-[inset-inline-start,inset-inline-end,width,visibility]',
    'transition-[width]',
    'group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]',
    'group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]',
  ],
  // Columns shared by every item, and a line whose style the next item needs.
  // On paper, a finished step's light tick vanishes without its fill.
  'src/components/ui/navigation/stepper.tsx': [
    '[contain-intrinsic-inline-size:20rem]',
    'grid-cols-[minmax(0,auto)]',
    '[print-color-adjust:exact]',
  ],
  // The line slides by its size and offset, which no transition utility
  // covers together.
  'src/components/ui/navigation/tabs.tsx': [
    ...selectionStates,
    'motion-safe:transition-[width,height,translate]',
  ],
  // The panel leaves a strip of page to tap; the 100dvh and 100vh match React
  // Aria's Sheet, whose scroller and overscroll padding use them.
  'src/components/ui/overlays/drawer.tsx': [
    'bottom-[100vh]',
    'max-h-[calc(100%-(--spacing(8)))]',
    'pb-[calc(max(var(--spacing-panel),env(safe-area-inset-bottom))+var(--sheet-scroll-padding-y,0px))]',
    'scroll-mt-[100dvh]',
  ],
  'src/components/ui/overlays/menu-item.tsx': [
    ...colorVariables('menu'),
    ...listOption,
  ],
  // A submenu below its item stays inside React Aria's 12px viewport padding.
  'src/components/ui/overlays/menu.tsx': [
    ...scrollsInPopover,
    'max-w-[calc(100%-24px)]',
  ],
  'src/components/ui/overlays/popover.tsx': overlayArrow,
  // A bottom sheet clears the home indicator on notched phones.
  'src/components/ui/overlays/sheet.tsx': [
    'pb-[max(var(--spacing-panel),env(safe-area-inset-bottom))]',
  ],
  'src/components/ui/overlays/tooltip.tsx': overlayArrow,
  // Each size sets the variables its parts read, so a nested card's parts
  // follow their own card rather than an outer one.
  'src/components/ui/surfaces/card.tsx': [
    '[--card-spacing:var(--spacing-panel)]',
    '[--card-spacing:var(--spacing-popover)]',
    '[--card-title-size:var(--text-base)]',
    '[--card-title-size:var(--text-sm)]',
  ],
};

const componentVariables = defineConfig({
  overrides: [
    {
      // Only an interface merges, so each component can add its strings; see
      // components.md. strings-provider.test.ts fails on any other interface.
      files: ['src/components/**/*.tsx'],
      rules: { 'typescript/consistent-type-definitions': 'off' },
    },
    {
      files: ['src/components/strings-provider.tsx'],
      rules: { 'typescript/no-empty-object-type': 'off' },
    },
    {
      // Safari drops the role from a list whose markers are hidden.
      files: [
        'src/components/ui/data/timeline.tsx',
        'src/components/ui/navigation/stepper.tsx',
      ],
      rules: { 'jsx-a11y/no-redundant-roles': ['error', { ol: ['list'] }] },
    },
    {
      files: ['src/components/ui/inputs/file-field/file-item.tsx'],
      rules: { 'jsx-a11y/no-redundant-roles': ['error', { ul: ['list'] }] },
    },
    ...Object.entries(arbitraryValues).map(([file, allow]): OxlintOverride => ({
      files: [file],
      rules: { 'shadcn/no-arbitrary-values': ['error', { allow }] },
    })),
    {
      files: [
        // A fill's width is the value, which only a style can set.
        'src/components/ui/feedback/meter.tsx',
        'src/components/ui/feedback/progress.tsx',
        // So is a snap point's height.
        'src/components/ui/overlays/drawer.tsx',
        // The rule can't read composeRenderProps, which sets Textarea's row
        // counts and clears an overlay's inline z-index while keeping React
        // Aria's style type, and no option exempts an unreadable style.
        'src/components/ui/inputs/textarea.tsx',
        'src/components/ui/overlays/popover.tsx',
        'src/components/ui/overlays/tooltip.tsx',
      ],
      rules: { 'shadcn/no-inline-styles': 'off' },
    },
    {
      // An alert dialog focuses its least destructive choice (WAI-ARIA), which
      // React Aria leaves to autoFocus.
      files: ['src/components/ui/overlays/alert-dialog.tsx'],
      rules: { 'jsx-a11y/no-autofocus': 'off' },
    },
    {
      // Code and tests split by reason, not length; see components.md and
      // testing.md.
      files: ['src/**/*.{ts,tsx}', 'tests/**/*.ts'],
      rules: { 'max-lines': ['error', { max: 600 }] },
    },
    {
      // shadcn swaps only literal IconPlaceholder elements, one per icon.
      files: ['src/components/icons.tsx'],
      rules: { 'max-lines': 'off' },
    },
    {
      // React Aria addresses a thumb by its index, and thumbs never reorder;
      // a value key would remount the thumb on every drag step.
      files: ['src/components/ui/inputs/slider.tsx'],
      rules: { 'react/no-array-index-key': 'off' },
    },
  ],
});

export default defineConfig(
  compose(base, react, tailwind, vitest, componentVariables),
);
