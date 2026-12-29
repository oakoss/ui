import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@oakoss/ui/components/ui/inputs/native-select';
import { expect, fn, userEvent, within } from 'storybook/test';

import { tokenColor } from '#/helpers/color';

import preview from '../../.storybook/preview';

const onChange = fn<() => void>();

const fruits = (
  <>
    <NativeSelectOption value="apple">Apple</NativeSelectOption>
    <NativeSelectOption value="banana">Banana</NativeSelectOption>
    <NativeSelectOption value="pear">Pear</NativeSelectOption>
  </>
);

const meta = preview.meta({
  args: { children: fruits, label: 'Fruit', onChange },
  beforeEach: () => {
    onChange.mockClear();
  },
  component: NativeSelect,
  title: 'Inputs/NativeSelect',
});

// The label names the select, and choosing an option fires onChange.
export const Default = meta.story({
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Fruit' });
    await userEvent.selectOptions(select, 'pear');
    await expect(select).toHaveValue('pear');
    await expect(onChange).toHaveBeenCalledOnce();
  },
});

export const WithDescription = meta.story({
  args: { description: 'Picked fresh daily.' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('combobox', { name: 'Fruit' }),
    ).toHaveAccessibleDescription('Picked fresh daily.');
  },
});

// The error follows the description, and the border turns destructive.
export const Invalid = meta.story({
  args: {
    description: 'Picked fresh daily.',
    errors: ['Choose a fruit.'],
    isInvalid: true,
  },
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Fruit' });
    await expect(select).toHaveAccessibleDescription(
      'Picked fresh daily. Choose a fruit.',
    );
    await expect(select).toHaveAttribute('aria-invalid', 'true');
    await expect(getComputedStyle(select).borderTopColor).toBe(
      tokenColor('--color-destructive-text'),
    );
  },
});

// A valid field shows no error and adds nothing to the description.
export const Valid = meta.story({
  args: { errors: ['Choose a fruit.'] },
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Fruit' });
    await expect(select).not.toHaveAttribute('aria-describedby');
    await expect(canvas.queryByText('Choose a fruit.')).toBeNull();
  },
});

export const Required = meta.story({
  args: { required: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('combobox', { name: 'Fruit' }),
    ).toBeRequired();
    await expect(canvas.getByText('*')).toBeVisible();
  },
});

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('combobox', { name: 'Fruit' }),
    ).toBeDisabled();
  },
});

// A list box shows its options, so it has no chevron.
export const Multiple = meta.story({
  args: { multiple: true },
  play: async ({ canvas }) => {
    const list = canvas.getByRole('listbox', { name: 'Fruit' });
    await expect(within(list).getAllByRole('option')).toHaveLength(3);
    await expect(
      fieldOf(list).querySelector('[data-slot=native-select-icon]'),
    ).toBeNull();
  },
});

export const Groups = meta.story({
  args: {
    children: (
      <>
        <NativeSelectOptGroup label="Fruit">
          <NativeSelectOption value="apple">Apple</NativeSelectOption>
        </NativeSelectOptGroup>
        <NativeSelectOptGroup label="Vegetables">
          <NativeSelectOption value="carrot">Carrot</NativeSelectOption>
        </NativeSelectOptGroup>
      </>
    ),
    label: 'Produce',
  },
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Produce' });
    await expect(select.querySelectorAll('optgroup')).toHaveLength(2);
    await userEvent.selectOptions(select, 'carrot');
    await expect(select).toHaveValue('carrot');
  },
});

// Heights match Input's sizes.
export const Sizes = meta.story({
  play: async ({ canvas }) => {
    const heights = ['Small', 'Medium', 'Large'].map(
      (name) =>
        canvas.getByRole('combobox', { name }).getBoundingClientRect().height,
    );
    await expect(heights).toEqual([32, 36, 40]);
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <NativeSelect label="Small" size="sm">
        {fruits}
      </NativeSelect>
      <NativeSelect label="Medium">{fruits}</NativeSelect>
      <NativeSelect label="Large" size="lg">
        {fruits}
      </NativeSelect>
    </div>
  ),
});

export const FocusRing = meta.story({
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Fruit' });
    await userEvent.tab();
    await expect(select).toHaveFocus();
    await expect(getComputedStyle(select).outlineStyle).toBe('solid');
  },
});

// The chevron sits at the end of the reading direction, and the select's
// padding keeps the chosen text clear of it.
export const RightToLeft = meta.story({
  args: { label: 'فاكهة' },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'فاكهة' });
    const chevron = fieldOf(select).querySelector(
      '[data-slot=native-select-icon]',
    );
    if (!chevron) throw new Error('No chevron');
    await expect(chevron.getBoundingClientRect().left).toBeLessThan(
      select.getBoundingClientRect().left + 24,
    );
    await expect(getComputedStyle(select).paddingLeft).toBe('32px');
  },
});

function fieldOf(element: HTMLElement) {
  const field = element.closest<HTMLElement>('[data-slot=native-select-field]');
  if (!field) throw new Error('No field');
  return field;
}
