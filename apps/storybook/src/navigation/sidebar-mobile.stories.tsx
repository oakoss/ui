import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { useState } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { atViewportWidth, phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import { closed } from '../overlays/dialog-demo';
import { settled } from '../overlays/overlay-test';
import {
  SidebarDemo,
  type SidebarDemoProps,
  sidebarTrigger,
} from './sidebar-demo';

const meta = preview
  .type<{ args: SidebarDemoProps }>()
  .meta({
    parameters: { layout: 'fullscreen' },
    render: (args) => <SidebarDemo {...args} />,
    title: 'Navigation/Sidebar/Mobile',
  });

function Deferred(args: SidebarDemoProps) {
  const [isShown, setIsShown] = useState(false);
  return isShown ? (
    <SidebarDemo {...args} />
  ) : (
    <Button onPress={() => setIsShown(true)}>Show sidebar</Button>
  );
}

function hasContainer() {
  return document.querySelector('[data-slot=sidebar-container]') !== null;
}

// The media query reports the new width a render after the resize.
async function phoneLayout() {
  await waitFor(async () => {
    await expect(hasContainer()).toBe(false);
  });
}

// Below Tailwind's `md`, the sidebar is a sheet named like the nav. A link
// closes it as it navigates, and focus goes back to the trigger.
export const Sheet = meta.story({
  play: async () => {
    await atViewportWidth(375, async () => {
      await waitFor(async () => {
        await expect(hasContainer()).toBe(false);
      });
      const trigger = sidebarTrigger();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await expect(trigger).not.toHaveAttribute('aria-controls');
      await userEvent.click(trigger);
      const dialog = await screen.findByRole('dialog', { name: 'Main' });
      await settled(dialog);
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      const nav = within(dialog).getByRole('navigation', { name: 'Main' });
      await expect(nav).toBeVisible();
      await expect(nav.getBoundingClientRect().width).toBe(288);
      await expect(
        within(dialog).queryByRole('button', { name: 'Toggle sidebar' }),
      ).toBeNull();
      await userEvent.click(
        within(dialog).getByRole('link', { name: 'Inbox' }),
      );
      await closed();
      await waitFor(async () => {
        await expect(trigger).toHaveFocus();
      });
      await expect(screen.getByText('/inbox')).toBeVisible();
    });
  },
});

// An unnamed sidebar's sheet takes mobileLabel, or Sidebar when it's blank,
// and mobileDescription describes it.
export const UnnamedSheet = meta.story({
  args: {
    'aria-label': '',
    mobileDescription: 'Pages in this workspace',
    mobileLabel: ' ',
  },
  play: async () => {
    await atViewportWidth(375, async () => {
      await phoneLayout();
      await userEvent.click(sidebarTrigger());
      const dialog = await screen.findByRole('dialog', { name: 'Sidebar' });
      await expect(dialog).toHaveAccessibleDescription(
        'Pages in this workspace',
      );
    });
  },
});

export const MobileLabel = meta.story({
  args: { 'aria-label': '', mobileLabel: 'Menu' },
  play: async () => {
    await atViewportWidth(375, async () => {
      await phoneLayout();
      await userEvent.click(sidebarTrigger());
      await screen.findByRole('dialog', { name: 'Menu' });
    });
  },
});

// The phone layout, open and closed, for the Visual run.
export const PhoneOpen = meta.story({
  args: { isMobileOpen: true },
  globals: phoneViewport,
  play: async () => {
    await phoneLayout();
    await settled(await screen.findByRole('dialog', { name: 'Main' }));
  },
});

export const PhoneClosed = meta.story({
  globals: phoneViewport,
  play: async () => {
    await phoneLayout();
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
    await expect(screen.queryByRole('dialog')).toBeNull();
  },
});

// The shortcut opens and closes the sheet; Escape closes it too.
export const SheetShortcut = meta.story({
  play: async () => {
    await atViewportWidth(375, async () => {
      await waitFor(async () => {
        await expect(hasContainer()).toBe(false);
      });
      const trigger = sidebarTrigger();
      trigger.focus();
      await userEvent.keyboard('{Control>}b{/Control}');
      await screen.findByRole('dialog', { name: 'Main' });
      await userEvent.keyboard('{Escape}');
      await closed();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await waitFor(async () => {
        await expect(trigger).toHaveFocus();
      });
      trigger.blur();
    });
  },
});

// A sidebar that first renders on a phone never mounts the desktop panel.
export const FirstRenderOnPhone = meta.story({
  play: async () => {
    await atViewportWidth(375, async () => {
      let isDesktopSeen = false;
      const observer = new MutationObserver(() => {
        isDesktopSeen ||= hasContainer();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      await userEvent.click(
        screen.getByRole('button', { name: 'Show sidebar' }),
      );
      await expect(sidebarTrigger()).toBeVisible();
      observer.disconnect();
      await expect(isDesktopSeen).toBe(false);
    });
  },
  render: (args) => <Deferred {...args} />,
});

// The phone layout and the panel's CSS switch at the same width.
export const Breakpoint = meta.story({
  play: async () => {
    await atViewportWidth(767, async () => {
      await waitFor(async () => {
        await expect(hasContainer()).toBe(false);
      });
    });
    await atViewportWidth(768, async () => {
      await waitFor(async () => {
        await expect(hasContainer()).toBe(true);
      });
      const root = document.querySelector('[data-slot=sidebar]');
      if (!root) throw new Error('No sidebar');
      await expect(getComputedStyle(root).display).toBe('block');
    });
  },
});
