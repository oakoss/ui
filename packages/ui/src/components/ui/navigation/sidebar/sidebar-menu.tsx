import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useMemo,
} from 'react';
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Link as AriaLink,
  type LinkProps as AriaLinkProps,
  type PressEvent,
} from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import * as Icon from '#/components/icons';
import { Skeleton } from '#/components/ui/feedback/skeleton';
import {
  Collapsible,
  CollapsibleContent,
} from '#/components/ui/layout/collapsible';
import {
  Tooltip,
  type TooltipProps,
  TooltipTrigger,
} from '#/components/ui/overlays/tooltip';
import { cn, cx, defined } from '#/lib/cx';

import {
  SidebarContext,
  SidebarLayoutContext,
  useGroupExpanded,
  useSidebarLayout,
} from './use-sidebar';

const focusRing = cn(
  'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
);

export type SidebarMenuActionProps = ((
  | { 'aria-label': string }
  | { 'aria-labelledby': string }
) &
  AriaButtonProps) & {
  // Shown on hover and focus where the pointer can hover, always on touch.
  showOnHover?: boolean;
};

export type SidebarMenuButtonProps = {
  // Names the item in a tooltip while the sidebar is collapsed to icons.
  tooltip?: ReactNode | TooltipProps;
} & LinkOrButton &
  VariantProps<typeof buttonStyles>;

export type SidebarMenuSubButtonProps = { size?: 'md' | 'sm' } & LinkOrButton;

// Props a link would drop, so a menu link rejects them.
type ButtonOnly = Exclude<keyof AriaButtonProps, keyof AriaLinkProps>;

// A link with `href`, otherwise a button. A link marked current gets
// `aria-current="page"`; a router link that sets it itself needs no prop.
type LinkOrButton = { className?: string; isCurrent?: boolean } & (
  | Omit<AriaButtonProps, 'className'>
  | (Omit<AriaLinkProps, 'className'> &
      Partial<Record<ButtonOnly, never>> &
      Required<Pick<AriaLinkProps, 'href'>>)
);

// On the page itself, a menu swaps the sidebar's colors for the page's, which a
// theme can set apart.
const pageColors =
  '[--sidebar-accent-foreground:var(--accent-foreground)] [--sidebar-accent:var(--accent)] [--sidebar-border:var(--border)] [--sidebar-foreground:var(--foreground)]';

// The bar shows the current item, since its fill is as faint as a hovered
// one's. Forced colors repaint the fill as the page color, so it takes
// Highlight there and needs no bar, and opting out to do so leaves its outline
// to set too.
const current =
  'relative before:absolute before:hidden before:rounded-full current:before:inset-y-1.5 current:before:start-0.5 current:before:block current:before:w-0.5 current:before:bg-primary-text forced-colors:current:before:hidden current:bg-sidebar-accent current:font-medium current:text-sidebar-accent-foreground forced-colors:current:bg-[Highlight] forced-colors:current:text-[HighlightText] forced-colors:current:focus-visible:outline-[Highlight] forced-colors:current:forced-color-adjust-none';

// A dot while the current page is inside the item but out of sight: in icon
// mode, or in a closed Collapsible beside its button.
const holdsCurrent =
  'not-current:before:start-0.5 not-current:before:top-1/2 not-current:before:size-1 not-current:before:-translate-y-1/2 not-current:before:bg-current/70 forced-colors:not-current:before:bg-[CanvasText] not-current:has-[~[hidden]_[data-current]]:before:block group-data-[collapsible=icon]:not-current:group-has-[[data-slot=sidebar-menu-sub]_[data-current]]/menu-item:before:block';

const buttonStyles = tv({
  base: [
    focusRing,
    current,
    holdsCurrent,
    'peer/menu-button group/menu-button flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-start text-sm transition-[width,height,padding] group-has-data-[slot=sidebar-menu-action]/menu-item:pe-8 group-data-[collapsible=icon]:size-control-sm group-data-[collapsible=icon]:p-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 pressed:bg-sidebar-accent pressed:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate',
  ],
  defaultVariants: { size: 'md', variant: 'default' },
  variants: {
    size: {
      // Its picture fills the rail's item, so a ring goes around it instead.
      lg: 'h-12 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:current:ring-2 group-data-[collapsible=icon]:current:ring-primary-text group-data-[collapsible=icon]:current:before:hidden',
      md: 'h-control-sm',
      sm: 'h-7 text-xs',
    },
    variant: {
      default: '',
      outline:
        'bg-background text-foreground ring-1 ring-sidebar-border hover:ring-sidebar-accent',
    },
  },
});

export type SidebarGroupActionProps = (
  | { 'aria-label': string }
  | { 'aria-labelledby': string }
) &
  AriaButtonProps;

// Only a collapsible group takes the expansion props.
export type SidebarGroupProps = (
  | {
      defaultExpanded?: boolean;
      isCollapsible: true;
      isExpanded?: boolean;
      onExpandedChange?: (isExpanded: boolean) => void;
    }
  | {
      defaultExpanded?: never;
      isCollapsible?: false;
      isExpanded?: never;
      onExpandedChange?: never;
    }
) &
  Omit<ComponentProps<'div'>, 'ref'>;

