import {
  type DateValue,
  parseDate,
  parseDateTime,
  parseTime,
  parseZonedDateTime,
} from '@internationalized/date';
import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { I18nProvider } from 'react-aria-components';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { freezeDate } from '#/helpers/date';

import preview from '../../.storybook/preview';

const AnyDateField = DateField<DateValue>;

const onChange = fn<(value: unknown) => void>();

const today = parseDate('2026-12-30');

const pasteError = 'Couldn’t use the pasted text.';

const meta = preview.meta({
  args: { className: 'w-72', label: 'Date' },
  beforeEach: () => {
    clearAnnouncer();
    onChange.mockClear();
    return freezeDate(new Date(2026, 11, 30, 12));
  },
  component: AnyDateField,
  title: 'Inputs/Date Field/Paste',
});

function changes() {
  return onChange.mock.calls.map(([value]) => String(value));
}

function copyFrom(part: HTMLElement) {
  const clipboardData = new DataTransfer();
  // Testing Library copies only selected text.
  const event = new ClipboardEvent('copy', {
    bubbles: true,
    cancelable: true,
    clipboardData,
  });
  part.dispatchEvent(event);
  return { data: clipboardData, isHandled: event.defaultPrevented };
}

// A part of a field by its unit, focused; the first one if left out.
async function enter(field: HTMLElement, unit = '') {
  const [part] = within(field).getAllByRole('spinbutton', {
    name: new RegExp(`^${unit}`, 'u'),
  });
  if (!part) throw new Error(`No ${unit}`);
  await userEvent.click(part);
  return part;
}

// What a field shows after a paste, then what it reported.
async function pasteInto(field: HTMLElement, text: string) {
  await enter(field, 'month');
  onChange.mockClear();
  await userEvent.paste(text);
  await wait(50);
  return [shown(field), ...changes()];
}

// React Aria isolates a time's direction with marks nobody sees.
function shown(field: HTMLElement) {
  return field.textContent.replaceAll(/[\u{2066}-\u{2069}]/gu, '');
}

// A date replaces the field's in one change, whichever part has focus, and is
// read out. A day field takes no time with it.
export const WholeDate = meta.story({
  args: { defaultValue: parseDate('2026-01-02'), onChange },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('group');
    await enter(field, 'year');
    await userEvent.paste('March 14, 2026');
    await expect(field).toHaveTextContent('3/14/2026');
    await waitFor(() => expect(announced()).toEqual(['March 14, 2026']));
    await userEvent.paste('2026-04-05T09:05');
    await expect(changes()).toEqual(['2026-03-14', '2026-04-05']);
  },
});

// A number alone is the focused part's. One the part can't hold, or text that's
// no date, changes nothing and says so.
export const OnePart = meta.story({
  args: { defaultValue: parseDate('2026-01-02') },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('group');
    await enter(field, 'day');
    await userEvent.paste('14\r\n');
    await expect(field).toHaveTextContent('1/14/2026');
    for (const text of ['45', '0', 'next week']) await userEvent.paste(text);
    await enter(field, 'year');
    await userEvent.paste('26');
    await expect(field).toHaveTextContent('1/14/2026');
    await waitFor(() =>
      expect(announced()).toEqual(Array.from({ length: 4 }, () => pasteError)),
    );
  },
});

