import { type Ref, type RefObject, use, useLayoutEffect } from 'react';
import { useObjectRef } from 'react-aria';
import {
  Group as AriaGroup,
  type GroupProps as AriaGroupProps,
} from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import {
  ButtonStyleContext,
  type ButtonStyleProps,
} from '#/components/ui/inputs/button';
import { cx } from '#/lib/cx';

const styles = tv({
  base: [
    // Until it's measured, as on a server-rendered page, and in print, the
    // buttons wrap.
    'flex flex-wrap gap-3 *:max-w-full *:whitespace-normal not-print:data-layout:grid',
  ],
  defaultVariants: { align: 'start', fullWidth: false },
  variants: {
    align: {
      center: 'mx-auto not-data-layout:justify-center print:justify-center',
      end: 'ms-auto not-data-layout:justify-end print:justify-end',
      start: '',
    },
    fullWidth: {
      // The row can be squeezed, so it never widens what's around it.
      false:
        'not-print:data-[layout=row]:w-fit not-print:data-[layout=row]:shrink-0 not-print:data-[layout=row]:auto-cols-fr not-print:data-[layout=row]:grid-flow-col',
      // Pairs, with an odd first button above them. A FileTrigger renders a
      // hidden input beside its button, which doesn't count.
      true: 'w-full not-data-layout:*:grow not-print:data-[layout=row]:grid-cols-2 not-print:data-[layout=row]:*:first:nth-last-[odd_of_:not(input)]:col-span-2 print:*:grow',
    },
  },
});

export type ActionGroupProps = {
  // Where a row sits in its space, which `fullWidth` fills.
  align?: VariantProps<typeof styles>['align'];
  // Fills the space with pairs of equal buttons. With an odd number, the first
  // takes a line of its own.
  fullWidth?: boolean | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
  // The Buttons inside take this unless they set their own.
  size?: Exclude<ButtonStyleProps['size'], 'icon-lg' | 'icon-sm' | 'icon'>;
} & Omit<AriaGroupProps, 'role'>;

// Equal-width buttons in one row, or in pairs that fill the width, or all
// stacked when those don't fit. A
// named group is announced as one; an unnamed one only lays its children out.
export function ActionGroup({
  align,
  className,
  fullWidth,
  ref,
  size,
  ...props
}: ActionGroupProps) {
  const outer = use(ButtonStyleContext);
  const groupRef = useObjectRef(ref);
  useFittedLayout(groupRef, fullWidth);
  const isNamed =
    (props['aria-label'] ?? '').trim() !== '' ||
    (props['aria-labelledby'] ?? '').trim() !== '';
  return (
    <ButtonStyleContext value={{ ...outer, size: size ?? outer.size }}>
      <AriaGroup
        data-slot="action-group"
        {...props}
        className={cx(styles({ align, fullWidth }), className)}
        ref={groupRef}
        role={isNamed ? 'group' : 'presentation'}
      />
    </ButtonStyleContext>
  );
}

// Always decides from the row, whatever shows now, so a width at the limit
// can't flip between the two.
function fitLayout(group: HTMLElement, parent: HTMLElement) {
  group.dataset.layout = 'stack';
  const stackOverflow = overflowOf(parent);
  group.dataset.layout = 'row';
  const isSqueezed = overflowOf(parent) > stackOverflow + 0.5;
  const { width } = group.getBoundingClientRect();
  const { flexShrink, maxWidth, width: ownWidth } = group.style;
  Object.assign(group.style, {
    flexShrink: '0',
    maxWidth: 'none',
    width: 'max-content',
  });
  const rowWidth = group.getBoundingClientRect().width;
  Object.assign(group.style, { flexShrink, maxWidth, width: ownWidth });
  const isClipped = rowWidth - width > 0.5;
  if (isSqueezed || isClipped) group.dataset.layout = 'stack';
}

function keepFitted(group: HTMLElement, parent: HTMLElement) {
  const fit = () => {
    fitLayout(group, parent);
  };
  // A label can change without resizing a stacked group, and a sibling can be
  // added without resizing the parent.
  const labels = new MutationObserver(fit);
  const siblings = new MutationObserver(observeGroups);
  fit();
  groups.set(group, parent);
  observeGroups();
  labels.observe(group, {
    characterData: true,
    childList: true,
    subtree: true,
  });
  siblings.observe(parent, { childList: true });
  document.fonts.addEventListener('loadingdone', fit);
  return () => {
    groups.delete(group);
    if (groups.size === 0) shared.resizes?.disconnect();
    labels.disconnect();
    siblings.disconnect();
    document.fonts.removeEventListener('loadingdone', fit);
  };
}

// How far the children reach past the content box on both sides. scrollWidth
// counts neither the start side nor the padding, and does count what's
// positioned over the content.
function overflowOf(parent: HTMLElement) {
  const { paddingLeft, paddingRight } = getComputedStyle(parent);
  const start = parent.getBoundingClientRect().left + parent.clientLeft;
  const left = start + Number(paddingLeft.replace('px', ''));
  const right =
    start + parent.clientWidth - Number(paddingRight.replace('px', ''));
  let before = 0;
  let after = 0;
  for (const child of parent.children) {
    const { position } = getComputedStyle(child);
    const box = child.getBoundingClientRect();
    if (position === 'absolute' || position === 'fixed' || box.width === 0)
      continue;
    before = Math.max(before, left - box.left);
    after = Math.max(after, box.right - right);
  }
  return before + after;
}

// Each mounted group with its parent. They share one ResizeObserver: a switch
// resizes what others under the same parent watch, which the browser reports as
// a ResizeObserver loop error unless they all stop until the next frame.
const groups = new Map<HTMLElement, HTMLElement>();
const shared: { frame: number; resizes?: ResizeObserver } = { frame: 0 };

function fitGroups() {
  let hasSwitched = false;
  for (const [group, parent] of groups) {
    const before = group.dataset.layout;
    fitLayout(group, parent);
    if (group.dataset.layout !== before) hasSwitched = true;
  }
  if (!hasSwitched) return;
  shared.resizes?.disconnect();
  cancelAnimationFrame(shared.frame);
  shared.frame = requestAnimationFrame(observeGroups);
}

// A sibling can take the row's space without resizing the group or parent.
function observeGroups() {
  shared.resizes ??= new ResizeObserver(fitGroups);
  for (const parent of groups.values()) {
    for (const element of [parent, ...parent.children])
      shared.resizes.observe(element);
  }
}

// Sets the attribute itself rather than through state, so a resize never
// paints the old layout. Changing `fullWidth` resizes nothing in a stack, so
// it measures again.
function useFittedLayout(
  ref: RefObject<HTMLElement | null>,
  fullWidth: boolean | undefined,
) {
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    return parent && ref.current ? keepFitted(ref.current, parent) : undefined;
  }, [ref, fullWidth]);
}
