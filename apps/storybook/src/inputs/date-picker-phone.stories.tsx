import {
  type CalendarDate,
  type CalendarDateTime,
  parseDate,
} from '@internationalized/date';
import {
  Calendar,
  RangeCalendar,
} from '@oakoss/ui/components/ui/inputs/calendar';
import { DateInput } from '@oakoss/ui/components/ui/inputs/date-field';
import {
  DatePicker,
  DatePickerContent,
  DatePickerGroup,
  DatePickerTime,
} from '@oakoss/ui/components/ui/inputs/date-picker';
import {
  DateRangeInput,
  DateRangePicker,
  DateRangePickerTime,
} from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { useState } from 'react';
import { Label } from 'react-aria-components';
import {
  expect,
  fn,
  screen,
  spyOn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test';

import { freezeDate } from '#/helpers/date';
import { keyReal } from '#/helpers/keyboard';
import { atViewportSize, phoneViewport } from '#/helpers/viewport';
import { settled, wait } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';
import {
  drawerClosed,
  drawerPart,
  openedDrawer,
  scrollerOf,
} from '../overlays/drawer-demo';
import { Between, flip } from './disabled-in-use-demo';

const SingleDatePicker = DatePicker<CalendarDate>;
const DateTimePicker = DatePicker<CalendarDateTime>;
const DateTimeRangePicker = DateRangePicker<CalendarDateTime>;

const meta = preview.meta({
  beforeEach: () => freezeDate(new Date(2026, 2, 10, 12)),
  component: SingleDatePicker,
  globals: phoneViewport,
  title: 'Inputs/Date Picker/Phone',
});

const day = (name: RegExp) => screen.getByRole('button', { name });

const trigger = (label: string) =>
  within(screen.getByRole('group', { name: label })).getByRole('button', {
    name: /^Calendar/u,
  });

// Answers pointer queries as a touch screen does; sizes stay the browser's.
function touchscreen() {
  const real = matchMedia.bind(globalThis);
  spyOn(globalThis, 'matchMedia').mockImplementation((query) =>
    real(query.replace('(pointer: coarse)', 'all')),
  );
}

export const InDrawer = meta.story({
  args: { defaultValue: parseDate('2026-03-14'), label: 'Due date' },
  beforeEach: touchscreen,
  play: async ({ canvas }) => {
    await userEvent.click(trigger('Due date'));
    const { dialog } = await openedDrawer(/Due date/u);
    await expect(
      within(dialog).getByRole('heading', { name: 'Due date' }),
    ).toBeVisible();
    await expect(dialog).toHaveAccessibleName(/Due date/u);
    await waitFor(() => expect(day(/March 14,/u)).toHaveFocus());
    await expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    const cells = [...dialog.querySelectorAll('[data-slot=calendar-cell]')].map(
      (cell) => cell.getBoundingClientRect(),
    );
    await expect(Math.min(...cells.map((cell) => cell.left))).toBeLessThan(40);
    await expect(Math.max(...cells.map((cell) => cell.right))).toBeGreaterThan(
      innerWidth - 40,
    );
    await userEvent.click(day(/March 20,/u));
    await drawerClosed();
    await expect(
      canvas.getByRole('group', { name: 'Due date' }),
    ).toHaveTextContent('3/20/2026');
    await waitFor(() => expect(trigger('Due date')).toHaveFocus());
  },
});

const onPick = fn<(value: unknown) => void>();

const closers = {
  Backdrop: () => userEvent.click(drawerPart('overlay'), { skipHover: true }),
  Done: () => userEvent.click(screen.getByRole('button', { name: 'Done' })),
  Escape: () => userEvent.keyboard('{Escape}'),
  Swipe: async () => {
    const dialog = await screen.findByRole('dialog');
    // Smooth, so it ends after React Aria starts to wait for its end.
    scrollerOf(dialog).scrollTo({ behavior: 'smooth', top: 0 });
  },
  X: () => userEvent.click(screen.getByRole('button', { name: 'Close' })),
};

// A day is saved when it's picked, so no way of closing can lose it.
export const SavesOnPick = meta.story({
  beforeEach: touchscreen,
  play: async () => {
    for (const [name, close] of Object.entries(closers)) {
      onPick.mockClear();
      await userEvent.click(trigger(name));
      await openedDrawer(new RegExp(name, 'u'));
      await userEvent.click(day(/March 20,/u));
      await expect(onPick).toHaveBeenCalledTimes(1);
      await expect(
        within(screen.getByRole('dialog')).getByRole('group', { name: 'Time' }),
      ).toHaveTextContent(/12:00/u);
      await close();
      await drawerClosed();
      await expect(screen.getByRole('group', { name })).toHaveTextContent(
        /3\/20\/2026, .*12:00.* AM/u,
      );
    }
  },
  render: () => (
    <div className="flex flex-col gap-4">
      {Object.keys(closers).map((name) => (
        <DateTimePicker
          granularity="minute"
          key={name}
          label={name}
          onChange={onPick}
        />
      ))}
    </div>
  ),
});

const onRange = fn<(value: { end: CalendarDateTime } | null) => void>();

// One month whatever visibleMonths says, open until both times can be set.
export const Range = meta.story({
  beforeEach: () => {
    onRange.mockClear();
    touchscreen();
  },
  play: async () => {
    await userEvent.click(trigger('Shift'));
    const { dialog } = await openedDrawer(/Shift/u);
    await expect(within(dialog).getAllByRole('grid')).toHaveLength(1);
    await userEvent.click(day(/March 12,/u));
    await userEvent.click(day(/March 14,/u));
    await expect(dialog).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await drawerClosed();
    await expect(String(onRange.mock.lastCall?.[0]?.end)).toBe(
      '2026-03-14T00:00:00',
    );
  },
  render: () => (
    <DateTimeRangePicker
      calendarProps={{ visibleMonths: 2 }}
      granularity="minute"
      label="Shift"
      onChange={onRange}
    />
  ),
});

const popover = () => document.querySelector('[data-slot=popover-content]');

// Turning the phone keeps the calendar that's open; the next one fits.
export const KeepsItsPanel = meta.story({
  args: { label: 'Due date' },
  beforeEach: touchscreen,
  play: async () => {
    await userEvent.click(trigger('Due date'));
    const { dialog } = await openedDrawer(/Due date/u);
    await atViewportSize(1000, 1100, async () => {
      await wait(200);
      await expect(dialog).toBeVisible();
      await expect(popover()).toBeNull();
      await userEvent.keyboard('{Escape}');
      await drawerClosed();
      await userEvent.click(trigger('Due date'));
      await settled(await screen.findByRole('dialog'));
      await expect(popover()).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await drawerClosed();
    });
    // Wide enough, but too short for a popover above or below the field, as an
    // unfolded phone is.
    await atViewportSize(800, 800, async () => {
      await wait(200);
      await userEvent.click(trigger('Due date'));
      await openedDrawer(/Due date/u);
    });
  },
});

// A layout of your own gets the drawer, one month, and buttons clear of the X
// though nothing titles it.
export const Composed = meta.story({
  beforeEach: touchscreen,
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: /^Calendar/u }));
    const { dialog } = await openedDrawer(/Check-in/u);
    const inside = within(dialog);
    await expect(inside.getAllByRole('grid')).toHaveLength(1);
    const [next] = inside.getAllByRole('button', { name: 'Next' });
    const x = inside.getByRole('button', { name: 'Close' });
    await expect(next?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      x.getBoundingClientRect().bottom,
    );
    await expect(inside.getByText('Guests').tagName).toBe('LABEL');
  },
  render: () => (
    <SingleDatePicker>
      <FieldLabel>Check-in</FieldLabel>
      <DatePickerGroup>
        <DateInput />
      </DatePickerGroup>
      <DatePickerContent>
        <Calendar visibleMonths={2} />
        <Label>Guests</Label>
      </DatePickerContent>
    </SingleDatePicker>
  ),
});

