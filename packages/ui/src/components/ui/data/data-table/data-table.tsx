import type { Selection } from 'react-aria-components';

import { FlexRender, type Header, type RowData } from '@tanstack/react-table';
import {
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import {
  Table,
  TableHead,
  TableHeader,
  type TableProps,
  TableRow,
} from '#/components/ui/data/table';
import { Button } from '#/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/overlays/dropdown-menu';
import { cn } from '#/lib/cx';

import {
  DataTableBody,
  type DataTableBodyLabels,
  type DataTableStrings,
  dataTableStrings,
} from './data-table-cells';
import {
  type DataTableError,
  dataTableStatus,
  hasError,
  headerCells,
} from './data-table-core';
import {
  columnLabel,
  DataTableClearsContext,
  DataTableContext,
  type DataTableFeatures,
  type DataTableInstance,
  defaultPageLabel,
  pageOf,
  selectionSummary,
  useDataTableContext,
} from './use-data-table';

export {
  type DataTableError,
  dataTableMatch,
  type DataTableMatch,
  dataTableQuery,
  type DataTableQuery,
  type DataTableSelection,
  type DataTableState,
  isAllMatching,
  noSelection,
  selectionTest,
} from './data-table-core';
export {
  type DataTableColumn,
  type DataTableInstance,
  selectedRows,
  useDataTable,
  useDataTableContext,
  type UseDataTableOptions,
} from './use-data-table';

export type DataTableContentBaseProps = {
  error?: DataTableError;
  isLoading?: boolean;
  isRefetching?: boolean;
  linkedRowId?: string;
  retryFailedLabel?: string;
} & DataTableBodyLabels;

export type DataTableContentProps = DataTableContentBaseProps &
  Omit<TableProps, 'children'>;

export type DataTableHeadProps = {
  header: Header<DataTableFeatures, RowData>;
  // Rows the header spans, for a column outside the groups above it.
  rowSpan?: number;
};

export type DataTableProps<TData extends RowData> = {
  messages?: Partial<DataTableMessages>;
  table: DataTableInstance<TData>;
} & ComponentProps<'div'>;

export function DataTable<TData extends RowData>({
  children,
  className,
  messages,
  table,
  ...props
}: DataTableProps<TData>) {
  const [clears, setClears] = useState(0);
  const clearsValue = useMemo(
    () => ({ clears, onClear: () => setClears((count) => count + 1) }),
    [clears],
  );
  return (
    <DataTableContext value={table}>
      <DataTableClearsContext value={clearsValue}>
        <div
          className={cn('flex flex-col gap-4', className)}
          data-slot="data-table"
          {...props}
        >
          {children}
          <DataTableAnnouncer messages={messages} />
        </div>
      </DataTableClearsContext>
    </DataTableContext>
  );
}

export function DataTableContent({
  className,
  clearFiltersLabel,
  emptyLabel,
  error,
  isLoading = false,
  isRefetching = false,
  linkedRowId,
  loadingLabel,
  noResultsLabel,
  retryFailedLabel,
  ...props
}: DataTableContentProps) {
  const strings = useStrings('dataTable', dataTableStrings);
  const tableRef = useLinkedRow(linkedRowId, isLoading);
  const status = useStatus(error, isLoading);
  const canSelect = useDataTableContext().options.enableRowSelection !== false;
  const range =
    status.kind === 'rows' && !status.isError ? status.range : undefined;
  return (
    <>
      <Table
        aria-busy={isLoading || isRefetching || undefined}
        aria-rowcount={range?.rowCount}
        // Focus scrolled into view stays clear of the sticky action bar.
        className={cn(canSelect && '**:scroll-mb-24', className)}
        ref={tableRef}
        {...props}
      >
        <DataTableHeader isPartial={range !== undefined} />
        <DataTableBody
          clearFiltersLabel={clearFiltersLabel}
          emptyLabel={emptyLabel}
          error={error}
          isRefetching={isRefetching}
          linkedRowId={linkedRowId}
          loadingLabel={loadingLabel}
          noResultsLabel={noResultsLabel}
          status={status}
        />
      </Table>
      <RetryAnnouncer
        isError={hasError(error)}
        isRefetching={isRefetching}
        label={retryFailedLabel ?? strings.retryFailedLabel}
      />
    </>
  );
}

export function DataTableToolbar({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-wrap items-center gap-2', className)}
      data-slot="data-table-toolbar"
      {...props}
    />
  );
}

function DataTableHeader({ isPartial }: { isPartial: boolean }) {
  const groups = useDataTableContext().getHeaderGroups();
  const rows = headerCells(groups.map((group) => group.headers));
  return (
    <TableHeader>
      {groups.map((group, index) => (
        <TableRow
          aria-rowindex={isPartial ? index + 1 : undefined}
          key={group.id}
        >
          {rows[index]?.map(({ header, rowSpan }) => (
            <DataTableHead header={header} key={header.id} rowSpan={rowSpan} />
          ))}
        </TableRow>
      ))}
    </TableHeader>
  );
}

// The alert stays on screen through a retry, so focus on a retry button
// inside it stays put; an alert that doesn't change isn't announced again,
// so a retry that fails is said here. It clears when a retry starts, so each
// failure is a change.
function RetryAnnouncer({
  isError,
  isRefetching,
  label,
}: {
  isError: boolean;
  isRefetching: boolean;
  label: string;
}) {
  // A refetch is a retry only when it started over an error.
  const [refetch, setRefetch] = useState({ isError, isRefetching });
  const [hasFailed, setHasFailed] = useState(false);
  if (isRefetching !== refetch.isRefetching) {
    setRefetch({ isError, isRefetching });
    setHasFailed(!isRefetching && isError && refetch.isError);
  } else if (hasFailed && !isError) setHasFailed(false);
  return (
    <span aria-live="polite" className="sr-only" data-slot="data-table-retry">
      {hasFailed && isError ? label : ''}
    </span>
  );
}

// A linked row on another page brings its page up; once it's on screen it
// scrolls to the middle and its row header takes focus, once per link, so
// paging away afterwards stays put. Server pages are the app's to fetch.
function useLinkedRow(linkedRowId: string | undefined, isLoading: boolean) {
  const table = useDataTableContext();
  const showPage = useEffectEvent((next: number) => {
    table.setPageIndex(next);
  });
  const tableRef = useRef<HTMLTableElement>(null);
  const shownRef = useRef<null | string>(null);
  const { pageIndex, pageSize } = table.state.pagination;
  const index =
    linkedRowId === undefined || table.options.manualPagination === true
      ? -1
      : table
          .getPrePaginatedRowModel()
          .rows.findIndex((row) => row.id === linkedRowId);
  const page = index < 0 ? pageIndex : Math.floor(index / pageSize);
  // Server rows can arrive without the page changing.
  const isShown =
    !isLoading &&
    table.getRowModel().rows.some((row) => row.id === linkedRowId);

  useEffect(() => {
    if (linkedRowId === undefined || shownRef.current === linkedRowId) return;
    if (page !== pageIndex) {
      showPage(page);
      return;
    }
    const row = tableRef.current?.querySelector<HTMLElement>(
      ':scope > tbody > tr[aria-current="true"]',
    );
    if (!row) return;
    shownRef.current = linkedRowId;
    row.scrollIntoView({ block: 'center' });
    // Apart from the call, since TypeScript 5's types lack focusVisible.
    const options = { focusVisible: true, preventScroll: true };
    row.querySelector<HTMLElement>(':scope > th[scope="row"]')?.focus(options);
  }, [index, isShown, linkedRowId, page, pageIndex]);

  return tableRef;
}

function useStatus(error: DataTableError, isLoading: boolean) {
  const table = useDataTableContext();
  const { columnFilters, globalFilter, pagination } = table.state;
  return dataTableStatus({
    error,
    headerRows: table.getHeaderGroups().length,
    isFiltered: columnFilters.length > 0 || globalFilter !== '',
    isLoading,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
    rows: table.getRowModel().rows.length,
    total: table.getRowCount(),
  });
}

const sortNames = { asc: 'ascending', desc: 'descending' } as const;

export type DataTableMessages = {
  page: (page: number, pageCount: number) => string;
} & Pick<
  DataTableStrings,
  'results' | 'selected' | 'selectionCleared' | 'sorted' | 'unsorted'
>;

export type DataTableViewOptionsProps = { label?: string };

type Snapshot = ReturnType<typeof snapshotOf>;

// Sorting, paging, filtering and selecting change the table without moving
// focus, so a polite live region says what changed. It compares with the
// last render's values, as React suggests for state derived from changes.
export function DataTableAnnouncer({
  messages,
}: {
  messages: Partial<DataTableMessages> | undefined;
}) {
  const table = useDataTableContext();
  const strings = useStrings('dataTable', dataTableStrings, messages);
  // Read out as DataTablePagination shows it.
  const { pageLabel: page } = useStrings(
    'dataTablePagination',
    { pageLabel: defaultPageLabel },
    { pageLabel: messages?.page },
  );
  const current = snapshotOf(table);
  const [previous, setPrevious] = useState(current);
  const [message, setMessage] = useState('');
  const changed = new Set(
    (['page', 'results', 'selected', 'sorting'] as const).filter(
      (key) => current[key] !== previous[key],
    ),
  );
  if (changed.size > 0) {
    setPrevious(current);
    setMessage(describe(table, changed, current, { ...strings, page }));
  }
  return (
    <span className="sr-only" data-slot="data-table-announcer" role="status">
      {message}
    </span>
  );
}

// Only the first sort column carries aria-sort, which ARIA allows on one
// header at a time; later ones show their place in the order. A header
// spanning group rows sits at their foot, in line with the grouped columns'.
export function DataTableHead({ header, rowSpan = 1 }: DataTableHeadProps) {
  const { column } = header;
  const meta = column.columnDef.meta;
  const sorted = column.getIsSorted();
  return (
    <TableHead
      align={meta?.align}
      aria-sort={
        sorted !== false && column.getSortIndex() === 0
          ? sortNames[sorted]
          : undefined
      }
      className={cn(rowSpan > 1 && 'align-bottom', meta?.className)}
      colSpan={header.colSpan > 1 ? header.colSpan : undefined}
      data-slot="data-table-head"
      rowSpan={rowSpan > 1 ? rowSpan : undefined}
    >
      {header.isPlaceholder ? null : column.getCanSort() ? (
        <DataTableSortButton header={header} />
      ) : (
        <FlexRender header={header} />
      )}
    </TableHead>
  );
}

// Shows and hides the columns that can hide, staying open so several can
// change at once. Display columns, such as selection and actions, stay.
export function DataTableViewOptions({ label }: DataTableViewOptionsProps) {
  const strings = useStrings('dataTable', dataTableStrings);
  const table = useDataTableContext();
  const columns = table
    .getAllLeafColumns()
    .filter((column) => column.accessorFn !== undefined && column.getCanHide());
  const visible = columns
    .filter((column) => column.getIsVisible())
    .map((column) => column.id);

  function show(keys: Selection) {
    table.setColumnVisibility((previous) => ({
      ...previous,
      ...Object.fromEntries(
        columns.map((column) => [
          column.id,
          keys === 'all' || keys.has(column.id),
        ]),
      ),
    }));
  }

  return (
    <DropdownMenuTrigger>
      <Button
        data-slot="data-table-view-options"
        intent="neutral"
        size="sm"
        variant="outline"
      >
        <Icon.Columns aria-hidden data-icon="inline-start" />
        {label ?? strings.columnsLabel}
      </Button>
      <DropdownMenu
        onSelectionChange={show}
        placement="bottom end"
        selectedKeys={visible}
        selectionMode="multiple"
        shouldCloseOnSelect={false}
      >
        {columns.map((column) => (
          <DropdownMenuItem id={column.id} key={column.id}>
            {columnLabel(column)}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}

// Each press steps ascending, descending, then unsorted; with Shift it adds
// the column to the order instead of replacing it.
function DataTableSortButton({ header }: DataTableHeadProps) {
  const { column } = header;
  const sorted = column.getIsSorted();
  const isEnd = column.columnDef.meta?.align === 'end';
  const order = column.getSortIndex();
  const isMulti = useDataTableContext().state.sorting.length > 1;
  return (
    <Button
      className={cn('gap-1.5', isEnd ? '-me-2.5' : '-ms-2.5')}
      data-slot="data-table-sort"
      intent="neutral"
      onPress={(event) =>
        column.toggleSorting(
          undefined,
          event.shiftKey && column.getCanMultiSort(),
        )
      }
      size="sm"
      targetSize={false}
      variant="ghost"
    >
      <FlexRender header={header} />
      {sorted === 'asc' ? (
        <Icon.ArrowUp aria-hidden className="size-3.5" />
      ) : sorted === 'desc' ? (
        <Icon.ArrowDown aria-hidden className="size-3.5" />
      ) : (
        <Icon.ArrowUpDown aria-hidden className="size-3.5 opacity-50" />
      )}
      {isMulti && order >= 0 ? (
        <span aria-hidden className="text-xs text-muted-foreground">
          {order + 1}
        </span>
      ) : null}
    </Button>
  );
}

function describe(
  table: DataTableInstance<RowData>,
  changed: Set<keyof Snapshot>,
  current: Snapshot,
  text: DataTableMessages,
) {
  const parts: string[] = [];
  if (changed.has('sorting')) parts.push(sortMessage(table, text));
  if (changed.has('results')) parts.push(text.results(current.results));
  if (changed.has('page')) {
    const { page, pageCount } = pageOf(table);
    parts.push(text.page(page, pageCount));
  }
  // A filter change that ends a selection of everything matching says so
  // after the new results.
  if (changed.has('selected')) {
    parts.push(
      current.selected === 0
        ? text.selectionCleared
        : text.selected(current.selected),
    );
  }
  return parts.join('. ');
}

function snapshotOf(table: DataTableInstance<RowData>) {
  const { pagination, sorting } = table.state;
  return {
    page: `${String(pagination.pageIndex)}/${String(table.getPageCount())}`,
    results: table.getRowCount(),
    selected: selectionSummary(table).selected,
    sorting: JSON.stringify(sorting),
  };
}

function sortMessage(
  table: DataTableInstance<RowData>,
  text: DataTableMessages,
) {
  const [first] = table.state.sorting;
  const column = first === undefined ? undefined : table.getColumn(first.id);
  if (first === undefined || column === undefined) return text.unsorted;
  return text.sorted(
    columnLabel(column),
    first.desc ? 'descending' : 'ascending',
  );
}
