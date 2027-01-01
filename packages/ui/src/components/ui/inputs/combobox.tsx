import {
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  type ComboBoxProps as AriaComboBoxProps,
  type HeaderProps as AriaHeaderProps,
  type ListBoxSectionProps as AriaListBoxSectionProps,
  type AsyncListData,
  ButtonContext,
  ComboBoxContext,
  ComboBoxStateContext,
  composeRenderProps,
  type Key,
  useFilter,
  useSlottedContext,
} from 'react-aria-components';

import type { FieldMessages } from '#/components/ui/inputs/field';
import type { PopoverContentProps } from '#/components/ui/overlays/popover';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Spinner } from '#/components/ui/feedback/spinner';
import { buttonStyles } from '#/components/ui/inputs/button';
import { Input, type InputSize } from '#/components/ui/inputs/input';
import {
  DecoratedInputGroup,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  ListBox,
  ListBoxHeader,
  ListBoxItem,
  type ListBoxItemProps,
  type ListBoxOptions,
  ListBoxPopover,
  ListBoxSection,
} from '#/components/ui/inputs/list-box';
import {
  missingFields,
  useValueMissing,
} from '#/components/ui/inputs/report-value-missing';
import { useDelayed } from '#/hooks/use-delayed';
import { useRestoreText } from '#/hooks/use-restore-text';
import { announce } from '#/lib/announce';
import { hasEveryWord } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';

const defaultStrings = {
  clearLabel: 'Clear',
  emptyLabel: 'No results',
  errorLabel: 'Couldn’t load results.',
  retryLabel: 'Try again',
};

declare global {
  interface OakossUiStrings {
    combobox: typeof defaultStrings;
  }
}

const ChosenContext = createContext<ReadonlySet<Key>>(new Set());

const fieldButton = buttonStyles({
  size: 'icon-sm',
  targetSize: false,
  variant: 'ghost',
});

export type ComboboxItemProps<T extends object = object> = ListBoxItemProps<T>;

// The list renders the items of the ComboBox around it.
export type ComboboxListProps<T extends object> = {
  children?: ((item: T) => ReactNode) | ReactNode;
  dependencies?: readonly unknown[] | undefined;
} & Pick<
  Parts,
  | 'emptyLabel'
  | 'errorLabel'
  | 'loadingLabel'
  | 'loadingState'
  | 'onLoadMore'
  | 'onRetry'
  | 'retryLabel'
>;

// The children are the options, filtered by what's typed unless items is
// given.
export type ComboboxProps<T extends object> = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & FieldMessages &
  InputGroupSlots &
  Omit<AriaComboBoxProps<T>, 'children' | 'defaultItems' | 'items'> &
  Options<T> &
  Parts;

// Combobox chooses one option; a custom layout can choose several.
export type ComboboxRootProps<T extends object, M extends Mode = 'single'> = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement> | undefined;
  requiredLabel?: string;
} & AriaComboBoxProps<T, M>;

type Mode = 'multiple' | 'single';

type Options<T extends object> =
  | ({
      children: (item: T) => ReactNode;
      defaultItems: Iterable<T>;
      items?: never;
    } & Pick<ListBoxOptions<T>, 'dependencies'>)
  | ({ defaultItems?: never } & ListBoxOptions<T>);

type Parts = {
  clearLabel?: string | undefined;
  emptyLabel?: string | undefined;
  errorLabel?: string | undefined;
  loadingLabel?: string | undefined;
  // useAsyncList's: 'loading' and 'filtering' show a spinner in the field,
  // 'loadingMore' one at the end of the list, and 'error' says so there.
  loadingState?: AsyncListData<object>['loadingState'] | undefined;
  onLoadMore?: (() => void) | undefined;
  // Adds a Try again row after a failed search, such as useAsyncList's reload.
  // When 'error' follows 'loadingMore', that row calls onLoadMore.
  onRetry?: (() => void) | undefined;
  placeholder?: string | undefined;
  retryLabel?: string | undefined;
  size?: InputSize | undefined;
};

