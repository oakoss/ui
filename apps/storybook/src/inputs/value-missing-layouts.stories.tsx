import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
} from '@oakoss/ui/components/ui/inputs/combobox';
import {
  DateField,
  DateInput,
} from '@oakoss/ui/components/ui/inputs/date-field';
import {
  DatePicker,
  DatePickerGroup,
} from '@oakoss/ui/components/ui/inputs/date-picker';
import { FieldError, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValue,
} from '@oakoss/ui/components/ui/inputs/select';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { Form } from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

const meta = { title: 'Inputs/Value missing/Layouts' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

function rootOf(canvasElement: HTMLElement, slot: string) {
  const root = canvasElement.querySelector(`[data-slot="${CSS.escape(slot)}"]`);
  if (!root) throw new Error(`No ${slot}`);
  return root;
}

// A field laid out by its children still reports, with its own requiredLabel.
export const CustomChildren: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    for (const slot of ['date-field', 'time-field', 'date-picker']) {
      await expect(rootOf(canvasElement, slot)).toHaveAttribute(
        'data-invalid',
        'true',
      );
    }
    await expect(canvas.getByText('Pick a day.')).toBeVisible();
  },
  render: () => (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <DateField isRequired requiredLabel="Pick a day.">
        <FieldLabel>Birthday</FieldLabel>
        <DateInput />
        <FieldError />
      </DateField>
      <TimeField isRequired>
        <FieldLabel>Alarm</FieldLabel>
        <DateInput />
        <FieldError />
      </TimeField>
      <DatePicker isRequired>
        <FieldLabel>Arrival</FieldLabel>
        <DatePickerGroup>
          <DateInput />
        </DatePickerGroup>
        <FieldError />
      </DatePicker>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// The roots report as Select and Combobox do: only after an attempt, in the
// app's words or ours, until the field is filled.
export const CustomRoots: Story = {
  play: async ({ canvas, canvasElement }) => {
    const roots = [
      rootOf(canvasElement, 'select'),
      rootOf(canvasElement, 'combobox'),
    ];
    await expect(canvasElement.querySelector('[data-invalid]')).toBeNull();
    const save = canvas.getByRole('button', { name: 'Save' });
    await userEvent.click(save);
    for (const root of roots) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
    }
    await expect(canvas.getByText('Pick a fruit.')).toBeVisible();
    await expect(canvas.getByText('Select an option.')).toBeVisible();
    await expect(canvas.getAllByText('Out of stock.')).toHaveLength(2);
    await userEvent.click(canvas.getByRole('button', { name: /Fruit/u }));
    await userEvent.click(await screen.findByRole('option', { name: 'Apple' }));
    await expect(roots[0]).not.toHaveAttribute('data-invalid');
    await expect(roots[1]).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form
      className="flex flex-col items-start gap-4"
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <SelectRoot isRequired requiredLabel="Pick a fruit.">
        <FieldLabel>Fruit</FieldLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <FieldError />
        <SelectContent>
          <SelectItem id="apple">Apple</SelectItem>
        </SelectContent>
      </SelectRoot>
      <ComboboxRoot isRequired>
        <FieldLabel>Color</FieldLabel>
        <Input />
        <FieldError />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem id="red">Red</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </ComboboxRoot>
      <SelectRoot defaultValue="kiwi" validate={() => 'Out of stock.'}>
        <FieldLabel>Snack</FieldLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <FieldError />
        <SelectContent>
          <SelectItem id="kiwi">Kiwi</SelectItem>
        </SelectContent>
      </SelectRoot>
      <ComboboxRoot defaultValue="blue" validate={() => 'Out of stock.'}>
        <FieldLabel>Trim</FieldLabel>
        <Input />
        <FieldError />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem id="blue">Blue</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </ComboboxRoot>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// Under the browser's own validation the roots word it too, and ComboboxRoot
// takes several options.
export const CustomRootsNative: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(await canvas.findByText('Pick a fruit.')).toBeVisible();
    await expect(canvas.getByText('Select an option.')).toBeVisible();
  },
  render: () => (
    <Form className="flex flex-col items-start gap-4" onSubmit={preventSubmit}>
      <SelectRoot isRequired requiredLabel="Pick a fruit.">
        <FieldLabel>Fruit</FieldLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <FieldError />
        <SelectContent>
          <SelectItem id="apple">Apple</SelectItem>
        </SelectContent>
      </SelectRoot>
      <ComboboxRoot isRequired selectionMode="multiple">
        <FieldLabel>Colors</FieldLabel>
        <Input />
        <FieldError />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem id="red">Red</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </ComboboxRoot>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A Select joined to a form by id finds it through its hidden select; a date
// with one segment typed is still empty; and a Combobox's typed text that
// matches nothing submits empty unless custom values are allowed.
export const FormOwner: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [month] = rootOf(canvasElement, 'date-field').querySelectorAll(
      '[role="spinbutton"]',
    );
    if (!month) throw new Error('No segments');
    await userEvent.click(month);
    await userEvent.keyboard('1');
    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Color' }),
      'zzz',
    );
    const form = canvasElement.querySelector('form');
    if (!form) throw new Error('No form');
    form.requestSubmit();
    for (const slot of ['select', 'date-field', 'combobox']) {
      await waitFor(async () => {
        await expect(rootOf(canvasElement, slot)).toHaveAttribute(
          'data-invalid',
          'true',
        );
      });
    }
    // Closes the list, which hides the rest of the page while open.
    await userEvent.keyboard('{Escape}');
  },
  render: () => (
    <div className="flex flex-col items-start gap-4">
      <form
        className="flex flex-col items-start gap-4"
        id="value-missing-owner"
        onSubmit={preventSubmit}
      >
        <DateField isRequired label="Birthday" validationBehavior="aria" />
        <Combobox isRequired label="Color" validationBehavior="aria">
          <ComboboxItem id="red">Red</ComboboxItem>
        </Combobox>
      </form>
      <Select
        form="value-missing-owner"
        isRequired
        label="Fruit"
        validationBehavior="aria"
      >
        <SelectItem id="apple">Apple</SelectItem>
      </Select>
    </div>
  ),
};
