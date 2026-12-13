import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
import { createRef, useState } from 'react';
import { Form } from 'react-aria-components';
import { expect, userEvent } from 'storybook/test';

const meta = {
  args: { label: 'Toppings' },
  component: CheckboxGroup,
  title: 'Inputs/Checkbox Group/Submit',
} satisfies Meta<typeof CheckboxGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

// A submit that finds the group filled flags nothing, so clearing the value
// in state afterwards, as a form library's reset does, shows no error until
// the next submit finds it empty.
export const ClearedAfterSubmit: Story = {
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group');
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Olives' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(canvas.getByText('Sent olives')).toBeVisible();
    await expect(group).not.toHaveAttribute('data-invalid');
    await expect(group).not.toHaveAccessibleDescription();
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(group).toHaveAttribute('data-invalid', 'true');
  },
  render: () => <ClearedDemo />,
};

function ClearedDemo() {
  const [value, setValue] = useState<string[]>([]);
  const [sent, setSent] = useState('');
  return (
    <Form
      className="flex flex-col items-start gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setSent(`Sent ${value.join(', ')}`);
        setValue([]);
      }}
      validationBehavior="aria"
    >
      <CheckboxGroup
        isRequired
        label="Toppings"
        onChange={setValue}
        value={value}
      >
        <Options />
      </CheckboxGroup>
      <Button type="submit">Order</Button>
      <p>{sent}</p>
    </Form>
  );
}

// Aria validation doesn't stop the submit; a consumer's own error outranks the
// group's report, and a blank requiredLabel falls back to the default.
export const AriaSubmit: Story = {
  play: async ({ canvas }) => {
    const [plain, consumer, blank] = canvas.getAllByRole('group');
    if (!plain || !consumer || !blank) throw new Error('Missing groups');
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(canvas.getByText('Submitted 1')).toBeVisible();
    await expect(plain).toHaveAccessibleDescription(
      'Select at least one option.',
    );
    await expect(consumer).toHaveAccessibleDescription('Out of olives.');
    await expect(blank).toHaveAttribute('data-invalid', 'true');
    await expect(blank).toHaveAccessibleDescription(
      'Select at least one option.',
    );
  },
  render: () => <AriaSubmitDemo />,
};

function AriaSubmitDemo() {
  const [submits, setSubmits] = useState(0);
  return (
    <Form
      className="flex flex-col items-start gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmits((count) => count + 1);
      }}
      validationBehavior="aria"
    >
      <CheckboxGroup isRequired label="Plain">
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        errors={['Out of olives.']}
        isInvalid
        isRequired
        label="Consumer"
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroup isRequired label="Blank" requiredLabel=" ">
        <Options />
      </CheckboxGroup>
      <Button type="submit">Order</Button>
      <p>{`Submitted ${submits}`}</p>
    </Form>
  );
}

// A consumer's ref reaches the group's element alongside the group's own.
export const RefForwarded: Story = {
  play: async ({ canvas }) => {
    await expect(groupRef.current).toBe(canvas.getByRole('group'));
  },
  render: () => (
    <CheckboxGroup label="Toppings" ref={groupRef}>
      <Options />
    </CheckboxGroup>
  ),
};

const groupRef = createRef<HTMLDivElement>();

function Options() {
  return (
    <>
      <CheckboxGroupItem value="cheese">Cheese</CheckboxGroupItem>
      <CheckboxGroupItem value="olives">Olives</CheckboxGroupItem>
    </>
  );
}