export function Combobox<T extends object>({
  allowsEmptyCollection = true,
  children,
  className,
  defaultItems,
  dependencies,
  items,
  ...rest
}: ComboboxProps<T>) {
  const [parts, comboBoxProps] = splitParts(rest);
  const { props, ...missing } = useValueMissing(
    missingFields.comboBox,
    comboBoxProps,
  );
  const { decorations, fieldProps, layout } = useFieldShortcut(
    missing.messages,
    props,
  );
  return (
    <Frame<T>
      {...fieldProps}
      allowsEmptyCollection={allowsEmptyCollection}
      className={cx('flex flex-col gap-2', className)}
      data-slot="combobox"
      {...defined({ defaultItems, items })}
      ref={missing.fieldRef}
    >
      {layout(
        <>
          {missing.report}
          <Field {...parts} decorations={decorations} />
          <ComboboxContent>
            <ComboboxList<T> {...parts} dependencies={dependencies}>
              {children}
            </ComboboxList>
          </ComboboxContent>
        </>,
      )}
    </Frame>
  );
}

export function ComboboxContent(props: PopoverContentProps) {
  return <ListBoxPopover kind="combobox" {...props} />;
}

export function ComboboxHeader(props: AriaHeaderProps) {
  return <ListBoxHeader kind="combobox" {...props} />;
}

export function ComboboxItem<T extends object>(props: ComboboxItemProps<T>) {
  return <ListBoxItem<T> kind="combobox" {...props} />;
}

export function ComboboxList<T extends object>({
  emptyLabel,
  errorLabel,
  loadingLabel,
  loadingState,
  onRetry,
  retryLabel,
  ...props
}: ComboboxListProps<T>) {
  const strings = useStrings('combobox', defaultStrings, {
    emptyLabel,
    errorLabel,
    retryLabel,
  });
  const failed = useFailedLoad(loadingState);
  const chosen = use(ChosenContext);
  useAnnounceFailure(loadingState === 'error', strings.errorLabel);
  useActionOptions();
  return (
    <ListBox<T>
      {...props}
      emptyLabel={strings.emptyLabel}
      failure={
        failed === null ? null : (
          <FailureItem
            errorLabel={strings.errorLabel}
            isRetrying={
              failed === 'more'
                ? loadingState === 'loadingMore'
                : loadingState !== 'error'
            }
            onRetry={failed === 'more' ? props.onLoadMore : onRetry}
            retryLabel={strings.retryLabel}
          />
        )
      }
      isLoading={isSearching(loadingState)}
      isLoadingMore={loadingState === 'loadingMore'}
      kind="combobox"
      loadMore={<Spinner label={loadingLabel} />}
      onlyKeys={failed === 'search' ? chosen : undefined}
    />
  );
}

// React Aria's ComboBox for a custom layout, which reports a missing value and
// times its errors as Combobox does.
export function ComboboxRoot<T extends object, M extends Mode = 'single'>({
  children,
  ...rest
}: ComboboxRootProps<T, M>) {
  const { props, ...missing } = useValueMissing(missingFields.comboBox, rest);
  return (
    <Frame<T, M> data-slot="combobox" {...props} ref={missing.fieldRef}>
      {composeRenderProps(children, missing.layout)}
    </Frame>
  );
}

export function ComboboxSection<T extends object>(
  props: AriaListBoxSectionProps<T>,
) {
  return <ListBoxSection<T> kind="combobox" {...props} />;
}

// React Aria names the trigger ("Show suggestions") and keeps it pressed while
// the list is open, which would hold Button's pressed look; it doesn't move
// focus off the input.
export function ComboboxTrigger({ className }: { className?: string }) {
  return (
    <AriaButton
      className={cn(
        fieldButton,
        'pressed:scale-100 pressed:from-transparent pressed:to-transparent',
        className,
      )}
      data-slot="combobox-trigger"
    >
      <Icon.ChevronDown aria-hidden />
    </AriaButton>
  );
}

// Empties the input and the value, which a controlled pair keeps otherwise,
// leaving focus in the input: taking focus would drop it to the page when the
// button unmounts. It isn't a Tab stop, since deleting the text does the same.
// It hides when React Aria disables the trigger (a disabled or read-only
// field, from props or context) and opts out of the trigger's button context.
function ClearButton({
  inputRef,
  label,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  label: string | undefined;
}) {
  const strings = useStrings('combobox', defaultStrings);
  const state = use(ComboBoxStateContext);
  const trigger = useSlottedContext(ButtonContext);
  if (
    state === null ||
    state.inputValue === '' ||
    trigger?.isDisabled === true
  ) {
    return null;
  }
  return (
    <ButtonContext value={null}>
      <AriaButton
        aria-label={label ?? strings.clearLabel}
        className={cn(fieldButton)}
        data-slot="combobox-clear"
        excludeFromTabOrder
        onPress={() => {
          state.setValue(null);
          state.setInputValue('');
          inputRef.current?.focus();
        }}
        preventFocusOnPress
      >
        <Icon.X aria-hidden />
      </AriaButton>
    </ButtonContext>
  );
}

