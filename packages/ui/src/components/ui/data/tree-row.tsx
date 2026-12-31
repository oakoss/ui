import type { ComponentProps, ReactNode } from 'react';

import { Button as AriaButton, useLocale } from 'react-aria-components';

import * as Icon from '#/components/icons';
import {
  didEnterItem,
  sendOnKeys,
  type TreeState,
  useTreeFocus,
} from '#/hooks/use-tree-focus';
import { cn } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

import type { LoadingState } from './tree-status';

export type RowTextIds = Record<'count' | 'description', string | undefined>;

// A label that isn't plain text needs its text too, for typing to jump to it.
export type RowTextProps =
  | { label: number | string; textValue?: string | undefined }
  | { label: ReactNode; textValue: string };

// TypeScript explains a mistake by the last of these, so the usual one is last.
export type TreeName = NamedByElement | NamedByText;

export type TreeRowProps = {
  // The items inside it, or a React Aria Collection of them.
  children?: ReactNode;
  // At the end of the row, and read after the label.
  count?: ReactNode;
  description?: ReactNode;
  // Controls after the count, such as a menu. Not text fields: the arrow keys
  // move between rows.
  end?: ReactNode;
  // Set once the app knows nothing is inside, so the open item says so.
  isEmpty?: boolean | undefined;
  // Of the items inside it: useAsyncList's, or a query's in the same words.
  loadingState?: LoadingState | undefined;
  // An icon before the label, hidden from screen readers.
  media?: ReactNode;
  // Adds a Try again button after a failed load.
  onRetry?: (() => void) | undefined;
};

type NamedByElement = {
  'aria-label'?: string | undefined;
  'aria-labelledby': string;
};

type NamedByText = {
  'aria-label': string;
  'aria-labelledby'?: string | undefined;
};

const focusRing = cn(
  'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
);

export const treeStyles = cn(
  focusRing,
  'flex w-full min-w-0 flex-col [--tree-fill-foreground:var(--color-accent-foreground)] [--tree-fill:var(--color-accent)] in-data-[slot=sidebar]:[--tree-fill-foreground:var(--color-sidebar-accent-foreground)] in-data-[slot=sidebar]:[--tree-fill:var(--color-sidebar-accent)]',
);

// Focus is drawn inside the row, where a scrolling tree can't cut it off.
export const rowStyles = cn(
  focusRing,
  'focus-visible:-outline-offset-3',
  'relative flex w-full min-w-0 items-stretch rounded-md pe-1.5 text-start text-sm',
);

export const itemStyles = cn(
  rowStyles,
  'group/tree-item cursor-default hover:bg-(--tree-fill) hover:text-(--tree-fill-foreground) disabled:opacity-50 forced-colors:hover:underline forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100',
);

// Lines for the levels above, and a bar for the current page or the
// selected item. A closed item that holds one has a dot, so it doesn't look
// selected itself.
export function Row({
  children,
  level,
  marker,
}: {
  children: ReactNode;
  level: number;
  marker?: 'ancestor' | 'current' | 'selected' | undefined;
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
          className={cn(
            'absolute rounded-full',
            marker === 'ancestor'
              ? 'start-1 top-4 size-1 -translate-y-1/2 bg-muted-foreground forced-colors:bg-[CanvasText] pointer-coarse:top-4.5'
              : 'inset-y-1.5 start-1 w-0.5 bg-primary-text forced-colors:data-[marker=current]:bg-[HighlightText] forced-colors:data-[marker=selected]:bg-[Highlight]',
          )}
          data-marker={marker}
          data-slot="tree-row-marker"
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
        'relative z-10 flex h-8 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground group-current/tree-item:text-inherit group-selected/tree-item:text-inherit pointer-coarse:h-9 pointer-coarse:w-8',
      )}
      data-slot="tree-row-chevron"
      slot="chevron"
    >
      <Icon.ChevronRight
        aria-hidden
        className="size-4 transition-transform group-expanded/tree-item:rotate-90 rtl:rotate-180 rtl:group-expanded/tree-item:rotate-90"
      />
    </AriaButton>
  );
}

export function RowEnd({ children }: { children: ReactNode }) {
  return isEmptyNode(children) ? null : (
    <span
      className="relative z-10 flex h-8 shrink-0 items-center gap-1 *:after:min-h-8 *:after:min-w-0 pointer-coarse:h-9 pointer-coarse:*:after:min-h-9"
      data-slot="tree-row-end"
    >
      {children}
    </span>
  );
}

// Keeps a row with nothing inside in line with those that open.
export function RowIndent() {
  return <span aria-hidden className="w-6 shrink-0 pointer-coarse:w-8" />;
}

export function RowMedia({ children }: { children: ReactNode }) {
  return isEmptyNode(children) ? null : (
    <span
      aria-hidden
      className="flex h-8 shrink-0 items-center pe-2 pointer-coarse:h-9 [&_svg:not([class*='size-'])]:size-4"
      data-slot="tree-row-media"
    >
      {children}
    </span>
  );
}

// The label, with the ids of what describes it.
export function RowText({
  children,
  count,
  description,
  ids,
}: {
  children: ReactNode;
  count: ReactNode;
  description: ReactNode;
  ids: RowTextIds;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col justify-center py-1.5 wrap-break-word">
        {children}
        {ids.description === undefined ? null : (
          <span
            className="text-xs font-normal text-muted-foreground group-current/tree-item:text-inherit group-selected/tree-item:text-inherit"
            data-slot="tree-row-description"
            id={ids.description}
          >
            {description}
          </span>
        )}
      </span>
      {ids.count === undefined ? null : (
        <span
          className="flex h-8 shrink-0 items-center px-1 text-xs font-normal text-muted-foreground tabular-nums group-current/tree-item:text-inherit group-selected/tree-item:text-inherit pointer-coarse:h-9"
          data-slot="tree-row-count"
          id={ids.count}
        >
          {count}
        </span>
      )}
    </>
  );
}

export function rowTextIds(
  id: string,
  { count, description }: Pick<TreeRowProps, 'count' | 'description'>,
): RowTextIds {
  return {
    count: isEmptyNode(count) ? undefined : `${id}-count`,
    description: isEmptyNode(description) ? undefined : `${id}-description`,
  };
}

// The tree's own element: Right goes into an open item, and focus outlives the
// row it was in.
export function TreeElement({
  onKeyDownCapture,
  state,
  ...props
}: { state: TreeState } & ComponentProps<'div'>) {
  const { direction } = useLocale();
  const focusProps = useTreeFocus(state);
  return (
    <div
      {...props}
      {...focusProps}
      onKeyDownCapture={(event) => {
        const inward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
        if (event.key === inward && didEnterItem(state, event)) return;
        onKeyDownCapture?.(event);
      }}
    />
  );
}
