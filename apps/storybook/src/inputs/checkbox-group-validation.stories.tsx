import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
import { createRef, useState } from 'react';
import {
  CheckboxGroupContext,
  Form,
  type ValidationResult,
} from 'react-aria-components';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  args: { label: 'Toppings' },
  component: CheckboxGroup,
  title: 'Inputs/Checkbox Group/Validation',
} satisfies Meta<typeof CheckboxGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

const joinErrors = (validation: ValidationResult) =>
  validation.validationErrors.join(' / ');

const noOlives = (value: string[]) =>
  value.includes('olives') ? 'No olives today.' : null;

// The group's errors come from its errors prop, its errorMessage, or its
// validate function, which aria validation under errorTiming="change" shows
// without a submit.
export const Errors: Story = {
  play: async ({ canvas }) => {
    const [fromErrors, fromMessage, fromValidate] =
      canvas.getAllByRole('group');
    await expect(fromErrors).toHaveAccessibleDescription('Server says no.');
    await expect(fromMessage).toHaveAccessibleDescription('Choose wisely.');
    await expect(fromValidate).toHaveAccessibleDescription('No olives today.');
  },
  render: () => (
    <div className="flex flex-col items-start gap-6">
      <CheckboxGroup errors={['Server says no.']} isInvalid label="Server">
        <Options />
      </CheckboxGroup>
      <CheckboxGroup errorMessage="Choose wisely." isInvalid label="Message">
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        defaultValue={['olives']}
        errorTiming="change"
        label="Validate"
        validate={noOlives}
        validationBehavior="aria"
      >
        <Options />
      </CheckboxGroup>
    </div>
  ),
};

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// Under aria validation a required group with nothing checked shows
// requiredLabel once its form is submitted, not before, including when a form
// library passes an empty errors list or the group reads the errors itself,
// and clears when a box is checked or the form resets. Aria validation comes
// from the group, a Form or context, and leaves the boxes unrequired, so a
// form still submits. An optional or disabled group stays valid, and a group
// reports only its own form's submit.
export const RequiredErrors: Story = {
  play: async ({ canvas }) => {
    const groups = canvas.getAllByRole('group');
    const [
      required,
      emptyErrors,
      optional,
      disabled,
      ownMessage,
      fromContext,
      fromForm,
    ] = groups;
    if (!required || !fromForm) throw new Error('Missing groups');
    for (const group of groups) {
      await expect(group).not.toHaveAttribute('data-invalid');
      await expect(group).not.toHaveAccessibleDescription();
    }
    for (const box of canvas.getAllByRole('checkbox')) {
      await expect(box).not.toHaveAttribute('required');
    }
    const [order, orderForm] = canvas.getAllByRole('button', { name: 'Order' });
    if (!order || !orderForm) throw new Error('No Order buttons');
    await userEvent.click(order);
    await expect(required).toHaveAttribute('data-invalid', 'true');
    await expect(required).toHaveAccessibleDescription('Pick a topping.');
    for (const group of [emptyErrors, ownMessage, fromContext]) {
      await expect(group).toHaveAttribute('data-invalid', 'true');
      await expect(group).toHaveAccessibleDescription(
        'Select at least one option.',
      );
    }
    for (const group of [optional, disabled, fromForm]) {
      await expect(group).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(
      within(required).getByRole('checkbox', { name: 'Olives' }),
    );
    await expect(required).not.toHaveAttribute('data-invalid');
    await expect(required).not.toHaveAccessibleDescription();
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    for (const group of [emptyErrors, ownMessage, fromContext]) {
      await expect(group).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(orderForm);
    await expect(fromForm).toHaveAttribute('data-invalid', 'true');
    await expect(fromForm).toHaveAccessibleDescription(
      'Select at least one option.',
    );
  },
  render: () => (
    <div className="flex flex-col items-start gap-6">
      <form
        className="flex flex-col items-start gap-6"
        onSubmit={preventSubmit}
      >
        <AriaGroups />
        <div className="flex gap-2">
          <Button type="submit">Order</Button>
          <Button type="reset" variant="outline">
            Reset
          </Button>
        </div>
      </form>
      <Form
        className="flex flex-col items-start gap-6"
        onSubmit={preventSubmit}
        validationBehavior="aria"
      >
        <CheckboxGroup isRequired label="From form">
          <Options />
        </CheckboxGroup>
        <Button type="submit">Order</Button>
      </Form>
    </div>
  ),
};

function AriaGroups() {
  return (
    <>
      <CheckboxGroup
        isRequired
        label="Required"
        requiredLabel="Pick a topping."
        validationBehavior="aria"
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        errors={[]}
        isRequired
        label="Form library"
        validationBehavior="aria"
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroup label="Optional" validationBehavior="aria">
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        isDisabled
        isRequired
        label="Disabled"
        validationBehavior="aria"
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        errorMessage={joinErrors}
        isRequired
        label="Own message"
        validationBehavior="aria"
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroupContext value={{ validationBehavior: 'aria' }}>
        <CheckboxGroup isRequired label="From context">
          <Options />
        </CheckboxGroup>
      </CheckboxGroupContext>
    </>
  );
}

// Native validation shows nothing until a change or submit commits it, and
// then only the boxes' own valueMissing.
export const ErrorsOnSubmit: Story = {
  play: async ({ canvas }) => {
    const groups = canvas.getAllByRole('group');
    for (const group of groups) {
      await expect(group).not.toHaveAttribute('data-invalid');
      await expect(group).not.toHaveAccessibleDescription();
    }
    const [fromValidate, required, emptyErrors, ownMessage] = groups;
    const [olives] = canvas.getAllByRole('checkbox', { name: 'Olives' });
    if (!olives) throw new Error('No Olives');
    await userEvent.click(olives);
    await expect(required).not.toHaveAccessibleDescription();
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(fromValidate).toHaveAccessibleDescription('No olives today.');
    await expect(required).toHaveAccessibleDescription('Pick a topping.');
    await expect(emptyErrors).toHaveAccessibleDescription(
      'Select at least one option.',
    );
    await expect(ownMessage).toHaveAttribute('data-invalid', 'true');
    await expect(ownMessage).not.toHaveAccessibleDescription(
      /Select at least one option/u,
    );
  },
  render: () => (
    <form
      className="flex flex-col items-start gap-6"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <CheckboxGroup label="Validate" validate={noOlives}>
        <Options />
      </CheckboxGroup>
      <CheckboxGroup
        isRequired
        label="Required"
        requiredLabel="Pick a topping."
      >
        <Options />
      </CheckboxGroup>
      <CheckboxGroup errors={[]} isRequired label="Form">
        <Options />
      </CheckboxGroup>
      <CheckboxGroup errorMessage={joinErrors} isRequired label="Own message">
        <Options />
      </CheckboxGroup>
      <Button type="submit">Order</Button>
    </form>
  ),
};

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

const groupRef = createRef<HTMLDivElement>();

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

function Options() {
  return (
    <>
      <CheckboxGroupItem value="cheese">Cheese</CheckboxGroupItem>
      <CheckboxGroupItem value="olives">Olives</CheckboxGroupItem>
    </>
  );
}
