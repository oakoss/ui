import { Dialog, DialogTitle } from '@oakoss/ui/components/ui/overlays/dialog';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';
import { closed, dialogParts, visible } from './dialog-demo';
import { settled } from './overlay-test';
import {
  PopoverDemo,
  type PopoverDemoProps,
  settledPopover,
} from './popover-demo';

const meta = preview
  .type<{ args: PopoverDemoProps }>()
  .meta({
    args: { defaultOpen: true },
    render: (args) => <PopoverDemo {...args} />,
    title: 'Overlays/Popover',
  });

// The title names the popover's dialog, and like Dialog the description isn't
// linked, so a long popover isn't read in full on open. The panel sits 8px
// below the trigger on the popover layer.
export const Default = meta.story({
  play: async () => {
    const { box, dialog, panel, trigger } = await settledPopover();
    await expect(dialog).not.toHaveAttribute('aria-describedby');
    await expect(screen.getByText('Set the layer’s size.')).toBeVisible();
    await expect(dialog).toHaveAttribute('data-slot', 'popover');
    await expect(panel).toHaveAttribute('data-placement', 'bottom');
    await expect(Math.round(box.top - trigger.bottom)).toBe(8);
    await expect(getComputedStyle(panel).zIndex).toBe('1400');
    await expect(box.width).toBe(288);
  },
});

export const EscapeRestoresFocus = meta.story({
  args: { defaultOpen: false },
  play: async () => {
    const trigger = screen.getByRole('button', { name: 'Open settings' });
    await userEvent.click(trigger);
    await settledPopover();
    await userEvent.keyboard('{Escape}');
    await closed();
    await waitFor(async () => {
      await expect(trigger).toHaveFocus();
    });
  },
});

export const OutsideClickDismisses = meta.story({
  play: async () => {
    await settledPopover();
    await userEvent.click(document.body, { skipHover: true });
    await closed();
  },
});

// A consumer's z-index class wins over the layer token.
export const ZIndexOverride = meta.story({
  args: { className: 'z-(--z-toast)' },
  play: async () => {
    const { panel } = await settledPopover();
    await expect(getComputedStyle(panel).zIndex).toBe('1350');
  },
});

// A consumer's inline z-index still wins over the class.
export const StyleZIndex = meta.story({
  args: { style: { zIndex: 1350 } },
  play: async () => {
    const { panel } = await settledPopover();
    await expect(getComputedStyle(panel).zIndex).toBe('1350');
  },
});

// A consumer's offset wins over the arrow's.
export const Offset = meta.story({
  args: { offset: 20, showArrow: true },
  play: async () => {
    const { box, trigger } = await settledPopover();
    await expect(Math.round(box.top - trigger.bottom)).toBe(20);
  },
});

// Opened from an open Dialog, the popover stacks above it and stays reachable
// while React Aria hides the dialog behind it. The click waits for the dialog
// to settle, since the popover places itself against the trigger once.
export const InsideDialog = meta.story({
  play: async () => {
    await settled(
      dialogParts(await screen.findByRole('dialog', { name: 'Layers' }))
        .content,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Open settings' }),
    );
    const { box, dialog, panel, trigger } = await settledPopover();
    // The open trigger keeps its full size, so the panel lands on a whole pixel.
    await expect(trigger.height).toBe(36);
    await expect(box.top - trigger.bottom).toBe(8);
    await expect(panel.closest('[inert], [aria-hidden=true]')).toBeNull();
    await expect(getComputedStyle(panel).zIndex).toBe('1400');
    await expect(
      screen.getByText('Layers').closest('[inert], [aria-hidden=true]'),
    ).not.toBeNull();
    await waitFor(async () => {
      await expect(dialog.contains(document.activeElement)).toBe(true);
    });
  },
  render: (args) => (
    <Dialog defaultOpen showCloseButton={false}>
      <DialogTitle>Layers</DialogTitle>
      <PopoverDemo {...args} defaultOpen={false} />
    </Dialog>
  ),
});

// A held press shrinks the trigger; on release it snaps back before React Aria
// places the panel from its box.
export const OpensFromAHeldPress = meta.story({
  args: { defaultOpen: false },
  play: async () => {
    const target = screen.getByRole('button', { name: 'Open settings' });
    const user = userEvent.setup();
    await user.pointer({ keys: '[MouseLeft>]', target });
    await Promise.all(target.getAnimations().map((a) => a.finished));
    await expect(getComputedStyle(target).scale).toBe('0.97');
    await user.pointer({ keys: '[/MouseLeft]', target });
    const { box, trigger } = await settledPopover();
    await expect(box.top - trigger.bottom).toBe(8);
  },
});

export const LabelWithoutTitle = meta.story({
  args: { 'aria-label': 'Layer size' },
  play: async () => {
    await visible(await screen.findByRole('dialog', { name: 'Layer size' }));
  },
});

// `aria-describedby` reaches the dialog, so a popover can opt in to being
// described.
export const DescribedBy = meta.story({
  args: {
    'aria-describedby': 'layer-size-description',
    descriptionId: 'layer-size-description',
  },
  play: async () => {
    const { dialog } = await settledPopover();
    await expect(dialog).toHaveAccessibleDescription('Set the layer’s size.');
  },
});
