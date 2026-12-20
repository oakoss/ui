import type {
  ColumnFiltersState,
  ColumnVisibilityState,
  PaginationState,
  RowSelectionState,
  SortingState,
  Updater,
} from '@tanstack/react-table';
import type { ReactNode } from 'react';

// `page` is 1-based and `sort` reads `amount,-createdAt` (minus for
// descending). Unset values are left out, so the query reads cleanly in a
// URL or a cache key.
export type DataTableMatch = {
  filters?: Record<string, unknown>;
  search?: string;
};

export type DataTableQuery = {
  page: number;
  pageSize: number;
  sort?: string;
} & DataTableMatch;

// Rows picked by id, or every row matching the filters and search they were
// picked under, except the ones unticked since.
export type DataTableSelection = AllMatching | PickedIds;

export type HeaderCell<T> = { header: T; rowSpan: number };

type AllMatching = {
  all: DataTableMatch;
  except: readonly string[];
  ids?: never;
};

type HeaderLike = { column: { id: string }; isPlaceholder: boolean };

type PickedIds = { all?: never; except?: never; ids: readonly string[] };

// The rows the filters and search match, apart from their order and page.
// Filters key by column in name order, so the same filters always compare
// and cache alike.
export function dataTableMatch(
  state: Pick<DataTableState, 'columnFilters' | 'globalFilter'>,
): DataTableMatch {
  const { columnFilters, globalFilter } = state;
  return {
    ...(columnFilters.length > 0 && {
      filters: Object.fromEntries(
        columnFilters
          .map(({ id, value }) => [id, value] as const)
          .toSorted(([a], [b]) => a.localeCompare(b)),
      ),
    }),
    ...(globalFilter.trim() !== '' && { search: globalFilter.trim() }),
  };
}

export function dataTableQuery(
  state: Pick<
    DataTableState,
    'columnFilters' | 'globalFilter' | 'pagination' | 'sorting'
  >,
): DataTableQuery {
  const { pagination, sorting } = state;
  const sort = sorting.map(({ desc, id }) => (desc ? `-${id}` : id)).join(',');
  return {
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    ...dataTableMatch(state),
    ...(sort !== '' && { sort }),
  };
}

// TanStack fills the rows above a column outside any group with placeholder
// headers. The column gets one cell instead, spanning down from the first of
// them to its own header, so no header cell is left empty.
export function headerCells<T extends HeaderLike>(
  rows: readonly (readonly T[])[],
): HeaderCell<T>[][] {
  return rows.map((row, index) =>
    row
      .map((header) => cellAt(rows, index, header))
      .filter((cell) => cell !== undefined),
  );
}

// The header's cell in this row, or none when a cell above already spans it.
function cellAt<T extends HeaderLike>(
  rows: readonly (readonly T[])[],
  index: number,
  header: T,
): HeaderCell<T> | undefined {
  const { id } = header.column;
  const above = rows[index - 1] ?? [];
  if (above.some((cell) => cell.column.id === id)) return undefined;
  if (!header.isPlaceholder) return { header, rowSpan: 1 };
  const ownRow = rows.findIndex(
    (cells, at) => at > index && cells.some((cell) => isOwn(cell, id)),
  );
  const own = rows[ownRow]?.find((cell) => isOwn(cell, id));
  return own ? { header: own, rowSpan: ownRow - index + 1 } : undefined;
}

function isOwn(header: HeaderLike, id: string) {
  return header.column.id === id && !header.isPlaceholder;
}

export const noSelection: DataTableSelection = { ids: [] };

export type DataTableSelectionSummary = {
  // Offer to select every matching row: the page is all ticked and more rows
  // match than the selected ones the filters show.
  canSelectAll: boolean;
  // Selected rows a filter hides. Always 0 on a server table, which can't
  // tell a filtered-out row from one on another page.
  hidden: number;
  isAllMatching: boolean;
  isEverything: boolean;
  matching: number;
  selected: number;
};

