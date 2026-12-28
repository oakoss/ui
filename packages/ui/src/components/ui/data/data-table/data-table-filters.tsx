import type { Column, ColumnFilter, RowData } from '@tanstack/react-table';

import {
  type ComponentProps,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import {
  Autocomplete as AriaAutocomplete,
  Select as AriaSelect,
  type Key,
  useFilter,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Badge } from '#/components/ui/data/badge';
import { Tag, TagGroup } from '#/components/ui/data/tag-group';
import { Button } from '#/components/ui/inputs/button';
import {
  ListBox,
  ListBoxItem,
  ListBoxPopover,
} from '#/components/ui/inputs/list-box';
import {
  SearchField,
  type SearchFieldProps,
} from '#/components/ui/inputs/search-field';
import { hasEveryWord, tidySpaces } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';

import {
  columnLabel,
  type DataTableFeatures,
  type DataTableInstance,
  type DataTableOption,
  focusSearch,
  optionValues,
  useClearFilters,
  useDataTableClears,
  useDataTableContext,
  valueText,
} from './use-data-table';

export type DataTableFacetedFilterProps = {
  column: string;
  // Each value's count when the server filters, since a page of rows can't
  // count the whole result.
  counts?: Readonly<Record<string, number>>;
  emptyLabel?: string;
  searchLabel?: string;
  // Options past this many get a search field.
  searchThreshold?: number;
  selectedLabel?: (count: number) => string;
  title?: string;
};

export type DataTableFilterChipsProps = {
  label?: string;
  resetLabel?: string;
} & ComponentProps<'div'>;

export type DataTableSearchProps = {
  // Filters one column instead of the whole table.
  column?: string;
  // How long typing pauses before the table filters; 150ms, or 300ms when
  // the server filters.
  debounceMs?: number;
} & WithoutValue<SearchFieldProps>;

type Chip = { id: string; text: string };

type FacetColumn = Column<DataTableFeatures, RowData>;

// Omits from each member of SearchField's props union.
type WithoutValue<T> = T extends unknown
  ? Omit<T, 'defaultValue' | 'onChange' | 'value'>
  : never;

const defaultStrings = {
  chipsLabel: 'Active filters',
  emptyLabel: 'No matches',
  resetLabel: 'Reset',
  searchLabel: 'Search options',
  selectedLabel: (count: number) => `${count.toLocaleString('en-US')} selected`,
};

declare global {
  interface OakossUiStrings {
    dataTableFilters: typeof defaultStrings;
  }
}

// Picks the values a column shows, from the options in its meta; each count
// follows the table's other filters.
export function DataTableFacetedFilter({
  column: columnId,
  counts,
  emptyLabel,
  searchLabel,
  searchThreshold = 7,
  selectedLabel,
  title,
}: DataTableFacetedFilterProps) {
  const strings = useStrings('dataTableFilters', defaultStrings);
  const table = useDataTableContext();
  const column = table.getColumn(columnId);
  const options = column?.columnDef.meta?.options;
  if (column === undefined || options === undefined) {
    throw new Error(`A faceted filter's column "${columnId}" needs options.`);
  }
  const selected = optionValues(column.getFilterValue());
  const count = countOf(column, counts, table.options.manualFiltering === true);
  const name = title ?? columnLabel(column);
  return (
    <AriaSelect
      aria-label={name}
      data-slot="data-table-faceted-filter"
      onChange={(keys: Key[]) =>
        column.setFilterValue(keys.length > 0 ? keys.map(String) : undefined)
      }
      selectionMode="multiple"
      value={selected}
    >
      <FacetTrigger
        name={name}
        selected={
          selected.length > 0
            ? (selectedLabel ?? strings.selectedLabel)(selected.length)
            : null
        }
      />
      <ListBoxPopover className="w-60" kind="select">
        <OptionList
          count={count}
          emptyLabel={emptyLabel ?? strings.emptyLabel}
          options={options}
          searchLabel={searchLabel ?? strings.searchLabel}
          showsSearch={options.length > searchThreshold}
        />
      </ListBoxPopover>
    </AriaSelect>
  );
}

// One chip per filtered column, hidden columns included, so a filter that
// hides rows can always be seen and cleared. Reset clears every filter and
// the search, then moves focus to the search field.
export function DataTableFilterChips({
  className,
  label,
  resetLabel,
  ...props
}: DataTableFilterChipsProps) {
  const strings = useStrings('dataTableFilters', defaultStrings);
  const table = useDataTableContext();
  const clearFilters = useClearFilters();
  const ref = useRef<HTMLDivElement>(null);
  const { columnFilters, globalFilter } = table.state;
  if (globalFilter === '' && columnFilters.length === 0) return null;
  const chips = columnFilters.map((filter) => chipOf(table, filter));
  return (
    <div
      className={cn('flex flex-wrap items-center gap-2', className)}
      data-slot="data-table-filter-chips"
      ref={ref}
      {...props}
    >
      {chips.length > 0 ? (
        <TagGroup
          aria-label={label ?? strings.chipsLabel}
          items={chips}
          onRemove={(keys) => {
            removeChips(table, [...keys].map(String), chips, ref.current);
          }}
        >
          {(chip) => <Tag id={chip.id}>{chip.text}</Tag>}
        </TagGroup>
      ) : null}
      <Button
        intent="neutral"
        onPress={(event) => clearFilters(event.target)}
        size="sm"
        variant="ghost"
      >
        {resetLabel ?? strings.resetLabel}
      </Button>
    </div>
  );
}

// The field shows what's typed at once, and the table filters once typing
// pauses, so each keystroke doesn't refilter, refetch or announce results. The
// table gets it without extra spaces, which stay in the field. A
// change from outside, such as the app's URL, or clearing the filters
// replaces what's typed; the field's own writes arriving late don't.
export function DataTableSearch({
  className,
  column: columnId,
  debounceMs,
  ...props
}: DataTableSearchProps) {
  const table = useDataTableContext();
  const setFilter = useEffectEvent((value: string) => {
    if (columnId === undefined) table.setGlobalFilter(value);
    else table.getColumn(columnId)?.setFilterValue(value || undefined);
  });
  const applied = searchText(
    columnId === undefined
      ? table.state.globalFilter
      : table.getColumn(columnId)?.getFilterValue(),
  );
  const { noteWrite, setText, text } = useTypedText(applied);
  const delay =
    debounceMs ?? (table.options.manualFiltering === true ? 300 : 150);

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = tidySpaces(text);
      if (text === applied || value === applied) return;
      noteWrite(value);
      setFilter(value);
    }, delay);
    return () => clearTimeout(timer);
    // A new column restarts the wait; the text then applies to that column.
  }, [applied, columnId, delay, noteWrite, text]);

  return (
    <SearchField
      className={cx('w-full min-w-0 sm:w-64', className)}
      onChange={setText}
      value={text}
      {...props}
    />
  );
}

