import {
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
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
  ComboBoxStateContext,
  composeRenderProps,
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
import { cn, cx, defined } from '#/lib/cx';

const defaultStrings = { clearLabel: 'Clear', emptyLabel: 'No results' };

declare global {
  interface OakossUiStrings {
    combobox: typeof defaultStrings;
  }
}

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
} & Pick<Parts, 'emptyLabel' | 'loadingLabel' | 'loadingState' | 'onLoadMore'>;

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
  loadingLabel?: string | undefined;
  // useAsyncList's: 'loading' and 'filtering' show a spinner in the field,
  // 'loadingMore' one at the end of the list.
  loadingState?: AsyncListData<object>['loadingState'] | undefined;
  onLoadMore?: (() => void) | undefined;
  placeholder?: string | undefined;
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
    <AriaComboBox<T>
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
    </AriaComboBox>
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
  loadingLabel,
  loadingState,
  ...props
}: ComboboxListProps<T>) {
  const strings = useStrings('combobox', defaultStrings);
  return (
    <ListBox<T>
      {...props}
      emptyLabel={emptyLabel ?? strings.emptyLabel}
      isLoadingMore={loadingState === 'loadingMore'}
      kind="combobox"
      loadMore={<Spinner label={loadingLabel} />}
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
    <AriaComboBox<T, M> data-slot="combobox" {...props} ref={missing.fieldRef}>
      {composeRenderProps(children, missing.layout)}
    </AriaComboBox>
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
}: { decorations: InputGroupSlots } & Omit<
  Parts,
  'emptyLabel' | 'onLoadMore'
>) {
  const isLoading = loadingState === 'loading' || loadingState === 'filtering';
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <DecoratedInputGroup
      axis="inline"
      end={
        <>
          <ButtonContext value={null}>{decorations.end}</ButtonContext>
          {useDelayed(isLoading) ? (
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

function splitParts<P extends Parts>({
  clearLabel,
  emptyLabel,
  loadingLabel,
  loadingState,
  onLoadMore,
  placeholder,
  size,
  ...rest
}: P) {
  return [
    {
      clearLabel,
      emptyLabel,
      loadingLabel,
      loadingState,
      onLoadMore,
      placeholder,
      size,
    },
    rest,
  ] as const;
}

// Turns true after 500ms, so a fast response doesn't flash a spinner.
function useDelayed(isActive: boolean) {
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    const timer = isActive
      ? setTimeout(() => {
          setHasWaited(true);
        }, 500)
      : undefined;
    return () => {
      clearTimeout(timer);
      setHasWaited(false);
    };
  }, [isActive]);
  return isActive && hasWaited;
}
