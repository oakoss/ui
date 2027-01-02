# Changelog

## 0.20.0 (2027-01-02)

### Added

A Select, Combobox, DropdownMenu, DatePicker, DateRangePicker or PartialDateField that's disabled while its list, menu or calendar is open closes it at once, and no pick counts after that. Before, the pick still went through, and a half-picked date range could be saved. A Combobox that turns read-only does the same, and either way takes back what was typed. The control keeps focus, also when an app disables it to save a pick, so Tab goes on to the next field rather than to the top of the page, and focus is still there once it's enabled. A button that opened a dialog, sheet or drawer gets focus back the same way if it's disabled by the time that closes. Until focus moves on, it has `aria-disabled` in place of `disabled`, and fades less, so its outline shows. With `selectionMode="multiple"`, save when the list closes, not on each change.

FileField's `FileItem` takes Item's props, so with an `href` a row opens a file that's already uploaded, and controls inside the row still work. Rows are a little taller, to match Item. Removing a file moves focus past rows whose remove button is disabled or missing. `FileList` and `FileItem` are now `<div>`s, so don't put a `FileItem` in your own `<ul>`, or return an `<li>` from `renderItem`. The preview's `data-slot` is now `item-media`, not `file-item-preview`. Adding `file-field` installs `item` too.

In gray themes, the default one included, primary text is now the strong gray of a solid primary button. It was the color of muted text, so soft, outline, ghost and link buttons, badges and tags looked disabled beside neutral ones. Progress and Meter fills, Timeline and Stepper marks, and the bars in Sidebar and the trees follow it. Focus outlines and themes with a colored primary look as before.

Button's `link` look is underlined at rest in every theme, and more heavily on hover, so it stands out in text and on phones without relying on color. PartialDateField's Change button takes this look.

`NavigationTree` is for browsing links in folders that open and close. Each row is a real link that goes through the app's router, the folders above the current page open by themselves, and a folder can load as it opens, say it couldn't and be tried again. Every key works from a link, focus keeps its place when rows load or go, and it holds thousands of rows inside React Aria's `Virtualizer`.

Sidebar's current item has a bar at its start, since its fill was as faint as a hovered item's, and a nested one has heavier text too. A closed group, or an item in icon mode, has a dot while the current page is hidden inside it. A long name on a nested button is now cut short instead of running past the sidebar. To leave the bar out, pass `className="current:before:hidden"` to the item.

Sidebar's files moved into their own folder, and six are now three. The menu and group parts come from `navigation/sidebar/sidebar-menu`, and the other parts, `SidebarProvider` and `useSidebar` included, from `navigation/sidebar/sidebar`. To update, add `sidebar` again with `--overwrite`, change every import, and delete the old `sidebar.tsx`, `sidebar-provider.tsx`, `sidebar-trigger.tsx`, `sidebar-layout.tsx`, `sidebar-group.tsx` and `sidebar-menu.tsx` from your `navigation` folder. Change them all together: an old part that uses the sidebar's state fails beside new ones with "useSidebar needs a SidebarProvider.", but an old collapsible `SidebarGroup` gives no error and, when closed, hides its items in icon mode. Helpers the parts share, such as `sidebarStrings`, `mobileQuery` and `useSidebarLayout`, are now internal. The move doesn't change how Sidebar looks or works.

Sidebar's menu and group parts work without a sidebar or a `SidebarProvider`, as the list of pages beside an app's settings. Its links and buttons threw there before. On the page they take its colors rather than the sidebar's, which a theme can set apart; to recolor one there, set `--accent` above it, or `--sidebar-accent` on the group or menu itself. In a sidebar painted unlike the page, a menu button with `variant="outline"`, its badge and its action now take the page's text color, since its fill is the page's.

Focus outlines inside Sidebar take `--sidebar-ring`, so they show in a sidebar painted unlike its page. Our themes give it the same color as `--ring`; if yours changes only `--ring`, set `--sidebar-ring` too. The dot on a closed group or item follows the text beside it. The docs show the colors to set for such a sidebar, the current page's bar included.

`Tree` is for choosing from folders within folders, one item at a time or several with checkboxes. It opens to what's already selected, marks a closed folder that holds something selected, and can hold folders that only open. Folders load as they open, say when they couldn't and can be tried again, as in `NavigationTree`.

### Fixed

A disabled Combobox's value is no longer sent with its form, as with every other field and a native control. To keep a Combobox from changing and still send its value, set `isReadOnly`.

A Drawer finishes closing when its focused button turns disabled on the way, as a Save button or a day in a phone's DatePicker does. In Chrome it stayed over the page, and nothing under it could be clicked.

A Drawer that an app opens again while it's still closing comes back to where it was. Before, it closed again on its own, and in Chrome it could stay off screen over the page, where nothing under it could be clicked.

A Drawer finishes opening and closing when something interrupts its slide, such as an update or a scroll while it moves. Before, one stopped as it opened could stay at the edge of the screen with the page behind it blocked, and `Escape` didn't close it.

A Drawer swiped away from one of its `snapPoints` closes, and calls `onOpenChange`. Before, on a phone it was left off screen with the page behind it blocked. One whose `isOpen` stays `true` after a swipe slides back, where it was left off screen too.

Text that was too faint in Catppuccin's light theme now reaches 4.5:1. Unselected tabs take the muted text color, as they did in dark mode, so they're a little darker in every light theme. Sidebar's group labels get their strength from the theme's new `--sidebar-label-opacity`, which only Catppuccin light raises; to get it, add your Catppuccin theme item again, or `themes` if you switch themes at runtime. The box behind a shortcut key in a tooltip is slightly fainter in light themes.

Gray themes, the default one included, show their soft primary fills: the days inside a calendar range, soft primary buttons, badges and tags, and a file field while you drag a file over it. In dark mode the color was the page's own, so a range calendar on the page had no highlight between its ends. Themes with a colored primary keep their fills. In every theme, days inside a range now have the same text color as the days around them.

In a Sidebar group that opens and has a `SidebarGroupAction`, the chevron and the action sit side by side. They were drawn on top of each other. The action is now 24px wide instead of 20, so a pointer hits it more easily beside the label, with its icon where it was. If you moved the action or padded the label to keep them apart, remove those classes.

## 0.19.0 (2026-12-31)

### Added

`DateField` and the date pickers copy and paste. A paste reads a date in any usual form, such as `3/14/2026` or `March 14, 2026`, in the field's own order, or a number alone into the focused segment. A copy from the keyboard takes the whole date. `TimeField` copies its time and takes a number for one segment.

`DatePicker` and `DateRangePicker` open their calendar in a `Drawer` on phones and most tablets held sideways, titled with the field's label, with one month and days that fill the width. A picker with a time now stays open after a day is picked, on every screen, so the time can be changed too; the day is saved at once, as before, and `shouldCloseOnSelect` closes the picker instead. `DatePickerContent` takes a `title` for the drawer and no longer takes `isOpen`, `defaultOpen` or `onOpenChange`, which belong on the picker, and `useMediaQuery` is its own `media-query` item. `Drawer` keeps a text field above an iPhone's keyboard whether or not Safari scrolls the page for it, and no longer stays open when it closes as the keyboard goes.

### Fixed

`Sidebar` and `Resizable` no longer make React log "The result of getSnapshot should be cached" in development when saving their state lands during a render.

## 0.18.0 (2026-12-30)

### Added

`Calendar`, `RangeCalendar` and the date pickers' `calendarProps` take `cellDetail`, text a screen reader reads after a day's date: "Saturday, March 14, 2026, $129". Use it for anything `renderCell` shows, such as a price or a dot, which only sighted people got. `CalendarCell` takes `detail` for a grid of your own.

`PartialDateField` takes a date someone may know only in part. It reads a year, a month and a year, a month and a day or a whole date typed any usual way, in the user's language or English, and shows what it understood. When two dates fit, as with `3/4/1902`, it asks instead of picking one. Its value holds the text and the date, and `read` lets an app add words of its own, such as `about`.

The reader installs without the field, as `read-date`, for imports and servers.

### Fixed

`Combobox` on phones: the list hides while its field is behind the on-screen keyboard, where it stayed on the page alone. On any screen, the list moves to the side of the field with more room and fits it once a scroll stops, where one above its field could run off the top. It no longer jumps while you scroll.

Components look right in a left-to-right part of a right-to-left page. A selected `Switch`'s thumb slid out of its track there, and the arrows in `Calendar`, `Pagination`, `Breadcrumb`, `Carousel`, menus and the data table pointed backwards.

Tailwind's `rtl:` and `ltr:` now follow the nearest `dir="ltr"` or `dir="rtl"`, in your own classes too, but not `dir="auto"`. Updating any component installs this. If you define your own `rtl` or `ltr` variant, move it below ours.