function chipOf(table: DataTableInstance<RowData>, filter: ColumnFilter): Chip {
  const column = table.getColumn(filter.id);
  const options = column?.columnDef.meta?.options;
  const text =
    options === undefined
      ? filterText(filter.value)
      : optionValues(filter.value)
          .map(
            (value) =>
              options.find((option) => option.value === value)?.label ?? value,
          )
          .join(', ');
  const name = column === undefined ? filter.id : columnLabel(column);
  return { id: filter.id, text: `${name}: ${text}` };
}

// A server table without counts shows none, since its rows are one page.
function countOf(
  column: FacetColumn,
  counts: Readonly<Record<string, number>> | undefined,
  isServer: boolean,
): (value: string) => null | number {
  if (counts !== undefined) return (value) => counts[value] ?? 0;
  if (isServer) return () => null;
  // Faceting keys each value as the row holds it; counts key it as the
  // filter reads it.
  const facets = new Map<string, number>();
  for (const [value, total] of column.getFacetedUniqueValues()) {
    const key = valueText(value);
    if (key !== undefined) facets.set(key, (facets.get(key) ?? 0) + total);
  }
  return (value) => facets.get(value) ?? 0;
}

// React Aria names the trigger by the Select's label alone, which would leave
// the count unheard, so the trigger names itself while values are chosen.
function FacetTrigger({
  name,
  selected,
}: {
  name: string;
  selected: null | string;
}) {
  return (
    <Button
      {...defined({
        'aria-label': selected === null ? undefined : `${name} ${selected}`,
      })}
      className="border-dashed"
      intent="neutral"
      size="sm"
      variant="outline"
    >
      <Icon.Plus aria-hidden data-icon="inline-start" />
      {name}
      {selected === null ? null : (
        <>
          {' '}
          <Badge className="ms-1" intent="neutral" variant="soft">
            {selected}
          </Badge>
        </>
      )}
    </Button>
  );
}

