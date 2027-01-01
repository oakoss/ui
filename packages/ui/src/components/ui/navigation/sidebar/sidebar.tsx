import { type ComponentProps, useId, useLayoutEffect, useMemo } from 'react';
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import type { DistributiveOmit } from '#/components/ui/overlays/dialog';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Kbd } from '#/components/ui/data/kbd';
import { Button, type ButtonProps } from '#/components/ui/inputs/button';
import { Input, type InputProps } from '#/components/ui/inputs/input';
import {
  Separator,
  type SeparatorProps,
} from '#/components/ui/layout/separator';
import { Sheet } from '#/components/ui/overlays/sheet';
import { Tooltip, TooltipTrigger } from '#/components/ui/overlays/tooltip';
import { useScrollContainer } from '#/hooks/use-scroll-region';
import { cn, cx, defined } from '#/lib/cx';

import {
  type SidebarCollapsible,
  SidebarContext,
  SidebarLayoutContext,
  type SidebarSide,
  useCurrentInView,
  useFocusHandoff,
  useShortcut,
  useSidebarInternals,
  useSidebarLayout,
  useSidebarState,
} from './use-sidebar';

export {
  type SidebarCollapsible,
  type SidebarContextValue,
  type SidebarSide,
  useSidebar,
} from './use-sidebar';

const defaultStrings = {
  mobileLabel: 'Sidebar',
  toggleLabel: 'Toggle sidebar',
};

declare global {
  interface OakossUiStrings {
    sidebar: typeof defaultStrings;
  }
}

export type SidebarProps = {
  collapsible?: SidebarCollapsible;
  // Describes the phone's sheet to screen readers.
  mobileDescription?: string;
  // Names the phone's sheet when the sidebar has no name of its own.
  mobileLabel?: string;
  side?: SidebarSide;
  variant?: SidebarVariant;
} & ComponentProps<'div'>;

export type SidebarProviderProps = {
  defaultOpen?: boolean;
  isOpen?: boolean | undefined;
  // The key that toggles the sidebar with Cmd or Ctrl; false turns it off.
  keyboardShortcut?: false | string;
  onOpenChange?: ((isOpen: boolean) => void) | undefined;
  // The cookie an uncontrolled sidebar keeps its state in; false keeps none.
  persistKey?: false | string;
} & ComponentProps<'div'>;

export type SidebarVariant = 'floating' | 'inset' | 'sidebar';

type PartProps = { isNamed: boolean } & Omit<SidebarProps, 'collapsible'>;

// Focus outlines in a sidebar take its own color, for a theme that paints it
// unlike the page.
const sidebarRing = '[--ring:var(--sidebar-ring)]';

// Floating and inset sidebars pad their panel, so their icon rail is wider.
const padded = {
  container:
    'p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]',
  gap: 'group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]',
};

const styles = tv({
  defaultVariants: { side: 'start', variant: 'sidebar' },
  slots: {
    container:
      'fixed inset-y-0 z-(--z-sticky) hidden h-svh w-(--sidebar-width) transition-[inset-inline-start,inset-inline-end,width,visibility] duration-200 ease-linear group-data-[collapsible=offcanvas]:invisible md:flex',
    gap: 'relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear group-data-[collapsible=offcanvas]:w-0',
    inner:
      'flex size-full flex-col bg-sidebar group-data-[variant=floating]:rounded-panel group-data-[variant=floating]:border group-data-[variant=floating]:border-sidebar-border group-data-[variant=floating]:shadow-sm',
    root: 'group peer hidden text-sidebar-foreground data-[side=end]:order-last md:block',
  },
  variants: {
    side: {
      end: {
        container:
          'end-0 group-data-[collapsible=offcanvas]:-end-(--sidebar-width)',
      },
      start: {
        container:
          'start-0 group-data-[collapsible=offcanvas]:-start-(--sidebar-width)',
      },
    },
    variant: {
      floating: padded,
      inset: padded,
      sidebar: {
        container:
          'border-sidebar-border group-data-[collapsible=icon]:w-(--sidebar-width-icon) group-data-[side=end]:border-s group-data-[side=start]:border-e',
        gap: 'group-data-[collapsible=icon]:w-(--sidebar-width-icon)',
      },
    },
  },
});

export type SidebarRailProps = {
  'aria-labelledby'?: undefined;
  label?: string;
} & Omit<AriaButtonProps, 'aria-label' | 'aria-labelledby' | 'children'>;

export type SidebarTriggerProps = {
  'aria-controls'?: undefined;
  'aria-labelledby'?: undefined;
  label?: string;
} & DistributiveOmit<
  ButtonProps,
  'aria-controls' | 'aria-label' | 'aria-labelledby' | 'children' | 'size'
>;