export function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  const { hasColors } = useSidebarLayout();
  return (
    <ul
      className={cn(
        'flex w-full min-w-0 flex-col gap-1',
        !hasColors && pageColors,
        className,
      )}
      data-slot="sidebar-menu"
      {...props}
    />
  );
}

export function SidebarMenuAction({
  className,
  showOnHover = false,
  ...props
}: SidebarMenuActionProps) {
  return (
    <AriaButton
      data-slot="sidebar-menu-action"
      {...props}
      className={cx(
        [
          focusRing,
          'absolute end-0.5 top-1 flex aspect-square w-6 items-center justify-center rounded-md p-0 text-sidebar-foreground transition-transform group-data-[collapsible=icon]:hidden peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[size=lg]/menu-button:top-3 peer-data-[size=sm]/menu-button:top-0.5 peer-[[data-variant=outline]:not([data-hovered],[data-pressed],[data-current])]/menu-button:not-hover:text-foreground after:absolute after:-inset-1.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0',
          showOnHover &&
            'opacity-0 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-current/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100 pointer-coarse:opacity-100',
        ],
        className,
      )}
    />
  );
}

export function SidebarMenuBadge({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute end-1 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-medium text-sidebar-foreground tabular-nums select-none group-data-[collapsible=icon]:hidden peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[size=lg]/menu-button:top-3.5 peer-data-[size=sm]/menu-button:top-1 peer-current/menu-button:text-sidebar-accent-foreground peer-[[data-variant=outline]:not([data-hovered],[data-pressed],[data-current])]/menu-button:not-hover:text-foreground',
        className,
      )}
      data-slot="sidebar-menu-badge"
      {...props}
    />
  );
}

export function SidebarMenuButton({
  className,
  size = 'md',
  tooltip,
  variant = 'default',
  ...props
}: SidebarMenuButtonProps) {
  const { isIcon, side } = useSidebarLayout();
  const button = (
    <LinkOrButtonPart
      className={cn(buttonStyles({ size, variant }), className)}
      data-size={size}
      data-slot="sidebar-menu-button"
      data-variant={variant}
      {...props}
    />
  );
  if (tooltip === undefined || tooltip === null) return button;
  const tooltipProps =
    typeof tooltip === 'object' && 'children' in tooltip
      ? tooltip
      : { children: tooltip };
  return (
    <TooltipTrigger isDisabled={!isIcon}>
      {button}
      <Tooltip
        placement={side === 'start' ? 'end' : 'start'}
        {...tooltipProps}
      />
    </TooltipTrigger>
  );
}

export function SidebarMenuItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      className={cn('group/menu-item relative', className)}
      data-slot="sidebar-menu-item"
      {...props}
    />
  );
}

export function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: { showIcon?: boolean } & ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex h-control-sm items-center gap-2 rounded-md px-2',
        className,
      )}
      data-slot="sidebar-menu-skeleton"
      {...props}
    >
      {showIcon ? <Skeleton className="size-4 rounded-md" /> : null}
      <Skeleton className="h-4 w-3/4 [li:nth-child(5n)>*>&]:w-2/3 [li:nth-child(5n+2)>*>&]:w-1/2 [li:nth-child(5n+3)>*>&]:w-4/5 [li:nth-child(5n+4)>*>&]:w-3/5" />
    </div>
  );
}

export function SidebarMenuSub({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      className={cn(
        'mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-s border-sidebar-border px-2.5 py-0.5 group-data-[collapsible=icon]:hidden rtl:-translate-x-px',
        className,
      )}
      data-slot="sidebar-menu-sub"
      {...props}
    />
  );
}

export function SidebarMenuSubButton({
  className,
  size = 'md',
  ...props
}: SidebarMenuSubButtonProps) {
  return (
    <LinkOrButtonPart
      className={cn(
        focusRing,
        current,
        'flex h-7 w-full min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 text-sidebar-foreground group-data-[collapsible=icon]:hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 data-[size=md]:text-sm data-[size=sm]:text-xs rtl:translate-x-px pressed:bg-sidebar-accent pressed:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground',
        className,
      )}
      data-size={size}
      data-slot="sidebar-menu-sub-button"
      {...props}
    />
  );
}

export function SidebarMenuSubItem({
  className,
  ...props
}: ComponentProps<'li'>) {
  return (
    <li
      className={cn('group/menu-sub-item relative', className)}
      data-slot="sidebar-menu-sub-item"
      {...props}
    />
  );
}

