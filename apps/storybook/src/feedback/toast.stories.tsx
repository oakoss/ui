import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { part } from '#/helpers/parts';
import { finished, settled } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';
import {
  Demo,
  demoStore,
  findToast,
  gone,
  liveRegion,
  messages,
  resetDemoStore,
} from './toast-demo';

const meta = preview.meta({
  beforeEach: resetDemoStore,
  component: Demo,
  title: 'Feedback/Toast',
});

const forever = { duration: Infinity } as const;

// A non-modal alertdialog in a landmark named for its count, announced once
// through the polite live region rather than as an alert.
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(screen.queryByRole('region')).toBeNull();
    // The live regions wait, empty, before the first toast.
    const polite = liveRegion('polite');
    await expect(messages('polite')).toEqual([]);
    await expect(messages('assertive')).toEqual([]);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const toast = await findToast('Changes saved');
    await expect(toast).toHaveAccessibleDescription(
      'All files are up to date.',
    );
    await expect(screen.getByRole('region')).toHaveAccessibleName(
      '1 notification.',
    );
    await expect(within(toast).queryByRole('alert')).toBeNull();
    await expect(
      within(toast).getByRole('button', { name: 'Close' }),
    ).toHaveAttribute('data-slot', 'toast-close');
    await waitFor(async () => {
      await expect(messages('polite')).toEqual([
        'Changes saved. All files are up to date.',
      ]);
    });
    await expect(liveRegion('polite')).toBe(polite);
    await expect(messages('assertive')).toEqual([]);
  },
});

// With no description, nothing points at one.
export const TitleOnly = meta.story({
  play: async () => {
    demoStore.show('Draft kept', forever);
    const toast = await findToast('Draft kept');
    await expect(toast).not.toHaveAttribute('aria-describedby');
    await expect(toast).toHaveAccessibleDescription('');
  },
});

// Updating by id with the same text only restarts its timer, so it isn't
// announced again.
export const SameTextNotReannounced = meta.story({
  play: async () => {
    demoStore.show('Saved', { ...forever, id: 'save' });
    await findToast('Saved');
    await waitFor(async () => {
      await expect(messages('polite')).toEqual(['Saved.']);
    });
    demoStore.show('Saved', { ...forever, id: 'save' });
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    await expect(messages('polite')).toEqual(['Saved.']);
  },
});

