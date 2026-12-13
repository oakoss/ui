import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { createRef, useState } from 'react';
import { Form } from 'react-aria-components';
import { expect, userEvent } from 'storybook/test';

const meta = {
  args: { label: 'Plan' },
  component: RadioGroup,
  title: 'Inputs/RadioGroup/Submit',
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// A group finds its form at each event, not once: one it joins by id from
// outside, one that mounts after the group, and a submit stopped by a
// control outside the form that joins it by id all count.
export const FormOwner: Story = {
  play: async ({ canvas }) => {
    const [byId, blocked, later] = canvas.getAllByRole('radiogroup');
    if (!byId || !blocked || !later) throw new Error('Missing groups');
    await userEvent.click(canvas.getByRole('button', { name: 'Send by id' }));
    await expect(byId).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Send blocked' }));
    await expect(blocked).toHaveAttribute('data-invalid', 'true');
    await expect(later).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('button', { name: 'Add form' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Send later' }),
    );
    await expect(later).toHaveAttribute('data-invalid', 'true');
  },
  render: () => <FormOwnerDemo />,
};

function FormOwnerDemo() {
  const [hasForm, setHasForm] = useState(false);
  return (
    <div className="flex flex-col items-start gap-6">
      <form id="radio-by-id" onSubmit={preventSubmit}>
        <Button type="submit">Send by id</Button>
      </form>
      <RadioGroup
        form="radio-by-id"
        isRequired
        label="By id"
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      <form
        className="flex flex-col items-start gap-6"
        id="radio-blocked"
        onSubmit={preventSubmit}
      >
        <RadioGroup isRequired label="Blocked" validationBehavior="aria">
          <Options />
        </RadioGroup>
        <Button type="submit">Send blocked</Button>
      </form>
      <input aria-label="Name" form="radio-blocked" required />
      <RadioGroup
        form="radio-later"
        isRequired
        label="Later"
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      {hasForm ? (
        <form id="radio-later" onSubmit={preventSubmit}>
          <Button type="submit">Send later</Button>
        </form>
      ) : (
        <Button onPress={() => setHasForm(true)}>Add form</Button>
      )}
    </div>
  );
}

// A submit that finds the group filled flags nothing, so clearing the value
// in state afterwards, as a form library's reset does, shows no error until
// the next submit finds it empty.
export const ClearedAfterSubmit: Story = {
  play: async ({ canvas }) => {
    const group = canvas.getByRole('radiogroup');
    await userEvent.click(canvas.getByRole('radio', { name: 'Team' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(canvas.getByText('Sent team')).toBeVisible();
    await expect(group).not.toHaveAttribute('data-invalid');
    await expect(group).not.toHaveAccessibleDescription();
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(group).toHaveAttribute('data-invalid', 'true');
  },
  render: () => <ClearedDemo />,
};

function ClearedDemo() {
  const [value, setValue] = useState<null | string>(null);
  const [sent, setSent] = useState('');
  return (
    <Form
      className="flex flex-col items-start gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setSent(`Sent ${value ?? 'nothing'}`);
        setValue(null);
      }}
      validationBehavior="aria"
    >
      <RadioGroup isRequired label="Plan" onChange={setValue} value={value}>
        <Options />
      </RadioGroup>
      <Button type="submit">Order</Button>
      <p>{sent}</p>
    </Form>
  );
}

// A consumer's ref reaches the group's element alongside the group's own.
export const RefForwarded: Story = {
  play: async ({ canvas }) => {
    await expect(groupRef.current).toBe(canvas.getByRole('radiogroup'));
  },
  render: () => (
    <RadioGroup label="Plan" ref={groupRef}>
      <Options />
    </RadioGroup>
  ),
};

const groupRef = createRef<HTMLDivElement>();

function Options() {
  return (
    <>
      <RadioGroupItem value="free">Free</RadioGroupItem>
      <RadioGroupItem value="team">Team</RadioGroupItem>
    </>
  );
}
