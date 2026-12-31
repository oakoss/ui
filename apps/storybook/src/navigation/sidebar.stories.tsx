import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { valueUnderMedia } from '#/helpers/media';
import { hoverFresh, leave, slowTimeout, wait } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';
import {
  settle,
  sidebarContainer,
  SidebarDemo,
  type SidebarDemoProps,
  sidebarTrigger,
} from './sidebar-demo';

const meta = preview
  .type<{ args: SidebarDemoProps }>()
  .meta({
    parameters: { layout: 'fullscreen' },
    render: (args) => <SidebarDemo {...args} />,
    title: 'Navigation/Sidebar',
  });

// A named sidebar is a navigation landmark of lists; the trigger reports it
// open and names the panel it controls.
export const Default = meta.story({
  play: async () => {
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const trigger = sidebarTrigger();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(trigger).toHaveAttribute(
      'aria-controls',
      sidebarContainer().id,
    );
    await expect(sidebarContainer().getBoundingClientRect().width).toBe(256);
    await expect(nav.querySelectorAll(':scope ul > li').length).toBeGreaterThan(
      0,
    );
    await expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
});

// Hidden off-canvas, the links leave the tab order and the accessibility tree;
// focus inside moves to the trigger first.
export const CollapseOffcanvas = meta.story({
  play: async () => {
    const home = screen.getByRole('link', { name: 'Home' });
    home.focus();
    await userEvent.keyboard('{Control>}b{/Control}');
    const trigger = sidebarTrigger();
    await expect(trigger).toHaveFocus();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await settle();
    await expect(getComputedStyle(home).visibility).toBe('hidden');
    await expect(sidebarContainer().getBoundingClientRect().right).toBe(0);
    await userEvent.click(trigger);
    await settle();
    await expect(getComputedStyle(home).visibility).toBe('visible');
    await expect(sidebarContainer().getBoundingClientRect().left).toBe(0);
  },
});

// The rail stays at the page's edge while the sidebar is off-canvas, and
// opens it again.
export const Rail = meta.story({
  play: async () => {
    const rail = screen
      .getAllByRole('button', { name: 'Toggle sidebar' })
      .find((element) => element.dataset.slot === 'sidebar-rail');
    if (!rail) throw new Error('No rail');
    await expect(rail).toHaveAttribute('tabindex', '-1');
    await userEvent.click(rail);
    await settle();
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
    await expect(getComputedStyle(rail).visibility).toBe('visible');
    await expect(rail.getBoundingClientRect().right).toBeGreaterThan(0);
    await userEvent.click(rail);
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'true');
    await expect(rail).not.toHaveFocus();
  },
});

