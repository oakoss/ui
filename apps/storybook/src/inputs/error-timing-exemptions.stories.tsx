import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { CheckboxGroupContext, TextFieldContext } from 'react-aria-components';
import { expect } from 'storybook/test';

// Errors the consumer or the server controls show at once, whatever the
// field's errorTiming.
const meta = { title: 'Inputs/Error timing/Exemptions' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

function fieldsOf(canvasElement: HTMLElement) {
  return canvasElement.querySelectorAll(
    '[data-slot="text-field"], [data-slot="checkbox-group"], [data-slot="date-range-picker"]',
  );
}

// A server error from Form's validationErrors, under the field's name, or a
// DateRangePicker's startName or endName.
export const ServerErrors: Story = {
  play: async ({ canvasElement }) => {
    const fields = fieldsOf(canvasElement);
    await expect(fields).toHaveLength(3);
    for (const field of fields) {
      await expect(field).toHaveAttribute('data-invalid', 'true');
    }
    await expect(fields[0]).toHaveTextContent('Taken.');
  },
  render: () => (
    <Form
      onSubmit={preventSubmit}
      validationBehavior="aria"
      validationErrors={{ name: 'Taken.', start: 'Booked.', to: 'Booked.' }}
    >
      <TextField label="Name" name="name" />
      <DateRangePicker endName="end" label="Stay" startName="start" />
      <DateRangePicker endName="to" label="Return" startName="from" />
    </Form>
  ),
};

// An isInvalid or name from a field's context counts as the consumer's own.
export const FromContext: Story = {
  play: async ({ canvasElement }) => {
    const fields = fieldsOf(canvasElement);
    await expect(fields).toHaveLength(3);
    for (const field of fields) {
      await expect(field).toHaveAttribute('data-invalid', 'true');
    }
  },
  render: () => (
    <Form
      onSubmit={preventSubmit}
      validationBehavior="aria"
      validationErrors={{ nick: 'Taken.' }}
    >
      <TextFieldContext value={{ isInvalid: true }}>
        <TextField errorMessage="From context." label="Controlled" />
      </TextFieldContext>
      <TextFieldContext value={{ name: 'nick' }}>
        <TextField label="Nickname" />
      </TextFieldContext>
      <CheckboxGroupContext value={{ isInvalid: true }}>
        <CheckboxGroup errorMessage="From context." label="Toppings">
          <CheckboxGroupItem value="olives">Olives</CheckboxGroupItem>
        </CheckboxGroup>
      </CheckboxGroupContext>
    </Form>
  ),
};
