import { expect, test } from 'vitest';

import {
  type DataTableState,
  firstPageAfter,
  initialDataTableState,
  isSelectionStale,
  withControlled,
} from './data-table-core';

const onPage3: DataTableState = {
  ...initialDataTableState,
  pagination: { pageIndex: 2, pageSize: 10 },
};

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

const allPaid: DataTableState = {
  ...initialDataTableState,
  columnFilters: [{ id: 'status', value: ['paid'] }],
  selection: { all: { filters: { status: ['paid'] } }, except: ['a'] },
};

test('a selection of everything matching ends with its filters', () => {
  expect(isSelectionStale(allPaid)).toBe(false);
  expect(isSelectionStale({ ...allPaid, columnFilters: [] })).toBe(true);
  expect(isSelectionStale({ ...allPaid, globalFilter: 'ada' })).toBe(true);
});

test('order and page keep a selection of everything matching', () => {
  const sorted = { ...allPaid, sorting: [{ desc: true, id: 'amount' }] };
  const paged = { ...allPaid, pagination: { pageIndex: 3, pageSize: 10 } };
  expect(isSelectionStale(sorted)).toBe(false);
  expect(isSelectionStale(paged)).toBe(false);
});

test('picked ids stay through a filter change', () => {
  const picked = { ...allPaid, selection: { ids: ['a', 'b'] } };
  expect(isSelectionStale({ ...picked, columnFilters: [] })).toBe(false);
});