// A small window with a mouse keeps the popover, which saves a day the same way.
export const MouseKeepsPopover = meta.story({
  play: async () => {
    await userEvent.click(trigger('Meeting'));
    const dialog = await screen.findByRole('dialog');
    await settled(dialog);
    await expect(
      document.querySelector('[data-slot=popover-content]'),
    ).toBeVisible();
    await userEvent.click(day(/March 20,/u));
    await expect(dialog).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(
      screen.getByRole('group', { name: 'Meeting' }),
    ).toHaveTextContent(/3\/20\/2026, .*12:00.* AM/u);
  },
  render: () => <DateTimePicker granularity="minute" label="Meeting" />,
});

// Disabled as it saves a day picked in the drawer, at once or as the drawer
// leaves, the field keeps focus.
export const SavesInDrawer = meta.story({
  beforeEach: touchscreen,
  play: async () => {
    await userEvent.click(trigger('Due date'));
    await openedDrawer(/Due date/u);
    await userEvent.click(day(/March 20,/u));
    await drawerClosed();
    await waitFor(() => expect(trigger('Due date')).toHaveFocus());
    await expect(trigger('Due date')).toHaveAttribute('aria-disabled', 'true');
  },
  render: () => <SavingPicker />,
});

export const SavesAsDrawerLeaves = SavesInDrawer.extend({
  render: () => <SavingPicker after={50} />,
});

