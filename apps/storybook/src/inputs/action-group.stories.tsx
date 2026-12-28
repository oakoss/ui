import type { Meta, StoryObj } from '@storybook/react-vite';

import { ActionGroup } from '@oakoss/ui/components/ui/inputs/action-group';
import { Button, buttonStyles } from '@oakoss/ui/components/ui/inputs/button';
import { useState } from 'react';
import { FileTrigger, Link } from 'react-aria-components';
import { renderToString } from 'react-dom/server';
import { expect, userEvent, waitFor } from 'storybook/test';

import { part } from '#/helpers/parts';

const meta = {
  component: ActionGroup,
  title: 'Inputs/ActionGroup',
} satisfies Meta<typeof ActionGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

function boxes() {
  return [...part('action-group').children].map((child) =>
    child.getBoundingClientRect(),
  );
}

async function isRow() {
  const [first, ...rest] = boxes();
  for (const box of rest) {
    await expect(box.top).toBe(first?.top);
    await expect(box.width).toBeCloseTo(first?.width ?? 0, 0);
  }
}

async function isStack() {
  const [first, ...rest] = boxes();
  let above = first;
  for (const box of rest) {
    await expect(box.top).toBeGreaterThan(above?.bottom ?? 0);
    await expect(box.width).toBeCloseTo(first?.width ?? 0, 0);
    above = box;
  }
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

// Settled, so a play function's next step can't pass on a measurement still due.
async function shows(layout: 'row' | 'stack') {
  await waitFor(() => expect(part('action-group').dataset.layout).toBe(layout));
  await nextFrame();
  await nextFrame();
}

// An unnamed group only lays its buttons out: equal widths, no wider than the
// widest label needs.
export const Default: Story = {
  args: {
    children: [
      <Button key="save">Save</Button>,
      <Button key="preview" variant="outline">
        Preview edition
      </Button>,
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('group')).toBeNull();
    await isRow();
    const widest = canvas.getByRole('button', { name: 'Preview edition' });
    await expect(widest.offsetWidth).toBeLessThan(140);
  },
};

export const Named: Story = {
  args: { ...Default.args, 'aria-label': 'Edition' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Edition' })).toBeVisible();
  },
};

// Stacked, every label wraps inside its button, a link's too.
export const LongLabels: Story = {
  play: async () => {
    await isStack();
    const group = part('action-group');
    await expect(group.scrollWidth).toBeLessThanOrEqual(group.clientWidth);
    for (const child of group.children) {
      await expect(child.scrollWidth).toBeLessThanOrEqual(child.clientWidth);
    }
  },
  render: () => (
    <div className="w-60">
      <ActionGroup>
        <Button>Änderungen speichern und später fortfahren</Button>
        <Link className={buttonStyles({ variant: 'outline' })} href="#">
          Zurück zur Übersicht aller Einträge
        </Link>
      </ActionGroup>
    </div>
  ),
};

// The row comes first: a title beside it wraps before the buttons stack, and
// they stack before the page overflows. A card in a grid doesn't grow to fit
// them, one that fits its content does, and something else that overflows
// doesn't stack them.
export const BesideTitle: Story = {
  play: async ({ canvasElement }) => {
    const [wide, narrow, grid, fitted, scroller] =
      canvasElement.querySelectorAll('[data-slot=box]');
    for (const box of [wide, narrow, grid]) {
      await expect(box?.scrollWidth).toBe(box?.clientWidth);
    }
    await expect(part('action-group', wide).dataset.layout).toBe('row');
    await expect(part('action-group', narrow).dataset.layout).toBe('stack');
    await expect(part('action-group', grid).dataset.layout).toBe('stack');
    await expect(part('action-group', fitted).dataset.layout).toBe('row');
    await expect(part('action-group', scroller).dataset.layout).toBe('row');
  },
  render: () => (
    <div className="space-y-6">
      {['w-96', 'w-60'].map((width) => (
        <div
          className={`flex justify-between gap-4 ${width}`}
          data-slot="box"
          key={width}
        >
          <p>Quarterly results for every region</p>
          <ActionGroup>
            <Button>View details</Button>
            <Button variant="outline">Share</Button>
          </ActionGroup>
        </div>
      ))}
      <div className="grid w-60" data-slot="box">
        <div>
          <ActionGroup>
            <Button>Withdraw attribution</Button>
            <Button variant="outline">Neither candidate</Button>
          </ActionGroup>
        </div>
      </div>
      <div className="w-fit" data-slot="box">
        <ActionGroup>
          <Button>Withdraw attribution</Button>
          <Button variant="outline">Neither candidate</Button>
        </ActionGroup>
      </div>
      <div className="w-60 overflow-x-auto" data-slot="box" tabIndex={-1}>
        <div className="w-96">A wide table</div>
        <ActionGroup>
          <Button>Save</Button>
          <Button variant="outline">Cancel</Button>
        </ActionGroup>
      </div>
    </div>
  ),
};

// A server can't measure, so its buttons wrap until React loads, a long label
// too.
export const ServerRendered: Story = {
  play: async ({ canvasElement }) => {
    const box = part('box', canvasElement);
    box.innerHTML = renderToString(
      <ActionGroup>
        <Button>Withdraw attribution</Button>
        <Button>Änderungen speichern und später fortfahren</Button>
      </ActionGroup>,
    );
    await expect(part('action-group', box)).not.toHaveAttribute('data-layout');
    await expect(box.scrollWidth).toBe(box.clientWidth);
    // `fullWidth` fills each line meanwhile.
    box.innerHTML = renderToString(
      <ActionGroup fullWidth>
        <Button>Save</Button>
        <Button>Cancel</Button>
      </ActionGroup>,
    );
    const [save, cancel] = boxes();
    await expect(cancel?.right).toBeCloseTo(
      box.getBoundingClientRect().right,
      0,
    );
    await expect(cancel?.top).toBe(save?.top);
  },
  render: () => <div className="w-60" data-slot="box" />,
};

// It measures again when its space changes, in a flex row too, where a stack
// keeps its width, and when it's first shown. Focus stays on the same button.
export const SpaceChanges: Story = {
  args: {
    children: [
      <Button key="save">Save</Button>,
      <Button key="cancel">Cancel</Button>,
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const errors: string[] = [];
    const record = (event: ErrorEvent) => {
      errors.push(event.message);
    };
    addEventListener('error', record);
    const box = part('box', canvasElement).classList;
    const save = canvas.getByRole('button', { name: 'Save' });
    save.focus();
    await shows('row');
    box.replace('w-60', 'w-30');
    await shows('stack');
    box.replace('w-30', 'w-60');
    await shows('row');
    part('second', canvasElement).remove();
    box.add('flex', 'justify-end');
    box.replace('w-60', 'w-30');
    await shows('stack');
    box.replace('w-30', 'w-60');
    await shows('row');
    // A sibling takes the row's space without resizing the group or the box.
    const sibling = document.createElement('div');
    sibling.className = 'w-40 shrink-0';
    part('box', canvasElement).prepend(sibling);
    await shows('stack');
    sibling.className = 'w-1';
    await shows('row');
    sibling.className = 'w-40 shrink-0';
    await shows('stack');
    sibling.remove();
    await shows('row');
    await expect(save).toHaveFocus();
    box.replace('flex', 'hidden');
    await nextFrame();
    box.replace('w-60', 'w-30');
    box.remove('hidden');
    await shows('stack');
    removeEventListener('error', record);
    await expect(errors).toEqual([]);
  },
  render: (args) => (
    <div className="w-60" data-slot="box">
      <ActionGroup {...args} />
      <ActionGroup data-slot="second">
        <Button>Print</Button>
        <Button>Share</Button>
      </ActionGroup>
    </div>
  ),
};

// And when a label, a button or a font changes, which can leave the group's
// own size as it was.
export const ContentChanges: Story = {
  ...SpaceChanges,
  play: async ({ canvas, canvasElement }) => {
    const label = canvas.getByText('Cancel');
    await shows('row');
    label.replaceChildren('Continue without saving');
    await shows('stack');
    label.replaceChildren('Cancel');
    await shows('row');
    const [text] = label.childNodes;
    if (!text) throw new Error('No text');
    text.nodeValue = 'Continue without saving';
    await shows('stack');
    text.nodeValue = 'Cancel';
    await shows('row');
    const box = part('box', canvasElement).classList;
    box.add('tracking-[1rem]');
    await shows('stack');
    box.remove('tracking-[1rem]');
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await shows('row');
  },
};

// Pairs fill the width, an odd first button gets its own line, and all stack
// when a pair doesn't fit, in a flex row too.
export const FullWidth: Story = {
  play: async ({ canvasElement }) => {
    const layouts = [...canvasElement.querySelectorAll('[data-slot=box]')].map(
      (box) =>
        [...part('action-group', box).children].map((child) => {
          const outer = box.getBoundingClientRect();
          const { left, right, width } = child.getBoundingClientRect();
          if (Math.abs(width - outer.width) < 1) return 'full';
          const isEqual = Math.abs(width - (outer.width - 12) / 2) < 1;
          if (isEqual && Math.abs(left - outer.left) < 1) return 'start';
          return isEqual && Math.abs(right - outer.right) < 1 ? 'end' : width;
        }),
    );
    await expect(layouts).toEqual([
      ['full'],
      ['start', 'end'],
      ['full', 'start', 'end'],
      ['start', 'end', 'start', 'end'],
      ['full', 'full', 'full'],
    ]);
    const upload = [
      ...part('upload', canvasElement).querySelectorAll('button'),
    ];
    await expect(upload[0]?.offsetTop).toBe(upload[1]?.offsetTop);
  },
  render: () => (
    <div className="space-y-6">
      {[
        ['Save'],
        ['Save', 'Cancel'],
        ['Inspect directory', 'Check later', 'Dismiss'],
        ['Save', 'Preview', 'Print', 'Delete'],
      ].map((labels) => (
        <div className="flex w-80" data-slot="box" key={labels.length}>
          <ActionGroup fullWidth>
            {labels.map((label) => (
              <Button key={label}>{label}</Button>
            ))}
          </ActionGroup>
        </div>
      ))}
      <div className="flex w-60" data-slot="box">
        <ActionGroup fullWidth>
          <Button>Save</Button>
          <Button>Withdraw attribution</Button>
          <Button>Neither candidate</Button>
        </ActionGroup>
      </div>
      <div className="w-80" data-slot="upload">
        <ActionGroup fullWidth>
          <FileTrigger>
            <Button>Upload</Button>
          </FileTrigger>
          <Button>Cancel</Button>
        </ActionGroup>
      </div>
    </div>
  ),
};

// Pairs can fit where a row of all the buttons didn't, so turning `fullWidth`
// on measures a stacked group again.
export const FullWidthTurnedOn: Story = {
  play: async ({ canvas }) => {
    await shows('stack');
    await userEvent.click(canvas.getByRole('button', { name: 'Fill' }));
    await shows('row');
  },
  render: function TurnedOn() {
    const [isFull, setIsFull] = useState(false);
    return (
      <div className="w-60">
        <ActionGroup fullWidth={isFull}>
          <Button
            onPress={() => {
              setIsFull(true);
            }}
          >
            Fill
          </Button>
          <Button>Preview</Button>
          <Button>Print</Button>
          <Button>Delete</Button>
        </ActionGroup>
      </div>
    );
  },
};

// `size` reaches the Buttons, and `align` follows the reading direction. A
// stack fills the width whatever its alignment.
export const AlignAndSize: Story = {
  play: async ({ canvasElement }) => {
    const [center, end, rtl] = [
      ...canvasElement.querySelectorAll('[data-slot=box]'),
    ].map((box) => {
      const outer = box.getBoundingClientRect();
      const inner = part('action-group', box).getBoundingClientRect();
      return {
        left: inner.left - outer.left,
        right: outer.right - inner.right,
      };
    });
    await expect(center?.left).toBeCloseTo(center?.right ?? 0, 0);
    await expect(center?.left).toBeGreaterThan(50);
    await expect(end?.right).toBeCloseTo(0, 1);
    await expect(rtl?.left).toBeCloseTo(0, 1);
    await expect(rtl?.right).toBeGreaterThan(50);
    await expect(boxes()[0]?.height).toBe(32);
    const stack = part('action-group', part('narrow', canvasElement));
    await expect(stack.dataset.layout).toBe('stack');
    await expect(stack.firstElementChild?.clientWidth).toBeGreaterThan(110);
  },
  render: () => (
    <div className="w-120 space-y-6">
      {(['center', 'end', 'rtl'] as const).map((name) => (
        <div data-slot="box" dir={name === 'rtl' ? 'rtl' : 'ltr'} key={name}>
          <ActionGroup align={name === 'center' ? 'center' : 'end'} size="sm">
            <Button>Confirm</Button>
            <Button variant="outline">Not now</Button>
          </ActionGroup>
        </div>
      ))}
      <div className="w-30" data-slot="narrow">
        <ActionGroup align="end" size="sm">
          <Button>Confirm</Button>
          <Button variant="outline">Not now</Button>
        </ActionGroup>
      </div>
    </div>
  ),
};