function Field({
  clearLabel,
  decorations,
  loadingLabel,
  loadingState,
  placeholder,
  size,
}: { decorations: InputGroupSlots } & Pick<
  Parts,
  'clearLabel' | 'loadingLabel' | 'loadingState' | 'placeholder' | 'size'
>) {
  const state = use(ComboBoxStateContext);
  const failed = useFailedLoad(loadingState);
  // An open list with no results, or a failed search, shows its own spinner.
  const isShownInList =
    state?.isOpen === true &&
    (state.collection.size === 0 || failed === 'search');
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <DecoratedInputGroup
      axis="inline"
      end={
        <>
          <ButtonContext value={null}>{decorations.end}</ButtonContext>
          {useDelayed(isSearching(loadingState) && !isShownInList) ? (
            <Spinner data-slot="combobox-spinner" label={loadingLabel} />
          ) : null}
          <ClearButton inputRef={inputRef} label={clearLabel} />
          <ComboboxTrigger />
        </>
      }
      size={size}
      start={
        decorations.start === null ? null : (
          <ButtonContext value={null}>{decorations.start}</ButtonContext>
        )
      }
    >
      <Input {...defined({ placeholder })} ref={inputRef} size={size} />
    </DecoratedInputGroup>
  );
}

function isSearching(loadingState: Parts['loadingState']) {
  return loadingState === 'loading' || loadingState === 'filtering';
}

// The retry row's id, and the text the filter sees.
const retryKey = 'oakoss-ui-combobox-retry';

// An option, since a button in a list box can't be reached from the input.
// Without onRetry it only says what went wrong.
function FailureItem({
  errorLabel,
  isRetrying,
  onRetry,
  retryLabel,
}: {
  errorLabel: string;
  isRetrying: boolean;
  onRetry: (() => void) | undefined;
  retryLabel: string;
}) {
  return (
    <ComboboxItem
      className="disabled:opacity-100"
      data-slot="combobox-failure"
      id={retryKey}
      isDisabled={onRetry === undefined}
      textValue={retryKey}
      {...defined({ onAction: onRetry })}
    >
      {errorLabel}
      {onRetry === undefined ? null : (
        <>
          {' '}
          <span className="font-medium underline">{retryLabel}</span>
        </>
      )}
      {isRetrying ? (
        <span
          aria-hidden
          className="absolute inset-y-0 end-2 flex items-center"
        >
          <Spinner />
        </span>
      ) : null}
    </ComboboxItem>
  );
}

// Reports up, since the list's options are collected outside the ComboBox's
// state.
function FollowState({
  onChange,
  ...lock
}: { onChange: (keys: ReadonlySet<Key>) => void } & Parameters<
  typeof useRestoreText
>[1]) {
  const state = use(ComboBoxStateContext);
  useRestoreText(state, lock);
  const keys = state?.selectionManager.selectedKeys;
  useEffect(() => {
    if (keys) onChange(keys);
  }, [keys, onChange]);
  return null;
}

// What a failed search needs of the field around its list: which options are
// chosen, and a filter that keeps the retry row whatever is typed.
function Frame<T extends object, M extends Mode = 'single'>({
  children,
  defaultFilter,
  ...props
}: { ref?: Ref<HTMLDivElement> | undefined } & AriaComboBoxProps<T, M>) {
  const [chosen, setChosen] = useState(() => startingKeys(props));
  const { contains } = useFilter({ sensitivity: 'base' });
  const context = useSlottedContext(ComboBoxContext, props.slot);
  const hasWords = (text: string, input: string) =>
    hasEveryWord(text, input, contains);
  const isMatch = defaultFilter ?? context?.defaultFilter ?? hasWords;
  const isCustom = props.allowsCustomValue ?? context?.allowsCustomValue;
  const isDisabled = (props.isDisabled ?? context?.isDisabled) === true;
  const isLocked =
    isDisabled || (props.isReadOnly ?? context?.isReadOnly) === true;
  return (
    <ChosenContext value={chosen}>
      <AriaComboBox<T, M>
        {...props}
        // Or putting text back reopens the list.
        {...(isLocked && { menuTrigger: 'manual' })}
        // Its keys go in hidden inputs that stay on, its text in its own input.
        {...(isDisabled && { formValue: 'text' })}
        defaultFilter={(text, input) =>
          text === retryKey || isMatch(text, input)
        }
      >
        {composeRenderProps(children, (content) => (
          <>
            {content}
            <FollowState
              isCustom={isCustom === true}
              isLocked={isLocked}
              onChange={setChosen}
            />
          </>
        ))}
      </AriaComboBox>
    </ChosenContext>
  );
}

