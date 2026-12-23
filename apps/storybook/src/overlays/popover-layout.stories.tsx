import type { Meta, StoryObj } from '@storybook/react-vite';

import { PopoverContent } from '@oakoss/ui/components/ui/overlays/popover';
import { useRef, useState } from 'react';
import { expect, screen, userEvent } from 'storybook/test';

import { closed } from './dialog-demo';
import { driftAsTriggerMoves, expectIdle, settled, wait } from './overlay-test';
import {
  PopoverDemo,
  type PopoverDemoProps,
  settledPopover,
} from './popover-demo';

const meta = {
  args: { defaultOpen: true },
  render: (args) => <PopoverDemo {...args} />,
  title: 'Overlays/Popover/Layout',
} satisfies Meta<PopoverDemoProps>;

export default meta;

type Story = StoryObj<typeof meta>;

function arrowRotation() {
  return arrowStyle().rotate;
}

function arrowStyle() {
  const svg = document.querySelector('[data-slot=popover-arrow] svg');
  if (!(svg instanceof SVGElement)) throw new TypeError('No arrow');
  return getComputedStyle(svg);
}

// With an arrow the panel sits 12px out, and the arrow, filled like the panel,
// points at the trigger.
export const Arrow: Story = {
  args: { showArrow: true },
  play: async () => {
    const { box, panel, trigger } = await settledPopover();
    await expect(Math.round(box.top - trigger.bottom)).toBe(12);
    await expect(arrowRotation()).toBe('180deg');
    await expect(arrowStyle().fill).toBe(
      getComputedStyle(panel).backgroundColor,
    );
  },
};

export const ArrowOnLeft: Story = {
  args: { placement: 'left', showArrow: true },
  play: async () => {
    const { box, trigger } = await settledPopover();
    await expect(Math.abs(trigger.left - box.right - 12)).toBeLessThan(1);
    await expect(arrowRotation()).toBe('-90deg');
  },
};

export const ArrowOnTop: Story = {
  args: { placement: 'top', showArrow: true },
  play: async () => {
    const { box, trigger } = await settledPopover();
    await expect(Math.round(trigger.top - box.bottom)).toBe(12);
    await expect(arrowRotation()).toBe('none');
  },
};

// React Aria resolves `start` from the locale: right of the trigger in a
// right-to-left locale.
export const StartRightToLeft: Story = {
  args: { placement: 'start', showArrow: true },
  globals: { locale: 'ar-EG' },
  play: async () => {
    const { box, panel, trigger } = await settledPopover();
    await expect(panel).toHaveAttribute('data-placement', 'right');
    // React Aria rounds the position; the trigger's edge is fractional.
    await expect(Math.abs(box.left - trigger.right - 12)).toBeLessThan(1);
    await expect(arrowRotation()).toBe('90deg');
  },
};

// Tall content scrolls inside PopoverBody while the header stays put.
export const ScrollingBody: Story = {
  args: { rows: 60 },
  play: async () => {
    const { box, dialog, panel } = await settledPopover();
    const body = dialog.querySelector('[data-slot=dialog-body]');
    if (!(body instanceof HTMLElement)) throw new TypeError('No body');
    await expect(box.bottom).toBeLessThanOrEqual(innerHeight);
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    await expect(panel.scrollHeight).toBe(panel.clientHeight);
    // The body spans the dialog, so its focus ring isn't clipped and the
    // dialog itself doesn't scroll.
    body.focus();
    await expect(dialog.scrollWidth).toBe(dialog.clientWidth);
    await expect(dialog.scrollHeight).toBe(dialog.clientHeight);
    const bodyBox = body.getBoundingClientRect();
    const dialogBox = dialog.getBoundingClientRect();
    await expect(bodyBox.left).toBeGreaterThanOrEqual(dialogBox.left);
    await expect(bodyBox.right).toBeLessThanOrEqual(dialogBox.right);
    body.scrollTop = body.scrollHeight;
    await expect(
      screen.getByRole('heading', { name: 'Dimensions' }),
    ).toBeVisible();
  },
};