// A pasted date is reported once, whole, as the field's own type, whatever the
// field held: nothing, a time and half a date, or a time being edited, which
// stays as it is.
export const WithTime = meta.story({
  play: async ({ canvas }) => {
    const paste = (name: string, text: string) =>
      pasteInto(canvas.getByRole('group', { name }), text);
    await expect(await paste('Set', '3/14/2026')).toEqual([
      '3/14/2026, 9:05 AM',
      '2026-03-14T09:05:00',
    ]);
    await expect(await paste('Set', '2026-04-05T00:30:59')).toEqual([
      '4/5/2026, 12:30 AM',
      '2026-04-05T00:30:00',
    ]);
    await expect(await paste('Empty', '3/14/2026')).toEqual([
      '3/14/2026, ––:–– AM',
    ]);
    await expect(await paste('Zoned', '2026-03-14T21:05')).toEqual([
      '3/14/2026, 9:05 PM EDT',
      '2026-03-14T21:05:00-04:00[America/New_York]',
    ]);
    const half = canvas.getByRole('group', { name: 'Half' });
    await enter(half, 'year');
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
    await expect(await paste('Half', '3/14/2026')).toEqual([
      '3/14/2026, 9:05 AM',
      '2026-03-14T09:05:00',
    ]);
    await enter(half, 'minute');
    await userEvent.keyboard('{Backspace}{Backspace}');
    await expect(await paste('Half', '4/5/2026')).toEqual([
      '4/5/2026, 9:–– AM',
    ]);
  },
  render: () => (
    <div className="flex flex-col gap-4">
      {['Set', 'Half'].map((label) => (
        <AnyDateField
          defaultValue={parseDateTime('2026-01-02T09:05')}
          granularity="minute"
          key={label}
          label={label}
          onChange={onChange}
        />
      ))}
      <AnyDateField granularity="minute" label="Empty" onChange={onChange} />
      <AnyDateField
        granularity="minute"
        label="Zoned"
        onChange={onChange}
        placeholderValue={parseZonedDateTime(
          '2026-01-01T00:00[America/New_York]',
        )}
      />
    </div>
  ),
});

// A time the field doesn't show stays as it was, and isn't read out. A field with
// only its year left never reports nothing on the way.
export const HiddenTime = meta.story({
  play: async ({ canvas }) => {
    const day = canvas.getByRole('group', { name: 'Day' });
    for (const unit of ['month', 'day']) {
      await enter(day, unit);
      await userEvent.keyboard('{Backspace}{Backspace}');
    }
    await expect(await pasteInto(day, '3/14/2026')).toEqual([
      '3/14/2026',
      '2026-03-14T09:05:00',
    ]);
    clearAnnouncer();
    const hour = canvas.getByRole('group', { name: 'Hour' });
    await expect(await pasteInto(hour, '2026-03-14T14:45')).toEqual([
      '3/14/2026, 2 PM',
      '2026-03-14T14:05:00',
    ]);
    await waitFor(() =>
      expect(announced()).toEqual(['March 14, 2026 at 2 PM']),
    );
  },
  render: () => (
    <div className="flex flex-col gap-4">
      {(['day', 'hour'] as const).map((granularity) => (
        <AnyDateField
          defaultValue={parseDateTime('2026-01-02T09:05')}
          granularity={granularity}
          key={granularity}
          label={granularity === 'day' ? 'Day' : 'Hour'}
          onChange={onChange}
        />
      ))}
    </div>
  ),
});

// A date is turned into the field's calendar, its era too, and read out in it. A
// number is no era.
export const OtherCalendar = meta.story({
  play: async ({ canvas }) => {
    const field = canvas.getByRole('group', { name: 'Born' });
    await enter(field, 'month');
    await userEvent.paste('1985-03-14');
    await waitFor(() => expect(shown(field)).toMatch(/^3\/14\/(?:60 S|S60)/u));
    await waitFor(() =>
      expect(announced()).toEqual([expect.stringContaining('Shōwa')]),
    );
    await enter(field, 'era');
    await userEvent.paste('1');
    await expect(shown(field)).toMatch(/^3\/14\/(?:60 S|S60)/u);
  },
  render: () => (
    <I18nProvider locale="en-US-u-ca-japanese">
      <AnyDateField granularity="minute" label="Born" />
    </I18nProvider>
  ),
});

