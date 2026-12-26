import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button, buttonStyles } from '@oakoss/ui/components/ui/inputs/button';
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from '@oakoss/ui/components/ui/inputs/button-group';
import { Toggle } from '@oakoss/ui/components/ui/inputs/toggle';
import {
  Dialog,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import {
  Drawer,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import {
  Popover,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import { expect, screen, userEvent, within } from 'storybook/test';

import { whilePressed } from '#/helpers/press';

const meta = {
  args: { variant: 'outline' },
  component: ButtonGroup,
  render: (args) => (
    <ButtonGroup {...args}>
      <Button>Archive</Button>
      <Button>Report</Button>
      <Button>Snooze</Button>
    </ButtonGroup>
  ),
  title: 'Inputs/ButtonGroup/States',
} satisfies Meta<typeof ButtonGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

// In a vertical group the separator turns horizontal, a visible line across
// the group between stacked Buttons.
export const VerticalSeparator: Story = {
  args: { orientation: 'vertical' },
  play: async ({ canvas }) => {
    const separator = canvas.getByRole('separator');
    await expect(separator).toHaveAttribute('data-orientation', 'horizontal');
    await expect(getComputedStyle(separator).borderTopWidth).toBe('1px');
    const box = separator.getBoundingClientRect();
    const group = separator.parentElement?.getBoundingClientRect();
    await expect(box.width).toBe(group?.width);
    await expect(
      document.elementFromPoint(box.left + box.width / 2, box.top),
    ).toBe(separator);
  },
  render: (args) => (
    <ButtonGroup {...args} variant="solid">
      <Button>Save</Button>
      <ButtonGroupSeparator />
      <Button>Publish</Button>
    </ButtonGroup>
  ),
};

// A long label wraps in a vertical group rather than run past its container,
// and a short one keeps its line beside text that wants the room. A full-width
// group, or one with `min-w-0`, leaves room for its neighbor. In a horizontal
// group a label wraps when the app says so, and `h-auto` has the others match
// its height.
export const LongLabels: Story = {
  play: async ({ canvas }) => {
    for (const name of ['Vertical', 'Horizontal']) {
      const group = canvas.getByRole('group', { name });
      const box = group.getBoundingClientRect();
      const long = within(group).getByRole('button', { name: /^Save a copy/u });
      await expect(long.scrollWidth).toBeLessThanOrEqual(long.offsetWidth);
      await expect(box.width).toBeLessThanOrEqual(320);
      for (const child of group.children) {
        await expect(child.getBoundingClientRect().right).toBeLessThanOrEqual(
          box.right + 0.5,
        );
      }
    }
    const [label, more] = canvas.getByRole('group', {
      name: 'Horizontal',
    }).children;
    await expect(more?.getBoundingClientRect().height).toBe(
      label?.getBoundingClientRect().height,
    );
    const short = canvas.getByRole('button', { name: 'Zoom in' });
    const single = canvas.getByRole('button', { name: 'Zoom' });
    await expect(short.offsetHeight).toBe(single.offsetHeight);
    for (const name of ['Full', 'Shared']) {
      const row = canvas.getByRole('group', { name }).parentElement;
      await expect(row?.scrollWidth).toBe(320);
    }
  },
  render: (args) => (
    <div className="flex w-80 flex-col gap-4">
      <div className="flex">
        <ButtonGroup
          {...args}
          aria-label="Full"
          className="w-full"
          orientation="vertical"
        >
          <Button>Open</Button>
        </ButtonGroup>
        <Button>Close</Button>
      </div>
      <div className="flex">
        <ButtonGroup
          {...args}
          aria-label="Shared"
          className="min-w-0"
          orientation="vertical"
        >
          <Button>Send a copy to the shared research folder for later</Button>
        </ButtonGroup>
        <p>Anyone in the group can open what you put in the shared folder.</p>
      </div>
      <ButtonGroup {...args} aria-label="Vertical" orientation="vertical">
        <Button>Save a copy to the shared research folder for later</Button>
        <Button>Print</Button>
      </ButtonGroup>
      <ButtonGroup {...args} aria-label="Horizontal">
        <Button className="shrink whitespace-normal">
          Save a copy to the shared research folder for later
        </Button>
        <Button className="h-auto">Print</Button>
      </ButtonGroup>
      <div className="flex gap-4">
        <p>Drag the map to move it, or use the buttons to see more of it.</p>
        <ButtonGroup {...args} aria-label="Map" orientation="vertical">
          <Button>Zoom in</Button>
          <Button>Zoom</Button>
        </ButtonGroup>
      </div>
    </div>
  ),
};

// A pressed Button keeps its size, so it doesn't pull away from its
// neighbors.
export const Press: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Report' });
    const rest = button.getBoundingClientRect().width;
    button.dataset.pressed = 'true';
    await Promise.all(button.getAnimations().map((a) => a.finished));
    await expect(button.getBoundingClientRect().width).toBe(rest);
  },
};

// A plain link styled as a button keeps its size under a real press too,
// where Button's own :active scale would pull it from its neighbors.
export const PressLink: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByText('Docs');
    const rest = link.getBoundingClientRect().width;
    const [isActive, width] = await whilePressed(link, () => [
      link.matches(':active'),
      link.getBoundingClientRect().width,
    ]);
    await expect(isActive).toBe(true);
    await expect(width).toBe(rest);
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button>Save</Button>
      <a
        className={buttonStyles({ targetSize: false, variant: 'outline' })}
        href="#docs"
        onClick={(event) => {
          event.preventDefault();
        }}
      >
        Docs
      </a>
    </ButtonGroup>
  ),
};

