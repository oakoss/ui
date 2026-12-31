import { expect, waitFor } from 'storybook/test';

// Every string says its own name, so the page shows which string each part
// reads. `satisfies` makes a new string fail here until it's added.
export const names = {
  button: { pendingLabel: 'button.pendingLabel' },
  carousel: {
    carousel: 'carousel.carousel',
    next: 'carousel.next',
    previous: 'carousel.previous',
    showing: (slides, count) =>
      `carousel.showing ${[...slides, count].join(' ')}`,
    slide: (index, count) => `carousel.slide ${[index, count].join(' ')}`,
    slideRole: 'carousel.slideRole',
  },
  chart: {
    categoryLabel: 'chart.categoryLabel',
    emptyLabel: 'chart.emptyLabel',
    errorLabel: 'chart.errorLabel',
    hiddenLabel: 'chart.hiddenLabel',
    legendLabel: 'chart.legendLabel',
    loadingLabel: 'chart.loadingLabel',
    seriesLabel: 'chart.seriesLabel',
    tableLabel: 'chart.tableLabel',
    valueLabel: 'chart.valueLabel',
  },
  combobox: {
    clearLabel: 'combobox.clearLabel',
    emptyLabel: 'combobox.emptyLabel',
    errorLabel: 'combobox.errorLabel',
    retryLabel: 'combobox.retryLabel',
  },
  command: {
    emptyLabel: 'command.emptyLabel',
    searchLabel: 'command.searchLabel',
    title: 'command.title',
  },
  contextualHelp: {
    helpLabel: 'contextualHelp.helpLabel',
    infoLabel: 'contextualHelp.infoLabel',
  },
  copyButton: {
    copiedLabel: 'copyButton.copiedLabel',
    failedLabel: 'copyButton.failedLabel',
  },
  dataTable: {
    actionsLabel: 'dataTable.actionsLabel',
    clearFiltersLabel: 'dataTable.clearFiltersLabel',
    columnsLabel: 'dataTable.columnsLabel',
    emptyLabel: 'dataTable.emptyLabel',
    loadingLabel: 'dataTable.loadingLabel',
    noResultsLabel: 'dataTable.noResultsLabel',
    results: (count) => `dataTable.results ${String(count)}`,
    retryFailedLabel: 'dataTable.retryFailedLabel',
    selected: (count) => `dataTable.selected ${String(count)}`,
    selectionCleared: 'dataTable.selectionCleared',
    selectPageLabel: 'dataTable.selectPageLabel',
    selectRowLabel: 'dataTable.selectRowLabel',
    sorted: (column, direction) => `dataTable.sorted ${column} ${direction}`,
    unsorted: 'dataTable.unsorted',
  },
  dataTableActionBar: {
    allSelectedLabel: (count) =>
      `dataTableActionBar.allSelectedLabel ${String(count)}`,
    clearLabel: 'dataTableActionBar.clearLabel',
    hiddenLabel: (count) => `dataTableActionBar.hiddenLabel ${String(count)}`,
    label: 'dataTableActionBar.label',
    selectAllLabel: (count) =>
      `dataTableActionBar.selectAllLabel ${String(count)}`,
    selectedLabel: (count) =>
      `dataTableActionBar.selectedLabel ${String(count)}`,
  },
  dataTableFilters: {
    chipsLabel: 'dataTableFilters.chipsLabel',
    emptyLabel: 'dataTableFilters.emptyLabel',
    resetLabel: 'dataTableFilters.resetLabel',
    searchLabel: 'dataTableFilters.searchLabel',
    selectedLabel: (count) => `dataTableFilters.selectedLabel ${String(count)}`,
  },
  dataTablePagination: {
    firstLabel: 'dataTablePagination.firstLabel',
    lastLabel: 'dataTablePagination.lastLabel',
    nextLabel: 'dataTablePagination.nextLabel',
    pageLabel: (page, pageCount) =>
      `dataTablePagination.pageLabel ${[page, pageCount].join(' ')}`,
    pageSizeLabel: 'dataTablePagination.pageSizeLabel',
    previousLabel: 'dataTablePagination.previousLabel',
  },
  dateField: { pasteError: 'dateField.pasteError' },
  datePicker: {
    doneLabel: 'datePicker.doneLabel',
    timeLabel: 'datePicker.timeLabel',
  },
  dateRangePicker: {
    endTimeLabel: 'dateRangePicker.endTimeLabel',
    startTimeLabel: 'dateRangePicker.startTimeLabel',
  },
  dialog: { closeLabel: 'dialog.closeLabel' },
  drawer: { handleLabel: 'drawer.handleLabel' },
  fileField: {
    addedLabel: (count) => `fileField.addedLabel ${String(count)}`,
    chooseLabel: 'fileField.chooseLabel',
    chooseMultipleLabel: 'fileField.chooseMultipleLabel',
    dropLabel: 'fileField.dropLabel',
    dropMultipleLabel: 'fileField.dropMultipleLabel',
    removedLabel: (name) => `fileField.removedLabel ${name}`,
    removeLabel: (name) => `fileField.removeLabel ${name}`,
    requiredHint: 'fileField.requiredHint',
    tooLargeLabel: (name, limit) => `fileField.tooLargeLabel ${name} ${limit}`,
    tooManyLabel: (count) => `fileField.tooManyLabel ${String(count)}`,
    wrongTypeLabel: (name) => `fileField.wrongTypeLabel ${name}`,
  },
  itemList: {
    countLabel: (count, max) => `itemList.countLabel ${[count, max].join(' ')}`,
    limitLabel: (max) => `itemList.limitLabel ${String(max)}`,
  },
  pagination: {
    ellipsisLabel: 'pagination.ellipsisLabel',
    label: 'pagination.label',
    nextText: 'pagination.nextText',
    pageLabel: (page) => `pagination.pageLabel ${page}`,
    previousText: 'pagination.previousText',
  },
  partialDateField: {
    calendarLabel: (date) => `partialDateField.calendarLabel ${date ?? ''}`,
    changeLabel: 'partialDateField.changeLabel',
    choiceLabel: 'partialDateField.choiceLabel',
    choiceMessage: 'partialDateField.choiceMessage',
    clearLabel: 'partialDateField.clearLabel',
    exampleLabel: (whole, part) =>
      `partialDateField.exampleLabel ${[whole, part].join(' ')}`,
    maxMessage: (date) => `partialDateField.maxMessage ${date}`,
    minMessage: (date) => `partialDateField.minMessage ${date}`,
    noSuchDayMessage: 'partialDateField.noSuchDayMessage',
    onlyLabel: (date) => `partialDateField.onlyLabel ${date}`,
    precisionMessage: (precision) =>
      `partialDateField.precisionMessage ${precision}`,
    unreadLabel: 'partialDateField.unreadLabel',
    unreadMessage: (example) => `partialDateField.unreadMessage ${example}`,
    weekdayLabel: 'partialDateField.weekdayLabel',
    weekdayMessage: 'partialDateField.weekdayMessage',
  },
  // Covered by RequiredOwnString in strings-provider.stories.tsx.
  required: {
    checkbox: '',
    checkboxGroup: '',
    combobox: '',
    dateField: '',
    datePicker: '',
    dateRangePicker: '',
    fileField: '',
    numberField: '',
    radioGroup: '',
    searchField: '',
    select: '',
    switch: '',
    textField: '',
    timeField: '',
  },
  searchField: { label: 'searchField.label' },
  sidebar: {
    mobileLabel: 'sidebar.mobileLabel',
    toggleLabel: 'sidebar.toggleLabel',
  },
  spinner: { label: 'spinner.label' },
  stepper: {
    complete: 'stepper.complete',
    current: 'stepper.current',
    error: 'stepper.error',
    optional: 'stepper.optional',
    position: (step, count) => `stepper.position ${[step, count].join(' ')}`,
    summary: (completed, count) =>
      `stepper.summary ${[completed, count].join(' ')}`,
    upcoming: 'stepper.upcoming',
    working: 'stepper.working',
  },
  tagGroup: { emptyLabel: 'tagGroup.emptyLabel' },
  toast: {
    close: 'toast.close',
    pending: 'toast.pending',
    region: (count) => `toast.region ${String(count)}`,
  },
  tree: {
    emptyLabel: 'tree.emptyLabel',
    errorLabel: 'tree.errorLabel',
    loadingLabel: 'tree.loadingLabel',
    retryLabel: 'tree.retryLabel',
    selectedInsideLabel: 'tree.selectedInsideLabel',
  },
} satisfies OakossUiStrings;

const named = new RegExp(
  String.raw`^\s*\(?(?<name>(?:${Object.keys(names).join('|')})\.\w+.*?)\)?\s*$`,
  'u',
);

// The names on the page in reading order, each once.
function shown(root: ParentNode = document.body) {
  const texts = [...root.querySelectorAll('*')].flatMap((element) => [
    element.getAttribute('aria-label'),
    element.getAttribute('aria-roledescription'),
    ...[...element.childNodes].map((node) =>
      node.nodeType === Node.TEXT_NODE ? node.textContent : null,
    ),
  ]);
  const found = texts.flatMap(
    (text) => named.exec(text ?? '')?.groups?.name ?? [],
  );
  return [...new Set(found)];
}

export const shows = (expected: string[]) =>
  waitFor(() => expect(shown()).toEqual(expected));