// Each intent shows its icon, hidden from screen readers; only destructive
// interrupts, through the assertive region.
export const Intents = meta.story({
  play: async () => {
    demoStore.show('Draft kept', forever, 'neutral');
    demoStore.show('Sync scheduled', forever, 'info');
    demoStore.show('Profile updated', forever, 'success');
    await findToast('Profile updated');
    for (const name of ['Sync scheduled', 'Profile updated']) {
      const icon = part('toast-icon', await findToast(name));
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
    const neutral = await findToast('Draft kept');
    await expect(neutral.querySelector('[data-slot=toast-icon]')).toBeNull();
    demoStore.setLimit(5);
    demoStore.show('Storage almost full', forever, 'warning');
    demoStore.show('Upload failed', forever, 'destructive');
    await findToast('Upload failed');
    await waitFor(async () => {
      await expect(messages('assertive')).toEqual(['Upload failed.']);
    });
    await expect(messages('polite')).not.toContain('Upload failed.');
  },
});

// The close button closes it, the exit plays, and it leaves the page.
export const CloseButton = meta.story({
  play: async () => {
    const onClose = (reason: string) => {
      reasons.push(reason);
    };
    const reasons: string[] = [];
    demoStore.show('Changes saved', { ...forever, onClose });
    const toast = await findToast('Changes saved');
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    await gone('Changes saved');
    await expect(reasons).toEqual(['user']);
    await expect(screen.queryByRole('region')).toBeNull();
  },
});

// Escape closes the focused toast; focus moves to the one beside it.
export const EscapeCloses = meta.story({
  play: async () => {
    demoStore.show('First', forever);
    demoStore.show('Second', forever);
    const second = await findToast('Second');
    second.focus();
    await userEvent.keyboard('{Escape}');
    await gone('Second');
    await waitFor(async () => {
      await expect(await findToast('First')).toHaveFocus();
    });
  },
});

// Updating by id announces the new content again.
export const UpdateAnnounces = meta.story({
  play: async () => {
    demoStore.show('Saving', { id: 'save' }, 'loading');
    await findToast('Saving');
    demoStore.show('Saved', { ...forever, id: 'save' }, 'success');
    await findToast('Saved');
    await waitFor(async () => {
      await expect(messages('polite')).toEqual(['Saving.', 'Saved.']);
    });
    await expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
  },
});

// Past the limit the oldest closes.
export const Limit = meta.story({
  args: { limit: 1 },
  play: async () => {
    demoStore.show('One', forever);
    demoStore.show('Two', forever);
    await findToast('Two');
    await gone('One');
    await expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
  },
});

// A custom toast draws itself and is named and announced by its title.
export const Custom = meta.story({
  play: async () => {
    demoStore.show('Invite sent', {
      ...forever,
      custom: () => <p className="text-sm">Ana can now edit this file.</p>,
    });
    const toast = await findToast('Invite sent');
    await expect(toast).toHaveTextContent('Ana can now edit this file.');
    await expect(toast).not.toHaveAttribute('aria-describedby');
    await waitFor(async () => {
      await expect(messages('polite')).toEqual(['Invite sent.']);
    });
  },
});

// A custom toast without a string title, or with a blank one, is named and
// announced by its own text.
export const CustomWithoutTitle = meta.story({
  play: async () => {
    demoStore.show(null, {
      ...forever,
      custom: () => <p className="text-sm">Ana joined the file</p>,
    });
    demoStore.show(' ', {
      ...forever,
      custom: () => <p className="text-sm">Ben left the file</p>,
    });
    const joined = await findToast('Ana joined the file');
    await findToast('Ben left the file');
    await expect(joined).not.toHaveAttribute('aria-describedby');
    await waitFor(async () => {
      await expect(messages('polite')).toHaveLength(2);
    });
    await expect(messages('polite')).toEqual(
      expect.arrayContaining(['Ana joined the file.', 'Ben left the file.']),
    );
  },
});

// messages replaces React Aria's labels for the close button, the pending
// action and the region.
export const Messages = meta.story({
  args: {
    messages: {
      close: 'Dismiss',
      pending: 'Working',
      region: (count) => `Alerts (${String(count)})`,
    },
  },
  play: async () => {
    demoStore.show('Message archived', {
      action: { label: 'Undo', onPress: () => Promise.withResolvers().promise },
    });
    const toast = await findToast('Message archived');
    await expect(screen.getByRole('region')).toHaveAccessibleName('Alerts (1)');
    await expect(
      within(toast).getByRole('button', { name: 'Dismiss' }),
    ).toBeInTheDocument();
    await userEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      await expect(
        within(toast).getByRole('progressbar', { name: 'Working' }),
      ).toBeInTheDocument();
    });
  },
});

// icons replaces an intent's default icon, null hides it, and a toast's own
// icon still wins.
export const Icons = meta.story({
  args: {
    icons: { success: <span data-testid="custom-success" />, warning: null },
  },
  play: async () => {
    demoStore.show('Saved', forever, 'success');
    const own = <span data-testid="own" />;
    demoStore.show('Sent', { ...forever, icon: own }, 'success');
    demoStore.show('Low storage', forever, 'warning');
    const saved = await findToast('Saved');
    const sent = await findToast('Sent');
    const warning = await findToast('Low storage');
    await expect(
      within(saved).getByTestId('custom-success'),
    ).toBeInTheDocument();
    await expect(within(sent).getByTestId('own')).toBeInTheDocument();
    await expect(within(sent).queryByTestId('custom-success')).toBeNull();
    await expect(warning.querySelector('[data-slot=toast-icon]')).toBeNull();
  },
});

// A blank close message keeps React Aria's label, so the button stays named.
export const BlankCloseMessage = meta.story({
  args: { messages: { close: ' ' } },
  play: async () => {
    demoStore.show('Saved', forever);
    const toast = await findToast('Saved');
    await expect(
      within(toast).getByRole('button', { name: 'Close' }),
    ).toBeInTheDocument();
  },
});

// duration sets the default for toasts that don't set their own.
export const Duration = meta.story({
  args: { duration: 8000 },
  play: async () => {
    demoStore.show('Saved');
    await findToast('Saved');
    await expect(demoStore.visibleToasts[0]?.content.duration).toBe(8000);
  },
});

