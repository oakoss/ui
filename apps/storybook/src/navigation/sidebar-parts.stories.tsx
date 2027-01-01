import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Sidebar,
  SidebarProvider,
  SidebarTrigger,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar';
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar-menu';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { hoverFresh, leave, slowTimeout, wait } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';
import { settle } from './sidebar-demo';

const meta = preview.meta({
  parameters: { layout: 'fullscreen' },
  title: 'Navigation/Sidebar/Parts',
});

function ChangingGroup() {
  const [items, setItems] = useState(['Current', 'Other']);
  return (
    <RouterProvider navigate={() => undefined}>
      <SidebarProvider persistKey={false}>
        <Button onPress={() => setItems([...items, 'Added'])} variant="outline">
          Add item
        </Button>
        <Button onPress={() => setItems(items.toReversed())} variant="outline">
          Reorder
        </Button>
        <Sidebar aria-label="Main" collapsible="none">
          <SidebarGroup isCollapsible>
            <SidebarGroupLabel>Projects</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item}>
                    <SidebarMenuButton
                      href={`/${item}`}
                      isCurrent={item === 'Current'}
                    >
                      {item}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </Sidebar>
      </SidebarProvider>
    </RouterProvider>
  );
}

function Parts() {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <RouterProvider navigate={() => undefined}>
      <SidebarProvider persistKey={false}>
        <Button onPress={() => setIsLoaded(true)} variant="outline">
          Load projects
        </Button>
        <Sidebar aria-label="Main" collapsible="none">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton isCurrent>Overview</SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton>Reports</SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton aria-current="page" href="/routed">
                Routed
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <SidebarGroup isCollapsible>
            <SidebarGroupLabel>Loaded</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {isLoaded ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton href="/loaded" isCurrent>
                      Loaded project
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </Sidebar>
        <SidebarTrigger label=" " />
      </SidebarProvider>
    </RouterProvider>
  );
}

// A group the user closed stays closed when items are added or reordered
// around a link that stays current.
export const ClosedGroupStaysClosed = meta.story({
  play: async () => {
    const label = screen.getByRole('button', { name: 'Projects' });
    await expect(label).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(label);
    await expect(label).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reorder' }));
    await wait(100);
    await expect(label).toHaveAttribute('aria-expanded', 'false');
    // React Aria hides the closed panel once its transition ends.
    await settle();
    await waitFor(async () => {
      await expect(
        document.querySelector('[data-slot=collapsible-content]'),
      ).toHaveAttribute('hidden');
    });
  },
  render: () => <ChangingGroup />,
});

// A group that opens and has an action shows its chevron beside the action, and
// a long label stops short of both.
export const ActionBesideChevron = meta.story({
  play: async () => {
    const label = screen.getByRole('button', { name: /^Projects/u });
    const action = screen.getByRole('button', { name: 'New project' });
    const chevron = label.querySelector('svg');
    if (!chevron) throw new Error('No chevron');
    const edge = chevron.getBoundingClientRect();
    await expect(edge.right).toBeLessThan(action.getBoundingClientRect().left);
    await expect(edge.width).toBe(16);
    await expect(action.getBoundingClientRect().width).toBe(24);
  },
  render: () => (
    <SidebarProvider persistKey={false}>
      <Sidebar aria-label="Main" collapsible="none">
        <SidebarGroup isCollapsible>
          <SidebarGroupLabel>Projects in the county archive</SidebarGroupLabel>
          <SidebarGroupAction aria-label="New project">
            <Icon.Plus />
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton>Census</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </Sidebar>
    </SidebarProvider>
  ),
  tags: ['dark'],
});

// The theme with the palest text, for axe to check the group labels.
export const Catppuccin = ActionBesideChevron.extend({
  globals: { family: 'catppuccin' },
});

// A current button takes data-current itself, and a router link that sets
// aria-current is current without the prop; both take the current look.
export const CurrentButtonAndRouterLink = meta.story({
  play: async () => {
    const overview = screen.getByRole('button', { name: 'Overview' });
    const reports = screen.getByRole('button', { name: 'Reports' });
    const routed = screen.getByRole('link', { name: 'Routed' });
    await expect(overview).toHaveAttribute('aria-current', 'true');
    await expect(overview).toHaveAttribute('data-current');
    await expect(routed).toHaveAttribute('data-current');
    const rest = getComputedStyle(reports).backgroundColor;
    await expect(getComputedStyle(overview).backgroundColor).not.toBe(rest);
    await expect(getComputedStyle(routed).backgroundColor).not.toBe(rest);
  },
  render: () => <Parts />,
});

// A group opens when a current link is added to it after it mounts.
export const GroupOpensOnAddedCurrent = meta.story({
  play: async () => {
    const label = screen.getByRole('button', { name: 'Loaded' });
    await expect(label).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(
      screen.getByRole('button', { name: 'Load projects' }),
    );
    await waitFor(async () => {
      await expect(label).toHaveAttribute('aria-expanded', 'true');
    });
  },
  render: () => <Parts />,
});

// A blank label falls back to the default name, and the tooltip shows no
// shortcut for a sidebar that can't collapse.
export const BlankLabelAndNoShortcut = meta.story({
  play: async () => {
    const trigger = screen.getByRole('button', { name: 'Toggle sidebar' });
    await hoverFresh(trigger);
    const tooltip = await screen.findByRole(
      'tooltip',
      {},
      { timeout: slowTimeout },
    );
    await expect(tooltip.querySelector('kbd')).toBeNull();
    await leave(trigger, 'tooltip');
  },
  render: () => <Parts />,
});
