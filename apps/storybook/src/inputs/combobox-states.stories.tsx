import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { useState } from 'react';
import { ComboBoxContext, type Key } from 'react-aria-components';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { wait } from '#/helpers/announcer';

import preview from '../../.storybook/preview';
import { openedList, OpenList } from './combobox-test';

const FruitCombobox = Combobox<Fruit>;

type Fruit = { id: string; name: string };

const fruits: Fruit[] = [
  { id: 'apple', name: 'Apple' },
  { id: 'pear', name: 'Pear' },
];

const onLoadMore = fn<() => void>();

const meta = preview.meta({
  args: {
    children: (fruit: Fruit) => <ComboboxItem>{fruit.name}</ComboboxItem>,
    defaultItems: fruits,
    label: 'Fruit',
  },
  beforeEach: () => {
    onLoadMore.mockClear();
  },
  component: FruitCombobox,
  title: 'Inputs/Combobox/States',
});

// defaultItems with a function child still filters by the input's text.
export const DefaultItems = meta.story({
  args: { defaultInputValue: 'pe', end: <OpenList trigger="input" /> },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(within(list).getAllByRole('option')).toHaveLength(1);
    await expect(within(list).getByRole('option')).toHaveTextContent('Pear');
  },
});

// Every typed word has to match, in any order and with the extra spaces phone
// keyboards add.
export const WordsInAnyOrder = meta.story({
  args: { defaultItems: [...fruits, { id: 'red', name: 'Red pear' }] },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), ' ear  red ');
    await screen.findByRole('option', { name: 'Red pear' });
    await expect(screen.queryByRole('option', { name: 'Pear' })).toBeNull();
  },
});

// Scrolling the page, as on a phone to see more of it, keeps the typed text and
// the list, which follows its field. A press elsewhere still closes it.
export const ScrolledPage = meta.story({
  decorators: [
    (Field) => (
      <div className="pt-40">
        <Field />
        <div className="h-screen" />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'pe');
    const { list } = await openedList();
    const gap = () =>
      list.getBoundingClientRect().top - input.getBoundingClientRect().bottom;
    const before = gap();
    scrollTo(0, 100);
    await waitFor(async () => {
      await expect(scrollY).toBe(100);
    });
    await wait(100);
    await expect(input).toHaveValue('pe');
    await expect(list).toBeInTheDocument();
    await expect(Math.abs(gap() - before)).toBeLessThan(2);
    await userEvent.click(document.body);
    await waitFor(async () => {
      await expect(screen.queryByRole('listbox')).toBeNull();
    });
  },
});

// In a box that scrolls, the list hides while its field is out of view, and
// the text is still there when it's back.
export const ScrolledBox = meta.story({
  decorators: [
    (Field) => (
      <div className="mt-40 h-40 overflow-y-auto" data-testid="box">
        <Field />
        <div className="h-screen" />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'pe');
    const { popover } = await openedList();
    const box = canvas.getByTestId('box');
    box.scrollTo(0, 120);
    await waitFor(() => expect(popover).not.toBeVisible());
    box.scrollTo(0, 0);
    await waitFor(() => expect(popover).toBeVisible());
    await expect(input).toHaveValue('pe');
    // Closing while hidden, it doesn't flash into view.
    box.scrollTo(0, 120);
    await waitFor(() => expect(popover).not.toBeVisible());
    input.blur();
    await waitFor(() => expect(popover).toHaveAttribute('data-exiting'));
    await expect(getComputedStyle(popover).visibility).toBe('hidden');
  },
});

// A disabled or read-only field shows no clear button, so its value stays.
export const Disabled = meta.story({
  args: { defaultValue: 'pear', isDisabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Fruit' })).toHaveValue(
      'Pear',
    );
    await expect(
      canvas.queryByRole('button', { hidden: true, name: 'Clear' }),
    ).toBeNull();
  },
});

export const ReadOnly = meta.story({
  args: { defaultValue: 'pear', isReadOnly: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Fruit' })).toHaveValue(
      'Pear',
    );
    await expect(
      canvas.queryByRole('button', { hidden: true, name: 'Clear' }),
    ).toBeNull();
  },
});

// Read-only from a ComboBoxContext hides the clear button too.
export const ReadOnlyFromContext = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Fruit' })).toHaveValue(
      'Pear',
    );
    await expect(
      canvas.queryByRole('button', { hidden: true, name: 'Clear' }),
    ).toBeNull();
  },
  render: () => (
    <ComboBoxContext value={{ isReadOnly: true }}>
      <FruitCombobox defaultItems={fruits} defaultValue="pear" label="Fruit">
        {(fruit) => <ComboboxItem>{fruit.name}</ComboboxItem>}
      </FruitCombobox>
    </ComboBoxContext>
  ),
});

