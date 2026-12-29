import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import {
  PartialDateField,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';

import preview from '../../.storybook/preview';

const onChange = fn<(value: PartialDateValue) => void>();

const meta = preview.meta({
  args: { label: 'Date of birth', onChange },
  beforeEach: () => {
    onChange.mockClear();
  },
  component: PartialDateField,
  render: (args) => (
    <Form
      className="w-80"
      onSubmit={(event) => event.preventDefault()}
      validationBehavior="aria"
    >
      <PartialDateField {...args} />
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button type="reset" variant="outline">
          Reset
        </Button>
      </div>
    </Form>
  ),
  title: 'Inputs/Partial Date Field/Form',
});

// No error while the text is on its way to being a date, or while the choice
// it asks for is being made.
export const Errors = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    const cases = [
      ['Marhc 1902', /can’t read this as a date/u],
      ['31 April 1902', /doesn’t have that day/u],
      ['3/4/1902', 'Choose which date you mean.'],
      ['Monday, March 14, 1902', 'Check the weekday and the date.'],
    ] as const;
    for (const [text, message] of cases) {
      await userEvent.clear(input);
      await userEvent.tab({ shift: true });
      await userEvent.click(canvas.getByRole('button', { name: 'Reset' }));
      await userEvent.type(input, text);
      await expect(input).not.toHaveAttribute('aria-invalid');
      await userEvent.click(document.body);
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await expect(input).toHaveAccessibleDescription(
        expect.stringMatching(message),
      );
    }
    await expect(canvas.queryByText('Kept as written')).toBeNull();
    await expect(
      canvas.getByRole('group', {
        name: 'That date is another weekday. Use it anyway?',
      }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Friday, March 14, 1902' }),
    );
    await expect(input).not.toHaveAttribute('aria-invalid');
  },
});

// The browser's own validation judges a value when the input commits it, which a
// press on an answer doesn't do.
export const NativeErrors = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.type(input, '3/4/1902');
    await userEvent.click(document.body);
    await expect(canvas.getByText('Choose which date you mean.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: /April 3/u }));
    await expect(input).not.toHaveAttribute('aria-invalid');
    await expect(canvas.queryByText('Choose which date you mean.')).toBeNull();
  },
  render: (args) => (
    <Form className="w-80">
      <PartialDateField {...args} />
    </Form>
  ),
});

// A date is out of bounds only when no part left out could put it inside.
export const Limits = meta.story({
  args: {
    errorTiming: 'change',
    maxValue: { month: 3, year: 1902 },
    minPrecision: 'year',
    minValue: { day: 14, month: 5, year: 1850 },
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    const cases = [
      ['1902', undefined],
      ['April 1902', 'Enter a date no later than March 1902.'],
      ['May 1850', undefined],
      ['13 May 1850', 'Enter a date no earlier than May 14, 1850.'],
      ['March 14', 'Enter at least a year.'],
    ] as const;
    for (const [text, message] of cases) {
      await userEvent.clear(input);
      await userEvent.type(input, text);
      await expect(canvas.queryByText(/^Enter/u)?.textContent).toBe(message);
    }
  },
});

// Under `name` the text, and under `dateName` the date, empty until it's known.
export const FormValue = meta.story({
  args: { allowsUnreadText: true, dateName: 'born', name: 'bornText' },
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('textbox');
    const sent = () => {
      const form = canvasElement.querySelector('form');
      return form && Object.fromEntries(new FormData(form));
    };
    await userEvent.type(input, 'January 5');
    await expect(sent()).toEqual({ born: 'XXXX-01-05', bornText: 'January 5' });
    await userEvent.type(input, ' or so');
    await userEvent.click(document.body);
    await expect(sent()).toEqual({ born: '', bornText: 'January 5 or so' });
    await expect(canvas.getByText('Kept as written')).toBeVisible();
    await expect(input).not.toHaveAttribute('aria-invalid');
  },
});

export const Required = meta.story({
  args: { isRequired: true },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(canvas.getByText('Enter a date.')).toBeVisible();
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.type(input, '1902');
    await expect(canvas.queryByText('Enter a date.')).toBeNull();
  },
});

// A reset brings back the text and the answer, also when only the answer
// changed.
export const Reset = meta.story({
  args: {
    defaultValue: { date: { day: 3, month: 4, year: 1902 }, text: '3/4/1902' },
  },
  beforeEach: clearAnnouncer,
  play: async ({ canvas }) => {
    const reset = canvas.getByRole('button', { name: 'Reset' });
    await userEvent.click(canvas.getByRole('button', { name: 'Change' }));
    await userEvent.click(canvas.getByRole('button', { name: /March 4/u }));
    await expect(canvas.queryByText('April 3, 1902')).toBeNull();
    await userEvent.click(reset);
    await expect(canvas.getByText('April 3, 1902')).toBeVisible();
    await expect(reset).toHaveFocus();
    await userEvent.type(canvas.getByRole('textbox'), '0');
    await userEvent.click(reset);
    await expect(canvas.getByText('April 3, 1902')).toBeVisible();
    // Nobody typed the text that came back.
    await wait(1200);
    await expect(announced()).toEqual([]);
  },
});

// A field outside its form still belongs to it, and a disabled one sends
// nothing.
export const FormAttribute = meta.story({
  play: async ({ canvasElement }) => {
    const form = canvasElement.querySelector('form');
    if (!form) throw new Error('No form');
    await expect(Object.fromEntries(new FormData(form))).toEqual({
      born: '1902',
    });
  },
  render: (args) => (
    <>
      <form id="owner" />
      <PartialDateField
        {...args}
        dateName="born"
        defaultValue={{ date: null, text: '1902' }}
        form="owner"
      />
      <PartialDateField
        {...args}
        dateName="died"
        defaultValue={{ date: null, text: '1980' }}
        form="owner"
        isDisabled
      />
    </>
  ),
});
