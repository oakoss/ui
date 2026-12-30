import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  PartialDateField,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { readDate } from '@oakoss/ui/lib/read-date';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { names, shows } from '#/foundations/strings-names';
import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { freezeDate } from '#/helpers/date';
import { settled } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';

const onChange = fn<(value: PartialDateValue) => void>();

const april = { day: 3, month: 4, year: 1902 };
const choice: PartialDateValue = { date: null, text: '3/4/1902' };

const meta = preview.meta({
  args: { className: 'w-80', label: 'Date of birth', onChange },
  beforeEach: () => {
    onChange.mockClear();
    return freezeDate(new Date(2026, 2, 10, 12));
  },
  component: PartialDateField,
  title: 'Inputs/Partial Date Field',
});

async function opened(trigger: HTMLElement) {
  await userEvent.click(trigger);
  const dialog = await screen.findByRole('dialog');
  await settled(dialog);
  return dialog;
}

// Any part of a date is a date. What was understood shows under the field, and
// is announced once typing stops rather than at each letter.
export const Default = meta.story({
  beforeEach: clearAnnouncer,
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Date of birth' });
    await expect(input).toHaveAccessibleDescription(
      'For example, March 14, 1990, or just 1990',
    );
    await userEvent.type(input, 'mar 1902');
    await expect(canvas.getByText('March 1902')).toBeVisible();
    await expect(onChange).toHaveBeenLastCalledWith({
      date: { month: 3, year: 1902 },
      text: 'mar 1902',
    });
    await waitFor(() => expect(announced()).toEqual(['March 1902']), {
      timeout: 3000,
    });
    clearAnnouncer();
    await userEvent.clear(input);
    await expect(onChange).toHaveBeenLastCalledWith({ date: null, text: '' });
    await userEvent.type(input, '3/4/1902');
    await waitFor(
      () =>
        expect(announced()).toEqual([
          'Which date? March 4, 1902 April 3, 1902',
        ]),
      { timeout: 3000 },
    );
  },
});

// Each kind of line under the field, and the space it keeps while there's none.
export const Lines = meta.story({
  play: async ({ canvas }) => {
    const [empty, read] = canvas
      .getAllByRole('textbox')
      .map((input) => input.closest('[data-slot=partial-date-field]'));
    await expect(empty?.getBoundingClientRect().height).toBe(
      read?.getBoundingClientRect().height,
    );
    await expect(
      canvas.getByRole('textbox', { name: 'Not precise enough' }),
    ).toHaveAccessibleDescription(
      'For example, March 14, 1990, or just March 1990 Enter at least a month and a year.',
    );
  },
  render: (args) => (
    <div className="flex flex-col gap-6">
      <PartialDateField {...args} label="Empty" />
      <PartialDateField
        {...args}
        defaultValue={{ date: null, text: '1902' }}
        label="Read"
      />
      <PartialDateField {...args} defaultValue={choice} label="Two dates" />
      <PartialDateField
        {...args}
        defaultValue={{ date: null, text: '3/4/87' }}
        label="Four dates"
      />
      <PartialDateField
        {...args}
        defaultValue={{ date: april, text: '3/4/1902' }}
        label="Chosen before"
      />
      <PartialDateField
        {...args}
        defaultValue={{ date: null, text: 'Monday, March 14, 1902' }}
        label="Wrong weekday"
      />
      <PartialDateField
        {...args}
        allowsUnreadText
        defaultValue={{ date: null, text: 'the week before Easter' }}
        label="Kept"
      />
      <PartialDateField
        {...args}
        defaultValue={{ date: null, text: '1902' }}
        errorTiming="change"
        label="Not precise enough"
        minPrecision="month"
        validationBehavior="aria"
      />
    </div>
  ),
});

