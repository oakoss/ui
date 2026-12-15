import type { Meta, StoryObj } from '@storybook/react-vite';

import { parseDate, Time } from '@internationalized/date';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { SearchField } from '@oakoss/ui/components/ui/inputs/search-field';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { title: 'Inputs/Error timing/Edges' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// Time for a render, and an announcement it prompts, to land.
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 200);
  });

const tooShort = (value: string) => (value.length < 3 ? 'Too short.' : null);

const linesOf = (region: Element | null | undefined) =>
  [...(region?.children ?? [])].map((line) => line.textContent);

// Each field's error waits until focus leaves it after a change.
export const LeavingFields: Story = {
  play: async ({ canvas, canvasElement }) => {
    const body = canvasElement.ownerDocument.body;
    const roots = canvasElement.querySelectorAll(
      '[data-slot="date-field"], [data-slot="time-field"], [data-slot="search-field"]',
    );
    const [date, time, search] = roots;
    await userEvent.click(canvas.getByRole('spinbutton', { name: /^day/u }));
    await userEvent.keyboard('05');
    await expect(date).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('spinbutton', { name: /^hour/u }));
    await expect(date).toHaveAttribute('data-invalid', 'true');
    await userEvent.keyboard('8');
    await expect(time).not.toHaveAttribute('data-invalid');
    await userEvent.type(canvas.getByRole('searchbox'), 'a');
    await expect(time).toHaveAttribute('data-invalid', 'true');
    await expect(search).not.toHaveAttribute('data-invalid');
    await userEvent.click(body);
    await expect(search).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <DateField
        defaultValue={parseDate('2026-01-10')}
        label="Born"
        validate={(date) => (date.day === 5 ? 'Not the fifth.' : null)}
      />
      <TimeField
        defaultValue={new Time(10)}
        label="Start"
        validate={(time) => (time.hour < 9 ? 'Too early.' : null)}
      />
      <SearchField label="Query" validate={tooShort} />
    </Form>
  ),
};

// A reset hides an error a commit showed, and leaving the field again without a
// change doesn't bring it back.
export const ResetAfterCommit: Story = {
  play: async ({ canvas, canvasElement }) => {
    const root = canvasElement.querySelector('[data-slot="text-field"]');
    const input = canvas.getByRole('textbox', { name: 'Name' });
    await userEvent.type(input, 'a');
    await userEvent.tab();
    await expect(root).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    await expect(root).not.toHaveAttribute('data-invalid');
    await userEvent.click(input);
    await userEvent.tab();
    await expect(root).not.toHaveAttribute('data-invalid');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
      <Button type="reset">Reset</Button>
    </Form>
  ),
};

// A reset that stops propagating at the form still lets later changes commit.
export const ResetStopped: Story = {
  play: async ({ canvas, canvasElement }) => {
    const group = canvasElement.querySelector('[data-slot="checkbox-group"]');
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Onions' }));
    await expect(group).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <Form
      onReset={(event) => {
        event.stopPropagation();
      }}
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <CheckboxGroup
        label="Toppings"
        validate={(values) => (values.includes('onions') ? 'No onions.' : null)}
      >
        <CheckboxGroupItem value="onions">Onions</CheckboxGroupItem>
      </CheckboxGroup>
      <Button type="reset">Reset</Button>
    </Form>
  ),
};

// Each Form announces only its own fields.
export const TwoForms: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [first, second] = canvasElement.querySelectorAll(
      '[data-slot="form-announcer"]',
    );
    await userEvent.type(canvas.getByRole('textbox', { name: 'Second' }), 'a');
    await userEvent.tab();
    await waitFor(async () => {
      await expect(linesOf(second)).toEqual(['Second', 'Too short.']);
    });
    await expect(first).toBeEmptyDOMElement();
  },
  render: () => (
    <>
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <TextField label="First" validate={tooShort} />
      </Form>
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <TextField label="Second" validate={tooShort} />
      </Form>
    </>
  ),
};

// A Save draft submit isn't an attempt, so an error that arrives after it is
// still announced.
export const DraftThenServerError: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = canvasElement.querySelector('[data-slot="form-announcer"]');
    await userEvent.click(canvas.getByRole('button', { name: 'Save draft' }));
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Title', 'Taken.']);
    });
  },
  render: function Render() {
    const [errors, setErrors] = useState({});
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setTimeout(() => {
            setErrors({ title: 'Taken.' });
          }, 300);
        }}
        validationBehavior="aria"
        validationErrors={errors}
      >
        <TextField label="Title" name="title" />
        <Button formNoValidate type="submit">
          Save draft
        </Button>
      </Form>
    );
  },
};

// Without focusInvalid, a submit announces the first visible invalid field,
// skipping a hidden one before it, and the same error again on a second submit.
export const VisibleAndRepeated: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = canvasElement.querySelector('[data-slot="form-announcer"]');
    if (!region) throw new Error('No region');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Shown', 'Too short.']);
    });
    let wasEmptied = false;
    const observer = new MutationObserver(() => {
      wasEmptied ||= region.childElementCount === 0;
    });
    observer.observe(region, { childList: true });
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await settle();
    observer.disconnect();
    await expect(wasEmptied).toBe(true);
    await expect(linesOf(region)).toEqual(['Shown', 'Too short.']);
  },
  render: () => (
    <Form
      focusInvalid={false}
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <div hidden>
        <TextField label="Hidden" validate={tooShort} />
      </div>
      <TextField label="Shown" validate={tooShort} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};
