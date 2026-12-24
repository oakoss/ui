import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  Select as AriaSelect,
  Toolbar,
  type ToolbarProps,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Button, type ButtonProps } from '#/components/ui/inputs/button';
import { FieldLabel } from '#/components/ui/inputs/field';
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/inputs/select';
import { cn } from '#/lib/cx';

import type {
  DataTableSelection,
  DataTableSelectionSummary,
} from './data-table-core';

import {
  defaultPageLabel,
  pageOf,
  useDataTableContext,
  useDataTableSelection,
} from './use-data-table';

export type DataTablePaginationProps = {
  firstLabel?: string | undefined;
  lastLabel?: string | undefined;
  nextLabel?: string | undefined;
  pageLabel?: (page: number, pageCount: number) => string;
  pageSizeLabel?: string;
  pageSizes?: number[];
  previousLabel?: string | undefined;
} & ComponentProps<'div'>;

type StepLabels = Record<
  'firstLabel' | 'lastLabel' | 'nextLabel' | 'previousLabel',
  string
>;

const paginationStrings = {
  firstLabel: 'First page',
  lastLabel: 'Last page',
  nextLabel: 'Next page',
  pageLabel: defaultPageLabel,
  pageSizeLabel: 'Rows per page',
  previousLabel: 'Previous page',
};

declare global {
  interface OakossUiStrings {
    dataTableActionBar: Labels;
    dataTablePagination: typeof paginationStrings;
  }
}

const defaultPageSizes = [10, 20, 30, 40, 50];

export type DataTableActionBarProps = {
  allSelectedLabel?: (count: number) => string;
  children?: ((selection: DataTableActionSelection) => ReactNode) | ReactNode;
  className?: string;
  clearLabel?: string;
  hiddenLabel?: (count: number) => string;
  label?: string;
  selectAllLabel?: (count: number) => string;
  selectedLabel?: (count: number) => string;
} & Omit<ToolbarProps, 'children' | 'className'>;

export type DataTableActionSelection = {
  selection: DataTableSelection;
} & DataTableSelectionSummary;

type Labels = Required<
  Pick<
    DataTableActionBarProps,
    | 'allSelectedLabel'
    | 'clearLabel'
    | 'hiddenLabel'
    | 'label'
    | 'selectAllLabel'
    | 'selectedLabel'
  >
>;

// Page controls are buttons, not links: they change the table's state, not
// the page's address.
export function DataTablePagination({
  className,
  firstLabel,
  lastLabel,
  nextLabel,
  pageLabel,
  pageSizeLabel,
  pageSizes = defaultPageSizes,
  previousLabel,
  ...props
}: DataTablePaginationProps) {
  const strings = useStrings('dataTablePagination', paginationStrings);
  const table = useDataTableContext();
  const { page, pageCount } = pageOf(table);
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-x-6 gap-y-2 text-sm',
        className,
      )}
      data-slot="data-table-pagination"
      {...props}
    >
      <PageSize
        label={pageSizeLabel ?? strings.pageSizeLabel}
        pageSizes={pageSizes}
      />
      <p className="font-medium">
        {(pageLabel ?? strings.pageLabel)(page, pageCount)}
      </p>
      <PageSteps
        firstLabel={firstLabel ?? strings.firstLabel}
        lastLabel={lastLabel ?? strings.lastLabel}
        nextLabel={nextLabel ?? strings.nextLabel}
        previousLabel={previousLabel ?? strings.previousLabel}
      />
    </div>
  );
}

function PageSize({
  label,
  pageSizes,
}: {
  label: string;
  pageSizes: number[];
}) {
  const table = useDataTableContext();
  return (
    <AriaSelect
      className="flex items-center gap-2"
      onChange={(key) => table.setPageSize(Number(key))}
      value={String(table.state.pagination.pageSize)}
    >
      <FieldLabel className="whitespace-nowrap">{label}</FieldLabel>
      <SelectTrigger className="w-20" size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {pageSizes.map((size) => (
          <SelectItem id={String(size)} key={size}>
            {String(size)}
          </SelectItem>
        ))}
      </SelectContent>
    </AriaSelect>
  );
}

// First and last drop out on phones, where the bar wraps anyway.
function PageSteps({
  firstLabel,
  lastLabel,
  nextLabel,
  previousLabel,
}: StepLabels) {
  const table = useDataTableContext();
  // With no pages there's nowhere to step, even from a page kept for rows
  // still loading.
  const isEmpty = table.getPageCount() === 0;
  const isFirst = isEmpty || !table.getCanPreviousPage();
  const isLast = isEmpty || !table.getCanNextPage();
  return (
    <div className="flex items-center gap-1">
      <StepButton
        className="max-sm:hidden"
        isDisabled={isFirst}
        label={firstLabel}
        onPress={() => table.firstPage()}
      >
        <Icon.ChevronsLeft aria-hidden className="rtl:rotate-180" />
      </StepButton>
      <StepButton
        isDisabled={isFirst}
        label={previousLabel}
        onPress={() => table.previousPage()}
      >
        <Icon.ChevronLeft aria-hidden className="rtl:rotate-180" />
      </StepButton>
      <StepButton
        isDisabled={isLast}
        label={nextLabel}
        onPress={() => table.nextPage()}
      >
        <Icon.ChevronRight aria-hidden className="rtl:rotate-180" />
      </StepButton>
      <StepButton
        className="max-sm:hidden"
        isDisabled={isLast}
        label={lastLabel}
        onPress={() => table.lastPage()}
      >
        <Icon.ChevronsRight aria-hidden className="rtl:rotate-180" />
      </StepButton>
    </div>
  );
}

