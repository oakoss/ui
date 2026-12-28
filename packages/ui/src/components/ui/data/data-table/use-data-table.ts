import {
  type CellData,
  type Column,
  type ColumnDef,
  columnFacetingFeature,
  columnFilteringFeature,
  type ColumnFiltersState,
  columnVisibilityFeature,
  type ColumnVisibilityState,
  constructFilterFn,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrHas,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_includesString,
  filterFn_inDateRange,
  filterFn_inNumberRange,
  functionalUpdate,
  globalFilteringFeature,
  metaHelper,
  type PaginationState,
  type ReactTable,
  type Row,
  type RowData,
  rowPaginationFeature,
  rowSelectionFeature,
  type RowSelectionState,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  type SortingState,
  tableFeatures,
  type Updater,
  useTable,
} from '@tanstack/react-table';
import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { tidySpaces } from '#/lib/collection';
import { defined } from '#/lib/cx';

import {
  dataTableMatch,
  type DataTableSelection,
  type DataTableSelectionSummary,
  type DataTableState,
  firstPageAfter,
  initialDataTableState,
  isAllMatching,
  isSelectionStale,
  nextSelection,
  noSelection,
  rowSelectionOf,
  selectionKey,
  selectionTest,
  summarizeSelection,
  withControlled,
} from './data-table-core';

export type DataTableColumnMeta = {
  align?: 'center' | 'end' | 'start';
  className?: string;
  isRowHeader?: boolean;
  label?: string;
  // The values a faceted filter offers, in order. A column with options
  // keeps rows whose value equals a picked one, unless it names its own
  // filterFn, which receives the picked values as strings.
  options?: readonly DataTableOption[];
};

// The selection lives beside TanStack's state, which holds only the loaded
// rows' part of it.
export type DataTableMeta = {
  onSelectionChange: (updater: Updater<DataTableSelection>) => void;
  selection: DataTableSelection;
};

export type DataTableOption = {
  icon?: ReactNode;
  label: string;
  value: string;
};

// useTable merges options over the last render's, so an omitted one stays;
// typed `object` since TanStack's types reject this explicit undefined.
const clearedOptions: object = { getRowId: undefined, rowCount: undefined };

// Options are strings, so values compare as strings, and a missing value
// matches none. A single value, as a URL might restore, counts as one pick,
// and stays set when another filter changes.
const filterFn_inOptions = constructFilterFn({
  ...filterFn_arrHas,
  autoRemove: (value: unknown) =>
    value === '' || optionValues(value).length === 0,
  resolveDataValue: valueText,
  resolveFilterValue: optionValues,
});

// The search drops extra spaces, so the text it's compared with does too.
const filterFn_includesTidy = constructFilterFn({
  ...filterFn_includesString,
  resolveDataValue: (value: unknown) =>
    value === undefined || value === null ? undefined : tidyText(value),
  resolveFilterValue: tidyText,
});

export const dataTableFeatures = tableFeatures({
  columnFacetingFeature,
  columnFilteringFeature,
  columnMeta: metaHelper<DataTableColumnMeta>(),
  columnVisibilityFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filteredRowModel: createFilteredRowModel(),
  // The functions TanStack picks for a column's value type, and inOptions
  // for a column with options.
  filterFns: {
    arrIncludes: filterFn_arrIncludes,
    equals: filterFn_equals,
    includesString: filterFn_includesTidy,
    inDateRange: filterFn_inDateRange,
    inNumberRange: filterFn_inNumberRange,
    inOptions: filterFn_inOptions,
  },
  globalFilteringFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
  tableMeta: metaHelper<DataTableMeta>(),
});

// A table's row type can't widen to a general one, so the context holds it
// as unknown and parts read it back through a guard.
export const DataTableContext = createContext<unknown>(null);

export type DataTableChangeHandlers = {
  [K in keyof DataTableState as `on${Capitalize<K>}Change`]?: (
    value: DataTableState[K],
  ) => void;
};

export type DataTableColumn<
  TData extends RowData,
  TValue extends CellData = CellData,
> = ColumnDef<DataTableFeatures, TData, TValue>;

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableInstance<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData
>;

