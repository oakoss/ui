import {
  type ComponentProps,
  type ReactNode,
  use,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  FieldError as AriaFieldError,
  type FieldErrorProps as AriaFieldErrorProps,
  Label as AriaLabel,
  type LabelProps as AriaLabelProps,
  Text as AriaText,
  type TextProps as AriaTextProps,
  FieldErrorContext,
  LabelContext,
  TextContext,
  useSlottedContext,
  type ValidationResult,
} from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import { Separator } from '#/components/ui/layout/separator';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export function FieldSet({ className, ...props }: ComponentProps<'fieldset'>) {
  return (
    <fieldset
      className={cn(
        'flex flex-col gap-6 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
        className,
      )}
      data-slot="field-set"
      {...props}
    />
  );
}

const fieldStyles = tv({
  base: 'group/field flex w-full gap-3',
  variants: {
    orientation: {
      horizontal:
        'items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto',
      // A row once the nearest FieldGroup is 28rem wide; stacked below that.
      responsive:
        'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto',
      vertical: 'flex-col *:w-full [&>.sr-only]:w-auto',
    },
  },
});

export type FieldProps = {
  orientation?: 'horizontal' | 'responsive' | 'vertical';
} & ComponentProps<'div'>;

export function Field({
  className,
  orientation = 'vertical',
  ...props
}: FieldProps) {
  return (
    <div
      data-slot="field"
      {...props}
      className={cn(fieldStyles({ orientation }), className)}
      data-orientation={orientation}
    />
  );
}

export function FieldContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'group/field-content flex flex-1 flex-col gap-1 leading-snug',
        className,
      )}
      data-slot="field-content"
      {...props}
    />
  );
}

// With text, the text sits between two lines; screen readers meet only the
// first.
export function FieldSeparator({
  children,
  className,
  ...props
}: ComponentProps<'div'>) {
  const hasText = !isEmptyNode(children);
  return (
    <div
      className={cn(
        'flex items-center gap-2 text-sm text-muted-foreground',
        className,
      )}
      data-content={hasText}
      data-slot="field-separator"
      {...props}
    >
      <Separator className="flex-1" />
      {hasText ? (
        <>
          <span data-slot="field-separator-content">{children}</span>
          {/* React Aria's Separator drops aria-hidden, so a wrapper hides it. */}
          <div aria-hidden="true" className="flex flex-1">
            <Separator />
          </div>
        </>
      ) : null}
    </div>
  );
}

const legendStyles = tv({
  base: 'mb-3 font-medium text-foreground',
  defaultVariants: { variant: 'legend' },
  variants: { variant: { label: 'text-sm', legend: 'text-base' } },
});

export type FieldErrorProps = {
  errors?: readonly unknown[] | undefined;
} & AriaFieldErrorProps;

export type FieldLegendProps = ComponentProps<'legend'> &
  VariantProps<typeof legendStyles>;

export type FieldMessages = {
  description?: ReactNode;
  errorMessage?: FieldErrorProps['children'];
  errors?: FieldErrorProps['errors'];
  label?: ReactNode;
};

// Children replace the default layout, so they can't mix with its props.
export type Shortcut<Layout> =
  | ({ children: Exclude<ReactNode, boolean | null | undefined> } & Partial<
      Record<keyof Layout, never>
    >)
  | ({ children?: undefined } & Layout);

export function errorList(errors: readonly unknown[] | undefined): ReactNode {
  if (errors === undefined) return undefined;
  const messages = [
    ...new Set(
      errors.flat().flatMap((error) => {
        const message = messageOf(error)?.trim();
        return message === undefined || message === '' ? [] : message;
      }),
    ),
  ];
  if (messages.length < 2) return messages[0];
  return messages.map((message, index) => (
    <span key={message}>
      {index > 0 ? ' ' : null}
      {message}
    </span>
  ));
}

const press = { isDown: false, listeners: new Set<() => void>() };

const isPressing = () => press.isDown;

// For the page's life, since the press that shows a field's error can start
// before any FieldError mounts.
if (typeof document !== 'undefined') trackPress();

export function FieldDescription({ className, ...props }: AriaTextProps) {
  return (
    <AriaText
      className={cn(
        'text-sm text-muted-foreground group-data-[orientation=horizontal]/field:text-balance [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-foreground',
        className,
      )}
      data-slot="field-description"
      slot="description"
      {...props}
    />
  );
}

// Its message keeps its place in the layout until a press ends; see trackPress.
export function FieldError(props: FieldErrorProps) {
  const validation = use(FieldErrorContext);
  const text = use(TextContext);
  const current = useMemo(() => ({ props, validation }), [props, validation]);
  const isPressed = useSyncExternalStore(watchPress, isPressing, () => false);
  const [settled, setSettled] = useState(isPressed ? undefined : current);
  if (!isPressed && settled !== current) setSettled(current);
  const held =
    isPressed && settled?.validation?.isInvalid === true ? settled : undefined;
  const shown = held ?? current;
  const { className, id, ...rest } = shown.props;
  // React Aria looks for the message by id once, as the field's validity
  // changes: a new one is in the page, out of the layout, and a held one the
  // field has cleared gives up its id.
  const isCleared = held !== undefined && validation?.isInvalid !== true;
  return (
    <FieldErrorContext value={shown.validation}>
      <TextContext value={isCleared ? null : text}>
        <Message
          {...rest}
          {...defined({ id: isCleared ? undefined : id })}
          className={cx(isPressed && !held && 'sr-only!', className)}
        />
      </TextContext>
    </FieldErrorContext>
  );
}