export type DataTableState = {
  columnFilters: ColumnFiltersState;
  columnVisibility: ColumnVisibilityState;
  globalFilter: string;
  pagination: PaginationState;
  selection: DataTableSelection;
  sorting: SortingState;
};

// A client table holds every row and counts its shown ones; a server table
// gives its total and holds only the page.
type SummaryInput = {
  isPageSelected: boolean;
  selection: DataTableSelection;
  // Ids of the selectable rows the filters show.
  shownIds: readonly string[];
} & (
  | { loadedIds: ReadonlySet<string>; rowCount?: never }
  | { loadedIds?: never; rowCount: number }
);

export function isAllMatching(
  selection: DataTableSelection,
): selection is AllMatching {
  return selection.all !== undefined;
}

// A new filter or search ends a selection of everything matching the old
// one; picked ids stay.
export function isSelectionCurrent(
  selection: DataTableSelection,
  match: DataTableMatch,
) {
  return !isAllMatching(selection) || isSameMatch(selection.all, match);
}

// A TanStack selection update as a change to the selection. Rows, Shift
// ranges and the page box pass a function; a value, as from
// resetRowSelection, replaces the selection.
export function nextSelection(
  selection: DataTableSelection,
  rowIds: readonly string[],
  updater: Updater<RowSelectionState>,
): DataTableSelection {
  if (typeof updater !== 'function') return { ids: picked(updater) };
  const after = updater(rowSelectionOf(selection, rowIds));
  if (!isAllMatching(selection)) return { ids: picked(after) };
  const except = new Set(selection.except);
  for (const id of rowIds) {
    if (after[id] === true) except.delete(id);
    else except.add(id);
  }
  return { all: selection.all, except: [...except] };
}

// TanStack's selection for the loaded rows. Every loaded row counts as
// matching: filtered-out rows never show, and a filter change ends the mode.
export function rowSelectionOf(
  selection: DataTableSelection,
  rowIds: readonly string[],
): RowSelectionState {
  const isPicked = selectionTest(selection);
  const ids = isAllMatching(selection)
    ? rowIds.filter((id) => isPicked(id))
    : selection.ids;
  return Object.fromEntries(ids.map((id) => [id, true]));
}

// The selection as text, the same whatever order its object keys came in.
export function selectionKey(selection: DataTableSelection) {
  return stableJson(selection);
}

// Whether a row is in the selection, for a row the caller knows matches
// when everything matching is selected.
export function selectionTest(
  selection: DataTableSelection,
): (id: string) => boolean {
  if (isAllMatching(selection)) {
    const except = new Set(selection.except);
    return (id) => !except.has(id);
  }
  const ids = new Set(selection.ids);
  return (id) => ids.has(id);
}

// One reading of the selection for every part, so counts can't disagree.
export function summarizeSelection(
  input: SummaryInput,
): DataTableSelectionSummary {
  const { isPageSelected, selection, shownIds } = input;
  // The one check for a server table: it passes no loaded rows.
  const loaded = input.loadedIds;
  const total = loaded === undefined ? input.rowCount : undefined;
  const matching = total ?? shownIds.length;
  const isAll = isAllMatching(selection);
  // A client table holds every row, so an id it lacks is a row that's gone.
  const picked = isAll
    ? []
    : selection.ids.filter((id) => loaded === undefined || loaded.has(id));
  const selected = isAll
    ? countAllMatching(selection, shownIds, total)
    : picked.length;
  const shown = new Set(shownIds);
  const hidden =
    loaded === undefined ? 0 : picked.filter((id) => !shown.has(id)).length;
  return {
    canSelectAll: !isAll && isPageSelected && matching > selected - hidden,
    hidden,
    isAllMatching: isAll,
    isEverything: isAll && selected === matching,
    matching,
    selected,
  };
}

function countAllMatching(
  selection: AllMatching,
  shownIds: readonly string[],
  rowCount: number | undefined,
) {
  if (rowCount !== undefined) {
    return Math.max(rowCount - new Set(selection.except).size, 0);
  }
  const isPicked = selectionTest(selection);
  return shownIds.filter((id) => isPicked(id)).length;
}

