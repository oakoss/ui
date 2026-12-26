import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  DataTable,
  DataTableContent,
  type DataTableMatch,
  dataTableMatch,
  type DataTableSelection,
  type DataTableState,
  DataTableToolbar,
  isAllMatching,
  noSelection,
  selectionTest,
  useDataTable,
} from '@oakoss/ui/components/ui/data/data-table/data-table';
import {
  DataTableActionBar,
  DataTablePagination,
} from '@oakoss/ui/components/ui/data/data-table/data-table-controls';
import {
  DataTableFacetedFilter,
  DataTableSearch,
} from '@oakoss/ui/components/ui/data/data-table/data-table-filters';
import { Alert, AlertTitle } from '@oakoss/ui/components/ui/feedback/alert';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@oakoss/ui/components/ui/overlays/alert-dialog';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import {
  bodyRows,
  type Payment,
  paymentColumns,
  payments,
} from './data-table-demo';
import { openFacet } from './data-table-filters-demo';

type BulkPaymentsTableProps = {
  // A selection the app restores, such as from the URL.
  initialSelection?: DataTableSelection;
  onSelectionChange?: (selection: DataTableSelection) => void;
  // How long the app takes to apply a selection, as a router might.
  selectionCommitMs?: number;
};

type Result = {
  deleted: number;
  failed: { id: string; reason: string }[];
  requested: number;
};

type ServerState = Pick<
  DataTableState,
  'columnFilters' | 'globalFilter' | 'pagination' | 'selection'
>;

// A server stand-in: it filters and pages the payments itself, and deletes
// what a selection names, applying a saved filter when the action runs. Paid
// payments refuse, so a delete can partly fail.
function BulkPaymentsTable({
  initialSelection = noSelection,
  onSelectionChange,
  selectionCommitMs,
}: BulkPaymentsTableProps) {
  const [rows, setRows] = useState(payments);
  const { select, set, state } = useServerState(
    initialSelection,
    onSelectionChange,
    selectionCommitMs,
  );
  const [result, setResult] = useState<Result>();
  const matching = rows.filter((row) => isMatch(row, dataTableMatch(state)));
  const start = state.pagination.pageIndex * state.pagination.pageSize;
  const table = useDataTable({
    columns: paymentColumns,
    data: matching.slice(start, start + state.pagination.pageSize),
    enableRowSelection: true,
    getRowId: (row) => row.id,
    mode: 'server',
    onColumnFiltersChange: set('columnFilters'),
    onGlobalFilterChange: set('globalFilter'),
    onPaginationChange: set('pagination'),
    onSelectionChange: select,
    rowCount: matching.length,
    // A new selection object each render, as an app reading it from the URL
    // would pass.
    state: { ...state, selection: { ...state.selection } },
  });

  function remove(selection: DataTableSelection, requested: number) {
    const { deleted, failed } = serverDelete(rows, selection);
    setRows((all) => all.filter((row) => !deleted.has(row.id)));
    setResult({ deleted: deleted.size, failed, requested });
    // Rows that failed stay selected, ready to retry or change.
    select({ ids: failed.map((failure) => failure.id) });
    const left = matching.filter((row) => !deleted.has(row.id)).length;
    set('pagination')(lastPageWithRows(state.pagination, left));
  }

  return (
    <DataTable className="w-4xl max-w-full" table={table}>
      <BulkToolbar />
      {result ? <ResultAlert result={result} /> : null}
      <DataTableContent aria-label="Payments" />
      <DeleteBar onDelete={remove} />
      <DataTablePagination />
    </DataTable>
  );
}

function BulkToolbar() {
  return (
    <DataTableToolbar>
      <DataTableSearch aria-label="Search payments" />
      <DataTableFacetedFilter column="status" />
    </DataTableToolbar>
  );
}

// The count in the title and the button says what the delete will touch;
// the dialog focuses Cancel.
function DeleteBar({
  onDelete,
}: {
  onDelete: (selection: DataTableSelection, count: number) => void;
}) {
  return (
    <DataTableActionBar>
      {({ selected, selection }) => (
        <AlertDialogTrigger>
          <Button intent="destructive" size="sm">
            Delete
          </Button>
          <AlertDialog>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Delete {selected} {selected === 1 ? 'payment' : 'payments'}?
              </AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                intent="destructive"
                onAction={() => onDelete(selection, selected)}
              >
                Delete {selected}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialog>
        </AlertDialogTrigger>
      )}
    </DataTableActionBar>
  );
}

function isMatch(row: Payment, { filters, search }: DataTableMatch) {
  const statuses = filters?.status;
  return (
    (!Array.isArray(statuses) || statuses.includes(row.status)) &&
    (search === undefined || row.email.includes(search))
  );
}

