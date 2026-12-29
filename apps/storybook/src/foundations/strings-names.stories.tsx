import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import {
  ChartContainer,
  ChartPlot,
} from '@oakoss/ui/components/ui/data/chart/chart';
import {
  ChartLegend,
  ChartTable,
} from '@oakoss/ui/components/ui/data/chart/chart-legend';
import {
  actionsColumn,
  selectionColumn,
} from '@oakoss/ui/components/ui/data/data-table/data-table-cells';
import { TagGroup } from '@oakoss/ui/components/ui/data/tag-group';
import { Spinner } from '@oakoss/ui/components/ui/feedback/spinner';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Calendar } from '@oakoss/ui/components/ui/inputs/calendar';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { CopyButton } from '@oakoss/ui/components/ui/inputs/copy-button';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { SearchField } from '@oakoss/ui/components/ui/inputs/search-field';
import {
  Pagination,
  PaginationEllipsis,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@oakoss/ui/components/ui/navigation/pagination';
import { Stepper } from '@oakoss/ui/components/ui/navigation/stepper';
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from '@oakoss/ui/components/ui/overlays/command';
import { ContextualHelp } from '@oakoss/ui/components/ui/overlays/contextual-help';
import {
  Drawer,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import { expect, screen, spyOn, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer } from '#/helpers/announcer';
import { freezeDate } from '#/helpers/date';
import { part } from '#/helpers/parts';
import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  emptyVisitorsChart,
  overlaidVisitorsChart,
  visitorsChart,
  visitorsConfig,
} from '../data/chart-demo';
import {
  type Payment,
  paymentColumns,
  payments,
} from '../data/data-table-demo';
import { FiltersTable, openFacet } from '../data/data-table-filters-demo';
import {
  FailingTable,
  manyPayments,
  OwnWordsTable,
  StatusTable,
} from '../data/data-table-strings-demo';
import { Demo, demoStore, resetDemoStore } from '../feedback/toast-demo';
import { CarouselDemo } from '../layout/carousel-demo';
import { SidebarDemo } from '../navigation/sidebar-demo';
import { visible } from '../overlays/dialog-demo';
import { names, shows } from './strings-names';

const meta = preview.meta({
  args: { children: null, strings: names },
  component: StringsProvider,
  title: 'Foundations/Strings names',
});

export const Inline = meta.story({
  args: {
    children: (
      <>
        <Button isPending>Save</Button>
        <Spinner />
        <ContextualHelp>Help</ContextualHelp>
        <ContextualHelp variant="info">Info</ContextualHelp>
        <TagGroup aria-label="Tags" />
        <SearchField />
        <Pagination>
          <PaginationPrevious href="#1" />
          <PaginationLink href="#2">2</PaginationLink>
          <PaginationEllipsis />
          <PaginationNext href="#3" />
        </Pagination>
      </>
    ),
  },
  play: () =>
    shows([
      'button.pendingLabel',
      'spinner.label',
      'contextualHelp.helpLabel',
      'contextualHelp.infoLabel',
      'tagGroup.emptyLabel',
      'searchField.label',
      'pagination.label',
      'pagination.previousText',
      'pagination.pageLabel 2',
      'pagination.ellipsisLabel',
      'pagination.nextText',
    ]),
});

const statuses = ['complete', 'error', 'upcoming', 'working'] as const;

export const Steps = meta.story({
  args: {
    children: (['complete', null] as const).map((step) => (
      <Stepper
        aria-label="Import"
        className="w-60"
        currentStep={step}
        key={step}
        steps={statuses.map((status) => ({
          id: status,
          isOptional: true,
          label: 'Step',
          status,
        }))}
      />
    )),
  },
  play: () =>
    shows([
      'stepper.current',
      'stepper.complete',
      'stepper.optional',
      'stepper.error',
      'stepper.upcoming',
      'stepper.working',
      'stepper.position 1 4',
      'stepper.summary 1 4',
    ]),
});

export const CopyResults = meta.story({
  args: { children: <CopyButton text="T624-1496">Copy</CopyButton> },
  beforeEach: () => clearAnnouncer,
  play: async ({ canvas }) => {
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await waitFor(() =>
      expect(announced()).toEqual(['copyButton.copiedLabel']),
    );
    write.mockRejectedValue(new Error('Refused'));
    await userEvent.click(button);
    await waitFor(() =>
      expect(announced()).toContain('copyButton.failedLabel'),
    );
  },
});

// Calendar and Combobox say what their Spinner does.
export const LoadingSpinners = meta.story({
  args: {
    children: (
      <>
        <Calendar aria-label="Day" isLoading />
        <Combobox label="Fruit" loadingState="loading">
          <ComboboxItem>Apple</ComboboxItem>
        </Combobox>
      </>
    ),
  },
  beforeEach: () => freezeDate(new Date(2026, 2, 14)),
  play: () =>
    waitFor(() =>
      expect(
        screen.getAllByRole('progressbar', { name: 'spinner.label' }),
      ).toHaveLength(2),
    ),
});

export const ComboboxParts = meta.story({
  args: {
    children: (
      <Combobox label="Fruit">
        <ComboboxItem>Apple</ComboboxItem>
      </Combobox>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'zzz');
    await shows(['combobox.clearLabel', 'combobox.emptyLabel']);
  },
});

export const CommandParts = meta.story({
  args: {
    children: (
      <CommandDialog isOpen>
        <Command>
          <CommandInput />
          <CommandList aria-label="Commands">
            <CommandItem>Open</CommandItem>
          </CommandList>
        </Command>
      </CommandDialog>
    ),
  },
  parameters: { docsFrame: true },
  play: async () => {
    await userEvent.type(await screen.findByRole('searchbox'), 'zzz');
    await shows(['command.title', 'command.searchLabel', 'command.emptyLabel']);
  },
});

export const DatePickerTime = meta.story({
  args: {
    children: <DatePicker defaultOpen granularity="minute" label="Due" />,
  },
  beforeEach: () => freezeDate(new Date(2026, 2, 14)),
  parameters: { docsFrame: true },
  play: () => shows(['datePicker.timeLabel']),
});

export const DateRangePickerTimes = meta.story({
  args: {
    children: <DateRangePicker defaultOpen granularity="minute" label="Stay" />,
  },
  beforeEach: () => freezeDate(new Date(2026, 2, 14)),
  parameters: { docsFrame: true },
  play: () =>
    shows(['dateRangePicker.startTimeLabel', 'dateRangePicker.endTimeLabel']),
});

export const DrawerHandle = meta.story({
  args: {
    children: (
      <DrawerTrigger defaultOpen>
        <Button>Open</Button>
        <Drawer aria-label="Filters" snapPoints={[200]}>
          <div className="h-96">Content</div>
        </Drawer>
      </DrawerTrigger>
    ),
  },
  parameters: { docsFrame: true },
  play: () => shows(['drawer.handleLabel', 'dialog.closeLabel']),
});

// The rail and the trigger do the same thing, so they share a name.
export const SidebarToggles = meta.story({
  args: { children: <SidebarDemo /> },
  play: async () => {
    await shows(['sidebar.toggleLabel']);
    for (const toggle of ['sidebar-rail', 'sidebar-trigger']) {
      await expect(part(toggle)).toHaveAttribute(
        'aria-label',
        'sidebar.toggleLabel',
      );
    }
  },
});

export const SidebarOnPhone = meta.story({
  args: { children: <SidebarDemo aria-label=" " isMobileOpen /> },
  globals: phoneViewport,
  play: async () => {
    await expect(
      await screen.findByRole('dialog', { name: 'sidebar.mobileLabel' }),
    ).toBeInTheDocument();
  },
});

export const CarouselParts = meta.story({
  args: { children: <CarouselDemo count={2} /> },
  play: async ({ canvas }) => {
    const parts = [
      'carousel.carousel',
      'carousel.slide 1 2',
      'carousel.slideRole',
      'carousel.slide 2 2',
      'carousel.previous',
      'carousel.next',
    ];
    await shows(parts);
    await userEvent.click(
      canvas.getByRole('button', { name: 'carousel.next' }),
    );
    await shows([...parts, 'carousel.showing 2 2']);
  },
});

export const ToastParts = meta.story({
  args: { children: <Demo /> },
  beforeEach: resetDemoStore,
  play: async () => {
    demoStore.show('Saving', {
      action: { label: 'Undo', onPress: () => Promise.withResolvers().promise },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await shows(['toast.region 1', 'toast.pending', 'toast.close']);
  },
});

const chart = {
  config: visitorsConfig,
  description: 'Desktop and mobile visitors from January to June.',
  title: 'Visitors by month',
};

export const ChartStates = meta.story({
  args: {
    children: (
      <>
        <ChartContainer {...chart}>
          <ChartPlot definition={visitorsChart} status="loading" />
        </ChartContainer>
        <ChartContainer {...chart}>
          <ChartPlot definition={visitorsChart} status="error" />
        </ChartContainer>
        <ChartContainer {...chart}>
          <ChartPlot definition={emptyVisitorsChart} />
        </ChartContainer>
        <ChartContainer {...chart}>
          <ChartPlot definition={visitorsChart} status="empty" />
        </ChartContainer>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await shows(['chart.loadingLabel', 'chart.errorLabel', 'chart.emptyLabel']);
    // With no points to draw, and with the status an app sets.
    await expect(canvas.getAllByText('chart.emptyLabel')).toHaveLength(2);
  },
});

export const ChartParts = meta.story({
  args: {
    children: (
      <ChartContainer {...chart}>
        <ChartLegend />
        <ChartPlot definition={overlaidVisitorsChart} />
        <ChartTable defaultExpanded />
      </ChartContainer>
    ),
  },
  play: async ({ canvas }) => {
    await shows([
      'chart.legendLabel',
      'chart.tableLabel',
      'chart.categoryLabel',
      'chart.seriesLabel',
      'chart.valueLabel',
    ]);
    for (const name of ['Desktop', 'Mobile']) {
      await userEvent.click(canvas.getByRole('button', { name }));
    }
    await shows(['chart.legendLabel', 'chart.hiddenLabel', 'chart.tableLabel']);
  },
});

const columns = [
  selectionColumn<Payment>(),
  ...paymentColumns.slice(1),
  actionsColumn<Payment>({ cell: () => null }),
].filter(
  (column, index, all) =>
    column.id === undefined ||
    all.findLastIndex((other) => other.id === column.id) === index,
);

const pagination = [
  'dataTablePagination.pageSizeLabel',
  'dataTablePagination.pageLabel 1 3',
  'dataTablePagination.firstLabel',
  'dataTablePagination.previousLabel',
  'dataTablePagination.nextLabel',
  'dataTablePagination.lastLabel',
];

const table = [
  'dataTable.selectPageLabel',
  'dataTable.actionsLabel',
  'dataTable.selectRowLabel',
];

export const TableSelection = meta.story({
  args: { children: <FiltersTable columns={columns} /> },
  play: async ({ canvas }) => {
    const announcer = part('data-table-announcer');
    await shows(['dataTable.columnsLabel', ...table, ...pagination]);
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'dataTable.selectPageLabel' }),
    );
    await shows([
      'dataTable.columnsLabel',
      ...table,
      'dataTableActionBar.label',
      'dataTableActionBar.selectedLabel 10',
      'dataTableActionBar.selectAllLabel 25',
      'dataTableActionBar.clearLabel',
      ...pagination,
      'dataTable.selected 10',
    ]);
    await userEvent.click(
      canvas.getByRole('button', { name: /selectAllLabel/u }),
    );
    await expect(
      await canvas.findByText('dataTableActionBar.allSelectedLabel 25'),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'dataTableActionBar.clearLabel' }),
    );
    await waitFor(() =>
      expect(announcer).toHaveTextContent('dataTable.selectionCleared'),
    );
  },
});

