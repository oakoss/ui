import { describe, expect, test } from 'vitest';

import {
  type DataTableError,
  dataTableMatch,
  dataTableQuery,
  type DataTableSelection,
  type DataTableState,
  dataTableStatus,
  firstPageAfter,
  hasError,
  headerCells,
  initialDataTableState,
  isSelectionCurrent,
  isSelectionStale,
  nextSelection,
  noSelection,
  rowSelectionOf,
  selectionKey,
  selectionTest,
  summarizeSelection,
  withControlled,
} from './data-table-core';

function cells(rows: ReturnType<typeof head>[][]) {
  return headerCells(rows).map((row) =>
    row.map(({ header, rowSpan }) => `${header.id}:${String(rowSpan)}`),
  );
}

function head(id: string, isPlaceholder = false) {
  return {
    column: { id },
    id: `${id}${isPlaceholder ? '-p' : ''}`,
    isPlaceholder,
  };
}

const base = {
  columnFilters: [],
  globalFilter: '',
  pagination: { pageIndex: 0, pageSize: 10 },
  sorting: [],
};

const rows = ['a', 'b', 'c'];

const allPaid: DataTableSelection = {
  all: { filters: { status: ['paid'] } },
  except: ['b'],
};

const onPage3: DataTableState = {
  ...initialDataTableState,
  pagination: { pageIndex: 2, pageSize: 10 },
};

// Page 2 of 25 rows, ten a page, under one header row.
const page2 = {
  error: undefined,
  headerRows: 1,
  isFiltered: false,
  isLoading: false,
  pageIndex: 1,
  pageSize: 10,
  rows: 10,
  total: 25,
};

describe('headerCells', () => {
  test('a column outside every group spans the group rows', () => {
    expect(
      cells([
        [head('select', true), head('details'), head('amount', true)],
        [head('select'), head('status'), head('email'), head('amount')],
      ]),
    ).toEqual([
      ['select:2', 'details:1', 'amount:2'],
      ['status:1', 'email:1'],
    ]);
  });

  test('a column two levels below a group spans all three rows', () => {
    expect(
      cells([
        [head('id', true), head('outer')],
        [head('id', true), head('inner')],
        [head('id'), head('status')],
      ]),
    ).toEqual([['id:3', 'outer:1'], ['inner:1'], ['status:1']]);
  });

  test('a group nested beside a deeper one spans down to its own row', () => {
    expect(
      cells([
        [head('outer'), head('side', true)],
        [head('inner'), head('side')],
        [head('status'), head('email')],
      ]),
    ).toEqual([['outer:1', 'side:2'], ['inner:1'], ['status:1', 'email:1']]);
  });

  test('a column beside a nested group spans from its own row down', () => {
    expect(
      cells([
        [head('outer'), head('d', true)],
        [head('inner'), head('c', true), head('d', true)],
        [head('a'), head('b'), head('c'), head('d')],
      ]),
    ).toEqual([
      ['outer:1', 'd:3'],
      ['inner:1', 'c:2'],
      ['a:1', 'b:1'],
    ]);
  });

  test('a header without groups is one row of cells', () => {
    expect(cells([[head('status'), head('email')]])).toEqual([
      ['status:1', 'email:1'],
    ]);
  });
});

describe('dataTableQuery', () => {
  test('an untouched table asks for its first page only', () => {
    expect(dataTableQuery(base)).toEqual({ page: 1, pageSize: 10 });
  });

  test('pages count from 1', () => {
    const pagination = { pageIndex: 2, pageSize: 25 };
    expect(dataTableQuery({ ...base, pagination })).toMatchObject({
      page: 3,
      pageSize: 25,
    });
  });

  test('sort lists columns in order, descending ones marked with a minus', () => {
    const sorting = [
      { desc: false, id: 'status' },
      { desc: true, id: 'amount' },
    ];
    expect(dataTableQuery({ ...base, sorting }).sort).toBe('status,-amount');
  });

  test('filters key each value by its column', () => {
    const columnFilters = [
      { id: 'status', value: ['paid'] },
      { id: 'amount', value: [100, 500] },
    ];
    expect(dataTableQuery({ ...base, columnFilters }).filters).toEqual({
      amount: [100, 500],
      status: ['paid'],
    });
  });

  test('filters key in column order, whatever order they were set in', () => {
    const status = { id: 'status', value: ['paid'] };
    const amount = { id: 'amount', value: [100, 500] };
    expect(
      JSON.stringify(
        dataTableMatch({ columnFilters: [status, amount], globalFilter: '' }),
      ),
    ).toBe(
      JSON.stringify(
        dataTableMatch({ columnFilters: [amount, status], globalFilter: '' }),
      ),
    );
  });

  test('search drops extra spaces, and blank search is left out', () => {
    expect(dataTableQuery({ ...base, globalFilter: '  ada  l ' }).search).toBe(
      'ada l',
    );
    expect(
      dataTableQuery({ ...base, globalFilter: ' '.repeat(3) }),
    ).not.toHaveProperty('search');
  });
});

