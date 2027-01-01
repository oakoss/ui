import {
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  use,
  useLayoutEffect,
} from 'react';
import { mergeProps, useFocusable, useObjectRef } from 'react-aria';
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  ButtonContext,
  composeRenderProps,
  ProgressBarContext,
  useSlottedContext,
} from 'react-aria-components';
import { useFormStatus } from 'react-dom';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import { useStrings } from '#/components/strings-provider';
import { Spinner } from '#/components/ui/feedback/spinner';
import { useHeldFocus } from '#/hooks/use-held-focus';
import { cn, cx, defined } from '#/lib/cx';

const defaultStrings = { pendingLabel: 'Pending' };

declare global {
  interface OakossUiStrings {
    button: typeof defaultStrings;
  }
}

const defaults = {
  fullWidth: false,
  intent: 'primary',
  size: 'md',
  targetSize: true,
  variant: 'solid',
} as const;

const styles = tv({
  base: [
    'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    // Each size's h-fit keeps a taller neighbor in a row from stretching it.
    'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control border border-transparent text-center text-ui font-medium whitespace-nowrap transition select-none',
    // React Aria keeps an open overlay's trigger pressed and places a popup from
    // its box as it opens, so an open trigger snaps to full size, unanimated.
    'not-data-rac:active:scale-97 disabled:pointer-events-none disabled:opacity-50 not-forced-colors:disabled:focus-visible:opacity-75 aria-expanded:transition-colors pending:cursor-default pressed:scale-97 pressed:aria-expanded:scale-100',
    // Forced colors gray a disabled button but not a disabled link styled as
    // one, and the fade would dim the gray past a native disabled button's.
    'forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  compoundVariants: [
    {
      className:
        'bg-linear-to-b from-transparent to-transparent hover:from-current/8 hover:to-current/8 not-data-rac:active:from-current/12 not-data-rac:active:to-current/12 pressed:from-current/12 pressed:to-current/12',
      variant: ['ghost', 'outline', 'soft'],
    },
  ],
  defaultVariants: defaults,
  variants: {
    fullWidth: { false: '', true: 'w-full' },
    intent: {
      destructive:
        '[--btn-bg:var(--color-destructive)] [--btn-border:var(--color-destructive-border)] [--btn-fg:var(--color-destructive-foreground)] [--btn-hover:var(--color-destructive-hover)] [--btn-subtle:var(--color-destructive-subtle)] [--btn-text:var(--color-destructive-text)]',
      info: '[--btn-bg:var(--color-info)] [--btn-border:var(--color-info-border)] [--btn-fg:var(--color-info-foreground)] [--btn-hover:var(--color-info-hover)] [--btn-subtle:var(--color-info-subtle)] [--btn-text:var(--color-info-text)]',
      neutral:
        '[--btn-bg:var(--color-foreground)] [--btn-border:var(--color-border)] [--btn-fg:var(--color-background)] [--btn-hover:color-mix(in_oklab,var(--color-foreground)_90%,transparent)] [--btn-subtle:var(--color-secondary)] [--btn-text:var(--color-foreground)]',
      primary:
        '[--btn-bg:var(--color-primary)] [--btn-border:var(--color-primary-border)] [--btn-fg:var(--color-primary-foreground)] [--btn-hover:var(--color-primary-hover)] [--btn-subtle:var(--color-primary-subtle)] [--btn-text:var(--color-primary-text)]',
      success:
        '[--btn-bg:var(--color-success)] [--btn-border:var(--color-success-border)] [--btn-fg:var(--color-success-foreground)] [--btn-hover:var(--color-success-hover)] [--btn-subtle:var(--color-success-subtle)] [--btn-text:var(--color-success-text)]',
      warning:
        '[--btn-bg:var(--color-warning)] [--btn-border:var(--color-warning-border)] [--btn-fg:var(--color-warning-foreground)] [--btn-hover:var(--color-warning-hover)] [--btn-subtle:var(--color-warning-subtle)] [--btn-text:var(--color-warning-text)]',
    },
    size: {
      icon: 'size-control',
      'icon-lg': 'size-control-lg',
      'icon-sm': 'size-control-sm',
      lg: 'h-fit min-h-control-lg px-control-x py-1 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2',
      md: 'h-fit min-h-control px-control-x py-1 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2',
      sm: 'h-fit min-h-control-sm gap-1.5 px-control-x py-0.5 has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5',
    },
    targetSize: {
      false: '',
      true: 'relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-1/2',
    },
    variant: {
      ghost: 'text-(--btn-text)',
      link: 'text-(--btn-text) underline decoration-1 underline-offset-4 hover:decoration-2 not-data-rac:active:decoration-2 pressed:decoration-2',
      outline: 'border-(--btn-border) bg-background text-(--btn-text)',
      soft: 'bg-(--btn-subtle) text-(--btn-text)',
      solid:
        'bg-(--btn-bg) text-(--btn-fg) hover:bg-(--btn-hover) not-data-rac:active:bg-(--btn-hover) pressed:bg-(--btn-hover)',
    },
  },
});