// The answer keeps focus beside it, and the question can be asked again. An
// answer that came with the value isn't asked for, and takes no focus.
export const Choice = meta.story({
  args: { validationBehavior: 'aria' },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('textbox'), '3/4/1902');
    await expect(onChange).toHaveBeenLastCalledWith(choice);
    const question = canvas.getByRole('group', { name: 'Which date?' });
    const names = within(question).getAllByRole('button');
    await expect(names.map((button) => button.textContent)).toEqual([
      'March 4, 1902',
      'April 3, 1902',
    ]);
    await userEvent.click(canvas.getByRole('button', { name: /April 3/u }));
    await expect(onChange).toHaveBeenLastCalledWith({
      date: april,
      text: '3/4/1902',
    });
    const again = canvas.getByRole('button', { name: 'Change' });
    await expect(again).toHaveFocus();
    await userEvent.click(again);
    await expect(onChange).toHaveBeenLastCalledWith(choice);
    await expect(
      canvas.getByRole('button', { name: /March 4/u }),
    ).toHaveFocus();
    // Focus never left the field, so the open question isn't an error yet.
    await expect(canvas.getByRole('textbox')).not.toHaveAttribute(
      'aria-invalid',
    );
  },
});

export const SavedChoice = meta.story({
  args: { defaultValue: { date: april, text: '3/4/1902' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('April 3, 1902')).toBeVisible();
    await expect(document.body).toHaveFocus();
    // Another date's text drops the answer; the first one's brings it back.
    const input = canvas.getByRole('textbox');
    await userEvent.type(input, '{Backspace}3');
    await expect(canvas.queryByText('April 3, 1902')).toBeNull();
    await userEvent.type(input, '{Backspace}2');
    await expect(onChange).toHaveBeenLastCalledWith({
      date: april,
      text: '3/4/1902',
    });
  },
});

// Where the question and its dates don't fit on one line, the dates move below
// it together.
export const NarrowChoice = meta.story({
  args: { className: 'w-60', defaultValue: choice },
  play: async ({ canvas }) => {
    const [march, april3] = ['March 4, 1902', 'April 3, 1902'].map((name) =>
      canvas.getByRole('button', { name }).getBoundingClientRect(),
    );
    const question = canvas.getByText('Which date?').getBoundingClientRect();
    await expect(march?.top).toBe(april3?.top);
    await expect(march?.top).toBeGreaterThanOrEqual(question.bottom);
  },
});

// A date longer than the field, as with large text, wraps inside its button.
export const LongAnswer = meta.story({
  args: {
    className: 'w-40',
    defaultValue: { date: null, text: 'Monday, September 24, 1902' },
  },
  play: async ({ canvas }) => {
    const answer = canvas.getByRole('button', { name: /^Wednesday/u });
    const field = answer.closest('[data-slot=partial-date-field]');
    await expect(answer.getBoundingClientRect().right).toBeLessThanOrEqual(
      field?.getBoundingClientRect().right ?? 0,
    );
    await expect(answer.scrollWidth).toBeLessThanOrEqual(answer.clientWidth);
  },
});

// It's there while there's text, empties both parts of the value, and leaves the
// cursor in the field. Tab goes past it.
export const Clear = meta.story({
  args: { defaultValue: { date: april, text: '3/4/1902' } },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    const clear = canvas.getByRole('button', { name: 'Clear Date of birth' });
    const calendar = canvas.getByRole('button', { name: /^Choose/u });
    const gap =
      calendar.getBoundingClientRect().left -
      clear.getBoundingClientRect().right;
    await expect(gap).toBeGreaterThanOrEqual(8);
    await userEvent.click(input);
    await userEvent.tab();
    await expect(calendar).toHaveFocus();
    await userEvent.click(clear);
    await expect(onChange).toHaveBeenLastCalledWith({ date: null, text: '' });
    await expect(input).toHaveFocus();
    await expect(clear).not.toBeInTheDocument();
  },
});

