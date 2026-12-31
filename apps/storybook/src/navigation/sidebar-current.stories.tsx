import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Collapsible,
  CollapsibleContent,
} from '@oakoss/ui/components/ui/layout/collapsible';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  Sidebar,
  SidebarInset,
  type SidebarProps,
} from '@oakoss/ui/components/ui/navigation/sidebar';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from '@oakoss/ui/components/ui/navigation/sidebar-group';
import { SidebarContent } from '@oakoss/ui/components/ui/navigation/sidebar-layout';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@oakoss/ui/components/ui/navigation/sidebar-menu';
import { SidebarProvider } from '@oakoss/ui/components/ui/navigation/sidebar-provider';
import { type ReactNode, useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';

type Page = 'archives' | 'inbox' | 'letters' | 'maps' | 'photos';

const meta = preview.meta({
  component: Records,
  title: 'Navigation/Sidebar/Current',
});

const button = (name: RegExp | string) => screen.getByRole('button', { name });

export function Records({
  collapsible = 'none',
  current = 'inbox',
  defaultOpen = true,
  isGroupClosed = false,
  side = 'start',
}: { current?: Page; defaultOpen?: boolean; isGroupClosed?: boolean } & Pick<
  SidebarProps,
  'collapsible' | 'side'
>) {
  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      keyboardShortcut={false}
      persistKey={false}
    >
      <Sidebar aria-label="Records" collapsible={collapsible} side={side}>
        <SidebarContent>
          <PapersGroup current={current} />
          <CountyGroup current={current} isClosed={isGroupClosed} />
        </SidebarContent>
      </Sidebar>
      <SidebarInset elementType="div" />
    </SidebarProvider>
  );
}

// What's drawn before an item: a bar on the current one, a dot on one that
// hides it.
function mark(element: Element) {
  const { display, height, width } = getComputedStyle(element, '::before');
  if (display === 'none') return 'none';
  return height === width ? 'dot' : 'bar';
}

export const Item = meta.story({
  play: async () => {
    await expect(mark(button('Inbox'))).toBe('bar');
    await expect(mark(button('Papers'))).toBe('none');
    await expect(mark(button('County'))).toBe('none');
  },
});

export const LargeItem = meta.story({ args: { current: 'archives' } });

export const NestedItem = meta.story({
  args: { current: 'letters' },
  play: async () => {
    await expect(mark(button(/Letters/u))).toBe('bar');
    // A long name is cut short, though this is a button and not a link.
    const { right } = button(/Letters/u).getBoundingClientRect();
    await expect(right).toBeLessThanOrEqual(
      button('Papers').getBoundingClientRect().right,
    );
    // It's in sight, so its parent says nothing.
    await expect(mark(button('Papers'))).toBe('none');
  },
});

export const ClosedGroup = meta.story({
  args: { current: 'maps', isGroupClosed: true },
  play: async () => {
    await expect(mark(button('County'))).toBe('dot');
    await userEvent.click(button('County'));
    await waitFor(() => expect(mark(button('County'))).toBe('none'));
    await expect(mark(button('Maps'))).toBe('bar');
  },
});

// The nested items aren't in the rail.
export const IconMode = meta.story({
  args: { collapsible: 'icon', current: 'letters', defaultOpen: false },
  play: async () => {
    await expect(mark(button('Papers'))).toBe('dot');
    await expect(mark(button('Inbox'))).toBe('none');
  },
});

export const IconModeItem = meta.story({
  args: { collapsible: 'icon', defaultOpen: false },
});

// A bar would be on its picture.
export const IconModeLargeItem = meta.story({
  args: { collapsible: 'icon', current: 'archives', defaultOpen: false },
  play: async () => {
    const archives = button(/Archives/u);
    await expect(mark(archives)).toBe('none');
    await expect(getComputedStyle(archives).boxShadow).not.toBe('none');
  },
});

export const RightToLeft = meta.story({
  args: { current: 'letters', isGroupClosed: true },
  render: (args) => (
    <I18nProvider locale="ar-EG">
      <div dir="rtl">
        <Records {...args} />
      </div>
    </I18nProvider>
  ),
});

export const ForcedColors = meta.story({
  render: () => <Records current="maps" isGroupClosed />,
  tags: ['forced-colors'],
});

function NestedCollapsible() {
  const [isExpanded, setIsExpanded] = useState(false);
  return (
    <SidebarProvider keyboardShortcut={false} persistKey={false}>
      <Sidebar aria-label="Records" collapsible="none">
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <Collapsible
                isExpanded={isExpanded}
                onExpandedChange={setIsExpanded}
              >
                <SidebarMenuButton slot="trigger">Papers</SidebarMenuButton>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton isCurrent>
                        Letters
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton className="current:before:hidden" isCurrent>
                No bar
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <Button>Elsewhere</Button>
    </SidebarProvider>
  );
}

// An app's own Collapsible around an item.
export const InCollapsible = meta.story({
  play: async () => {
    await expect(mark(button('Papers'))).toBe('dot');
    await userEvent.click(button('Papers'));
    await waitFor(() => expect(mark(button('Papers'))).toBe('none'));
    await expect(mark(button('Letters'))).toBe('bar');
    // As the docs say to leave it out.
    await expect(mark(button('No bar'))).toBe('none');
  },
  render: () => <NestedCollapsible />,
});

