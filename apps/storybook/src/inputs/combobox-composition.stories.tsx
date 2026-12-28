import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Key } from 'react-aria-components';

import {
  Combobox,
  ComboboxContent,
  ComboboxHeader,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
  ComboboxSection,
  ComboboxTrigger,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  InputGroup,
  InputGroupAddon,
} from '@oakoss/ui/components/ui/inputs/input-group';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { openedList, OpenList } from './combobox-test';

const FruitCombobox = Combobox<object>;

type Fruit = { id: string; name: string };

const fruits: Fruit[] = [
  { id: 'apple', name: 'Apple' },
  { id: 'pear', name: 'Pear' },
];

const meta = {
  args: { label: 'Fruit' },
  component: FruitCombobox,
  title: 'Inputs/Combobox/Composition',
} satisfies Meta<typeof FruitCombobox>;

export default meta;

type Story = StoryObj<typeof meta>;

const produce = (
  <>
    <ComboboxSection>
      <ComboboxHeader>Fruit</ComboboxHeader>
      <ComboboxItem id="apple">Apple</ComboboxItem>
    </ComboboxSection>
    <ComboboxSection>
      <ComboboxHeader>Vegetables</ComboboxHeader>
      <ComboboxItem id="carrot">Carrot</ComboboxItem>
    </ComboboxSection>
  </>
);

// Sections group options under a header and divide themselves.
export const Sections: Story = {
  args: { children: produce, end: <OpenList />, label: 'Produce' },
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    const vegetables = within(list).getByRole('group', { name: 'Vegetables' });
    await expect(getComputedStyle(vegetables).borderTopWidth).toBe('1px');
  },
};

// Typing filters across sections. The list opens by typing: opening it by the
// button and then typing throws in React's dev build
// (adobe/react-spectrum#9405).
export const SectionsFilter: Story = {
  args: { children: produce, label: 'Produce' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'a');
    const list = await screen.findByRole('listbox');
    await expect(within(list).getAllByRole('option')).toHaveLength(2);
    await userEvent.type(input, 'r');
    await expect(within(list).getAllByRole('option')).toHaveLength(1);
  },
};

// An option's description describes it, and the chosen option is marked.
export const ItemDescription: Story = {
  args: {
    children: (
      <>
        <ComboboxItem description="Up to 5 seats" id="team">
          Team
        </ComboboxItem>
        <ComboboxItem description="Unlimited" id="org">
          Organization
        </ComboboxItem>
      </>
    ),
    defaultValue: 'org',
    end: <OpenList />,
    label: 'Plan',
  },
  parameters: { docsFrame: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox')).toHaveValue('Organization');
    const { list } = await openedList();
    const team = within(list).getByRole('option', { name: 'Team' });
    await expect(team).toHaveAccessibleDescription('Up to 5 seats');
    const org = within(list).getByRole('option', { name: 'Organization' });
    await expect(
      org.querySelector('[data-slot=combobox-item-indicator]'),
    ).not.toBeNull();
    await expect(
      team.querySelector('[data-slot=combobox-item-indicator]'),
    ).toBeNull();
  },
};

// In a custom layout with load-more, the list still takes its ComboBox's
// items, and filters them.
export const CustomLayoutLoadMore: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    const options = list.querySelectorAll('[data-slot=combobox-item]');
    await expect(options).toHaveLength(1);
    await expect(options[0]).toHaveTextContent('Pear');
  },
  render: () => (
    <ComboboxRoot
      className="flex flex-col gap-2"
      defaultInputValue="pe"
      defaultItems={fruits}
    >
      <OpenList trigger="input" />
      <FieldLabel>Fruit</FieldLabel>
      <InputGroup>
        <Input />
      </InputGroup>
      <ComboboxContent>
        <ComboboxList<Fruit> onLoadMore={() => undefined}>
          {(fruit) => <ComboboxItem>{fruit.name}</ComboboxItem>}
        </ComboboxList>
      </ComboboxContent>
    </ComboboxRoot>
  ),
};