describe('selection', () => {
  test('picked ids select themselves, loaded or not', () => {
    expect(rowSelectionOf({ ids: ['a', 'z'] }, rows)).toEqual({
      a: true,
      z: true,
    });
  });

  test('everything matching selects every loaded row but the excluded', () => {
    expect(rowSelectionOf(allPaid, rows)).toEqual({ a: true, c: true });
  });

  test('ticking a row adds its id, keeping ids not loaded', () => {
    const next = nextSelection({ ids: ['z'] }, rows, (old) => ({
      ...old,
      a: true,
    }));
    expect(next).toEqual({ ids: ['z', 'a'] });
  });

  test('unticking under everything matching excludes the row', () => {
    const next = nextSelection(allPaid, rows, (old) => {
      const { a: _, ...rest } = old;
      return rest;
    });
    expect(next).toEqual({ all: allPaid.all, except: ['b', 'a'] });
  });

  test('ticking an excluded row includes it again', () => {
    const next = nextSelection(allPaid, rows, (old) => ({ ...old, b: true }));
    expect(next).toEqual({ all: allPaid.all, except: [] });
  });

  test('unticking a page excludes only its rows', () => {
    const next = nextSelection({ all: {}, except: [] }, ['a', 'b'], () => ({}));
    expect(next).toEqual({ all: {}, except: ['a', 'b'] });
  });

  test('a value replaces picked ids', () => {
    expect(nextSelection({ ids: ['a'] }, rows, { c: true })).toEqual({
      ids: ['c'],
    });
  });

  // resetRowSelection and setRowSelection pass a value.
  test('a value ends a selection of everything matching', () => {
    expect(nextSelection(allPaid, rows, {})).toEqual({ ids: [] });
  });

  const client = {
    isPageSelected: false,
    loadedIds: new Set(['a', 'b', 'c', 'd', 'e']),
    shownIds: ['a', 'b'],
  };

  const server = { isPageSelected: false, rowCount: 40, shownIds: ['a', 'b'] };

  test('a client count leaves out rows the data dropped, and notes hidden ones', () => {
    const summary = summarizeSelection({
      ...client,
      selection: { ids: ['a', 'c', 'd', 'gone'] },
    });
    expect(summary).toMatchObject({ hidden: 2, matching: 2, selected: 3 });
  });

  test('a server count takes picked ids as they are, and hides none', () => {
    const summary = summarizeSelection({
      ...server,
      selection: { ids: ['a', 'z'] },
    });
    expect(summary).toMatchObject({ hidden: 0, matching: 40, selected: 2 });
  });

  test('everything matching counts the total less the unticked', () => {
    expect(
      summarizeSelection({ ...server, selection: { all: {}, except: ['a'] } }),
    ).toMatchObject({ isEverything: false, selected: 39 });
    expect(
      summarizeSelection({ ...client, selection: { all: {}, except: [] } }),
    ).toMatchObject({ isEverything: true, selected: 2 });
    expect(
      summarizeSelection({ ...client, selection: { all: {}, except: ['a'] } }),
    ).toMatchObject({ isEverything: false, selected: 1 });
  });

  test('a server count takes each unticked row once, and never below 0', () => {
    const twice = { all: {}, except: ['a', 'a'] };
    expect(summarizeSelection({ ...server, selection: twice }).selected).toBe(
      39,
    );
    const more = { all: {}, except: ['a', 'b'] };
    expect(
      summarizeSelection({ ...server, rowCount: 1, selection: more }).selected,
    ).toBe(0);
  });

  test('unticking every row keeps the mode but nothing is everything', () => {
    const summary = summarizeSelection({
      ...client,
      selection: { all: {}, except: ['a', 'b'] },
    });
    expect(summary).toMatchObject({
      isAllMatching: true,
      isEverything: false,
      selected: 0,
    });
  });

  test('select all is offered past selected rows a filter hides', () => {
    const picked = { ids: ['a', 'b', 'c', 'd'] };
    expect(
      summarizeSelection({
        ...client,
        isPageSelected: true,
        selection: picked,
      }),
    ).toMatchObject({ canSelectAll: false, hidden: 2 });
    const more = { ...client, shownIds: ['a', 'b', 'e'] };
    expect(
      summarizeSelection({ ...more, isPageSelected: true, selection: picked })
        .canSelectAll,
    ).toBe(true);
  });

  test('select all waits for a full page, and not when all already are', () => {
    const more = { ...client, shownIds: ['a', 'b', 'e'] };
    expect(
      summarizeSelection({ ...more, selection: { ids: ['a', 'b'] } })
        .canSelectAll,
    ).toBe(false);
    expect(
      summarizeSelection({
        ...more,
        isPageSelected: true,
        selection: { all: {}, except: ['e'] },
      }).canSelectAll,
    ).toBe(false);
  });

  // Checked by typecheck: the @ts-expect-error fails the build if it compiles.
  test('a summary is for a client or a server table, never both', () => {
    // @ts-expect-error a server table that passes no total would count its page
    const unknown = summarizeSelection({
      ...server,
      rowCount: undefined,
      selection: noSelection,
    });
    const neither = summarizeSelection(
      // @ts-expect-error neither the loaded rows nor a total
      { isPageSelected: false, selection: noSelection, shownIds: [] },
    );
    // @ts-expect-error both a client's rows and a server's total
    const both = summarizeSelection({
      ...client,
      rowCount: 1,
      selection: noSelection,
    });
    expect([unknown, neither, both]).toHaveLength(3);
  });

  test('a selection reads the same whatever order its keys came in', () => {
    const ordered = selectionKey({
      all: { filters: { a: 1, b: 2 }, search: 'x' },
      except: ['z'],
    });
    // Spreads put each key after the ones before it, out of name order.
    const except = { except: ['z'] };
    const search = { search: 'x' };
    const b = { b: 2 };
    const shuffled = selectionKey({
      ...except,
      all: { ...search, filters: { ...b, a: 1 } },
    });
    expect(shuffled).toBe(ordered);
    expect(selectionKey({ ids: ['a'] })).not.toBe(selectionKey({ ids: ['b'] }));
  });

  test('a row is in the selection by id, or by not being unticked', () => {
    expect(selectionTest({ ids: ['a'] })('a')).toBe(true);
    expect(selectionTest({ ids: ['a'] })('b')).toBe(false);
    expect(selectionTest(allPaid)('b')).toBe(false);
    expect(selectionTest(allPaid)('c')).toBe(true);
  });

  // Checked by typecheck: the @ts-expect-error fails the build if it compiles.
  test('a selection is ids or everything matching, never both', () => {
    // @ts-expect-error both shapes at once would select everything
    const both: DataTableSelection = { all: {}, except: [], ids: ['a'] };
    expect(both).toBeDefined();
  });

  test('a selection matches while its filters and search do', () => {
    expect(isSelectionCurrent(allPaid, { filters: { status: ['paid'] } })).toBe(
      true,
    );
    expect(isSelectionCurrent(allPaid, {})).toBe(false);
    expect(
      isSelectionCurrent(allPaid, { filters: { status: ['paid', 'pending'] } }),
    ).toBe(false);
    expect(
      isSelectionCurrent(allPaid, {
        filters: { status: ['paid'] },
        search: 'ada',
      }),
    ).toBe(false);
    expect(isSelectionCurrent(noSelection, { search: 'ada' })).toBe(true);
  });

  test('a filter value restored in another key order still matches', () => {
    const max = { max: 5 };
    const range: DataTableSelection = {
      all: { filters: { amount: { min: 1, ...max } } },
      except: [],
    };
    const restored = { filters: { amount: { ...max, min: 1 } } };
    expect(isSelectionCurrent(range, restored)).toBe(true);
  });
});

