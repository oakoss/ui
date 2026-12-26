import type { ComponentProps } from 'react';

import { cn } from '#/lib/cx';

export type TimelineItemProps = {
  // The line from this event to the next one.
  line?: 'dashed' | 'none' | 'solid' | undefined;
} & ComponentProps<'li'>;

export type TimelineMarkerProps = {
  // An icon in place of the dot.
  children?: ComponentProps<'span'>['children'];
  variant?: 'outline' | 'solid' | undefined;
} & Omit<ComponentProps<'span'>, 'aria-hidden' | 'children'>;

// Safari drops the list role from a list without markers, so it's set. The
// date column is as wide as its widest date, up to a third of the list or its
// longest word, where dates wrap.
export function Timeline({ className, ...props }: ComponentProps<'ol'>) {
  return (
    <ol
      className={cn(
        'grid grid-cols-[fit-content(33%)_auto_minmax(0,1fr)] text-sm',
        className,
      )}
      data-slot="timeline"
      role="list"
      {...props}
    />
  );
}

export function TimelineContent({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'col-start-3 min-w-0 pb-8 leading-6 wrap-break-word',
        className,
      )}
      data-slot="timeline-content"
      {...props}
    />
  );
}

export function TimelineDate({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'col-start-1 pe-4 pb-8 leading-6 text-muted-foreground tabular-nums',
        className,
      )}
      data-slot="timeline-date"
      {...props}
    />
  );
}

// An item's line runs to the next item's marker, so the next item draws the
// part over its own marker in this one's style. Items nested in the content
// set their own.
export function TimelineItem({
  className,
  line = 'solid',
  ...props
}: TimelineItemProps) {
  return (
    <li
      className={cn(
        'col-span-full grid break-inside-avoid grid-cols-subgrid [--line-above:none] [--line-below:solid] last:[--line-below:none] last:*:pb-0 data-[line=dashed]:not-last:[--line-below:dashed] data-[line=none]:[--line-below:none] [[data-line=dashed]+&]:[--line-above:dashed] [[data-line=solid]+&]:[--line-above:solid]',
        className,
      )}
      data-line={line}
      data-slot="timeline-item"
      {...props}
    />
  );
}

// Drawn with borders, which print and forced colors keep. It's hidden from
// screen readers, so the content says in words what a hollow marker means.
export function TimelineMarker({
  children,
  className,
  variant = 'solid',
  ...props
}: TimelineMarkerProps) {
  const hasIcon = Boolean(children);
  return (
    <span
      aria-hidden
      className={cn(
        'col-start-2 me-4 flex w-6 flex-col items-center before:border-s before:[border-inline-start-style:var(--line-above)] before:border-input after:flex-1 after:border-s after:[border-inline-start-style:var(--line-below)] after:border-input',
        // Centers the dot on the first line of text, which an icon fills.
        !hasIcon && 'before:h-1.75',
      )}
    >
      <span
        className={cn(
          'shrink-0 text-primary-text',
          hasIcon
            ? "flex size-6 items-center justify-center [&_svg:not([class*='size-'])]:size-4"
            : 'size-2.5 rounded-full border-current',
          !hasIcon &&
            (variant === 'solid'
              ? 'border-[0.3125rem] bg-current [print-color-adjust:exact] forced-colors:bg-[CanvasText]'
              : 'border-2'),
          className,
        )}
        data-slot="timeline-marker"
        data-variant={variant}
        {...props}
      >
        {children}
      </span>
    </span>
  );
}
