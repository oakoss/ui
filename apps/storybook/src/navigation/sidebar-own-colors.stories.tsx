import * as Icon from '@oakoss/ui/components/icons';
import {
  Sidebar,
  SidebarProvider,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar-menu';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { computedColor, contrast } from '#/helpers/color';
import { setState } from '#/helpers/state';
import { atViewportWidth } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  SidebarDemo,
  type SidebarDemoProps,
  sidebarTrigger,
} from './sidebar-demo';

const ring = 'oklch(0.8 0.1 260)';
const bar = 'oklch(0.85 0.12 150)';

// The block the docs page gives for a sidebar painted unlike its page, with a
// bar color of its own to tell it from the outline.
const theme = `
  body {
    --sidebar: oklch(0.28 0.06 260);
    --sidebar-foreground: oklch(0.97 0.01 260);
    --sidebar-accent: oklch(0.38 0.07 260);
    --sidebar-accent-foreground: oklch(0.99 0 0);
    --sidebar-border: oklch(0.45 0.06 260);
    --sidebar-ring: ${ring};
  }
  [data-slot='sidebar'] { --primary-text: ${bar}; }
`;

const meta = preview.type<{ args: SidebarDemoProps }>().meta({
  beforeEach: () => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(theme);
    document.adoptedStyleSheets.push(sheet);
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (each) => each !== sheet,
      );
    };
  },
  parameters: { layout: 'fullscreen' },
  render: (args) => <SidebarDemo {...args} />,
  title: 'Navigation/Sidebar/Own colors',
});

// The bar on the current page and the outline of a focused link.
async function marks(root: HTMLElement) {
  const home = within(root).getByRole('link', { name: 'Home' });
  await setState(home, 'focus-visible');
  const colors = {
    bar: getComputedStyle(home, '::before').backgroundColor,
    outline: getComputedStyle(home).outlineColor,
  };
  await setState(home, 'resting');
  return colors;
}

function OutlineInIcons() {
  return (
    <SidebarProvider defaultOpen={false} persistKey={false}>
      <Sidebar aria-label="Main" collapsible="icon">
        <SidebarMenu>
          {(['default', 'outline'] as const).map((variant) => (
            <SidebarMenuItem key={variant}>
              <SidebarMenuButton variant={variant}>
                <Icon.Circle />
                <span>{variant === 'outline' ? 'Maps' : 'Letters'}</span>
              </SidebarMenuButton>
              <SidebarMenuSub>
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton isCurrent>1891</SidebarMenuSubButton>
                </SidebarMenuSubItem>
              </SidebarMenuSub>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </Sidebar>
    </SidebarProvider>
  );
}

const dot = (element: Element) =>
  getComputedStyle(element, '::before').backgroundColor;

const expected = () => ({
  bar: computedColor(bar),
  outline: computedColor(ring),
});

// The dot on a closed group that holds the current page takes its label's color.
export const Repainted = meta.story({
  args: { projectsExpanded: false, start: '/projects/2' },
  play: async () => {
    const label = screen.getByRole('button', { name: 'Projects' });
    await expect(dot(label)).toBe(getComputedStyle(label).color);
  },
});

// The dot on an item, in icon mode, follows the item's text, so it shows on the
// sidebar's fill and on an outline item's, which is the page's.
export const RepaintedIcons = meta.story({
  play: async () => {
    for (const name of ['Letters', 'Maps']) {
      const item = screen.getByRole('button', { name });
      const { backgroundColor, color } = getComputedStyle(item);
      const fill = name === 'Maps' ? backgroundColor : 'oklch(0.28 0.06 260)';
      await expect(contrast(dot(item), fill)).toBeGreaterThan(4.5);
      await expect(contrast(color, fill)).toBeGreaterThan(4.5);
    }
  },
  render: () => <OutlineInIcons />,
});

// Each form of the sidebar takes the theme's bar and outline, and a control on
// the page keeps the page's outline.
export const EveryForm = meta.story({
  play: async () => {
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await expect(await marks(nav)).toEqual(expected());
    const trigger = sidebarTrigger();
    await setState(trigger, 'focus-visible');
    await expect(getComputedStyle(trigger).outlineColor).toBe(
      computedColor('var(--ring)'),
    );
    await setState(trigger, 'resting');
    await atViewportWidth(375, async () => {
      await waitFor(() => expect(nav).not.toBeInTheDocument());
      await userEvent.click(sidebarTrigger());
      const sheet = await screen.findByRole('dialog', { name: 'Main' });
      await expect(await marks(sheet)).toEqual(expected());
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(sheet).not.toBeInTheDocument());
    });
  },
});

export const NeverCollapses = meta.story({
  args: { collapsible: 'none', withRail: false },
  play: async () => {
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await expect(await marks(nav)).toEqual(expected());
  },
});
