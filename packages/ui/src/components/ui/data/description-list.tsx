import type { ComponentProps } from 'react';

import { cn } from '#/lib/cx';

export type DescriptionListProps = {
  // `horizontal` puts labels beside their values from `sm` up.
  orientation?: 'horizontal' | 'vertical' | undefined;
} & ComponentProps<'dl'>;

// Side by side, every item shares one label column, as wide as the widest
// label, up to two fifths of the list or its longest word, where labels wrap.
// A lone term spans its details' rows, so one that wraps doesn't push them
// apart; a row gap would repeat for every row spanned. `:where` lets an item's
// own `hidden` win.
export function DescriptionList({
  className,
  orientation = 'vertical',
  ...props
}: DescriptionListProps) {
  return (
    <dl
      className={cn(
        'grid grid-cols-1 gap-4 text-sm',
        orientation === 'horizontal' &&
          cn(
            'sm:grid-cols-[fit-content(40%)_minmax(0,1fr)] sm:gap-x-6 sm:gap-y-3',
            'sm:*:col-span-full sm:*:grid-flow-dense sm:*:grid-cols-subgrid sm:*:items-baseline sm:[&>div]:gap-y-0 sm:[:where(&>div)]:grid',
            'sm:[&>div>dd]:col-start-2 sm:[&>div>dt]:col-start-1 sm:[&>div>dt:only-of-type]:row-span-99',
          ),
        className,
      )}
      data-orientation={orientation}
      data-slot="description-list"
      {...props}
    />
  );
}

export function DescriptionListDetails({
  className,
  ...props
}: ComponentProps<'dd'>) {
  return (
    <dd
      className={cn('leading-6 wrap-break-word', className)}
      data-slot="description-list-details"
      {...props}
    />
  );
}

// One or more terms and the details that belong to them.
export function DescriptionListItem({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      className={cn('break-inside-avoid', className)}
      data-slot="description-list-item"
      {...props}
    />
  );
}

export function DescriptionListTerm({
  className,
  ...props
}: ComponentProps<'dt'>) {
  return (
    <dt
      className={cn(
        'leading-6 wrap-break-word text-muted-foreground',
        className,
      )}
      data-slot="description-list-term"
      {...props}
    />
  );
}