// With value and inputValue both controlled, clearing still clears the value.
export const ControlledClear = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox', { name: 'Fruit' });
    await expect(input).toHaveValue('Pear');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }));
    await expect(input).toHaveValue('');
    await expect(canvas.getByText('Value: none')).toBeVisible();
  },
  render: function Render() {
    const [value, setValue] = useState<Key | null>('pear');
    const [inputValue, setInputValue] = useState('Pear');
    return (
      <div className="flex flex-col gap-2">
        <FruitCombobox
          defaultItems={fruits}
          inputValue={inputValue}
          label="Fruit"
          onChange={setValue}
          onInputChange={setInputValue}
          value={value}
        >
          {(fruit) => <ComboboxItem>{fruit.name}</ComboboxItem>}
        </FruitCombobox>
        <p>Value: {value ?? 'none'}</p>
      </div>
    );
  },
});

// The loading spinner waits 500ms, so a fast response doesn't flash it.
export const Loading = meta.story({
  args: { loadingState: 'loading' },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole('progressbar', { name: 'Loading' }),
    ).toBeNull();
    await expect(
      await canvas.findByRole(
        'progressbar',
        { name: 'Loading' },
        { timeout: 1000 },
      ),
    ).toBeVisible();
  },
});

// useAsyncList reports 'filtering' while a typed search loads.
export const Filtering = meta.story({
  args: { loadingState: 'filtering' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole(
        'progressbar',
        { name: 'Loading' },
        { timeout: 1000 },
      ),
    ).toBeVisible();
  },
});

// An interpolated label filters as one string, and a blank textValue falls
// back to the label.
export const ItemText = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox', { name: 'Action' });
    await userEvent.type(input, 'delete 3');
    const list = await screen.findByRole('listbox');
    await expect(within(list).getByRole('option')).toHaveAccessibleName(
      'Delete 3 files',
    );
    await userEvent.clear(input);
    await userEvent.type(input, 'copy');
    await waitFor(async () => {
      await expect(within(list).getByRole('option')).toHaveAccessibleName(
        'Copy',
      );
    });
  },
  render: () => {
    const count = 3;
    return (
      <Combobox label="Action">
        <ComboboxItem id="delete">Delete {count} files</ComboboxItem>
        <ComboboxItem id="copy" textValue=" ">
          Copy
        </ComboboxItem>
      </Combobox>
    );
  },
});

// With nothing matching and no emptyLabel, the list says "No results".
export const EmptyDefault = meta.story({
  args: { defaultInputValue: 'zz', end: <OpenList trigger="input" /> },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(within(list).getByRole('option')).toHaveTextContent(
      'No results',
    );
  },
});

// A blank emptyLabel shows nothing, rather than an unnamed option.
export const BlankEmptyLabel = meta.story({
  args: {
    defaultInputValue: 'zz',
    emptyLabel: ' ',
    end: <OpenList trigger="input" />,
  },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(within(list).queryByRole('option')).toBeNull();
    await expect(list).toBeEmptyDOMElement();
  },
});

// dependencies re-render the options when outside state the function child
// reads changes.
export const Dependencies = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Shout' }));
    await userEvent.click(
      canvas.getByRole('button', { name: /Show suggestions/u }),
    );
    const list = await screen.findByRole('listbox');
    await waitFor(() =>
      expect(within(list).getByRole('option', { name: 'APPLE' })).toBeVisible(),
    );
    // The open list hides the button from screen readers, which axe flags.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  },
  render: function Render() {
    const [shout, setShout] = useState(false);
    return (
      <div className="flex flex-col gap-4">
        <Button onPress={() => setShout(true)} variant="outline">
          Shout
        </Button>
        <FruitCombobox
          defaultItems={fruits}
          dependencies={[shout]}
          label="Fruit"
        >
          {(fruit) => (
            <ComboboxItem>
              {shout ? fruit.name.toUpperCase() : fruit.name}
            </ComboboxItem>
          )}
        </FruitCombobox>
      </div>
    );
  },
});

// The load-more row asks for the next page once it's in view, and shows a
// spinner while that page loads.
export const LoadMore = meta.story({
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(
      list.querySelectorAll('[data-slot=combobox-item]'),
    ).toHaveLength(2);
    await expect(
      within(list).getByRole('progressbar', { name: 'Loading' }),
    ).toBeVisible();
    // The row asks once an observer sees it, after the list renders.
    await waitFor(() => expect(onLoadMore).toHaveBeenCalled());
  },
  render: () => (
    <FruitCombobox
      end={<OpenList />}
      items={fruits}
      label="Fruit"
      loadingState="loadingMore"
      onLoadMore={onLoadMore}
    >
      {(fruit) => <ComboboxItem>{fruit.name}</ComboboxItem>}
    </FruitCombobox>
  ),
});

// With defaultItems, the options beside the load-more row still filter.
export const LoadMoreDefaultItems = meta.story({
  args: {
    defaultInputValue: 'pe',
    end: <OpenList trigger="input" />,
    onLoadMore,
  },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    const options = list.querySelectorAll('[data-slot=combobox-item]');
    await expect(options).toHaveLength(1);
    await expect(options[0]).toHaveTextContent('Pear');
  },
});
