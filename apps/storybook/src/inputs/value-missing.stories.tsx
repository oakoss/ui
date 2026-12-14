import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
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
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { useState } from 'react';
import {
  DateFieldContext,
  Form,
  SelectContext,
  TextFieldContext,
} from 'react-aria-components';
import { expect, userEvent } from 'storybook/test';

const meta = { title: 'Inputs/Value missing' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// Each field's root by its data-slot, with its default message.
const fields = [
  ['select', 'Select an option.'],
  ['combobox', 'Select an option.'],
  ['date-field', 'Enter a date.'],
  ['time-field', 'Enter a time.'],
  ['date-picker', 'Enter a date.'],
  ['date-range-picker', 'Enter a date range.'],
] as const;

function errorOf(root: Element) {
  return root.querySelector('[data-slot="field-error"]')?.textContent;
}

function rootOf(canvasElement: HTMLElement, slot: string) {
  const root = canvasElement.querySelector(`[data-slot="${CSS.escape(slot)}"]`);
  if (!root) throw new Error(`No ${slot}`);
  return root;
}

// Under aria validation React Aria never marks an empty required field with a
// null value invalid, since it skips `validate` on null. Each field reports
// its own valueMissing once a submit finds it empty, not before, and the
// submit still goes through.
export const RequiredAria: Story = {
  play: async ({ canvas, canvasElement }) => {
    const roots = fields.map(([slot]) => rootOf(canvasElement, slot));
    for (const root of roots) {
      await expect(root).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(canvas.getByText('Submitted 1')).toBeVisible();
    for (const [index, root] of roots.entries()) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
      await expect(errorOf(root)).toBe(fields[index]?.[1]);
    }
  },
  render: () => <RequiredForm />,
};

function RequiredForm({
  validationBehavior = 'aria',
}: {
  validationBehavior?: 'aria' | 'native';
}) {
  const [submits, setSubmits] = useState(0);
  return (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmits((count) => count + 1);
      }}
      validationBehavior={validationBehavior}
    >
      <Select isRequired label="Fruit">
        <SelectItem id="apple">Apple</SelectItem>
        <SelectItem id="pear">Pear</SelectItem>
      </Select>
      <Combobox isRequired label="Color">
        <ComboboxItem id="red">Red</ComboboxItem>
        <ComboboxItem id="blue">Blue</ComboboxItem>
      </Combobox>
      <DateField isRequired label="Birthday" />
      <TimeField isRequired label="Alarm" />
      <DatePicker isRequired label="Arrival" />
      <DateRangePicker isRequired label="Stay" />
      <Button type="submit">Save</Button>
      <p>{`Submitted ${submits}`}</p>
    </Form>
  );
}

// A read-only field reports nothing: its user can't fill it.
export const ReadOnlySkipped: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const roots = canvasElement.querySelectorAll('[data-slot]');
    await expect(roots.length).toBeGreaterThan(0);
    await expect(canvasElement.querySelector('[data-invalid]')).toBeNull();
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <CheckboxGroup isReadOnly isRequired label="Toppings">
        <CheckboxGroupItem value="cheese">Cheese</CheckboxGroupItem>
      </CheckboxGroup>
      <Combobox isReadOnly isRequired label="Color">
        <ComboboxItem id="red">Red</ComboboxItem>
      </Combobox>
      <DateField isReadOnly isRequired label="Birthday" />
      <TimeField isReadOnly isRequired label="Alarm" />
      <DatePicker isReadOnly isRequired label="Arrival" />
      <DateRangePicker isReadOnly isRequired label="Stay" />
      <RadioGroup isReadOnly isRequired label="Plan">
        <RadioGroupItem value="free">Free</RadioGroupItem>
      </RadioGroup>
      <NumberField isReadOnly isRequired label="Age" />
      <TextField isReadOnly isRequired label="Name" />
      {/* Read-only and disabled from a field's context count too. */}
      <TextFieldContext value={{ isReadOnly: true }}>
        <TextField isRequired label="Nickname" />
      </TextFieldContext>
      <DateFieldContext value={{ isReadOnly: true }}>
        <DateField isRequired label="Anniversary" />
      </DateFieldContext>
      <SelectContext value={{ isDisabled: true }}>
        <Select isRequired label="Fruit">
          <SelectItem id="apple">Apple</SelectItem>
        </Select>
      </SelectContext>
      <TextFieldContext value={{ isDisabled: true }}>
        <TextField isRequired label="Email" />
      </TextFieldContext>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// Native validation blocks the submit and shows each field's own valueMissing,
