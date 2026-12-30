import {
  type CalendarDate,
  parseDate,
  parseDateTime,
  parseTime,
} from '@internationalized/date';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DateField,
  DateFieldGroup,
  DateInput,
} from '@oakoss/ui/components/ui/inputs/date-field';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { I18nProvider } from 'react-aria-components';
import { expect, userEvent } from 'storybook/test';

import { computedColor, tokenColor } from '#/helpers/color';

import preview from '../../.storybook/preview';

const SingleDateField = DateField<CalendarDate>;

const meta = preview.meta({
  args: { className: 'w-72', label: 'Due date' },
  component: SingleDateField,
  title: 'Inputs/Date Field',
});

// One group named by the label, a spinbutton per unit, and a presentation-only
// border, so the group isn't announced twice. Digits keep one width.
export const Default = meta.story({
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(group).toHaveAttribute('data-slot', 'date-input');
    await expect(group.closest('[data-slot=date-field]')).not.toBeNull();
    await expect(canvas.getAllByRole('group')).toHaveLength(1);
    const border = group.closest('[data-slot=input-group]');
    await expect(border).toHaveAttribute('role', 'presentation');
    await expect(border).not.toHaveAttribute('aria-labelledby');
    const month = canvas.getByRole('spinbutton', { name: /^month, Due date/u });
    await userEvent.click(month);
    await userEvent.keyboard('03142026');
    await expect(group).toHaveTextContent('3/14/2026');
    await expect(getComputedStyle(month).fontVariantNumeric).toBe(
      'tabular-nums',
    );
    const separator = group.querySelector('[data-type=literal]');
    if (!separator) throw new Error('No separator');
    await expect(getComputedStyle(separator).paddingInlineStart).toBe('0px');
  },
});

// Unfilled segments are muted until typed; the field reads at full color
// once it has a value.
export const Placeholder = meta.story({
  play: async ({ canvas }) => {
    const month = canvas.getByRole('spinbutton', { name: /^month/u });
    await expect(month).toHaveAttribute('data-placeholder', 'true');
    await expect(getComputedStyle(month).color).toBe(
      tokenColor('--color-muted-foreground'),
    );
    await userEvent.click(month);
    await userEvent.keyboard('3');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    await expect(month).not.toHaveAttribute('data-placeholder');
    await expect(getComputedStyle(month).color).toBe(
      tokenColor('--color-foreground'),
    );
  },
});

// The field shares the control heights.
export const Sizes = meta.story({
  play: async ({ canvas }) => {
    const heights = ['Small', 'Medium', 'Large'].map(
      (name) =>
        canvas
          .getByRole('group', { name })
          .closest('[data-slot=input-group]')
          ?.getBoundingClientRect().height,
    );
    await expect(heights).toEqual([32, 36, 40]);
  },
  render: () => (
    <div className="flex w-72 flex-col gap-4">
      <SingleDateField label="Small" size="sm" />
      <SingleDateField label="Medium" />
      <SingleDateField label="Large" size="lg" />
    </div>
  ),
});

// Text in start or end describes the field. Clicking an addon focuses the
// first segment, and a button there keeps its own name and press.
export const Decorations = meta.story({
  args: { end: <Button aria-label="Clear">×</Button>, start: 'Due' },
  play: async ({ canvas }) => {
    const month = canvas.getByRole('spinbutton', { name: /^month/u });
    await expect(month).toHaveAccessibleDescription('Due');
    const input = canvas.getByRole('group', { name: 'Due date' });
    await expect(getComputedStyle(input).paddingInlineStart).toBe('8px');
    await expect(getComputedStyle(input).paddingInlineEnd).toBe('8px');
    await userEvent.click(canvas.getByText('Due'));
    await expect(month).toHaveFocus();
    await expect(canvas.getByRole('button', { name: 'Clear' })).toBeVisible();
  },
});

// The form gets the ISO date from a hidden input named by `name`.
export const FormValue = meta.story({
  args: { defaultValue: parseDate('2026-03-14'), name: 'due' },
  play: async ({ canvasElement }) => {
    const form = canvasElement.querySelector('form');
    if (!form) throw new Error('No form');
    await expect(new FormData(form).get('due')).toBe('2026-03-14');
  },
  render: (args) => (
    <form>
      <SingleDateField {...args} />
    </form>
  ),
});

// Segment order and digits follow the locale.
export const RightToLeft = meta.story({
  args: { defaultValue: parseDate('2026-03-14') },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(group).toHaveTextContent('١٤‏/٣‏/٢٠٢٦');
  },
});

