import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableRow,
} from '@oakoss/ui/components/ui/data/table';
import { createRef, type ReactNode, useEffect, useState } from 'react';
import { expect, waitFor } from 'storybook/test';

import { tokenColor } from '#/helpers/color';
import { part } from '#/helpers/parts';

import preview from '../../.storybook/preview';
import { cellOf, cue, InvoiceTable } from './table-demo';

const meta = preview.meta({
  args: { containerClassName: 'w-72' },
  component: InvoiceTable,
  title: 'Data/Table/Scroll',
});

async function scrollTo(options: ScrollToOptions) {
  const container = part('table-container');
  container.scrollTo(options);
  await waitFor(() =>
    expect(container).toSatisfy(
      (element: HTMLElement) =>
        Math.abs(element.scrollLeft) > 0 || element.scrollTop > 0,
    ),
  );
}

// A table wider than its space scrolls, so it becomes a tab stop and a region
// named by its caption.
export const Overflowing = meta.story({
  play: async ({ canvas }) => {
    const region = await canvas.findByRole('region', {
      name: 'Recent invoices',
    });
    await expect(region).toHaveAttribute('tabindex', '0');
    await expect(region).toBe(part('table-container'));
  },
});

// The table's own label names the region over its caption.
export const LabelledRegion = meta.story({
  args: { 'aria-label': 'Invoices this month' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('region', { name: 'Invoices this month' }),
    ).toBe(part('table-container'));
  },
});

// Without a name it stays focusable to scroll, but isn't a landmark.
export const UnnamedRegion = meta.story({
  args: { caption: '' },
  play: async () => {
    const container = part('table-container');
    await waitFor(() => expect(container).toHaveAttribute('tabindex', '0'));
    await expect(container).not.toHaveAttribute('role');
  },
});

// Growing past its space makes the table a tab stop without a remount.
export const BecomesScrollable = meta.story({
  args: { containerClassName: 'w-[60rem]' },
  play: async () => {
    const container = part('table-container');
    await expect(container).not.toHaveAttribute('tabindex');
    container.style.width = '18rem';
    await waitFor(() => expect(container).toHaveAttribute('tabindex', '0'));
  },
});

// The header stays at the top while rows scroll under it, with a shadow
// below it once they have.
export const StickyHeader = meta.story({
  args: { containerClassName: 'h-48', rows: 12, stickyHeader: true },
  play: async ({ canvas }) => {
    const header = canvas.getByRole('columnheader', { name: 'Status' });
    const top = part('table-container').getBoundingClientRect().top;
    await expect(cue(header, '::after')).toBe(0);
    await scrollTo({ top: 120 });
    await expect(header.getBoundingClientRect().top).toBe(top);
    await waitFor(() => expect(cue(header, '::after')).toBe(1));
  },
});

// The first column stays put while the rest scrolls under it, with a shadow
// at its edge once they have.
export const StickyColumn = meta.story({
  args: { stickyColumn: true },
  play: async () => {
    const first = cellOf('INV001', 0);
    const start = first.getBoundingClientRect().left;
    await expect(cue(first, '::before')).toBe(0);
    await scrollTo({ left: 120 });
    await expect(first.getBoundingClientRect().left).toBe(start);
    await expect(cellOf('INV001', 1).getBoundingClientRect().left).toBeLessThan(
      start + first.getBoundingClientRect().width,
    );
    await waitFor(() => expect(cue(first, '::before')).toBe(1));
  },
});

// Right to left, the first column sticks to the right edge.
export const StickyColumnRTL = meta.story({
  args: { stickyColumn: true },
  globals: { locale: 'ar-EG' },
  play: async () => {
    const first = cellOf('INV001', 0);
    const end = first.getBoundingClientRect().right;
    await expect(end).toBeCloseTo(
      part('table-container').getBoundingClientRect().right,
      1,
    );
    await scrollTo({ left: -120 });
    await expect(first.getBoundingClientRect().right).toBeCloseTo(end, 1);
    await waitFor(() => expect(cue(first, '::before')).toBe(1));
  },
});

// Sticky cells paint --table-bg, so content can't show through them.
export const OnASurface = meta.story({
  args: { stickyColumn: true },
  // Set once on the surface, so every table inside it matches.
  play: async () => {
    const surface = part('table-container').parentElement;
    surface?.style.setProperty('--table-bg', 'var(--color-muted)');
    const first = getComputedStyle(cellOf('INV001', 0)).backgroundColor;
    await expect(first).toBe(tokenColor('--color-muted'));
    await expect(first).not.toBe(tokenColor('--color-background'));
  },
  render: (args) => (
    <div className="rounded-lg bg-muted p-4">
      <InvoiceTable {...args} />
    </div>
  ),
  tags: ['dark'],
});

// Without a surface set, sticky cells paint the page color.
export const DefaultSurface = meta.story({
  args: { stickyColumn: true },
  play: async () => {
    await expect(getComputedStyle(cellOf('INV001', 0)).backgroundColor).toBe(
      tokenColor('--color-background'),
    );
  },
});

// aria-labelledby names the region over aria-label and the caption.
export const LabelledbyWins = meta.story({
  args: { 'aria-label': 'Ignored label', 'aria-labelledby': 'heading' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('region', { name: 'Invoices this month' }),
    ).toBe(part('table-container'));
  },
  render: (args) => (
    <>
      <h2 id="heading">Invoices this month</h2>
      <InvoiceTable {...args} />
    </>
  ),
});

