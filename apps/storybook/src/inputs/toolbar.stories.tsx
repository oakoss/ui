import type { Meta, StoryObj } from '@storybook/react-vite';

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

const meta = {
  args: { 'aria-label': 'Image' },
  component: Toolbar,
  render: (args) => (
    <Toolbar {...args}>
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
  ),
  title: 'Inputs/Toolbar',
} satisfies Meta<typeof Toolbar>;

export default meta;

type Story = StoryObj<typeof meta>;

function sizes() {
  return [...part('toolbar').querySelectorAll('button')].map(
    (control) => control.dataset.size,
  );
}

// The Buttons take the quiet look a bar of controls needs, and their 44px hit
// areas, which would overlap, are off.
export const Default: Story = {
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
};

// One size reaches every control, the icon ones included.
export const Small: Story = {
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
};

// A group's own size wins for its items, and an icon size still scales.
export const SizedToggleGroup: Story = {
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
};

export const Large: Story = {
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
};

// Over an image, where only its border sets it apart in forced colors.
export const Floating: Story = {
  args: { variant: 'floating' },
  play: async () => {
    const style = getComputedStyle(part('toolbar'));
    await expect(style.borderTopWidth).toBe('1px');
    await expect(style.borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
  },
  render: (args) => (
    <div className="bg-linear-to-br from-primary to-info p-8">
      {meta.render(args)}
    </div>
  ),
  tags: ['forced-colors'],
};

// The groups and separators inside turn with the toolbar, and so do the keys.
export const Vertical: Story = {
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
};

export const RightToLeft: Story = {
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
};

// Controls wrap onto another line rather than widen a phone's page.
export const Narrow: Story = {
  play: async () => {
    const toolbar = part('toolbar');
    await expect(toolbar.scrollWidth).toBeLessThanOrEqual(toolbar.clientWidth);
  },
  render: (args) => <div className="w-56">{meta.render(args)}</div>,
};