export const TableAnnouncements = meta.story({
  args: { children: <FiltersTable columns={columns} /> },
  play: async ({ canvas }) => {
    const announcer = part('data-table-announcer');
    const says = (text: string) =>
      waitFor(() => expect(announcer).toHaveTextContent(text));
    const sort = canvas.getByRole('button', { name: 'Payment' });
    await userEvent.click(sort);
    await says('dataTable.sorted Payment ascending');
    await userEvent.click(sort);
    await says('dataTable.sorted Payment descending');
    await userEvent.click(sort);
    await says('dataTable.unsorted');
    await userEvent.click(
      canvas.getByRole('button', { name: 'dataTablePagination.nextLabel' }),
    );
    await says('dataTablePagination.pageLabel 2 3');
    await userEvent.type(canvas.getByRole('searchbox'), 'customer01');
    await says('dataTable.results 1');
  },
});

export const TableFilters = meta.story({
  args: {
    children: (
      <FiltersTable
        columns={columns}
        defaultState={{
          columnFilters: [{ id: 'status', value: ['paid'] }],
          selection: { ids: ['PAY-002'] },
        }}
      />
    ),
  },
  play: async () => {
    await shows([
      'dataTableFilters.selectedLabel 1',
      'dataTable.columnsLabel',
      'dataTableFilters.chipsLabel',
      'dataTableFilters.resetLabel',
      ...table,
      'dataTableActionBar.label',
      'dataTableActionBar.selectedLabel 1',
      'dataTableActionBar.hiddenLabel 1',
      'dataTableActionBar.clearLabel',
      'dataTablePagination.pageSizeLabel',
      'dataTablePagination.pageLabel 1 1',
      ...pagination.slice(2),
    ]);
    await openFacet('Customer');
    const search = await screen.findByRole('searchbox', {
      name: 'dataTableFilters.searchLabel',
    });
    await userEvent.type(search, 'zzz');
    await visible(await screen.findByText('dataTableFilters.emptyLabel'));
  },
});

