import { linkColumn } from '@oakoss/ui/components/ui/data/data-table/data-table-cells';
import { RouterProvider } from 'react-aria-components';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { clickReal } from '#/helpers/pointer';
import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  bodyRows,
  pageLabel,
  type Payment,
  paymentColumns,
  payments,
  PaymentsTable,
  rowHeaders,
} from './data-table-demo';

const navigate = fn<(path: string) => void>();

const meta = preview.meta({
  component: PaymentsTable,
  title: 'Data/Data Table',
});

function sortButton(canvas: ReturnType<typeof within>, name: string) {
  const header = canvas.getByRole('columnheader', {
    name: new RegExp(name, 'u'),
  });
  return { button: within(header).getByRole('button'), header };
}

// Columns outside a group span the group row with one header, at its foot,
// so no header cell is empty; sorting works from the spanned header.
export const GroupedHeaders = meta.story({
  args: {
    columns: [
      ...paymentColumns.slice(0, 2),
      {
        columns: paymentColumns.slice(2, 4),
        header: 'Customer',
        id: 'customer',
      },
      ...paymentColumns.slice(4),
    ],
  },
  play: async ({ canvas }) => {
    const [header] = canvas.getAllByRole('rowgroup');
    const headers = within(header ?? document.body).getAllByRole(
      'columnheader',
    );
    await expect(
      headers.map(
        (cell) =>
          cell.textContent.trim() !== '' ||
          within(cell).queryByRole('checkbox') !== null,
      ),
    ).not.toContain(false);
    const { button, header: amount } = sortButton(canvas, 'Amount');
    await expect(amount).toHaveAttribute('rowspan', '2');
    await expect(getComputedStyle(amount).verticalAlign).toBe('bottom');
    await expect(
      canvas
        .getByRole('checkbox', { name: 'Select all on this page' })
        .closest('th'),
    ).toHaveAttribute('rowspan', '2');
    await userEvent.click(button);
    await expect(amount).toHaveAttribute('aria-sort', 'ascending');
  },
});

// The first page of ten, each row headed by its payment. Row counts place
// the page in the whole result: 25 rows plus the header row.
export const Default = meta.story({
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Payments' });
    await expect(bodyRows(canvas)).toHaveLength(10);
    await expect(table).toHaveAttribute('aria-rowcount', '26');
    const [header] = canvas.getAllByRole('row');
    await expect(header).toHaveAttribute('aria-rowindex', '1');
    await expect(bodyRows(canvas)[0]).toHaveAttribute('aria-rowindex', '2');
    await expect(
      canvas.getByRole('rowheader', { name: 'PAY-001' }),
    ).toBeVisible();
    await expect(canvas.getByText('Page 1 of 3')).toBeVisible();
  },
});

// A table that shows every row has no counts to give.
export const AllRowsShown = meta.story({
  args: { defaultState: { pagination: { pageIndex: 0, pageSize: 50 } } },
  play: async ({ canvas }) => {
    await expect(bodyRows(canvas)).toHaveLength(25);
    await expect(canvas.getByRole('table')).not.toHaveAttribute(
      'aria-rowcount',
    );
    await expect(bodyRows(canvas)[0]).not.toHaveAttribute('aria-rowindex');
  },
});

// Page two's rows continue the count from page one.
export const RowIndexOnLaterPages = meta.story({
  args: { defaultState: { pagination: { pageIndex: 1, pageSize: 10 } } },
  play: async ({ canvas }) => {
    await expect(bodyRows(canvas)[0]).toHaveAttribute('aria-rowindex', '12');
    await expect(bodyRows(canvas)[1]).toHaveAttribute('aria-rowindex', '13');
    await expect(rowHeaders(canvas)[0]).toBe('PAY-011');
  },
});

// A negative page, from a bad link or app state, steps up to the first.
export const NegativePage = meta.story({
  args: { defaultState: { pagination: { pageIndex: -1, pageSize: 10 } } },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(pageLabel(canvas)).toHaveTextContent('Page 1 of 3'),
    );
    await expect(rowHeaders(canvas)[0]).toBe('PAY-001');
  },
});