// Without PopoverBody, the whole popover scrolls inside the space React Aria
// gives it; tabbing to a control inside scrolls it into view.
export const TallWithoutBody: Story = {
  args: { rows: 60, withBody: false },
  play: async () => {
    const { box, dialog } = await settledPopover();
    await expect(box.bottom).toBeLessThanOrEqual(innerHeight);
    await userEvent.tab();
    const apply = screen.getByRole('button', { name: 'Apply' });
    await expect(apply).toHaveFocus();
    await expect(dialog.scrollTop).toBeGreaterThan(0);
    await expect(apply.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      dialog.getBoundingClientRect().bottom,
    );
  },
};

// The popover slides along with its trigger, keeping its scroll position, and
// stops watching once closed.
export const FollowsTrigger: Story = {
  args: { placement: 'left', rows: 30, withBody: false },
  play: async () => {
    const { dialog, panel } = await settledPopover();
    const trigger = document.querySelector('[data-slot=button]');
    if (!(trigger instanceof HTMLElement)) throw new TypeError('No trigger');
    dialog.style.maxHeight = '150px';
    dialog.scrollTop = 20;
    await wait(100);
    await expect(await driftAsTriggerMoves(panel, trigger)).toEqual({
      across: 0,
      down: 0,
      resized: 0,
    });
    await expect(dialog.scrollTop).toBe(20);
    await userEvent.keyboard('{Escape}');
    await closed();
    await expectIdle();
  },
};

// A popover with its own anchor, in a positioned body that moves and grows, moves
// once, even as its style changes, and stays put while the anchor is gone.
export const FollowsOwnAnchor: Story = {
  beforeEach: () => {
    document.body.style.position = 'relative';
    return () => {
      document.body.style.position = '';
      document.body.style.marginTop = '';
    };
  },
  play: async ({ canvas }) => {
    const note = await screen.findByText('Beside its anchor.');
    const panel = note.closest('[data-slot=popover-content]');
    if (!(panel instanceof HTMLElement)) throw new TypeError('No panel');
    await settled(panel);
    const gap = async () => {
      await wait(200);
      const anchor = canvas.getByText('Anchor').getBoundingClientRect();
      return Math.round(panel.getBoundingClientRect().bottom - anchor.top);
    };
    const rest = await gap();
    document.body.style.marginTop = '80px';
    await userEvent.click(canvas.getByText('Shift'));
    await expect(await gap()).toBe(rest);
    const { top } = panel.getBoundingClientRect();
    await userEvent.click(canvas.getByText('Hide'));
    await wait(100);
    await expect(panel.getBoundingClientRect().top).toBe(top);
    await userEvent.click(canvas.getByText('Show'));
    await expect(await gap()).toBe(rest);
  },
  render: function Render() {
    const anchorRef = useRef<HTMLSpanElement>(null);
    const [step, setStep] = useState<'hidden' | 'rest' | 'shifted'>('rest');
    return (
      <>
        <button onClick={() => setStep('shifted')} type="button">
          Shift
        </button>
        <button onClick={() => setStep('hidden')} type="button">
          Hide
        </button>
        <button onClick={() => setStep('shifted')} type="button">
          Show
        </button>
        <div className={step === 'rest' ? 'h-40' : 'h-50'} />
        {step === 'hidden' ? null : <span ref={anchorRef}>Anchor</span>}
        <PopoverContent
          isNonModal
          isOpen
          placement="top start"
          // oxlint-disable-next-line shadcn/no-inline-styles -- a consumer's own style change is what's tested
          style={{ opacity: step === 'shifted' ? 0.9 : 1 }}
          triggerRef={anchorRef}
        >
          <p>Beside its anchor.</p>
        </PopoverContent>
      </>
    );
  },
};

// Windows High Contrast drops the ring and shadow, so the panel keeps a border
// and the arrow takes system colors.
export const ForcedColors: Story = {
  args: { showArrow: true },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const { panel } = await settledPopover();
    const style = getComputedStyle(panel);
    await expect(style.borderTopWidth).toBe('1px');
    const svg = document.querySelector('[data-slot=popover-arrow] svg');
    if (!(svg instanceof SVGElement)) throw new TypeError('No arrow');
    const arrow = getComputedStyle(svg);
    await expect(arrow.fill).toBe(style.backgroundColor);
    await expect(arrow.stroke).toBe(style.borderTopColor);
  },
  tags: ['forced-colors'],
};
