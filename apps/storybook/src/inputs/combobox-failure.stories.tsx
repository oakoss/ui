import type { Meta, StoryObj } from '@storybook/react-vite';

import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { useState } from 'react';
import { useAsyncList } from 'react-aria-components';
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { phoneViewport } from '#/helpers/viewport';

import { names } from '../foundations/strings-names';
import { openedList, OpenList } from './combobox-test';

type Person = { id: string; name: string };

const people: Person[] = [
  { id: 'ada', name: 'Ada Lovelace' },
  { id: 'grace', name: 'Grace Hopper' },
];

const PersonCombobox = Combobox<Person>;
const onLoadMore = fn<() => void>();
const onRetry = fn<() => void>();
const onSubmit = fn<() => void>();
const search = fn<(text: string) => Promise<Person[]>>();

// Finds the people whose name holds the text.
function find(text: string) {
  return Promise.resolve(
    people.filter(({ name }) => name.toLowerCase().includes(text)),
  );
}

// Long enough that each letter's search fails before the next letter.
async function goOffline(): Promise<Person[]> {
  await wait(10);
  throw new Error('Offline');
}

const meta = {
  args: {
    children: (person: Person) => <ComboboxItem>{person.name}</ComboboxItem>,
    items: people,
    label: 'Person',
  },
  beforeEach: () => {
    clearAnnouncer();
    onLoadMore.mockClear();
    onRetry.mockClear();
    onSubmit.mockClear();
    search.mockReset().mockImplementation(find);
  },
  component: PersonCombobox,
  title: 'Inputs/Combobox/Failure',
} satisfies Meta<typeof PersonCombobox>;

export default meta;

type Story = StoryObj<typeof meta>;

const message = 'Couldn’t load results.';
const retryName = `${message} Try again`;

function AsyncPeople() {
  const list = useAsyncList<Person>({
    load: async ({ filterText = '' }) => ({ items: await search(filterText) }),
  });
  return (
    <PersonCombobox
      inputValue={list.filterText}
      items={list.items}
      label="Person"
      loadingState={list.loadingState}
      onInputChange={(text) => {
        list.setFilterText(text);
      }}
      onRetry={() => {
        list.reload();
      }}
    >
      {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
    </PersonCombobox>
  );
}

async function failSearch() {
  const input = screen.getByRole('combobox', { name: 'Person' });
  await userEvent.type(input, 'ada');
  await screen.findByRole('option', { name: 'Ada Lovelace' });
  search.mockImplementation(goOffline);
  await userEvent.clear(input);
  await userEvent.type(input, 'grace', { delay: 50 });
  const retry = await screen.findByRole('option', { name: retryName });
  // The last search's results would read as matches for this one.
  await expect(screen.getAllByRole('option')).toEqual([retry]);
  search.mockReset().mockImplementation(find);
  return { input, retry };
}

// A failed search drops the earlier results and says so, and trying again
// from the keyboard keeps the text and the list open, and works again if that
// fails too.
export const RetryWithKeyboard: Story = {
  play: async () => {
    const { input } = await failSearch();
    // Once, though every letter's search failed.
    await waitFor(
      async () => {
        await expect(announced()).toEqual([message]);
      },
      { timeout: 2000 },
    );
    search.mockImplementationOnce(goOffline);
    await userEvent.keyboard('{ArrowDown}');
    // An input method's Enter only confirms a word.
    await fireEvent.keyDown(input, { isComposing: true, key: 'Enter' });
    await expect(search).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    // Held down, it asks once.
    await fireEvent.keyDown(input, { key: 'Enter', repeat: true });
    await expect(search).toHaveBeenCalledOnce();
    // The row keeps focus throughout.
    await wait(50);
    await expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: retryName }).id,
    );
    await userEvent.keyboard('{Enter}');
    await expect(
      await screen.findByRole('option', { name: 'Grace Hopper' }),
    ).toBeVisible();
    await expect(input).toHaveValue('grace');
    await expect(search).toHaveBeenLastCalledWith('grace');
    await expect(onSubmit).not.toHaveBeenCalled();
  },
  render: () => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <AsyncPeople />
    </form>
  ),
};

export const RetryWithPointer: Story = {
  play: async () => {
    const { input, retry } = await failSearch();
    await userEvent.click(retry);
    await expect(
      await screen.findByRole('option', { name: 'Grace Hopper' }),
    ).toBeVisible();
    await expect(input).toHaveValue('grace');
    await expect(search).toHaveBeenCalledExactlyOnceWith('grace');
  },
  render: () => <AsyncPeople />,
};

function SlowRetry() {
  const [loadingState, setLoadingState] = useState<'error' | 'loading'>(
    'error',
  );
  return (
    <PersonCombobox
      items={[]}
      label="Person"
      loadingState={loadingState}
      onRetry={() => {
        setLoadingState('loading');
      }}
    >
      {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
    </PersonCombobox>
  );
}

// The spinner sits inside its row, or the list would cut it off, and it's the
// only one.
export const Retrying: Story = {
  globals: phoneViewport,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await userEvent.keyboard('{ArrowDown}');
    const row = await screen.findByRole('option', { name: retryName });
    await userEvent.click(row);
    const spinner = part('combobox-failure').querySelector('svg');
    if (!spinner) throw new Error('No spinner');
    const { bottom, top } = spinner.getBoundingClientRect();
    await expect(top).toBeGreaterThan(row.getBoundingClientRect().top);
    await expect(bottom).toBeLessThan(row.getBoundingClientRect().bottom);
    await wait(600);
    await expect(
      document.querySelectorAll('[data-slot$=spinner]'),
    ).toHaveLength(1);
  },
  render: () => <SlowRetry />,
};