export type ButtonProps = {
  pendingLabel?: string | undefined;
  ref?: Ref<HTMLButtonElement>;
} & AriaButtonProps &
  ButtonSizeProps &
  Omit<ButtonStyleProps, 'size'>;

// Icon sizes have no text to name the control, so they require a label.
export type ButtonSizeProps =
  | { 'aria-label': string; size?: ButtonStyleProps['size'] }
  | { 'aria-labelledby': string; size?: ButtonStyleProps['size'] }
  | { size?: Exclude<ButtonStyleProps['size'], IconSize> };

export type ButtonStyleProps = VariantProps<typeof styles>;

type IconSize = 'icon-lg' | 'icon-sm' | 'icon';

// A group sets these for the Buttons inside it; a Button's own props win.
export const ButtonStyleContext = createContext<
  Pick<ButtonStyleProps, 'intent' | 'size' | 'targetSize' | 'variant'>
>({});

// The orientation of the Toolbar around a control, or null outside one. Apart
// from the styles, which a group inside the Toolbar can replace.
export const ToolbarContext = createContext<'horizontal' | 'vertical' | null>(
  null,
);

// Form sets whether its submit runs, from its isPending or its action; inside a
// Form it decides over React's status, which an outer form's action reaches.
// Overlays set it false, since both cross their portals.
export const FormPendingContext = createContext<boolean | undefined>(undefined);

// Whether a menu's button is disabled, which only the button knows, and how it
// says so. The menu closes then. React Aria gives a dialog the same state as a
// menu, and a dialog stays open.
export const MenuLockContext = createContext<
  null | readonly [isLocked: boolean, setIsLocked: (isLocked: boolean) => void]
>(null);

export function Button({
  children,
  className,
  fullWidth,
  intent,
  isPending,
  pendingLabel,
  size,
  targetSize,
  variant,
  ...props
}: ButtonProps) {
  const isSubmitting = useIsSubmitting(props);
  const look = useLookInGroup({ intent, size, targetSize, variant });
  const isInToolbar = use(ToolbarContext) !== null;
  return (
    <HeldButton
      data-slot="button"
      {...props}
      className={cx(styles({ fullWidth, ...look }), className)}
      data-intent={look.intent ?? defaults.intent}
      data-size={look.size ?? defaults.size}
      data-variant={look.variant ?? defaults.variant}
      isAlwaysHeld={isInToolbar}
      // Unset, not false, while idle, so ButtonContext's isPending applies.
      {...defined({ isPending: isPending ?? (isSubmitting || undefined) })}
    >
      {composeRenderProps(children, (resolved, { isPending }) => (
        <>
          <span
            className={cn(
              'inline-flex items-center justify-center gap-[inherit]',
              isPending && 'opacity-0',
            )}
          >
            {resolved}
          </span>
          {isPending ? <PendingLoader label={pendingLabel} /> : null}
        </>
      ))}
    </HeldButton>
  );
}

export function buttonStyles({
  className,
  ...props
}: { className?: string } & ButtonStyleProps = {}): string {
  return cn(styles(props), className);
}

