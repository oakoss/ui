import { type ReactNode, type Ref, use } from 'react';
import {
  type ButtonProps as AriaButtonProps,
  type HeaderProps as AriaHeaderProps,
  type ListBoxSectionProps as AriaListBoxSectionProps,
  Select as AriaSelect,
  type SelectProps as AriaSelectProps,
  SelectValue as AriaSelectValue,
  type SelectValueProps as AriaSelectValueProps,
  ButtonContext,
  composeRenderProps,
  FieldErrorContext,
  useSlottedContext,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import type { FieldMessages } from '#/components/ui/inputs/field';
import type { InputSize } from '#/components/ui/inputs/input';
import type { PopoverContentProps } from '#/components/ui/overlays/popover';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import * as Icon from '#/components/icons';
import { HeldButton } from '#/components/ui/inputs/button';
import {
  type DecorationIds,
  type InputGroupSlots,
  useFieldDecorations,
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
import { cx, defined } from '#/lib/cx';

const triggerStyles = tv({
  base: [
    'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    'w-full min-w-0 rounded-control border border-input bg-field px-control-x text-ui text-foreground transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 data-invalid:border-destructive-text forced-colors:disabled:opacity-100 pointer-coarse:text-base',
    'relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-1/2',
    // Held while disabled, it fades less, so its outline still shows.
    'not-forced-colors:disabled:focus-visible:opacity-75',
    'flex cursor-default items-center gap-2 text-start [&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  defaultVariants: { size: 'md' },
  variants: {
    size: { lg: 'h-control-lg', md: 'h-control', sm: 'h-control-sm' },
  },
});

export type SelectContentProps<T extends object> = ListBoxOptions<T> &
  Omit<PopoverContentProps, 'children'>;

export type SelectItemProps<T extends object = object> = ListBoxItemProps<T>;

// The children are the options; label, description and errors sit around the
// trigger. A custom layout composes these parts inside SelectRoot.
export type SelectProps<T extends object, M extends Mode = 'single'> = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
  size?: InputSize;
} & FieldMessages &
  InputGroupSlots &
  ListBoxOptions<T> &
  Omit<AriaSelectProps<T, M>, 'children'>;

export type SelectRootProps<T extends object, M extends Mode = 'single'> = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement> | undefined;
  requiredLabel?: string;
} & AriaSelectProps<T, M>;

export type SelectTriggerProps = {
  children?: ReactNode;
  size?: InputSize | undefined;
} & Omit<AriaButtonProps, 'children'>;

type Mode = 'multiple' | 'single';

export function Select<T extends object, M extends Mode = 'single'>({
  children,
  className,
  dependencies,
  items,
  size,
  ...rest
}: SelectProps<T, M>) {
  const { props, ...missing } = useValueMissing(missingFields.select, rest);
  const field = useFieldDecorations(missing.messages);
  return (
    <AriaSelect<T, M>
      {...props}
      className={cx('flex flex-col gap-2', className)}
      data-slot="select"
      ref={missing.fieldRef}
    >
      {field.layout(
        <>
          {missing.report}
          <DecoratedTrigger ids={field.ids} size={size}>
            {field.decorations.start}
            {field.decorations.start === null ? null : ' '}
            <SelectValue />
            {field.decorations.end === null ? null : ' '}
            {field.decorations.end}
          </DecoratedTrigger>
          <ListBoxPopover kind="select">
            <ListBox dependencies={dependencies} items={items} kind="select">
              {children}
            </ListBox>
          </ListBoxPopover>
        </>,
      )}
    </AriaSelect>
  );
}

export function SelectContent<T extends object>({
  children,
  dependencies,
  items,
  ...props
}: SelectContentProps<T>) {
  return (
    <ListBoxPopover kind="select" {...props}>
      <ListBox dependencies={dependencies} items={items} kind="select">
        {children}
      </ListBox>
    </ListBoxPopover>
  );
}

export function SelectHeader(props: AriaHeaderProps) {
  return <ListBoxHeader kind="select" {...props} />;
}

// The trigger shows an option's label without its description or media.
export function SelectItem<T extends object>(props: SelectItemProps<T>) {
  return <ListBoxItem<T> kind="select" {...props} />;
}

// React Aria's Select for a custom layout, which reports a missing value and
// times its errors as Select does.
export function SelectRoot<T extends object, M extends Mode = 'single'>({
  children,
  ...rest
}: SelectRootProps<T, M>) {
  const { props, ...missing } = useValueMissing(missingFields.select, rest);
  return (
    <AriaSelect<T, M> data-slot="select" {...props} ref={missing.fieldRef}>
      {composeRenderProps(children, missing.layout)}
    </AriaSelect>
  );
}

export function SelectSection<T extends object>(
  props: AriaListBoxSectionProps<T>,
) {
  return <ListBoxSection<T> kind="select" {...props} />;
}

// Reads its own Select's validation, so a custom layout gets the invalid
// border and an invalid group around a valid Select doesn't.
export function SelectTrigger({
  children,
  className,
  size = 'md',
  ...props
}: SelectTriggerProps) {
  const validation = use(FieldErrorContext);
  return (
    <HeldButton
      className={cx(triggerStyles({ size }), className)}
      data-invalid={validation?.isInvalid === true ? true : undefined}
      data-size={size}
      data-slot="select-trigger"
      {...props}
    >
      {children}
      <Icon.ChevronDown aria-hidden className="ms-auto size-4 opacity-60" />
    </HeldButton>
  );
}

export function SelectValue<T extends object>({
  className,
  ...props
}: AriaSelectValueProps<T>) {
  return (
    <AriaSelectValue
      className={cx(
        'min-w-0 truncate placeholder-shown:text-muted-foreground [&_[data-slot=select-item-media]]:hidden [&_[slot=description]]:hidden [&_span:has(>[slot=label])]:inline',
        className,
      )}
      data-slot="select-value"
      {...props}
    />
  );
}

// React Aria names the trigger by its value, then the label. Text decorations
// sit inside it, so a decorated trigger's name holds them too, label first.
function DecoratedTrigger({
  children,
  ids,
  size,
}: {
  children: ReactNode;
  ids: DecorationIds;
  size?: InputSize | undefined;
}) {
  const context = useSlottedContext(ButtonContext);
  const [valueId, ...labelIds] = (context?.['aria-labelledby'] ?? '').split(
    ' ',
  );
  const labelledBy =
    ids.start === undefined && ids.end === undefined
      ? undefined
      : [...labelIds, ids.start, valueId, ids.end].filter(Boolean).join(' ');
  return (
    <SelectTrigger {...defined({ 'aria-labelledby': labelledBy })} size={size}>
      {children}
    </SelectTrigger>
  );
}