// A server answers with the last page that still has rows.
function lastPageWithRows(
  { pageIndex, pageSize }: ServerState['pagination'],
  rows: number,
) {
  const last = Math.max(Math.ceil(rows / pageSize) - 1, 0);
  return { pageIndex: Math.min(pageIndex, last), pageSize };
}

// Any shortfall from the count the user confirmed is a failure, including
// rows already gone by the time the delete ran.
function ResultAlert({ result }: { result: Result }) {
  const isPartial = result.deleted < result.requested;
  const [failure] = result.failed;
  const gone = result.requested - result.deleted - result.failed.length;
  return (
    <Alert
      intent={isPartial ? 'destructive' : 'success'}
      role={isPartial ? 'alert' : 'status'}
    >
      <AlertTitle>
        {`Deleted ${String(result.deleted)} of ${String(result.requested)}.`}
        {failure
          ? ` ${String(result.failed.length)} couldn’t be deleted: ${failure.reason}.`
          : ''}
        {gone > 0 ? ` ${String(gone)} already gone.` : ''}
      </AlertTitle>
    </Alert>
  );
}

function serverDelete(rows: Payment[], selection: DataTableSelection) {
  const isPicked = selectionTest(selection);
  const targets = rows.filter(
    (row) =>
      (!isAllMatching(selection) || isMatch(row, selection.all)) &&
      isPicked(row.id),
  );
  const failed = targets
    .filter((row) => row.status === 'paid')
    .map((row) => ({ id: row.id, reason: 'Paid payments can’t be deleted' }));
  const refused = new Set(failed.map((failure) => failure.id));
  const deleted = new Set(
    targets.filter((row) => !refused.has(row.id)).map((row) => row.id),
  );
  return { deleted, failed };
}

function useServerState(
  initialSelection: DataTableSelection,
  onSelectionChange: ((selection: DataTableSelection) => void) | undefined,
  commitMs: number | undefined,
) {
  const [state, setState] = useState<ServerState>({
    columnFilters: [],
    globalFilter: '',
    pagination: { pageIndex: 0, pageSize: 10 },
    selection: initialSelection,
  });
  const set =
    <K extends keyof ServerState>(key: K) =>
    (value: ServerState[K]) =>
      setState((previous) => ({ ...previous, [key]: value }));
  const select = (selection: DataTableSelection) => {
    onSelectionChange?.(selection);
    if (commitMs === undefined) set('selection')(selection);
    else setTimeout(() => set('selection')(selection), commitMs);
  };
  return { select, set, state };
}

const meta = {
  component: BulkPaymentsTable,
  title: 'Data/Data Table/Bulk Actions',
} satisfies Meta<typeof BulkPaymentsTable>;

export default meta;

type Canvas = ReturnType<typeof within>;

type Story = StoryObj<typeof meta>;

async function confirmDelete(canvas: Canvas, count: number) {
  await userEvent.click(canvas.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('alertdialog', {
    name: `Delete ${String(count)} ${count === 1 ? 'payment' : 'payments'}?`,
  });
  await expect(
    within(dialog).getByRole('button', { name: 'Cancel' }),
  ).toHaveFocus();
  await userEvent.click(
    within(dialog).getByRole('button', { name: `Delete ${String(count)}` }),
  );
}

function pageBox(canvas: Canvas) {
  return canvas.getByRole('checkbox', { name: 'Select all on this page' });
}

// Waits on each step, since an app may apply the selection late.
async function selectAllMatching(canvas: Canvas, count: number) {
  await userEvent.click(pageBox(canvas));
  await waitFor(() => expect(pageBox(canvas)).toBeChecked());
  const all = canvas.queryByRole('button', {
    name: `Select all ${String(count)} matching`,
  });
  if (all !== null) await userEvent.click(all);
  await expect(
    await canvas.findByText(`All ${String(count)} selected`),
  ).toBeVisible();
}

// A server table counts everything matching from its total, and unticking a
// row leaves the rest.
export const ServerAllMatching: Story = {
  play: async ({ canvas }) => {
    await selectAllMatching(canvas, 25);
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select PAY-003' }),
    );
    await expect(canvas.getByText('24 selected')).toBeVisible();
  },
};

// A filter change ends a selection of everything matching in the app's own
// state too, not only on screen.
export const FilterChangeTellsTheApp: Story = {
  args: { onSelectionChange: fn<(selection: DataTableSelection) => void>() },
  play: async ({ args, canvas }) => {
    await selectAllMatching(canvas, 25);
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: /Pending/u }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(args.onSelectionChange).toHaveBeenLastCalledWith({ ids: [] }),
    );
  },
};