function CountryCombobox({ isOpen = false }: { isOpen?: boolean }) {
  return (
    <ComboboxRoot className="flex flex-col gap-2">
      {isOpen ? <OpenList /> : null}
      <FieldLabel>Country</FieldLabel>
      <InputGroup>
        <Input />
        <InputGroupAddon align="inline-end">
          <ComboboxTrigger />
        </InputGroupAddon>
      </InputGroup>
      <ComboboxContent>
        <ComboboxList>
          <ComboboxItem id="ca">Canada</ComboboxItem>
          <ComboboxItem id="cl">Chile</ComboboxItem>
        </ComboboxList>
      </ComboboxContent>
    </ComboboxRoot>
  );
}

// A custom layout composes the parts inside ComboboxRoot.
export const CustomLayout: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await expect(within(list).getAllByRole('option')).toHaveLength(2);
  },
  render: () => <CountryCombobox isOpen />,
};

// Typing filters the custom layout's list, and choosing an option fills the
// input.
export const CustomLayoutSelect: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox', { name: 'Country' });
    await userEvent.type(input, 'ca');
    const list = await screen.findByRole('listbox');
    await userEvent.click(within(list).getByRole('option', { name: 'Canada' }));
    await expect(input).toHaveValue('Canada');
  },
  render: () => <CountryCombobox />,
};

const onChange = fn<(key: Key | null) => void>();
const onSave = fn<() => void>();

function AddLabel() {
  const [labels, setLabels] = useState(['Letter', 'Photo']);
  const [chosen, setChosen] = useState<Key | null>(null);
  const [text, setText] = useState('');
  return (
    <FruitCombobox
      inputValue={text}
      label="Label"
      onChange={(key) => {
        onChange(key);
        setChosen(key);
        setText(String(key ?? ''));
      }}
      onInputChange={setText}
      value={chosen}
    >
      {labels.map((label) => (
        <ComboboxItem id={label} key={label}>
          {label}
        </ComboboxItem>
      ))}
      <ComboboxItem id="save" onAction={onSave} textValue={`Save ${text}`}>
        Save for later
      </ComboboxItem>
      {text === '' || labels.includes(text) ? null : (
        <ComboboxItem
          id="add"
          onAction={() => {
            setLabels([...labels, text]);
            setChosen(text);
          }}
          textValue={`Add ${text}`}
        >
          {`Add ${text}`}
        </ComboboxItem>
      )}
    </FruitCombobox>
  );
}

// An option's action keeps the typed text and the option it chooses, by Enter
// and by a press; one that chooses nothing leaves the list open. Tab leaves
// without running it.
export const ActionOption: Story = {
  beforeEach: () => {
    onChange.mockClear();
    onSave.mockClear();
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'Map');
    await screen.findByRole('option', { name: 'Add Map' });
    await userEvent.keyboard('{ArrowUp}{Enter}');
    await waitFor(async () => {
      await expect(screen.queryByRole('listbox')).toBeNull();
    });
    await expect(input).toHaveValue('Map');
    await userEvent.clear(input);
    await userEvent.type(input, 'Diary');
    await userEvent.click(
      await screen.findByRole('option', { name: 'Add Diary' }),
    );
    await waitFor(async () => {
      await expect(screen.queryByRole('listbox')).toBeNull();
    });
    await expect(input).toHaveValue('Diary');
    await expect(onChange).not.toHaveBeenCalledWith(null);
    await userEvent.type(input, 's');
    await userEvent.click(
      await screen.findByRole('option', { name: 'Save for later' }),
    );
    await expect(onSave).toHaveBeenCalledOnce();
    await expect(screen.getByRole('listbox')).toBeInTheDocument();
    await expect(input).toHaveValue('Diarys');
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{Tab}');
    await expect(onSave).toHaveBeenCalledOnce();
    await expect(input).toHaveValue('Diary');
  },
  render: () => <AddLabel />,
};
