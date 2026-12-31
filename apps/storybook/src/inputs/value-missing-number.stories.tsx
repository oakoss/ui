import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { FieldError, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { nextFrame } from '#/helpers/announcer';

import preview from '../../.storybook/preview';

const meta = preview.meta({ title: 'Inputs/Value missing/Number' });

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
export const Uncommitted = meta.story({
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
      // The form focuses its first error a frame after the submit.
      await nextFrame();
      await nextFrame();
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
});

// Once flagged, a NumberField clears as soon as a value commits, from a
// stepper, an arrow key or the app setting it.
export const CommitClears = meta.story({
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
});

// A keyboard-shortcut submit commits only a field that holds no number, and only
// on an attempt: a typed number is sent as shown, unclamped, and a draft submit
// leaves the field as typed.
export const SubmitKeepsTyped = meta.story({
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
});

// React Aria's own range check, under commitBehavior="validate", keeps
// reporting beside the missing-value check, required or not.
export const Range = meta.story({
  play: async ({ canvas, canvasElement }) => {
    for (const name of ['Required', 'Optional']) {
      await userEvent.type(canvas.getByRole('textbox', { name }), '500');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    for (const root of fieldsIn(canvasElement)) {
      await expect(root).toHaveAttribute('data-invalid', 'true');
      // Each browser words its own message.
      await expect(errorOf(root)).toMatch(/ 10\.?$/u);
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
});

const onSubmit = fn(preventSubmit);

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 100);
  });

const quantity = (canvasElement: HTMLElement) => {
  const form = canvasElement.querySelector('form');
  const input = canvasElement.querySelector<HTMLInputElement>(
    ':scope [data-slot="number-field"] input[type="text"]',
  );
  if (!form || !input) throw new Error('No form');
  return { form, input };
};

// The browser takes "-" for a value, so a shortcut's submit would send an empty
// one. The field empties, says it's required, and lets a number through.
export const NativePartial = meta.story({
  beforeEach: () => {
    onSubmit.mockClear();
  },
  play: async ({ canvas, canvasElement }) => {
    const { form, input } = quantity(canvasElement);
    await userEvent.type(input, '-');
    form.requestSubmit();
    await waitFor(async () => {
      await expect(rootOf(canvasElement)).toHaveAttribute('data-invalid');
    });
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();
    await expect(onSubmit).not.toHaveBeenCalled();
    // An optional field's partial entry is sent as empty.
    await userEvent.type(input, '-5');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Tip' }), '-');
    form.requestSubmit();
    await expect(onSubmit).toHaveBeenCalledOnce();
    // The stopped submit was reported once: emptying the field is no error.
    await userEvent.clear(input);
    await settle();
    await expect(rootOf(canvasElement)).not.toHaveAttribute('data-invalid');
    form.noValidate = true;
    await userEvent.type(input, '-');
    form.requestSubmit();
    await expect(onSubmit).toHaveBeenCalledTimes(2);
  },
  render: () => (
    <Form onSubmit={onSubmit}>
      <NumberField isRequired label="Quantity" name="quantity" />
      <NumberField label="Tip" name="tip" />
    </Form>
  ),
});

// An app that holds the value may empty the field a moment later; the error
// waits for it.
export const NativePartialHeld = meta.story({
  beforeEach: () => {
    onSubmit.mockClear();
  },
  play: async ({ canvasElement }) => {
    const { form, input } = quantity(canvasElement);
    await userEvent.clear(input);
    await userEvent.type(input, '-');
    form.requestSubmit();
    await waitFor(async () => {
      await expect(rootOf(canvasElement)).toHaveAttribute('data-invalid');
    });
    await expect(input).toHaveValue('');
    await expect(onSubmit).not.toHaveBeenCalled();
  },
  render: function Held() {
    const [value, setValue] = useState(5);
    return (
      <Form onSubmit={onSubmit}>
        <NumberField
          isRequired
          label="Quantity"
          onChange={(next) => {
            setTimeout(() => {
              setValue(next);
            }, 50);
          }}
          value={value}
        />
      </Form>
    );
  },
});

// An app that puts its own number in place of a partial entry leaves nothing to
// report, then or once a later submit empties the field.
export const NativePartialReplaced = meta.story({
  play: async ({ canvas, canvasElement }) => {
    const { form, input } = quantity(canvasElement);
    await userEvent.clear(input);
    await userEvent.type(input, '-');
    form.requestSubmit();
    await waitFor(() => expect(input).toHaveValue('0'));
    form.requestSubmit();
    await expect(await canvas.findByText('Saved')).toBeVisible();
    await waitFor(() => expect(input).toHaveValue(''));
    await settle();
    await expect(rootOf(canvasElement)).not.toHaveAttribute('data-invalid');
  },
  render: function Replaced() {
    const [value, setValue] = useState(5);
    const [isSaved, setIsSaved] = useState(false);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setIsSaved(true);
          setValue(NaN);
        }}
      >
        <NumberField
          isRequired
          label="Quantity"
          onChange={(next) => {
            setValue(Number.isNaN(next) ? 0 : next);
          }}
          value={value}
        />
        {isSaved ? <p>Saved</p> : null}
      </Form>
    );
  },
});

// A field outside the form it names blocks its submit, as one inside does.
export const FormOwner = meta.story({
  beforeEach: () => {
    onSubmit.mockClear();
  },
  play: async ({ canvasElement }) => {
    const { form, input } = quantity(canvasElement);
    form.requestSubmit();
    await waitFor(async () => {
      await expect(input).toHaveFocus();
      await expect(rootOf(canvasElement)).toHaveAttribute('data-invalid');
    });
    await expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.type(input, '3{Enter}');
    await waitFor(async () => {
      await expect(onSubmit).toHaveBeenCalledOnce();
    });
    await expect([...new FormData(form)]).toEqual([['quantity', '3']]);
  },
  render: () => (
    <>
      <Form id="number-owner" onSubmit={onSubmit}>
        <Button type="submit">Save</Button>
      </Form>
      <NumberField
        form="number-owner"
        isRequired
        label="Quantity"
        name="quantity"
      />
    </>
  ),
});