// bottom center sits centred on the bottom edge, newest nearest it.
export const BottomCenter = meta.story({
  args: { placement: 'bottom center' },
  play: async () => {
    demoStore.show('Older', forever);
    demoStore.show('Newer', forever);
    const older = await findToast('Older');
    const newer = await findToast('Newer');
    await settled(newer);
    const region = part('toast-viewport').getBoundingClientRect();
    await expect(region.bottom).toBe(innerHeight);
    await expect(
      Math.abs(region.left + region.width / 2 - innerWidth / 2),
    ).toBeLessThan(1);
    await expect(newer.getBoundingClientRect().top).toBeGreaterThan(
      older.getBoundingClientRect().top,
    );
  },
});

// top end stacks newest first from the top edge.
export const TopEnd = meta.story({
  args: { placement: 'top end' },
  play: async () => {
    demoStore.show('Older', forever);
    demoStore.show('Newer', forever);
    const older = await findToast('Older');
    const newer = await findToast('Newer');
    await settled(newer);
    const region = part('toast-viewport').getBoundingClientRect();
    await expect(region.top).toBe(0);
    await expect(region.right).toBe(document.documentElement.clientWidth);
    await expect(newer.getBoundingClientRect().top).toBeLessThan(
      older.getBoundingClientRect().top,
    );
  },
});

// The text sits as far from the toast's top as from its bottom, and the
// icon and close button center on the title's line.
async function centersOnTitle(name: string, slots: readonly string[]) {
  const { box, part } = await settledToast(name);
  const title = part('toast-title');
  await expect(box.bottom - title.bottom).toBeCloseTo(title.top - box.top, 0);
  for (const slot of slots) {
    await expect(middle(part(slot))).toBeCloseTo(middle(title), 0);
  }
}

function middle(box: DOMRect) {
  return box.top + box.height / 2;
}

async function settledToast(name: string) {
  const toast = await findToast(name);
  await finished(toast);
  const part = (slot: string) => {
    const element = toast.querySelector(`[data-slot=${CSS.escape(slot)}]`);
    if (!element) throw new Error(`No ${slot} in the toast`);
    return element.getBoundingClientRect();
  };
  return { box: toast.getBoundingClientRect(), part };
}

// A one-line toast keeps even padding: its close button doesn't make it
// taller than its text.
export const OneLine = meta.story({
  play: async () => {
    demoStore.show('Invite sent', { duration: Infinity }, 'success');
    await centersOnTitle('Invite sent', ['toast-icon', 'toast-close']);
  },
});

export const OneLineWithAction = meta.story({
  play: async () => {
    demoStore.show('Thread archived', {
      action: { label: 'Undo', onPress: () => undefined },
    });
    await centersOnTitle('Thread archived', ['toast-action', 'toast-close']);
  },
});

// The close button's X sits as far from the end edge as the icon does from
// the start, in either reading direction.
async function evenEdges() {
  demoStore.show('Invite sent', { duration: Infinity }, 'success');
  const toast = await findToast('Invite sent');
  await finished(toast);
  const box = toast.getBoundingClientRect();
  const icon = toast.querySelector('[data-slot=toast-icon]');
  const x = toast.querySelector(':scope [data-slot=toast-close] svg');
  if (!icon || !x) throw new Error('No icon or close glyph in the toast');
  const start = icon.getBoundingClientRect();
  const end = x.getBoundingClientRect();
  const isRtl = getComputedStyle(toast).direction === 'rtl';
  const [iconGap, xGap] = isRtl
    ? [box.right - start.right, end.left - box.left]
    : [start.left - box.left, box.right - end.right];
  await expect(xGap).toBeCloseTo(iconGap, 0);
}

export const EvenEdges = meta.story({ play: evenEdges });

export const EvenEdgesRightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: evenEdges,
});

// With a description, the icon and close button stay on the title's line.
export const WithDescription = meta.story({
  play: async () => {
    demoStore.show(
      'Upload failed',
      {
        description: 'Check your connection and try again.',
        duration: Infinity,
      },
      'destructive',
    );
    const { part } = await settledToast('Upload failed');
    const title = middle(part('toast-title'));
    await expect(middle(part('toast-icon'))).toBeCloseTo(title, 0);
    await expect(middle(part('toast-close'))).toBeCloseTo(title, 0);
  },
});
