import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import {
  Form,
  RadioGroupContext,
  type ValidationResult,
} from 'react-aria-components';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  args: { label: 'Plan' },
  component: RadioGroup,
  title: 'Inputs/RadioGroup/Validation',
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

const joinErrors = (validation: ValidationResult) =>
  validation.validationErrors.join(' / ');

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// Under aria validation a required group with nothing selected shows
// requiredLabel once its form is submitted, not before, and clears when an
// option is picked or the form resets. Aria validation comes from the group,
// a Form or context, and leaves the radios unrequired, so a form still
// submits. An optional or disabled group stays valid, and a group reports
// only its own form's submit attempt, including one a native field stops.
export const RequiredErrors: Story = {
  play: async ({ canvas }) => {
    const groups = canvas.getAllByRole('radiogroup');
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
    for (const radio of canvas.getAllByRole('radio')) {
      await expect(radio).not.toHaveAttribute('required');
    }
    const [order, orderForm] = canvas.getAllByRole('button', { name: 'Order' });
    if (!order || !orderForm) throw new Error('No Order buttons');
    await userEvent.click(order);
    await expect(required).toHaveAttribute('aria-invalid', 'true');
    await expect(required).toHaveAccessibleDescription('Pick a plan.');
    for (const group of [emptyErrors, ownMessage, fromContext]) {
      await expect(group).toHaveAttribute('data-invalid', 'true');
      await expect(group).toHaveAccessibleDescription('Select an option.');
    }
    for (const group of [optional, disabled, fromForm]) {
      await expect(group).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(
      within(required).getByRole('radio', { name: 'Team' }),
    );
    await expect(required).not.toHaveAttribute('data-invalid');
    await expect(required).not.toHaveAccessibleDescription();
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    for (const group of [emptyErrors, ownMessage, fromContext]) {
      await expect(group).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(orderForm);
    await expect(fromForm).toHaveAttribute('data-invalid', 'true');
    await expect(fromForm).toHaveAccessibleDescription('Select an option.');
  },
  render: () => (
    <div className="flex flex-col items-start gap-6">
      <form
        className="flex flex-col items-start gap-6"
        onSubmit={preventSubmit}
      >
        <AriaGroups />
        {/* Natively invalid, so this form's submit stops at its invalid
            event; React Aria's aria Form below skips native validation. */}
        <input aria-label="Name" required />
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
        <RadioGroup isRequired label="From form">
          <Options />
        </RadioGroup>
        <Button type="submit">Order</Button>
      </Form>
    </div>
  ),
};

function AriaGroups() {
  return (
    <>
      <RadioGroup
        isRequired
        label="Required"
        requiredLabel="Pick a plan."
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      <RadioGroup
        errors={[]}
        isRequired
        label="Form library"
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      <RadioGroup label="Optional" validationBehavior="aria">
        <Options />
      </RadioGroup>
      <RadioGroup
        isDisabled
        isRequired
        label="Disabled"
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      <RadioGroup
        errorMessage={joinErrors}
        isRequired
        label="Own message"
        validationBehavior="aria"
      >
        <Options />
      </RadioGroup>
      <RadioGroupContext value={{ validationBehavior: 'aria' }}>
        <RadioGroup isRequired label="From context">
          <Options />
        </RadioGroup>
      </RadioGroupContext>
    </>
  );
}

// An invalid group with no message renders no empty error element, which
// would push the options down.
export const InvalidNoMessage: Story = {
  args: { isInvalid: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('radiogroup')).toHaveAttribute(
      'data-invalid',
      'true',
    );
    await expect(
      canvasElement.querySelector('[data-slot="field-error"]'),
    ).toBeNull();
  },
  render: (args) => (
    <RadioGroup {...args}>
      <Options />
    </RadioGroup>
  ),
};

// Native validation shows nothing until a submit, then the radios' own
// valueMissing, worded by requiredLabel.
export const ErrorsOnSubmit: Story = {
  play: async ({ canvas }) => {
    const [required, ownMessage] = canvas.getAllByRole('radiogroup');
    if (!required || !ownMessage) throw new Error('Missing groups');
    await expect(required).not.toHaveAttribute('data-invalid');
    await expect(
      within(required).getByRole('radio', { name: 'Free' }),
    ).toHaveAttribute('required');
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(required).toHaveAttribute('data-invalid', 'true');
    await expect(required).toHaveAccessibleDescription('Pick a plan.');
    await expect(ownMessage).toHaveAttribute('data-invalid', 'true');
    await expect(ownMessage).not.toHaveAccessibleDescription(
      /Select an option/u,
    );
  },
  render: () => (
    <form className="flex flex-col items-start gap-6" onSubmit={preventSubmit}>
      <RadioGroup isRequired label="Required" requiredLabel="Pick a plan.">
        <Options />
      </RadioGroup>
      <RadioGroup errorMessage={joinErrors} isRequired label="Own message">
        <Options />
      </RadioGroup>
      <Button type="submit">Order</Button>
    </form>
  ),
};

function Options() {
  return (
    <>
      <RadioGroupItem value="free">Free</RadioGroupItem>
      <RadioGroupItem value="team">Team</RadioGroupItem>
    </>
  );
}
