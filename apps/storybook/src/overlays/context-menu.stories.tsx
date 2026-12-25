import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/context-menu';
import { PopoverContent } from '@oakoss/ui/components/ui/overlays/popover';
import { useRef, useState } from 'react';
import { Pressable } from 'react-aria-components';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { menuClosed } from './menu-test';
import { settled } from './overlay-test';

const onAction = fn<(key: unknown) => void>();

// The target is focusable inside Pressable, so the keyboard can open the
// menu too.
function ContextMenuDemo({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <div className="grid min-h-96 place-items-center">
      <ContextMenuTrigger defaultOpen={defaultOpen}>
        <Pressable>
          <div
            className="grid h-40 w-96 place-items-center rounded-panel border border-dashed border-input text-sm text-muted-foreground"
            role="button"
            tabIndex={0}
          >
            report.pdf
          </div>
        </Pressable>
        <ContextMenu onAction={onAction}>
          <ContextMenuItem id="open">Open</ContextMenuItem>
          <ContextMenuItem id="rename">Rename</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem id="delete" intent="destructive">
            Delete
          </ContextMenuItem>
        </ContextMenu>
      </ContextMenuTrigger>
    </div>
  );
}

function EmptyMenuDemo({ emptyLabel }: { emptyLabel: string }) {
  return (
    <div className="grid min-h-96 place-items-center">
      <ContextMenuTrigger defaultOpen>
        <Pressable>
          <div
            className="grid h-40 w-96 place-items-center rounded-panel border border-dashed border-input text-sm"
            role="button"
            tabIndex={0}
          >
            report.pdf
          </div>
        </Pressable>
        <ContextMenu emptyLabel={emptyLabel}>{[]}</ContextMenu>
      </ContextMenuTrigger>
    </div>
  );
}

const meta = {
  beforeEach: () => {
    onAction.mockClear();
  },
  component: ContextMenuDemo,
  title: 'Overlays/ContextMenu',
} satisfies Meta<typeof ContextMenuDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

// The menu takes its target's name.
async function settledMenu() {
  const menu = await screen.findByRole('menu', { name: 'report.pdf' });
  const panel = menu.closest<HTMLElement>('[data-slot=context-menu-content]');
  if (!panel) throw new Error('No menu panel');
  await settled(panel);
  return { menu, panel };
}

// A right-click opens the menu with its corner on the pointer, sized to its
// items rather than the target. The target announces no popup, since a
// context menu isn't its main action.
export const RightClick: Story = {
  play: async ({ canvas }) => {
    const target = canvas.getByRole('button', { name: 'report.pdf' });
    await expect(target).not.toHaveAttribute('aria-haspopup');
    const { left, top } = target.getBoundingClientRect();
    const point = { clientX: left + 40, clientY: top + 30 };
    await userEvent.pointer({ coords: point, keys: '[MouseRight]', target });
    const { menu, panel } = await settledMenu();
    const box = panel.getBoundingClientRect();
    await expect(Math.abs(box.left - point.clientX)).toBeLessThanOrEqual(1);
    await expect(Math.abs(box.top - point.clientY)).toBeLessThanOrEqual(1);
    await expect(box.width).toBeLessThan(target.getBoundingClientRect().width);
    await userEvent.click(
      within(menu).getByRole('menuitem', { name: 'Rename' }),
    );
    await menuClosed();
    await expect(onAction.mock.lastCall?.[0]).toBe('rename');
  },
};

// A popover that controls its own open state opens at its trigger, not where the
// menu was opened.
export const OpensPopover: Story = {
  play: async ({ canvas }) => {
    const target = canvas.getByRole('button', { name: 'report.pdf' });
    await userEvent.pointer({ keys: '[MouseRight]', target });
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Rename' }),
    );
    const note = await screen.findByText('New name');
    const panel = note.closest('[data-slot=popover-content]');
    if (!(panel instanceof HTMLElement)) throw new TypeError('No panel');
    await settled(panel);
    const anchor = canvas.getByText('Anchor').getBoundingClientRect();
    await expect(
      Math.round(panel.getBoundingClientRect().top - anchor.bottom),
    ).toBe(8);
  },
  render: function Render() {
    const anchorRef = useRef<HTMLSpanElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    return (
      <ContextMenuTrigger>
        <Pressable>
          <div className="h-40 w-96" role="button" tabIndex={0}>
            report.pdf
          </div>
        </Pressable>
        <ContextMenu onAction={() => setIsOpen(true)}>
          <ContextMenuItem id="rename">Rename</ContextMenuItem>
        </ContextMenu>
        <span ref={anchorRef}>Anchor</span>
        <PopoverContent
          aria-label="Rename"
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          triggerRef={anchorRef}
        >
          <p>New name</p>
        </PopoverContent>
      </ContextMenuTrigger>
    );
  },
};