// Named, it's a navigation landmark, and its phone sheet takes the name.
export function Sidebar({
  collapsible = 'offcanvas',
  side = 'start',
  variant = 'sidebar',
  ...props
}: SidebarProps) {
  const { isMobile, setCollapsible, state } = useSidebarInternals();
  useLayoutEffect(
    () => setCollapsible(collapsible),
    [collapsible, setCollapsible],
  );
  const isNamed =
    (props['aria-label'] ?? '').trim() !== '' ||
    (props['aria-labelledby'] ?? '').trim() !== '';
  // One that never collapses, nested in another, folds to icons with it.
  const outer = useSidebarLayout();
  const isStatic = collapsible === 'none';
  const isIcon = isStatic
    ? outer.isIcon
    : !isMobile && collapsible === 'icon' && state === 'collapsed';
  const layoutSide = isStatic ? outer.side : side;
  const layout = useMemo(
    () => ({ hasColors: true, isIcon, side: layoutSide }),
    [isIcon, layoutSide],
  );
  return (
    <SidebarLayoutContext value={layout}>
      {isStatic ? (
        <StaticSidebar isNamed={isNamed} {...props} />
      ) : isMobile ? (
        <MobileSidebar isNamed={isNamed} side={side} {...props} />
      ) : (
        <DesktopSidebar
          collapsible={collapsible}
          isNamed={isNamed}
          side={side}
          variant={variant}
          {...props}
        />
      )}
    </SidebarLayoutContext>
  );
}

// A focusable scroll region that brings the current page into view when it
// mounts. One wrapper holds the groups, so a group opening anywhere resizes
// what the region watches.
export function SidebarContent({
  children,
  className,
  ...props
}: Omit<ComponentProps<'div'>, 'ref'>) {
  const container = useScrollContainer<HTMLDivElement>(props);
  useCurrentInView(container.ref);
  return (
    <div
      data-slot="sidebar-content"
      {...container}
      className={cn(
        'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
        'min-h-0 flex-1 overflow-x-hidden overflow-y-auto focus-visible:-outline-offset-3',
        className,
      )}
    >
      <div className="flex flex-col">{children}</div>
    </div>
  );
}

export function SidebarFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-col gap-2 p-2', className)}
      data-slot="sidebar-footer"
      {...props}
    />
  );
}

export function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-col gap-2 p-2', className)}
      data-slot="sidebar-header"
      {...props}
    />
  );
}

export function SidebarInput({ className, ...props }: InputProps) {
  return (
    <Input
      className={cx('w-full bg-background', className)}
      data-slot="sidebar-input"
      size="sm"
      {...props}
    />
  );
}

// The page beside the sidebar: its `<main>`, or a div in a layout with one.
export function SidebarInset({
  className,
  elementType: Element = 'main',
  ...props
}: { elementType?: 'div' | 'main' } & Omit<ComponentProps<'main'>, 'ref'>) {
  return (
    <Element
      className={cn(
        'relative flex w-full flex-1 flex-col bg-background md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:rounded-panel md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[side=end]:me-0 md:peer-data-[variant=inset]:peer-data-[side=start]:ms-0 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:mx-2',
        className,
      )}
      data-slot="sidebar-inset"
      {...props}
    />
  );
}

export function SidebarProvider({
  children,
  className,
  defaultOpen = true,
  isOpen,
  keyboardShortcut = 'b',
  onOpenChange,
  persistKey = 'sidebar_state',
  ...props
}: SidebarProviderProps) {
  const value = useSidebarState({
    defaultOpen,
    isOpen,
    keyboardShortcut,
    onOpenChange,
    persistKey: isOpen === undefined ? persistKey : false,
  });
  useShortcut(value);
  return (
    <SidebarContext value={value}>
      <div
        className={cn(
          'group/sidebar-wrapper flex min-h-svh w-full [--sidebar-width-icon:3rem] [--sidebar-width:16rem] has-data-[variant=inset]:bg-sidebar',
          className,
        )}
        data-slot="sidebar-wrapper"
        {...props}
      >
        {children}
      </div>
    </SidebarContext>
  );
}

// A mouse convenience out of the tab order, still visible at the page's edge
// while an off-canvas sidebar is hidden.
export function SidebarRail({
  'aria-labelledby': _ariaLabelledby,
  className,
  label,
  onPress,
  ...props
}: SidebarRailProps) {
  const strings = useStrings('sidebar', defaultStrings);
  const { isMobile, toggleSidebar } = useSidebarInternals();
  if (isMobile) return null;
  return (
    <AriaButton
      data-slot="sidebar-rail"
      excludeFromTabOrder
      preventFocusOnPress
      {...props}
      aria-label={nameOr(label, strings.toggleLabel)}
      className={cx(
        'visible absolute inset-y-0 z-20 flex w-4 cursor-ew-resize transition-colors ease-linear group-data-[side=end]:-start-2 group-data-[side=start]:-end-2 after:absolute after:inset-y-0 after:start-1/2 after:w-0.5 group-data-[collapsible=offcanvas]:hover:bg-sidebar hover:after:bg-sidebar-border',
        className,
      )}
      onPress={(event) => {
        onPress?.(event);
        toggleSidebar();
      }}
    />
  );
}