A long Combobox or Select list scrolled to its end no longer jumps back when the window resizes, as when a phone's keyboard opens. In Safari and Firefox, the same is fixed for a Popover, and a table row opened by `linkedRowId` shows its focus ring. In Firefox, a toast that takes keyboard focus scrolls fully into view.

A press near the edge of a date or time field, or in the space before its first part, selects the month, day or other part beside it, not another one. The spaces between a date's parts show, as in `4/15/1910, 9:05 AM`. A `DateSegment`'s focus fill is now its `::before`, so a `focus:bg-*` of your own becomes `focus:before:bg-*`.

A sidebar menu's action button is 24px square on wide screens, up from 20px, and it and the badge sit at the middle of a large menu button.

A guide to [uncertain dates](https://ui.oakoss.dev/docs/guides/uncertain-dates) shows `PartialDateField` reading `about 1902`, `before 1900` and `between 1880 and 1885`, and how to save, search and export them.

## 0.17.0 (2026-12-28)

### Added

A Combobox option with `onAction` keeps the typed text and an option the action chooses. They used to be cleared as the list closed, so an "Add" option left the field empty. The list now stays open until an option is chosen, `Escape` is pressed or focus leaves the field, and Tab no longer runs the action.

Combobox says when a search fails. It used to keep showing the previous search's results, or "No results". Pass `onRetry` for a Try again row that keeps what was typed; a failed next page gets one too. While the first results load, the list shows a spinner instead of "No results".

New Item List: Items as a list or as cards that open as real links, or are chosen with a checkbox each while your app asks for a choice. `maxSelected` limits how many, and the list says so on screen and to screen readers. When a row is deleted, focus moves to the nearest one left.

Combobox, Select and menu options take `media`, an avatar or icon before the name and description. A long word in an option now breaks instead of running off the side, and a menu with a long item stays on a phone's screen. A Select with several choices lists them on one line instead of stacking them past its button.

Searching matches each typed word, in any order: "mary mit" and "smith mary" find Mary Smith. It works in Combobox, Command, and the data table's search and filter options, and in table columns that use the `includesString` filter. A filter function of your own is unchanged.

### Fixed

The docs' instructions for agents say to build from existing components first, and to name the missing ability rather than ask for a new component.

New guides in the docs: Choosing a component, by what someone is trying to do, and Picking from a long list, with a search that fails and recovers and a way to add someone who isn't there.

Scrolling the page no longer closes a Combobox's list and clears what was typed. The list stays with its field.

Combobox, Command and the data table's search and filter options ignore extra spaces in the typed text. Phone keyboards add one after a word they suggest, which left the list saying "No results".

In Windows High Contrast, only the focused control has an outline. Every button, field, tab, day and menu item used to have one all the time, which doubled its border and made focus hard to find.

## 0.16.0 (2026-12-27)

### Added

Stepper shows the steps of a task your app moves through, such as an import. Each step says in words whether it is completed, current, in progress, not started or needs attention, and finished ones can link back. Where the steps do not fit, it shows "Step 2 of 5" and the current one.

Toolbar puts related controls in a bar with one Tab stop: arrow keys, Home and End move between them, and Tab comes back to the one last used. A Button inside that disables itself, such as Zoom out at its limit, keeps focus. One `size` sets the Buttons, Toggles and Toggle Groups inside, and `variant="floating"` raises the bar over content such as an image.

### Fixed

Data Table's bar for selected rows uses the new Toolbar, so pressing Tab to leave it no longer opens the last button's tooltip for a moment. Its Buttons keep focus when they disable themselves. It takes `div` props now, so `orientation`, `render`, a function `style` and `slot={null}` are gone.

Toggle and Toggle Group take the `size` of an Action Group, Button Group or Input Group addon around them, as Button does, unless they set their own.

## 0.15.0 (2026-12-26)

### Added

Copy Button copies text, shows a tick or a warning for two seconds, and has screen readers say which. `useCopy` does the same for a menu item or another control. `announce()` has a screen reader say any short message, from anywhere in the app and while a dialog is open.

Description List shows labels and their values as an HTML description list, for the facts about one thing. `orientation="horizontal"` puts the labels beside their values in one shared column, and stacks them on phones. A label can have several values, and long ones wrap.

File Field chooses files with a button, a drop or a paste. It takes one file or several, refuses by type, size or number while keeping the rest, lists what's chosen with photo previews, and works in a Form. `renderItem` puts an app's own upload progress in each row. A missing file's message is a new key, `fileField`, in the `required` strings.

### Fixed

Long labels in a vertical Button Group wrap instead of running past the container. The docs show the classes that do the same in a horizontal one.

A field laid out by its children now shows `requiredLabel`, or your app's wording from `StringsProvider`, when it's left empty under the browser's own validation. It showed the browser's message instead. Date and time fields show their own message there too, such as "Enter a date."

## 0.14.0 (2026-12-26)

### Added

Action Group lays out related buttons with equal widths, and stacks them all when the row does not fit. It measures its own labels and space, so there is no breakpoint to set, and long labels wrap once stacked. `align` places the row and `size` sets its Buttons. With `fullWidth`, the buttons fill the space in equal pairs, and an odd first one gets a line of its own.

Timeline shows dated events in order beside a line. The line is solid, dashed or left out between any two events, and markers are solid, hollow or an icon, so an uncertain date or a gap doesn't look settled. Dates wrap in a shared column.

### Fixed

The footers of Dialog, Alert Dialog, Sheet and Drawer keep their buttons in the order you write them on a phone, so the keyboard reaches them the way they read. The buttons fill the width side by side, and stack when they don't fit. Before, they stacked with the last button on top, against the focus order. A small Alert Dialog keeps its two columns. A label too long for the footer wraps, and on wider screens so do buttons that don't fit in the row.

## 0.13.0 (2026-12-25)

### Added

`SelectRoot` and `ComboboxRoot` wrap a custom layout, in place of React Aria's `Select` and `ComboBox`. With them a required field left empty shows its error under aria validation, `errorTiming` works, and `requiredLabel` words the error. Layouts on React Aria's own keep working as they do now, without that error.

Translate or reword the components' own text once for the whole app with `StringsProvider`. It covers the text every component adds, a prop still wins, and `satisfies OakossUiStrings` makes TypeScript report any string you leave out. The Localization guide has the strings to copy, and examples for Paraglide and i18next; the Strings page says where each one shows. Data Table now writes its counts with separators, such as "12,500 selected".

### Fixed

A Button with a long, translated or enlarged label can wrap instead of running off a phone's screen: pass `className="max-w-full whitespace-normal"`, and the button grows with its label. A link styled with `buttonStyles` takes the same classes. Labels keep one line by default. A Button's height is now a minimum, so making one shorter than its size takes `min-h-*` as well as `h-*`, and content taller than a line of text, such as an avatar, can make one taller.

Submitting a Form whose first error is in a closed Accordion or Collapsible opens the section and focuses the field, under native and aria validation. Before, a field there was skipped, and with no other error the submit did nothing the user could see. An error in something the form can't open is read out if no other field can take focus.

Form now installs a second file, `form-invalid.ts`, beside `form.tsx`. It holds the code that finds, shows and reads out invalid fields. Your imports don't change.

Submitting a Form whose first error is in an unselected tab that stays mounted (`shouldForceMount`) selects the tab and focuses the field, which was skipped before. Take the new Tabs along with Form.

Submitting a Form with errors no longer sends screen readers a second announcement, often about a different field than the one it focuses.

The focus outline of a field with buttons or text beside its input, such as Combobox, Number Field and Search Field, always goes around the whole field. On an iPhone it could shrink to a square around the text box.

Clicking or tapping a button or link below a field no longer does nothing when leaving the field shows or clears its error. The message waits for the press to end before it takes up space.

A required Number Field that joins a form from outside, through `form`, blocks the submit while it's empty, under the browser's own validation.

Number Field empties when a keyboard shortcut submits the form over a partial entry such as "-", and a required one shows its error. Under the browser's own validation, that also stops the submit. The form already sent an empty value, but the field put its last number back, so a saved number could be cleared with nothing to show it.

NumberField keeps the right number. Compact, scientific and engineering `notation`, and `numberingSystem`, in `formatOptions` lost it: 2.5M turned into 0 on a step, and 7K into 7. They no longer type-check, and the field shows the whole number in the locale's digits. Options typed `Intl.NumberFormatOptions` need the new `NumberFieldFormat` type, and a wrapper needs this `NumberFieldProps` rather than React Aria's.

Tooltip, Popover and everything built on them (menus, selects, comboboxes, date pickers, hover cards) slide along with their trigger when it moves while they're open, such as when content loads above it. They stayed behind unless something resized. Popovers, menus and lists also keep their full height on iPhone and iPad, where they could shrink to an empty sliver while the page was zoomed in or the keyboard was open. The code sits in `use-overlay-open`, which Popover now installs too, so take the new copy of that hook when you update.

Dropdown Menu and Context Menu submenus stay on screen when neither side has room, such as on a small phone or a zoomed page: they open below or above their item instead of running off the page. One that fits beside its item without wrapping opens there as before.

Fields use 16px text on touch screens, so Safari on iPhone and iPad no longer zooms the page when you tap one. It covers text fields, textareas, native selects, date and time fields, comboboxes, number and search fields and Command. Desktop sizes don't change. If you pass a larger text size to `Input` or `Textarea`, set it for touch too, such as `text-lg pointer-coarse:text-lg`.

## 0.12.0 (2026-12-23)

### Added

Drawer is a new component: a panel that slides up from the bottom of the screen and closes with a swipe, its close button, Escape or a press outside, built on React Aria's Sheet. Give it `snapPoints` and it stops at several heights, which a swipe or its handle steps through; the handle is a button then, so the keyboard reaches every height too. It installs react-aria-components 1.23 or later. Sheet stays the panel for the other edges.

## 0.11.1 (2026-12-21)

### Fixed

Components list exactly the items and packages their files import. 63 drop the `cn` they reach through `cx`, Data Table Filters drops Select, and Popover, Command and Sidebar list the Button, Input and Dialog they import. Every install is unchanged except Resizable's, which no longer installs `tailwind-variants`, since nothing it installs uses it.

Components type check in apps that turn on `exactOptionalPropertyTypes`, and in apps that build declaration files: optional props accept an explicit `undefined`, values passed on to React Aria leave out undefined ones, and hooks whose inferred types named React Aria or Embla internals declare their return types. Sidebar Trigger's type now rejects `aria-labelledby` and `aria-controls`, and Sidebar Rail's `aria-labelledby`, which they always replaced. The installation page says to remove `lucide-react` when you use another icon library.

## 0.11.0 (2026-12-21)

### Added

Components need React 19.2 or later: the react and react-dom peer ranges are now ^19.2.0, since components read their latest values from effects with useEffectEvent. The use-latest, use-css-vars and use-media-query hooks are gone: an app that installed them can delete them once it updates the components that used them.

Form and the fields now share their validation code through one field-validation item instead of copying it into each: add form or any field and shadcn installs it, so installing Form now also installs Field. use-missing-on-submit is merged into use-field-validation, value-missing and use-required-value into the report-value-missing component file, and Form's use-focus-invalid and use-announce-errors into form.tsx, which now exports useFocusInvalid; useAnnounceErrors is internal to Form. To update, add the components you use again with --overwrite (Form, CheckboxGroup, TextField, NumberField, SearchField, Checkbox, Switch and InputOTP import the deleted files, so re-add them too if you use them), then delete hooks/use-missing-on-submit.ts, lib/value-missing.ts, hooks/use-required-value.ts, hooks/use-focus-invalid.ts and hooks/use-announce-errors.ts; a kept copy still works but no longer gets fixes. An app that imports useFocusInvalid imports it from the form component instead; firstInvalidField is no longer exported.

Toast keeps all its files in its own folder: the store, stack logic and hooks move from lib/toast/ and hooks/ into components/ui/feedback/toast/, merged into toast-store.ts, toast-core.ts and use-toast.ts, and toast-body.tsx and toast-buttons.tsx merge into toast-item.tsx. toast() still comes from the toast component, which now also exports ToastStore, ToastCloseReason, toasterInset and toastPeek; the toastStore singleton is in toast-store.ts and option types such as ToastOptions are in toast-core.ts. To update, add toast again with --overwrite, point any import from lib/toast/ at those files, then delete the lib/toast/ folder, hooks/use-toast-lifecycle.ts, hooks/use-toast-region.ts, hooks/use-toast-stack.ts, hooks/use-toast-swipe.ts, and toast-body.tsx and toast-buttons.tsx beside the toast component. Search your code for lib/toast/ afterwards: the old lib/toast/toast-api.ts holds its own store, so a toast() call that still reaches it typechecks and shows nothing.

Data Table keeps all its files in its own folder, `components/ui/data/data-table/`: its hooks merge into `use-data-table.ts` and its lib files into `data-table-core.ts` beside the components, and `data-table.tsx` now also exports what apps imported from `hooks/` and `lib/` (`useDataTable`, `useDataTableContext`, `selectedRows`, `dataTableQuery`, `dataTableMatch`, `selectionTest`, `isAllMatching`, `noSelection` and their types). To update, add `data-table` (and `data-table-filters`, if you use it) again with `--overwrite`, change imports from `components/ui/data/data-table-*`, `hooks/use-data-table*` and `lib/data-table-*` to the files in `components/ui/data/data-table/`, then delete the old `data-table*` files in `components/ui/data/`, `hooks/use-data-table.ts`, `use-data-table-filters.ts`, `use-data-table-selection.ts`, `use-data-table-state.ts` and `lib/data-table-headers.ts`, `data-table-query.ts`, `data-table-selection.ts`, `data-table-state.ts` and `data-table-status.ts`. Search your code for the old paths afterwards: a kept `hooks/use-data-table.ts` holds its own `DataTableContext`, so while it and the old files it imports are kept, components that import it still typecheck, but throw "Data table parts render inside a DataTable." even inside the new `DataTable`.

Data Table's components merge into four files in `components/ui/data/data-table/`: `data-table.tsx` (the table, its header, announcer and `DataTableViewOptions`), `data-table-cells.tsx` (the column helpers and the body), `data-table-controls.tsx` (`DataTablePagination` and `DataTableActionBar`) and, for the `data-table-filters` item, `data-table-filters.tsx` (`DataTableSearch`, `DataTableFacetedFilter` and `DataTableFilterChips`). To update, add `data-table` (and `data-table-filters`) again with `--overwrite`, import `DataTableViewOptions` from `data-table`, column helpers from `data-table-cells`, pagination and the action bar from `data-table-controls` and the filters from `data-table-filters`, then delete `data-table-action-bar.tsx`, `data-table-announcer.tsx`, `data-table-body.tsx`, `data-table-columns.tsx`, `data-table-header.tsx`, `data-table-pagination.tsx`, `data-table-view-options.tsx`, `data-table-search.tsx`, `data-table-faceted-filter.tsx` and `data-table-filter-chips.tsx` from that folder.

Chart keeps all its files in its own folder, `components/ui/data/chart/`, as four: `chart.tsx` (`ChartContainer`, `ChartPlot`, the plot states and `ChartTooltipContent`), `chart-legend.tsx` (`ChartLegend` and `ChartTable`), `use-chart.ts` (the hooks, `use-stable-value` included) and `chart-core.ts` (series, definition, tooltip and table helpers, and `ChartConfig`). `chart.tsx` now also exports `useChart`, `useChartFormatter`, `ChartFormatOptions`, `ChartFormatter`, `ChartConfig`, `chartColor`, `chartSeriesStates` and `chartBarStates`. To update, add `chart` again with `--overwrite`, import from `components/ui/data/chart/chart` (or `chart-legend` for `ChartLegend` and `ChartTable`), then delete `components/ui/data/chart.tsx`, `chart-legend.tsx`, `chart-plot-state.tsx`, `chart-table.tsx` and `chart-tooltip-content.tsx`, `hooks/use-chart.ts`, `use-chart-container.ts`, `use-chart-formatter.ts`, `use-chart-plot.ts` and `use-stable-value.ts`, and `lib/chart-series.ts`, `chart-definition.ts`, `chart-tooltip.ts` and `chart-table-model.ts`. Search your code for the old paths afterwards: a kept `hooks/use-chart.ts` holds its own `ChartContext`, so while it and the old files it imports are kept, components that import it still typecheck, but throw "Chart parts must be used within a ChartContainer" even inside the new `ChartContainer`.

Shared code that items copied now installs once. `collection` (`lib/collection.ts`) is the empty state and item text that Combobox, Select, Tag Group, Dropdown Menu, Context Menu and Command share; `cookie-state` (`hooks/use-cookie-state.ts`, now with `useCookie` and `writeCookie`) is what Sidebar and Resizable remember with; `overlay-open` (`hooks/use-overlay-open.ts`) is what Tooltip and Hover Card share. Combobox, Input OTP and Carousel now hold their own one-off hooks. To update, add the items you use again with `--overwrite`, then delete `lib/empty-state.ts`, `lib/text-value.ts`, `lib/cookies.ts`, `hooks/use-delayed.ts`, `hooks/use-otp-paste.ts` and `hooks/use-carousel-state.ts`; an earlier Resizable imports `lib/cookies.ts`, so re-add Resizable before deleting it. Import `emptyState` and `itemTextValue` from `lib/collection`, and `writeCookie` from `hooks/use-cookie-state`, which reads a cookie through its new `useCookie` hook instead of `readCookie`. The carousel, OTP paste and delayed-spinner hooks are no longer exported; if your own code imports them, keep your copy of that file.

Field Validation ships two files: `hooks/use-field-validation.ts` (error timing, submit attempts and Form's pending state, replacing `hooks/use-error-timing.ts` and `lib/form-controls.ts`) and the `report-value-missing` component file, which now also holds `useFieldRequirement` and its types from `hooks/use-field-requirement.ts`. `formControls` and `isNode` are no longer exported, and `isHTMLElement` is renamed `isHTMLOrSVGElement`. To update, add Form and every field you use again with `--overwrite`, then delete the three old files; a field left on them doesn't get Form's `errorTiming` or its pending state.

Calendar keeps its day cells in `calendar.tsx`: `CalendarCell` and `CalendarGrid` are exported from there as before, and `components/ui/inputs/calendar-cell.tsx` is gone. To update, add Calendar (or any date picker) again with `--overwrite`, then delete `calendar-cell.tsx`; a kept copy holds no state, so it's only dead code.

Components carry their shared class recipes (focus rings, field surface, list item, state layer, joined groups, target size) in their own files instead of importing `lib/recipes.ts`, which is gone; the classes they render don't change. To update, add your components again with `--overwrite`, then delete `lib/recipes.ts`; it holds no state, so a kept copy is only dead code.

Components install the class helpers `lib/cx.ts` and `lib/cn-config.ts` through one shared `cx` item instead of each copying them; the files and their paths don't change, so there is nothing to delete.

Components that use `isEmptyNode` install `lib/empty-node.ts` through one shared `empty-node` item instead of copying it; the file and its path don't change.

Dialog, Resizable, Scroll Area, Table and Sidebar install `hooks/use-scroll-region.ts` through one shared `scroll-region` item instead of copying it; the file and its path don't change.

Components install `components/icons.tsx` and `components/icon-placeholder.tsx` through one shared `icons` item instead of copying them; the files and their paths don't change.

Combobox, Select and Data Table Filters install `ui/inputs/list-box.tsx` through one shared `list-box` item instead of copying it; the file and its path don't change.

Dropdown Menu, Context Menu and Command install `ui/overlays/menu.tsx` and `ui/overlays/menu-item.tsx` through shared `menu` and `menu-item` items instead of copying them; Command takes only `menu-item`, and the files and their paths don't change.

## 0.10.0 (2026-12-15)

### Added

Fields under aria validation show their errors once the user commits a value (leaves a typed field, or picks an option, date or box) or submits, not at the first keystroke; once shown, they clear and return as the value changes. `errorTiming` on `Form` or a field picks `"commit"` (the default), `"change"` or `"submit"`. An `isInvalid` you pass, and `Form`'s `validationErrors` for a field, still show at once. To keep showing errors as the user types, set `errorTiming="change"`.

`Form` announces, through a polite live region, an error that shows after the user has left its field, with the field's label, so screen reader users hear it after moving on. Errors a submit shows aren't announced, since focus moves to the first one; with `focusInvalid={false}`, the first is read out instead. The `Form` must use `validationBehavior="aria"`.

## 0.9.0 (2026-12-14)

### Added

Select, Combobox, DatePicker, DateRangePicker, DateField and TimeField report a missing value when required: under validationBehavior="aria" an empty required field shows its error after a submit attempt that finds it empty, as RadioGroup and CheckboxGroup do, where React Aria showed none. Each adds requiredLabel ("Select an option.", "Enter a date.", "Enter a date range.", "Enter a time."), which in native validation also words the browser's missing-value error, and takes a ref. The items install the new `report-value-missing` component with the `use-field-requirement`, `use-missing-on-submit` and `use-latest` hooks and the `form-controls` and `value-missing` helpers, and depend on `react-aria`; Combobox also installs `use-delayed`.

Add Form: after a submit attempt it focuses the first invalid field, including errors from a server or a form library that arrive later. Pass `isPending` while your submit runs, or use a React action: its submit buttons show it, and it ignores another submit until it ends. A submit Button now turns pending by itself while its form's React action runs.

Under aria validation, an empty required TextField, TextareaField, SearchField, NumberField, InputOTP, Checkbox or Switch now shows an error once a submit attempt finds it empty, so Form can take the user to it. A new requiredLabel prop words that error, and under native validation rewords the browser's message. Each field but InputOTP also takes a ref to its root. Read-only required fields report no missing value, since their user can't fill them; RadioGroup and CheckboxGroup, which reported one in 0.8.0, now don't.

### Fixed

Required fields no longer show a missing-value error after a submit by a `formNoValidate` button, such as Save draft, under aria validation.

The TanStack Form guide passes isSubmitting to Form's isPending through a form component, so its submit buttons show the submit running and the form ignores a second submit while it does.

## 0.8.0 (2026-12-13)

### Added

chartColor returns undefined for a config with no series, so its return type now includes undefined. The chart item installs a new `use-stable-value` hook.

Select: text in `start` and `end` now joins the trigger's accessible name after the label ("Fruit Ship to: Apple incl. tax"), instead of its description, so the name holds what the trigger shows.

### Fixed

CalendarMonthYearSelect names its month and year dropdowns with the slots month and year, so a SelectContext with slots can set one of them.

CalendarMonthYearSelect's pickers take isDisabled from a SelectContext when the calendar itself isn't disabled.

Sidebar menu skeletons take their varied widths from their item's position in its list, so they render the same every time; place each in its own `SidebarMenuItem` or `SidebarMenuSubItem`.

Data table: the faceted filter trigger's visible text now matches its accessible name, so axe's Label in Name check passes.

Checkbox Group: the item now needs react-aria-components 1.23 or later, where a group's boxes follow its `validationBehavior`.

Required CheckboxGroup and RadioGroup under aria validation show their required error only after a submit attempt that finds them empty, and clear when an option is chosen, the form resets, or a later submit finds them filled. RadioGroup now reports it at all (it never did), adds requiredLabel ("Select an option."), and in native validation words the radios' missing-value error with it. A blank requiredLabel on either group now falls back to its default instead of showing an empty error. Both items install the new `use-missing-on-submit` hook (with `use-latest`) and `value-missing` helper, and both now depend on `react-aria`.

Select's trigger and IconPlaceholder no longer log console warnings; axe's nested-interactive rule reports a focusable element in a Select trigger instead.

## 0.7.0 (2026-11-02)

### Added

Add Chart: TanStack Charts in a figure with a visible title and description, theme colors, and shadcn's tooltip indicators with values formatted in the app's locale.

Add ChartLegend: a toolbar of toggles that hides a chart's series without moving its axes and highlights one on hover or focus, with chartColor building the series' color scale from ChartConfig.

Chart: ChartTable shows the plotted values behind a disclosure; ChartPlot takes loading, error and empty states, marks focus with a ring that holds 3:1 on any series color (chartBarStates outlines bars), speaks the tooltip in the app's locale, announces focus without a tooltip, and Escape hides the tooltip.

`--chart-1` to `--chart-5` are a categorical palette apart from the primary color, with light and dark steps that reach 3:1 on every surface and stay distinct under color blindness. Catppuccin uses its own colors for the same hues, and a sixth series takes the muted gray.

Chart legends and locale ticks work without wiring: ChartPlot fills the legend's colors and dimming, ChartContainer holds the hidden series (hiddenSeries, defaultHiddenSeries, onHiddenSeriesChange) and a shared number and date format, and numeric axes format their ticks in the app's locale. ChartLegend is interactive by default (isStatic for a list) and drops its hidden and onHiddenChange props: move them to ChartContainer as hiddenSeries and onHiddenSeriesChange, and drop color and states from definitions that only set them for the legend. A definition that keeps its own color passes useChart().hidden to chartColor, or its legend takes isStatic.

## 0.6.0 (2026-10-24)

### Added

Add Sidebar: a composable app sidebar that collapses off-canvas or to icons, remembers its state in a cookie, toggles with Cmd or Ctrl+B and becomes a sheet on phones. A named sidebar is a navigation landmark with the current page marked.

Add a Data Table on TanStack Table: sorting by one or several columns, page and range selection, pagination, a column menu, loading, empty and error states, live announcements, server mode with a query helper, and column presets.

Add Data Table filters: a debounced search, faceted value filters with counts, and active filter chips with Reset; the no-results state offers Clear filters, and the table's controls take the neutral intent.

Data Table can select every row a filter matches, with a sticky action bar for the count and bulk actions. The selection slice replaces rowSelection: pass state.selection and onSelectionChange, either { ids } or { all, except }. The pager no longer shows the selected count; add <DataTableActionBar /> between DataTableContent and DataTablePagination to keep it.

Tabs: in the line look, the line slides to the selected tab and sizes to it, or jumps there under reduced motion. The line is now its own element, data-slot="tabs-indicator", rather than the tab's ::after; restyle it through that slot.

Resizable: panels that share a space, with named window-splitter handles that resize them by pointer or keyboard, built on react-resizable-panels. Handles have a 24px drag area (44px on touch), scrolling panels are focusable only while they overflow, and persistKey keeps the layout in a cookie.

Button takes a `ref` to its `<button>`.

Add Carousel, on Embla: a named carousel region of slides named "n of m", slides out of view kept out of the tab order and the accessibility tree, an announcement of the slides on screen once it comes to rest, Previous and Next that hand focus over at the ends, steps that jump under reduced motion, and nested carousels that drag on their own.

Add Input OTP, on input-otp and React Aria's TextField: one real input with the one-time-code hint behind slots hidden from assistive tech, labels, descriptions and errors, digit or letter codes (letters kept in capitals, with a text keyboard), pasted codes cleaned of spaces and dashes, slot placeholders, sizes and groups, a ref to the input, a CSP nonce, room for password managers' icons, and codes kept left to right in every language.

Add Toast: call toast() from anywhere and a Toaster renders it, announced through a live region without taking focus. Toasts show at the top or bottom edge, placed by reading direction, pause while hovered, focused or hidden, stay at least 5 seconds, and update in place by id. Actions show a pending state, toast.promise follows a promise from loading to its result, and the Toaster stays reachable over an open Dialog.

Toast: the Toaster stacks its toasts, newest in front with the next two peeking behind, and opens the stack on hover, focus or a tap. `visible` (default 3) sets how many it shows, `limit` (default 10) how many it keeps, and `isExpanded` keeps it open. Touch and pen swipe a toast away toward the stack's side or the edge it's aligned to. On phones the stack spans the screen, clears safe-area insets and the on-screen keyboard, and a stack taller than the screen scrolls.

Install releases from ui.oakoss.dev, which now hosts the registry with the docs. `npx shadcn@latest init https://ui.oakoss.dev/r/base.json` sets up the `@oakoss` registry in a new project, and components install as `@oakoss/<name>`; an existing project adds the registry to `components.json`, as the installation page shows. `/r/` serves the latest release; point the registry at `/v<version>/r/` to stay on one, with every registry dependency from that release. `oakoss/ui/<name>` installs from `main`.

### Fixed

Yellow and lime primaries stay yellow in dark mode: they fill at step 500 with dark text, as shadcn's accent themes do, instead of a dark olive at step 700. Light mode is unchanged, since shadcn's light yellow fails 3:1 against white.

Button stays full size while the dialog, popover or sheet it opens is open; it shrank to 97%, and a popover placed from it could land a pixel off.

Data Table: a column outside every column group gets one header spanning the group rows instead of empty header cells, which failed axe. An app told a stale selection has ended hears it once, even when it applies the selection late or rebuilds it each render. A selection of every matching row stays when a filter value comes back with its keys in another order, such as a range restored from a URL.

ScrollArea and DialogBody are tab stops only while their content overflows, and a named ScrollArea becomes a region on its own; both keep a ref passed to them. List, menu, popover and command popovers no longer scroll the page behind them when scrolled past their end.

Toast: a one-line toast now has even padding, with its icon, action and close button centered on the title's line; the close button no longer made it taller and left its text high. The close button's X now sits as far from the toast's end edge as the icon does from its start.

Toast: closing a toast in the stack now moves the ones behind it into its place as it fades, rather than after it's gone, and a collapsed stack brings the next toast to the front at once; a toast sliding into place is no longer cut off at the region's edge. A click into the stack, such as on a close button, no longer briefly shows the toasts waiting past `visible`; keyboard and screen-reader focus still show them.

The base item installs lucide-react, so a new project's icons typecheck.

## 0.5.0 (2026-10-18)

### Added

Date Field and Time Field: segmented inputs on React Aria's `DateField` and `TimeField`, with a label, description, error and `start` and `end` decorations inside the border. Each unit is its own segment, in the user's locale's order, digits and hour cycle; a focused segment fills with the accent color, red when the field is invalid, and the system's highlight color in Windows High Contrast. Segments of a long locale scroll rather than overflow. `granularity` is typed by the value, so a `CalendarDate` can't take an hour granularity, which React Aria throws on at render. Install with `npx shadcn@latest add oakoss/ui/date-field` or `oakoss/ui/time-field`.

Date Picker: a Date Field with a calendar trigger and our Calendar in a popover, placed under the field from its start edge and as wide as its months. `calendarProps` reaches the calendar's heading, footer, months, cells and loading state, so month and year dropdowns and presets work inside it. A date and time value adds a time field under the calendar, named by `timeLabel`. Install with `npx shadcn@latest add oakoss/ui/date-picker`.

Date Range Picker: start and end inputs that scroll together, with a range calendar in the same popover and start and end time fields when the value includes a time, named by `startTimeLabel` and `endTimeLabel`. A form gets each end from hidden inputs named by `startName` and `endName`. Install with `npx shadcn@latest add oakoss/ui/date-range-picker`.

Input Group takes its name from a React Aria field's group as well as its props, so a picker's input and trigger are announced as one group named by the label. In Windows High Contrast a disabled field inside an Input Group, such as a decorated Text Field, stays at full opacity and grays its decorations, where it faded before.

The docs add a Dates and Times guide, on converting values to and from strings and JavaScript dates, time zones and forms, and a date example in the TanStack Form guide.

Catppuccin theme family: install it with `npx shadcn@latest add oakoss/ui/theme-catppuccin` for Latte in light mode and Mocha in dark, or `theme-catppuccin-frappe` or `theme-catppuccin-macchiato` for the other dark flavors. Each accent's scale is generated from Catppuccin's published color, kept unchanged at the step nearest its lightness, with roles picked to pass WCAG AA in all four flavors; primary defaults to mauve and can be any of the 14 accents. The runtime `themes.css` adds Catppuccin's Latte and Mocha blocks, and a primary hue whose values differ between families is now scoped to each family, so the Mauve family's mauve primary moves to `[data-family='mauve'][data-primary='mauve']`.

Runtime theme switching for registry installs: `npx shadcn@latest add oakoss/ui/themes` installs `styles/themes.css`, with every theme family and primary color scoped by `data-family` and `data-primary`, and imports it from your stylesheet. The import suits Vite's `src/index.css`; with a stylesheet elsewhere, such as Next.js's `app/globals.css`, change it to `../styles/themes.css`. The bundle's selectors now repeat an attribute so they outrank the theme's `:root` and `.dark` wherever those sit.

### Fixed

Text Field, Search Field, Sheet and `cx` import their types with `import type`, so an installed copy no longer keeps a runtime import of a module it uses only for types.

## 0.4.0 (2026-10-16)

### Added

Add an installable theme item per family (`theme-<family>`), so `shadcn add oakoss/ui/theme-mauve` switches a project's colors.

Add Dropdown Menu and Context Menu, sharing menu parts with shortcuts, descriptions, checkbox and radio groups, destructive items, links and submenus. A Button that opens a menu or listbox stays full size while its popup is open, so the popup sits where it was placed.

Add Command, a searchable list of commands built on Autocomplete and the menu parts, inline or in a dialog, with groups, keywords, shortcuts and descriptions.

**Breaking:** `isEmptyNode` moves from Field to its own file. Import it from `@/lib/empty-node` instead of `@/components/ui/inputs/field`.

Alert: a callout with `AlertTitle`, `AlertDescription` and `AlertAction`, in neutral (the default), info, success, warning and destructive intents. Each colored intent shows an icon, hidden from screen readers, so the meaning isn't color alone; `icon` replaces it, and a value that renders nothing hides it. It has no role by default, where upstream's always announced itself with `role="alert"`; `role` takes `alert` for something urgent or `status` for a message that waits its turn. `AlertAction` sits after the text on a wide alert and below it on a narrow one, where upstream pinned it in the corner with a fixed space beside the text, and the layout follows the reading direction. Links in an alert are underlined, and the border keeps its edge in Windows High Contrast. Install with `npx shadcn@latest add oakoss/ui/alert`.

Badge: a short label or count in neutral, primary (the default), success, warning, destructive and info intents, each `solid`, `soft` or `outline`, the same `intent` and `variant` names as Button. A badge that's a link or button is React Aria's `Link` or `Button` with `badgeStyles`, which adds hover, press, focus, a disabled look and a 44×44 pointer target, and a plain badge has no hover style, where upstream's `ghost` and `link` variants gave one to any badge. Upstream's `render` prop is gone. Digits are tabular and text stays on one line, and a solid badge keeps its edge in Windows High Contrast. The docs map upstream's variants to these and show a count read whole by screen readers. Install with `npx shadcn@latest add oakoss/ui/badge`.

Progress: a bar on React Aria's `ProgressBar`. `label` renders the label and the value, formatted for the locale, above the track; children replace that layout, built from `ProgressLabel`, `ProgressValue` and `ProgressTrack`, where upstream rendered its children above a track it always added, so a hand-placed track drew twice. Intents color the fill with a color that keeps 3:1 against the track in light and dark. An indeterminate bar slides a short fill across the track in the reading direction, where upstream's was a full, static bar that looked finished, and with reduced motion the fill rests mid-track. A value arriving after an indeterminate bar starts the fill at that value. The fill takes the system's highlight color in Windows High Contrast. The item adds its animation to your stylesheet's `@theme inline`. Install with `npx shadcn@latest add oakoss/ui/progress`.

Tag Group: a labeled set of tags on React Aria's `TagGroup`, which the user can remove or select. `label`, `description`, `errorMessage` and `emptyLabel` (default "No tags") sit around the tags, which are its children or built from `items`. `onRemove` adds a 24px remove button to each tag, named "Remove" with the tag's text in the user's language, and Delete or Backspace removes the focused tag. Tags come in neutral (the default), primary, success, warning, destructive and info intents, soft at rest and solid when selected, so selection isn't color alone. A tag whose content isn't plain text needs `textValue`, checked by the types; a link tag is underlined; a long tag truncates under a width you set while its name stays whole; and the empty list shows the focus outline after the last removal. In Windows High Contrast a selected tag takes the system's selection colors and a disabled one its disabled color. Install with `npx shadcn@latest add oakoss/ui/tag-group`.

Meter: a value within a known range, such as storage used, on React Aria's `Meter`. It takes Progress's layout: `label` renders the label and the value, formatted for the locale, above the track, and children replace that layout, built from `MeterLabel`, `MeterValue` and `MeterTrack`. Each intent's fill keeps 3:1 against the track in light and dark, the fill slides to a new value, and it takes the system's highlight color in Windows High Contrast. The docs show units and computing an intent from thresholds. Install with `npx shadcn@latest add oakoss/ui/meter`.

Radio Group: the group's description and error now sit above the options, between the label and the list, so they're read before it. Text fields keep theirs below the input.

Number Field: a number input on React Aria's `NumberField`, formatted for the locale through `formatOptions` (currency, percent, units). `label`, `description` and `errorMessage` lay it out like Text Field, or children replace the layout, with `NumberFieldStepper` for the steppers. `steppers` places the buttons: `split` (the default) puts − before the value and + after it, `start` and `end` put the pair on one side, and `none` leaves them out. React Aria names each stepper for the field, translated, and keeps it out of the tab order; a stepper at a bound fades, the steppers stay square at every size and widen to 44px on phones, and in Windows High Contrast a disabled one takes the system's disabled color. Install with `npx shadcn@latest add oakoss/ui/number-field`.

Search Field: a search input on React Aria's `SearchField`, with a leading search icon and a clear button that appears once there's text. React Aria names the button "Clear search", translated, and keeps it out of the tab order, since Escape clears; it's hidden while the field is empty or read-only. Without a label or a name of its own, the field is named "Search". The on-screen keyboard's Enter key reads Search (`enterKeyHint`, overridable). `label`, `description`, `errorMessage`, `start` and `end` lay it out like Text Field, or children replace the layout, with `SearchFieldClear` for the button. Install with `npx shadcn@latest add oakoss/ui/search-field`.

Checkbox Group: checkboxes on React Aria's `CheckboxGroup`, with `CheckboxGroupItem` for each option. The group's `label` names it, and its `description` and error sit between the label and the options. `orientation` lays the options out vertically (the default) or in a row that wraps; `variant="card"` makes each whole option the click target; `targetSize` gives each box a 44px hit area. A required group's error defaults to "Select at least one option." (`requiredLabel`). Checkbox exports `CheckboxIndicator`, the box both share. Install with `npx shadcn@latest add oakoss/ui/checkbox-group`.

Calendar and RangeCalendar: date pickers on React Aria's `Calendar` and `RangeCalendar`, showing one or more months (`visibleMonths`) and always six weeks, so the height holds between months. Days are 36px and grow to 44px wherever a touch pointer is present; today has a dot, never a fill, so it shows inside a range. A range fills its ends and runs a band through the days between, outside-month days included. Unavailable days are struck through, `errorMessage` shows while invalid, `isLoading` fades the months behind a spinner, and `heading` and `footer` take content of your own, such as presets. In Windows High Contrast the selected day takes the system's selection colors. Install with `npx shadcn@latest add oakoss/ui/calendar`; `calendar-month-year-select` adds month and year dropdowns for the heading, which keep the month and day when the year list stops at `minValue` or `maxValue`, and are disabled with the calendar.

Add Table: a plain HTML table with optional sticky header and first column, compact and striped rows, end-aligned numbers, a selected-row style, and a scroll area that becomes a named, focusable region only when it overflows.

Table rows tint on hover only with the `interactive` prop. A row or cell marked `aria-current` takes a warm linked tint, a focused cell draws the focus ring, and scrolling pads by the sticky header and first column so a linked row lands clear of them. `--table-bg` can be set on any ancestor, digits have equal width across the table, and a selected row's tint is stronger in dark mode.

### Fixed

Select and Combobox options with an interpolated label, such as `Delete {count} files`, now filter and typeahead as one string, and a blank `textValue` falls back to the text label; choosing such an option fills Combobox's input with that text. A blank `emptyLabel` on Combobox shows an empty list instead of an unnamed option.

Tag Group, Select, Combobox, Dropdown Menu, Context Menu and Command render their empty label through a shared `lib/empty-state.ts`, which installs with each of them. Tag Group's empty label is now a block like the others'.

Input hides WebKit's built-in search clear button and decoration, so Command's input and the new Search Field show only their own. A Text Field with `type="search"` no longer shows the browser's clear button; `className="[&_input::-webkit-search-cancel-button]:block"` on the Text Field brings it back.

Combobox: a button in `start` or `end` keeps its own name, tab stop and action. It had taken the trigger's, so it was named "Show suggestions" and opened the list.

Select warns in the console when a start or end decoration holds a focusable element, which can't be reached inside its trigger button.

Select's and Combobox's lists stay inside the viewport when the field spans nearly its full width. A list as wide as the field stuck out past the screen's edge, which let the page scroll sideways; in Combobox, pressing ArrowDown then closed the list and cleared what was typed.

In forced colors, a checked and disabled Checkbox, Radio or Switch now grays out like a native disabled control instead of drawing the enabled selection colors, and Calendar's invalid selected day uses MarkText on its Mark fill, so its number stays readable in the light High Contrast palette. TagGroup drops a forced-colors class that changed nothing.

## 0.3.0 (2026-10-11)

### Added

Accordion: built on React Aria's `DisclosureGroup`, `Disclosure` and `DisclosurePanel`. Each trigger sits in a heading, level 3 by default and set with `headingLevel`, and is a 44px target with the focus outline, where upstream's used a box-shadow ring that forced colors drop. The panel animates its height, and a closed one stays findable with find-in-page. The single chevron turns over when open and follows the trigger's text color in Windows High Contrast, and right to left the label and chevron sit at the right ends, where upstream's stayed left-aligned. `allowsMultipleExpanded` keeps several sections open, and a Collapsible inside a section opens on its own rather than closing the section around it. Install with `npx shadcn@latest add oakoss/ui/accordion`.

Tabs: built on React Aria's `Tabs`, `TabList`, `Tab` and `TabPanel`, in a filled `default` look or `variant="line"`, horizontal or vertical. `Tabs` sets the look for all its parts. In Windows High Contrast the selected tab takes the system's selection colors and the line is a border, where upstream's selected tab looked like the others, and a disabled tab takes the system's disabled color. A panel with nothing focusable inside shows the focus outline, where upstream's showed none, and the vertical line sits on the side facing the panel right to left. Install with `npx shadcn@latest add oakoss/ui/tabs`.

Breadcrumb: built on React Aria's `Breadcrumbs`, `Breadcrumb` and `Link`, current page included. The `nav` takes the name React Aria gives the list, in the user's language, where upstream's was a hardcoded English "breadcrumb"; an `aria-label` on `Breadcrumb` replaces it. The last item is marked as the current page, semibold as well as darker so the cue isn't color alone, and leaves the Tab order, links show the focus outline only on keyboard focus, so Windows High Contrast draws no box around each, and the separator points the other way right to left. The ellipsis is decorative, where upstream's hid its "More" label inside a hidden element. Install with `npx shadcn@latest add oakoss/ui/breadcrumb`.

Pagination: page links are React Aria `Link`s styled as buttons, named "Page 2" through `pageLabel`. The current page, set with `isActive`, is semibold with a border that meets 3:1, where upstream's differed by a faint border alone, and takes the system's selection colors in Windows High Contrast. The `nav` is named by `label`, Previous and Next take `rel` and `isDisabled` and keep their visible text as their name, hiding it visually on small screens, where upstream's named them with a separate English `aria-label`, and the ellipsis is announced as "More pages". Page links are 44px targets spaced 8px apart so their hit areas don't overlap. The strings are props. Install with `npx shadcn@latest add oakoss/ui/pagination`.

ButtonGroup: a React Aria `Group` that joins its direct children, Buttons, inputs and `ButtonGroupText`, horizontally or vertically. Only direct children join, so a `Kbd` inside a button keeps its corners, where upstream's rules reached inside and stripped them, and the corners follow the reading direction, where upstream's were reversed right to left. A named group has the `group` role and an unnamed one `presentation`. `size` and `variant` on the group reach its Buttons, nested groups included, but not those in a popover or dialog opened from it, and children drop their 44px hit areas and don't shrink when pressed. `ButtonGroupSeparator` is border-drawn, so it stays visible in Windows High Contrast, where upstream's disappeared. Install with `npx shadcn@latest add oakoss/ui/button-group`.

Item: a row of media, title, description and actions in `md`, `sm` and `xs` sizes. `href` makes the title a React Aria `Link` stretched over the row, where upstream made the whole row a link, so the link's name is the title alone and buttons in the row stay valid and pressable. The title link follows any router, through React Aria's `RouterProvider` or a router's own link passed as `render`. `ItemGroup` is a list whose Items are its list items and `ItemSeparator` is hidden from screen readers, where upstream's group failed axe. The title truncates to one line, where upstream's wrapped, and takes `level` to become a heading; `href={undefined}` makes no link, where upstream rendered a fake one; media is decorative unless named; focus is an outline around the row; and in Windows High Contrast the default look stays borderless, where upstream drew a box around every row. Install with `npx shadcn@latest add oakoss/ui/item`.

Collapsible: a React Aria `Disclosure` whose panel animates its height like Accordion's, where upstream's snapped open. The trigger shows the focus outline and takes any button style. Install with `npx shadcn@latest add oakoss/ui/collapsible`.

Select: single or multiple selection from a list, built on React Aria's `Select`. Its children are the options, with `label`, `description`, `errors`, `errorMessage`, `placeholder` and `size` around the trigger, where upstream had no field props, and its own field example named the select "Fruits" while the label read "Favorite Fruit". Invalid styling follows React Aria's state, in a custom layout too, where upstream's keyed on an `aria-invalid` React Aria never sets, so its error border never showed. The trigger's hit area reaches 44px. An option's `description` describes it in the list and is hidden in the trigger, where upstream read it as part of the trigger's name. The list is at least the trigger's width, so long options aren't cut off, the trigger shows focus as an outline, the focused option takes the system's selection colors in Windows High Contrast, and spacing follows the reading direction. Sections draw their own dividers, where upstream's separator was an invalid child of the listbox. `selectionMode="multiple"` lists the picks in the user's language, and `start` and `end` put text or an icon inside the trigger. Install with `npx shadcn@latest add oakoss/ui/select`.

Combobox: a text input that filters a list of options as you type, built on React Aria's `ComboBox`. Its children are the options, with `label`, `description`, `errors`, `errorMessage`, `placeholder`, `size`, `start` and `end` around the input, where upstream had no field props. A function child needs `items` or `defaultItems`, checked by the types. A clear button appears once there's text, stays out of the Tab order, leaves focus in the input, and isn't shown on a disabled or read-only field; `clearLabel` names it, where upstream's name was fixed in English. A list with nothing matching says so inside the listbox, with `emptyLabel`. `loadingState` takes `useAsyncList`'s, showing a spinner in the field after 500ms, and `onLoadMore` fetches the next page as the list scrolls, which upstream didn't have. Sections, headers and option descriptions work as on Select. The trigger doesn't hold a pressed look while the list is open, and the list is at least the field's width, where upstream's was exactly that width and cut long options off. Single selection only. Install with `npx shadcn@latest add oakoss/ui/combobox`.

Native Select: the browser's own select, styled like the other fields, with `label`, `description`, `errors`, `errorMessage` and `size` from the Field parts, which upstream didn't have. Its other props go to the `<select>`, so a form library's field props spread onto it, and a React Aria `Form`'s `validationErrors` reach it by `name`. `isInvalid` sets `aria-invalid`, describes the select with the error and turns the border destructive; `required` marks the label. Options take the theme's popover colors, so the open list stays readable in dark mode. The chevron sits at the end of the reading direction, and `multiple` drops it and lets the list grow. Install with `npx shadcn@latest add oakoss/ui/native-select`.

Fields no longer fade a disabled control further in Windows High Contrast, which already shows it in the system's disabled color.

Input's props type accepts `ref`, which React 19 already passed through.

Textarea: a React Aria `TextArea` that grows with its content through CSS `field-sizing: content`, from `minRows` (3 by default) up to `maxRows`, then scrolls, where upstream's grew without limit and ignored `rows`. One row is exactly an Input of the same `size`, with its text on the same line. Where the box grows on its own the resize handle is hidden, since a drag would fix the height; `autoGrow={false}` keeps a fixed height with a vertical handle, and older browsers without auto-grow keep the handle too. Focus is an outline, so it shows in Windows High Contrast, where upstream's box-shadow ring disappeared. `TextareaField` takes TextField's label, description and error props with a Textarea in place of the input. Install with `npx shadcn@latest add oakoss/ui/textarea`, or `text-field` for `TextareaField`.

InputGroup: text, icons and buttons inside an input's or textarea's border, built on React Aria's `Group`. Upstream wrapped Input and Textarea in parts of their own; ours go in as they are, dropping their border and focus outline for the group's. The outline wraps the group while the input has focus, where upstream's box-shadow ring vanished in Windows High Contrast, and a focused addon button shows only its own. Clicking an addon focuses the control, textarea included, but not when the click lands on something interactive, where upstream's found only an input and took focus from a select. Addons are plain elements rather than unnamed groups, and an unnamed group adds nothing for screen readers. Buttons in an addon are small and ghost with no 44px hit area, and the spacing follows the reading direction. `size` sets the height. Install with `npx shadcn@latest add oakoss/ui/input-group`.

TextField and TextareaField take `start` and `end`: text or an icon inside the border, in an InputGroup. Text is added to the input's description, so screen readers hear a unit such as "kg"; on a textarea they sit above and below it.

### Changed

Tooltip and HoverCard install `useOverlayOpen` into your project's hooks folder (the `hooks` alias in `components.json`) instead of `lib`. A project that already has `lib/use-overlay-open.ts` keeps it until it adds either component again, which writes the new file and imports it from hooks.

Input moves from `field.tsx` to its own `input.tsx` and registry item, as upstream has it. `add field` still installs it, but imports change from `@ui/inputs/field` to `@ui/inputs/input`.

### Fixed

A disabled Button, Toggle, ToggleGroupItem, or React Aria `Link` styled with `buttonStyles` paints like a native disabled button in Windows High Contrast: the system's disabled color, unfaded. A disabled link styled as a button showed black text at half opacity, and a disabled button showed the disabled color at half opacity. A disabled toggle that's on takes the disabled color too, rather than the selection colors, which made it look live.

A pressed item in a joined ToggleGroup keeps its size rather than shrinking away from its neighbors. An item's own corner classes, such as `rounded-full`, now set its outer corners in a joined group while its inner corners stay square; before, the group's corners won outside and the item's inside. Joining now comes from a shared `joined` recipe in `lib/recipes.ts`, which ButtonGroup uses too.

Toggle and ToggleGroupItem keep their label visible when on in Windows High Contrast. The page-colored backplate forced colors draw behind text covered the selection fill, so the light label disappeared; a selected toggle now opts out of it and paints its label on the system's selection color.

## 0.2.0 (2026-10-09)

### Added

Dialog: a modal built on React Aria's Modal and Dialog, with a title, description, footer and close buttons, sizes (`sm`, `md`, `lg`, `full`), and a `DialogBody` that scrolls between a fixed header and footer. Its height follows the visible viewport, and below the `sm` breakpoint every size but `full` sits on the bottom edge. `DialogContent` is the panel on its own, for a custom modal. Install with `npx shadcn@latest add oakoss/ui/dialog`.

AlertDialog: a dialog for a decision. Focus starts on Cancel, a click outside doesn't close it, and `AlertDialogAction` runs `onAction` before closing: a returned promise shows the button's pending state and blocks dismissal, and a failure keeps the dialog open and goes to `onError`. Install with `npx shadcn@latest add oakoss/ui/alert-dialog`.

Sheet: a panel that slides in from an edge, built on Dialog. `side` takes `start` and `end`, which follow the page's `dir`, plus `top` and `bottom`; `size` sets a side sheet's width, and a bottom sheet pads for a phone's home indicator. Install with `npx shadcn@latest add oakoss/ui/sheet`.

Popover: a panel anchored to a trigger, built on Dialog's parts, so `PopoverTitle` names it. `showArrow` adds an arrow that points at the trigger, `PopoverBody` scrolls tall content, and the panel sits on the `--z-popover` layer. `PopoverContent` is the panel without the dialog, for another React Aria popover to share its look. Install with `npx shadcn@latest add oakoss/ui/popover`.

Tooltip: a short label on hover or keyboard focus. Hover waits half a second to open and to close, the arrow points at the trigger from any placement, and it sits on the `--z-tooltip` layer above popovers and toasts. Any trigger React Aria can focus works without a wrapper, and open state lives on `TooltipTrigger`, so a disabled trigger's tooltip stays closed. Install with `npx shadcn@latest add oakoss/ui/tooltip`.

HoverCard: a preview of a link's content on hover, keyboard focus or long press, built on React Aria's `PreviewTrigger` (react-aria-components 1.20 or later) with Popover's styles. It requires a name, keeps React Aria's 600ms and 200ms delays, and stays reachable inside an open Dialog. Install with `npx shadcn@latest add oakoss/ui/hover-card`.

ContextualHelp: a help or info icon button that opens a Popover of explanation, for help a tooltip can't hold or touch can't reach. Its labels are props, and the popover lines up with the button's start edge. Install with `npx shadcn@latest add oakoss/ui/contextual-help`.

Checkbox: built on React Aria's `CheckboxField` and `CheckboxButton`, with its children as the label, so the label is the name and the click target. `description` and `errorMessage` or `errors` sit under the label, wired with no ids. Indeterminate shows a minus, an invalid box keeps its error border when checked, the box's hit area grows to 44px (`targetSize={false}` turns it off), and checked boxes stay visible in Windows High Contrast. Install with `npx shadcn@latest add oakoss/ui/checkbox`.

Radio Group: `RadioGroup` takes a `label`, `description` and errors, and its `RadioGroupItem`s take their label as children and a `description` each, all wired with no ids. Built on React Aria's `RadioField` and `RadioButton`. `orientation="horizontal"` lays options out in a row, and `variant="card"` makes each option a card that selects from anywhere on it. A selected dot is a thick ring that stays visible in Windows High Contrast, and stacked options sit far enough apart for their 44px targets. Install with `npx shadcn@latest add oakoss/ui/radio-group`.

Switch: built on React Aria's `SwitchField` and `SwitchButton`, with its children as the label, so the label is the name and the click target. `size` takes `sm` and `md`, and `labelPlacement="start"` makes a settings row with the switch at the end. The thumb stays inside the track right to left, where upstream's overflowed, and stays visible on and off in Windows High Contrast. Install with `npx shadcn@latest add oakoss/ui/switch`.

Slider: takes a `label`, shown with the value formatted for the locale, and a `description` that React Aria's Slider can't link, wired to every thumb. A range requires `thumbLabels`, so each thumb has its own name ("Minimum Price"), where upstream's thumbs shared one. The thumbs sit inside the track, so they stay on the fill's end with a label above, where upstream's drifted. The track takes presses in a 44px band, `orientation="vertical"` stands it upright, and the rail, fill and thumbs stay visible in Windows High Contrast. A disabled slider marks its whole group disabled, not just the inputs. `children` replace the layout with `FieldLabel`, `SliderOutput`, `SliderTrack` and `FieldDescription`. Install with `npx shadcn@latest add oakoss/ui/slider`.

Toggle: a React Aria `ToggleButton` on Button's sizes and 44px target, in `ghost` or `outline`. On is Button's solid neutral fill, where upstream's matched its hover at 1.1:1 and vanished in Windows High Contrast; there it now takes the system's selection colors. Icon sizes require an `aria-label`. Install with `npx shadcn@latest add oakoss/ui/toggle`.

Toggle Group: `ToggleGroup` and `ToggleGroupItem` select one option, as a radio group, or several with `selectionMode="multiple"`, as a toolbar. Items take the group's `size` and `variant` unless they set their own, where upstream's group overrode them, and show Toggle's solid on state, where upstream's matched its hover. Each item requires the `id` the group selects it by. Items sit 8px apart, or edge to edge with `joined`, whose corners follow right-to-left layouts and whose selected neighbors keep a line between them. Install with `npx shadcn@latest add oakoss/ui/toggle-group`.

Field: `Field` lays out a label and control, `vertical` by default; `horizontal` keeps them in a row, and `responsive` is a row once its `FieldGroup` is 28rem wide. `FieldContent` stacks a label and description beside a control, and `FieldSeparator` divides fields, with optional text between two lines. `Field` adds no role or context, so it leaves React Aria's own wiring alone. Installing Field now also installs Separator.

Avatar: a person's image with initials in `AvatarFallback` that show until it loads, and stay when it fails. The image reads its state when mounted, so a server-rendered image that loaded before hydration shows; it starts over when `src` changes, and a lazy image still loads. `size` takes `sm`, `md` and `lg`; `AvatarBadge` marks a status at the end edge, and `AvatarGroup` overlaps avatars as a `group`. The parts are spans, so an avatar fits in a link or button. Install with `npx shadcn@latest add oakoss/ui/avatar`.

Card: a surface for related content, with `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent` and `CardFooter`. `CardTitle` is a heading (`level`, 3 by default), `size="sm"` tightens every part, and the card keeps a border in Windows High Contrast. The docs show a clickable card built from a stretched link. Install with `npx shadcn@latest add oakoss/ui/card`.

Empty: an empty state, with `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription` and `EmptyContent`. `EmptyTitle` is a heading (`level`, 3 by default) and `EmptyDescription` a paragraph. `EmptyMedia` is hidden from screen readers unless named, and its `icon` variant keeps an outline in Windows High Contrast. Its `data-slot` is `empty-media`, where upstream renders `empty-icon`. Install with `npx shadcn@latest add oakoss/ui/empty`.

Kbd: a keyboard key, and `KbdGroup` for a combination. A `label` prop has screen readers say "Command" instead of reading ⌘. Inside a React Aria menu item, the group takes the shortcut's id, so the item's description reads the whole combination and no id repeats. Install with `npx shadcn@latest add oakoss/ui/kbd`.

Scroll Area: a region that scrolls its content with thin native scrollbars, whose thumb meets 3:1 contrast. It's focusable, so keyboard users can scroll it, with the focus ring inside its edge; `orientation` limits scrolling to `vertical` or `horizontal`. Install with `npx shadcn@latest add oakoss/ui/scroll-area`.

Skeleton: a placeholder shape with a pulse, shown while content loads. It's `aria-hidden` by default, and the docs show marking the loading region `aria-busy` instead. Install with `npx shadcn@latest add oakoss/ui/skeleton`.

Spinner: a spinning indicator announced as an indeterminate progress bar, so screen readers say its `label` ("Loading" by default) instead of reading an unnamed icon. It's a `span`, so it fits inside text and buttons. `size` takes `sm`, `md` and `lg`, and it takes the surrounding text color. Install with `npx shadcn@latest add oakoss/ui/spinner`.

Separator: a horizontal or vertical divider built on React Aria's Separator, drawn as a border so it stays visible in Windows High Contrast. A horizontal separator rendered as a `div` keeps its line, and `data-orientation` is set for both orientations. Install with `npx shadcn@latest add oakoss/ui/separator`.

### Changed

Button: a pending button renders the new Spinner, a `span`, instead of React Aria's ProgressBar `div`, which isn't allowed inside a `<button>`. Its name and announcement are unchanged ("Save Pending"). Installing Button now also installs Spinner.

The z-index scale gains `--z-tooltip` (1600) above everything, and `--z-toast` moves from 1500 to 1350, between modal and popover, so a menu opened from a toast renders above it. **Breaking:** `--z-dropdown` is removed. React Aria renders menus and lists as popovers, so replace it with `--z-popover`.

### Fixed

FieldDescription, DialogDescription and EmptyDescription underline links nested in other text, such as a link inside `<strong>`, not only links placed directly in the description, so no link relies on color alone.

TextField treats a `label` or `description` that renders nothing, such as an empty fragment or an array of `false` and `null`, as absent, so it mounts no empty part for the input to point at. FieldError treats such children as absent too, so it falls back to `errors` rather than showing nothing. Field exports the check as `isEmptyNode`.

FieldLabel: a label pointed at its own control with `htmlFor` names only that control. Inside a React Aria field it also took the field's label id, so a checkbox label in a TextField repeated the field's id.

## 0.1.0 (2026-10-06)

### Added

First release. Install with the shadcn CLI from this repository: the base item (theme, color-scheme and reduced-motion styles, Lucide icons), Button, Text Field and Field, built on React Aria Components and Tailwind CSS v4.

Generated by oakum 0.22.0.
