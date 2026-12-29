import { I18nProvider } from 'react-aria-components';
import { expect, screen } from 'storybook/test';

import preview from '../../.storybook/preview';
import { visible } from './dialog-demo';
import {
  expectEdge,
  px,
  settledPanel,
  SheetDemo,
  type SheetDemoProps,
} from './sheet-demo';

const meta = preview
  .type<{ args: SheetDemoProps }>()
  .meta({
    args: { defaultOpen: true },
    render: (args) => <SheetDemo {...args} />,
    title: 'Overlays/Sheet/Layout',
  });

export const Start = meta.story({
  args: { side: 'start' },
  play: async () => {
    await expectEdge('left');
  },
});

// In a right-to-left page, end is the left edge and start the right.
export const RightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: async () => {
    await expectEdge('left');
  },
});

export const StartRightToLeft = meta.story({
  args: { side: 'start' },
  globals: { locale: 'ar-EG' },
  play: async () => {
    await expectEdge('right');
  },
});

// The page's `dir` wins where React Aria's locale disagrees with it, as with
// no I18nProvider and a browser set to Arabic.
export const DirectionMismatch = meta.story({
  play: async () => {
    await expectEdge('right');
  },
  render: (args) => (
    <I18nProvider locale="ar-EG">
      <SheetDemo {...args} />
    </I18nProvider>
  ),
});

export const Small = meta.story({
  args: { size: 'sm' },
  play: async () => {
    const { box, panel } = await settledPanel();
    await expect(panel).toHaveAttribute('data-size', 'sm');
    await expect(box.width).toBe(320);
  },
});

export const Large = meta.story({
  args: { size: 'lg' },
  play: async () => {
    const { box } = await settledPanel();
    await expect(box.width).toBe(512);
  },
});

// A bottom sheet spans the width, fits its content, and rounds its top
// corners.
export const Bottom = meta.story({
  args: { rows: 3, side: 'bottom' },
  play: async () => {
    const { box, panel } = await expectEdge('bottom');
    const style = getComputedStyle(panel);
    await expect(box.top).toBeGreaterThan(0);
    await expect(box.width).toBe(innerWidth);
    await expect(style.borderTopLeftRadius).not.toBe('0px');
    await expect(style.borderBottomLeftRadius).toBe('0px');
  },
});

export const Top = meta.story({
  args: { rows: 3, side: 'top' },
  play: async () => {
    const { box, panel } = await expectEdge('top');
    await expect(box.bottom).toBeLessThan(innerHeight);
    await expect(box.width).toBe(innerWidth);
    await expect(getComputedStyle(panel).borderBottomLeftRadius).not.toBe(
      '0px',
    );
  },
});

// Long content stops at the viewport and scrolls inside.
export const TallTop = meta.story({
  args: { side: 'top' },
  play: async () => {
    const { box } = await settledPanel();
    await expect(Math.round(box.height)).toBe(innerHeight);
    await visible(screen.getByRole('button', { name: 'Done' }));
  },
});

export const TallBottom = meta.story({
  args: { side: 'bottom' },
  play: async () => {
    const { box } = await settledPanel();
    await expect(Math.round(box.height)).toBe(innerHeight);
    await visible(screen.getByRole('button', { name: 'Done' }));
  },
});

// Without SheetBody, the footer still sits at the bottom of the panel.
export const FooterAtBottom = meta.story({
  args: { rows: 3, withBody: false },
  play: async () => {
    const { box, panel } = await settledPanel();
    const done = screen.getByRole('button', { name: 'Done' });
    const style = getComputedStyle(panel);
    const inset = px(style.paddingBottom) + px(style.borderBottomWidth);
    await expect(
      Math.round(box.bottom - inset - done.getBoundingClientRect().bottom),
    ).toBe(0);
  },
});

// Below 31.25rem the body stops scrolling on its own and the panel scrolls
// instead, keeping its bottom padding.
export const ShortScreen = meta.story({
  play: async () => {
    const { overlay, panel } = await settledPanel();
    overlay.style.setProperty('--visual-viewport-height', '400px');
    await expect(panel.getBoundingClientRect().height).toBe(400);
    panel.scrollTop = panel.scrollHeight;
    const done = screen.getByRole('button', { name: 'Done' });
    const gap =
      panel.getBoundingClientRect().bottom -
      done.getBoundingClientRect().bottom;
    await expect(gap).toBeGreaterThanOrEqual(
      px(getComputedStyle(panel).paddingBottom),
    );
  },
});

export const SlideIn = meta.story({
  play: async () => {
    const { panel } = await settledPanel();
    const style = getComputedStyle(panel);
    await expect(style.transitionDuration).toBe('0.2s');
    await expect(style.transitionProperty).toMatch(/translate|transform/u);
  },
});
