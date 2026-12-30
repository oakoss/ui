import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import {
  PartialDateField,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { keyReal } from '#/helpers/keyboard';
import { whilePressed } from '#/helpers/press';

import preview from '../../.storybook/preview';

type Canvas = ReturnType<typeof within>;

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

// No error while the text is on its way to being a date.
export const Errors = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    const cases = [
      ['Marhc 1902', /can’t read this as a date/u],
      ['31 April 1902', /doesn’t have that day/u],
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
  },
});

// Leaving the input, as closing a phone's keyboard does, is no answer and no
// mistake. Saving without one is, and an answer settles it.
async function askThenSave(canvas: Canvas, text: string, message: string) {
  const input = canvas.getByRole('textbox');
  await userEvent.clear(input);
  await userEvent.type(input, text);
  input.blur();
  await expect(input).not.toHaveAttribute('aria-invalid');
  await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
  await expect(await canvas.findByText(message)).toBeVisible();
  await waitFor(() => expect(input).toHaveFocus());
  const [answer] = within(canvas.getByRole('group')).getAllByRole('button');
  if (!answer) throw new Error('No answer');
  await userEvent.click(answer);
  await expect(input).not.toHaveAttribute('aria-invalid');
  await expect(canvas.queryByText(message)).toBeNull();
}

export const Question = meta.story({
  play: async ({ canvas }) => {
    await askThenSave(canvas, '3/4/1902', 'Choose which date you mean.');
  },
});

export const WeekdayQuestion = meta.story({
  play: async ({ canvas }) => {
    const message = 'Check the weekday and the date.';
    await askThenSave(canvas, 'Monday, March 14, 1902', message);
  },
});

// The browser's own validation blocks the save, and judges a value when the
// input commits it, which a press on a button doesn't do.
export const NativeQuestion = meta.story({
  args: { maxValue: { year: 1910 } },
  play: async ({ canvas }) => {
    await askThenSave(canvas, '3/4/1902', 'Choose which date you mean.');
    const input = canvas.getByRole('textbox');
    await userEvent.clear(input);
    const clearError = async () => {
      await userEvent.type(input, 'gibberish');
      input.blur();
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await userEvent.click(canvas.getByRole('button', { name: /^Clear/u }));
      await expect(input).not.toHaveAttribute('aria-invalid');
    };
    await clearError();
    await clearError();
    // Pressing it isn't leaving the input, so no error flashes. The browser
    // commits only what real keys typed.
    await keyReal('gibberish');
    const clear = canvas.getByRole('button', { name: /^Clear/u });
    await expect(await whilePressed(clear, () => input.ariaInvalid)).toBeNull();
    await expect(input).toHaveValue('');
    // An answer is judged as it's given.
    await userEvent.type(input, '3/4/1950');
    await userEvent.click(canvas.getByRole('button', { name: /March 4/u }));
    await expect(canvas.getByText(/no later than 1910/u)).toBeVisible();
  },
  render: (args) => (
    <Form className="w-80">
      <PartialDateField {...args} />
      <Button type="submit">Save</Button>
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