// Opened from a part of the date, which is off too and can't take focus back.
export const SavesFromSegment = SavesInDrawer.extend({
  play: async () => {
    const [month] = screen.getAllByRole('spinbutton');
    month?.focus();
    await keyReal('{Alt>}{ArrowDown}{/Alt}');
    await openedDrawer(/Due date/u);
    await userEvent.click(day(/March 20,/u));
    await drawerClosed();
    await waitFor(() => expect(trigger('Due date')).toHaveFocus());
  },
});

function SavingPicker({ after = 0 }: { after?: number }) {
  const [isDisabled, setIsDisabled] = useState(false);
  return (
    <SingleDatePicker
      defaultValue={parseDate('2026-03-14')}
      isDisabled={isDisabled}
      label="Due date"
      onChange={() => {
        if (after === 0) setIsDisabled(true);
        else setTimeout(() => setIsDisabled(true), after);
      }}
    />
  );
}

// A time field in a layout of your own is off once the picker is, while the
// drawer leaves.
export const ComposedTime = meta.story({
  beforeEach: touchscreen,
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: /^Calendar/u }));
    const { dialog } = await openedDrawer(/Visit/u);
    const hours = within(dialog).getAllByRole('spinbutton', { name: /hour/u });
    flip();
    for (const hour of hours) {
      await waitFor(() => expect(hour).toHaveAttribute('aria-disabled'));
    }
    await drawerClosed();
    flip();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Calendar/u })).toBeEnabled(),
    );
  },
  render: () => (
    <Between
      control={({ isDisabled }) => (
        <DateTimePicker granularity="minute" isDisabled={isDisabled}>
          <FieldLabel>Visit</FieldLabel>
          <DatePickerGroup>
            <DateInput />
          </DatePickerGroup>
          <DatePickerContent>
            <Calendar />
            <DatePickerTime label="Time" />
          </DatePickerContent>
        </DateTimePicker>
      )}
    />
  ),
});

export const ComposedRangeTime = ComposedTime.extend({
  render: () => (
    <Between
      control={({ isDisabled }) => (
        <DateTimeRangePicker granularity="minute" isDisabled={isDisabled}>
          <FieldLabel>Visit</FieldLabel>
          <DatePickerGroup>
            <DateRangeInput />
          </DatePickerGroup>
          <DatePickerContent>
            <RangeCalendar />
            <DateRangePickerTime endLabel="End" startLabel="Start" />
          </DatePickerContent>
        </DateTimeRangePicker>
      )}
    />
  ),
});
