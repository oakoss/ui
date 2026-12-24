import {
  type Cell,
  FlexRender,
  type Row,
  type RowData,
} from '@tanstack/react-table';
import { type ReactNode, useMemo, useRef } from 'react';
import { Link, type LinkProps, useLocale } from 'react-aria-components';

import { useStrings } from '#/components/strings-provider';
import {
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '#/components/ui/data/table';
import { Skeleton } from '#/components/ui/feedback/skeleton';
import { Button } from '#/components/ui/inputs/button';
import { Checkbox } from '#/components/ui/inputs/checkbox';
import { cn, defined } from '#/lib/cx';

import type { DataTableError, DataTableStatus } from './data-table-core';

import {
  type DataTableColumn,
  type DataTableFeatures,
  useClearFilters,
  useDataTableContext,
} from './use-data-table';

type ColumnOptions = { header: string; id?: string };

type DataRow<TData extends RowData> = Row<DataTableFeatures, TData>;

// Above a stretched row link, so they keep their own clicks.
const raised = 'relative z-1';

export type DataTableBodyLabels = {
  clearFiltersLabel?: string | undefined;
  emptyLabel?: ReactNode;
  loadingLabel?: string | undefined;
  noResultsLabel?: ReactNode;
};

export type DataTableStrings = {
  actionsLabel: string;
  clearFiltersLabel: string;
  columnsLabel: string;
  emptyLabel: ReactNode;
  loadingLabel: string;
  noResultsLabel: ReactNode;
  results: (count: number) => string;
  retryFailedLabel: string;
  selected: (count: number) => string;
  selectionCleared: string;
  selectPageLabel: string;
  selectRowLabel: string;
  sorted: (column: string, direction: 'ascending' | 'descending') => string;
  unsorted: string;
};

export const dataTableStrings: DataTableStrings = {
  actionsLabel: 'Actions',
  clearFiltersLabel: 'Clear filters',
  columnsLabel: 'Columns',
  emptyLabel: 'No data.',
  loadingLabel: 'Loading',
  noResultsLabel: 'No results.',
  results: (count) =>
    `${count.toLocaleString('en-US')} ${count === 1 ? 'result' : 'results'}`,
  retryFailedLabel: 'Retry failed',
  selected: (count) =>
    `${count.toLocaleString('en-US')} ${count === 1 ? 'row' : 'rows'} selected`,
  selectionCleared: 'Selection cleared',
  selectPageLabel: 'Select all on this page',
  selectRowLabel: 'Select row',
  sorted: (column, direction) => `Sorted by ${column}, ${direction}`,
  unsorted: 'Sorting cleared',
};

declare global {
  interface OakossUiStrings {
    dataTable: DataTableStrings;
  }
}

type DataTableBodyProps = {
  error: DataTableError;
  isRefetching: boolean;
  linkedRowId: string | undefined;
  status: DataTableStatus;
} & DataTableBodyLabels;

export function actionsColumn<TData extends RowData>({
  cell,
  label,
}: {
  cell: (row: DataRow<TData>) => ReactNode;
  label?: string;
}): DataTableColumn<TData> {
  return {
    cell: ({ row }) => <div className={cn(raised)}>{cell(row)}</div>,
    enableHiding: false,
    enableSorting: false,
    header: () => <ActionsHeader label={label} />,
    id: 'actions',
    meta: { align: 'end', label: label ?? dataTableStrings.actionsLabel },
  };
}

export function currencyColumn<TData extends RowData>(
  accessorKey: keyof TData & string,
  { currency, ...options }: { currency: string } & ColumnOptions,
): DataTableColumn<TData> {
  return numberColumn(accessorKey, {
    ...options,
    format: { currency, style: 'currency' },
  });
}

// A failed refetch keeps the rows it had, under the error.
export function DataTableBody({
  clearFiltersLabel,
  emptyLabel,
  error,
  isRefetching,
  linkedRowId,
  loadingLabel,
  noResultsLabel,
  status,
}: DataTableBodyProps) {
  const table = useDataTableContext();
  const columns = table.getVisibleLeafColumns().length;
  if (status.kind === 'loading') {
    return <LoadingRows columns={columns} label={loadingLabel} />;
  }
  if (status.kind !== 'rows') {
    return (
      <MessageRow columns={columns}>
        {status.kind === 'failed' ? (
          <div role="alert">{error}</div>
        ) : status.kind === 'noResults' ? (
          <NoResults clearLabel={clearFiltersLabel} label={noResultsLabel} />
        ) : (
          <BodyText label={emptyLabel} name="emptyLabel" />
        )}
      </MessageRow>
    );
  }
  const firstRowIndex = status.isError
    ? undefined
    : status.range?.firstRowIndex;
  return (
    <TableBody
      className={cn(isRefetching && 'opacity-60')}
      data-slot="data-table-body"
    >
      {status.isError ? <ErrorRow columns={columns} error={error} /> : null}
      {table.getRowModel().rows.map((row, index) => (
        <DataTableRow
          isLinked={row.id === linkedRowId}
          key={row.id}
          row={row}
          rowIndex={
            firstRowIndex === undefined ? undefined : firstRowIndex + index
          }
        />
      ))}
    </TableBody>
  );
}

export function dateColumn<TData extends RowData>(
  accessorKey: keyof TData & string,
  {
    format = { dateStyle: 'medium' },
    ...options
  }: { format?: Intl.DateTimeFormatOptions } & ColumnOptions,
): DataTableColumn<TData> {
  return {
    ...options,
    accessorKey,
    cell: ({ getValue }) => (
      <FormattedDate format={format} value={getValue()} />
    ),
    sortFn: sortBy<TData>(toDate),
  };
}

// A link in the row's heading cell that stretches over the whole row, so the
// row opens on a click anywhere while keeping one link per row for keyboard
// and screen reader users.
export function linkColumn<TData extends RowData>(
  accessorKey: keyof TData & string,
  {
    href,
    ...options
  }: { href: (row: DataRow<TData>) => LinkProps['href'] } & ColumnOptions,
): DataTableColumn<TData> {
  return {
    ...options,
    accessorKey,
    cell: ({ getValue, row }) => (
      <Link
        {...defined({ href: href(row) })}
        className="font-medium underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:after:outline-(length:--ring-width) focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring focus-visible:after:outline-solid"
      >
        {asText(getValue())}
      </Link>
    ),
    meta: { isRowHeader: true },
  };
}

export function numberColumn<TData extends RowData>(
  accessorKey: keyof TData & string,
  { format, ...options }: { format?: Intl.NumberFormatOptions } & ColumnOptions,
): DataTableColumn<TData> {
  return {
    ...options,
    accessorKey,
    cell: ({ getValue }) => (
      <FormattedNumber format={format} value={getValue()} />
    ),
    meta: { align: 'end' },
    sortFn: sortBy<TData>(toNumber),
  };
}

// Selects the rows on the current page; Shift selects the range from the
// last row pressed. Selection reads the table's state rather than the row,
// so a memoized cell can't show a stale box.
export function selectionColumn<TData extends RowData>({
  label,
  rowLabel,
}: {
  label?: string;
  rowLabel?: (row: DataRow<TData>) => string;
} = {}): DataTableColumn<TData> {
  return {
    cell: ({ row }) => <RowCheckbox label={rowLabel?.(row)} row={row} />,
    enableHiding: false,
    enableSorting: false,
    header: () => <PageCheckbox label={label} />,
    id: 'select',
    meta: {
      className: 'w-0',
      label: label ?? dataTableStrings.selectPageLabel,
    },
  };
}

// A column is set up outside React, so its default text is read as it renders.
function ActionsHeader({ label }: { label: string | undefined }) {
  const strings = useStrings('dataTable', dataTableStrings);
  return <span className="sr-only">{label ?? strings.actionsLabel}</span>;
}

function asText(value: unknown) {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '';
}

// Null shows nothing, so only undefined takes the default.
function BodyText({
  label,
  name,
}: {
  label: ReactNode;
  name: 'emptyLabel' | 'noResultsLabel';
}) {
  const strings = useStrings('dataTable', dataTableStrings);
  return label === undefined ? strings[name] : label;
}

function DataTableCell({
  cell,
  isLinked,
}: {
  cell: Cell<DataTableFeatures, RowData>;
  isLinked: boolean;
}) {
  const meta = cell.column.columnDef.meta;
  const content = <FlexRender cell={cell} />;
  if (meta?.isRowHeader === true) {
    return (
      <TableHead
        align={meta.align}
        className={cn(meta.className)}
        scope="row"
        tabIndex={isLinked ? -1 : undefined}
      >
        {content}
      </TableHead>
    );
  }
  return (
    <TableCell align={meta?.align} className={cn(meta?.className)}>
      {content}
    </TableCell>
  );
}

function DataTableRow({
  isLinked,
  row,
  rowIndex,
}: {
  isLinked: boolean;
  row: Row<DataTableFeatures, RowData>;
  rowIndex: number | undefined;
}) {
  const { rowSelection } = useDataTableContext().state;
  // Relative so a stretched row link covers the row.
  return (
    <TableRow
      aria-current={isLinked ? 'true' : undefined}
      aria-rowindex={rowIndex}
      aria-selected={
        row.getCanSelect() ? rowSelection[row.id] === true : undefined
      }
      className="relative"
      data-slot="data-table-row"
    >
      {row.getVisibleCells().map((cell) => (
        <DataTableCell cell={cell} isLinked={isLinked} key={cell.id} />
      ))}
    </TableRow>
  );
}

function ErrorRow({ columns, error }: { columns: number; error: ReactNode }) {
  return (
    <TableRow data-slot="data-table-error">
      <TableCell
        className="bg-destructive-subtle text-destructive-text"
        colSpan={Math.max(columns, 1)}
      >
        <div role="alert">{error}</div>
      </TableCell>
    </TableRow>
  );
}

function FormattedDate({
  format,
  value,
}: {
  format: Intl.DateTimeFormatOptions;
  value: unknown;
}) {
  const { locale } = useLocale();
  // A bare day parses as UTC midnight, so it formats in UTC to keep its day.
  const isDay = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value);
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat(
        locale,
        isDay ? { ...format, timeZone: 'UTC' } : format,
      ),
    [format, isDay, locale],
  );
  const date = toDate(value);
  if (date === undefined) return null;
  return (
    <time dateTime={isDay ? value : date.toISOString()}>
      {formatter.format(date)}
    </time>
  );
}

