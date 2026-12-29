import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import { useState } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  closed,
  Demo,
  type DemoProps,
  dialogParts,
  openDialog,
  stayedOpen,
  visible,
} from './dialog-demo';
import { settled } from './overlay-test';

const meta = preview
  .type<{ args: DemoProps }>()
  .meta({ render: (args) => <Demo {...args} />, title: 'Overlays/Dialog' });

// React Aria links the description only for alert dialogs (see AlertRole), so
// a long dialog isn't read out in full on open.
export const Default = meta.story({
  play: async () => {
    const dialog = await openDialog();
    await expect(
      screen.getByRole('heading', { level: 2, name: 'Edit profile' }),
    ).toHaveAttribute('data-slot', 'dialog-title');
    await expect(dialog).not.toHaveAttribute('aria-describedby');
    await expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute(
      'data-slot',
      'dialog-close',
    );
  },
});

export const EscapeClosesAndRestoresFocus = meta.story({
  play: async () => {
    await openDialog();
    await userEvent.keyboard('{Escape}');
    await closed();
    await waitFor(async () => {
      await expect(
        screen.getByRole('button', { name: 'Open editor' }),
      ).toHaveFocus();
    });
  },
});

export const FocusContained = meta.story({
  play: async ({ canvasElement }) => {
    const dialog = await openDialog();
    await waitFor(async () => {
      await expect(dialog.contains(document.activeElement)).toBe(true);
    });
    for (const key of ['{Tab}', '{Tab}', '{Tab}', '{Shift>}{Tab}{/Shift}']) {
      await userEvent.keyboard(key);
      await expect(dialog.contains(document.activeElement)).toBe(true);
    }
    // React Aria hides everything outside the dialog from screen readers, with
    // inert or aria-hidden.
    await expect(
      canvasElement.closest('[inert], [aria-hidden=true]'),
    ).not.toBeNull();
  },
});

export const CloseButtons = meta.story({
  play: async () => {
    await openDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await closed();
    await openDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await closed();
  },
});

export const OutsideClickDismisses = meta.story({
  play: async () => {
    const { overlay } = dialogParts(await openDialog());
    await userEvent.click(overlay, { skipHover: true });
    await closed();
  },
});

export const NotDismissable = meta.story({
  args: { isDismissable: false },
  play: async () => {
    const { overlay } = dialogParts(await openDialog());
    await userEvent.click(overlay, { skipHover: true });
    await stayedOpen(overlay);
    await userEvent.keyboard('{Escape}');
    await closed();
  },
});

export const CloseLabel = meta.story({
  args: { closeLabel: 'Fermer' },
  play: async () => {
    await openDialog();
    await visible(screen.getByRole('button', { name: 'Fermer' }));
  },
});

export const WithoutCloseButton = meta.story({
  args: { showCloseButton: false },
  play: async () => {
    await openDialog();
    await expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  },
});

export const FooterCloseButton = meta.story({
  parameters: { docsFrame: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await expect(
      dialog.querySelectorAll('[data-slot=dialog-close]'),
    ).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await closed();
  },
  render: () => (
    <DialogTrigger defaultOpen>
      <Button variant="outline">Open editor</Button>
      <Dialog>
        <DialogHeader>
          <DialogTitle>Saved</DialogTitle>
        </DialogHeader>
        <DialogFooter closeLabel="Done" showCloseButton />
      </Dialog>
    </DialogTrigger>
  ),
});

// On a phone the buttons fill the footer, side by side while they fit and
// stacked when they don't, always in the order focus reaches them. A label too
// long for the footer wraps inside its button.
export const FooterOnPhone = meta.story({
  globals: phoneViewport,
  parameters: { docsFrame: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await settled(dialogParts(dialog).content);
    const footer = dialog.querySelector('[data-slot=dialog-footer]');
    if (!footer) throw new Error('No footer');
    const boxes = () =>
      [...footer.children].map((child) => child.getBoundingClientRect());
    const { left, right } = footer.getBoundingClientRect();
    const [cancel, save] = boxes();
    await expect(cancel?.left).toBeCloseTo(left, 0);
    await expect(save?.right).toBeCloseTo(right, 0);
    await expect(save?.top).toBe(cancel?.top);
    screen.getByText('Cancel').textContent = 'Discard everything';
    screen.getByText('Save').textContent =
      'Save these changes and close the editor';
    const [first, second] = boxes();
    await expect(second?.top).toBeGreaterThan(first?.bottom ?? 0);
    await expect(first?.width).toBeCloseTo(right - left, 0);
    const label = screen.getByText('Discard everything');
    label.textContent =
      'Discard everything that changed since this page was last saved by you';
    const [longest] = boxes();
    await expect(longest?.left).toBeCloseTo(left, 0);
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    await expect(longest?.height).toBeGreaterThan(first?.height ?? 0);
  },
  render: () => <Demo defaultOpen />,
});

export const AlertRole = meta.story({
  args: { role: 'alertdialog' },
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Open editor' }));
    await expect(
      await screen.findByRole('alertdialog', { name: 'Edit profile' }),
    ).toHaveAccessibleDescription('Changes save when you press Save.');
  },
});

// Controlled through isOpen and onOpenChange, without a trigger to fall back
// on for a name.
export const Controlled = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open' }));
    await visible(await screen.findByRole('dialog', { name: 'Controlled' }));
    await userEvent.keyboard('{Escape}');
    await closed();
    await expect(canvas.getByText('Closed')).toBeVisible();
  },
  render: function Render() {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setIsOpen(true)}>Open</Button>
        <p>{isOpen ? 'Open' : 'Closed'}</p>
        <Dialog isOpen={isOpen} onOpenChange={setIsOpen}>
          <DialogTitle>Controlled</DialogTitle>
        </Dialog>
      </>
    );
  },
});

// A dialog with no title takes its name from aria-label, on the dialog element
// rather than the overlay.
export const LabelWithoutTitle = meta.story({
  parameters: { docsFrame: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    await expect(dialog).toHaveAttribute('data-slot', 'dialog');
  },
  render: () => (
    <Dialog aria-label="Settings" defaultOpen>
      <p>Choose your preferences.</p>
    </Dialog>
  ),
});

// Ids from elements outside the dialog name and describe it.
export const LabelledByAndDescribedBy = meta.story({
  parameters: { docsFrame: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await expect(dialog).toHaveAccessibleName('Account');
    await expect(dialog).toHaveAccessibleDescription('Manage sign-in.');
  },
  render: () => (
    <>
      <p id="account-name">Account</p>
      <p id="account-description">Manage sign-in.</p>
      <Dialog
        aria-describedby="account-description"
        aria-labelledby="account-name"
        defaultOpen
      >
        <p>Sign-in options.</p>
      </Dialog>
    </>
  ),
});
