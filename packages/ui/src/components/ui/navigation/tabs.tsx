import { createContext, type Ref, use, useEffect, useEffectEvent } from 'react';
import { useObjectRef } from 'react-aria';
import {
  Tab as AriaTab,
  TabList as AriaTabList,
  type TabListProps as AriaTabListProps,
  TabPanel as AriaTabPanel,
  type TabPanelProps as AriaTabPanelProps,
  type TabProps as AriaTabProps,
  Tabs as AriaTabs,
  type TabsProps as AriaTabsProps,
  composeRenderProps,
  SelectionIndicator,
  TabListStateContext,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import { cn, cx } from '#/lib/cx';

export type TabsProps = { variant?: TabsVariant } & AriaTabsProps;

export type TabsVariant = 'default' | 'line';

// Tabs sets the look once; its list and tabs read it here.
const TabsVariantContext = createContext<TabsVariant>('default');

// The list is the group its tabs read their orientation from, so a Tabs
// nested in another's panel doesn't take the outer one's layout.
const listStyles = tv({
  base: 'group/tabs-list inline-flex w-fit items-center justify-center text-muted-foreground orientation-vertical:h-fit orientation-vertical:flex-col',
  variants: {
    variant: {
      default: 'rounded-lg bg-muted p-0.5 orientation-horizontal:h-control-sm',
      line: 'gap-1',
    },
  },
});

// The selected look never relies on a fill alone: forced colors repaint
// fills, so the default look takes the system's selection colors there, opting
// out of the text backplate that would hide its label and so setting its own
// focus outline color, and the line look's indicator is a border, which they
// keep. A disabled tab stays gray, selected or not.
const tabStyles = tv({
  base: [
    'outline-hidden focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    'relative inline-flex flex-1 cursor-default items-center justify-center gap-1.5 rounded-md px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-colors hover:text-foreground disabled:opacity-50 dark:text-muted-foreground forced-colors:disabled:text-[GrayText] selected:not-disabled:text-foreground',
    'group-orientation-vertical/tabs-list:w-full group-orientation-vertical/tabs-list:justify-start',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  variants: {
    variant: {
      default:
        'h-full selected:bg-background selected:shadow-sm dark:selected:bg-input/30 forced-colors:selected:not-disabled:bg-[Highlight] forced-colors:selected:not-disabled:text-[HighlightText] forced-colors:selected:not-disabled:forced-color-adjust-none forced-colors:selected:not-disabled:focus-visible:outline-[Highlight]',
      line: '',
    },
  },
});

// React Aria slides the line by left edges, so it's anchored left in both
// directions, with a set width since auto widths don't animate.
const indicatorStyles = [
  'absolute border-foreground motion-safe:transition-[width,height,translate]',
  'group-orientation-horizontal/tabs-list:bottom-0 group-orientation-horizontal/tabs-list:w-full group-orientation-horizontal/tabs-list:border-b-2 group-orientation-horizontal/tabs-list:ltr:start-0 group-orientation-horizontal/tabs-list:rtl:end-0',
  'group-orientation-vertical/tabs-list:end-0 group-orientation-vertical/tabs-list:top-0 group-orientation-vertical/tabs-list:h-full group-orientation-vertical/tabs-list:border-e-2',
];

export function Tabs({ className, variant = 'default', ...props }: TabsProps) {
  return (
    <TabsVariantContext value={variant}>
      <AriaTabs
        data-slot="tabs"
        {...props}
        className={cx('flex gap-2 orientation-horizontal:flex-col', className)}
        data-variant={variant}
      />
    </TabsVariantContext>
  );
}

// A panel with nothing focusable inside is a tab stop, so it shows the focus
// outline, drawn inside its edge where a clipping parent can't hide it. It
// isn't a control, so unlike the focus ring recipe it draws no outline at rest, which
// forced colors would paint as a box.
// An inactive panel that stays mounted selects its tab on `beforematch`, which
// Form sends to show an invalid field inside, as an accordion's panel opens.
export function TabsContent({
  className,
  ref,
  ...props
}: { ref?: Ref<HTMLDivElement> | undefined } & AriaTabPanelProps) {
  const { id, shouldForceMount } = props;
  const panelRef = useObjectRef(ref);
  const state = use(TabListStateContext);
  const select = useEffectEvent(() => {
    if (id !== undefined) state?.setSelectedKey(id);
  });
  useEffect(() => {
    const panel = panelRef.current;
    const onBeforeMatch = () => {
      select();
    };
    panel?.addEventListener('beforematch', onBeforeMatch);
    return () => {
      panel?.removeEventListener('beforematch', onBeforeMatch);
    };
  }, [panelRef, shouldForceMount]);
  return (
    <AriaTabPanel
      data-slot="tabs-content"
      {...props}
      className={cx(
        'flex-1 rounded-control text-sm outline-none focus-visible:outline-(length:--ring-width) focus-visible:-outline-offset-3 focus-visible:outline-ring focus-visible:outline-solid',
        className,
      )}
      ref={panelRef}
    />
  );
}

export function TabsList<T extends object>({
  className,
  ...props
}: AriaTabListProps<T>) {
  const variant = use(TabsVariantContext);
  return (
    <AriaTabList
      data-slot="tabs-list"
      {...props}
      className={cx(listStyles({ variant }), className)}
      data-variant={variant}
    />
  );
}

export function TabsTrigger({ children, className, ...props }: AriaTabProps) {
  const variant = use(TabsVariantContext);
  return (
    <AriaTab
      data-slot="tabs-trigger"
      {...props}
      className={cx(tabStyles({ variant }), className)}
    >
      {composeRenderProps(children, (content) => (
        <>
          {content}
          {variant === 'line' ? (
            <SelectionIndicator
              aria-hidden
              className={cn(indicatorStyles)}
              data-slot="tabs-indicator"
            />
          ) : null}
        </>
      ))}
    </AriaTab>
  );
}
