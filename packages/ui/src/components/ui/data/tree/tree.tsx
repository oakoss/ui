import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type Ref,
  use,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  Tree as AriaTree,
  TreeItem as AriaTreeItem,
  TreeItemContent as AriaTreeItemContent,
  type TreeItemContentRenderProps as AriaTreeItemContentRenderProps,
  type TreeItemProps as AriaTreeItemProps,
  type TreeItemRenderProps as AriaTreeItemRenderProps,
  type TreeProps as AriaTreeProps,
  CheckboxButton,
  CheckboxField,
  CheckboxFieldContext,
  type Key,
  useSlottedContext,
} from 'react-aria-components';

import type { TreeState } from '#/hooks/use-tree-focus';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import {
  itemStyles,
  Row,
  RowChevron,
  RowEnd,
  RowIndent,
  RowMedia,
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
  notSelectable,
  type TreeMessages,
} from '#/components/ui/data/tree-status';
import { CheckboxIndicator } from '#/components/ui/inputs/checkbox';
import { itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

import {
  SelectedInsideContext,
  useRowsChange,
  useSelectedInside,
  useSelection,
  useShownSelection,
} from './use-tree';

export type TreeItemProps = {
  id: Key;
  // Off for an item that only holds others: a press anywhere on it opens or
  // closes it.
  isSelectable?: boolean | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
} & Omit<
  AriaTreeItemProps,
  | 'allowsArrowNavigation'
  | 'children'
  | 'focusMode'
  | 'id'
  | 'onAction'
  | 'render'
  | 'textValue'
  | 'value'
  | LinkProps
> &
  RowTextProps &
  TreeRowProps;

export type TreeProps<T extends object> = {
  // Shown while there are no items, in place of the default text, such as a
  // sentence and a button.
  emptyState?: ReactNode;
  messages?: { [K in keyof TreeMessages]?: string | undefined } | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
  // With single selection, a check mark at the end of the selected row in place
  // of the bar at its start.
  showCheckmark?: boolean | undefined;
} & Omit<
  AriaTreeProps<T>,
  | 'aria-label'
  | 'aria-labelledby'
  | 'defaultSelectedKeys'
  | 'disabledBehavior'
  | 'dragAndDropHooks'
  | 'escapeKeyBehavior'
  | 'keyboardNavigationBehavior'
  | 'render'
  | 'renderEmptyState'
  | 'selectionBehavior'
  | keyof Selecting
> &
  TreeName &
  TreeSelection;

export type { TreeMessages } from '#/components/ui/data/tree-status';

// The app holds the selection, as in ItemList. A press can't both select an
// item and open it, so `onAction` goes with checkboxes or no selection.
export type TreeSelection =
  | ({ onAction?: undefined } & Omit<Selecting, 'onAction'>)
  | ({ selectionMode: 'multiple' | 'none' } & Omit<Selecting, 'selectionMode'>)
  | ({ selectionMode?: 'none' | undefined } & Partial<
      Record<Exclude<keyof Selecting, 'onAction' | 'selectionMode'>, undefined>
    > &
      Pick<Selecting, 'onAction'>);

type Inside = { hasChildItems: boolean | undefined } & Pick<
  TreeRowProps,
  'children' | 'isEmpty' | 'loadingState'
>;

// NavigationTree has links.
type LinkProps =
  | 'download'
  | 'href'
  | 'hrefLang'
  | 'ping'
  | 'referrerPolicy'
  | 'rel'
  | 'routerOptions'
  | 'target';

type Selecting = {
  disallowEmptySelection?: boolean | undefined;
  onAction?: ((key: Key) => void) | undefined;
  onSelectionChange: (keys: Set<Key>) => void;
  selectedKeys: readonly Key[] | ReadonlySet<Key>;
  selectionMode: 'multiple' | 'none' | 'single';
};

// Stays the same while the tree does, so its items aren't made again.
type TreeSettings = {
  act: ((key: Key) => void) | undefined;
  showCheckmark: boolean;
  toggle: (key: Key) => void;
};

const SettingsContext = createContext<null | TreeSettings>(null);

const RowIdContext = createContext('');

const treeItemStyles = cn(
  itemStyles,
  'selected:bg-primary/10 selected:text-foreground selected:hover:bg-primary/15 dark:selected:bg-primary/20 dark:selected:hover:bg-primary/25',
);

// Nested items to choose from, with the keys, focus and loading that React
// Aria's leaves out. For links, use NavigationTree.
export function Tree<T extends object>({
  'aria-label': label,
  'aria-labelledby': labelledBy,
  className,
  disallowEmptySelection,
  emptyState,
  messages,
  onAction,
  onSelectionChange,
  selectedKeys,
  selectionMode = 'none',
  showCheckmark = false,
  ...props
}: TreeProps<T>) {
  const text = useStrings('tree', defaultMessages, messages);
  const tree = useTree({
    onAction,
    onSelectionChange,
    selectedKeys: selectionMode === 'none' ? undefined : selectedKeys,
    showCheckmark,
  });
  return (
    <MessagesContext value={text}>
      <SettingsContext value={tree.settings}>
        <AriaTree<T>
          data-slot="tree"
          {...props}
          {...defined({
            'aria-label': label,
            'aria-labelledby': labelledBy,
            disallowEmptySelection,
            selectedKeys: tree.keys,
          })}
          className={cx(treeStyles, className)}
          // Escape is for the dialog around it.
          escapeKeyBehavior="none"
          keyboardNavigationBehavior="tab"
          onSelectionChange={tree.onChange}
          render={(domProps, { state }) => (
            <SelectableTree {...domProps} state={state} tree={tree} />
          )}
          renderEmptyState={() => <EmptyState>{emptyState}</EmptyState>}
          selectionMode={selectionMode}
        />
      </SettingsContext>
    </MessagesContext>
  );
}

export function TreeItem({
  children,
  className,
  count,
  description,
  end,
  hasChildItems,
  id,
  isDisabled = false,
  isEmpty,
  isSelectable = true,
  label,
  loadingState,
  media,
  onRetry,
  textValue,
  ...props
}: TreeItemProps) {
  const row = { count, description, end, isSelectable };
  return (
    <AriaTreeItem
      data-slot="tree-item"
      {...props}
      {...useItemState(id, isDisabled, isSelectable, {
        children,
        hasChildItems,
        isEmpty,
        loadingState,
      })}
      {...defined({ hasChildItems })}
      allowsArrowNavigation
      className={cx(treeItemStyles, className)}
      id={id}
      render={(domProps, item) => (
        <RowElement {...domProps} {...row} item={item} />
      )}
      textValue={itemTextValue(textValue, label) ?? ''}
    >
      <AriaTreeItemContent>
        {(item) => <ItemRow {...row} item={item} label={label} media={media} />}
      </AriaTreeItemContent>
      <ItemStatus {...{ isEmpty, loadingState, onRetry }} />
      {children}
    </AriaTreeItem>
  );
}

function canOpen({
  children,
  hasChildItems = false,
  isEmpty = false,
  loadingState = 'idle',
}: Inside) {
  return (
    hasChildItems ||
    isEmpty ||
    loadingState !== 'idle' ||
    !isEmptyNode(children)
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  const { emptyLabel } = use(MessagesContext);
  return (
    <div
      className="flex flex-col items-start gap-2 px-2 py-1.5 text-sm text-muted-foreground"
      data-slot="tree-empty-state"
    >
      {children ?? emptyLabel}
    </div>
  );
}

function ItemRow({
  count,
  description,
  end,
  isSelectable,
  item,
  label,
  media,
}: {
  isSelectable: boolean;
  item: AriaTreeItemContentRenderProps;
  label: ReactNode;
} & Pick<TreeRowProps, 'count' | 'description' | 'end' | 'media'>) {
  const ids = rowTextIds(use(RowIdContext), { count, description });
  const isHolding = useIsHolding(item);
  const { hasChildItems, isSelected, level, selectionMode } = item;
  const isSingle = selectionMode === 'single';
  const hasCheckmark = use(SettingsContext)?.showCheckmark === true && isSingle;
  const holding = isHolding ? 'ancestor' : undefined;
  const hasBar = isSelected && isSingle && !hasCheckmark;
  return (
    <Row level={level} marker={hasBar ? 'selected' : holding}>
      {hasChildItems ? <RowChevron /> : <RowIndent />}
      {selectionMode === 'multiple' ? (
        <span
          className="flex h-8 w-6 shrink-0 items-center self-start pointer-coarse:h-9 pointer-coarse:w-7"
          data-slot="tree-item-choice"
        >
          {isSelectable ? <RowCheckbox item={item} /> : null}
        </span>
      ) : null}
      <RowMedia>{media}</RowMedia>
      <RowText count={count} description={description} ids={ids}>
        <span data-slot="tree-row-label">{label}</span>
      </RowText>
      {hasCheckmark ? (
        <span
          aria-hidden
          className="flex h-8 w-5 shrink-0 items-center justify-end pointer-coarse:h-9"
          data-slot="tree-item-check"
        >
          {isSelected ? <Icon.Check className="size-4" /> : null}
        </span>
      ) : null}
      <RowEnd>{end}</RowEnd>
    </Row>
  );
}

// The row takes its presses, since Safari sends a tap beside the box to
// neither. Where the row opens something, the box takes its own, and selects a
// range with Shift as the row would.
function RowCheckbox({ item }: { item: AriaTreeItemContentRenderProps }) {
  const hasAction = use(SettingsContext)?.act !== undefined;
  const { onChange, ...props } =
    useSlottedContext(CheckboxFieldContext, 'selection') ?? {};
  const isRangeRef = useRef(false);
  return (
    <CheckboxField
      {...props}
      className="size-full"
      excludeFromTabOrder
      onChange={(isSelected) => {
        if (isRangeRef.current) {
          item.state.selectionManager.extendSelection(item.id);
        } else onChange?.(isSelected);
        isRangeRef.current = false;
      }}
      slot={null}
    >
      <CheckboxButton
        className={cn(
          'relative z-10 flex size-full items-center',
          !hasAction && 'pointer-events-none',
        )}
        data-slot="tree-item-checkbox"
        onPointerDownCapture={(event) => {
          isRangeRef.current = event.shiftKey;
        }}
      >
        {(state) => (
          <CheckboxIndicator isCard state={state} targetSize={false} />
        )}
      </CheckboxButton>
    </CheckboxField>
  );
}

function RowElement({
  children,
  className,
  count,
  description,
  end,
  isSelectable,
  item,
  ...props
}: {
  isSelectable: boolean;
  item: AriaTreeItemRenderProps;
} & ComponentProps<'div'> &
  Pick<TreeRowProps, 'count' | 'description' | 'end'>) {
  const { selectedInsideLabel } = use(MessagesContext);
  const ownId = useId();
  const id = props.id ?? ownId;
  const isHolding = useIsHolding(item);
  const ids = rowTextIds(id, { count, description });
  const holdingId = isHolding ? `${id}-holding` : undefined;
  const describedBy = [ids.count, ids.description, holdingId]
    .filter((each) => each !== undefined)
    .join(' ');
  const hasAction = use(SettingsContext)?.act !== undefined;
  // A press on it does nothing. Its controls still work, so with some it only
  // looks fainter: a disabled row would make them unavailable too.
  const isInert =
    !isSelectable &&
    !hasAction &&
    !item.hasChildItems &&
    item.selectionMode !== 'none';
  return (
    <div
      {...props}
      {...(describedBy !== '' && { 'aria-describedby': describedBy })}
      {...(isInert &&
        isEmptyNode(end) && { 'aria-disabled': true, 'data-disabled': true })}
      className={cn(className, isInert && 'text-muted-foreground')}
      data-selected-inside={isHolding || undefined}
    >
      <RowIdContext value={id}>{children}</RowIdContext>
      {isHolding ? (
        <span hidden id={holdingId}>
          {selectedInsideLabel}
        </span>
      ) : null}
    </div>
  );
}

function SelectableTree({
  ref,
  state,
  tree: { endRange, stateRef },
  ...props
}: {
  state: TreeState;
  tree: Pick<ReturnType<typeof useTree>, 'endRange' | 'stateRef'>;
} & ComponentProps<'div'>) {
  const treeRef = useObjectRef(ref);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state, stateRef]);
  useRowsChange(state, endRange);
  useShownSelection(state, treeRef);
  return (
    <SelectedInsideContext value={useSelectedInside(state)}>
      <TreeElement {...props} ref={treeRef} state={state} />
    </SelectedInsideContext>
  );
}

