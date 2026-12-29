import type { ComponentProps } from 'react';

import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { ButtonGroup } from '@oakoss/ui/components/ui/inputs/button-group';
import { Toggle } from '@oakoss/ui/components/ui/inputs/toggle';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@oakoss/ui/components/ui/inputs/toggle-group';
import {
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from '@oakoss/ui/components/ui/inputs/toolbar';
import { expect, userEvent } from 'storybook/test';

import { part } from '#/helpers/parts';

import preview from '../../.storybook/preview';

function ImageToolbar(props: ComponentProps<typeof Toolbar>) {
  return (
    <Toolbar {...props}>
      <ToolbarGroup aria-label="Zoom">
        <Button aria-label="Zoom out" size="icon">
          <Icon.Minus aria-hidden />
        </Button>
        <Button aria-label="Zoom in" size="icon">
          <Icon.Plus aria-hidden />
        </Button>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToggleGroup aria-label="Layout" defaultSelectedKeys={['fit']}>
        <ToggleGroupItem id="fit">Fit</ToggleGroupItem>
        <ToggleGroupItem id="fill">Fill</ToggleGroupItem>
      </ToggleGroup>
      <ToolbarSeparator />
      <Toggle>Notes</Toggle>
      <ButtonGroup>
        <Button>Download</Button>
        <Button isDisabled>Print</Button>
      </ButtonGroup>
    </Toolbar>
  );
}

const meta = preview.meta({
  args: { 'aria-label': 'Image' },
  component: Toolbar,
  render: (args) => <ImageToolbar {...args} />,
  title: 'Inputs/Toolbar',
});

function sizes() {
  return [...part('toolbar').querySelectorAll('button')].map(
    (control) => control.dataset.size,
  );
}

// The Buttons take the quiet look a bar of controls needs, and their 44px hit
// areas, which would overlap, are off.
export const Default = meta.story({
  play: async ({ canvas }) => {
    const toolbar = canvas.getByRole('toolbar', { name: 'Image' });
    await expect(toolbar).toHaveAttribute('aria-orientation', 'horizontal');
    await expect(canvas.getByRole('group', { name: 'Zoom' })).toBeVisible();
    const download = canvas.getByRole('button', { name: 'Download' });
    await expect(download).toHaveAttribute('data-variant', 'ghost');
    await expect(download).toHaveAttribute('data-intent', 'neutral');
    for (const control of [
      canvas.getByRole('button', { name: 'Zoom in' }),
      canvas.getByRole('button', { name: 'Notes' }),
    ]) {
      await expect(getComputedStyle(control, '::after').content).toBe('none');
    }
  },
});

// One size reaches every control, the icon ones included.
export const Small = meta.story({
  args: { size: 'sm' },
  play: async () => {
    await expect(sizes()).toEqual([
      'icon-sm',
      'icon-sm',
      'sm',
      'sm',
      'sm',
      'sm',
      'sm',
    ]);
  },
});

// A group's own size wins for its items, and an icon size still scales.
export const SizedToggleGroup = meta.story({
  args: { size: 'lg' },
  play: async () => {
    await expect(sizes()).toEqual(['sm', 'icon-lg']);
  },
  render: (args) => (
    <Toolbar {...args}>
      <ToggleGroup aria-label="Small" size="sm">
        <ToggleGroupItem id="fit">Fit</ToggleGroupItem>
      </ToggleGroup>
      <ToggleGroup aria-label="Icons" size="icon">
        <ToggleGroupItem aria-label="Add" id="add">
          <Icon.Plus aria-hidden />
        </ToggleGroupItem>
      </ToggleGroup>
    </Toolbar>
  ),
});

export const Large = meta.story({
  args: { size: 'lg' },
  play: async () => {
    await expect(sizes()).toEqual([
      'icon-lg',
      'icon-lg',
      'lg',
      'lg',
      'lg',
      'lg',
      'lg',
    ]);
  },
});

// Over an image, where only its border sets it apart in forced colors.
export const Floating = meta.story({
  args: { variant: 'floating' },
  play: async () => {
    const style = getComputedStyle(part('toolbar'));
    await expect(style.borderTopWidth).toBe('1px');
    await expect(style.borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
  },
  render: (args) => (
    <div className="bg-linear-to-br from-primary to-info p-8">
      <ImageToolbar {...args} />
    </div>
  ),
  tags: ['forced-colors'],
});

// The groups and separators inside turn with the toolbar, and so do the keys.
export const Vertical = meta.story({
  args: { orientation: 'vertical' },
  play: async ({ canvas }) => {
    const [separator] = canvas.getAllByRole('separator');
    await expect(separator).toHaveAttribute('data-orientation', 'horizontal');
    const fit = canvas.getByRole('radio', { name: 'Fit' });
    const fill = canvas.getByRole('radio', { name: 'Fill' });
    await expect(fill.getBoundingClientRect().top).toBeGreaterThan(
      fit.getBoundingClientRect().bottom - 1,
    );
    await expect(part('button-group')).toHaveAttribute(
      'data-orientation',
      'vertical',
    );
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('button', { name: 'Print' })).toHaveFocus();
    await userEvent.keyboard('{Home}{ArrowDown}');
    await expect(canvas.getByRole('button', { name: 'Zoom in' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('button', { name: 'Zoom in' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(
      canvas.getByRole('button', { name: 'Zoom out' }),
    ).toHaveFocus();
  },
});

export const RightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(canvas.getByRole('button', { name: 'Zoom in' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(
      canvas.getByRole('button', { name: 'Zoom out' }),
    ).toHaveFocus();
  },
});

// Controls wrap onto another line rather than widen a phone's page.
export const Narrow = meta.story({
  play: async () => {
    const toolbar = part('toolbar');
    await expect(toolbar.scrollWidth).toBeLessThanOrEqual(toolbar.clientWidth);
  },
  render: (args) => (
    <div className="w-56">
      <ImageToolbar {...args} />
    </div>
  ),
});
