import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Dialog,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import { announce } from '@oakoss/ui/lib/announce';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { part } from '#/helpers/parts';

const meta = {
  beforeEach: () => clearAnnouncer,
  title: 'Foundations/Announce',
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// The region is on the page well before its first message, or Safari skips it,
// and a repeated message gets a node of its own, or it isn't read again.
export const Priorities: Story = {
  play: async () => {
    const start = performance.now();
    announce('Saved');
    await expect(part('announcer-normal')).toBeEmptyDOMElement();
    await expect(part('announcer-normal')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    announce('Saved');
    announce('Connection lost', { priority: 'high' });
    announce(' ');
    await waitFor(() => expect(announced()).toEqual(['Saved', 'Saved']));
    await expect(performance.now() - start).toBeGreaterThan(95);
    await waitFor(() => expect(announced('high')).toEqual(['Connection lost']));
    await expect(part('announcer-high')).toHaveAttribute(
      'aria-live',
      'assertive',
    );
  },
  render: () => <p>Messages for screen readers</p>,
};

// React Aria makes everything outside an open dialog inert. It has to skip the
// regions, whether they came before the dialog or while it's open.
export const BehindDialog: Story = {
  play: async ({ canvas }) => {
    announce('Before');
    await userEvent.click(canvas.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');
    announce('During', { priority: 'high' });
    await wait(300);
    await expect(part('storybook-page').closest('[inert]')).not.toBeNull();
    for (const slot of ['announcer-normal', 'announcer-high']) {
      const region = part(slot);
      await expect(region.closest('[inert], [aria-hidden=true]')).toBeNull();
      await expect(region).not.toBeEmptyDOMElement();
    }
  },
  render: () => (
    <div data-slot="storybook-page">
      <DialogTrigger>
        <Button>Open</Button>
        <Dialog>
          <DialogTitle>Cite this record</DialogTitle>
          <DialogTrigger>
            <Button>More</Button>
            <Dialog>
              <DialogTitle>Citation styles</DialogTitle>
            </Dialog>
          </DialogTrigger>
        </Dialog>
      </DialogTrigger>
    </div>
  ),
};

// With the region first added inside an inner dialog, the outer one takes over
// again without knowing it, and hides what it doesn't.
export const AfterInnerDialog: Story = {
  ...BehindDialog,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open' }));
    await userEvent.click(await screen.findByRole('button', { name: 'More' }));
    const inner = await screen.findByRole('dialog', {
      name: 'Citation styles',
    });
    announce('Inner');
    await waitFor(() => expect(announced()).toEqual(['Inner']));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(inner).not.toBeInTheDocument());
    announce('Outer');
    await waitFor(() => expect(announced()).toEqual(['Inner', 'Outer']));
    await wait(100);
    await expect(
      part('announcer-normal').querySelector('[inert], [aria-hidden=true]'),
    ).toBeNull();
  },
};
