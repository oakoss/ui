import type { KeyboardEvent, Ref } from 'react';

import { useObjectRef } from 'react-aria';
import {
  Input as AriaInput,
  type InputProps as AriaInputProps,
  InputContext,
  useSlottedContext,
} from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import { useHeldFocus } from '#/hooks/use-held-focus';
import { cx, defined } from '#/lib/cx';

// WebKit's built-in search clear button and decoration are hidden; a field
// that needs a clear button renders its own.
const styles = tv({
  base: [
    'outline-none focus:outline-(length:--ring-width) focus:outline-offset-2 focus:outline-ring focus:outline-solid',
    'w-full min-w-0 rounded-control border border-input bg-field px-control-x text-ui text-foreground transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 data-invalid:border-destructive-text forced-colors:disabled:opacity-100 pointer-coarse:text-base',
    'py-1 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden',
  ],
  defaultVariants: { size: 'md' },
  variants: {
    size: { lg: 'h-control-lg', md: 'h-control', sm: 'h-control-sm' },
  },
});

export type InputProps = {
  ref?: Ref<HTMLInputElement>;
  size?: InputSize | undefined;
} & Omit<AriaInputProps, 'size'>;

export type InputSize = NonNullable<VariantProps<typeof styles>['size']>;

// A Combobox's input keeps focus if it's disabled in use. Then it's read-only
// in place of `disabled`, which would drop focus. It has no name, so a form
// leaves its text out, and Enter doesn't submit the form.
export function Input({
  className,
  ref,
  render: ownRender,
  size = 'md',
  ...props
}: InputProps) {
  const inputRef = useObjectRef(ref);
  const context = useSlottedContext(InputContext, props.slot);
  const isDisabled = props.disabled ?? context?.disabled ?? false;
  const isHeld = useHeldFocus(inputRef, isDisabled);
  const render = ownRender ?? context?.render;
  const renderHeld: AriaInputProps['render'] = (own, state) => {
    const next = {
      ...own,
      'aria-disabled': true,
      disabled: false,
      name: undefined,
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'Enter') event.preventDefault();
      },
      readOnly: true,
    };
    return render ? render(next, state) : <input {...next} />;
  };
  return (
    <AriaInput
      className={cx(styles({ size }), className)}
      data-size={size}
      data-slot="input"
      {...props}
      {...defined({ render: isHeld ? renderHeld : render })}
      ref={inputRef}
    />
  );
}