function splitParts<P extends Parts>({
  clearLabel,
  emptyLabel,
  errorLabel,
  loadingLabel,
  loadingState,
  onLoadMore,
  onRetry,
  placeholder,
  retryLabel,
  size,
  ...rest
}: P) {
  return [
    {
      clearLabel,
      emptyLabel,
      errorLabel,
      loadingLabel,
      loadingState,
      onLoadMore,
      onRetry,
      placeholder,
      retryLabel,
      size,
    },
    rest,
  ] as const;
}

// React Aria closes the list once an option's action runs, which puts back the
// chosen option's text, or none, over what was typed and over an option the
// action chose. This runs the action with the list open; choosing an option or
// leaving the field closes it. Tab only leaves the field. A link option still
// follows its link and closes the list.
function useActionOptions() {
  const state = use(ComboBoxStateContext);
  const press = useEffectEvent((event: KeyboardEvent) => {
    const [target] = event.composedPath();
    const isInField =
      target instanceof HTMLInputElement && target.role === 'combobox';
    if (!state || !isInField) return;
    const { collection, selectionManager: manager } = state;
    const key = manager.focusedKey;
    if (key === null || manager.isLink(key)) return;
    const option = collection.getItem(key);
    if (typeof option?.props.onAction !== 'function') return;
    if (event.key === 'Tab') manager.setFocusedKey(null);
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) option.props.onAction();
  });
  const isOpen = state?.isOpen ?? false;
  useEffect(() => {
    const controller = new AbortController();
    if (isOpen) {
      const options = { capture: true, signal: controller.signal };
      const listen = (event: KeyboardEvent) => {
        press(event);
      };
      document.addEventListener('keydown', listen, options);
      document.addEventListener(actionEvent, keepOpen, options);
    }
    return () => {
      controller.abort();
    };
  }, [isOpen]);
}

// Waits for a pause, or a dead connection would be announced at every letter.
// React Aria renders the list a second time to collect its options, where there
// is no state and nothing to announce.
function useAnnounceFailure(isFailed: boolean, message: string) {
  const isOpen = use(ComboBoxStateContext)?.isOpen ?? false;
  const shouldAnnounce = useDelayed(isFailed && isOpen);
  useEffect(() => {
    if (shouldAnnounce) announce(message);
  }, [message, shouldAnnounce]);
}

// What failed: a search, whose options are the last one's, or the next page,
// whose options still stand. It holds until a load succeeds, so the retry row
// stays, with focus, while it's tried again.
function useFailedLoad(
  loadingState: Parts['loadingState'],
): 'more' | 'search' | null {
  const [last, setLast] = useState(loadingState);
  const [failed, setFailed] = useState<'more' | 'search' | null>(
    loadingState === 'error' ? 'search' : null,
  );
  if (loadingState !== last) {
    setLast(loadingState);
    if (loadingState === 'error') {
      setFailed(last === 'loadingMore' ? 'more' : 'search');
    } else if (loadingState === 'idle' || loadingState === undefined) {
      setFailed(null);
    }
  }
  return failed;
}

// What a React Aria option sends once its action ran.
const actionEvent = 'react-aria-item-action';

function keepOpen(event: Event) {
  const [option] = event.composedPath();
  if (
    option instanceof HTMLElement &&
    !(option instanceof HTMLAnchorElement) &&
    option.closest('[data-slot=combobox-list]')
  ) {
    event.stopPropagation();
  }
}

function startingKeys({
  defaultValue,
  value,
}: Pick<
  AriaComboBoxProps<object, Mode>,
  'defaultValue' | 'value'
>): ReadonlySet<Key> {
  return new Set([value ?? defaultValue ?? []].flat());
}
