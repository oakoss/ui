import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import {
  Header as AriaHeader,
  type HeaderProps as AriaHeaderProps,
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  type ListBoxItemProps as AriaListBoxItemProps,
  ListBoxLoadMoreItem as AriaListBoxLoadMoreItem,
  ListBoxSection as AriaListBoxSection,
  type ListBoxSectionProps as AriaListBoxSectionProps,
  Text as AriaText,
  ButtonContext,
  Collection,
  composeRenderProps,
  type Key,
  ListBoxContext,
  OverlayTriggerStateContext,
  PopoverContext,
  useSlottedContext,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import {
  PopoverContent,
  type PopoverContentProps,
} from '#/components/ui/overlays/popover';
import { useCloseWhenDisabled } from '#/hooks/use-held-focus';
import { emptyState, itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export type ListBoxItemProps<T extends object = object> = {
  children?: ReactNode;
  description?: ReactNode;
  // An avatar or icon before the text, hidden from screen readers.
  media?: ReactNode;
} & Omit<AriaListBoxItemProps<T>, 'children'>;

// A function child renders each of items; dependencies re-render them when
// outside state the function reads changes.
export type ListBoxOptions<T extends object> = (
  | { children: (item: T) => ReactNode; items: Iterable<T> }
  | { children?: ReactNode; items?: never }
) & { dependencies?: readonly unknown[] };

// Each part takes the component it belongs to, which names its data-slot.
export type ListKind = 'combobox' | 'select';

// With onLoadMore, a row after the options shows loadMore and fetches the next
// page as it scrolls into view. A failure row takes its place.
type ListBoxProps<T extends object> = {
  children?: ((item: T) => ReactNode) | ReactNode;
  dependencies?: readonly unknown[] | undefined;
  emptyLabel?: string;
  failure?: ReactNode;
  // Shows loadMore in an empty list, which has no results to report yet.
  isLoading?: boolean;
  isLoadingMore?: boolean;
  items?: Iterable<T> | undefined;
  kind: ListKind;
  loadMore?: ReactNode;
  onLoadMore?: (() => void) | undefined;
  // Leaves out every other option, as those of an earlier search. A field
  // reads its chosen option's text from the list, so that one has to stay.
  onlyKeys?: ReadonlySet<Key> | undefined;
};

type TriggerView = 'moving' | 'out of view' | 'still';

const listSelector = '[data-slot=combobox-content]';

const OnlyKeysContext = createContext<ReadonlySet<Key> | undefined>(undefined);

export function ListBox<T extends object>({
  children,
  dependencies,
  emptyLabel,
  failure,
  isLoading = false,
  isLoadingMore,
  items,
  kind,
  loadMore,
  onLoadMore,
  onlyKeys,
}: ListBoxProps<T>) {
  // A ComboBox or Select passes its items through context, which the
  // collection doesn't read.
  const context = useSlottedContext(ListBoxContext);
  const hasFailure = failure !== null && failure !== undefined;
  return (
    <AriaListBox<T>
      className="max-h-[inherit] overflow-y-auto overscroll-contain outline-none"
      data-slot={`${kind}-list`}
      {...defined({
        renderEmptyState: isLoading
          ? () => <div className="flex justify-center py-1.5">{loadMore}</div>
          : emptyState(emptyLabel, 'px-2 py-1.5'),
      })}
    >
      <OnlyKeysContext value={onlyKeys}>
        <Collection
          {...defined({ dependencies, items: items ?? context?.items })}
        >
          {children}
        </Collection>
      </OnlyKeysContext>
      {failure}
      {hasFailure || onLoadMore === undefined ? null : (
        <AriaListBoxLoadMoreItem
          className="flex justify-center py-1.5"
          {...defined({ isLoading: isLoadingMore })}
          onLoadMore={onLoadMore}
        >
          {loadMore}
        </AriaListBoxLoadMoreItem>
      )}
    </AriaListBox>
  );
}

export function ListBoxHeader({
  className,
  kind,
  ...props
}: { kind: ListKind } & AriaHeaderProps) {
  if (use(OnlyKeysContext)) return null;
  return (
    <AriaHeader
      className={cn(
        'px-2 py-1.5 text-xs font-medium text-muted-foreground',
        className,
      )}
      data-slot={`${kind}-label`}
      {...props}
    />
  );
}

// Options with a description name themselves by the label slot alone.
export function ListBoxItem<T extends object>({
  children,
  className,
  description,
  kind,
  media,
  textValue,
  ...props
}: { kind: ListKind } & ListBoxItemProps<T>) {
  if (useIsLeftOut(props.id)) return null;
  return (
    <AriaListBoxItem
      className={cx(
        [
          // Forced colors' backplate would cover the focused option's text.
          // A description stays muted until its own option has focus, not
          // the list.
          'relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none focus:bg-accent focus:text-accent-foreground disabled:opacity-50 forced-colors:focus:bg-[Highlight] forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100 [&_[slot=description]]:text-xs [&_[slot=description]]:text-muted-foreground focus:[&_[slot=description]]:text-inherit',
          'pe-8',
        ],
        className,
      )}
      data-slot={`${kind}-item`}
      {...defined({ textValue: itemTextValue(textValue, children) })}
      {...props}
    >
      {composeRenderProps(
        <ItemContent description={description} kind={kind} media={media}>
          {children}
        </ItemContent>,
        (content, { isSelected }) => (
          <>
            {content}
            {isSelected ? (
              <Icon.Check
                aria-hidden
                className="absolute end-2 size-4"
                data-slot={`${kind}-item-indicator`}
              />
            ) : null}
          </>
        ),
      )}
    </AriaListBoxItem>
  );
}

// At least the field's width, capped inside React Aria's 12px viewport padding.
export function ListBoxPopover({
  className,
  kind,
  offset = 4,
  placement = 'bottom start',
  shouldUpdatePosition = true,
  ...props
}: { kind: ListKind } & PopoverContentProps) {
  const { state, view } = useStayThroughScroll(
    kind === 'combobox',
    props.triggerRef,
  );
  // The trigger's, which a read-only Combobox disables too.
  const isDisabled = useSlottedContext(ButtonContext)?.isDisabled === true;
  useCloseWhenDisabled(isDisabled, state?.isOpen === true, () => {
    // A Combobox's `close` can save what was typed.
    state?.setOpen(false);
  });
  return (
    <OverlayTriggerStateContext value={state}>
      <PopoverContent
        className={cn(
          view === 'out of view' && 'invisible',
          'w-auto max-w-[calc(100%-24px)] min-w-[min(var(--trigger-width),calc(100%-24px))] p-1',
          className,
        )}
        closesAtOnce={isDisabled}
        data-slot={`${kind}-content`}
        offset={offset}
        placement={placement}
        shouldUpdatePosition={shouldUpdatePosition && view === 'still'}
        {...props}
      />
    </OverlayTriggerStateContext>
  );
}

// Sections divide themselves: a separator is no valid child of a listbox.
export function ListBoxSection<T extends object>({
  className,
  kind,
  ...props
}: { kind: ListKind } & AriaListBoxSectionProps<T>) {
  if (use(OnlyKeysContext)) {
    const { children, dependencies, items } = props;
    return (
      <Collection {...defined({ dependencies, items })}>{children}</Collection>
    );
  }
  return (
    <AriaListBoxSection
      className={cn(
        'not-first:-mx-1 not-first:mt-1 not-first:border-t not-first:border-border not-first:px-1 not-first:pt-1',
        className,
      )}
      data-slot={`${kind}-group`}
      {...props}
    />
  );
}

function isZoomed() {
  return (window.visualViewport?.scale ?? 1) > 1;
}

function ItemContent({
  children,
  description,
  kind,
  media,
}: {
  children: ReactNode;
  description: ReactNode;
  kind: ListKind;
  media: ReactNode;
}) {
  return (
    <>
      {isEmptyNode(media) ? null : (
        <span
          aria-hidden
          className="flex shrink-0 [&_svg:not([class*='size-'])]:size-4"
          data-slot={`${kind}-item-media`}
        >
          {media}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col wrap-break-word">
        <AriaText slot="label">{children}</AriaText>
        {description === undefined ? null : (
          <AriaText slot="description">{description}</AriaText>
        )}
      </span>
    </>
  );
}

// Where the trigger is on the screen. An IntersectionObserver counts the page
// behind the keyboard as in view. A pinch zoom also shrinks the visual viewport,
// but covers nothing.
function screenPlace(trigger: Element) {
  const { bottom, top } = trigger.getBoundingClientRect();
  const view = trigger.ownerDocument.defaultView;
  if (!view?.visualViewport) return { isBehindKeyboard: false, top };
  const { height, pageTop } = view.visualViewport;
  // Safari counts a box's position from the visible part of the page and other
  // browsers from the whole window, which offsetTop doesn't tell apart.
  const start = pageTop - view.scrollY;
  return {
    isBehindKeyboard: !isZoomed() && (bottom <= start || top >= start + height),
    top: top - start,
  };
}

function useIsLeftOut(id: Key | undefined) {
  const onlyKeys = use(OnlyKeysContext);
  return onlyKeys !== undefined && (id === undefined || !onlyKeys.has(id));
}

// React Aria closes a Combobox's list when the page scrolls, and closing clears
// typed text that chose nothing. The list stays with its field instead, hidden
// while the field is out of view, and React Aria places it again once the field
// stops moving. A Select's list covers the page, so scrolling never closes it.
function useStayThroughScroll(
  isCombobox: boolean,
  triggerRef: PopoverContentProps['triggerRef'],
) {
  const state = use(OverlayTriggerStateContext);
  const view = useTriggerView(isCombobox && state?.isOpen === true, triggerRef);
  const isScrollingRef = useRef(false);
  // Before React Aria's own listener, which it adds in an effect.
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const note = () => {
      isScrollingRef.current = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        isScrollingRef.current = false;
      }, 0);
    };
    addEventListener('scroll', note, true);
    return () => {
      clearTimeout(timer);
      removeEventListener('scroll', note, true);
    };
  }, []);
  if (!isCombobox || !state) return { state, view };
  const close = () => {
    if (!isScrollingRef.current) state.close();
  };
  return { state: { ...state, close }, view };
}