// A copy is the whole date as shown. Between fields it keeps the time and
// calendar, which its text can't. A field gives nothing it doesn't show, and a
// read-only one takes nothing.
export const Copied = meta.story({
  play: async ({ canvas }) => {
    const from = canvas.getByRole('group', { name: 'From' });
    const to = canvas.getByRole('group', { name: 'To' });
    const { data, isHandled } = copyFrom(await enter(from));
    await expect(isHandled).toBe(true);
    await expect(data.getData('text/plain')).toBe('9/25/1447 AH, 9:05 AM');
    await userEvent.paste('2020-01-01');
    await expect(from).toHaveTextContent('9/25/1447');
    const month = await enter(to, 'month');
    await userEvent.paste(data);
    await waitFor(() => expect(shown(to)).toBe('3/14/2026, 9:05 AM'));
    await waitFor(() =>
      expect(announced()).toEqual(['March 14, 2026 at 9:05 AM']),
    );
    await userEvent.keyboard('2');
    await enter(to, 'day');
    await userEvent.keyboard('30');
    const impossible = copyFrom(month).data;
    await expect(impossible.types).toEqual(['text/plain']);
    await expect(impossible.getData('text/plain')).toBe('2/30/2026, 9:05 AM');
    await enter(to, 'day');
    await userEvent.keyboard('{Backspace}{Backspace}');
    await expect(copyFrom(month).isHandled).toBe(false);
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <I18nProvider locale="en-US-u-ca-islamic-umalqura">
        <AnyDateField
          defaultValue={parseDateTime('2026-03-14T09:05')}
          granularity="minute"
          isReadOnly
          label="From"
        />
      </I18nProvider>
      <AnyDateField
        defaultValue={parseDateTime('2026-01-02T08:00')}
        granularity="minute"
        label="To"
      />
    </div>
  ),
});

// The limits of a field, a picker and each end of a range settle a year written
// with two digits.
export const WithinLimits = meta.story({
  play: async ({ canvas }) => {
    for (const name of ['Field', 'Picker', 'Range']) {
      const field = canvas.getByRole('group', { name });
      const months = within(field).getAllByRole('spinbutton', {
        name: /^month/u,
      });
      for (const month of months) {
        await userEvent.click(month);
        await userEvent.paste('3/14/30');
      }
      await expect(field).toHaveTextContent(
        months.map(() => '3/14/1930').join('–'),
      );
    }
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <AnyDateField label="Field" maxValue={today} />
      <DatePicker label="Picker" maxValue={today} />
      <DateRangePicker label="Range" maxValue={today} />
    </div>
  ),
});

// A date or time the app turns down isn't read out, and an app can take the
// paste itself.
export const TurnedDown = meta.story({
  play: async ({ canvas }) => {
    for (const name of ['Fixed', 'Own paste']) {
      const field = canvas.getByRole('group', { name });
      await enter(field, 'month');
      await userEvent.paste('3/14/2026');
      await wait(150);
      await expect(field).toHaveTextContent('1/2/2026');
    }
    const time = canvas.getByRole('group', { name: 'Fixed time' });
    await pasteInto(time, '2026-01-02T18:20');
    await wait(150);
    await expect(shown(time)).toBe('1/2/2026, 9:05 AM');
    await expect(announced()).toEqual([]);
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <AnyDateField label="Fixed" value={parseDate('2026-01-02')} />
      <AnyDateField
        granularity="minute"
        label="Fixed time"
        value={parseDateTime('2026-01-02T09:05')}
      />
      <div
        onPasteCapture={(event) => {
          event.preventDefault();
        }}
      >
        <AnyDateField
          defaultValue={parseDate('2026-01-02')}
          label="Own paste"
        />
      </div>
    </div>
  ),
});

// The night clocks go back, 1:30 comes twice; a kept time stays the one it was.
export const ClockChange = meta.story({
  play: async ({ canvas }) => {
    await expect(
      await pasteInto(canvas.getByRole('group'), '11/1/2026'),
    ).toEqual(['11/1/2026, 1:30 AM EST']);
  },
  render: () => (
    <AnyDateField
      defaultValue={parseZonedDateTime(
        '2026-11-01T01:30:00-05:00[America/New_York]',
      )}
      granularity="minute"
      label="Shift"
      onChange={onChange}
    />
  ),
});

// A time copies as shown and takes a number for one part.
export const Time = meta.story({
  play: async ({ canvas }) => {
    const field = canvas.getByRole('group');
    const { data } = copyFrom(await enter(field, 'hour'));
    await expect(data.getData('text/plain')).toBe('2:05 PM');
    await userEvent.paste('3');
    await expect(shown(field)).toBe('3:05 PM');
  },
  render: () => <TimeField defaultValue={parseTime('14:05')} label="Time" />,
});