// Spread, as an app without exactOptionalPropertyTypes can pass one.
const undefinedNext: object = { next: undefined };

// A message left undefined keeps the provider's words.
export const PropsWin = meta.story({
  args: {
    children: (
      <>
        <ContextualHelp helpLabel="Own help">Help</ContextualHelp>
        <PaginationNext href="#2" text="Own next" />
        <CarouselDemo
          count={1}
          messages={{
            ...undefinedNext,
            carousel: 'Own carousel',
            slide: () => 'Own slide',
            slideRole: 'Own role',
          }}
        />
        <Demo messages={{ close: 'Own close' }} />
      </>
    ),
  },
  beforeEach: resetDemoStore,
  play: async ({ canvas }) => {
    demoStore.show('Saved', { duration: Infinity });
    await screen.findByRole('button', { name: 'Own close' });
    await shows(['carousel.previous', 'carousel.next', 'toast.region 1']);
    await expect(
      canvas.getByRole('button', { name: 'Own help' }),
    ).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Own next' })).toBeVisible();
  },
});

export const TablePropsWin = meta.story({
  args: { children: <OwnWordsTable /> },
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'dataTable.selectPageLabel' }),
    );
    await waitFor(() =>
      expect(part('data-table-announcer')).toHaveTextContent('Own count'),
    );
    await shows(['dataTable.selectPageLabel', 'dataTable.actionsLabel']);
    await userEvent.click(canvas.getByRole('button', { name: 'Own clear' }));
    await waitFor(() =>
      expect(part('data-table-announcer')).toHaveTextContent(
        'dataTable.selectionCleared',
      ),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Own next' }));
    await waitFor(() =>
      expect(part('data-table-announcer')).toHaveTextContent('Own page change'),
    );
  },
});

// The English defaults, with no provider's words.
export const LargeCounts = meta.story({
  args: { children: <FiltersTable data={manyPayments} />, strings: {} },
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'Select all on this page' }),
    );
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Select all 1,200 matching' }),
    );
    await waitFor(() =>
      expect(part('data-table-announcer')).toHaveTextContent(
        '1,200 rows selected',
      ),
    );
  },
});

export const TableStates = meta.story({
  args: {
    children: (
      <>
        <StatusTable isLoading />
        <StatusTable />
        <StatusTable emptyLabel={null} />
        <StatusTable data={payments} search="zzz" />
        <FailingTable />
      </>
    ),
  },
  play: async ({ canvas }) => {
    const states = [
      'dataTable.loadingLabel',
      'dataTable.emptyLabel',
      'dataTable.noResultsLabel',
      'dataTable.clearFiltersLabel',
    ];
    await shows(states);
    // Null shows nothing, so only the first empty table says it.
    await expect(canvas.getAllByText('dataTable.emptyLabel')).toHaveLength(1);
    const fetch = canvas.getByRole('button', { name: 'Fetch' });
    await userEvent.click(fetch);
    await userEvent.click(fetch);
    await shows([...states, 'dataTable.retryFailedLabel']);
  },
});
