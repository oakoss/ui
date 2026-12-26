import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  Progress,
  ProgressTrack,
} from '@oakoss/ui/components/ui/feedback/progress';
import {
  FileField,
  FileItem,
} from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { expect, userEvent, waitFor } from 'storybook/test';

import { computedColor } from '#/helpers/color';
import { valueUnderMedia } from '#/helpers/media';
import { part } from '#/helpers/parts';

import { broken, photo, tree } from './file-field-demo';

const meta = {
  args: {
    className: 'max-w-md',
    description: 'Scans and photographs of the record.',
    label: 'Photos',
  },
  component: FileField,
  title: 'Inputs/File Field',
} satisfies Meta<typeof FileField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Photos Choose file' });
    await expect(button).toHaveAccessibleDescription(
      'Scans and photographs of the record.',
    );
    // One stop for the whole field.
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
  },
};

// A touch screen shows only the button.
export const TouchOnly: Story = {
  play: async () => {
    const zone = part('file-field-drop-zone');
    const coarse = '(pointer: coarse)';
    await expect(valueUnderMedia(zone, coarse, 'padding')).toBe('0px');
    const hint = zone.lastElementChild;
    if (!hint) throw new Error('No hint');
    await expect(valueUnderMedia(hint, coarse, 'display')).toBe('none');
  },
};

// A photo previews; one the browser can't draw, and any other file, has an
// icon.
export const WithFiles: Story = {
  args: { allowsMultiple: true, defaultValue: [photo, broken, tree] },
  play: async ({ canvas }) => {
    const [first, second, third] = canvas.getAllByRole('listitem');
    await waitFor(() =>
      expect(first?.querySelector('img')).toHaveProperty('naturalWidth', 1),
    );
    await waitFor(() =>
      expect(second?.querySelector('.lucide-file')).toBeVisible(),
    );
    await expect(third?.querySelector('.lucide-file')).toBeVisible();
    await expect(third).toHaveTextContent('bell-family.ged6 bytes');
  },
};

export const LongName: Story = {
  args: {
    className: 'max-w-64',
    defaultValue: [new File(['x'], `${'bell-family-'.repeat(8)}1910.ged`)],
  },
  play: async ({ canvas }) => {
    const row = canvas.getByRole('listitem');
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  },
};

export const Required: Story = {
  args: { isRequired: true },
  play: ({ canvas }) =>
    expect(
      canvas.getByRole('button', { name: 'Photos Choose file' }),
    ).toHaveAccessibleDescription(
      'Scans and photographs of the record. Required',
    ),
};

export const Invalid: Story = {
  args: { errorMessage: 'Add at least one photo.', isInvalid: true },
  play: ({ canvas }) =>
    expect(
      canvas.getByRole('button', { name: 'Photos Choose file' }),
    ).toHaveAccessibleDescription(
      'Scans and photographs of the record. Add at least one photo.',
    ),
};

export const Disabled: Story = {
  args: { defaultValue: [photo], isDisabled: true, name: 'photos' },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button'))
      await expect(button).toBeDisabled();
  },
};

// The app's own row, for a file it's uploading.
export const Uploading: Story = {
  args: {
    allowsMultiple: true,
    defaultValue: [photo, tree],
    renderItem: (item) => (
      <FileItem {...item}>
        <Progress
          aria-label={`Uploading ${item.file.name}`}
          className="mt-1"
          value={40}
        >
          <ProgressTrack />
        </Progress>
      </FileItem>
    ),
  },
  play: ({ canvas }) =>
    expect(
      canvas.getByRole('progressbar', { name: 'Uploading bell-family.ged' }),
    ).toBeVisible(),
};

export const RightToLeft: Story = {
  args: { allowsMultiple: true, defaultValue: [tree] },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const row = canvas.getByRole('listitem').getBoundingClientRect();
    const remove = canvas
      .getByRole('button', { name: 'Remove bell-family.ged' })
      .getBoundingClientRect();
    await expect(remove.left - row.left).toBeLessThan(row.right - remove.right);
  },
};

// Forced colors drop the fill that marks a drop, so the border does.
export const DropTargetInForcedColors: Story = {
  play: async () => {
    const zone = part('file-field-drop-zone');
    const resting = getComputedStyle(zone).borderTopColor;
    zone.dataset.dropTarget = 'true';
    for (const animation of zone.getAnimations()) animation.finish();
    await waitFor(() =>
      expect(getComputedStyle(zone).borderTopColor).toBe(
        computedColor('Highlight'),
      ),
    );
    await expect(resting).not.toBe(computedColor('Highlight'));
  },
  tags: ['forced-colors'],
};