// Whether the trigger is out of view, past the edge of the page or of a box that
// clips it or behind an on-screen keyboard, or moving. It stays out of view as
// the list closes, or a hidden one would flash.
function useTriggerView(
  isActive: boolean,
  ownRef: PopoverContentProps['triggerRef'],
) {
  const contextRef = useSlottedContext(PopoverContext)?.triggerRef;
  const triggerRef = ownRef ?? contextRef;
  const viewRef = useRef<TriggerView>('still');
  const subscribe = useCallback(
    (onChange: () => void) => {
      const trigger = isActive ? triggerRef?.current : undefined;
      const stop = watchTrigger(trigger, (view) => {
        viewRef.current = view;
        onChange();
      });
      return () => {
        stop?.();
        if (viewRef.current === 'moving') viewRef.current = 'still';
      };
    },
    [isActive, triggerRef],
  );
  // A store's change renders before the next event, where a state's may not.
  return useSyncExternalStore(
    subscribe,
    () => viewRef.current,
    () => 'still' as const,
  );
}

function watchTrigger(
  trigger: Element | null | undefined,
  report: (view: TriggerView) => void,
) {
  if (!trigger) return null;
  let isClipped = false;
  let isMoving = false;
  let { isBehindKeyboard, top } = screenPlace(trigger);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    if (isClipped || isBehindKeyboard) report('out of view');
    else report(isMoving ? 'moving' : 'still');
  };
  const onMove = () => {
    isMoving = !isZoomed();
    clearTimeout(timer);
    timer = setTimeout(() => {
      isMoving = false;
    }, 150);
  };
  // An app can move the trigger too, which no event reports.
  const lookEachFrame = () => {
    const last = top;
    ({ isBehindKeyboard, top } = screenPlace(trigger));
    if (top !== last) onMove();
    look();
    frame = requestAnimationFrame(lookEachFrame);
  };
  let frame = requestAnimationFrame(lookEachFrame);
  const observer = new IntersectionObserver((entries) => {
    isClipped = entries.at(-1)?.isIntersecting === false;
  });
  observer.observe(trigger);
  // Mobile Safari reports a resize before the first scroll, and React Aria
  // moves the list on a resize. A finger on the list scrolls only its options.
  const onTouchMove = ({ target }: Event) => {
    if (target instanceof Element && target.closest(listSelector)) return;
    onMove();
    look();
  };
  addEventListener('touchmove', onTouchMove, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    observer.disconnect();
    removeEventListener('touchmove', onTouchMove);
  };
}
