import { type RefObject, use, useCallback, useRef, useState } from 'react';
import {
  Menu as AriaMenu,
  type MenuProps as AriaMenuProps,
  OverlayTriggerStateContext,
} from 'react-aria-components';
import { mergeProps } from 'react-aria/mergeProps';

import type { MenuKind } from '#/components/ui/overlays/menu-item';

import { MenuLockContext } from '#/components/ui/inputs/button';
import {
  PopoverContent,
  type PopoverContentProps,
} from '#/components/ui/overlays/popover';
import { useCloseWhenDisabled } from '#/hooks/use-held-focus';
import { emptyState } from '#/lib/collection';
import { cn, defined } from '#/lib/cx';

export type MenuContentProps<T extends object = object> = {
  className?: string;
  // Shown when the menu has no items.
  emptyLabel?: string;
} & Omit<AriaMenuProps<T>, 'className' | 'renderEmptyState' | 'style'> &
  Pick<
    PopoverContentProps,
    'crossOffset' | 'offset' | 'placement' | 'shouldFlip'
  >;

export function MenuContent<T extends object>({
  className,
  crossOffset,
  emptyLabel,
  getTargetRect,
  kind,
  menuRef,
  offset,
  part = 'content',
  placement,
  shouldFlip,
  ...props
}: {
  kind: MenuKind;
  menuRef?: RefObject<HTMLDivElement | null>;
  part?: 'content' | 'sub-content';
} & MenuContentProps<T> &
  Pick<PopoverContentProps, 'getTargetRect'>) {
  const isLocked = use(MenuLockContext)?.[0] === true;
  const state = use(OverlayTriggerStateContext);
  useCloseWhenDisabled(isLocked, state?.isOpen === true, () => state?.close());
  return (
    <PopoverContent
      className={cn('w-auto max-w-[calc(100%-24px)] min-w-32 p-1', className)}
      {...defined({
        crossOffset,
        getTargetRect,
        offset,
        placement,
        shouldFlip,
      })}
      closesAtOnce={isLocked}
      data-slot={`${kind}-${part}`}
    >
      <AriaMenu<T>
        className="max-h-[inherit] overflow-y-auto overscroll-contain outline-none"
        data-slot={`${kind}-list`}
        {...defined({
          renderEmptyState: emptyState(emptyLabel, 'px-2 py-1.5'),
        })}
        {...mergeProps(props, defined({ ref: menuRef }))}
      />
    </PopoverContent>
  );
}

// A submenu opens beside its item; the cross offset takes off the panel's
// padding and border, so its first item sits level with the trigger. With room
// on neither side it opens below or above the item, where React Aria keeps it in
// view: beside, it would run off the page. Its width is fixed there, or wrapping
// text would change it with each shift.
export function MenuSubContent<T extends object>({
  className,
  crossOffset = -5,
  offset = 0,
  placement = 'end top',
  shouldFlip = true,
  ...props
}: { kind: MenuKind } & MenuContentProps<T>) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [isCramped, setIsCramped] = useState(false);
  const canMove = shouldFlip && /^(?:end|left|right|start)/u.test(placement);
  // React Aria calls it before each placement, with the submenu rendered.
  const measureRoom = useCallback(
    (item: Element) => {
      const submenu = menuRef.current?.closest<HTMLElement>('[data-trigger]');
      if (submenu) {
        setIsCramped(submenu.offsetWidth + offset > roomBeside(item));
      }
      return null;
    },
    [offset],
  );
  const isMoved = canMove && isCramped;
  return (
    <MenuContent<T>
      {...props}
      {...(isMoved
        ? { placement: 'bottom start' }
        : { crossOffset, placement })}
      className={cn(isMoved && 'w-max', className)}
      getTargetRect={measureRoom}
      menuRef={menuRef}
      offset={offset}
      part="sub-content"
      shouldFlip={shouldFlip}
    />
  );
}

// The wider space between the item and the sides of the visible page.
function roomBeside(item: Element) {
  const view = visualViewport;
  const { left, right } = item.getBoundingClientRect();
  const start = view ? view.pageLeft - scrollX : 0;
  const end = start + (view?.width ?? innerWidth);
  return Math.max(left - start, end - right);
}
