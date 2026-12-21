import type { Meta, StoryObj } from '@storybook/react-vite';

import { type CalendarDate, parseDate } from '@internationalized/date';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { computedColor, tokenColor } from '#/helpers/color';
import { freezeDate } from '#/helpers/date';
import { settled } from '#/overlays/overlay-test';

type Range = { end: CalendarDate; start: CalendarDate };

const DayRangePicker = DateRangePicker<CalendarDate>;
const onChange = fn<(value: null | Range) => void>();

const meta = {
  args: {
    className: 'w-80',
    defaultValue: {
      end: parseDate('2026-03-16'),
      start: parseDate('2026-03-14'),
    },
    label: 'Stay',
    onChange,
  },
  beforeEach: () => {
    onChange.mockClear();
    return freezeDate(new Date(2026, 2, 10, 12));
  },
  component: DayRangePicker,
  title: 'Inputs/Date Range Picker',
} satisfies Meta<typeof DayRangePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

// The two inputs and the trigger, at the end edge, form one group named by
// the label, and React Aria names each input's segments. Picking two days in
// the range calendar sets both ends, closes it and puts focus back on the
// trigger.
export const Default: Story = {
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Stay' });
    await expect(group).toHaveAttribute('data-slot', 'input-group');
    await expect(
      within(group).getByRole('spinbutton', { name: /^day, Start Date/u }),
    ).toHaveTextContent('14');
    await expect(
      within(group).getByRole('spinbutton', { name: /^day, End Date/u }),
    ).toHaveTextContent('16');
    const trigger = canvas.getByRole('button', { name: /^Calendar/u });
    const [box, button] = [group, trigger].map((el) =>
      el.getBoundingClientRect(),
    );
    await expect((box?.right ?? 0) - (button?.right ?? 0)).toBeLessThan(8);
    await userEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: /Stay/u });
    await settled(dialog);
    await userEvent.click(screen.getByRole('button', { name: /March 20,/u }));
    await userEvent.click(screen.getByRole('button', { name: /March 24,/u }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(onChange).toHaveBeenCalledWith({
      end: parseDate('2026-03-24'),
      start: parseDate('2026-03-20'),
    });
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

// Typing moves from the start input's last segment into the end input.
export const Typing: Story = {
  args: { defaultValue: undefined },
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('spinbutton', { name: /^month, Start Date/u }),
    );
    await userEvent.keyboard('0314202603162026');
    await expect(onChange).toHaveBeenLastCalledWith({
      end: parseDate('2026-03-16'),
      start: parseDate('2026-03-14'),
    });
  },
};

// Two months sit side by side in a popover that grows to fit them.
export const TwoMonths: Story = {
  args: { calendarProps: { visibleMonths: 2 }, defaultOpen: true },
  play: async () => {
    await settled(await screen.findByRole('dialog'));
    const [first, second] = screen
      .getAllByRole('grid')
      .map((grid) => grid.getBoundingClientRect().top);
    await expect(second).toBe(first);
  },
};

// The form gets each end's ISO date from a hidden input named by startName
// and endName.
export const FormValue: Story = {
  args: { endName: 'checkOut', startName: 'checkIn' },
  play: async ({ canvasElement }) => {
    const form = canvasElement.querySelector('form');
    if (!form) throw new Error('No form');
    const data = new FormData(form);
    await expect(data.get('checkIn')).toBe('2026-03-14');
    await expect(data.get('checkOut')).toBe('2026-03-16');
  },
  render: (args) => (
    <form>
      <DayRangePicker {...args} />
    </form>
  ),
};

const field = { name: 'Stay' };

// Focus in either input outlines the whole field, as in a single picker.
export const Focus: Story = {
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', field);
    await expect(getComputedStyle(group).outlineStyle).toBe('none');
    const [, endMonth] = canvas.getAllByRole('spinbutton', { name: /^month/u });
    if (!endMonth) throw new Error('No end input');
    await userEvent.click(endMonth);
    for (const animation of group.getAnimations()) animation.finish();
    await expect(getComputedStyle(group).outlineStyle).toBe('solid');
    await expect(getComputedStyle(group).outlineColor).toBe(
      computedColor('var(--ring)', group),
    );
  },
};

// Clicking a text decoration focuses the start input's first segment, and
// the inputs keep their gap from it.
export const AddonClick: Story = {
  args: { start: 'From' },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('From'));
    const [startMonth] = canvas.getAllByRole('spinbutton', { name: /^month/u });
    await expect(startMonth).toHaveFocus();
    const inputs = canvas
      .getByRole('group', field)
      .querySelector<HTMLElement>('[data-slot=date-range-input]');
    if (!inputs) throw new Error('No range input');
    await expect(getComputedStyle(inputs).paddingInlineStart).toBe('8px');
  },
};

// The two inputs scroll together in a narrow field, so the trigger stays
// inside the border.
export const Narrow: Story = {
  args: { className: 'w-44' },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', field);
    const trigger = canvas.getByRole('button', { name: /^Calendar/u });
    const [box, button] = [group, trigger].map((el) =>
      el.getBoundingClientRect(),
    );
    await expect(button?.right ?? 0).toBeLessThanOrEqual(box?.right ?? 0);
    const inputs = group.querySelector<HTMLElement>(
      '[data-slot=date-range-input]',
    );
    if (!inputs) throw new Error('No range input');
    inputs.scrollLeft = inputs.scrollWidth;
    await expect(inputs.scrollLeft).toBeGreaterThan(0);
    await expect(group.getBoundingClientRect().height).toBe(36);
  },
};

// The border turns to the 3:1 invalid token, and the error joins both
// inputs' description.
export const Invalid: Story = {
  args: { errorMessage: 'Pick a later checkout.', isInvalid: true },
  play: async ({ canvas }) => {
    await expect(
      getComputedStyle(canvas.getByRole('group', field)).borderTopColor,
    ).toBe(tokenColor('--color-destructive-text'));
    const months = canvas.getAllByRole('spinbutton', { name: /^month/u });
    for (const month of months) {
      await expect(month).toHaveAccessibleDescription(
        /Pick a later checkout\.$/u,
      );
    }
  },
};

// A disabled picker disables its trigger and fades like a disabled field.
export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: /^Calendar/u }),
    ).toBeDisabled();
    await expect(
      getComputedStyle(canvas.getByRole('group', field)).opacity,
    ).toBe('0.5');
  },
};

// Windows High Contrast keeps a disabled picker at full opacity and paints
// its decorations GrayText, as a disabled single picker does.
export const ForcedColorsDisabled: Story = {
  args: { isDisabled: true, start: 'From' },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async ({ canvas }) => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    await expect(
      getComputedStyle(canvas.getByRole('group', field)).opacity,
    ).toBe('1');
    await expect(getComputedStyle(canvas.getByText('From')).color).toBe(
      computedColor('GrayText'),
    );
  },
  tags: ['forced-colors'],
};