// An app that applies the selection a moment late hears the end once, not
// again on the render where its old selection meets the new filter.
export const LateAppHearsTheEndOnce: Story = {
  args: {
    onSelectionChange: fn<(selection: DataTableSelection) => void>(),
    selectionCommitMs: 50,
  },
  play: async ({ args, canvas }) => {
    await selectAllMatching(canvas, 25);
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: /Pending/u }));
    await userEvent.keyboard('{Escape}');
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    // The page, everything matching, then the end.
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(3);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ ids: [] });
  },
};

// A restored selection made under other filters ends at mount, reported
// once.
export const StaleAtMountEndsOnce: Story = {
  args: {
    initialSelection: { all: { filters: { status: ['paid'] } }, except: [] },
    onSelectionChange: fn<(selection: DataTableSelection) => void>(),
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.queryByRole('toolbar', { name: 'Selected rows' }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(args.onSelectionChange).toHaveBeenCalledWith({ ids: [] }),
    );
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(1);
  },
};

// Narrowing a facet already in use is a new filter too.
export const FilterValueChangeEnds: Story = {
  args: { onSelectionChange: fn<(selection: DataTableSelection) => void>() },
  play: async ({ args, canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: /Pending/u }));
    await userEvent.click(list.getByRole('option', { name: /Failed/u }));
    await userEvent.keyboard('{Escape}');
    await selectAllMatching(canvas, 16);
    const again = await openFacet('Status');
    await userEvent.click(again.getByRole('option', { name: /Failed/u }));
    await userEvent.keyboard('{Escape}');
    await expect(
      canvas.queryByRole('toolbar', { name: 'Selected rows' }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(args.onSelectionChange).toHaveBeenLastCalledWith({ ids: [] }),
    );
  },
};

// Emptying the last page brings up the one before it, as a server would.
export const DeleteStepsBackAPage: Story = {
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: /Pending/u }));
    await userEvent.click(list.getByRole('option', { name: /Failed/u }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }));
    await userEvent.click(pageBox(canvas));
    await confirmDelete(canvas, 6);
    await waitFor(() => expect(canvas.getByText('Page 1 of 1')).toBeVisible());
    await expect(bodyRows(canvas)).toHaveLength(10);
  },
};

// A delete under a filter acts on everything it matches, not only the
// loaded page. The bar goes with the selection, and with no rows left focus
// moves to Clear filters.
export const DeleteAllMatching: Story = {
  play: async ({ canvas }) => {
    const list = await openFacet('Status');
    await userEvent.click(list.getByRole('option', { name: /Pending/u }));
    await userEvent.click(list.getByRole('option', { name: /Failed/u }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByText('Page 1 of 2')).toBeVisible());
    await selectAllMatching(canvas, 16);
    await confirmDelete(canvas, 16);
    await expect(canvas.getByText('Deleted 16 of 16.')).toBeVisible();
    await expect(bodyRows(canvas)).toHaveLength(1);
    await waitFor(() =>
      expect(
        canvas.queryByRole('toolbar', { name: 'Selected rows' }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Clear filters' }),
      ).toHaveFocus(),
    );
  },
};

// Deleting the selected rows of a page that keeps rows hands focus to the
// page's select box.
export const DeleteFocusesPageBox: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select PAY-002' }),
    );
    await confirmDelete(canvas, 1);
    await waitFor(() => expect(pageBox(canvas)).toHaveFocus());
  },
};

// Rows the server refuses stay selected, and the alert says why.
export const PartialFailure: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select PAY-001' }),
    );
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select PAY-002' }),
    );
    await confirmDelete(canvas, 2);
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Deleted 1 of 2. 1 couldn’t be deleted: Paid payments can’t be deleted.',
    );
    await expect(canvas.getByText('1 selected')).toBeVisible();
    await expect(
      canvas.getByRole('checkbox', { name: 'Select PAY-001' }),
    ).toBeChecked();
  },
};

function TaggingTable() {
  const [isTagged, setIsTagged] = useState(false);
  const table = useDataTable({
    columns: paymentColumns,
    data: payments.slice(0, 3),
    enableRowSelection: true,
    getRowId: (row) => row.id,
  });
  return (
    <DataTable table={table}>
      <DataTableContent aria-label="Payments" />
      <DataTableActionBar>
        <Button isDisabled={isTagged} onPress={() => setIsTagged(true)}>
          Tag
        </Button>
      </DataTableActionBar>
    </DataTable>
  );
}

// An action in the bar keeps Button's own look, and focus when it disables
// itself.
export const ActionDisablesItself: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select PAY-001' }),
    );
    const tag = canvas.getByRole('button', { name: 'Tag' });
    await expect(tag).toHaveAttribute('data-variant', 'solid');
    tag.focus();
    await userEvent.keyboard('{Enter}');
    await expect(tag).toHaveAttribute('aria-disabled', 'true');
    await expect(tag).toHaveFocus();
  },
  render: () => <TaggingTable />,
};