// The shortcut skips typing, where Cmd+B is bold, and other modifiers.
export const Shortcut = meta.story({
  play: async () => {
    const trigger = sidebarTrigger();
    await userEvent.click(screen.getByRole('textbox', { name: 'Notes' }));
    await userEvent.keyboard('{Control>}b{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    trigger.focus();
    await userEvent.keyboard('{Meta>}b{/Meta}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Control>}{Shift>}b{/Shift}{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Control>}b{/Control}');
    await waitFor(async () => {
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  },
});

export const ShortcutOff = meta.story({
  args: { keyboardShortcut: false },
  play: async () => {
    const trigger = sidebarTrigger();
    trigger.focus();
    await userEvent.keyboard('{Control>}b{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  },
});

export const CustomShortcut = meta.story({
  args: { keyboardShortcut: 'j' },
  play: async () => {
    const trigger = sidebarTrigger();
    trigger.focus();
    await userEvent.keyboard('{Control>}b{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Control>}j{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
});

// The trigger's tooltip shows the shortcut for the platform.
export const ShortcutInTooltip = meta.story({
  play: async () => {
    const trigger = sidebarTrigger();
    await hoverFresh(trigger);
    const tooltip = await screen.findByRole(
      'tooltip',
      {},
      { timeout: slowTimeout },
    );
    await expect(tooltip.querySelector('kbd')?.textContent).toMatch(
      /^(⌘|Ctrl\+)B$/u,
    );
    await leave(trigger, 'tooltip');
  },
});

// Alt or a held key doesn't toggle, and a blank shortcut turns it off.
export const ShortcutModifiers = meta.story({
  play: async () => {
    const trigger = sidebarTrigger();
    trigger.focus();
    await userEvent.keyboard('{Control>}{Alt>}b{/Alt}{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        ctrlKey: true,
        key: 'b',
        repeat: true,
      }),
    );
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  },
});

export const BlankShortcut = meta.story({
  args: { keyboardShortcut: ' ' },
  play: async () => {
    await userEvent.keyboard('{Control>} {/Control}');
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'true');
  },
});

// A rail's onPress runs before it toggles, as the trigger's does.
export const RailOnPress = meta.story({
  args: { onRailPress: fn<() => void>() },
  play: async ({ args }) => {
    const rail = screen
      .getAllByRole('button', { name: 'Toggle sidebar' })
      .find((element) => element.dataset.slot === 'sidebar-rail');
    if (!rail) throw new Error('No rail');
    await userEvent.click(rail);
    await expect(args.onRailPress).toHaveBeenCalledTimes(1);
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
  },
});

// Groups open for the current page in browsers without Set's newer methods,
// such as Safari 16.
export const WithoutSetMethods = meta.story({
  args: { start: '/projects/2' },
  beforeEach: () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      Set.prototype,
      'isSubsetOf',
    );
    Reflect.deleteProperty(Set.prototype, 'isSubsetOf');
    return () => {
      if (descriptor) {
        // oxlint-disable-next-line no-extend-native -- puts back the built-in this story removed
        Object.defineProperty(Set.prototype, 'isSubsetOf', descriptor);
      }
    };
  },
  play: async () => {
    await expect(
      screen.getByRole('button', { name: 'Projects' }),
    ).toHaveAttribute('aria-expanded', 'true');
  },
});

// A sidebar that can't collapse ignores the shortcut.
export const NotCollapsible = meta.story({
  args: { collapsible: 'none' },
  play: async () => {
    const trigger = sidebarTrigger();
    trigger.focus();
    await userEvent.keyboard('{Control>}b{/Control}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  },
});

// Collapsed to icons, items keep their names in tooltips, a collapsed group
// still shows its items, and labels leave the tab order.
export const IconMode = meta.story({
  args: { collapsible: 'icon' },
  play: async () => {
    const home = screen.getByRole('link', { name: 'Home' });
    await hoverFresh(home);
    await wait(600);
    await expect(screen.queryByRole('tooltip')).toBeNull();
    await userEvent.unhover(home);
    await userEvent.click(sidebarTrigger());
    await settle();
    await expect(sidebarContainer().getBoundingClientRect().width).toBe(48);
    await expect(screen.queryByRole('button', { name: 'Projects' })).toBeNull();
    await expect(screen.getByRole('link', { name: 'Project 2' })).toBeVisible();
    await expect(screen.queryByRole('link', { name: 'Tasks' })).toBeNull();
    await expect(home.getBoundingClientRect().width).toBe(32);
    await hoverFresh(home);
    await expect(
      await screen.findByRole('tooltip', {}, { timeout: slowTimeout }),
    ).toHaveTextContent('Home');
    await leave(home, 'tooltip');
  },
});

export const IconCollapsed = meta.story({
  args: { collapsible: 'icon', defaultOpen: false },
  play: async () => {
    await expect(sidebarContainer().getBoundingClientRect().width).toBe(48);
    await expect(screen.getByRole('link', { name: 'Project 2' })).toBeVisible();
  },
});

// A link marked current, by the prop or by a router setting aria-current, is
// highlighted; navigating moves the mark.
export const Current = meta.story({
  play: async () => {
    const home = screen.getByRole('link', { name: 'Home' });
    const inbox = screen.getByRole('link', { name: 'Inbox' });
    const rest = getComputedStyle(inbox).backgroundColor;
    await expect(getComputedStyle(home).backgroundColor).not.toBe(rest);
    await userEvent.click(inbox);
    await expect(inbox).toHaveAttribute('aria-current', 'page');
    await expect(home).not.toHaveAttribute('aria-current');
    await expect(getComputedStyle(home).backgroundColor).toBe(rest);
  },
});

// A collapsible group holding the current page starts open, without
// animating; one the router marks later opens then.
export const GroupOpensOnCurrent = meta.story({
  args: { start: '/projects/2' },
  play: async () => {
    const label = screen.getByRole('button', { name: 'Projects' });
    await expect(label).toHaveAttribute('aria-expanded', 'true');
    const panel = document.querySelector('[data-slot=collapsible-content]');
    if (!panel) throw new Error('No group panel');
    await expect(panel.getAnimations()).toEqual([]);
    await userEvent.click(label);
    await expect(label).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(screen.getByRole('link', { name: 'Home' }));
    await userEvent.click(screen.getByRole('link', { name: 'Open project 2' }));
    await waitFor(async () => {
      await expect(label).toHaveAttribute('aria-expanded', 'true');
    });
  },
});

export const GroupClosedWithoutCurrent = meta.story({
  play: async () => {
    await expect(
      screen.getByRole('button', { name: 'Projects' }),
    ).toHaveAttribute('aria-expanded', 'false');
  },
});

// A group told to start closed stays closed though it holds the current page.
export const DefaultExpandedWins = meta.story({
  args: { projectsExpanded: false, start: '/projects/2' },
  play: async () => {
    await expect(
      screen.getByRole('button', { name: 'Projects' }),
    ).toHaveAttribute('aria-expanded', 'false');
  },
});

// The content scrolls the current page into view when it mounts.
export const CurrentScrolledIntoView = meta.story({
  args: { projects: 40, start: '/projects/40' },
  play: async () => {
    const content = document.querySelector('[data-slot=sidebar-content]');
    if (!content) throw new Error('No content');
    const item = screen.getByRole('link', { name: 'Project 40' });
    await waitFor(async () => {
      await expect(content.scrollTop).toBeGreaterThan(0);
    });
    const box = content.getBoundingClientRect();
    const target = item.getBoundingClientRect();
    await expect(target.top).toBeGreaterThanOrEqual(box.top);
    await expect(target.bottom).toBeLessThanOrEqual(box.bottom);
    await expect(content).toHaveAttribute('tabindex', '0');
  },
});

// Once the user presses in the sidebar, a current page that shows up later
// doesn't scroll it.
export const RevealStopsOnInteraction = meta.story({
  args: { projects: 40, projectsExpanded: false, start: '/projects/40' },
  play: async () => {
    const content = document.querySelector('[data-slot=sidebar-content]');
    if (!content) throw new Error('No content');
    const label = screen.getByRole('button', { name: 'Projects' });
    await userEvent.click(label);
    await settle();
    await expect(label).toHaveAttribute('aria-expanded', 'true');
    await expect(content.scrollTop).toBe(0);
  },
});

const cookie = 'sidebar_story';

function Remountable(args: SidebarDemoProps) {
  const [key, setKey] = useState(0);
  return (
    <>
      <Button onPress={() => setKey(key + 1)} variant="outline">
        Remount
      </Button>
      <SidebarDemo key={key} {...args} />
    </>
  );
}

// An uncontrolled sidebar keeps its state in a cookie and opens that way
// again.
export const Persisted = meta.story({
  args: { persistKey: cookie },
  beforeEach: async () => {
    await cookieStore.delete(cookie);
    return () => cookieStore.delete(cookie);
  },
  play: async () => {
    await userEvent.click(sidebarTrigger());
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(async () => {
      const stored = await cookieStore.get(cookie);
      await expect(stored?.value).toBe('false');
    });
    await userEvent.click(screen.getByRole('button', { name: 'Remount' }));
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
  },
  render: (args) => <Remountable {...args} />,
});

// A write that lands while the sidebar renders doesn't make React warn that the
// cookie changed under it; the preview fails a story that logs an error.
export const CookieChangesInRender = meta.story({
  args: { persistKey: cookie },
  beforeEach: () => {
    let isOpen = false;
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get() {
        isOpen = !isOpen;
        return `${cookie}=${String(isOpen)}`;
      },
    });
    return () => {
      Reflect.deleteProperty(document, 'cookie');
    };
  },
  play: async () => {
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'true');
  },
});

// A controlled sidebar reports changes and stores nothing.
export const Controlled = meta.story({
  args: {
    isOpen: true,
    onOpenChange: fn<(isOpen: boolean) => void>(),
    persistKey: cookie,
  },
  beforeEach: async () => {
    await cookieStore.delete(cookie);
  },
  parameters: { docsFrame: false },
  play: async ({ args }) => {
    await userEvent.click(sidebarTrigger());
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'true');
    await expect(await cookieStore.get(cookie)).toBeNull();
  },
});

// persistKey={false} stores nothing.
export const NoPersistence = meta.story({
  beforeEach: async () => {
    await cookieStore.delete('sidebar_state');
  },
  play: async () => {
    await userEvent.click(sidebarTrigger());
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
    await expect(await cookieStore.get('sidebar_state')).toBeNull();
  },
});

// A page that can't read cookies, such as a sandboxed iframe, starts the
// sidebar from defaultOpen instead of failing to render.
export const BlockedCookies = meta.story({
  args: { defaultOpen: false, persistKey: 'sidebar_blocked' },
  beforeEach: () => {
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
    return () => {
      Reflect.deleteProperty(document, 'cookie');
    };
  },
  play: async () => {
    await expect(sidebarTrigger()).toHaveAttribute('aria-expanded', 'false');
  },
});

// A hover-only action shows while its item has focus, and always on touch.
export const ActionOnHover = meta.story({
  play: async () => {
    const action = screen.getByRole('button', { name: 'More settings' });
    await expect(getComputedStyle(action).opacity).toBe('0');
    await expect(valueUnderMedia(action, '(pointer: coarse)', 'opacity')).toBe(
      '1',
    );
    action.focus();
    await settle();
    await expect(getComputedStyle(action).opacity).toBe('1');
  },
});
