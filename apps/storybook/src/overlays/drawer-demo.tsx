import type { ComponentProps } from 'react';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import { expect, screen, waitFor } from 'storybook/test';

import { slowTimeout } from './overlay-test';

export type DrawerDemoProps = {
  defaultOpen?: boolean;
  rows?: number;
  withBody?: boolean;
} & Omit<ComponentProps<typeof Drawer>, 'children'>;

export async function drawerClosed() {
  await waitFor(
    async () => {
      await expect(screen.queryByRole('dialog')).toBeNull();
    },
    { timeout: slowTimeout },
  );
}

export function DrawerDemo({
  defaultOpen = false,
  onOpenChange,
  rows = 3,
  withBody = true,
  ...props
}: DrawerDemoProps) {
  const options = Array.from({ length: rows }, (_, index) => (
    <p key={index}>Option {index + 1}</p>
  ));
  return (
    <DrawerTrigger
      defaultOpen={defaultOpen}
      {...(onOpenChange && { onOpenChange })}
    >
      <Button variant="outline">Open filters</Button>
      <Drawer {...props}>
        <DrawerHeader>
          <DrawerTitle>Filters</DrawerTitle>
          <DrawerDescription>Narrow the results.</DrawerDescription>
        </DrawerHeader>
        {withBody ? (
          <DrawerBody>
            <TextField label="Keyword" />
            {options}
          </DrawerBody>
        ) : (
          options
        )}
        <DrawerFooter>
          <DrawerClose>Done</DrawerClose>
        </DrawerFooter>
      </Drawer>
    </DrawerTrigger>
  );
}

export function drawerPart(part: string) {
  const element = document.querySelector(
    `[data-slot=${CSS.escape(`drawer-${part}`)}]`,
  );
  if (!(element instanceof HTMLElement)) throw new TypeError(`No ${part}`);
  return element;
}

// How much of the drawer shows, once it holds that height.
export async function expectShown(dialog: HTMLElement, height: number) {
  await waitFor(
    async () => {
      const shown = innerHeight - dialog.getBoundingClientRect().top;
      await expect(Math.abs(shown - height)).toBeLessThanOrEqual(1);
    },
    { timeout: slowTimeout },
  );
}

// Opening and closing are smooth scrolls, which `finished()` can't jump to
// their end. Input sent during one can strand the drawer off screen.
export async function openedDrawer(name: RegExp | string = 'Filters') {
  const dialog = await screen.findByRole('dialog', { name });
  const overlay = drawerPart('overlay');
  await waitFor(
    async () => {
      await expect(overlay).not.toHaveAttribute('data-entering');
      await expect(dialog.getBoundingClientRect().top).toBeLessThan(
        innerHeight - 1,
      );
    },
    { timeout: slowTimeout },
  );
  return { dialog, overlay, panel: drawerPart('content') };
}

// The element whose scrolling slides the drawer.
export function scrollerOf(dialog: HTMLElement) {
  const scroller = dialog.closest('[data-sheet-scroll]');
  if (!(scroller instanceof HTMLElement)) throw new TypeError('No scroller');
  return scroller;
}
