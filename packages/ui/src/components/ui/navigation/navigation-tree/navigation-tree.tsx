import { type ComponentProps, type ReactNode, type Ref, useId } from 'react';
import { useObjectRef } from 'react-aria';
import {
  type NavigationTreeItemContentRenderProps as AriaItemState,
  Link as AriaLink,
  NavigationTree as AriaNavigationTree,
  NavigationTreeItem as AriaNavigationTreeItem,
  NavigationTreeItemContent as AriaNavigationTreeItemContent,
  type NavigationTreeItemProps as AriaNavigationTreeItemProps,
  type NavigationTreeProps as AriaNavigationTreeProps,
  type TreeItemProps as AriaTreeItemProps,
  type Key,
} from 'react-aria-components';

import type { ItemLinkProps } from '#/components/ui/data/item';
import type { TreeState } from '#/hooks/use-tree-focus';

import { useStrings } from '#/components/strings-provider';
import {
  Row,
  RowChevron,
  RowEnd,
  RowIndent,
  RowMedia,
  rowStyles,
  RowText,
  rowTextIds,
  type RowTextProps,
  TreeElement,
  type TreeName,
  type TreeRowProps,
  treeStyles,
} from '#/components/ui/data/tree-row';
import {
  defaultMessages,
  ItemStatus,
  MessagesContext,
  type TreeMessages,
} from '#/components/ui/data/tree-status';
import { itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';

import {
  RouteContext,
  useRoutePath,
  useRowRoute,
  useShownRoute,
} from './use-navigation-tree';

export type NavigationTreeItemProps<T extends object = object> = {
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
  RowTextProps &
  TreeRowProps;

export type NavigationTreeProps<T extends object> = {
  messages?: { [K in keyof TreeMessages]?: string | undefined } | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
} & Omit<
  AriaNavigationTreeProps<T>,
  'aria-label' | 'aria-labelledby' | 'render'
> &
  TreeName;

export type { TreeMessages as NavigationTreeMessages } from '#/components/ui/data/tree-status';

// `href` can be undefined, for data where some items only hold others.
type LinkProps =
  | ({ href: string | undefined } & Omit<ItemLinkProps, 'href'>)
  | ({ href?: string | undefined } & Partial<
      Record<Exclude<keyof ItemLinkProps, 'href'>, undefined>
    >);

const itemStyles = cn(
  rowStyles,
  'group/tree-item cursor-default hover:bg-(--tree-fill) hover:text-(--tree-fill-foreground) disabled:opacity-50 forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100 current:bg-(--tree-fill) current:font-medium current:text-(--tree-fill-foreground) forced-colors:current:bg-[Highlight] forced-colors:current:text-[HighlightText] forced-colors:current:forced-color-adjust-none forced-colors:current:focus-visible:outline-[Highlight]',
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
  const text = useStrings('tree', defaultMessages, messages);
  return (
    <MessagesContext value={text}>
      <AriaNavigationTree<T>
        data-slot="navigation-tree"
        {...props}
        {...defined({ 'aria-label': label, 'aria-labelledby': labelledBy })}
        className={cx(treeStyles, className)}
        render={(domProps, { state }) => (
          <RoutedTree {...domProps} route={selectedRoute} state={state} />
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
  isEmpty,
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
      <ItemStatus {...{ isEmpty, loadingState, onRetry }} />
      {children}
    </AriaNavigationTreeItem>
  );
}

// The link covers the row, so a press on its padding or count goes through the
// app's router too. Its name is the label alone; the rest describes it.
function ItemRow({
  count,
  description,
  end,
  href,
  item,
  label,
  media,
  render,
}: {
  href: string | undefined;
  item: AriaItemState;
  label: ReactNode;
  render: ItemLinkProps['render'] | undefined;
} & Pick<TreeRowProps, 'count' | 'description' | 'end' | 'media'>) {
  const { isCurrent, isCurrentAncestor } = useRowRoute(item.id, href);
  const id = useId();
  const ids = rowTextIds(id, { count, description });
  const describedBy = [ids.count, ids.description].filter(
    (each) => each !== undefined,
  );
  const isClosedAncestor = isCurrentAncestor && !item.isExpanded;
  const marker = isClosedAncestor ? 'ancestor' : undefined;
  return (
    <Row level={item.level} marker={isCurrent ? 'current' : marker}>
      {item.hasChildItems ? <RowChevron /> : <RowIndent />}
      <RowMedia>{media}</RowMedia>
      <RowText count={count} description={description} ids={ids}>
        {href === undefined || item.isDisabled ? (
          <span data-slot="tree-row-label">{label}</span>
        ) : (
          <AriaLink
            {...defined({ render })}
            {...(isCurrent && { 'aria-current': 'page' })}
            {...(describedBy.length > 0 && {
              'aria-describedby': describedBy.join(' '),
            })}
            className="outline-none after:absolute after:inset-0 after:rounded-md"
            data-slot="navigation-tree-link"
          >
            {label}
          </AriaLink>
        )}
      </RowText>
      <RowEnd>{end}</RowEnd>
    </Row>
  );
}

function RoutedTree({
  ref,
  route,
  state,
  ...props
}: {
  route: null | string | undefined;
  state: TreeState;
} & ComponentProps<'div'>) {
  const treeRef = useObjectRef(ref);
  useShownRoute(state, route, treeRef);
  return (
    <RouteContext value={useRoutePath(state, route)}>
      <TreeElement {...props} ref={treeRef} state={state} />
    </RouteContext>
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
