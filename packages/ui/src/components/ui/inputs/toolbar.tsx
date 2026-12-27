import {
  type ComponentProps,
  type RefObject,
  use,
  useEffect,
  useMemo,
} from 'react';
import { useObjectRef } from 'react-aria';
import { tv } from 'tailwind-variants/lite';

import {
  ButtonStyleContext,
  ToolbarContext,
} from '#/components/ui/inputs/button';
import {
  Separator,
  type SeparatorProps,
} from '#/components/ui/layout/separator';
import { cn } from '#/lib/cx';

export type ToolbarGroupProps = Omit<ComponentProps<'div'>, 'role'>;

export type ToolbarProps = {
  orientation?: Orientation;
  // The Buttons, Toggles and Toggle Groups inside take this unless they set
  // their own; an icon control takes the icon size to match.
  size?: 'lg' | 'md' | 'sm';
  // `floating` is a raised panel, for a bar over content such as an image.
  variant?: 'floating' | 'plain';
} & Omit<
  ComponentProps<'div'>,
  'aria-label' | 'aria-labelledby' | 'aria-orientation' | 'role'
> &
  ToolbarName;

export type ToolbarSeparatorProps = Omit<SeparatorProps, 'orientation'>;

type Orientation = 'horizontal' | 'vertical';

// A page can hold several toolbars, so each needs a name to tell it apart.
type ToolbarName =
  | { 'aria-label': string; 'aria-labelledby'?: string | undefined }
  | { 'aria-label'?: string | undefined; 'aria-labelledby': string };

const styles = tv({
  base: 'flex gap-2',
  variants: {
    orientation: {
      horizontal: 'flex-wrap items-center',
      vertical: 'w-fit flex-col items-stretch',
    },
    variant: {
      floating:
        'w-fit rounded-panel border bg-popover p-1.5 text-popover-foreground shadow-md',
      plain: '',
    },
  },
});

const groupStyles = tv({
  base: 'flex gap-1',
  variants: {
    orientation: {
      horizontal: 'flex-wrap items-center',
      vertical: 'flex-col items-stretch',
    },
  },
});

// One tab stop; the arrow keys, Home and End move between its controls.
export function Toolbar({
  className,
  orientation = 'horizontal',
  ref,
  size = 'md',
  variant = 'plain',
  ...props
}: ToolbarProps) {
  const barRef = useObjectRef(ref);
  useRovingFocus(barRef);
  const buttons = useMemo(
    () => ({
      intent: 'neutral' as const,
      size,
      targetSize: false,
      variant: 'ghost' as const,
    }),
    [size],
  );
  return (
    <ToolbarContext value={orientation}>
      <ButtonStyleContext value={buttons}>
        <div
          data-slot="toolbar"
          {...props}
          aria-orientation={orientation}
          className={cn(styles({ orientation, variant }), className)}
          data-orientation={orientation}
          data-size={size}
          data-variant={variant}
          ref={barRef}
          role="toolbar"
        />
      </ButtonStyleContext>
    </ToolbarContext>
  );
}

// A named group is announced as one; an unnamed one only spaces its controls.
export function ToolbarGroup({ className, ...props }: ToolbarGroupProps) {
  const orientation = use(ToolbarContext) ?? 'horizontal';
  const isNamed =
    (props['aria-label'] ?? '').trim() !== '' ||
    (props['aria-labelledby'] ?? '').trim() !== '';
  return (
    <div
      data-slot="toolbar-group"
      {...props}
      className={cn(groupStyles({ orientation }), className)}
      data-orientation={orientation}
      role={isNamed ? 'group' : 'presentation'}
    />
  );
}

export function ToolbarSeparator(props: ToolbarSeparatorProps) {
  const orientation = use(ToolbarContext);
  return (
    <Separator
      data-slot="toolbar-separator"
      {...props}
      orientation={orientation === 'vertical' ? 'horizontal' : 'vertical'}
    />
  );
}

const native =
  'a[href], button, input, select, summary, textarea, [contenteditable]';

const keysOf = {
  horizontal: { next: 'ArrowRight', previous: 'ArrowLeft' },
  vertical: { next: 'ArrowDown', previous: 'ArrowUp' },
};