// A non-Gregorian calendar shows its own era and years: 2026 is Reiwa 8.
export const JapaneseCalendar = meta.story({
  args: { defaultValue: parseDate('2026-03-14') },
  globals: { locale: 'ja-JP-u-ca-japanese' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Due date' }),
    ).toHaveTextContent(/R8\/0?3\/14/u);
  },
});

// Segments that outgrow a narrow field scroll inside it rather than
// overflowing it, with no scrollbar.
export const NarrowField = meta.story({
  args: { className: 'w-20', defaultValue: parseDate('2026-03-14') },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(group.scrollWidth).toBeGreaterThan(group.clientWidth);
    await expect(getComputedStyle(group).overflowX).toBe('auto');
    await expect(getComputedStyle(group).scrollbarWidth).toBe('none');
  },
});

// Children replace the layout, built from the same parts, which take a
// className.
export const Composition = meta.story({
  args: { children: undefined, label: undefined },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(canvas.getAllByRole('group')).toHaveLength(1);
    await expect(getComputedStyle(group).paddingInlineStart).toBe('24px');
  },
  render: () => (
    <SingleDateField className="w-72">
      <FieldLabel>Due date</FieldLabel>
      <DateFieldGroup>
        <DateInput className="ps-6" />
      </DateFieldGroup>
    </SingleDateField>
  ),
});

// The utilities behind these values appear only in packages/ui, so this fails
// if Tailwind stops scanning the package. Keep their class names out of
// stories, comments included.
export const CssCheck = meta.story({
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(getComputedStyle(group).overflowX).toBe('auto');
    await expect(getComputedStyle(group).cursor).toBe('text');
  },
});

// React Aria gives a press that misses every segment to one of its choosing, so
// they fill the field's height, and the first editable one its start padding,
// past the invisible mark a time starts with, whichever way the page around it
// runs. A separator that's only a space,
// as before AM, keeps its width.
export const SegmentTargets = meta.story({
  play: async () => {
    const inputs = document.querySelectorAll('[data-slot=date-input]');
    await expect(inputs).toHaveLength(4);
    for (const input of inputs) {
      const field = input.getBoundingClientRect();
      const segments = [...input.children].filter(
        ({ textContent }) => !/^[\u{2066}-\u{2069}]$/u.test(textContent),
      );
      const isRTL = getComputedStyle(input).direction === 'rtl';
      const start = isRTL ? field.right - 2 : field.left + 2;
      for (const y of [field.top + 1, field.bottom - 1]) {
        const atStart = document.elementFromPoint(start, y);
        await expect(atStart).toBe(input.querySelector('[role=spinbutton]'));
        for (const segment of segments) {
          const { left, width } = segment.getBoundingClientRect();
          await expect(width).toBeGreaterThan(0);
          const hit = document.elementFromPoint(left + width / 2, y);
          await expect(hit?.closest('[data-slot=date-segment]')).toBe(segment);
        }
      }
    }
  },
  render: () => (
    <div className="flex w-72 flex-col gap-4">
      <DateField
        defaultValue={parseDateTime('2026-03-14T09:05')}
        label="Starts"
      />
      <TimeField defaultValue={parseTime('09:05')} label="Opens" />
      <div dir="rtl">
        <I18nProvider locale="ar-EG">
          <DateField defaultValue={parseDate('2026-03-14')} label="Due" />
        </I18nProvider>
        <div dir="ltr">
          <DateField defaultValue={parseDate('2026-03-14')} label="Ends" />
        </div>
      </div>
    </div>
  ),
});

// Focus inside the segments outlines the whole field, as a focused Input's
// group does, and fills the focused segment. An invalid field's focused
// segment fills red instead.
export const Focus = meta.story({
  args: { defaultValue: parseDate('2026-03-14') },
  play: async ({ canvas }) => {
    const day = canvas.getByRole('spinbutton', { name: /^day, Due date/u });
    const border = day.closest<HTMLElement>('[data-slot=input-group]');
    if (!border) throw new Error('No input group');
    await expect(getComputedStyle(border).outlineStyle).toBe('none');
    await userEvent.click(day);
    for (const animation of border.getAnimations()) animation.finish();
    await expect(getComputedStyle(border).outlineStyle).toBe('solid');
    await expect(getComputedStyle(border).outlineColor).toBe(
      tokenColor('--ring', border),
    );
    await expect(getComputedStyle(day, '::before').backgroundColor).toBe(
      tokenColor('--color-accent'),
    );
    await expect(getComputedStyle(day).color).toBe(
      tokenColor('--color-accent-foreground'),
    );
    await expect(getComputedStyle(day).outlineStyle).toBe('none');
    const bad = canvas.getByRole('spinbutton', { name: /^day, Start/u });
    await userEvent.click(bad);
    await expect(getComputedStyle(bad, '::before').backgroundColor).toBe(
      tokenColor('--color-destructive'),
    );
    await expect(getComputedStyle(bad).color).toBe(
      tokenColor('--color-destructive-foreground'),
    );
  },
  render: (args) => (
    <div className="flex flex-col gap-4">
      <SingleDateField {...args} />
      <SingleDateField
        className="w-72"
        defaultValue={parseDate('2026-03-14')}
        isInvalid
        label="Start"
      />
    </div>
  ),
});

