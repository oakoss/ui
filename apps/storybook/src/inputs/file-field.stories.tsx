import {
  Progress,
  ProgressTrack,
} from '@oakoss/ui/components/ui/feedback/progress';
import {
  FileField,
  FileItem,
  FileList,
} from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { expect, userEvent, waitFor } from 'storybook/test';

import { computedColor } from '#/helpers/color';
import { valueUnderMedia } from '#/helpers/media';
import { part } from '#/helpers/parts';

import preview from '../../.storybook/preview';
import { broken, photo, tree } from './file-field-demo';

const meta = preview.meta({
  args: {
    className: 'max-w-md',
    description: 'Scans and photographs of the record.',
    label: 'Photos',
  },
  component: FileField,
  title: 'Inputs/File Field',
});

const uploaded = (name: string) => ({
  name,
  size: 482_000,
  type: 'application/pdf',
});

export const Default = meta.story({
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
});

// A touch screen shows only the button.
export const TouchOnly = meta.story({
  play: async () => {
    const zone = part('file-field-drop-zone');
    const coarse = '(pointer: coarse)';
    await expect(valueUnderMedia(zone, coarse, 'padding')).toBe('0px');
    const hint = zone.lastElementChild;
    if (!hint) throw new Error('No hint');
    await expect(valueUnderMedia(hint, coarse, 'display')).toBe('none');
  },
});

// A photo previews; one the browser can't draw, and any other file, has an
// icon.
export const WithFiles = meta.story({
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
});

export const LongName = meta.story({
  args: {
    className: 'max-w-64',
    defaultValue: [new File(['x'], `${'bell_family_'.repeat(8)}1910.ged`)],
  },
  play: async ({ canvas }) => {
    const row = canvas.getByRole('listitem');
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    // The whole name shows.
    const title = part('item-title', row);
    await expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight);
  },
});

export const Required = meta.story({
  args: { isRequired: true },
  play: ({ canvas }) =>
    expect(
      canvas.getByRole('button', { name: 'Photos Choose file' }),
    ).toHaveAccessibleDescription(
      'Scans and photographs of the record. Required',
    ),
});

export const Invalid = meta.story({
  args: { errorMessage: 'Add at least one photo.', isInvalid: true },
  play: ({ canvas }) =>
    expect(
      canvas.getByRole('button', { name: 'Photos Choose file' }),
    ).toHaveAccessibleDescription(
      'Scans and photographs of the record. Add at least one photo.',
    ),
});

export const Disabled = meta.story({
  args: { defaultValue: [photo], isDisabled: true, name: 'photos' },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button'))
      await expect(button).toBeDisabled();
  },
});

// The app's own row, for a file it's uploading.
export const Uploading = meta.story({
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
});

// A list of files already uploaded: each row opens its file, except over its
// children and the remove button.
export const Uploaded = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'courthouse-1910.pdf' });
    const box = canvas.getByRole('listitem').getBoundingClientRect();
    await expect(link).toHaveAttribute('href', '#courthouse');
    await expect(document.elementFromPoint(box.left + 4, box.bottom - 4)).toBe(
      link,
    );
    for (const control of [
      canvas.getByRole('button', { name: 'Remove courthouse-1910.pdf' }),
      canvas.getByRole('textbox', { name: 'Caption' }),
    ]) {
      const { height, left, top, width } = control.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      await expect(control.contains(hit)).toBe(true);
    }
  },
  render: () => (
    <FileList aria-label="Uploaded files" className="max-w-md">
      <FileItem
        file={uploaded('courthouse-1910.pdf')}
        href="#courthouse"
        onRemove={() => undefined}
      >
        <Input aria-label="Caption" />
      </FileItem>
    </FileList>
  ),
});

// Focus passes rows whose remove button is disabled or missing, and a list
// inside a row, which goes with it.
export const RemovingPastLocked = meta.story({
  play: async ({ canvas }) => {
    const remove = (name: string) =>
      canvas.getByRole('button', { name: `Remove ${name}` });
    remove('deed.pdf').focus();
    await userEvent.keyboard('{Enter}');
    await expect(remove('will.pdf')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(remove('deed.pdf')).toHaveFocus();
  },
  render: () => (
    <FileList aria-label="Uploaded files" className="max-w-md">
      <FileItem file={uploaded('deed.pdf')} onRemove={() => undefined} />
      <FileItem
        file={uploaded('census.pdf')}
        isDisabled
        onRemove={() => undefined}
      />
      <FileItem file={uploaded('map.pdf')} />
      <FileItem file={uploaded('will.pdf')} onRemove={() => undefined}>
        <FileList aria-label="Attached to will.pdf">
          <FileItem file={uploaded('codicil.pdf')} onRemove={() => undefined} />
        </FileList>
      </FileItem>
    </FileList>
  ),
});

export const RightToLeft = meta.story({
  args: { allowsMultiple: true, defaultValue: [tree] },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const row = canvas.getByRole('listitem').getBoundingClientRect();
    const remove = canvas
      .getByRole('button', { name: 'Remove bell-family.ged' })
      .getBoundingClientRect();
    await expect(remove.left - row.left).toBeLessThan(row.right - remove.right);
  },
});

// Forced colors drop the fill that marks a drop, so the border does.
export const DropTargetInForcedColors = meta.story({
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
});