// A header press sorts ascending, then descending, then clears.
export const SortCycle = meta.story({
  play: async ({ canvas }) => {
    const { button, header } = sortButton(canvas, 'Amount');
    await userEvent.click(button);
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    await expect(rowHeaders(canvas)[0]).toBe('PAY-001');
    await userEvent.click(button);
    await expect(header).toHaveAttribute('aria-sort', 'descending');
    await expect(rowHeaders(canvas)[0]).toBe('PAY-006');
    await userEvent.click(button);
    await expect(header).not.toHaveAttribute('aria-sort');
    await expect(rowHeaders(canvas)[0]).toBe('PAY-001');
  },
});

// Shift adds a column to the order. Only the first carries aria-sort, which
// ARIA allows on one header; each shows its place in the order.
export const MultiSort = meta.story({
  play: async ({ canvas }) => {
    const status = sortButton(canvas, 'Status');
    const amount = sortButton(canvas, 'Amount');
    const user = userEvent.setup();
    await user.click(status.button);
    await user.keyboard('{Shift>}');
    await user.click(amount.button);
    await user.keyboard('{/Shift}');
    await expect(status.header).toHaveAttribute('aria-sort', 'ascending');
    await expect(amount.header).not.toHaveAttribute('aria-sort');
    await expect(status.button).toHaveTextContent('1');
    await expect(amount.button).toHaveTextContent('2');
    await expect(rowHeaders(canvas).slice(0, 2)).toEqual([
      'PAY-015',
      'PAY-024',
    ]);
  },
});

export const MultiSorted = meta.story({
  args: {
    defaultState: {
      sorting: [
        { desc: false, id: 'status' },
        { desc: false, id: 'amount' },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(sortButton(canvas, 'Status').button).toHaveTextContent('1');
    await expect(sortButton(canvas, 'Amount').button).toHaveTextContent('2');
    await expect(rowHeaders(canvas).slice(0, 2)).toEqual([
      'PAY-015',
      'PAY-024',
    ]);
  },
});

// A new order starts at its first page, where its top rows are.
export const SortShowsFirstPage = meta.story({
  args: { defaultState: { pagination: { pageIndex: 2, pageSize: 10 } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Page 3 of 3')).toBeVisible();
    await userEvent.click(sortButton(canvas, 'Amount').button);
    await expect(canvas.getByText('Page 1 of 3')).toBeVisible();
  },
});

// Sorting, paging and selecting change the table without moving focus, so a
// polite status region says what changed.
export const Announcements = meta.story({
  play: async ({ canvas }) => {
    const status = canvas.getByRole('status');
    await expect(status).toBeEmptyDOMElement();
    await userEvent.click(sortButton(canvas, 'Amount').button);
    await waitFor(() =>
      expect(status).toHaveTextContent('Sorted by Amount, ascending'),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(status).toHaveTextContent('Page 2 of 3'));
    const [row] = bodyRows(canvas);
    await userEvent.click(within(row ?? document.body).getByRole('checkbox'));
    await waitFor(() => expect(status).toHaveTextContent('1 row selected'));
    const amount = sortButton(canvas, 'Amount').button;
    await userEvent.click(amount);
    await userEvent.click(amount);
    await waitFor(() => expect(status).toHaveTextContent('Sorting cleared'));
  },
});

function columnHeaders(canvas: ReturnType<typeof within>) {
  return canvas
    .getAllByRole('columnheader')
    .map((header: HTMLElement) => header.textContent);
}

// The menu lists the data columns, not selection or actions, and stays open
// so several can change at once.
export const HideColumns = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Columns' }));
    const menu = await screen.findByRole('menu');
    const items = within(menu).getAllByRole('menuitemcheckbox');
    await expect(items.map((item) => item.textContent)).toEqual([
      'Status',
      'Email',
      'Created',
      'Amount',
    ]);
    await userEvent.click(
      within(menu).getByRole('menuitemcheckbox', { name: 'Email' }),
    );
    await userEvent.click(
      within(menu).getByRole('menuitemcheckbox', { name: 'Created' }),
    );
    // It fades in, which a busy machine can still be doing.
    await waitFor(() => expect(menu).toBeVisible());
    await expect(columnHeaders(canvas)).not.toContain('Email');
    await expect(columnHeaders(canvas)).not.toContain('Created');
    await expect(
      within(menu).getByRole('menuitemcheckbox', { name: 'Email' }),
    ).toHaveAttribute('aria-checked', 'false');
  },
});

const nonBreakingSpace = '\u{A0}';