// Keeps every control but one out of the tab order, in the DOM, so any
// focusable child works. React Aria's Toolbar instead moves focus to its last
// control as Tab leaves, which flashes that control's tooltip.
class RovingFocus {
  readonly #bar: HTMLElement;
  readonly #changes = new MutationObserver(() => {
    this.#sync();
  });
  #controls: HTMLElement[] = [];
  readonly #listeners = new AbortController();
  // Each control's own tabindex, and the one written over it.
  readonly #roved = new Map<
    HTMLElement,
    { own: null | string; written: string }
  >();
  #stop: HTMLElement | undefined;

  constructor(bar: HTMLElement) {
    this.#bar = bar;
    this.#changes.observe(bar, {
      attributeFilter: [
        'class',
        'disabled',
        'hidden',
        'href',
        'inert',
        'style',
        'tabindex',
      ],
      attributes: true,
      childList: true,
      subtree: true,
    });
    const { signal } = this.#listeners;
    bar.addEventListener('focusin', this.#onFocusIn, { signal });
    bar.addEventListener('keydown', this.#onKeyDown, { capture: true, signal });
    document.addEventListener('keydown', this.#onTab, {
      capture: true,
      signal,
    });
    this.#sync();
  }

  disconnect() {
    this.#changes.disconnect();
    this.#listeners.abort();
    for (const element of this.#roved.keys()) this.#release(element);
  }

  #find() {
    const candidates = this.#bar.querySelectorAll<HTMLElement>(
      `${native}, [tabindex]`,
    );
    return [...candidates].filter((element) => {
      const own = this.#ownTabIndex(element);
      return (
        (own === null ? element.matches(native) : Number(own) >= 0) &&
        !element.matches(':disabled, [inert], [inert] *') &&
        element.checkVisibility({ visibilityProperty: true })
      );
    });
  }

  readonly #onFocusIn = (event: FocusEvent) => {
    this.#sync(event.target);
  };

  readonly #onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const from = this.#sync(event.target);
    const target = from && this.#targetOf(event.key, from);
    if (!target) return;
    // Captured and stopped, or a Select's trigger would change its value.
    event.preventDefault();
    event.stopPropagation();
    target.focus();
  };

  // Something outside the toolbar, such as a media query, can hide the tab
  // stop unseen, so it's checked again before the browser moves focus.
  readonly #onTab = (event: KeyboardEvent) => {
    if (event.key === 'Tab') this.#sync();
  };

  // The control's own tabindex, even if React has since written a new one.
  #ownTabIndex(element: HTMLElement) {
    const now = element.getAttribute('tabindex');
    const roved = this.#roved.get(element);
    return roved?.written === now ? roved.own : now;
  }

  #release(element: HTMLElement) {
    const own = this.#ownTabIndex(element);
    this.#roved.delete(element);
    element.removeAttribute('tabindex');
    if (own !== null) element.setAttribute('tabindex', own);
  }

  // Stops on the control holding `target`, such as the button around an icon,
  // and returns it; without one, the last stop or the closest left to it.
  #sync(target: EventTarget | null = null) {
    const controls = this.#find();
    // With nothing to stop on, the last stop is kept for when it's back.
    if (controls.length === 0) return null;
    const held = controls.find(
      (control) => target instanceof Node && control.contains(target),
    );
    const stop = held ?? nearest(this.#stop, this.#controls, controls);
    this.#stop = stop;
    this.#controls = controls;
    for (const element of this.#roved.keys()) {
      if (!this.#bar.contains(element)) this.#release(element);
    }
    for (const control of controls) {
      const own = this.#ownTabIndex(control);
      const written = control === stop ? '0' : '-1';
      this.#roved.set(control, { own, written });
      if (control.getAttribute('tabindex') !== written) {
        control.setAttribute('tabindex', written);
      }
    }
    return held ?? null;
  }

  // The control `key` moves to, or null when the toolbar doesn't use it.
  #targetOf(key: string, from: HTMLElement) {
    if (key === 'Home') return this.#controls[0];
    if (key === 'End') return this.#controls.at(-1);
    const isVertical =
      this.#bar.getAttribute('aria-orientation') === 'vertical';
    const { next, previous } = keysOf[isVertical ? 'vertical' : 'horizontal'];
    if (key !== next && key !== previous) return null;
    const isReversed =
      !isVertical && getComputedStyle(this.#bar).direction === 'rtl';
    const step = (key === next) === isReversed ? -1 : 1;
    // Stops at the ends.
    return this.#controls[this.#controls.indexOf(from) + step] ?? from;
  }
}

// The last stop, or once it's gone the closest control still there.
function nearest(
  stop: HTMLElement | undefined,
  previous: HTMLElement[],
  controls: HTMLElement[],
) {
  const place = stop ? Math.max(previous.indexOf(stop), 0) : 0;
  return [
    ...previous.slice(place),
    ...previous.slice(0, place).toReversed(),
    ...controls,
  ].find((control) => controls.includes(control));
}

function useRovingFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const focus = ref.current && new RovingFocus(ref.current);
    return () => focus?.disconnect();
  }, [ref]);
}