// A blank label isn't a name, so the caption names the region.
export const BlankLabel = meta.story({
  args: { 'aria-label': ' ' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('region', { name: 'Recent invoices' }),
    ).toBe(part('table-container'));
  },
});

// A blank aria-labelledby isn't a name either.
export const BlankLabelledby = meta.story({
  args: { 'aria-labelledby': ' ' },
  play: BlankLabel.play,
});

// An untyped caller's non-string label names nothing instead of throwing.
export const NonStringLabel = meta.story({
  play: BlankLabel.play,
  render: (args) => (
    <InvoiceTable {...args} {...Object.fromEntries([['aria-label', 5]])} />
  ),
});

// The same holds for aria-labelledby.
export const NonStringLabelledby = meta.story({
  play: BlankLabel.play,
  render: (args) => (
    <InvoiceTable
      {...args}
      {...Object.fromEntries([['aria-labelledby', ['caption']]])}
    />
  ),
});

// A blank caption names nothing, so the table scrolls without a region.
export const BlankCaption = meta.story({
  args: { caption: ' ' },
  play: async () => {
    const container = part('table-container');
    await waitFor(() => expect(container).toHaveAttribute('tabindex', '0'));
    await expect(container).not.toHaveAttribute('role');
    await expect(container).not.toHaveAttribute('aria-labelledby');
  },
});

function WideTable({ caption }: { caption: ReactNode }) {
  return (
    <Table containerClassName="w-72">
      {caption}
      <TableBody>
        <TableRow>
          <TableCell>
            A cell wide enough to make the table scroll sideways in its space
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

// A caption whose children render no text names nothing either.
export const EmptyCaptionChildren = meta.story({
  play: BlankCaption.play,
  render: () => (
    <WideTable
      caption={
        <TableCaption>
          <>{null}</>
          {false}
        </TableCaption>
      }
    />
  ),
});

// Lets a play function change the table's content after mount.
const controls = {
  setIsLoading: undefined as ((isLoading: boolean) => void) | undefined,
  setIsShown: undefined as ((isShown: boolean) => void) | undefined,
  setNote: undefined as ((note: string) => void) | undefined,
  setText: undefined as ((text: string) => void) | undefined,
};

function CaptionToggle() {
  const [isShown, setIsShown] = useState(true);
  useEffect(() => {
    controls.setIsShown = setIsShown;
  }, []);
  return (
    <InvoiceTable
      caption={isShown ? 'Recent invoices' : ''}
      containerClassName="w-72"
    />
  );
}

// Removing the caption after mount takes the region's name and role with it.
export const CaptionRemoved = meta.story({
  play: async ({ canvas }) => {
    await canvas.findByRole('region', { name: 'Recent invoices' });
    controls.setIsShown?.(false);
    const container = part('table-container');
    await waitFor(() => expect(container).not.toHaveAttribute('role'));
    await expect(container).not.toHaveAttribute('aria-labelledby');
    await expect(container).toHaveAttribute('tabindex', '0');
  },
  render: () => <CaptionToggle />,
});

function SwappedCaption() {
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    controls.setIsLoading = setIsLoading;
  }, []);
  return (
    <WideTable
      caption={
        <>
          {isLoading && <TableCaption>Loading invoices</TableCaption>}
          {!isLoading && <TableCaption>Invoices</TableCaption>}
        </>
      }
    />
  );
}

// One caption replacing another in the same render names the region.
export const Swapped = meta.story({
  play: async ({ canvas }) => {
    await canvas.findByRole('region', { name: 'Loading invoices' });
    controls.setIsLoading?.(false);
    await expect(await canvas.findByRole('region', { name: 'Invoices' })).toBe(
      part('table-container'),
    );
  },
  render: () => <SwappedCaption />,
});

function LateText() {
  const [text, setText] = useState('');
  useEffect(() => {
    controls.setText = setText;
  }, []);
  return text;
}

// Text a caption's child renders later, without the caption rendering again,
// names the region once it appears.
export const TextAfterMount = meta.story({
  play: async ({ canvas }) => {
    const container = part('table-container');
    await waitFor(() => expect(container).toHaveAttribute('tabindex', '0'));
    await expect(container).not.toHaveAttribute('role');
    controls.setText?.('Invoices');
    await expect(await canvas.findByRole('region', { name: 'Invoices' })).toBe(
      container,
    );
  },
  render: () => (
    <WideTable
      caption={
        <TableCaption>
          <LateText />
        </TableCaption>
      }
    />
  ),
});

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

const tableRef = createRef<HTMLTableElement>();

function GrowingTable() {
  const [note, setNote] = useState('Paid');
  useEffect(() => {
    controls.setNote = setNote;
  }, []);
  return (
    <Table
      aria-label="Notes"
      containerClassName="h-24 w-72 scrollbar-none"
      ref={tableRef}
    >
      <TableCaption>Notes</TableCaption>
      <TableBody>
        <TableRow>
          <TableCell>{note}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

// A consumer's ref reaches the table, and the container still notices the
// table growing past it without resizing itself.
export const RefAndGrowth = meta.story({
  play: async () => {
    await expect(tableRef.current).toBe(part('table'));
    const container = part('table-container');
    await expect(container).not.toHaveAttribute('tabindex');
    // Hidden scrollbars keep the container's size when the table overflows,
    // so only the table's own resize can notice it.
    await expect(getComputedStyle(container).scrollbarWidth).toBe('none');
    await nextFrame();
    await nextFrame();
    controls.setNote?.(
      'Paid in two installments after the first and second reminders',
    );
    await waitFor(() => expect(container).toHaveAttribute('tabindex', '0'));
  },
  render: () => <GrowingTable />,
});
