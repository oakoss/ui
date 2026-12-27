import { createContext, type ReactNode, use } from 'react';
import {
  ToggleButton as AriaToggleButton,
  ToggleButtonGroup as AriaToggleButtonGroup,
  type ToggleButtonGroupProps as AriaToggleButtonGroupProps,
  type ToggleButtonProps as AriaToggleButtonProps,
  type Key,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import {
  type ButtonStyleProps,
  ToolbarContext,
  useSizeInGroup,
} from '#/components/ui/inputs/button';
import {
  toggleStyles,
  type ToggleVariant,
} from '#/components/ui/inputs/toggle';
import { cx } from '#/lib/cx';

// An item without an id isn't part of the group's selection, so it's
// required. An item can't see its group's size, so an icon item's name isn't
// checked here; give each one an aria-label.
export type ToggleGroupItemProps = {
  id: Key;
  size?: ButtonStyleProps['size'];
  variant?: ToggleVariant;
} & Omit<AriaToggleButtonProps, 'id'>;

export type ToggleGroupProps = {
  children?: ReactNode;
  // Items share their edges, with no gap between them.
  joined?: boolean;
  size?: ButtonStyleProps['size'];
  variant?: ToggleVariant;
} & Omit<AriaToggleButtonGroupProps, 'children'>;

type GroupStyle = Required<
  Pick<ToggleGroupProps, 'joined' | 'size' | 'variant'>
>;

const ToggleGroupContext = createContext<GroupStyle>({
  joined: false,
  size: 'md',
  variant: 'ghost',
});

// Joins a group's direct children along its data-orientation: shared edges
// overlap by 1px, inner corners go square, the focused child rises over its
// neighbors, and pressing doesn't shrink a child away from them.
const groupStyles = tv({
  base: 'flex w-fit items-center orientation-vertical:flex-col orientation-vertical:items-stretch',
  variants: {
    joined: {
      false: 'gap-2',
      true: '*:focus-visible:z-10 *:not-data-rac:active:scale-100 orientation-horizontal:*:not-first:-ms-px orientation-horizontal:*:not-first:rounded-s-none orientation-horizontal:*:not-last:rounded-e-none orientation-vertical:*:not-first:-mt-px orientation-vertical:*:not-first:rounded-t-none orientation-vertical:*:not-last:rounded-b-none *:pressed:scale-100',
    },
  },
});

// A selected joined item keeps a contrasting border so selected neighbors
// don't merge into one block.
const joinedItem =
  'selected:border-background forced-colors:selected:not-disabled:border-[HighlightText]';

export function ToggleGroup({
  children,
  className,
  joined = false,
  orientation,
  size: ownSize,
  variant = 'ghost',
  ...props
}: ToggleGroupProps) {
  const toolbar = use(ToolbarContext);
  const size = useSizeInGroup(ownSize) ?? 'md';
  return (
    <AriaToggleButtonGroup
      data-slot="toggle-group"
      {...props}
      className={cx(groupStyles({ joined }), className)}
      data-joined={joined || undefined}
      data-size={size}
      data-variant={variant}
      orientation={orientation ?? toolbar ?? 'horizontal'}
    >
      <ToggleGroupContext value={{ joined, size, variant }}>
        {children}
      </ToggleGroupContext>
    </AriaToggleButtonGroup>
  );
}

// Items take the group's size and variant unless they set their own. Their
// 44px hit areas would overlap at the group's spacing, so they're off.
export function ToggleGroupItem({
  className,
  size,
  variant,
  ...props
}: ToggleGroupItemProps) {
  const group = use(ToggleGroupContext);
  const style = {
    size: useSizeInGroup(size, group.size),
    targetSize: false,
    variant: variant ?? group.variant,
  };
  return (
    <AriaToggleButton
      data-slot="toggle-group-item"
      {...props}
      className={cx(
        toggleStyles({ ...style, className: group.joined ? joinedItem : '' }),
        className,
      )}
      data-size={style.size}
      data-variant={style.variant}
    />
  );
}