// It opens on what's typed, and can stop at the year or the month. The date
// understood is in the button's name.
export const CalendarButton = meta.story({
  args: { defaultValue: { date: null, text: 'mar 1902' } },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', {
      name: 'Choose a date, March 1902 Date of birth',
    });
    const dialog = await opened(trigger);
    await expect(
      within(dialog).getByRole('button', { name: /March 14, 1902/u }),
    ).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Only 1902' }),
    );
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(onChange).toHaveBeenLastCalledWith({
      date: { year: 1902 },
      text: '1902',
    });
    await waitFor(() => expect(trigger).toHaveFocus());
    const again = await opened(trigger);
    // React Aria adds a hidden one after the days.
    const [next] = within(again).getAllByRole('button', { name: 'Next' });
    if (!next) throw new Error('No next button');
    await userEvent.click(next);
    await expect(
      within(again).getByRole('button', { name: 'Only February 1902' }),
    ).toBeVisible();
    await userEvent.click(
      within(again).getByRole('button', { name: /February 5, 1902/u }),
    );
    await expect(onChange).toHaveBeenLastCalledWith({
      date: { day: 5, month: 2, year: 1902 },
      text: 'February 5, 1902',
    });
  },
});

// The calendar stays between the limits, and offers no part too small.
export const CalendarLimits = meta.story({
  args: {
    defaultValue: { date: null, text: '1700' },
    maxValue: { month: 6, year: 1910 },
    minPrecision: 'month',
    minValue: { year: 1850 },
  },
  play: async ({ canvas }) => {
    const dialog = await opened(
      canvas.getByRole('button', { name: /^Choose/u }),
    );
    await expect(
      within(dialog).getByRole('button', { name: 'Only January 1850' }),
    ).toBeVisible();
    await expect(
      within(dialog).queryByRole('button', { name: 'Only 1850' }),
    ).toBeNull();
    await userEvent.click(
      within(dialog).getByRole('button', { name: /year$/u }),
    );
    const years = await screen.findAllByRole('option');
    await expect(years.map((year) => year.textContent)).toEqual(
      Array.from({ length: 61 }, (_, index) => String(1850 + index)),
    );
  },
});

// Limits past the years it goes from today don't cross, and a whole date is the
// only kind offered when it has to be.
export const FarLimits = meta.story({
  args: { maxValue: { year: 1600 }, minPrecision: 'day' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await expect(input).toHaveAccessibleDescription(
      'For example, January 1, 1600',
    );
    // Two digits are a year the limit allows.
    await userEvent.type(input, '3/14/87');
    await expect(
      canvas.getByRole('button', { name: 'March 14, 1587' }),
    ).toBeVisible();
    await userEvent.clear(input);
    await userEvent.type(input, 'jun 1950');
    const dialog = await opened(
      canvas.getByRole('button', { name: /^Choose/u }),
    );
    await expect(
      within(dialog).queryByRole('button', { name: /^Only/u }),
    ).toBeNull();
    await userEvent.click(
      within(dialog).getByRole('button', { name: /December 31, 1600/u }),
    );
    await expect(input).toHaveValue('December 31, 1600');
  },
});

// Thai has a calendar of its own; the field's is Gregorian throughout.
export const OtherCalendar = meta.story({
  args: { defaultValue: { date: null, text: '10/3/1902' } },
  globals: { locale: 'th-TH' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, 'มีนาคม 1902');
    const dialog = await opened(
      canvas.getByRole('button', { name: /^Choose/u }),
    );
    const [year] = within(dialog).getAllByRole('button', { name: /1902$/u });
    await expect(year).toBeVisible();
    await expect(dialog).not.toHaveTextContent('2445');
  },
});