describe('state', () => {
  test('only a reset slice moves the page, after the change', () => {
    expect(firstPageAfter(onPage3, 'sorting')).toEqual({
      pageIndex: 0,
      pageSize: 10,
    });
    expect(firstPageAfter(onPage3, 'selection')).toBeUndefined();
    expect(firstPageAfter(onPage3, 'pagination')).toBeUndefined();
    expect(firstPageAfter(initialDataTableState, 'sorting')).toBeUndefined();
  });

  test('every controlled slice wins while defined, even when empty', () => {
    const own: DataTableState = {
      columnFilters: [{ id: 'status', value: 'paid' }],
      columnVisibility: { email: false },
      globalFilter: 'abc',
      pagination: { pageIndex: 2, pageSize: 10 },
      selection: { ids: ['a'] },
      sorting: [{ desc: false, id: 'amount' }],
    };
    expect(withControlled(own, initialDataTableState)).toEqual(
      initialDataTableState,
    );
    expect(withControlled(own, { globalFilter: undefined })).toEqual(own);
  });

  const allPaidState: DataTableState = {
    ...initialDataTableState,
    columnFilters: [{ id: 'status', value: ['paid'] }],
    selection: { all: { filters: { status: ['paid'] } }, except: ['a'] },
  };

  test('a selection of everything matching ends with its filters', () => {
    expect(isSelectionStale(allPaidState)).toBe(false);
    expect(isSelectionStale({ ...allPaidState, columnFilters: [] })).toBe(true);
    expect(isSelectionStale({ ...allPaidState, globalFilter: 'ada' })).toBe(
      true,
    );
  });

  test('order and page keep a selection of everything matching', () => {
    const sorted = { ...allPaidState, sorting: [{ desc: true, id: 'amount' }] };
    const paged = {
      ...allPaidState,
      pagination: { pageIndex: 3, pageSize: 10 },
    };
    expect(isSelectionStale(sorted)).toBe(false);
    expect(isSelectionStale(paged)).toBe(false);
  });

  test('picked ids stay through a filter change', () => {
    const picked = { ...allPaidState, selection: { ids: ['a', 'b'] } };
    expect(isSelectionStale({ ...picked, columnFilters: [] })).toBe(false);
  });
});

