import { PopoverContent } from '@oakoss/ui/components/ui/overlays/popover';
import { useRef, useState } from 'react';
import { expect, screen, userEvent } from 'storybook/test';

import preview from '../../.storybook/preview';
import { closed } from './dialog-demo';
import { driftAsTriggerMoves, expectIdle, settled, wait } from './overlay-test';
import {
  PopoverDemo,
  type PopoverDemoProps,
  settledPopover,
} from './popover-demo';

const meta = preview
  .type<{ args: PopoverDemoProps }>()
  .meta({
    args: { defaultOpen: true },
    render: (args) => <PopoverDemo {...args} />,
    title: 'Overlays/Popover/Layout',
  });

const screenTop = 20;

function arrowRotation() {
  return arrowStyle().rotate;
}

function arrowStyle() {
  const svg = document.querySelector('[data-slot=popover-arrow] svg');
  if (!(svg instanceof SVGElement)) throw new TypeError('No arrow');
  return getComputedStyle(svg);
}

function belowPanel(panel: HTMLElement) {
  return Math.round(visibleBottom() - panel.getBoundingClientRect().bottom);
}

// Safari's offsetTop can be far from where the screen is on a scrolled page. The
// fakes sit on the prototype, under the correction PopoverContent makes. A Docs
// page would run this once for all its stories, which share one document.
function fakeSafari(
  viewMode: string,
  fakes: { offsetTop: number; scale: number },
) {
  if (viewMode === 'docs') return undefined;
  const height = innerHeight - 100;
  const values = { ...fakes, height };
  const originals = Object.getOwnPropertyDescriptors(VisualViewport.prototype);
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(VisualViewport.prototype, key, {
      configurable: true,
      get: () => value,
    });
  }
  Object.defineProperty(VisualViewport.prototype, 'pageTop', {
    configurable: true,
    get: () => scrollY + screenTop,
  });
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    value: 'AppleWebKit/605.1.15 Version/27.0 Mobile Safari/604.1',
  });
  document.body.style.paddingBlock = '1000px';
  return () => {
    Object.defineProperties(VisualViewport.prototype, originals);
    Reflect.deleteProperty(navigator, 'userAgent');
    document.body.style.paddingBlock = '';
    scrollTo(0, 0);
  };
}

async function openScrolled(button: HTMLElement, top = 300) {
  scrollBy(0, button.getBoundingClientRect().top - top);
  await wait(50);
  await userEvent.click(button);
  return settledPopover();
}

function visibleBottom() {
  return screenTop + (visualViewport?.height ?? 0);
}

// With an arrow the panel sits 12px out, and the arrow, filled like the panel,
// points at the trigger.
export const Arrow = meta.story({
  args: { showArrow: true },
  play: async () => {
    const { box, panel, trigger } = await settledPopover();
    await expect(Math.round(box.top - trigger.bottom)).toBe(12);
    await expect(arrowRotation()).toBe('180deg');
    await expect(arrowStyle().fill).toBe(
      getComputedStyle(panel).backgroundColor,
    );
  },
});

export const ArrowOnLeft = meta.story({
  args: { placement: 'left', showArrow: true },
  play: async () => {
    const { box, trigger } = await settledPopover();
    await expect(Math.abs(trigger.left - box.right - 12)).toBeLessThan(1);
    await expect(arrowRotation()).toBe('-90deg');
  },
});

export const ArrowOnTop = meta.story({
  args: { placement: 'top', showArrow: true },
  play: async () => {
    const { box, trigger } = await settledPopover();
    await expect(Math.round(trigger.top - box.bottom)).toBe(12);
    await expect(arrowRotation()).toBe('none');
  },
});

// React Aria resolves `start` from the locale: right of the trigger in a
// right-to-left locale.
export const StartRightToLeft = meta.story({
  args: { placement: 'start', showArrow: true },
  globals: { locale: 'ar-EG' },
  play: async () => {
    const { box, panel, trigger } = await settledPopover();
    await expect(panel).toHaveAttribute('data-placement', 'right');
    // React Aria rounds the position; the trigger's edge is fractional.
    await expect(Math.abs(box.left - trigger.right - 12)).toBeLessThan(1);
    await expect(arrowRotation()).toBe('90deg');
  },
});

// Tall content scrolls inside PopoverBody while the header stays put.
export const ScrollingBody = meta.story({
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
});

// Without PopoverBody, the whole popover scrolls inside the space React Aria
// gives it; tabbing to a control inside scrolls it into view.
export const TallWithoutBody = meta.story({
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
    // Placing it again, as a phone's keyboard makes it do, keeps the scroll.
    const { scrollTop } = dialog;
    await wait(100);
    dispatchEvent(new Event('resize'));
    await wait(100);
    await expect(dialog.scrollTop).toBe(scrollTop);
  },
});

// The popover slides along with its trigger, keeping its scroll position, and
// stops watching once closed.
export const FollowsTrigger = meta.story({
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
});

// In a zoomed Safari on a scrolled page, a popover fills the space it opens into,
// and one beside its trigger moves up to fit.
export const FitsZoomedPage = meta.story({
  args: { containerPadding: 30, defaultOpen: false, rows: 60 },
  beforeEach: ({ viewMode }) =>
    fakeSafari(viewMode, { offsetTop: -2000, scale: 1.15 }),
  play: async ({ canvas }) => {
    const { panel } = await openScrolled(canvas.getByRole('button'));
    await expect(belowPanel(panel)).toBe(30);
    dispatchEvent(new Event('resize'));
    await wait(100);
    await expect(belowPanel(panel)).toBe(30);
    await userEvent.keyboard('{Escape}');
    await closed();
  },
});

// With the on-screen keyboard open, one opening upwards fills the space above.
export const FitsAboveKeyboard = meta.story({
  args: { defaultOpen: false, placement: 'top', rows: 60, shouldFlip: false },
  beforeEach: ({ viewMode }) =>
    fakeSafari(viewMode, { offsetTop: 2000, scale: 1 }),
  play: async ({ canvas }) => {
    const { box } = await openScrolled(canvas.getByRole('button'));
    await expect(Math.round(box.top)).toBe(screenTop + 12);
    await userEvent.keyboard('{Escape}');
    await closed();
  },
});

export const FitsZoomedPageBeside = meta.story({
  args: {
    defaultOpen: false,
    maxHeight: 200,
    placement: 'right top',
    rows: 60,
    showArrow: true,
  },
  beforeEach: ({ viewMode }) =>
    fakeSafari(viewMode, { offsetTop: -2000, scale: 1.15 }),
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button');
    const { panel } = await openScrolled(button, visibleBottom() - 60);
    await expect(panel.offsetHeight).toBe(200);
    const arrow = panel.querySelector('[data-slot=popover-arrow]');
    const arrowBox = arrow?.getBoundingClientRect() ?? new DOMRect();
    const buttonBox = button.getBoundingClientRect();
    await expect(arrowBox.top).toBeGreaterThan(buttonBox.top);
    await expect(arrowBox.bottom).toBeLessThan(buttonBox.bottom);
    await expect(belowPanel(panel)).toBe(12);
    await userEvent.keyboard('{Escape}');
    await closed();
  },
});

// A popover with its own anchor, in a positioned body that moves and grows, moves
// once, even as its style changes, and stays put while the anchor is gone.
export const FollowsOwnAnchor = meta.story({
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
});

// Windows High Contrast drops the ring and shadow, so the panel keeps a border
// and the arrow takes system colors.
export const ForcedColors = meta.story({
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
});