function Branch({
  children,
  isOpen,
  name,
}: {
  children: ReactNode;
  isOpen: boolean;
  name: string;
}) {
  return (
    <SidebarMenuItem>
      <Collapsible defaultExpanded={isOpen}>
        <SidebarMenuButton slot="trigger">{name}</SidebarMenuButton>
        <CollapsibleContent>
          <SidebarMenuSub>{children}</SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  );
}

function CountyGroup({
  current,
  isClosed,
}: {
  current: Page;
  isClosed: boolean;
}) {
  return (
    <SidebarGroup defaultExpanded={!isClosed} isCollapsible>
      <SidebarGroupLabel>County</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isCurrent={current === 'maps'}>
              <Icon.Search />
              <span>Maps</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function PapersGroup({ current }: { current: Page }) {
  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isCurrent={current === 'archives'} size="lg">
              <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                A
              </span>
              <span>Archives</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton isCurrent={current === 'inbox'}>
              <Icon.File />
              <span>Inbox</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton>
              <Icon.Calendar />
              <span>Papers</span>
            </SidebarMenuButton>
            <SidebarMenuSub>
              <SidebarMenuSubItem>
                <SidebarMenuSubButton isCurrent={current === 'letters'}>
                  <span>Letters between Anna and her sister Ruth</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
              <SidebarMenuSubItem>
                <SidebarMenuSubButton isCurrent={current === 'photos'}>
                  <span>Photographs</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            </SidebarMenuSub>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

// Only the closed item with the page inside, among items inside items.
export const ItemsInsideItems = meta.story({
  play: async () => {
    await expect(mark(button('Closed'))).toBe('dot');
    await expect(mark(button('Open'))).toBe('none');
    await expect(mark(button('Beside it'))).toBe('none');
  },
  render: () => (
    <SidebarProvider keyboardShortcut={false} persistKey={false}>
      <Sidebar aria-label="Records" collapsible="none">
        <SidebarMenu>
          <Branch isOpen name="Open">
            <SidebarMenuItem>
              <SidebarMenuButton>Beside it</SidebarMenuButton>
            </SidebarMenuItem>
            <Branch isOpen={false} name="Closed">
              <SidebarMenuItem>
                <SidebarMenuButton isCurrent>Letters</SidebarMenuButton>
              </SidebarMenuItem>
            </Branch>
          </Branch>
        </SidebarMenu>
      </Sidebar>
    </SidebarProvider>
  ),
});

// The rail hides an open Collapsible's items too.
export const IconModeOpenCollapsible = meta.story({
  play: async () => {
    await expect(mark(button('Papers'))).toBe('dot');
  },
  render: () => (
    <SidebarProvider
      defaultOpen={false}
      keyboardShortcut={false}
      persistKey={false}
    >
      <Sidebar aria-label="Records" collapsible="icon">
        <SidebarMenu>
          <Branch isOpen name="Papers">
            <SidebarMenuSubItem>
              <SidebarMenuSubButton isCurrent>Letters</SidebarMenuSubButton>
            </SidebarMenuSubItem>
          </Branch>
        </SidebarMenu>
      </Sidebar>
    </SidebarProvider>
  ),
});

// A router can mark the pages above the current one too, and a dot there would
// bring back a bar that's left out.
export const ParentIsCurrentToo = meta.story({
  play: async () => {
    await expect(mark(button('Papers'))).toBe('none');
  },
  render: () => (
    <SidebarProvider
      defaultOpen={false}
      keyboardShortcut={false}
      persistKey={false}
    >
      <Sidebar aria-label="Records" collapsible="icon">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-label="Papers"
              className="current:before:hidden"
              isCurrent
            >
              <Icon.File />
            </SidebarMenuButton>
            <SidebarMenuSub>
              <SidebarMenuSubItem>
                <SidebarMenuSubButton isCurrent>Letters</SidebarMenuSubButton>
              </SidebarMenuSubItem>
            </SidebarMenuSub>
          </SidebarMenuItem>
        </SidebarMenu>
      </Sidebar>
    </SidebarProvider>
  ),
});

// A closed branch of a tree draws no row for the page, only what's above it.
export const TreeInClosedGroup = meta.story({
  play: async () => {
    await expect(mark(button('Archives'))).toBe('dot');
  },
  render: () => (
    <SidebarProvider keyboardShortcut={false} persistKey={false}>
      <Sidebar aria-label="Records" collapsible="none">
        <SidebarGroup defaultExpanded={false} isCollapsible>
          <SidebarGroupLabel>Archives</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavigationTree
              aria-label="Archives"
              expandedKeys={[]}
              selectedRoute="#/letters"
            >
              <NavigationTreeItem id="papers" label="Papers">
                <NavigationTreeItem
                  href="#/letters"
                  id="letters"
                  label="Letters"
                />
              </NavigationTreeItem>
            </NavigationTree>
          </SidebarGroupContent>
        </SidebarGroup>
      </Sidebar>
    </SidebarProvider>
  ),
});