describe('dataTableStatus', () => {
  test('a partial page counts its rows from the header', () => {
    expect(dataTableStatus(page2)).toEqual({
      isError: false,
      kind: 'rows',
      range: { firstRowIndex: 12, rowCount: 26 },
    });
  });

  test('a table showing every row gives no counts', () => {
    expect(dataTableStatus({ ...page2, pageIndex: 0, rows: 25 })).toEqual({
      isError: false,
      kind: 'rows',
      range: undefined,
    });
  });

  test('loading wins over an error and rows', () => {
    expect(
      dataTableStatus({ ...page2, error: 'Failed', isLoading: true }),
    ).toEqual({ kind: 'loading' });
  });

  test('an error keeps the rows under it, without counts', () => {
    expect(dataTableStatus({ ...page2, error: 'Failed' })).toEqual({
      isError: true,
      kind: 'rows',
    });
  });

  test('an error with no rows takes their place', () => {
    expect(dataTableStatus({ ...page2, error: 'Failed', rows: 0 })).toEqual({
      kind: 'failed',
    });
  });

  test('no rows says empty, or no results while filtered', () => {
    expect(dataTableStatus({ ...page2, rows: 0 })).toEqual({ kind: 'empty' });
    expect(dataTableStatus({ ...page2, isFiltered: true, rows: 0 })).toEqual({
      kind: 'noResults',
    });
  });

  test('false and an empty string are not errors', () => {
    const quiet: DataTableError[] = [undefined, null, false, ''];
    expect(quiet.map((error) => hasError(error))).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(hasError('Failed')).toBe(true);
  });
});
