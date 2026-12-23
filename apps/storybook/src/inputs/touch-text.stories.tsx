import type { Meta, StoryObj } from '@storybook/react-vite';

import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import { InputOTP } from '@oakoss/ui/components/ui/inputs/input-otp';
import {
  NativeSelect,
  NativeSelectOption,
} from '@oakoss/ui/components/ui/inputs/native-select';
import {
  TextareaField,
  TextField,
} from '@oakoss/ui/components/ui/inputs/text-field';
import { SidebarInput } from '@oakoss/ui/components/ui/navigation/sidebar-layout';
import { expect } from 'storybook/test';

import { valueUnderMedia } from '#/helpers/media';

const meta = { title: 'Inputs/Touch text' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// The pixel size a control's text takes on a touch screen, with each size set
// for touch applied to the element that declares it.
function touchTextSize(control: HTMLElement) {
  for (let at: HTMLElement | null = control; at; at = at.parentElement) {
    const size = valueUnderMedia(at, '(pointer: coarse)', 'font-size');
    if (size !== undefined) at.style.fontSize = size;
  }
  return Number(getComputedStyle(control).fontSize.replace('px', ''));
}

// Safari on iOS zooms the page into a focused control whose text is under 16px.
// Other fields draw their text with these controls.
export const NoZoomOnFocus: Story = {
  play: async ({ canvasElement }) => {
    const controls = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        'input:not([type=hidden]), textarea, select, [role=spinbutton]',
      ),
    ];
    await expect(controls.length).toBeGreaterThan(8);
    for (const control of controls) {
      await expect(touchTextSize(control)).toBeGreaterThanOrEqual(16);
    }
  },
  render: () => (
    <div className="flex max-w-sm flex-col gap-4">
      <TextField label="Small" size="sm" />
      <TextField label="Name" />
      <TextField
        label="Price"
        start={
          <select aria-label="Currency">
            <option>USD</option>
          </select>
        }
      />
      <TextareaField label="Notes" />
      <NativeSelect aria-label="Size">
        <NativeSelectOption value="m">Medium</NativeSelectOption>
      </NativeSelect>
      <DateField label="Date" />
      <InputOTP label="Code" size="sm" />
      <SidebarInput aria-label="Find" />
    </div>
  ),
};
