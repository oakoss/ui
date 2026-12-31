import { type ReactNode, useId } from 'react';
import { Button as AriaButton, Link as AriaLink } from 'react-aria-components';

import type { ItemLinkProps } from '#/components/ui/data/item';

import * as Icon from '#/components/icons';
import { cn } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

import { sendOnKeys } from './use-navigation-tree';

export type RowLink = { 'aria-current'?: 'page' } & Pick<
  ItemLinkProps,
  'render'
>;

export type RowText = {
  count?: ReactNode;
  description?: ReactNode;
  label: ReactNode;
};

const focusRing = cn(
  'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
);

export const rowStyles = cn(
  focusRing,
  'relative flex w-full min-w-0 items-stretch rounded-md pe-1.5 text-start text-sm',
);

// Lines for the levels above, and a bar for the current page or a closed item
// that holds it.
export function Row({
  children,
  level,
  marker,
}: {
  children: ReactNode;
  level: number;
  marker?: 'ancestor' | 'current' | undefined;
}) {
  return (
    <div
      className="flex min-h-8 min-w-0 flex-1 items-stretch pointer-coarse:min-h-9"
      onKeyDown={sendOnKeys}
      role="presentation"
    >
      {marker === undefined ? null : (
        <span
          aria-hidden
          className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-muted-foreground data-[marker=current]:bg-primary-text forced-colors:bg-[CanvasText] forced-colors:data-[marker=current]:bg-[HighlightText]"
          data-marker={marker}
          data-slot="navigation-tree-marker"
        />
      )}
      {Array.from({ length: level - 1 }, (_, index) => (
        <span
          aria-hidden
          className="relative w-3 shrink-0 before:absolute before:inset-y-0 before:start-3 before:border-s before:border-border sm:w-5 pointer-coarse:before:start-4"
          key={index}
        />
      ))}
      {children}
    </div>
  );
}

export function RowChevron() {
  return (
    <AriaButton
      className={cn(
        focusRing,
        'relative z-10 flex h-8 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground group-current/tree-item:text-inherit pointer-coarse:h-9 pointer-coarse:w-8',
      )}
      data-slot="navigation-tree-chevron"
      slot="chevron"
    >
      <Icon.ChevronRight
        aria-hidden
        className="size-4 transition-transform group-expanded/tree-item:rotate-90 rtl:rotate-180 rtl:group-expanded/tree-item:rotate-90"
      />
    </AriaButton>
  );
}

// Keeps a row with nothing inside in line with those that open.
export function RowIndent() {
  return <span aria-hidden className="w-6 shrink-0 pointer-coarse:w-8" />;
}

// The link covers the row, so a press on its padding or count goes through the
// app's router too. Its name is the label alone; the rest describes it.
export function RowLabel({
  count,
  description,
  label,
  link,
}: { link: null | RowLink } & RowText) {
  const id = useId();
  const countId = isEmptyNode(count) ? undefined : `${id}-count`;
  const descriptionId = isEmptyNode(description)
    ? undefined
    : `${id}-description`;
  const ids = [countId, descriptionId].filter((each) => each !== undefined);
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col justify-center py-1.5 wrap-break-word">
        {link ? (
          <AriaLink
            {...link}
            {...(ids.length > 0 && { 'aria-describedby': ids.join(' ') })}
            className="outline-none after:absolute after:inset-0 after:rounded-md"
            data-slot="navigation-tree-link"
          >
            {label}
          </AriaLink>
        ) : (
          <span data-slot="navigation-tree-label">{label}</span>
        )}
        {descriptionId === undefined ? null : (
          <span
            className="text-xs font-normal text-muted-foreground group-current/tree-item:text-inherit"
            data-slot="navigation-tree-description"
            id={descriptionId}
          >
            {description}
          </span>
        )}
      </span>
      {countId === undefined ? null : (
        <span
          className="flex h-8 shrink-0 items-center px-1 text-xs font-normal text-muted-foreground tabular-nums group-current/tree-item:text-inherit pointer-coarse:h-9"
          data-slot="navigation-tree-count"
          id={countId}
        >
          {count}
        </span>
      )}
    </>
  );
}