// A filter value restored from a URL can come back with its keys in another
// order, such as a range's min and max.
function isSameMatch(a: DataTableMatch, b: DataTableMatch) {
  return stableJson(a) === stableJson(b);
}

function picked(selection: RowSelectionState) {
  return Object.keys(selection).filter((id) => selection[id] === true);
}

function stableJson(value: unknown) {
  return JSON.stringify(value, (_key, part: unknown) =>
    part !== null && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).toSorted(([a], [b]) => a.localeCompare(b)),
        )
      : part,
  );
}

export const initialDataTableState: DataTableState = {
  columnFilters: [],
  columnVisibility: {},
  globalFilter: '',
  pagination: { pageIndex: 0, pageSize: 10 },
  selection: noSelection,
  sorting: [],
};

const resetsPage = new Set<keyof DataTableState>([
  'columnFilters',
  'globalFilter',
  'sorting',
]);

// A bare `true` renders an empty alert and `count && message` can pass a 0,
// so the type asks for a message.
export type DataTableError = Exclude<ReactNode, bigint | number | true>;

export type DataTableStatus =
  | {
      isError: false;
      kind: 'rows';
      // aria-rowcount and the first row's aria-rowindex, set while only part
      // of the result is on screen.
      range: { firstRowIndex: number; rowCount: number } | undefined;
    }
  | { isError: true; kind: 'rows' }
  | { kind: 'empty' }
  | { kind: 'failed' }
  | { kind: 'loading' }
  | { kind: 'noResults' };

type StatusInput = {
  error: DataTableError;
  headerRows: number;
  isFiltered: boolean;
  isLoading: boolean;
  pageIndex: number;
  pageSize: number;
  rows: number;
  total: number;
};

export function dataTableStatus({
  error,
  headerRows,
  isFiltered,
  isLoading,
  pageIndex,
  pageSize,
  rows,
  total,
}: StatusInput): DataTableStatus {
  if (isLoading) return { kind: 'loading' };
  const isError = hasError(error);
  if (rows === 0) {
    if (isError) return { kind: 'failed' };
    return { kind: isFiltered ? 'noResults' : 'empty' };
  }
  if (isError) return { isError: true, kind: 'rows' };
  return {
    isError: false,
    kind: 'rows',
    range:
      rows < total
        ? {
            firstRowIndex: headerRows + pageIndex * pageSize + 1,
            rowCount: total + headerRows,
          }
        : undefined,
  };
}

// A new order or filter shows its first page.
export function firstPageAfter(
  state: DataTableState,
  key: keyof DataTableState,
): PaginationState | undefined {
  return resetsPage.has(key) && state.pagination.pageIndex !== 0
    ? { ...state.pagination, pageIndex: 0 }
    : undefined;
}

// `isError && message` passes false when nothing failed.
export function hasError(error: DataTableError) {
  return (
    error !== undefined && error !== null && error !== false && error !== ''
  );
}

// A selection of everything matching ends once the filters or search no
// longer match what it was made under.
export function isSelectionStale(state: DataTableState) {
  return !isSelectionCurrent(state.selection, dataTableMatch(state));
}

export function nextDataTableState<K extends keyof DataTableState>(
  state: DataTableState,
  key: K,
  updater: Updater<DataTableState[K]>,
): DataTableState {
  const value = typeof updater === 'function' ? updater(state[key]) : updater;
  const next = { ...state, [key]: value };
  const pagination = firstPageAfter(state, key);
  return pagination ? { ...next, pagination } : next;
}

export function withControlled(
  own: DataTableState,
  controlled: Partial<DataTableState> = {},
): DataTableState {
  return {
    columnFilters: controlled.columnFilters ?? own.columnFilters,
    columnVisibility: controlled.columnVisibility ?? own.columnVisibility,
    globalFilter: controlled.globalFilter ?? own.globalFilter,
    pagination: controlled.pagination ?? own.pagination,
    selection: controlled.selection ?? own.selection,
    sorting: controlled.sorting ?? own.sorting,
  };
}
