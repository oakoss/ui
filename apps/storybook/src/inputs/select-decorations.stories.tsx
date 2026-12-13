import type { Meta, StoryObj } from '@storybook/react-vite';

import * as Icon from '@oakoss/ui/components/icons';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

const SingleSelect = Select<object>;

const fruits = (
  <>
    <SelectItem id="apple">Apple</SelectItem>
    <SelectItem id="banana">Banana</SelectItem>
  </>
);

const meta = {
  args: { children: fruits, label: 'Fruit' },
  component: SingleSelect,
  title: 'Inputs/Select/Decorations',
} satisfies Meta<typeof SingleSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

// Text inside the trigger joins its name, after the label, before or after a
// pick; an element is decoration.
export const Text: Story = {
  args: { description: 'Ships tomorrow.', end: 'incl. tax', start: 'Ship to:' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /Fruit/u });
    await userEvent.click(button);
    await userEvent.click(await screen.findByRole('option', { name: 'Apple' }));
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await expect(button).toHaveTextContent('Apple');
    await expect(button).toHaveAccessibleName('Fruit Ship to: Apple incl. tax');
    await expect(button).toHaveAccessibleDescription('Ships tomorrow.');
    await expect(within(button).getByText('Ship to:')).toBeVisible();
    await expect(within(button).getByText('incl. tax')).toBeVisible();
    await expect(canvas.getAllByText('Ship to:')).toHaveLength(1);
    await expect(
      button.querySelector('[data-slot=select-value]')?.nextElementSibling,
    ).toHaveTextContent('incl. tax');
    await expect(
      canvas.getByRole('button', { name: 'Select an item Size' }),
    ).not.toHaveAccessibleDescription();
  },
  render: (args) => (
    <div className="flex flex-col gap-4">
      <SingleSelect {...args} />
      <SingleSelect label="Size" start={<Icon.Search aria-hidden />}>
        {fruits}
      </SingleSelect>
    </div>
  ),
};

export const TextWithAriaLabel: Story = {
  args: {
    'aria-label': 'Fruit',
    end: 'incl. tax',
    label: undefined,
    start: 'Ship to',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toHaveAccessibleName(
      'Fruit Ship to Select an item incl. tax',
    );
  },
};