// Closed, with something selected inside it.
function useIsHolding({ id, isExpanded }: AriaTreeItemRenderProps) {
  return use(SelectedInsideContext).has(id) && !isExpanded;
}

function useItemState(
  id: Key,
  isDisabled: boolean,
  isSelectable: boolean,
  inside: Inside,
) {
  const settings = use(SettingsContext);
  if (isDisabled) return { isDisabled };
  const isOpener = !isSelectable && canOpen(inside);
  const press = isOpener ? settings?.toggle : settings?.act;
  return {
    ...(!isSelectable && notSelectable),
    ...(press && {
      onAction: () => {
        press(id);
      },
    }),
  };
}

function useTree({
  onAction,
  onSelectionChange,
  selectedKeys,
  showCheckmark,
}: {
  [K in 'onAction' | 'onSelectionChange' | 'selectedKeys']:
    | Selecting[K]
    | undefined;
} & { showCheckmark: boolean }) {
  const stateRef = useRef<null | TreeState>(null);
  const actionRef = useRef(onAction);
  useLayoutEffect(() => {
    actionRef.current = onAction;
  }, [onAction]);
  const hasAction = onAction !== undefined;
  const settings = useMemo(
    () => ({
      act: hasAction ? (key: Key) => actionRef.current?.(key) : undefined,
      showCheckmark,
      toggle: (key: Key) => stateRef.current?.toggleKey(key),
    }),
    [hasAction, showCheckmark],
  );
  const selection = useSelection({ onSelectionChange, selectedKeys, stateRef });
  return { ...selection, settings, stateRef };
}