// Numbers, currency and dates follow the app's locale.
export const LocaleFormats = meta.story({
  globals: { locale: 'de-DE' },
  play: async ({ canvas }) => {
    const [row] = bodyRows(canvas);
    const cells = within(row ?? document.body).getAllByRole('cell');
    const texts = cells.map((cell: HTMLElement) => cell.textContent);
    await expect(texts).toContain(`100,00${nonBreakingSpace}$`);
    await expect(texts).toContain('10.01.2026');
  },
});

// A bare day keeps its day in every time zone, rather than shifting to the
// day before west of UTC.
export const BareDay = meta.story({
  args: {
    data: payments.map((payment) => ({ ...payment, createdAt: '2026-03-01' })),
  },
  play: async ({ canvas }) => {
    const [row] = bodyRows(canvas);
    const time = within(row ?? document.body).getByText('Mar 1, 2026');
    await expect(time).toHaveAttribute('datetime', '2026-03-01');
  },
});

// Decimal columns that arrive as strings format as numbers; an empty string
// stays empty rather than reading as zero.
export const NumericStrings = meta.story({
  args: {
    data: payments.map((payment, index) => ({
      ...payment,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an API that sends decimals as strings
      amount: (index === 0 ? '12.50' : '') as unknown as number,
    })),
  },
  play: async ({ canvas }) => {
    const [first, second] = bodyRows(canvas);
    await expect(
      within(first ?? document.body).getByText('$12.50'),
    ).toBeVisible();
    await expect(second).not.toHaveTextContent('$');
  },
});

// Presets sort by the value they show: amounts sent as strings by number,
// dates by instant whatever their offset.
export const SortsShownValues = meta.story({
  args: {
    data: [
      ['-3', '2025-12-31T20:00:00-05:00'],
      ['-20', '2026-01-01T00:00:00Z'],
      ['5', '2025-06-01T00:00:00Z'],
      ['', 'not a date'],
    ].map(([amount, createdAt], index) => ({
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an API that sends decimals as strings
      amount: amount as unknown as number,
      createdAt: createdAt ?? '',
      email: `customer0${String(index + 1)}@example.com`,
      id: `PAY-00${String(index + 1)}`,
      status: 'paid' as const,
    })),
  },
  play: async ({ canvas }) => {
    const header = (name: string) =>
      within(
        canvas.getByRole('columnheader', { name: new RegExp(name, 'u') }),
      ).getByRole('button');
    // An unreadable value sorts first.
    await userEvent.click(header('Amount'));
    await expect(rowHeaders(canvas)).toEqual([
      'PAY-004',
      'PAY-002',
      'PAY-001',
      'PAY-003',
    ]);
    await userEvent.click(header('Created'));
    await expect(rowHeaders(canvas)).toEqual([
      'PAY-004',
      'PAY-003',
      'PAY-002',
      'PAY-001',
    ]);
  },
});

// Amounts align to the end of their column, under their header.
export const NumbersAlignEnd = meta.story({
  play: async ({ canvas }) => {
    const header = canvas.getByRole('columnheader', { name: /Amount/u });
    const [row] = bodyRows(canvas);
    const amount = within(row ?? document.body).getByText('$100.00');
    await expect(getComputedStyle(header).textAlign).toBe('end');
    await expect(getComputedStyle(amount).textAlign).toBe('end');
  },
});

// The actions column has a name for screen readers but no visible header.
export const ActionsHeader = meta.story({
  play: async ({ canvas }) => {
    const header = canvas.getByRole('columnheader', { name: 'Actions' });
    await expect(within(header).getByText('Actions')).toHaveClass('sr-only');
  },
});

const linkedColumns = [
  ...paymentColumns.slice(0, 1),
  linkColumn<Payment>('id', {
    header: 'Payment',
    href: (row) => `/payments/${row.original.id}`,
  }),
  ...paymentColumns.slice(2),
];