export function SidebarSeparator({ className, ...props }: SeparatorProps) {
  return (
    <Separator
      className={cn('mx-2 w-auto border-sidebar-border', className)}
      data-slot="sidebar-separator"
      {...props}
    />
  );
}

// The tooltip shows the shortcut while it works.
export function SidebarTrigger({
  'aria-controls': _ariaControls,
  'aria-labelledby': _ariaLabelledby,
  label,
  onPress,
  ...props
}: SidebarTriggerProps) {
  const strings = useStrings('sidebar', defaultStrings);
  const {
    collapsible,
    isMobile,
    isOpen,
    isOpenMobile,
    keyboardShortcut,
    sidebarId,
    toggleSidebar,
  } = useSidebarInternals();
  const name = nameOr(label, strings.toggleLabel);
  const key =
    keyboardShortcut === false || collapsible === 'none'
      ? ''
      : keyboardShortcut.toUpperCase();
  return (
    <TooltipTrigger>
      <Button
        data-slot="sidebar-trigger"
        variant="ghost"
        {...props}
        {...defined({ 'aria-controls': isMobile ? undefined : sidebarId })}
        aria-expanded={isMobile ? isOpenMobile : isOpen}
        aria-label={name}
        onPress={(event) => {
          onPress?.(event);
          toggleSidebar();
        }}
        size="icon-sm"
      >
        <Icon.PanelLeft className="rtl:rotate-180" />
      </Button>
      <Tooltip>
        {name}
        {key === '' ? null : (
          <Kbd className="ms-2">{`${isApple() ? '⌘' : 'Ctrl+'}${key}`}</Kbd>
        )}
      </Tooltip>
    </TooltipTrigger>
  );
}

function DesktopSidebar({
  children,
  className,
  collapsible,
  isNamed,
  mobileDescription: _description,
  mobileLabel: _label,
  side,
  variant,
  ...props
}: { collapsible: SidebarCollapsible } & PartProps) {
  const { sidebarId, sidebarRef, state } = useSidebarInternals();
  useFocusHandoff(collapsible);
  const slots = styles({ side, variant });
  const Inner = isNamed ? 'nav' : 'div';
  return (
    <div
      className={cn(slots.root())}
      data-collapsible={state === 'collapsed' ? collapsible : ''}
      data-side={side}
      data-slot="sidebar"
      data-state={state}
      data-variant={variant}
    >
      <div className={cn(slots.gap())} data-slot="sidebar-gap" />
      <div
        className={cn(slots.container())}
        data-side={side}
        data-slot="sidebar-container"
        id={sidebarId}
        ref={sidebarRef}
      >
        <Inner
          data-slot="sidebar-inner"
          {...props}
          className={cn(slots.inner(), sidebarRing, className)}
        >
          {children}
        </Inner>
      </div>
    </div>
  );
}

function isApple() {
  return /Mac|iPhone|iPad/u.test(navigator.userAgent);
}

// The sheet renders outside the provider, so its width variable is set on
// the sidebar itself, where a consumer's className can change it.
function MobileSidebar({
  children,
  className,
  isNamed,
  mobileDescription,
  mobileLabel,
  side,
  ...props
}: PartProps) {
  const { isOpenMobile, setOpenMobile } = useSidebarInternals();
  const strings = useStrings('sidebar', defaultStrings);
  const descriptionId = useId();
  const hasDescription = (mobileDescription ?? '').trim() !== '';
  const Inner = isNamed ? 'nav' : 'div';
  return (
    <Sheet
      aria-describedby={hasDescription ? descriptionId : undefined}
      aria-label={
        isNamed ? props['aria-label'] : nameOr(mobileLabel, strings.mobileLabel)
      }
      aria-labelledby={props['aria-labelledby']}
      className="w-auto max-w-none bg-sidebar p-0 text-sidebar-foreground"
      isOpen={isOpenMobile}
      onOpenChange={setOpenMobile}
      showCloseButton={false}
      side={side}
    >
      {hasDescription ? (
        <span className="sr-only" id={descriptionId}>
          {mobileDescription}
        </span>
      ) : null}
      <Inner
        data-mobile="true"
        data-slot="sidebar"
        {...props}
        className={cn(
          'flex size-full w-(--sidebar-width-mobile) flex-col [--sidebar-width-mobile:18rem]',
          sidebarRing,
          className,
        )}
      >
        {children}
      </Inner>
    </Sheet>
  );
}

// A blank name is no name, so a part falls back to its default.
function nameOr(name: string | undefined, fallback: string) {
  return name === undefined || name.trim() === '' ? fallback : name;
}

function StaticSidebar({
  className,
  isNamed,
  mobileDescription: _description,
  mobileLabel: _label,
  ...props
}: PartProps) {
  const { sidebarId } = useSidebarInternals();
  const Inner = isNamed ? 'nav' : 'div';
  return (
    <Inner
      data-slot="sidebar"
      id={sidebarId}
      {...props}
      className={cn(
        'flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground',
        sidebarRing,
        className,
      )}
    />
  );
}