// A range of two shows its ends, an open end left out; other lists show each
// value.
function filterText(value: unknown): string {
  if (!Array.isArray(value)) return valueText(value) ?? '';
  const parts = value.map((part: unknown) => valueText(part) ?? '');
  return parts.join(parts.length === 2 ? '–' : ', ');
}

function optionalText(value: null | number) {
  return value === null ? undefined : String(value);
}

function OptionList({
  count,
  emptyLabel,
  options,
  searchLabel,
  showsSearch,
}: {
  count: (value: string) => null | number;
  emptyLabel: string;
  options: readonly DataTableOption[];
  searchLabel: string;
  showsSearch: boolean;
}) {
  const { contains } = useFilter({ sensitivity: 'base' });
  const searchRef = useRef<HTMLDivElement>(null);
  // The list mounts as the popover opens; typing goes to the search.
  useEffect(() => {
    searchRef.current?.querySelector('input')?.focus();
  }, []);
  const list = (
    <Options count={count} emptyLabel={emptyLabel} options={options} />
  );
  if (!showsSearch) return list;
  return (
    <AriaAutocomplete
      filter={(text, input) => hasEveryWord(text, input, contains)}
    >
      <div className="p-1" ref={searchRef}>
        <SearchField aria-label={searchLabel} />
      </div>
      {list}
    </AriaAutocomplete>
  );
}

function Options({
  count,
  emptyLabel,
  options,
}: {
  count: (value: string) => null | number;
  emptyLabel: string;
  options: readonly DataTableOption[];
}) {
  return (
    <ListBox
      dependencies={[count]}
      emptyLabel={emptyLabel}
      items={options.map((option) => ({ ...option, id: option.value }))}
      kind="select"
    >
      {(option) => (
        // The count is the option's description, so its name stays the label.
        <ListBoxItem
          className="[&_[slot=description]]:ms-auto [&_[slot=description]]:text-xs [&_[slot=description]]:text-muted-foreground [&>span]:w-full [&>span]:flex-row [&>span]:items-center [&>span]:gap-2"
          description={optionalText(count(option.value))}
          id={option.value}
          kind="select"
          textValue={option.label}
        >
          {option.icon}
          {option.label}
        </ListBoxItem>
      )}
    </ListBox>
  );
}

// The chips go with the last one, so focus moves to the search.
function removeChips(
  table: DataTableInstance<RowData>,
  ids: string[],
  chips: Chip[],
  root: HTMLElement | null,
) {
  if (root !== null && ids.length >= chips.length) focusSearch(root);
  for (const id of ids) table.getColumn(id)?.setFilterValue(undefined);
}

function searchText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function useTypedText(applied: string) {
  const { clears } = useDataTableClears();
  const [text, setText] = useState(applied);
  const [seen, setSeen] = useState({ applied, clears });
  // Writes the app hasn't applied yet, oldest first. A value that isn't one
  // of them means the app went its own way, so the rest won't land.
  const [written, setWritten] = useState<readonly string[]>([]);
  const noteWrite = useCallback((value: string) => {
    setWritten((pending) => [...pending, value]);
  }, []);
  if (clears !== seen.clears) {
    setSeen({ applied, clears });
    setText(applied);
  } else if (applied !== seen.applied) {
    setSeen({ applied, clears });
    const landed = written.lastIndexOf(applied);
    if (landed === -1) {
      setWritten([]);
      setText(applied);
    } else setWritten(written.slice(landed + 1));
  }
  return { noteWrite, setText, text };
}
