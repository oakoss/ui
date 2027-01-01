import * as Icon from '@oakoss/ui/components/icons';
import {
  Sidebar,
  SidebarInput,
  SidebarInset,
  SidebarProvider,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar';
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar-menu';
import { Card, CardContent } from '@oakoss/ui/components/ui/surfaces/card';
import { type CSSProperties, useState } from 'react';
import { RouterProvider } from 'react-aria-components';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { tokenColor } from '#/helpers/color';
import { setState } from '#/helpers/state';

import preview from '../../.storybook/preview';

const meta = preview.meta({
  component: SettingsMenu,
  title: 'Navigation/Sidebar/Menu on a page',
});

type Colors = CSSProperties & Record<`--${string}`, string>;

// A theme may paint its sidebar unlike its page; this one turns it around.
const invertedSidebar: Colors = {
  '--sidebar': 'var(--foreground)',
  '--sidebar-accent': 'var(--primary)',
  '--sidebar-accent-foreground': 'var(--primary-foreground)',
  '--sidebar-border': 'var(--muted-foreground)',
  '--sidebar-foreground': 'var(--background)',
};

const recoloredGroup: Colors = { '--sidebar-accent': 'var(--info-subtle)' };
const recoloredPage: Colors = { '--accent': 'var(--info-subtle)' };

type LinkTo = (href: string) => { href: string; isCurrent: boolean };

function AccountGroup({ link }: { link: LinkTo }) {
  return (
    <SidebarGroup isCollapsible>
      <SidebarGroupLabel>Account</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton {...link('/profile')}>
              <Icon.Circle />
              <span>Profile</span>
            </SidebarMenuButton>
            <SidebarMenuAction aria-label="More about the profile">
              <Icon.Ellipsis />
            </SidebarMenuAction>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton {...link('/security')}>
              <Icon.Circle />
              <span>Security</span>
            </SidebarMenuButton>
            <SidebarMenuSub>
              <SidebarMenuSubItem>
                <SidebarMenuSubButton {...link('/security/keys')}>
                  <span>Passkeys</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            </SidebarMenuSub>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function ArchiveGroup({ link }: { link: LinkTo }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Archive</SidebarGroupLabel>
      <SidebarGroupAction aria-label="Add a member">
        <Icon.Plus />
      </SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton variant="outline" {...link('/members')}>
              <span>Members</span>
            </SidebarMenuButton>
            <SidebarMenuBadge className="end-8">12</SidebarMenuBadge>
            <SidebarMenuAction aria-label="More about the members">
              <Icon.Ellipsis />
            </SidebarMenuAction>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function InBoth() {
  return (
    <div style={invertedSidebar}>
      <SidebarProvider persistKey={false}>
        <Sidebar aria-label="Main" collapsible="none">
          <SidebarInput aria-label="Search" defaultValue="Ada" />
          <SettingsMenu />
        </Sidebar>
        <SidebarInset>
          <nav aria-label="Settings" className="w-56">
            <SettingsMenu />
          </nav>
          <nav aria-label="Ungrouped" className="w-56">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isCurrent>Alone</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </nav>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

// The colors a menu paints: its current link's fill and text, a sub-link's
// text and the line beside it, and a group's action, which no menu holds.
function paints(root: HTMLElement) {
  const parts = within(root);
  const style = (name: string) =>
    getComputedStyle(parts.getByRole('link', { name }));
  const sub = root.querySelector('[data-slot=sidebar-menu-sub]') ?? root;
  const action = parts.getByRole('button', { name: 'Add a member' });
  return {
    action: getComputedStyle(action).color,
    fill: style('Profile').backgroundColor,
    line: getComputedStyle(sub).borderInlineStartColor,
    subText: style('Passkeys').color,
    text: style('Profile').color,
  };
}

function SettingsMenu() {
  const [path, setPath] = useState('/profile');
  const link: LinkTo = (href) => ({ href, isCurrent: path === href });
  return (
    <RouterProvider navigate={setPath}>
      <AccountGroup link={link} />
      <ArchiveGroup link={link} />
    </RouterProvider>
  );
}

// The tokens those parts should paint, by prefix.
function tokens(
  root: HTMLElement,
  text: '--foreground' | '--sidebar-foreground',
  prefix: '--' | '--sidebar-',
) {
  return {
    action: tokenColor(text, root),
    fill: tokenColor(`${prefix}accent`, root),
    line: tokenColor(`${prefix}border`, root),
    subText: tokenColor(text, root),
    text: tokenColor(`${prefix}accent-foreground`, root),
  };
}

// No sidebar or provider: the menu's parts stand on the page and in a card.
export const OnPage = meta.story({
  render: () => (
    <div className="grid w-140 grid-cols-2 gap-6">
      <nav aria-label="Settings">
        <SettingsMenu />
      </nav>
      <Card>
        <CardContent>
          <nav aria-label="Card settings">
            <SettingsMenu />
          </nav>
        </CardContent>
      </Card>
    </div>
  ),
  tags: ['dark'],
});

// Following a link and closing a group work without a provider.
export const WorksAlone = meta.story({
  play: async () => {
    const security = screen.getByRole('link', { name: 'Security' });
    await userEvent.click(security);
    await expect(security).toHaveAttribute('aria-current', 'page');
    const account = screen.getByRole('button', { name: 'Account' });
    await userEvent.click(account);
    await expect(account).toHaveAttribute('aria-expanded', 'false');
  },
});

// Under a provider, a menu takes the sidebar's colors inside the sidebar, one
// that never collapses included, and the page's beside it.
export const PageColors = meta.story({
  parameters: { layout: 'fullscreen' },
  play: async () => {
    const inside = screen.getByRole('navigation', { name: 'Main' });
    const beside = screen.getByRole('navigation', { name: 'Settings' });
    await expect(paints(inside)).toEqual(
      tokens(inside, '--sidebar-foreground', '--sidebar-'),
    );
    await expect(paints(beside)).toEqual(tokens(beside, '--foreground', '--'));
    await expect(paints(beside)).not.toEqual(paints(inside));
    const alone = screen.getByRole('button', { name: 'Alone' });
    await expect(getComputedStyle(alone).backgroundColor).toBe(
      tokenColor('--accent', beside),
    );
    // Its fill is the page's in either place, so what's on it is too, until a
    // hover or being current gives it the sidebar's.
    const outline = within(inside).getByRole('link', { name: 'Members' });
    const onOutline = () =>
      [
        outline,
        within(inside).getByText('12'),
        within(inside).getByRole('button', { name: 'More about the members' }),
      ].map((part) => getComputedStyle(part).color);
    const text = tokenColor('--foreground', inside);
    await expect(onOutline()).toEqual([text, text, text]);
    await setState(outline, 'hovered');
    const hovered = tokenColor('--sidebar-accent-foreground', inside);
    await waitFor(() =>
      expect(onOutline()).toEqual([hovered, hovered, hovered]),
    );
    await setState(outline, 'resting');
  },
  render: () => <InBoth />,
  tags: ['dark'],
});

// On a page, a color set on a group reaches the menu inside it.
export const Recolored = meta.story({
  play: async () => {
    const [profile, tags] = ['Profile', 'Tags'].map((name) =>
      getComputedStyle(screen.getByRole('button', { name })),
    );
    await expect(profile?.backgroundColor).toBe(tokenColor('--info-subtle'));
    await expect(tags?.backgroundColor).toBe(tokenColor('--info-subtle'));
  },
  render: () => (
    <nav aria-label="Settings" className="w-56">
      <SidebarGroup style={recoloredGroup}>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isCurrent>Profile</SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
      <div style={recoloredPage}>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isCurrent>Tags</SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </div>
    </nav>
  ),
});

// A sidebar that never collapses, nested in one folded to icons, folds with
// it: its group shows its links, since the label that opens it is hidden.
export const NestedInIcons = meta.story({
  parameters: { layout: 'fullscreen' },
  play: async () => {
    const link = screen.getByRole('link', { name: 'Letters' });
    await expect(link).toBeVisible();
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Letters',
    );
  },
  render: () => (
    <SidebarProvider defaultOpen={false} persistKey={false}>
      <Sidebar aria-label="Outer" collapsible="icon">
        <Sidebar aria-label="Inner" collapsible="none">
          <SidebarGroup isCollapsible>
            <SidebarGroupLabel>Archive</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton href="/letters" tooltip="Letters">
                    <Icon.Circle />
                    <span>Letters</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </Sidebar>
      </Sidebar>
    </SidebarProvider>
  ),
});

// High Contrast marks the current link as it does in a sidebar.
export const ForcedColors = meta.story({
  play: async () => {
    const profile = screen.getByRole('link', { name: 'Profile' });
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    await expect(getComputedStyle(profile).forcedColorAdjust).toBe('none');
  },
  tags: ['forced-colors'],
});