// A link in each row's header cell stretches over the row, so a click
// anywhere opens it, while the row's own controls keep their clicks.
export const RowLink = meta.story({
  args: { columns: linkedColumns },
  decorators: [
    (Story) => (
      <RouterProvider navigate={navigate}>
        <Story />
      </RouterProvider>
    ),
  ],
  play: async ({ canvas }) => {
    navigate.mockClear();
    const [row] = bodyRows(canvas);
    const cells = within(row ?? document.body);
    await expect(cells.getByRole('rowheader')).toContainElement(
      cells.getByRole('link', { name: 'PAY-001' }),
    );
    await clickReal(cells.getByText('customer01@example.com'));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/payments/PAY-001', undefined),
    );
    navigate.mockClear();
    await userEvent.click(cells.getByRole('checkbox'));
    await expect(cells.getByRole('checkbox')).toBeChecked();
    await expect(navigate).not.toHaveBeenCalled();
  },
});

function step(canvas: ReturnType<typeof within>, name: string) {
  return canvas.getByRole('button', { name });
}

// Page buttons step through the result and disable at its ends.
export const Steps = meta.story({
  play: async ({ canvas }) => {
    await expect(step(canvas, 'First page')).toBeDisabled();
    await expect(step(canvas, 'Previous page')).toBeDisabled();
    await userEvent.click(step(canvas, 'Next page'));
    await expect(rowHeaders(canvas)[0]).toBe('PAY-011');
    await userEvent.click(step(canvas, 'Last page'));
    await expect(pageLabel(canvas)).toHaveTextContent('Page 3 of 3');
    await expect(bodyRows(canvas)).toHaveLength(5);
    await expect(step(canvas, 'Next page')).toBeDisabled();
    await expect(step(canvas, 'Last page')).toBeDisabled();
    await userEvent.click(step(canvas, 'First page'));
    await expect(rowHeaders(canvas)[0]).toBe('PAY-001');
  },
});

// A larger page keeps the reader's top row on screen.
export const PageSize = meta.story({
  args: { defaultState: { pagination: { pageIndex: 1, pageSize: 10 } } },
  play: async ({ canvas }) => {
    const size = canvas.getByRole('button', { name: /Rows per page/u });
    await expect(size).toHaveTextContent('10');
    await userEvent.click(size);
    await userEvent.click(await screen.findByRole('option', { name: '20' }));
    await expect(size).toHaveTextContent('20');
    await expect(bodyRows(canvas)).toHaveLength(20);
    await expect(rowHeaders(canvas)).toContain('PAY-011');
    await expect(pageLabel(canvas)).toHaveTextContent('Page 1 of 2');
  },
});

export const LargerPageSize = meta.story({
  args: { defaultState: { pagination: { pageIndex: 0, pageSize: 20 } } },
  play: async ({ canvas }) => {
    await expect(bodyRows(canvas)).toHaveLength(20);
    await expect(pageLabel(canvas)).toHaveTextContent('Page 1 of 2');
  },
});

// A linked row on a later page opens the table on that page, marked.
export const LinkedRowOnLaterPage = meta.story({
  args: { linkedRowId: 'PAY-015' },
  parameters: { docsFrame: true },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(pageLabel(canvas)).toHaveTextContent('Page 2 of 3'),
    );
    const linked = bodyRows(canvas).find((row) =>
      row.textContent.includes('PAY-015'),
    );
    await expect(linked).toHaveAttribute('aria-current', 'true');
    const head = within(linked ?? document.body).getByRole('rowheader');
    await waitFor(() => expect(head).toHaveFocus());
    await expect(head.matches(':focus-visible')).toBe(true);
  },
});

// The pager's arrows point the reading direction's way.
export const RightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const icon = step(canvas, 'Next page').querySelector('svg');
    await expect(getComputedStyle(icon ?? document.body).rotate).toBe('180deg');
  },
});

// On a phone the pager drops first and last, keeping one step each way, and a
// column as narrow as its heading still lines the two up.
export const Phone = meta.story({
  globals: phoneViewport,
  play: async ({ canvas }) => {
    const names = canvas
      .getAllByRole('button')
      .map((button: HTMLElement) => button.getAttribute('aria-label'));
    await expect(names).not.toContain('First page');
    await expect(names).not.toContain('Last page');
    await expect(step(canvas, 'Next page')).toBeVisible();
    await expect(step(canvas, 'Previous page')).toBeVisible();

    const { button } = sortButton(canvas, 'Payment');
    const heading = within(button).getByText('Payment');
    const cell = canvas.getByRole('rowheader', { name: 'PAY-001' });
    const gap = textStart(heading) - textStart(cell);
    await expect(Math.abs(gap)).toBeLessThan(2);
  },
});

function textStart(element: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect().left;
}
