import type { DataTableColumn } from '@oakoss/ui/components/ui/data/data-table/data-table';

import { expect, userEvent, waitFor, within } from 'storybook/test';

import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  bodyRows,
  type Payment,
  paymentColumns,
  payments,
  rowHeaders,
} from './data-table-demo';
import {
  facetTrigger,
  FiltersTable,
  openedFacet,
  openFacet,
  ServerFiltersTable,
} from './data-table-filters-demo';

const meta = preview.meta({
  component: FiltersTable,
  title: 'Data/Data Table/Filters',
});

type Canvas = ReturnType<typeof within>;

const paidFilter = { columnFilters: [{ id: 'status', value: ['paid'] }] };

function searchBox(canvas: Canvas) {
  return canvas.getByRole('searchbox', { name: 'Search payments' });
}

function wait(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// The table filters once typing pauses, so each keystroke doesn't refilter
// or announce a result count. Extra spaces, as a phone's keyboard adds, stay in
// the field but not in the search, and those in the data don't matter either.
export const SearchWaitsForTyping = meta.story({
  args: {
    data: payments.map((payment) => ({
      ...payment,
      email: payment.email.replace('customer', 'the   customer'),
    })),
  },
  play: async ({ canvas }) => {
    await userEvent.type(searchBox(canvas), 'customer2  the ');
    await expect(bodyRows(canvas)).toHaveLength(10);
    await waitFor(() => expect(bodyRows(canvas)).toHaveLength(6));
    await expect(searchBox(canvas)).toHaveValue('customer2  the ');
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('6 results'),
    );
  },
});

// A search on one column filters that column, shows its chip, and clearing
// the field removes the filter.
export const ColumnSearch = meta.story({
  args: { searchColumn: 'id' },
  play: async ({ canvas }) => {
    await userEvent.type(searchBox(canvas), 'PAY-02');
    await waitFor(() => expect(bodyRows(canvas)).toHaveLength(6));
    await expect(
      canvas.getByRole('row', { name: /Payment: PAY-02/u }),
    ).toBeVisible();
    await userEvent.clear(searchBox(canvas));
    await waitFor(() =>
      expect(
        canvas.queryByRole('grid', { name: 'Active filters' }),
      ).not.toBeInTheDocument(),
    );
  },
});

// Removing a column's chip clears its filter.
export const RemoveChip = meta.story({
  args: { defaultState: paidFilter },
  play: async ({ canvas }) => {
    const chips = canvas.getByRole('grid', { name: 'Active filters' });
    await userEvent.click(
      within(chips).getByRole('button', { name: /Remove/u }),
    );
    await expect(
      canvas.queryByRole('grid', { name: 'Active filters' }),
    ).not.toBeInTheDocument();
    await expect(bodyRows(canvas)).toHaveLength(10);
  },
});

// Delete removes the focused chip.
export const RemoveChipByKeyboard = meta.story({
  args: { defaultState: paidFilter },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Status: Paid'));
    await userEvent.keyboard('{Delete}');
    await expect(bodyRows(canvas)).toHaveLength(10);
  },
});

// The chips go with the last one, so focus moves to the search.
export const LastChipFocusesSearch = meta.story({
  args: { defaultState: paidFilter },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Remove/u }));
    await expect(searchBox(canvas)).toHaveFocus();
  },
});

// A range filter's chip shows its ends, leaving an open end out; a longer
// list shows every value.
export const RangeChip = meta.story({
  args: {
    defaultState: {
      columnFilters: [
        { id: 'amount', value: [undefined, 500] },
        { id: 'id', value: ['PAY-001', 'PAY-002', 'PAY-003'] },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('row', { name: /Amount: –500/u }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('row', { name: /Payment: PAY-001, PAY-002, PAY-003/u }),
    ).toBeVisible();
  },
});

// Reset clears every filter and the search, and focus moves to the search.
export const ResetFocusesSearch = meta.story({
  args: { defaultState: { ...paidFilter, globalFilter: 'customer' } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    await expect(searchBox(canvas)).toHaveFocus();
    await expect(searchBox(canvas)).toHaveValue('');
    await expect(
      canvas.queryByRole('button', { name: 'Reset' }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByText('Page 1 of 3', { selector: 'p' }),
    ).toBeVisible();
  },
});

// Reset also drops search text still waiting to apply.
export const ResetDropsPendingSearch = meta.story({
  args: { defaultState: paidFilter },
  play: async ({ canvas }) => {
    await userEvent.type(searchBox(canvas), 'customer2');
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    await wait(300);
    await expect(searchBox(canvas)).toHaveValue('');
    await expect(
      canvas.getByText('Page 1 of 3', { selector: 'p' }),
    ).toBeVisible();
  },
});

// TanStack's own reset clears the search to undefined, which still counts
// as no search.
export const ResetSearchFromApp = meta.story({
  args: { defaultState: { globalFilter: 'customer2' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Reset' })).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'App resets search' }),
    );
    await expect(
      canvas.queryByRole('button', { name: 'Reset' }),
    ).not.toBeInTheDocument();
  },
});

// A filter that matches nothing offers to clear the filters, then focuses the
// search so focus isn't lost with the button.
export const NoResultsClears = meta.story({
  args: { defaultState: { globalFilter: 'nobody' } },
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Clear filters' }),
    );
    await expect(bodyRows(canvas)).toHaveLength(10);
    await expect(searchBox(canvas)).toHaveFocus();
  },
});

// A filter on a hidden column keeps its chip, so the hidden rows can be
// explained and cleared.
export const HiddenColumnKeepsChip = meta.story({
  args: {
    defaultState: { ...paidFilter, columnVisibility: { status: false } },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('row', { name: /Status: Paid/u }),
    ).toBeVisible();
  },
});

