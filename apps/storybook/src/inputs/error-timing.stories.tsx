import type { Meta, StoryObj } from '@storybook/react-vite';

import { parseDate } from '@internationalized/date';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Checkbox } from '@oakoss/ui/components/ui/inputs/checkbox';
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { InputOTP } from '@oakoss/ui/components/ui/inputs/input-otp';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

const meta = { title: 'Inputs/Error timing' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

const tooShort = (value: string) => (value.length < 3 ? 'Too short.' : null);

const errorOf = (root: Element) =>
  root.querySelector('[data-slot="field-error"]')?.textContent ?? null;

function rootsOf(canvasElement: HTMLElement, slot: string) {
  return [
    ...canvasElement.querySelectorAll(`[data-slot="${CSS.escape(slot)}"]`),
  ];
}

// A typed value's error waits for focus to leave the field; once shown, it
// clears and returns as the value changes. Tabbing past shows nothing.
export const Typed: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [name, other] = rootsOf(canvasElement, 'text-field');
    if (!name || !other) throw new Error('No fields');
    const input = canvas.getByRole('textbox', { name: 'Name' });
    await userEvent.type(input, 'a');
    await expect(name).not.toHaveAttribute('data-invalid');
    await userEvent.tab();
    await expect(name).toHaveAttribute('data-invalid', 'true');
    await expect(errorOf(name)).toBe('Too short.');
    await expect(other).not.toHaveAttribute('data-invalid');
    await userEvent.type(input, 'bc');
    await expect(name).not.toHaveAttribute('data-invalid');
    await userEvent.type(input, '{Backspace}');
    await expect(name).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
      <TextField label="Nickname" validate={tooShort} />
    </Form>
  ),
};

// React Aria's own errors wait too: a NumberField's range under
// commitBehavior="validate" and a DateField's minValue show once committed.
export const Builtin: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [number] = rootsOf(canvasElement, 'number-field');
    const [date] = rootsOf(canvasElement, 'date-field');
    if (!number || !date) throw new Error('No fields');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Age' }), '500');
    await expect(number).not.toHaveAttribute('data-invalid');
    await userEvent.tab();
    await expect(number).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('spinbutton', { name: /^month/u }));
    await userEvent.keyboard('01012020');
    await expect(date).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(date).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <NumberField commitBehavior="validate" label="Age" maxValue={10} />
      <DateField label="Born" minValue={parseDate('2021-01-01')} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A chosen value commits as it's chosen: a toggle, a box in a group and an
// option show their error at once.
export const Chosen: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [box] = rootsOf(canvasElement, 'checkbox-field');
    const [group] = rootsOf(canvasElement, 'checkbox-group');
    const [select] = rootsOf(canvasElement, 'select');
    if (!box || !group || !select) throw new Error('No fields');
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Promotions' }));
    await expect(box).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Onions' }));
    await expect(group).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: /Fruit/u }));
    await userEvent.click(await screen.findByRole('option', { name: 'Bad' }));
    await expect(select).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <Checkbox validate={(value) => (value ? 'Not those.' : null)}>
        Promotions
      </Checkbox>
      <CheckboxGroup
        label="Toppings"
        validate={(values) => (values.includes('onions') ? 'No onions.' : null)}
      >
        <CheckboxGroupItem value="onions">Onions</CheckboxGroupItem>
      </CheckboxGroup>
      <Select
        label="Fruit"
        validate={(key) => (key === 'bad' ? 'Not that one.' : null)}
      >
        <SelectItem id="good">Good</SelectItem>
        <SelectItem id="bad">Bad</SelectItem>
      </Select>
    </Form>
  ),
};

// A pasted code commits when focus leaves the field, as a typed one does.
export const PastedCode: Story = {
  play: async ({ canvasElement }) => {
    const [otp] = rootsOf(canvasElement, 'input-otp');
    const input = otp?.querySelector('input');
    if (!otp || !input) throw new Error('No field');
    input.focus();
    await userEvent.paste('111111');
    await expect(otp).not.toHaveAttribute('data-invalid');
    await userEvent.tab();
    await waitFor(async () => {
      await expect(otp).toHaveAttribute('data-invalid', 'true');
    });
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <InputOTP
        label="Code"
        validate={(code) => (code === '111111' ? 'Not that code.' : null)}
      />
      <Button type="submit">Verify</Button>
    </Form>
  ),
};

// Text typed in a ComboBox commits when focus leaves it, and a date picked in
// a DatePicker's calendar commits as it's picked.
export const TypedAndPicked: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [combobox] = rootsOf(canvasElement, 'combobox');
    const [picker] = rootsOf(canvasElement, 'date-picker');
    if (!combobox || !picker) throw new Error('No fields');
    await userEvent.type(canvas.getByRole('combobox'), 'zzz');
    await expect(combobox).not.toHaveAttribute('data-invalid');
    await userEvent.tab();
    await expect(combobox).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: /Calendar/u }));
    await userEvent.click(
      await screen.findByRole('button', { name: /January 5, 2026/u }),
    );
    await waitFor(async () => {
      await expect(picker).toHaveAttribute('data-invalid', 'true');
    });
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <Combobox
        allowsCustomValue
        label="Fruit"
        validate={({ inputValue }) =>
          inputValue === 'zzz' ? 'Not that one.' : null
        }
      >
        <ComboboxItem id="apple">Apple</ComboboxItem>
      </Combobox>
      <DatePicker
        defaultValue={parseDate('2026-01-10')}
        label="Due"
        validate={(date) => (date.day === 5 ? 'Not the fifth.' : null)}
      />
    </Form>
  ),
};

// A submit attempt shows every field's error, untouched ones included, focuses
// the first, and a reset hides them again.
export const SubmitAndReset: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [name] = rootsOf(canvasElement, 'text-field');
    if (!name) throw new Error('No field');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(name).toHaveAttribute('data-invalid', 'true');
    await expect(errorOf(name)).toBe('Too short.');
    await waitFor(async () => {
      await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    await expect(name).not.toHaveAttribute('data-invalid');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
      <Button type="submit">Save</Button>
      <Button type="reset">Reset</Button>
    </Form>
  ),
};

// errorTiming="change" shows errors as the value changes, "submit" only after
// a submit attempt; a field's own errorTiming overrides its Form's, and an
// isInvalid the consumer controls keeps its own timing.
export const Timings: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [live, waits, controlled] = rootsOf(canvasElement, 'text-field');
    if (!live || !waits || !controlled) throw new Error('No fields');
    await expect(controlled).toHaveAttribute('data-invalid', 'true');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Live' }), 'a');
    await expect(live).toHaveAttribute('data-invalid', 'true');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Waits' }), 'a');
    await userEvent.tab();
    await expect(waits).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(waits).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form
      errorTiming="submit"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <TextField errorTiming="change" label="Live" validate={tooShort} />
      <TextField label="Waits" validate={tooShort} />
      <TextField errorMessage="Taken." isInvalid label="Controlled" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};
