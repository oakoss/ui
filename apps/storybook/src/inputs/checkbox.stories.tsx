import type { Meta, StoryObj } from '@storybook/react-vite';

import { Checkbox } from '@oakoss/ui/components/ui/inputs/checkbox';
import { expect, fn, userEvent } from 'storybook/test';

import { computedColor, contrast, tokenColor } from '#/helpers/color';
import { part } from '#/helpers/parts';

const onChange = fn<(isSelected: boolean) => void>();

const meta = {
  args: { children: 'Sync folders', onChange },
  beforeEach: () => {
    onChange.mockClear();
  },
  component: Checkbox,
  title: 'Inputs/Checkbox',
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

// The label is the checkbox's name and its click target, and Space toggles
// it from the keyboard.
export const Default: Story = {
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Sync folders' });
    await userEvent.click(canvas.getByText('Sync folders'));
    await expect(checkbox).toBeChecked();
    await userEvent.keyboard(' ');
    await expect(checkbox).not.toBeChecked();
    await expect(onChange.mock.calls).toEqual([[true], [false]]);
  },
};

// The description and error describe the checkbox with no ids to wire, and
// the required mark is hidden from the name.
export const Validation: Story = {
  args: {
    description: 'Synced with iCloud Drive.',
    errorMessage: 'Turn on sync to continue.',
    isInvalid: true,
    isRequired: true,
  },
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Sync folders' });
    await expect(checkbox).toHaveAccessibleDescription(
      'Synced with iCloud Drive. Turn on sync to continue.',
    );
    await expect(checkbox).toBeInvalid();
    await expect(checkbox).toBeRequired();
  },
};

// The description lines up under the label, past the box, in either
// direction.
export const DescriptionRightToLeft: Story = {
  args: { description: 'Synced with iCloud Drive.' },
  globals: { locale: 'ar-EG' },
  play: async () => {
    const label = part('checkbox').getBoundingClientRect();
    const box = part('checkbox-indicator').getBoundingClientRect();
    const description = part('field-description').getBoundingClientRect();
    await expect(Math.round(description.right)).toBe(Math.round(box.left - 8));
    await expect(Math.round(label.right)).toBe(Math.round(box.right));
  },
};

function icon() {
  return part('checkbox-indicator').querySelector('svg')?.getAttribute('class');
}

// Indeterminate shows a minus, not a check, and screen readers hear it as
// mixed.
export const Indeterminate: Story = {
  args: { isIndeterminate: true },
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole<HTMLInputElement>('checkbox');
    await expect(checkbox).toBePartiallyChecked();
    await expect(icon()).toContain('lucide-minus');
  },
};

export const Checked: Story = {
  args: { defaultSelected: true },
  play: async () => {
    await expect(icon()).toContain('lucide-check');
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox');
    await expect(checkbox).toBeDisabled();
    await userEvent.click(canvas.getByText('Sync folders'), {
      pointerEventsCheck: 0,
    });
    await expect(checkbox).not.toBeChecked();
    await expect(getComputedStyle(part('checkbox')).opacity).toBe('0.5');
  },
};

// Read-only reads as normal but can't be changed.
export const ReadOnly: Story = {
  args: { defaultSelected: true, isReadOnly: true },
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox');
    await userEvent.click(canvas.getByText('Sync folders'));
    await expect(checkbox).toBeChecked();
    await expect(checkbox).toHaveAttribute('aria-readonly', 'true');
    await expect(onChange).not.toHaveBeenCalled();
    await expect(getComputedStyle(part('checkbox')).opacity).toBe('1');
  },
};

function box() {
  return getComputedStyle(part('checkbox-indicator'));
}

// The box's border meets 3:1 against the page, so it reads as a control.
export const Border: Story = {
  play: async () => {
    await expect(
      contrast(
        box().borderTopColor,
        getComputedStyle(document.body).backgroundColor,
      ),
    ).toBeGreaterThan(3);
  },
  tags: ['dark'],
};

// Keyboard focus draws the ring around the box.
export const FocusRing: Story = {
  play: async () => {
    await expect(box().outlineStyle).toBe('none');
    await userEvent.tab();
    await expect(box().outlineStyle).toBe('solid');
  },
};

// A checked box that's invalid keeps its error border.
export const InvalidChecked: Story = {
  args: { defaultSelected: true, isInvalid: true },
  play: async ({ canvasElement }) => {
    await expect(box().borderTopColor).toBe(
      tokenColor('--color-destructive-text', canvasElement),
    );
    await expect(box().backgroundColor).toBe(
      tokenColor('--color-primary', canvasElement),
    );
  },
};

// The box's hit area grows to 44px, and turns off where checkboxes sit
// closer than that.
export const TargetSize: Story = {
  play: async () => {
    const area = getComputedStyle(part('checkbox-indicator'), '::after');
    await expect(area.minWidth).toBe('44px');
    await expect(area.minHeight).toBe('44px');
  },
};

export const TargetSizeOff: Story = {
  args: { targetSize: false },
  play: async () => {
    await expect(
      getComputedStyle(part('checkbox-indicator'), '::after').minWidth,
    ).not.toBe('44px');
    // The row still meets the 24px minimum.
    await expect(
      part('checkbox').getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(24);
  },
};

// Forced colors keep the box's outline and repaint a checked box in a
// system color, with the check in another, so checked still reads.
export const ForcedColors: Story = {
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const page = getComputedStyle(document.body).backgroundColor;
    await expect(box().borderTopColor).not.toBe(page);
    await userEvent.click(part('checkbox'));
    await Promise.all(
      part('checkbox-indicator')
        .getAnimations()
        .map((animation) => animation.finished),
    );
    const fill = box().backgroundColor;
    await expect(contrast(fill, page)).toBeGreaterThan(3);
    await expect(box().borderTopColor).toBe(computedColor('Highlight'));
    const check = part('checkbox-indicator').querySelector('svg');
    if (!check) throw new Error('No check');
    await expect(contrast(getComputedStyle(check).color, fill)).toBeGreaterThan(
      3,
    );
  },
  tags: ['forced-colors'],
};

// A disabled box's outline turns GrayText, as a native disabled control's
// does; forced colors alone would draw it in the page's text color.
export const ForcedColorsDisabled: Story = {
  args: { isDisabled: true },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    await expect(box().borderTopColor).toBe(computedColor('GrayText'));
  },
  tags: ['forced-colors'],
};

// Checked and disabled, the box fills GrayText with a check that stands out
// on it, so it doesn't read as an enabled checked box.
export const ForcedColorsCheckedDisabled: Story = {
  args: { defaultSelected: true, isDisabled: true },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    const gray = computedColor('GrayText');
    await expect(box().borderTopColor).toBe(gray);
    await expect(box().backgroundColor).toBe(gray);
    const check = part('checkbox-indicator').querySelector('svg');
    if (!check) throw new Error('No check');
    await expect(contrast(getComputedStyle(check).color, gray)).toBeGreaterThan(
      3,
    );
  },
  tags: ['forced-colors'],
};

// An invalid box stays visible in forced colors, where the error text says
// why.
export const ForcedColorsInvalid: Story = {
  args: { isInvalid: true },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    await expect(
      contrast(
        box().borderTopColor,
        getComputedStyle(document.body).backgroundColor,
      ),
    ).toBeGreaterThan(3);
  },
  tags: ['forced-colors'],
};
