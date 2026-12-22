import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { createRef, useState } from 'react';
import {
  Form,
  RadioGroupContext,
  type ValidationResult,
} from 'react-aria-components';
import { expect, fn, userEvent, within } from 'storybook/test';

import { part } from '#/helpers/parts';

const onChange = fn<(value: string) => void>();

const meta = {
  args: {
    children: (
      <>
        <RadioGroupItem value="free">Free</RadioGroupItem>
        <RadioGroupItem description="Up to 20 seats." value="team">
          Team
        </RadioGroupItem>
        <RadioGroupItem value="enterprise">Enterprise</RadioGroupItem>
      </>
    ),
    label: 'Plan',
    onChange,
  },
  beforeEach: () => {
    onChange.mockClear();
  },
  component: RadioGroup,
  title: 'Inputs/RadioGroup',
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

// The group is named by its label, each option by its own, and an option's
// description describes that option alone.
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('radiogroup', { name: 'Plan' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('radio', { name: 'Team' }),
    ).toHaveAccessibleDescription('Up to 20 seats.');
    await expect(
      canvas.getByRole('radio', { name: 'Free' }),
    ).not.toHaveAccessibleDescription();
  },
};

// Clicking an option's label selects it; arrow keys move the selection, and
// Tab lands on the selected option.
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Free'));
    await expect(canvas.getByRole('radio', { name: 'Free' })).toBeChecked();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Team' })).toBeChecked();
    await expect(onChange.mock.calls).toEqual([['free'], ['team']]);
  },
};

// The group's description and error describe the group, and its required
// mark is hidden from the name.
export const Validation: Story = {
  args: {
    description: 'Billed monthly.',
    errorMessage: 'Choose a plan.',
    isInvalid: true,
    isRequired: true,
  },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('radiogroup', { name: 'Plan' });
    await expect(group).toHaveAccessibleDescription(
      'Billed monthly. Choose a plan.',
    );
    // React Aria adds the group's description and error to each option's.
    await expect(
      canvas.getByRole('radio', { name: 'Team' }),
    ).toHaveAccessibleDescription(
      'Up to 20 seats. Choose a plan. Billed monthly.',
    );
    await expect(group).toHaveAttribute('aria-invalid', 'true');
    const label = part('field-label', group);
    await expect(within(label).getByText('*')).toBeVisible();
    // A group's description and error sit above the options, so they're
    // read before the list.
    await expect(
      [...group.children].map((child) =>
        child instanceof HTMLElement ? child.dataset.slot : undefined,
      ),
    ).toEqual(['field-label', 'field-description', 'field-error', undefined]);
  },
};

export const Errors: Story = {
  args: { errors: ['Choose a plan.'], isInvalid: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('radiogroup', { name: 'Plan' }),
    ).toHaveAccessibleDescription('Choose a plan.');
  },
};

const joinErrors = (validation: ValidationResult) =>
  validation.validationErrors.join(' / ');

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

function Options() {
  return (
    <>
      <RadioGroupItem value="free">Free</RadioGroupItem>
      <RadioGroupItem value="team">Team</RadioGroupItem>
    </>
  );
}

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

// Aria validation doesn't stop the submit; a consumer's own error outranks the
// group's report, and a blank requiredLabel falls back to the default.
export const AriaSubmit: Story = {
  play: async ({ canvas }) => {
    const [plain, consumer, blank] = canvas.getAllByRole('radiogroup');
    if (!plain || !consumer || !blank) throw new Error('Missing groups');
    await userEvent.click(canvas.getByRole('button', { name: 'Order' }));
    await expect(canvas.getByText('Submitted 1')).toBeVisible();
    await expect(plain).toHaveAccessibleDescription('Select an option.');
    await expect(consumer).toHaveAccessibleDescription('Plan sold out.');
    await expect(blank).toHaveAttribute('data-invalid', 'true');
    await expect(blank).toHaveAccessibleDescription('Select an option.');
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
      <RadioGroup isRequired label="Plain">
        <Options />
      </RadioGroup>
      <RadioGroup
        errors={['Plan sold out.']}
        isInvalid
        isRequired
        label="Consumer"
      >
        <Options />
      </RadioGroup>
      <RadioGroup isRequired label="Blank" requiredLabel=" ">
        <Options />
      </RadioGroup>
      <Button type="submit">Order</Button>
      <p>{`Submitted ${submits}`}</p>
    </Form>
  );
}

const groupRef = createRef<HTMLDivElement>();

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

// Horizontal lays the options out in a row, matching the arrow keys.
export const Horizontal: Story = {
  args: { orientation: 'horizontal' },
  play: async ({ canvas }) => {
    const [first, second] = canvas
      .getAllByRole('radio')
      .map((radio) => radio.closest('label')?.getBoundingClientRect());
    await expect(Math.round(second?.top ?? 0)).toBe(
      Math.round(first?.top ?? 1),
    );
    await expect(second?.left).toBeGreaterThan(first?.right ?? 0);
  },
};

// Right to left, the arrow keys follow the reading direction.
export const RightToLeft: Story = {
  args: { orientation: 'horizontal' },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Free'));
    await userEvent.keyboard('{ArrowLeft}');
    await expect(canvas.getByRole('radio', { name: 'Team' })).toBeChecked();
    await expect(
      Math.round(part('field-description').getBoundingClientRect().right),
    ).toBe(
      Math.round(
        (canvas
          .getByRole('radio', { name: 'Team' })
          .closest('label')
          ?.getBoundingClientRect().right ?? 0) - 24,
      ),
    );
  },
};

export const DisabledItem: Story = {
  args: {
    children: (
      <>
        <RadioGroupItem value="free">Free</RadioGroupItem>
        <RadioGroupItem isDisabled value="team">
          Team
        </RadioGroupItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('radio', { name: 'Team' })).toBeDisabled();
    await userEvent.click(canvas.getByText('Team'), { pointerEventsCheck: 0 });
    await expect(canvas.getByRole('radio', { name: 'Team' })).not.toBeChecked();
  },
};