// React Aria's Button, which keeps focus if it opens a popup and is disabled in
// use. Then it has no `disabled` attribute, which would drop focus, and does
// nothing when pressed. React Aria drops a disabled Button's tooltip handlers
// too, so they're read again here: the tooltip then closes when focus moves on.
export function HeldButton({
  isAlwaysHeld = false,
  ref,
  render: ownRender,
  ...props
}: {
  isAlwaysHeld?: boolean | undefined;
  ref?: Ref<HTMLButtonElement> | undefined;
} & AriaButtonProps) {
  const buttonRef = useObjectRef(ref);
  const { focusableProps } = useFocusable({}, buttonRef);
  const context = useSlottedContext(ButtonContext, props.slot);
  const isDisabled = props.isDisabled ?? context?.isDisabled ?? false;
  const isHeld = useHeldFocus(buttonRef, isDisabled);
  const lockMenu = use(MenuLockContext)?.[1];
  useLayoutEffect(() => {
    lockMenu?.(isDisabled);
  }, [isDisabled, lockMenu]);
  const render = ownRender ?? context?.render;
  const renderFocusable: AriaButtonProps['render'] = (own, state) => {
    const next = {
      ...mergeProps(own, focusableProps),
      'aria-disabled': true,
      disabled: false,
      onClickCapture: cancelClick,
      // In place of the trigger's own, which opens a menu even while disabled.
      onKeyDown: keepPickerClosed,
    };
    return render ? (
      render(next, state)
    ) : (
      // Still a submit button, or Enter in a field would submit the form
      // without one.
      <button {...next} type={own.type === 'submit' ? 'submit' : 'button'} />
    );
  };
  return (
    <AriaButton
      {...props}
      {...defined({
        render:
          isDisabled && (isAlwaysHeld || isHeld) ? renderFocusable : render,
      })}
      ref={buttonRef}
    />
  );
}

// Overlay content resets what a group, Toolbar or Form around its trigger sets,
// since context crosses the overlay's portal.
export function OverlayButtons({ children }: { children: ReactNode }) {
  return (
    <ButtonStyleContext value={{}}>
      <ToolbarContext value={null}>
        <FormPendingContext value={false}>
          <MenuLockContext value={null}>{children}</MenuLockContext>
        </FormPendingContext>
      </ToolbarContext>
    </ButtonStyleContext>
  );
}

// `size="icon"` in a Toolbar means the icon size that matches the group's, so
// one size set on the bar reaches its icon Buttons too.
export function useSizeInGroup(
  own: ButtonStyleProps['size'],
  groupSize?: ButtonStyleProps['size'],
): ButtonStyleProps['size'] {
  const style = use(ButtonStyleContext);
  const isInToolbar = use(ToolbarContext) !== null;
  const size = groupSize ?? style.size;
  if (own !== 'icon' || !isInToolbar) return own ?? size;
  if (size === 'sm' || size === 'icon-sm') return 'icon-sm';
  if (size === 'lg' || size === 'icon-lg') return 'icon-lg';
  return own;
}

// Runs before any handler a `render` adds, and cancels what the browser does
// on a click, such as submitting a form.
function cancelClick(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

// A date picker opens on Alt and an arrow from any part, disabled or not.
function keepPickerClosed(event: KeyboardEvent) {
  if (event.altKey) event.stopPropagation();
}

// A pending React Aria Button names itself with its progress bar, by the id it
// provides through ProgressBarContext. Only the loader takes it, so a Spinner
// in the button's own content can't claim the same id.
function PendingLoader({ label }: { label: string | undefined }) {
  const progress = useSlottedContext(ProgressBarContext);
  const strings = useStrings('button', defaultStrings);
  return (
    <Spinner
      className="absolute inset-0 flex"
      data-slot="loader"
      id={progress?.id}
      label={label ?? strings.pendingLabel}
    />
  );
}

// Whether a submit Button's form is submitting. React's status and Form's
// context describe the enclosing form, so a Button joined to another form by
// `form` reads neither.
function useIsSubmitting({ form, type }: Pick<ButtonProps, 'form' | 'type'>) {
  const status = useFormStatus();
  const isFormPending = use(FormPendingContext);
  return (
    type === 'submit' && form === undefined && (isFormPending ?? status.pending)
  );
}

function useLookInGroup(own: Omit<ButtonStyleProps, 'fullWidth'>) {
  const group = use(ButtonStyleContext);
  return {
    intent: own.intent ?? group.intent,
    size: useSizeInGroup(own.size),
    targetSize: own.targetSize ?? group.targetSize,
    variant: own.variant ?? group.variant,
  };
}