export const Searched = meta.story({
  args: { defaultState: { globalFilter: 'customer2' } },
  play: async ({ canvas }) => {
    await expect(searchBox(canvas)).toHaveValue('customer2');
    await expect(bodyRows(canvas)).toHaveLength(6);
  },
});

// Search the app controls, such as one in the URL, shows a change made from
// outside.
export const AppSearchSyncs = meta.story({
  args: { appSearch: '' },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'App search' }));
    await expect(searchBox(canvas)).toHaveValue('customer1');
    await expect(rowHeaders(canvas)[0]).toBe('PAY-010');
    await expect(
      canvas.getByText('Page 1 of 1', { selector: 'p' }),
    ).toBeVisible();
  },
});

// A search the app starts with, as from a saved link, stays as given: writing
// it back without its space would go to the first page.
export const AppSearchUntouched = meta.story({
  args: {
    appSearch: 'customer ',
    data: payments.map((payment) => ({
      ...payment,
      email: payment.email.replace('customer', 'customer '),
    })),
    defaultState: { pagination: { pageIndex: 1, pageSize: 10 } },
  },
  play: async ({ canvas }) => {
    await wait(300);
    await expect(searchBox(canvas)).toHaveValue('customer ');
    await expect(
      canvas.getByText(/^Page 2 of/u, { selector: 'p' }),
    ).toBeVisible();
  },
});

// An app that applies the search late, as a router might, doesn't cut off
// what was typed after the search wrote.
export const LateCommitKeepsTyping = meta.story({
  args: { appCommitMs: 250, appSearch: '' },
  play: async ({ canvas }) => {
    await userEvent.type(searchBox(canvas), 'cust');
    await wait(200);
    await userEvent.type(searchBox(canvas), 'omer2');
    await waitFor(() => expect(bodyRows(canvas)).toHaveLength(6), {
      timeout: 2000,
    });
    await expect(searchBox(canvas)).toHaveValue('customer2');
  },
});

// On a phone the search takes the toolbar's width and the rest wraps.
export const Phone = meta.story({
  args: { defaultState: paidFilter },
  globals: phoneViewport,
  play: async ({ canvas }) => {
    const toolbar = searchBox(canvas).closest('[data-slot=data-table-toolbar]');
    await expect(toolbar).not.toBeNull();
    const search = canvas
      .getByRole('searchbox')
      .closest('[data-slot=search-field]');
    await expect(search?.getBoundingClientRect().width).toBe(
      toolbar?.getBoundingClientRect().width,
    );
    await expect(document.documentElement.scrollWidth).toBe(
      document.documentElement.clientWidth,
    );
  },
});

const withUnpaid = [
  ...payments.slice(0, 3),
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a status outside the type, as an API might send
  { ...payments[3], id: 'PAY-X', status: 'unpaid' } as unknown as Payment,
];

function withColumn(
  key: string,
  change: (column: DataTableColumn<Payment>) => DataTableColumn<Payment>,
) {
  return paymentColumns.map((column) =>
    'accessorKey' in column && column.accessorKey === key
      ? change(column)
      : column,
  );
}

const amountFacet = {
  columns: withColumn('amount', (column) => ({
    ...column,
    meta: {
      ...column.meta,
      options: [
        { label: '$100', value: '100' },
        { label: '$819', value: '819' },
      ],
    },
  })),
  extraFacet: 'amount',
};

// Each option reads its count as its description, so its name stays the
// label; choosing values filters to them and shows a chip, and choosing the
// last one again clears the filter. Three options need no search.
export const FacetCounts = meta.story({
  play: async ({ canvas }) => {
    let list = await openFacet('Status');
    await expect(
      within(document.body).queryByRole('searchbox', {
        name: 'Search options',
      }),
    ).not.toBeInTheDocument();
    const paid = list.getByRole('option', { name: 'Paid' });
    await expect(paid).toHaveAccessibleDescription('9');
    await expect(
      list.getByRole('option', { name: 'Pending' }),
    ).toHaveAccessibleDescription('8');
    await userEvent.click(paid);
    await userEvent.keyboard('{Escape}');
    await expect(facetTrigger('Status')).toHaveAccessibleName(
      'Status 1 selected',
    );
    await expect(
      canvas.getByRole('row', { name: /Status: Paid/u }),
    ).toBeVisible();
    await expect(bodyRows(canvas)).toHaveLength(9);
    list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(
      canvas.queryByRole('grid', { name: 'Active filters' }),
    ).not.toBeInTheDocument();
    await expect(bodyRows(canvas)).toHaveLength(10);
  },
});