// Leaving the field from the row doesn't try again.
export const TabAway: Story = {
  args: {
    errorLabel: 'We can’t reach the server.',
    items: [],
    loadingState: 'error',
    onRetry,
    retryLabel: 'Ask again',
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await userEvent.keyboard('{ArrowDown}');
    await screen.findByRole('option', {
      name: 'We can’t reach the server. Ask again',
    });
    await userEvent.keyboard('{ArrowDown}{Tab}');
    await waitFor(async () => {
      await expect(screen.queryByRole('listbox')).toBeNull();
    });
    await expect(onRetry).not.toHaveBeenCalled();
  },
};

// Without onRetry there's nothing to choose.
export const NoRetry: Story = {
  args: { end: <OpenList />, loadingState: 'error', onLoadMore },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(list).toHaveTextContent(message);
    await expect(list).not.toHaveTextContent('Ada');
    await expect(within(list).getByRole('option')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(list).not.toHaveTextContent('Try again');
    await wait(100);
    await expect(onLoadMore).not.toHaveBeenCalled();
  },
};

// The list asks for its next page as it opens, and never gets it.
function FailingPages() {
  const [loadingState, setLoadingState] = useState<
    'error' | 'filtering' | 'idle' | 'loadingMore'
  >('idle');
  return (
    <PersonCombobox
      end={<OpenList />}
      items={people}
      label="Person"
      loadingState={loadingState}
      onInputChange={() => {
        setLoadingState('filtering');
      }}
      onLoadMore={() => {
        onLoadMore();
        setLoadingState('loadingMore');
        setTimeout(() => {
          setLoadingState('error');
        }, 50);
      }}
      onRetry={onRetry}
    >
      {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
    </PersonCombobox>
  );
}

// A failed next page keeps the options above it and isn't asked for again by
// itself; trying again asks for that page.
export const NextPage: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    const retry = await within(list).findByRole('option', { name: retryName });
    await expect(within(list).getAllByRole('option')).toHaveLength(3);
    onLoadMore.mockClear();
    await wait(100);
    await expect(onLoadMore).not.toHaveBeenCalled();
    await userEvent.click(retry);
    await expect(onLoadMore).toHaveBeenCalled();
    await within(list).findByRole('option', { name: retryName });
    // Reopened, the row still asks for the page.
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      await expect(screen.queryByRole('listbox')).toBeNull();
    });
    await userEvent.keyboard('{ArrowUp}');
    await screen.findByRole('option', { name: retryName });
    onLoadMore.mockClear();
    await userEvent.keyboard('{Enter}');
    await expect(onLoadMore).toHaveBeenCalled();
    // Moving to an option while the page loads again stays there.
    await userEvent.keyboard('{ArrowUp}');
    const active = screen.getByRole('option', { name: 'Grace Hopper' });
    await wait(100);
    await expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-activedescendant',
      active.id,
    );
    onLoadMore.mockClear();
    await userEvent.keyboard('{Enter}');
    await waitFor(async () => {
      await expect(screen.getByRole('combobox')).toHaveValue('Grace Hopper');
    });
    await expect(onLoadMore).not.toHaveBeenCalled();
    await expect(onRetry).not.toHaveBeenCalled();
    // A new search over the options it has shows the field's spinner alone.
    await userEvent.type(screen.getByRole('combobox'), 'x');
    await waitFor(() => expect(part('combobox-spinner')).toBeVisible());
    await expect(part('combobox-failure').querySelector('svg')).toBeNull();
  },
  render: () => <FailingPages />,
};

function FailingEdit() {
  const [text, setText] = useState('Ada Lovelace');
  return (
    <PersonCombobox
      defaultValue="ada"
      items={people}
      label="Person"
      loadingState={text === 'Ada Lovelace' ? 'idle' : 'error'}
      onInputChange={setText}
      onRetry={onRetry}
    >
      {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
    </PersonCombobox>
  );
}

// The field reads its chosen person's name from the list, so a failure that
// dropped every option would leave the field blank with its value still set.
export const KeepsChosen: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'x');
    await screen.findByRole('option', { name: retryName });
    await expect(screen.queryByRole('option', { name: 'Grace Hopper' })).toBe(
      null,
    );
    await userEvent.tab();
    await expect(input).toHaveValue('Ada Lovelace');
  },
  render: () => <FailingEdit />,
};

// Where the field filters its own options, no text filters out the row.
export const OwnFilter: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'zzz');
    await screen.findByRole('option', { name: retryName });
  },
  render: () => (
    <PersonCombobox
      defaultItems={people}
      label="Person"
      loadingState="error"
      onRetry={onRetry}
    >
      {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
    </PersonCombobox>
  ),
};

// Before the first answer there are no results to report.
export const FirstLoad: Story = {
  args: { end: <OpenList />, items: [], loadingState: 'loading' },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(list).not.toHaveTextContent('No results');
    await expect(
      within(list).getByRole('progressbar', { name: 'Loading' }),
    ).toBeVisible();
  },
};

export const Strings: Story = {
  args: { end: <OpenList />, loadingState: 'error', onRetry },
  decorators: [
    (Story) => (
      <StringsProvider strings={names}>
        <Story />
      </StringsProvider>
    ),
  ],
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(list).toHaveTextContent(
      'combobox.errorLabel combobox.retryLabel',
    );
  },
};