// The focused child rises over its neighbors, so its whole outline shows.
export const FocusRaise: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab();
    await userEvent.tab();
    const report = canvas.getByRole('button', { name: 'Report' });
    await expect(report).toHaveFocus();
    await expect(getComputedStyle(report).zIndex).toBe('10');
  },
};

// A popover open from the group keeps Button's own defaults: the group
// styles its Buttons, not an overlay's.
export const OverlayInside: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const inside = await screen.findByRole('button', { name: 'Delete' });
    await expect(inside).toHaveAttribute('data-variant', 'solid');
    await expect(inside).toHaveAttribute('data-size', 'md');
  },
  render: (args) => (
    <ButtonGroup {...args} size="sm">
      <Button>Save</Button>
      <PopoverTrigger defaultOpen>
        <Button>More</Button>
        <Popover aria-label="More actions">
          <Button>Delete</Button>
        </Popover>
      </PopoverTrigger>
    </ButtonGroup>
  ),
};

export const DialogInside: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const inside = await screen.findByRole('button', { name: 'Copy link' });
    await expect(inside).toHaveAttribute('data-variant', 'solid');
    await expect(inside).toHaveAttribute('data-size', 'md');
    const close = screen.getByRole('button', { name: 'Close' });
    await expect(close).toHaveAttribute('data-variant', 'ghost');
    await expect(close).toHaveAttribute('data-size', 'icon-sm');
  },
  render: (args) => (
    <ButtonGroup {...args} size="sm">
      <Button>Save</Button>
      <DialogTrigger defaultOpen>
        <Button>Share</Button>
        <Dialog aria-label="Share">
          <Button>Copy link</Button>
        </Dialog>
      </DialogTrigger>
    </ButtonGroup>
  ),
};

export const DrawerInside: Story = {
  parameters: { docsFrame: true },
  play: async () => {
    const inside = await screen.findByRole('button', { name: 'Copy link' });
    await expect(inside).toHaveAttribute('data-variant', 'solid');
    await expect(inside).toHaveAttribute('data-size', 'md');
  },
  render: (args) => (
    <ButtonGroup {...args} size="sm">
      <Button>Save</Button>
      <DrawerTrigger defaultOpen>
        <Button>Share</Button>
        <Drawer aria-label="Share">
          <Button>Copy link</Button>
        </Drawer>
      </DrawerTrigger>
    </ButtonGroup>
  ),
};

// A child that isn't a Button, such as a Toggle, has no 44px hit area either.
export const ToggleInside: Story = {
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Bold' });
    const area = getComputedStyle(toggle, '::after');
    await expect(area.minHeight).toBe('0px');
    await expect(area.minWidth).toBe('0px');
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button>Undo</Button>
      <Toggle variant="outline">Bold</Toggle>
    </ButtonGroup>
  ),
};