// The error joins the description, and the border turns to the 3:1 invalid
// token.
export const Invalid = meta.story({
  args: {
    description: 'Within the next year.',
    errorMessage: 'Pick a later date.',
    isInvalid: true,
  },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(
      canvas.getByRole('spinbutton', { name: /^month/u }),
    ).toHaveAccessibleDescription('Within the next year. Pick a later date.');
    const border = group.closest<HTMLElement>('[data-slot=input-group]');
    if (!border) throw new Error('No input group');
    await expect(getComputedStyle(border).borderTopColor).toBe(
      tokenColor('--color-destructive-text'),
    );
  },
});

// With aria validation and errorTiming="change", minValue marks the field
// invalid as soon as the value breaks it, with React Aria's own message when
// no errorMessage is given.
export const MinValue = meta.story({
  args: {
    defaultValue: parseDate('2026-01-01'),
    errorTiming: 'change',
    minValue: parseDate('2026-03-01'),
    validationBehavior: 'aria',
  },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group', { name: 'Due date' });
    await expect(group).toHaveAttribute('data-invalid', 'true');
    await expect(canvas.getByText(/3\/1\/2026 or later/u)).toBeVisible();
  },
});

// The field fades as a disabled TextField does.
export const Disabled = meta.story({
  args: { defaultValue: parseDate('2026-03-14'), isDisabled: true },
  play: async ({ canvas }) => {
    const month = canvas.getByRole('spinbutton', { name: /^month/u });
    await expect(month).toHaveAttribute('aria-disabled', 'true');
    const border = month.closest<HTMLElement>('[data-slot=input-group]');
    if (!border) throw new Error('No input group');
    await expect(getComputedStyle(border).opacity).toBe('0.5');
    await expect(
      getComputedStyle(canvas.getByRole('group', { name: 'Due date' })).cursor,
    ).toBe('default');
  },
});

export const Required = meta.story({
  args: { isRequired: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('*')).toHaveAttribute('aria-hidden', 'true');
    await expect(
      canvas.getByRole('spinbutton', { name: /^month/u }),
    ).toHaveAttribute('aria-required', 'true');
  },
});

// Windows High Contrast fills the focused segment with Highlight, opted out
// of the backplate that would cover its text. A disabled field paints its
// segments and addons GrayText at full opacity, like native disabled text.
export const ForcedColors = meta.story({
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async ({ canvas }) => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const day = canvas.getByRole('spinbutton', { name: /^day, Due date/u });
    await userEvent.click(day);
    await expect(getComputedStyle(day, '::before').backgroundColor).toBe(
      computedColor('Highlight'),
    );
    const style = getComputedStyle(day);
    await expect(style.color).toBe(computedColor('HighlightText'));
    await expect(style.forcedColorAdjust).toBe('none');
    const off = canvas.getByRole('spinbutton', { name: /^day, Closed/u });
    await expect(getComputedStyle(off).color).toBe(computedColor('GrayText'));
    const border = off.closest<HTMLElement>('[data-slot=input-group]');
    if (!border) throw new Error('No input group');
    await expect(getComputedStyle(border).opacity).toBe('1');
    await expect(getComputedStyle(canvas.getByText('Due')).color).toBe(
      computedColor('GrayText'),
    );
  },
  render: () => (
    <div className="flex w-72 flex-col gap-4">
      <SingleDateField
        defaultValue={parseDate('2026-03-14')}
        label="Due date"
      />
      <SingleDateField
        defaultValue={parseDate('2026-03-14')}
        isDisabled
        label="Closed"
        start="Due"
      />
    </div>
  ),
  tags: ['forced-colors'],
});