// The example is inside both limits when they share a year.
export const NarrowLimits = meta.story({
  args: { maxValue: { year: 1950 }, minValue: { month: 8, year: 1950 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveAccessibleDescription(
      'For example, August 1, 1950, or just 1950',
    );
  },
});

// It can't read Vietnamese months back, so its example is one it can.
export const UnreadableLocale = meta.story({
  globals: { locale: 'vi-VN' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveAccessibleDescription(
      'For example, 1990-03-14, or just 1990',
    );
  },
});

function Records() {
  const [value, setValue] = useState<PartialDateValue>({
    date: april,
    text: '3/4/1902',
  });
  const records: Record<string, PartialDateValue> = {
    Asked: choice,
    'Date only': { date: april, text: '' },
    'No such date': { date: { month: 13, year: 1902 }, text: '1902' },
    Other: { date: { day: 6, month: 5, year: 1910 }, text: '5/6/1910' },
  };
  return (
    <>
      <PartialDateField label="Date" onChange={setValue} value={value} />
      {Object.entries(records).map(([name, record]) => (
        <Button key={name} onPress={() => setValue(record)}>
          {name}
        </Button>
      ))}
    </>
  );
}

// Each record keeps its own answer through an edit that's undone, and a value
// the app sets isn't announced, since nobody typed it.
export const Controlled = meta.story({
  beforeEach: clearAnnouncer,
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.click(canvas.getByRole('button', { name: 'Other' }));
    await expect(input).toHaveValue('5/6/1910');
    await wait(1200);
    await expect(announced()).toEqual([]);
    await userEvent.type(input, '0{Backspace}');
    await expect(canvas.getByText('May 6, 1910')).toBeVisible();
    // An answer to this text, typed, isn't the next record's.
    await userEvent.clear(input);
    await userEvent.type(input, '3/4/1902');
    await userEvent.click(canvas.getByRole('button', { name: /April 3/u }));
    await userEvent.click(canvas.getByRole('button', { name: 'Asked' }));
    await userEvent.type(input, '0{Backspace}');
    await expect(canvas.getByText('Which date?')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Date only' }));
    await expect(input).toHaveValue('April 3, 1902');
    await userEvent.click(canvas.getByRole('button', { name: 'No such date' }));
    await expect(canvas.getByText('1902')).toBeVisible();
  },
  render: () => <Records />,
});

// The app's reader takes `about` off, and its label puts it back wherever the
// field writes the date, one picked in the calendar included.
export const OwnReader = meta.story({
  args: {
    read: (text, options) => {
      const about = /^(?:about|abt\.?|c\.) /iu;
      const reading = readDate(text.replace(about, ''), options);
      return about.test(text)
        ? { ...reading, label: (date: string) => `About ${date}` }
        : reading;
    },
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.type(input, 'abt 1902');
    await expect(canvas.getByText('About 1902')).toBeVisible();
    const dialog = await opened(
      canvas.getByRole('button', { name: /About 1902/u }),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Only January 1902' }),
    );
    await expect(input).toHaveValue('About January 1902');
    await expect(canvas.getByText('About January 1902')).toBeVisible();
  },
});

// Months in the reader's language, with English still read.
export const OtherLanguage = meta.story({
  globals: { locale: 'de-DE' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.type(input, 'dez. 1902');
    await expect(canvas.getByText('Dezember 1902')).toBeVisible();
    await userEvent.clear(input);
    await userEvent.type(input, 'December 5');
    await expect(canvas.getByText('5. Dezember')).toBeVisible();
  },
});

// A question that can't be answered isn't asked.
export const Locked = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Which date?')).toBeNull();
    const buttons = canvas.getAllByRole('button');
    await expect(buttons).toHaveLength(1);
    await expect(buttons[0]).toBeDisabled();
  },
  render: (args) => (
    <div className="flex flex-col gap-6">
      <PartialDateField
        {...args}
        defaultValue={choice}
        isDisabled
        label="Disabled"
      />
      <PartialDateField
        {...args}
        defaultValue={choice}
        isReadOnly
        label="Read only"
      />
      <PartialDateField
        {...args}
        defaultValue={{ date: april, text: '3/4/1902' }}
        isReadOnly
        label="Read only and answered"
      />
    </div>
  ),
});

// Which translated string each part reads.
export const Strings = meta.story({
  play: () =>
    shows([
      'partialDateField.clearLabel',
      'partialDateField.calendarLabel April 3, 1902',
      'partialDateField.exampleLabel March 14, 1990 1990',
      'partialDateField.changeLabel',
      'partialDateField.calendarLabel',
      'partialDateField.choiceLabel',
      'partialDateField.unreadLabel',
    ]),
  render: () => (
    <StringsProvider strings={names}>
      <PartialDateField
        defaultValue={{ date: april, text: '3/4/1902' }}
        label="Changed"
      />
      <PartialDateField
        defaultValue={choice}
        description={null}
        label="Asked"
      />
      <PartialDateField
        allowsUnreadText
        defaultValue={{ date: null, text: 'Easter' }}
        description={null}
        label="Kept"
      />
    </StringsProvider>
  ),
});
