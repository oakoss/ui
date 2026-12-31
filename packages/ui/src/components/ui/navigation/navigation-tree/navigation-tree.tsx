import type { ComponentProps, ReactNode, Ref } from 'react';

import { useObjectRef } from 'react-aria';
import {
  type NavigationTreeItemContentRenderProps as AriaItemState,
  NavigationTree as AriaNavigationTree,
  NavigationTreeItem as AriaNavigationTreeItem,
  NavigationTreeItemContent as AriaNavigationTreeItemContent,
  type NavigationTreeItemProps as AriaNavigationTreeItemProps,
  type NavigationTreeProps as AriaNavigationTreeProps,
  type TreeItemProps as AriaTreeItemProps,
  type Key,
  useLocale,
} from 'react-aria-components';

import type { ItemLinkProps } from '#/components/ui/data/item';

import { useStrings } from '#/components/strings-provider';
import { itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

import {
  Row,
  RowChevron,
  RowIndent,
  RowLabel,
  rowStyles,
  type RowText,
} from './navigation-tree-row';
import {
  defaultMessages,
  type LoadingState,
  MessagesContext,
  type NavigationTreeMessages,
  StatusItem,
  useStatus,
} from './navigation-tree-status';
import {
  didEnterItem,
  RouteContext,
  type TreeState,
  useRoutePath,
  useRowRoute,
  useTreeFocus,
} from './use-navigation-tree';

export type NavigationTreeItemProps<T extends object = object> = {
  // The items inside it, or a React Aria Collection of them.
  children?: ReactNode;
  // At the end of the row, and read after the label.
  count?: ReactNode;
  description?: ReactNode;
  // Controls after the count, such as a menu. Not text fields: the arrow keys
  // move between rows.
  end?: ReactNode;
  // Set once the app knows nothing is inside, so the open item says so.
  isEmpty?: boolean | undefined;
  // Of the items inside it: useAsyncList's, or a query's in the same words.
  loadingState?: LoadingState | undefined;
  // An icon before the label, hidden from screen readers.
  media?: ReactNode;
  // Adds a Try again button after a failed load.
  onRetry?: (() => void) | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
} & LinkProps &
  Omit<
    AriaNavigationTreeItemProps<T>,
    | 'children'
    | 'className'
    | 'focusMode'
    | 'style'
    | 'textValue'
    | keyof ItemLinkProps
  > &
  // Without the current page, which React Aria isn't told; style it with
  // `current:` instead.
  Pick<AriaTreeItemProps, 'className' | 'style'> &
  TextProps;

export type NavigationTreeProps<T extends object> = {
  messages?:
    | { [K in keyof NavigationTreeMessages]?: string | undefined }
    | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
} & Omit<
  AriaNavigationTreeProps<T>,
  'aria-label' | 'aria-labelledby' | 'render'
> &
  TreeName;

export type { NavigationTreeMessages } from './navigation-tree-status';

// `href` can be undefined, for data where some items only hold others.
type LinkProps =
  | ({ href: string | undefined } & Omit<ItemLinkProps, 'href'>)
  | ({ href?: string | undefined } & Partial<
      Record<Exclude<keyof ItemLinkProps, 'href'>, undefined>
    >);

// A label that isn't plain text needs its text too, for typing to jump to it.
type TextProps =
  | { label: Exclude<ReactNode, number | string>; textValue: string }
  | { label: number | string; textValue?: string | undefined };

type TreeName =
  | { 'aria-label': string; 'aria-labelledby'?: string | undefined }
  | { 'aria-label'?: string | undefined; 'aria-labelledby': string };

const itemStyles = cn(
  rowStyles,
  'group/tree-item cursor-default hover:bg-(--tree-fill) hover:text-(--tree-fill-foreground) disabled:opacity-50 forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100 current:bg-(--tree-fill) current:font-medium current:text-(--tree-fill-foreground) forced-colors:current:bg-[Highlight] forced-colors:current:text-[HighlightText] forced-colors:current:forced-color-adjust-none forced-colors:current:focus-visible:outline-[Highlight]',
);

const treeStyles = cn(
  'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
  'flex w-full min-w-0 flex-col [--tree-fill-foreground:var(--color-accent-foreground)] [--tree-fill:var(--color-accent)] in-data-[slot=sidebar]:[--tree-fill-foreground:var(--color-sidebar-accent-foreground)] in-data-[slot=sidebar]:[--tree-fill:var(--color-sidebar-accent)]',
);

// Nested links that open and close, with the keys, focus and loading that
// React Aria's leaves out.
export function NavigationTree<T extends object>({
  'aria-label': label,
  'aria-labelledby': labelledBy,
  className,
  messages,
  selectedRoute,
  ...props
}: NavigationTreeProps<T>) {
  const text = useStrings('navigationTree', defaultMessages, messages);
  return (
    <MessagesContext value={text}>
      <AriaNavigationTree<T>
        data-slot="navigation-tree"
        {...props}
        {...defined({ 'aria-label': label, 'aria-labelledby': labelledBy })}
        className={cx(treeStyles, className)}
        render={(domProps, { state }) => (
          <TreeElement {...domProps} route={selectedRoute} state={state} />
        )}
      />
    </MessagesContext>
  );
}

// Its label links to `href`; without one, the whole row opens and closes it.
export function NavigationTreeItem<T extends object>({
  children,
  className,
  count,
  description,
  end,
  href,
  isEmpty = false,
  label,
  loadingState,
  media,
  onRetry,
  rel,
  render,
  routerOptions,
  target,
  textValue,
  ...props
}: NavigationTreeItemProps<T>) {
  const status = useStatus(loadingState, isEmpty);
  return (
    <AriaNavigationTreeItem<T>
      data-slot="navigation-tree-item"
      {...props}
      {...defined({ href, rel, routerOptions, target })}
      className={cx(itemStyles, className)}
      render={(domProps, { id }) => (
        <RowElement {...domProps} href={href} rowKey={id} />
      )}
      textValue={itemTextValue(textValue, label) ?? ''}
    >
      <AriaNavigationTreeItemContent>
        {(item) => (
          <ItemRow
            {...{ count, description, end, href, item, label, media, render }}
          />
        )}
      </AriaNavigationTreeItemContent>
      {status === null ? null : (
        // A new row for each kind, so focus moves from a retry to what it found.
        <StatusItem
          key={status === 'retrying' ? 'failed' : status}
          onRetry={onRetry}
          status={status}
        />
      )}
      {children}
    </AriaNavigationTreeItem>
  );
}

function ItemRow({
  end,
  href,
  item,
  media,
  render,
  ...text
}: {
  end: ReactNode;
  href: string | undefined;
  item: AriaItemState;
  media: ReactNode;
  render: ItemLinkProps['render'] | undefined;
} & RowText) {
  const { isCurrent, isCurrentAncestor } = useRowRoute(item.id, href);
  const isClosedAncestor = isCurrentAncestor && !item.isExpanded;
  const marker = isClosedAncestor ? 'ancestor' : undefined;
  const link = {
    ...defined({ render }),
    ...(isCurrent && { 'aria-current': 'page' as const }),
  };
  return (
    <Row level={item.level} marker={isCurrent ? 'current' : marker}>
      {item.hasChildItems ? <RowChevron /> : <RowIndent />}
      {isEmptyNode(media) ? null : (
        <span
          aria-hidden
          className="flex h-8 shrink-0 items-center pe-2 pointer-coarse:h-9 [&_svg:not([class*='size-'])]:size-4"
          data-slot="navigation-tree-media"
        >
          {media}
        </span>
      )}
      <RowLabel
        {...text}
        link={href === undefined || item.isDisabled ? null : link}
      />
      {isEmptyNode(end) ? null : (
        <span
          className="relative z-10 flex h-8 shrink-0 items-center gap-1 *:after:min-h-8 *:after:min-w-0 pointer-coarse:h-9 pointer-coarse:*:after:min-h-9"
          data-slot="navigation-tree-end"
        >
          {end}
        </span>
      )}
    </Row>
  );
}

function RowElement({
  href,
  rowKey,
  ...props
}: {
  href: string | undefined;
  rowKey: Key | undefined;
} & ComponentProps<'div'>) {
  const { isCurrent, isCurrentAncestor } = useRowRoute(rowKey, href);
  return (
    <div
      {...props}
      data-current={isCurrent || undefined}
      data-current-ancestor={isCurrentAncestor || undefined}
    />
  );
}

function TreeElement({
  onKeyDownCapture,
  ref,
  route,
  state,
  ...props
}: {
  route: null | string | undefined;
  state: TreeState;
} & ComponentProps<'div'>) {
  const treeRef = useObjectRef(ref);
  const { direction } = useLocale();
  const focusProps = useTreeFocus(state, route, treeRef);
  return (
    <RouteContext value={useRoutePath(state, route)}>
      <div
        {...props}
        {...focusProps}
        onKeyDownCapture={(event) => {
          const inward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
          if (event.key === inward && didEnterItem(state, event)) return;
          onKeyDownCapture?.(event);
        }}
        ref={treeRef}
      />
    </RouteContext>
  );
}