// Shift+F10 and the context menu key make the browser fire contextmenu on
// the focused target, which tests can't press, so the story sends that
// event. The menu opens on its first item, and Escape returns focus.
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const target = canvas.getByRole('button', { name: 'report.pdf' });
    await userEvent.tab();
    await expect(target).toHaveFocus();
    const { left, top } = target.getBoundingClientRect();
    target.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: left,
        clientY: top,
      }),
    );
    const { menu } = await settledMenu();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(async () => {
      await expect(
        within(menu).getByRole('menuitem', { name: 'Open' }),
      ).toHaveFocus();
    });
    await userEvent.keyboard('{Escape}');
    await menuClosed();
    await waitFor(async () => {
      await expect(target).toHaveFocus();
    });
  },
};

// The open menu's items, with a destructive one past a separator. Opened
// without a pointer, it anchors to the target's corner, not a pointer.
export const Open: Story = {
  args: { defaultOpen: true },
  play: async () => {
    const { menu } = await settledMenu();
    await expect(within(menu).getAllByRole('menuitem')).toHaveLength(3);
    await expect(
      menu.querySelector('[data-slot=context-menu-separator]'),
    ).toHaveAttribute('role', 'separator');
  },
};

// emptyLabel shows when the menu has no items; a blank one mounts nothing.
export const Empty: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const { menu } = await settledMenu();
    const empty = within(menu).getByText('No actions available');
    await expect(empty).toBeVisible();
    await expect(getComputedStyle(empty).paddingInline).toBe('8px');
    await expect(getComputedStyle(empty).paddingBlock).toBe('6px');
  },
  render: () => <EmptyMenuDemo emptyLabel="No actions available" />,
};

export const BlankEmptyLabel: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const { menu } = await settledMenu();
    await expect(menu).toBeEmptyDOMElement();
  },
  render: () => <EmptyMenuDemo emptyLabel=" " />,
};

// A submenu opens beside its item, with its first item level with it.
export const Submenu: Story = {
  play: async ({ canvas }) => {
    const target = canvas.getByRole('button', { name: 'report.pdf' });
    await userEvent.pointer({ keys: '[MouseRight]', target });
    const { menu } = await settledMenu();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
    const sub = await screen.findByRole('menu', { name: 'Share' });
    const panel = sub.closest<HTMLElement>(
      '[data-slot=context-menu-sub-content]',
    );
    if (!panel) throw new Error('No submenu panel');
    await settled(panel);
    const trigger = within(menu).getByRole('menuitem', { name: 'Share' });
    const email = within(sub).getByRole('menuitem', { name: 'Email' });
    await expect(
      Math.abs(
        panel.getBoundingClientRect().left -
          trigger.getBoundingClientRect().right,
      ),
    ).toBeLessThanOrEqual(1);
    await expect(
      Math.abs(
        email.getBoundingClientRect().top - trigger.getBoundingClientRect().top,
      ),
    ).toBeLessThanOrEqual(1);
  },
  render: () => (
    <div className="grid min-h-96 place-items-center">
      <ContextMenuTrigger>
        <Pressable>
          <div
            className="grid h-40 w-96 place-items-center rounded-panel border border-dashed border-input text-sm"
            role="button"
            tabIndex={0}
          >
            report.pdf
          </div>
        </Pressable>
        <ContextMenu>
          <ContextMenuItem id="open">Open</ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Share</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem id="email">Email</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenu>
      </ContextMenuTrigger>
    </div>
  ),
};