// worded by requiredLabel rather than the browser's message.
export const RequiredNative: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(canvas.getByText('Submitted 0')).toBeVisible();
    for (const [slot, message] of fields) {
      const root = rootOf(canvasElement, slot);
      await expect(root).toHaveAttribute('data-invalid', 'true');
      await expect(errorOf(root)).toBe(message);
    }
  },
  render: () => <RequiredForm validationBehavior="native" />,
};

// isRequired from a field's context counts, as React Aria resolves it, and a
// prop overrides it; a range missing one end is as empty as one missing both.
export const RequiredFrom: Story = {
  play: async ({ canvas, canvasElement }) => {
    const range = rootOf(canvasElement, 'date-range-picker');
    const [startMonth] = range.querySelectorAll('[role="spinbutton"]');
    if (!startMonth) throw new Error('No start segments');
    await userEvent.click(startMonth);
    await userEvent.keyboard('01052026');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const [fromContext, overridden] = canvasElement.querySelectorAll(
      '[data-slot="select"]',
    );
    await expect(fromContext).toHaveAttribute('data-invalid', 'true');
    await expect(overridden).not.toHaveAttribute('data-invalid');
    await expect(range).toHaveAttribute('data-invalid', 'true');
    await expect(errorOf(range)).toBe('Enter a date range.');
  },
  render: () => (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <SelectContext value={{ isRequired: true }}>
        <Select label="Fruit">
          <SelectItem id="apple">Apple</SelectItem>
        </Select>
        <Select isRequired={false} label="Snack">
          <SelectItem id="nuts">Nuts</SelectItem>
        </Select>
      </SelectContext>
      <DateRangePicker isRequired label="Stay" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A multiple Select is empty with an empty list, and a Combobox that allows a
// custom value is filled by typed text alone.
export const EmptyKinds: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.type(canvas.getByRole('combobox', { name: 'Tag' }), 'new');
    // Closes the list, which hides the rest of the page while open.
    await userEvent.tab();
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const select = canvasElement.querySelector('[data-slot="select"]');
    const combobox = canvasElement.querySelector('[data-slot="combobox"]');
    if (!select || !combobox) throw new Error('Missing fields');
    await expect(select).toHaveAttribute('data-invalid', 'true');
    await expect(combobox).not.toHaveAttribute('data-invalid');
  },
  render: () => (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <Select isRequired label="Fruits" selectionMode="multiple">
        <SelectItem id="apple">Apple</SelectItem>
        <SelectItem id="pear">Pear</SelectItem>
      </Select>
      <Combobox allowsCustomValue isRequired label="Tag">
        <ComboboxItem id="urgent">Urgent</ComboboxItem>
      </Combobox>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A formNoValidate submit, such as Save draft, is no attempt: it flags nothing,
// and clears nothing an earlier attempt flagged.
export const DraftSubmit: Story = {
  play: async ({ canvas, canvasElement }) => {
    const roots = ['select', 'checkbox-group'].map((slot) =>
      rootOf(canvasElement, slot),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save draft' }));
    for (const root of roots) {
      await expect(root).not.toHaveAttribute('data-invalid');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    for (const root of roots) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save draft' }));
    for (const root of roots) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
    }
  },
  render: () => (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <Select isRequired label="Fruit">
        <SelectItem id="apple">Apple</SelectItem>
      </Select>
      <CheckboxGroup isRequired label="Toppings">
        <CheckboxGroupItem value="cheese">Cheese</CheckboxGroupItem>
      </CheckboxGroup>
      <div className="flex gap-2">
        <Button formNoValidate type="submit" variant="outline">
          Save draft
        </Button>
        <Button type="submit">Save</Button>
      </div>
    </Form>
  ),
};