// Counts follow the table's other filters.
export const CountsFollowSearch = meta.story({
  args: { defaultState: { globalFilter: 'customer2' }, openedFacet: 'status' },
  parameters: { docsFrame: true },
  play: async () => {
    const list = await openedFacet();
    await expect(
      list.getByRole('option', { name: 'Paid' }),
    ).toHaveAccessibleDescription('2');
  },
});

// Counts passed in replace the rows' own, and a value they leave out counts 0.
export const CountsFromProps = meta.story({
  args: { openedFacet: 'status', statusCounts: { paid: 99 } },
  parameters: { docsFrame: true },
  play: async () => {
    const list = await openedFacet();
    await expect(
      list.getByRole('option', { name: 'Paid' }),
    ).toHaveAccessibleDescription('99');
    await expect(
      list.getByRole('option', { name: 'Pending' }),
    ).toHaveAccessibleDescription('0');
  },
});

// A faceted column matches values exactly, so "paid" doesn't match "unpaid".
export const ExactValues = meta.story({
  args: { data: withUnpaid },
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001']);
  },
});

// A column in a group matches exactly too.
export const GroupedColumn = meta.story({
  args: {
    columns: [
      ...paymentColumns.slice(1, 2),
      { columns: paymentColumns.slice(2, 4), header: 'Details', id: 'details' },
    ],
    data: withUnpaid,
  },
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001']);
  },
});

// A column's own filterFn wins, and receives the picked values.
export const OwnFilterFn = meta.story({
  args: {
    columns: withColumn('status', (column) => ({
      ...column,
      filterFn: 'includesString',
    })),
    data: withUnpaid,
  },
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001', 'PAY-X']);
  },
});

// Options are strings, so a number column's values match and count by their
// text; a number and the same text count as one value.
export const NumberValues = meta.story({
  args: {
    ...amountFacet,
    data: [
      ...payments,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an amount sent as text, as an API might
      { ...payments[5], amount: '100', id: 'PAY-S' } as unknown as Payment,
    ],
  },
  play: async ({ canvas }) => {
    const list = await openFacet('Amount');
    const hundred = list.getByRole('option', { name: '$100' });
    await expect(hundred).toHaveAccessibleDescription('2');
    await userEvent.click(hundred);
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001', 'PAY-S']);
  },
});

// A single number stays set when another filter changes.
export const SingleNumberValue = meta.story({
  args: {
    ...amountFacet,
    defaultState: { columnFilters: [{ id: 'amount', value: 100 }] },
  },
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001']);
    await expect(facetTrigger('Amount')).toHaveAccessibleName(
      'Amount 1 selected',
    );
  },
});

// A single value, as a URL might restore, counts as one pick everywhere.
export const SingleValue = meta.story({
  args: { defaultState: { columnFilters: [{ id: 'status', value: 'paid' }] } },
  play: async ({ canvas }) => {
    await expect(bodyRows(canvas)).toHaveLength(9);
    await expect(facetTrigger('Status')).toHaveAccessibleName(
      'Status 1 selected',
    );
    await expect(
      canvas.getByRole('row', { name: /Status: Paid/u }),
    ).toBeVisible();
  },
});

// Picking two values keeps rows with either.
export const TwoValues = meta.story({
  play: async ({ canvas }) => {
    const list = await openFacet('Customer');
    await userEvent.click(
      list.getByRole('option', { name: 'customer01@example.com' }),
    );
    await userEvent.click(
      list.getByRole('option', { name: 'customer02@example.com' }),
    );
    await userEvent.keyboard('{Escape}');
    await expect(rowHeaders(canvas)).toEqual(['PAY-001', 'PAY-002']);
  },
});

// Past seven options a search field leads the list and takes focus. Its
// words match in any order.
export const FacetSearch = meta.story({
  play: async () => {
    const list = await openFacet('Customer');
    const search = within(document.body).getByRole('searchbox', {
      name: 'Search options',
    });
    await waitFor(() => expect(search).toHaveFocus());
    await userEvent.keyboard('example  21 ');
    await waitFor(() => expect(list.getAllByRole('option')).toHaveLength(1));
    await expect(list.getByRole('option')).toHaveTextContent('21');
  },
});

// A server table counts from the server's numbers, since its rows are one
// page.
export const ServerCounts = meta.story({
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await expect(
      list.getByRole('option', { name: 'Failed' }),
    ).toHaveAccessibleDescription('8');
    await userEvent.click(list.getByRole('option', { name: 'Paid' }));
    await userEvent.keyboard('{Escape}');
    await expect(bodyRows(canvas)).toHaveLength(9);
  },
  render: () => <ServerFiltersTable hasCounts />,
});

// Without the server's counts, options show none rather than one page's.
export const ServerWithoutCounts = meta.story({
  play: async () => {
    const list = await openFacet('Status');
    await expect(
      list.getByRole('option', { name: 'Paid' }),
    ).not.toHaveAccessibleDescription();
  },
  render: () => <ServerFiltersTable hasCounts={false} />,
});