function FormattedNumber({
  format,
  value,
}: {
  format: Intl.NumberFormatOptions | undefined;
  value: unknown;
}) {
  const { locale } = useLocale();
  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, format),
    [format, locale],
  );
  const number = toNumber(value);
  return number === undefined ? null : formatter.format(number);
}

// The skeleton rows are hidden from assistive tech, so a visually hidden row
// says what they stand for.
function LoadingRows({
  columns,
  label,
}: {
  columns: number;
  label: string | undefined;
}) {
  const strings = useStrings('dataTable', dataTableStrings);
  const { pageSize } = useDataTableContext().state.pagination;
  const keys = Array.from({ length: Math.min(pageSize, 10) }, (_, row) =>
    String(row),
  );
  return (
    <TableBody data-slot="data-table-body">
      <TableRow className="sr-only">
        <TableCell colSpan={Math.max(columns, 1)}>
          {label ?? strings.loadingLabel}
        </TableCell>
      </TableRow>
      {keys.map((key) => (
        <TableRow aria-hidden key={key}>
          {Array.from({ length: columns }, (_, column) => (
            <TableCell key={`${key}-${String(column)}`}>
              <Skeleton className="h-4 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}

function MessageRow({
  children,
  columns,
}: {
  children: ReactNode;
  columns: number;
}) {
  return (
    <TableBody data-slot="data-table-body">
      <TableRow>
        <TableCell
          className="h-24 text-center text-muted-foreground"
          colSpan={Math.max(columns, 1)}
        >
          {children}
        </TableCell>
      </TableRow>
    </TableBody>
  );
}

function NoResults({
  clearLabel,
  label,
}: {
  clearLabel: string | undefined;
  label: ReactNode;
}) {
  const strings = useStrings('dataTable', dataTableStrings);
  const clearFilters = useClearFilters();
  return (
    <div className="flex flex-col items-center gap-2">
      <BodyText label={label} name="noResultsLabel" />
      <Button
        intent="neutral"
        onPress={(event) => clearFilters(event.target)}
        size="sm"
        variant="outline"
      >
        {clearLabel ?? strings.clearFiltersLabel}
      </Button>
    </div>
  );
}

function PageCheckbox({ label }: { label: string | undefined }) {
  const table = useDataTableContext();
  const strings = useStrings('dataTable', dataTableStrings);
  const { rowSelection } = table.state;
  const rows = table.getRowModel().rows.filter((row) => row.getCanSelect());
  const selected = rows.filter((row) => rowSelection[row.id] === true).length;
  return (
    <Checkbox
      aria-label={label ?? strings.selectPageLabel}
      className={cn(raised)}
      isDisabled={rows.length === 0}
      isIndeterminate={selected > 0 && selected < rows.length}
      isSelected={rows.length > 0 && selected === rows.length}
      onChange={(isSelected) => table.toggleAllPageRowsSelected(isSelected)}
      targetSize={false}
    />
  );
}

function RowCheckbox<TData extends RowData>({
  label,
  row,
}: {
  label: string | undefined;
  row: DataRow<TData>;
}) {
  const table = useDataTableContext();
  const strings = useStrings('dataTable', dataTableStrings);
  const shiftRef = useRef(false);
  return (
    <Checkbox
      aria-label={label ?? strings.selectRowLabel}
      className={cn(raised)}
      isDisabled={!row.getCanSelect()}
      isSelected={
        row.getCanSelect() && table.state.rowSelection[row.id] === true
      }
      onChange={(checked) =>
        row.getToggleSelectedHandler()({
          shiftKey: shiftRef.current,
          target: { checked },
        })
      }
      onKeyDown={(event) => {
        shiftRef.current = event.shiftKey;
      }}
      // React Aria's press handling stops pointerdown from bubbling.
      onPointerDownCapture={(event) => {
        shiftRef.current = event.shiftKey;
      }}
      targetSize={false}
    />
  );
}

// Sorts by the value a preset shows rather than the raw one, so numbers
// that arrive as strings and dates with different offsets order correctly.
// Values it can't read sort lowest.
function sortBy<TData extends RowData>(read: (value: unknown) => unknown) {
  return (a: DataRow<TData>, b: DataRow<TData>, id: string) => {
    const x = Number(read(a.getValue(id)) ?? -Infinity);
    const y = Number(read(b.getValue(id)) ?? -Infinity);
    return x === y ? 0 : x < y ? -1 : 1;
  };
}

function toDate(value: unknown) {
  const date =
    typeof value === 'number' ||
    typeof value === 'string' ||
    value instanceof Date
      ? new Date(value)
      : undefined;
  return date === undefined || Number.isNaN(date.getTime()) ? undefined : date;
}

// Decimal columns often arrive as strings, such as "12.50".
function toNumber(value: unknown) {
  const number =
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number)
    ? number
    : undefined;
}