// A link in a sidebar closes the phone's sheet as it navigates. A current
// button takes data-current itself, which React Aria sets only on links.
function LinkOrButtonPart({
  className,
  isCurrent = false,
  ...props
}: { 'data-size': string; 'data-slot': string } & LinkOrButton) {
  const sidebar = use(SidebarContext);
  if (!('href' in props)) {
    return (
      <AriaButton
        {...defined({ 'aria-current': isCurrent || undefined })}
        data-current={isCurrent || undefined}
        {...props}
        className={cn(className)}
      />
    );
  }
  const { onPress } = props;
  return (
    <AriaLink
      {...defined({ 'aria-current': isCurrent ? 'page' : undefined })}
      {...props}
      className={cn(className)}
      onPress={(event: PressEvent) => {
        onPress?.(event);
        if (sidebar?.isMobile === true) sidebar.setOpenMobile(false);
      }}
    />
  );
}

// Set inside a collapsible group; isInstant skips the height animation.
const GroupContext = createContext<{ isInstant: boolean } | null>(null);

const groupLabel =
  'flex h-control-sm w-full shrink-0 items-center gap-2 rounded-md px-2 text-start text-xs font-medium text-sidebar-foreground/[var(--sidebar-label-opacity,70%)] group-has-data-[slot=sidebar-group-action]/sidebar-group:pe-8 transition-[margin,opacity,visibility] duration-200 ease-linear group-data-[collapsible=icon]:invisible group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 [&>svg]:size-4 [&>svg]:shrink-0';

// A dot while the group is closed with the current page inside.
const groupHoldsCurrent =
  'relative before:absolute before:start-0.5 before:top-1/2 before:hidden before:size-1 before:-translate-y-1/2 before:rounded-full before:bg-current forced-colors:before:bg-[CanvasText] aria-[expanded=false]:group-has-data-current/sidebar-group:before:block aria-[expanded=false]:group-has-data-current-ancestor/sidebar-group:before:block';

// In icon mode a collapsible group shows its items, and groups after the first
// are divided by a line where their labels were.
export function SidebarGroup({
  children,
  className,
  defaultExpanded,
  isCollapsible = false,
  isExpanded,
  onExpandedChange,
  ...props
}: SidebarGroupProps) {
  const layout = useSidebarLayout();
  const { hasColors, isIcon } = layout;
  const colored = useMemo(() => ({ ...layout, hasColors: true }), [layout]);
  const {
    isExpanded: isOwnExpanded,
    isInstant,
    setElement,
    setExpanded,
  } = useGroupExpanded(
    isCollapsible ? defaultExpanded : false,
    onExpandedChange,
  );
  return (
    <SidebarLayoutContext value={colored}>
      <div
        className={cn(
          'group/sidebar-group relative flex w-full min-w-0 flex-col p-2 group-data-[collapsible=icon]:not-first:border-t group-data-[collapsible=icon]:not-first:border-sidebar-border',
          !hasColors && pageColors,
          className,
        )}
        data-slot="sidebar-group"
        ref={setElement}
        {...props}
      >
        {isCollapsible ? (
          <GroupContext value={{ isInstant }}>
            <Collapsible
              className="contents"
              isExpanded={isIcon || (isExpanded ?? isOwnExpanded)}
              onExpandedChange={setExpanded}
            >
              {children}
            </Collapsible>
          </GroupContext>
        ) : (
          children
        )}
      </div>
    </SidebarLayoutContext>
  );
}

export function SidebarGroupAction({
  className,
  ...props
}: SidebarGroupActionProps) {
  return (
    <AriaButton
      data-slot="sidebar-group-action"
      {...props}
      className={cx(
        [
          focusRing,
          'absolute end-2.5 top-3 flex aspect-square w-6 items-center justify-center rounded-md p-0 text-sidebar-foreground transition-transform group-data-[collapsible=icon]:hidden after:absolute after:-inset-1.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0',
        ],
        className,
      )}
    />
  );
}

export function SidebarGroupContent({
  className,
  ...props
}: ComponentProps<'div'>) {
  const group = use(GroupContext);
  const content = (
    <div
      className={cn('w-full text-sm', className)}
      data-slot="sidebar-group-content"
      {...props}
    />
  );
  return group ? (
    <CollapsibleContent className={cn(group.isInstant && 'transition-none')}>
      {content}
    </CollapsibleContent>
  ) : (
    content
  );
}

// In a collapsible group the label is the button that opens it. In icon mode
// it fades out of the way and out of the tab order.
export function SidebarGroupLabel({
  children,
  className,
  id,
}: Pick<ComponentProps<'div'>, 'children' | 'className' | 'id'>) {
  if (use(GroupContext) === null) {
    return (
      <div
        className={cn(groupLabel, className)}
        data-slot="sidebar-group-label"
        id={id}
      >
        {children}
      </div>
    );
  }
  return (
    <AriaButton
      className={cn(
        focusRing,
        groupLabel,
        'group/label hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        groupHoldsCurrent,
        className,
      )}
      data-slot="sidebar-group-label"
      {...defined({ id })}
      slot="trigger"
    >
      {children}
      <Icon.ChevronDown className="ms-auto transition-transform group-aria-expanded/label:rotate-180" />
    </AriaButton>
  );
}