export type UseDataTableOptions<TData extends RowData> = {
  columns: DataTableColumn<TData>[];
  data: TData[];
} & ModeOptions &
  SelectionOptions<TData> &
  SliceOptions;

// Server pages need the total to page through, so the type asks for it.
type ModeOptions =
  | { mode: 'server'; rowCount: number }
  | { mode?: 'client'; rowCount?: never };

// Selection is kept by row id, and index ids point at other rows once the
// data sorts, filters or pages, so selecting needs the data's own ids.
type SelectionOptions<TData extends RowData> =
  | {
      enableRowSelection:
        | ((row: Row<DataTableFeatures, TData>) => boolean)
        | boolean;
      getRowId: (row: TData, index: number) => string;
    }
  | {
      enableRowSelection?: false;
      getRowId?: (row: TData, index: number) => string;
    };

type SliceOptions = {
  defaultState?: Partial<DataTableState>;
  state?: Partial<DataTableState>;
} & DataTableChangeHandlers;

// Counts clears, so a search drops text still waiting to apply even when the
// applied search was already empty and clearing changed nothing.
export const DataTableClearsContext = createContext<{
  clears: number;
  onClear: () => void;
} | null>(null);

export function columnLabel(
  column: Column<DataTableFeatures, RowData>,
): string {
  const { header, meta } = column.columnDef;
  return meta?.label ?? (typeof header === 'string' ? header : column.id);
}

export function defaultPageLabel(page: number, pageCount: number) {
  return `Page ${String(page)} of ${String(pageCount)}`;
}

// The control that cleared the filters goes away with them, so focus moves
// to the table's search field rather than dropping to the page.
export function focusSearch(from: Element) {
  from
    .closest('[data-slot=data-table]')
    ?.querySelector<HTMLElement>(':scope [data-slot=search-field] input')
    ?.focus();
}

export function optionValues(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  return (Array.isArray(value) ? value : [value]).map(
    (part) => valueText(part) ?? '',
  );
}

// The page to show and the page count, each at least 1. A server table can
// sit past its total while a failed or shrunk page loads.
export function pageOf(table: DataTableInstance<RowData>) {
  const pageCount = Math.max(table.getPageCount(), 1);
  const page = Math.min(table.state.pagination.pageIndex + 1, pageCount);
  return { page, pageCount };
}

// The selected rows a client table holds, for an action to act on. A server
// table's action sends the selection instead.
export function selectedRows<TData extends RowData>(
  table: DataTableInstance<TData>,
): TData[] {
  const selection = selectionOf(table);
  if (isAllMatching(selection)) {
    const isSelected = selectionTest(selection);
    return selectableRows(table)
      .filter((row) => isSelected(row.id))
      .map((row) => row.original);
  }
  // Picked rows come back in the order they were picked.
  const { rowsById } = table.getCoreRowModel();
  return selection.ids.flatMap((id) => {
    const row = rowsById[id];
    return row ? [row.original] : [];
  });
}

export function selectionSummary<TData extends RowData>(
  table: DataTableInstance<TData>,
): DataTableSelectionSummary {
  const isOff = table.options.enableRowSelection === false;
  const loaded = Object.keys(table.getCoreRowModel().rowsById);
  return summarizeSelection({
    isPageSelected: table.getIsAllPageRowsSelected(),
    selection: isOff ? noSelection : selectionOf(table),
    shownIds: selectableRows(table).map((row) => row.id),
    ...(table.options.manualFiltering === true
      ? { rowCount: table.getRowCount() }
      : { loadedIds: new Set(loaded) }),
  });
}

export function useClearFilters() {
  const table = useDataTableContext();
  const { onClear } = useDataTableClears();
  return (from: Element) => {
    table.resetColumnFilters(true);
    table.setGlobalFilter('');
    onClear();
    focusSearch(from);
  };
}

