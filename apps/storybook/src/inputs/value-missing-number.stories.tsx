import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { FieldError, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { title: 'Inputs/Value missing/Number' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

const errorOf = (root: Element) =>
  root.querySelector('[data-slot="field-error"]')?.textContent;

const rootOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-slot="number-field"]');

const fieldsIn = (canvasElement: HTMLElement) => [
  ...canvasElement.querySelectorAll('[data-slot="number-field"]'),
];

// A NumberField is judged on what's typed, as the form submits it, even when a
// keyboard shortcut submits before a blur or Enter commits the value.
export const Uncommitted: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [age, count, rooms] = fieldsIn(canvasElement);
    if (!age || !count || !rooms) throw new Error('No fields');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Rooms' }), '5');
    // Clears each layout's field and submits with its input still focused.
    for (const [name, root] of [
      ['Count', count],
      ['Age', age],
    ] as const) {
      const input = canvas.getByRole('textbox', { name });
      await userEvent.clear(input);
      await expect(input).toHaveFocus();
      canvasElement.querySelector('form')?.requestSubmit();
      await waitFor(async () => {
        await expect(root).toHaveAttribute('data-invalid', 'true');
      });
      await expect(errorOf(root)).toBe('Enter a number.');
    }
    await expect(rooms).not.toHaveAttribute('data-invalid');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <NumberField defaultValue={42} isRequired label="Age" />
      <NumberField defaultValue={7} isRequired>
        <FieldLabel>Count</FieldLabel>
        <Input />
        <FieldError />
      </NumberField>
      <NumberField isRequired label="Rooms" />
    </Form>
  ),
};

// Once flagged, a NumberField clears as soon as a value commits, from a
// stepper, an arrow key or the app setting it.
export const CommitClears: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const [stepped, keyed, set] = fieldsIn(canvasElement);
    if (!stepped || !keyed || !set) throw new Error('No fields');
    for (const root of [stepped, keyed, set]) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
    }
    const increment = stepped.querySelector(
      '[data-slot="number-field-increment"]',
    );
    if (!increment) throw new Error('No stepper');
    await userEvent.click(increment);
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Keyed' }),
      '{ArrowUp}',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Use 8' }));
    for (const root of [stepped, keyed, set]) {
      await expect(root).not.toHaveAttribute('data-invalid');
    }
  },
  render: function Render() {
    const [value, setValue] = useState(NaN);
    return (
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <NumberField isRequired label="Stepped" />
        <NumberField isRequired label="Keyed" />
        <NumberField isRequired label="Set" onChange={setValue} value={value} />
        <Button
          onPress={() => {
            setValue(8);
          }}
        >
          Use 8
        </Button>
        <Button type="submit">Save</Button>
      </Form>
    );
  },
};

// A keyboard-shortcut submit commits only a field that holds no number, and only
// on an attempt: a typed number is sent as shown, unclamped, and a draft submit
// leaves the field as typed.
export const SubmitKeepsTyped: Story = {
  play: async ({ canvas, canvasElement }) => {
    const form = canvasElement.querySelector('form');
    const draft = canvas.getByRole('button', { name: 'Save draft' });
    if (!form || !(draft instanceof HTMLButtonElement)) {
      throw new Error('No form');
    }
    const count = canvas.getByRole('textbox', { name: 'Count' });
    await userEvent.type(count, '500');
    form.requestSubmit();
    await expect(await canvas.findByText('Sent [500]')).toBeVisible();
    await expect(count).toHaveValue('500');
    await userEvent.clear(count);
    form.requestSubmit(draft);
    await expect(await canvas.findByText('Sent []')).toBeVisible();
    await expect(canvas.getByText('Changes 0')).toBeVisible();
    await expect(rootOf(canvasElement)).not.toHaveAttribute('data-invalid');
    // Typing that's no number yet is sent as empty, so the field shows empty
    // rather than the number committed before it.
    await userEvent.type(count, '7');
    await userEvent.tab();
    form.requestSubmit();
    await expect(await canvas.findByText('Sent [7]')).toBeVisible();
    await userEvent.clear(count);
    await userEvent.type(count, '-');
    form.requestSubmit(draft);
    await expect(await canvas.findByText('Sent []')).toBeVisible();
    await expect(count).toHaveValue('-');
    form.requestSubmit();
    await waitFor(async () => {
      await expect(count).toHaveValue('');
    });
    await expect(rootOf(canvasElement)).toHaveAttribute('data-invalid', 'true');
  },
  render: function Render() {
    const [sent, setSent] = useState<null | string>(null);
    const [changes, setChanges] = useState(0);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          const count = new FormData(event.currentTarget).get('count');
          setSent(typeof count === 'string' ? count : null);
        }}
        validationBehavior="aria"
      >
        <NumberField
          isRequired
          label="Count"
          maxValue={10}
          name="count"
          onChange={() => {
            setChanges((value) => value + 1);
          }}
        />
        <button formNoValidate type="submit">
          Save draft
        </button>
        {sent === null ? null : <p>{`Sent [${sent}]`}</p>}
        <p>{`Changes ${changes}`}</p>
      </Form>
    );
  },
};

// React Aria can't read back a number shown in these notations, and takes "1E0"
// for a partial entry, but nobody typed either, so a submit leaves them alone.
export const UnreadableNotation: Story = {
  play: async ({ canvas, canvasElement }) => {
    canvasElement.querySelector('form')?.requestSubmit();
    await expect(await canvas.findByText('Submitted')).toBeVisible();
    await expect(canvas.getByRole('textbox', { name: 'Users' })).toHaveValue(
      '2.5M',
    );
    await expect(canvas.getByRole('textbox', { name: 'Mass' })).toHaveValue(
      '1E0',
    );
  },
  render: function Render() {
    const [isSubmitted, setIsSubmitted] = useState(false);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setIsSubmitted(true);
        }}
        validationBehavior="aria"
      >
        <NumberField
          defaultValue={2_500_000}
          formatOptions={{ notation: 'compact' }}
          label="Users"
        />
        <NumberField
          defaultValue={1}
          formatOptions={{ notation: 'scientific' }}
          label="Mass"
        />
        {isSubmitted ? <p>Submitted</p> : null}
      </Form>
    );
  },
};

// React Aria's own range check, under commitBehavior="validate", keeps
// reporting beside the missing-value check, required or not.
export const Range: Story = {
  play: async ({ canvas, canvasElement }) => {
    for (const name of ['Required', 'Optional']) {
      await userEvent.type(canvas.getByRole('textbox', { name }), '500');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    for (const root of fieldsIn(canvasElement)) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
      await expect(errorOf(root)).toBe(
        'Value must be less than or equal to 10.',
      );
    }
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <NumberField
        commitBehavior="validate"
        isRequired
        label="Required"
        maxValue={10}
      />
      <NumberField commitBehavior="validate" label="Optional" maxValue={10} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};
