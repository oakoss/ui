import {
  DataTable,
  DataTableContent,
  type DataTableContentProps,
  useDataTable,
} from '@oakoss/ui/components/ui/data/data-table/data-table';
import {
  DataTableActionBar,
  DataTablePagination,
} from '@oakoss/ui/components/ui/data/data-table/data-table-controls';
import { DataTableFacetedFilter } from '@oakoss/ui/components/ui/data/data-table/data-table-filters';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { useState } from 'react';

import { type Payment, paymentColumns, payments } from './data-table-demo';

export const manyPayments = Array.from({ length: 48 }, (_, copy) =>
  payments.map((payment) => ({
    ...payment,
    id: `${payment.id}-${String(copy)}`,
  })),
).flat();

export function FailingTable() {
  const [isRefetching, setIsRefetching] = useState(false);
  return (
    <>
      <StatusTable
        data={payments}
        error="Offline"
        isRefetching={isRefetching}
      />
      <Button onPress={() => setIsRefetching((previous) => !previous)}>
        Fetch
      </Button>
    </>
  );
}

// Spread, as an app without exactOptionalPropertyTypes can pass one.
const undefinedCleared: object = { selectionCleared: undefined };

// Every label a prop can set, set.
export function OwnWordsTable() {
  const instance = useDataTable({
    columns: paymentColumns,
    data: payments,
    defaultState: {
      columnFilters: [{ id: 'status', value: ['paid'] }],
      pagination: { pageIndex: 0, pageSize: 5 },
      selection: { ids: ['PAY-002'] },
    },
    enableRowSelection: true,
    getRowId: (row) => row.id,
  });
  return (
    <DataTable
      messages={{
        ...undefinedCleared,
        page: () => 'Own page change',
        selected: () => 'Own count',
      }}
      table={instance}
    >
      <DataTableFacetedFilter
        column="status"
        selectedLabel={() => 'Own chosen'}
      />
      <DataTableContent aria-label="Payments" />
      <DataTableActionBar
        allSelectedLabel={() => 'Own all'}
        clearLabel="Own clear"
        hiddenLabel={() => 'Own hidden'}
        label="Own bar"
        selectAllLabel={() => 'Own select all'}
        selectedLabel={() => 'Own selected'}
      />
      <DataTablePagination
        firstLabel="Own first"
        lastLabel="Own last"
        nextLabel="Own next"
        pageLabel={() => 'Own page'}
        pageSizeLabel="Own size"
        previousLabel="Own previous"
      />
    </DataTable>
  );
}

const noPayments: Payment[] = [];

export function StatusTable({
  data = noPayments,
  search = '',
  ...props
}: { data?: Payment[]; search?: string } & Omit<
  DataTableContentProps,
  'aria-label'
>) {
  const instance = useDataTable({
    columns: paymentColumns.slice(1, 3),
    data,
    defaultState: { globalFilter: search },
    getRowId: (row) => row.id,
  });
  return (
    <DataTable table={instance}>
      <DataTableContent aria-label="Payments" {...props} />
    </DataTable>
  );
}