export function useDataTable<TData extends RowData>(
  options: UseDataTableOptions<TData>,
): DataTableInstance<TData> {
  const { data, getRowId } = options;
  const rowIds = useMemo(
    () => data.map((row, index) => getRowId?.(row, index) ?? String(index)),
    [data, getRowId],
  );
  const { handlers, state } = useDataTableState(options, rowIds);
  const isServer = options.mode === 'server';
  const columns = useMemo(
    () => options.columns.map((column) => withOptionsFilter(column)),
    [options.columns],
  );
  const { onSelectionChange, ...tableHandlers } = handlers;
  const { selection, ...tableState } = state;
  const table = useTable({
    ...clearedOptions,
    ...tableHandlers,
    autoResetPageIndex: false,
    columns,
    data,
    enableRowSelection: options.enableRowSelection ?? false,
    features: dataTableFeatures,
    globalFilterFn: 'includesString',
    ...defined({
      getRowId,
      rowCount: options.mode === 'server' ? options.rowCount : undefined,
    }),
    manualFiltering: isServer,
    manualPagination: isServer,
    manualSorting: isServer,
    meta: { onSelectionChange, selection },
    sortDescFirst: false,
    state: { ...tableState, rowSelection: rowSelectionOf(selection, rowIds) },
  });
  usePageInRange(table, isServer);
  return table;
}

export function useDataTableClears() {
  const clears = use(DataTableClearsContext);
  if (clears === null) {
    throw new Error('Data table parts render inside a DataTable.');
  }
  return clears;
}

export function useDataTableContext(): DataTableInstance<RowData> {
  const table = use(DataTableContext);
  if (!isDataTable(table)) {
    throw new Error('Data table parts render inside a DataTable.');
  }
  return table;
}

export function useDataTableSelection() {
  const table = useDataTableContext();
  const { onSelectionChange } = metaOf(table);
  return {
    ...selectionSummary(table),
    clear: () => onSelectionChange(noSelection),
    selectAllMatching: () =>
      onSelectionChange({ all: dataTableMatch(table.state), except: [] }),
    selection: selectionOf(table),
  };
}

export function valueText(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }
  return JSON.stringify(value);
}

// A function, not an annotated local: TypeScript narrows a local to its
// initializer, so lint would call the undefined check unnecessary, though an
// app without exactOptionalPropertyTypes can set a group's columns to it.
function groupColumns<T extends { columns?: unknown }>(
  column: T,
): T['columns'] | undefined {
  return column.columns;
}

function isDataTable(value: unknown): value is DataTableInstance<RowData> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'state' in value &&
    typeof value.state === 'object' &&
    value.state !== null &&
    'pagination' in value.state &&
    'rowSelection' in value.state
  );
}

function metaOf<TData extends RowData>(table: DataTableInstance<TData>) {
  const { meta } = table.options;
  if (meta === undefined) {
    throw new Error('Data table parts need a table from useDataTable.');
  }
  return meta;
}

function selectableRows<TData extends RowData>(
  table: DataTableInstance<TData>,
) {
  return table.getFilteredRowModel().rows.filter((row) => row.getCanSelect());
}

function selectionOf<TData extends RowData>(
  table: DataTableInstance<TData>,
): DataTableSelection {
  return metaOf(table).selection;
}

function tidyText(value: unknown) {
  return tidySpaces(String(value)).toLowerCase();
}

// Each slice is the consumer's when they pass it in `state`, and the hook's
// own otherwise; either way their change handler hears the new value.
// `rowIds` are the loaded rows', which TanStack's selection covers.
function useDataTableState(options: SliceOptions, rowIds: readonly string[]) {
  const [own, setOwn] = useState<DataTableState>(() => ({
    ...initialDataTableState,
    ...options.defaultState,
  }));
  const controlled = withControlled(own, options.state);
  // Filters the app changed itself end a stale selection too: hidden at once,
  // then ended through onSelectionChange, so once applied, restoring the
  // filters can't bring it back.
  const isStale = isSelectionStale(controlled);
  const state = isStale
    ? { ...controlled, selection: noSelection }
    : controlled;
  const update = useUpdate(
    state,
    setOwn,
    options,
    isStale ? controlled.selection : null,
  );
  const handlers = {
    onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) =>
      update('columnFilters', updater, options.onColumnFiltersChange),
    onColumnVisibilityChange: (updater: Updater<ColumnVisibilityState>) =>
      update('columnVisibility', updater, options.onColumnVisibilityChange),
    // TanStack's reset clears it to undefined; an empty string means the same.
    onGlobalFilterChange: (updater: Updater<string | undefined>) =>
      update(
        'globalFilter',
        (previous) => functionalUpdate(updater, previous) ?? '',
        options.onGlobalFilterChange,
      ),
    onPaginationChange: (updater: Updater<PaginationState>) =>
      update('pagination', updater, options.onPaginationChange),
    onRowSelectionChange: (updater: Updater<RowSelectionState>) =>
      update(
        'selection',
        (previous) => nextSelection(previous, rowIds, updater),
        options.onSelectionChange,
      ),
    onSelectionChange: (updater: Updater<DataTableState['selection']>) =>
      update('selection', updater, options.onSelectionChange),
    onSortingChange: (updater: Updater<SortingState>) =>
      update('sorting', updater, options.onSortingChange),
  };
  return { handlers, state };
}