function StepButton({
  label,
  ...props
}: { label: string } & Omit<ButtonProps, 'aria-label' | 'size'>) {
  // Steps sit 4px apart, closer than a 44px target, so neighbors would take
  // each other's clicks.
  return (
    <Button
      aria-label={label}
      intent="neutral"
      size="icon-sm"
      targetSize={false}
      variant="outline"
      {...props}
    />
  );
}

const defaultLabels: Labels = {
  allSelectedLabel: (count) => `All ${count.toLocaleString('en-US')} selected`,
  clearLabel: 'Clear selection',
  hiddenLabel: (count) => `${count.toLocaleString('en-US')} hidden by filter`,
  label: 'Selected rows',
  selectAllLabel: (count) =>
    `Select all ${count.toLocaleString('en-US')} matching`,
  selectedLabel: (count) => `${count.toLocaleString('en-US')} selected`,
};

const clearSelector = '[data-slot=data-table-action-bar-clear]';

// Sticks to the bottom of the screen while rows are selected. It sits after
// the table, so appearing moves only what follows, never the rows being
// ticked. Escape inside it clears the selection.
export function DataTableActionBar({
  allSelectedLabel,
  clearLabel,
  hiddenLabel,
  label,
  selectAllLabel,
  selectedLabel,
  ...props
}: DataTableActionBarProps) {
  const strings = useStrings('dataTableActionBar', defaultLabels);
  const { selected } = useDataTableSelection();
  if (selected === 0) return null;
  return (
    <ActionBar
      labels={{
        allSelectedLabel: allSelectedLabel ?? strings.allSelectedLabel,
        clearLabel: clearLabel ?? strings.clearLabel,
        hiddenLabel: hiddenLabel ?? strings.hiddenLabel,
        label: label ?? strings.label,
        selectAllLabel: selectAllLabel ?? strings.selectAllLabel,
        selectedLabel: selectedLabel ?? strings.selectedLabel,
      }}
      {...props}
    />
  );
}

function ActionBar({
  children,
  className,
  labels,
  ...props
}: { labels: Labels } & Omit<DataTableActionBarProps, keyof Labels>) {
  const { clear, selectAllMatching, selection, ...summary } =
    useDataTableSelection();
  const ref = useRef<HTMLDivElement>(null);
  useBarFocus(ref, clear);
  return (
    <div className="sticky bottom-4 z-(--z-sticky)" ref={ref}>
      <Toolbar
        aria-label={labels.label}
        className={cn(
          'flex flex-wrap items-center gap-2 rounded-panel border bg-popover p-2 text-sm text-popover-foreground shadow-md',
          className,
        )}
        data-slot="data-table-action-bar"
        {...props}
      >
        <SelectionStatus
          labels={labels}
          onSelectAll={() => {
            selectAllMatching();
            // The button goes once everything is selected, so focus moves on.
            requestAnimationFrame(() =>
              ref.current?.querySelector<HTMLElement>(clearSelector)?.focus(),
            );
          }}
          summary={summary}
        />
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {typeof children === 'function'
            ? children({ ...summary, selection })
            : children}
          <Button
            data-slot="data-table-action-bar-clear"
            intent="neutral"
            onPress={clear}
            size="sm"
            variant="outline"
          >
            {labels.clearLabel}
          </Button>
        </div>
      </Toolbar>
    </div>
  );
}

// The page's select box, or with no rows left to select, the body's first
// control, such as Clear filters.
function focusTable(root: Element | null | undefined) {
  root
    ?.querySelector<HTMLElement>(
      ':scope thead input[type=checkbox]:not(:disabled), :scope tbody :is(a[href], button:not(:disabled), input:not(:disabled))',
    )
    ?.focus();
}

function SelectionStatus({
  labels,
  onSelectAll,
  summary,
}: {
  labels: Labels;
  onSelectAll: () => void;
  summary: DataTableSelectionSummary;
}) {
  return (
    <>
      <p className="px-2 font-medium">
        {summary.isEverything
          ? labels.allSelectedLabel(summary.selected)
          : labels.selectedLabel(summary.selected)}
        {summary.hidden > 0 ? (
          <span className="text-muted-foreground">
            {` (${labels.hiddenLabel(summary.hidden)})`}
          </span>
        ) : null}
      </p>
      {summary.canSelectAll ? (
        <Button
          intent="neutral"
          onPress={onSelectAll}
          size="sm"
          variant="ghost"
        >
          {labels.selectAllLabel(summary.matching)}
        </Button>
      ) : null}
    </>
  );
}

// React Aria's Toolbar takes no key handlers. Focus left in the bar, or in a
// dialog whose trigger went with it, would drop to the page.
function useBarFocus(ref: RefObject<HTMLDivElement | null>, clear: () => void) {
  const onEscape = useEffectEvent(clear);
  useLayoutEffect(() => {
    const bar = ref.current;
    const root = bar?.closest('[data-slot=data-table]');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onEscape();
    };
    bar?.addEventListener('keydown', onKeyDown);
    return () => {
      bar?.removeEventListener('keydown', onKeyDown);
      const active = document.activeElement;
      const dialog =
        active?.closest('[role=dialog],[role=alertdialog]') ?? null;
      if (dialog === null && bar?.contains(active) !== true) return;
      requestAnimationFrame(() => {
        const now = document.activeElement;
        if (now === null || now === document.body || !now.isConnected) {
          focusTable(root);
        }
      });
    };
  }, [ref]);
}
