import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Checkbox } from '@oakoss/ui/components/ui/inputs/checkbox';
import { FieldError, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { InputOTP } from '@oakoss/ui/components/ui/inputs/input-otp';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { SearchField } from '@oakoss/ui/components/ui/inputs/search-field';
import { Switch } from '@oakoss/ui/components/ui/inputs/switch';
import {
  TextareaField,
  TextField,
} from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';
import { TextFieldContext } from 'react-aria-components';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { title: 'Inputs/Value missing/Text and toggles' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

const fields = [
  ['text-field', 'Enter a value.'],
  ['textarea-field', 'Enter a value.'],
  ['search-field', 'Enter a value.'],
  ['number-field', 'Enter a number.'],
  ['checkbox-field', 'Check this box.'],
  ['switch-field', 'Turn this on.'],
  ['input-otp', 'Enter a value.'],
] as const;

function rootOf(canvasElement: HTMLElement, slot: string) {
  const root = canvasElement.querySelector(`[data-slot="${CSS.escape(slot)}"]`);
  if (!root) throw new Error(`No ${slot}`);
  return root;
}

const errorOf = (root: Element) =>
  root.querySelector('[data-slot="field-error"]')?.textContent;

// Each reports a missing value once a submit finds it empty, not before; the
// submit still goes through, and Form focuses the first.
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
    const name = canvas.getByRole('textbox', { name: 'Name' });
    await waitFor(async () => {
      await expect(name).toHaveFocus();
    });
    await userEvent.type(name, 'Ada');
    await expect(roots[0]).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('checkbox', { name: /Agree/u }));
    await expect(roots[4]).not.toHaveAttribute('data-invalid');
  },
  render: function Render() {
    const [submits, setSubmits] = useState(0);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmits((count) => count + 1);
        }}
        validationBehavior="aria"
      >
        <TextField isRequired label="Name" />
        <TextareaField isRequired label="Bio" />
        <SearchField isRequired label="Query" />
        <NumberField isRequired label="Age" />
        <Checkbox isRequired>Agree</Checkbox>
        <Switch isRequired>Alerts</Switch>
        <InputOTP isRequired label="Code" />
        <Button type="submit">Save</Button>
        <p>Submitted {submits}</p>
      </Form>
    );
  },
};

// A field's own validate, from its prop or context, wins over the missing value.
export const ComposesValidate: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const [own, fromContext, plain, listed, none] = [
      ...canvasElement.querySelectorAll('[data-slot="text-field"]'),
    ];
    if (!own || !fromContext || !plain || !listed || !none) {
      throw new Error('No fields');
    }
    await expect(errorOf(own)).toBe('Pick a username.');
    await expect(errorOf(fromContext)).toBe('From context.');
    await expect(errorOf(plain)).toBe('Your email, please.');
    await expect(errorOf(listed)).toBe('Pick a team.');
    await expect(errorOf(none)).toBe('Enter a value.');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField
        isRequired
        label="Username"
        validate={(value) => (value === '' ? 'Pick a username.' : undefined)}
      />
      <TextFieldContext
        value={{ validate: (value) => (value === '' ? 'From context.' : null) }}
      >
        <TextField isRequired label="Nickname" />
      </TextFieldContext>
      <TextField
        isRequired
        label="Email"
        requiredLabel="Your email, please."
        validate={() => null}
      />
      <TextField
        isRequired
        label="Team"
        validate={(value) => (value === '' ? ['Pick a team.'] : [])}
      />
      <TextField isRequired label="Phone" validate={() => []} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// An uncontrolled field emptied by the user counts, as does one beside a filled
// decoration input; disabled and read-only fields don't.
export const UncontrolledAndSkipped: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.clear(canvas.getByRole('textbox', { name: 'City' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const [city, weight, custom, locked, fixed] = [
      ...canvasElement.querySelectorAll('[data-slot="text-field"]'),
    ];
    await expect(city).toHaveAttribute('data-invalid', 'true');
    await expect(weight).toHaveAttribute('data-invalid', 'true');
    await expect(custom).toHaveAttribute('data-invalid', 'true');
    await expect(locked).not.toHaveAttribute('data-invalid');
    await expect(fixed).not.toHaveAttribute('data-invalid');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField defaultValue="Oslo" isRequired label="City" />
      <TextField
        isRequired
        label="Weight"
        start={<input aria-label="Unit" defaultValue="kg" />}
      />
      <TextField isRequired>
        <FieldLabel>Code</FieldLabel>
        <input aria-label="Prefix" defaultValue="A-" />
        <Input aria-required={false} />
        <FieldError />
      </TextField>
      <TextField isDisabled isRequired label="Locked" />
      <TextField isReadOnly isRequired label="Fixed" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// The browser blocks the submit; requiredLabel words the error, and without
// one the browser's translated message stays.
export const RequiredNative: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const [named, plain] = [
      ...canvasElement.querySelectorAll('[data-slot="text-field"]'),
    ];
    if (!named || !plain) throw new Error('No fields');
    await expect(named).toHaveAttribute('data-invalid', 'true');
    await expect(errorOf(named)).toBe('Tell us your name.');
    await expect(errorOf(plain)).toBe(
      plain.querySelector('input')?.validationMessage,
    );
    await expect(errorOf(plain)).not.toBe('Enter a value.');
    await expect(errorOf(rootOf(canvasElement, 'switch-field'))).toBe(
      'Turn this on.',
    );
    const [terms, news] = [
      ...canvasElement.querySelectorAll('[data-slot="checkbox-field"]'),
    ];
    if (!terms || !news) throw new Error('No checkboxes');
    await expect(errorOf(terms)).toBe('Agree first.');
    await expect(errorOf(news)).toBe(
      news.querySelector('input')?.validationMessage,
    );
    await expect(errorOf(news)).not.toBe('Check this box.');
    await expect(canvas.queryByText('Submitted')).toBeNull();
  },
  render: function Render() {
    const [isSubmitted, setIsSubmitted] = useState(false);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setIsSubmitted(true);
        }}
      >
        <TextField isRequired label="Name" requiredLabel="Tell us your name." />
        <TextField isRequired label="City" />
        <Checkbox isRequired requiredLabel="Agree first.">
          Terms
        </Checkbox>
        <Checkbox isRequired>News</Checkbox>
        <Switch isRequired>Alerts</Switch>
        <Button type="submit">Save</Button>
        {isSubmitted ? <p>Submitted</p> : null}
      </Form>
    );
  },
};
