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
import { FieldError, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { InputOTP } from '@oakoss/ui/components/ui/inputs/input-otp';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';
import { expect, fireEvent, screen, userEvent, waitFor } from 'storybook/test';

import { part } from '#/helpers/parts';
import { clickReal } from '#/helpers/pointer';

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

const boxOf = (element: Element) => {
  const { height, top } = element.getBoundingClientRect();
  return { height, top };
};

// A press takes focus from a field before it clicks, so a message that came or
// went then would move the button away: it waits for the press to end. The
// field still announces its error and names it as its description.
export const ClickBelow: StoryObj<{ hasOwnId: boolean }> = {
  args: { hasOwnId: false },
  play: async ({ canvas, canvasElement }) => {
    for (const mode of ['aria', 'native']) {
      const input = canvas.getByRole('textbox', { name: `Name, ${mode}` });
      const cancel = canvas.getByRole('button', { name: `Cancel ${mode}` });
      await userEvent.type(input, 'a');
      const before = boxOf(cancel);
      await clickReal(cancel);
      await expect(canvas.getByRole('status')).toHaveTextContent(
        `Cancelled ${mode}`,
      );
      // The message takes its place once the click has landed.
      await waitFor(async () => {
        await expect(boxOf(cancel).top).toBeGreaterThan(before.top + 10);
      });
      await expect(input).toHaveAccessibleDescription('Too short.');
      // It's read out a moment later, which a correction right away would beat.
      if (mode === 'aria') {
        const announcer = canvasElement.querySelector(
          '[data-slot="form-announcer"]',
        );
        await waitFor(() => expect(announcer).toHaveTextContent('Too short.'));
      }
      await userEvent.type(input, 'bc');
      await clickReal(canvas.getByRole('button', { name: `Save ${mode}` }));
      await expect(canvas.getByRole('status')).toHaveTextContent(
        `Saved ${mode}`,
      );
      await waitFor(async () => {
        await expect(boxOf(cancel)).toEqual(before);
      });
      await expect(input).not.toHaveAttribute('aria-describedby');
    }
  },
  render: function Render({ hasOwnId }) {
    const [last, setLast] = useState('');
    return (
      <>
        {(['aria', 'native'] as const).map((mode) => (
          <Form
            key={mode}
            onSubmit={(event) => {
              event.preventDefault();
              setLast(`Saved ${mode}`);
            }}
            validationBehavior={mode}
          >
            <TextField validate={tooShort}>
              <FieldLabel>Name, {mode}</FieldLabel>
              <Input />
              {hasOwnId ? <FieldError id={`${mode}-error`} /> : <FieldError />}
            </TextField>
            <Button type="submit">Save {mode}</Button>
            <Button onPress={() => setLast(`Cancelled ${mode}`)}>
              Cancel {mode}
            </Button>
          </Form>
        ))}
        <output>{last}</output>
      </>
    );
  },
};

export const ClickBelowOwnId: typeof ClickBelow = {
  ...ClickBelow,
  args: { hasOwnId: true },
};

// The press that shows a field's first error starts before its FieldError
// mounts, when the field renders one only while invalid.
export const ClickBelowMounted: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name' }), 'a');
    await clickReal(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Cancelled');
    // The form's announcer can hold the same text.
    await waitFor(async () => {
      const error = part('field-error');
      await expect(error).toHaveTextContent('Too short.');
      await expect(error).toBeVisible();
    });
  },
  render: function Render() {
    const [error, setError] = useState<null | string>(null);
    const [last, setLast] = useState('');
    return (
      <Form validationBehavior="aria">
        <TextField
          isInvalid={error !== null}
          onBlur={() => setError('Too short.')}
        >
          <FieldLabel>Name</FieldLabel>
          <Input />
          {error === null ? null : <FieldError>{error}</FieldError>}
        </TextField>
        <Button onPress={() => setLast('Cancelled')}>Cancel</Button>
        <output>{last}</output>
      </Form>
    );
  },
};

// Form scrolls to the first invalid field with its message in place, from a
// Save that stays on screen.
export const SubmitFromFixedBar: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Name' });
    await userEvent.type(input, 'a');
    scrollTo(0, 0);
    await clickReal(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(scrollY).toBeGreaterThan(0);
    });
    // The form's announcer can hold the same text.
    const { bottom } = part('field-error').getBoundingClientRect();
    await expect(Math.floor(bottom)).toBeLessThanOrEqual(innerHeight);
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <div className="h-screen" />
      <TextField label="Name" validate={tooShort} />
      <div className="h-screen" />
      <Button className="fixed end-4 top-4" type="submit">
        Save
      </Button>
    </Form>
  ),
};

// Whether the message takes up space.
function isPlaced() {
  const message = document.querySelector('[data-slot="field-error"]');
  if (!message) throw new Error('No message');
  return getComputedStyle(message).position === 'static';
}

async function leaveOn(input: HTMLElement, startPress: () => Promise<unknown>) {
  await userEvent.type(input, 'a');
  await startPress();
  input.blur();
  await waitFor(isPlaced);
}

// A message waits for any end of a press the page can hear of, since some
// presses, such as one released outside the window, send no release.
export const PressEnds: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Name' });
    const { body } = document;
    const frame = canvas.getByTitle('Frame');
    const ends = [
      () => fireEvent.pointerUp(body),
      () => fireEvent.click(body),
      () => fireEvent.pointerCancel(body),
      () => fireEvent.contextMenu(body),
      () => fireEvent.dragEnd(body),
      () => fireEvent.pointerMove(body, { buttons: 0 }),
      () => fireEvent.pointerOut(body, { relatedTarget: frame }),
      () => fireEvent.keyDown(body, { key: 'Escape' }),
      () => dispatchEvent(new Event('blur')),
    ];
    for (const end of ends) {
      await leaveOn(input, () => fireEvent.pointerDown(body, { button: 0 }));
      await fireEvent.pointerMove(body, { buttons: 1 });
      await fireEvent.keyDown(body, { key: 'Shift', repeat: true });
      await expect(isPlaced()).toBe(false);
      await end();
      await waitFor(() => expect(isPlaced()).toBe(true));
      await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
      await waitFor(() => expect(isPlaced).toThrow('No message'));
    }
    // A secondary press doesn't click, so nothing waits for it.
    await leaveOn(input, () => fireEvent.pointerDown(body, { button: 2 }));
    await expect(isPlaced()).toBe(true);
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
      <Button type="reset">Reset</Button>
      <iframe className="h-8" sandbox="" title="Frame" />
    </Form>
  ),
};

// A tap moves focus on the mousedown after its pointerup, so the message waits
// for the mouseup.
export const Tap: Story = {
  play: async ({ canvas }) => {
    const { body } = document;
    await leaveOn(canvas.getByRole('textbox', { name: 'Name' }), async () => {
      await fireEvent.pointerDown(body, { button: 0 });
      await fireEvent.pointerUp(body);
      await fireEvent.mouseDown(body, { button: 0 });
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    await expect(isPlaced()).toBe(false);
    await fireEvent.mouseUp(body);
    await waitFor(() => expect(isPlaced()).toBe(true));
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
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