export function FieldGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'group/field-group @container/field-group flex w-full flex-col gap-7 *:data-[slot=field-group]:gap-4',
        className,
      )}
      data-slot="field-group"
      {...props}
    />
  );
}

export function FieldLabel({ className, ...props }: AriaLabelProps) {
  const context = useSlottedContext(LabelContext, props.slot);
  const label = (
    <AriaLabel
      className={cn(
        'flex w-fit items-center gap-1 text-sm leading-snug font-medium text-foreground select-none in-data-disabled:opacity-50',
        className,
      )}
      data-slot="field-label"
      {...props}
    />
  );
  // A label for another control by id would otherwise also take the id of
  // the React Aria field around it, and name that field too.
  if (props.htmlFor !== undefined && props.htmlFor !== context?.htmlFor) {
    return <LabelContext value={null}>{label}</LabelContext>;
  }
  return label;
}

// React Aria render-prop children for a field; reads only isRequired.
export function fieldLayout(
  control: ReactNode,
  { description, errorMessage, errors, label }: FieldMessages,
  { isGroup = false }: { isGroup?: boolean } = {},
) {
  return ({ isRequired }: { isRequired: boolean }) => {
    const messages = (
      <>
        {isEmptyNode(description) ? null : (
          <FieldDescription>{description}</FieldDescription>
        )}
        <FieldError errors={errors}>{errorMessage}</FieldError>
      </>
    );
    return (
      <>
        {isEmptyNode(label) ? null : (
          <FieldLabel>
            {label}
            {isRequired ? (
              <span aria-hidden className="text-destructive-text">
                *
              </span>
            ) : null}
          </FieldLabel>
        )}
        {isGroup ? messages : null}
        {control}
        {isGroup ? null : messages}
      </>
    );
  };
}

export function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: FieldLegendProps) {
  return (
    <legend
      className={cn(legendStyles({ variant }), className)}
      data-slot="field-legend"
      data-variant={variant}
      {...props}
    />
  );
}

// A group's default error: its wording for a missing value, else nothing with
// no errors, as React Aria's default, so no empty element renders. It steps
// aside for errors that render; an empty list, as form libraries pass, keeps it.
export function requiredMessage(
  errors: FieldMessages['errors'],
  requiredLabel: string,
): ((validation: ValidationResult) => string | undefined) | undefined {
  if (errorList(errors) !== undefined) return undefined;
  return ({ validationDetails, validationErrors }) => {
    if (validationDetails.valueMissing) return requiredLabel;
    return validationErrors.length > 0 ? validationErrors.join(' ') : undefined;
  };
}

function Message({ children, className, errors, ...props }: FieldErrorProps) {
  // Children that render nothing fall through to the errors; a render
  // function is React Aria's and always counts.
  const own =
    typeof children !== 'function' && isEmptyNode(children)
      ? undefined
      : children;
  return (
    <AriaFieldError
      {...props}
      className={cx(
        'flex flex-col gap-1 text-sm text-destructive-text',
        className,
      )}
      data-slot="field-error"
    >
      {own ?? errorList(errors)}
    </AriaFieldError>
  );
}

function messageOf(error: unknown): string | undefined {
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return typeof error.message === 'string' ? error.message : undefined;
  }
  return undefined;
}

function setDown(isDown: boolean) {
  if (press.isDown === isDown) return;
  press.isDown = isDown;
  for (const listener of press.listeners) listener();
}

// Follows whether the primary button or a finger is down. A press moves focus
// out of a field before it clicks, and a message that came or went in between
// would move what's under the pointer, so the click would miss it.
function trackPress() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = (event: MouseEvent) => {
    if (event.button !== 0) return;
    clearTimeout(timer);
    setDown(true);
  };
  const end = () => {
    clearTimeout(timer);
    setDown(false);
  };
  // For a press that ends without a click. A touch moves focus on the
  // mousedown after its pointerup, which takes over from this timer.
  const release = () => {
    clearTimeout(timer);
    timer = setTimeout(end, 0);
  };
  const capture = { capture: true };
  document.addEventListener('pointerdown', start, capture);
  document.addEventListener('mousedown', start, capture);
  document.addEventListener('pointerup', release, capture);
  document.addEventListener('mouseup', release, capture);
  // A click has its target by now, and Form scrolls to the message after it. A
  // drag, a menu, a frame or another window can take a press unreleased.
  for (const type of ['click', 'pointercancel', 'contextmenu', 'dragend']) {
    document.addEventListener(type, end, capture);
  }
  const endIf = (isOver: boolean) => {
    if (isOver) end();
  };
  document.addEventListener(
    'pointermove',
    ({ buttons }) => endIf(buttons === 0),
    capture,
  );
  document.addEventListener(
    'pointerout',
    ({ relatedTarget }) => endIf(relatedTarget instanceof HTMLIFrameElement),
    capture,
  );
  // A key held since before the press repeats during it.
  document.addEventListener('keydown', ({ repeat }) => endIf(!repeat), capture);
  window.addEventListener('blur', end);
}

function watchPress(listener: () => void) {
  press.listeners.add(listener);
  return () => {
    press.listeners.delete(listener);
  };
}