// Rows removed from under the last page leave the client table past its end,
// so it steps back to the last page that has rows. No rows at all is a load,
// a failure or an empty filter, which keeps the page. A negative page is
// never valid.
function usePageInRange<TData extends RowData>(
  table: DataTableInstance<TData>,
  isServer: boolean,
) {
  // Builds on the latest page, which a linked row may have moved this commit.
  const clampPage = useEffectEvent((last: number) => {
    table.setPageIndex((index) => Math.min(Math.max(index, 0), last));
  });
  const { pageIndex } = table.state.pagination;
  const pageCount = table.getPageCount();
  useEffect(() => {
    if (pageIndex < 0) clampPage(Infinity);
    else if (!isServer && pageCount > 0 && pageIndex >= pageCount)
      clampPage(pageCount - 1);
  }, [isServer, pageCount, pageIndex]);
}

// Several changes in one event each build on the one before, not on the last
// render. The ref syncs in a layout effect, ahead of the parts' effects.
// TanStack's own page reset waits a tick and fires on every data change too,
// so the table turns it off and resets here. A `stale` selection the app's
// own filters ended is ended once, after render; `ended` remembers it by
// value, so an app applying the end late or rebuilding the selection each
// render doesn't hear it again. The effect runs every commit, so a current
// selection clears `ended` even after a render that was current too.
function useUpdate(
  state: DataTableState,
  setOwn: (update: (own: DataTableState) => DataTableState) => void,
  {
    onPaginationChange,
    onSelectionChange,
  }: Pick<DataTableChangeHandlers, 'onPaginationChange' | 'onSelectionChange'>,
  stale: DataTableSelection | null,
) {
  const latest = useRef(state);
  const ended = useRef<string>(null);
  useLayoutEffect(() => {
    latest.current = state;
  });
  const staleKey = stale === null ? null : selectionKey(stale);
  useEffect(() => {
    if (staleKey === null) ended.current = null;
    else if (staleKey !== ended.current) {
      ended.current = staleKey;
      apply('selection', noSelection, onSelectionChange);
    }
  });

  function apply<K extends keyof DataTableState>(
    key: K,
    value: DataTableState[K],
    onChange: ((value: DataTableState[K]) => void) | undefined,
  ) {
    latest.current = { ...latest.current, [key]: value };
    setOwn((own) => ({ ...own, [key]: value }));
    onChange?.(value);
  }

  // The resets read the state after `onChange`, which may have changed the
  // pagination or selection itself.
  return function update<K extends keyof DataTableState>(
    key: K,
    updater: Updater<DataTableState[K]>,
    onChange: ((value: DataTableState[K]) => void) | undefined,
  ) {
    apply(key, functionalUpdate(updater, latest.current[key]), onChange);
    const pagination = firstPageAfter(latest.current, key);
    if (pagination) apply('pagination', pagination, onPaginationChange);
    if (!isSelectionStale(latest.current)) return;
    ended.current = selectionKey(latest.current.selection);
    apply('selection', noSelection, onSelectionChange);
  };
}

// TanStack picks a text filter for text values, which would match "paid"
// inside "unpaid"; a faceted filter's values match exactly.
function withOptionsFilter<TData extends RowData>(
  column: DataTableColumn<TData>,
): DataTableColumn<TData> {
  if ('columns' in column) {
    const columns = groupColumns(column);
    if (columns !== undefined) {
      return {
        ...column,
        columns: columns.map((child) => withOptionsFilter(child)),
      };
    }
  }
  return column.meta?.options === undefined || column.filterFn !== undefined
    ? column
    : { ...column, filterFn: 'inOptions' };
}
