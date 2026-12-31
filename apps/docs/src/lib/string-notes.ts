export type StringNote = {
  // Visible text, text only a screen reader gets, or each in some place.
  audience: 'both' | 'reader' | 'screen';
  // A comment for the translator, in the file they copy.
  tip?: string;
  where: string;
};

type Notes = {
  [G in keyof OakossUiStrings]-?: Record<
    keyof NonNullable<OakossUiStrings[G]>,
    StringNote
  >;
};

const both = (where: string): StringNote => ({ audience: 'both', where });
const reader = (where: string, tip?: string): StringNote => ({
  audience: 'reader',
  where,
  ...(tip !== undefined && { tip }),
});
const screen = (where: string): StringNote => ({ audience: 'screen', where });

const required = screen('The error under an empty required field.');

/**
Where each string shows, which the source can't tell. The type asks for a
note on every string a component declares.
*/
export const stringNotes: Notes = {
  button: { pendingLabel: reader('The spinner in a pending button.') },
  carousel: {
    carousel: reader('What the carousel is called, after its name.'),
    next: reader('The next button.'),
    previous: reader('The previous button.'),
    showing: reader(
      'Announced when the slides in view change.',
      'slides holds the numbers of the slides in view, such as [4, 5, 6].',
    ),
    slide: reader('Each slide’s name.'),
    slideRole: reader('What a slide is called, after its name.'),
  },
  chart: {
    categoryLabel: screen('The first column heading of the chart’s table.'),
    emptyLabel: screen('In a chart with no data.'),
    errorLabel: screen('In place of a chart that failed to load.'),
    hiddenLabel: screen('Over the chart when the legend hides every series.'),
    legendLabel: reader('The legend’s name.'),
    loadingLabel: reader('In place of a loading chart, over a skeleton.'),
    seriesLabel: screen('The series column heading of the chart’s table.'),
    tableLabel: screen('The button that opens the chart’s table.'),
    valueLabel: screen('The value column heading of the chart’s table.'),
  },
  combobox: {
    clearLabel: reader('The clear button.'),
    emptyLabel: screen('In the list when nothing matches.'),
    errorLabel: both('In the list when a search fails, and announced.'),
    retryLabel: screen('Under the error, when it can be tried again.'),
  },
  command: {
    emptyLabel: screen('In the list when nothing matches.'),
    searchLabel: reader('The search field.'),
    title: reader('The dialog’s name.'),
  },
  contextualHelp: {
    helpLabel: reader('The help button.'),
    infoLabel: reader('The button, in the info variant.'),
  },
  copyButton: {
    copiedLabel: reader('Announced when the text is copied.'),
    failedLabel: reader('Announced when the browser refuses to copy.'),
  },
  dataTable: {
    actionsLabel: reader('The heading of the actions column.'),
    clearFiltersLabel: screen('The button under “No results.”'),
    columnsLabel: screen('The button that opens the column menu.'),
    emptyLabel: screen('In a table with no rows.'),
    loadingLabel: reader('In a loading table, over skeleton rows.'),
    noResultsLabel: screen('In a table whose filters match nothing.'),
    results: reader('Announced when the number of rows changes.'),
    retryFailedLabel: reader('Announced when a retry fails again.'),
    selected: reader('Announced when the selection changes.'),
    selectionCleared: reader('Announced when the selection is cleared.'),
    selectPageLabel: reader('The checkbox that selects the page.'),
    selectRowLabel: reader('Each row’s checkbox.'),
    sorted: reader(
      'Announced after sorting.',
      "direction is 'ascending' or 'descending' in English; translate it too.",
    ),
    unsorted: reader('Announced when sorting is cleared.'),
  },
  dataTableActionBar: {
    allSelectedLabel: screen(
      'Once “Select all” has picked every matching row.',
    ),
    clearLabel: screen('The button that clears the selection.'),
    hiddenLabel: screen('After the count, when a filter hides selected rows.'),
    label: reader('The action bar’s name.'),
    selectAllLabel: screen('The button that selects every matching row.'),
    selectedLabel: screen('How many rows are selected.'),
  },
  dataTableFilters: {
    chipsLabel: reader('The name of the list of active filters.'),
    emptyLabel: screen('In a filter’s list when nothing matches.'),
    resetLabel: screen('The button that clears every filter.'),
    searchLabel: reader('The search field in a filter’s list.'),
    selectedLabel: screen('On a filter’s button, with how many are chosen.'),
  },
  dataTablePagination: {
    firstLabel: reader('The first page button.'),
    lastLabel: reader('The last page button.'),
    nextLabel: reader('The next page button.'),
    pageLabel: both('Under the table, and announced when the page changes.'),
    pageSizeLabel: screen('The label of the page size choice.'),
    previousLabel: reader('The previous page button.'),
  },
  dateField: { pasteError: reader('Announced when a paste can’t be used.') },
  datePicker: {
    doneLabel: screen('Closes a drawer with a time field, on a phone.'),
    timeLabel: screen('The label of the time field.'),
  },
  dateRangePicker: {
    endTimeLabel: screen('The label of the end time field.'),
    startTimeLabel: screen('The label of the start time field.'),
  },
  dialog: {
    closeLabel: both('The X button’s name, and the text of a footer’s Close.'),
  },
  drawer: { handleLabel: reader('The handle that changes the height.') },
  fileField: {
    addedLabel: reader('Announced when files are added.'),
    chooseLabel: both('The button, when it takes one file.'),
    chooseMultipleLabel: both('The button, when it takes several files.'),
    dropLabel: screen('Beside the button, when it takes one file.'),
    dropMultipleLabel: screen('Beside the button, when it takes several.'),
    removedLabel: reader('Announced when a file is removed.'),
    removeLabel: reader('The button that removes a file.'),
    requiredHint: reader('Describes the button of a required field.'),
    tooLargeLabel: both('Under the button, for a file over the size limit.'),
    tooManyLabel: both('Under the button, for files past the limit.'),
    wrongTypeLabel: both('Under the button, for a file of another type.'),
  },
  itemList: {
    countLabel: both('Above the list, and announced after each choice.'),
    limitLabel: both('After the count, once the limit is reached.'),
  },
  pagination: {
    ellipsisLabel: reader('The gap between page links.'),
    label: reader('The navigation’s name.'),
    nextText: both('The next link; only its icon shows on small screens.'),
    pageLabel: reader(
      'Each page link.',
      'page is the link’s text, so a string.',
    ),
    previousText: both(
      'The previous link; only its icon shows on small screens.',
    ),
  },
  partialDateField: {
    calendarLabel: reader(
      'The calendar button and its calendar.',
      'date is missing until the field has understood one.',
    ),
    changeLabel: screen('After a chosen date; asks again.'),
    choiceLabel: both('Before the dates to choose from.'),
    choiceMessage: screen('The error when no date was chosen.'),
    clearLabel: reader('The button that empties the field.'),
    exampleLabel: screen('Under the field, unless it has a description.'),
    maxMessage: screen('The error for a date after maxValue.'),
    minMessage: screen('The error for a date before minValue.'),
    noSuchDayMessage: screen('The error for a date like 31 April.'),
    onlyLabel: screen('The calendar’s buttons for a year or a month alone.'),
    precisionMessage: screen(
      'The error for a date less precise than minPrecision.',
    ),
    unreadLabel: both('Under text kept with allowsUnreadText.'),
    unreadMessage: screen('The error for text that isn’t a date.'),
    weekdayLabel: both('Before a date whose weekday isn’t the one typed.'),
    weekdayMessage: screen('The error until that date is accepted.'),
  },
  required: {
    checkbox: required,
    checkboxGroup: required,
    combobox: required,
    dateField: required,
    datePicker: required,
    dateRangePicker: required,
    fileField: required,
    numberField: required,
    radioGroup: required,
    searchField: required,
    select: required,
    switch: required,
    textField: required,
    timeField: required,
  },
  searchField: { label: reader('A search field with no label.') },
  sidebar: {
    mobileLabel: reader('The sheet the sidebar opens in on phones.'),
    toggleLabel: both('The toggle button, its tooltip, and the rail.'),
  },
  spinner: { label: reader('A spinner’s name.') },
  stepper: {
    complete: reader('Before a finished step.'),
    current: reader('Before the step the reader is on.'),
    error: reader('Before a step that failed or needs a fix.'),
    optional: both('Under a step that can be skipped.'),
    position: both('In place of the list, where the steps don’t fit.'),
    summary: both('The same, while no step is current.'),
    upcoming: reader('Before a step not started yet.'),
    working: reader('Before a step the app is working on.'),
  },
  tagGroup: { emptyLabel: screen('In a group with no tags.') },
  toast: {
    close: reader('The close button. React Aria’s “Close” by default.'),
    pending: reader(
      'The action’s spinner. The button’s `pendingLabel` by default.',
    ),
    region: reader(
      'The name of the toast list, given their count. React Aria’s “2 notifications.” by default.',
    ),
  },
  tree: {
    emptyLabel: both(
      'In an open item with nothing in it, and announced. In a Tree with no items.',
    ),
    errorLabel: both('In an open item that failed to load, and announced.'),
    loadingLabel: reader('The spinner in an item that’s loading.'),
    retryLabel: screen(
      'The button after the error, when it can be tried again.',
    ),
    selectedInsideLabel: reader(
      'On a closed item in a Tree, with something selected inside it.',
    ),
  },
};
