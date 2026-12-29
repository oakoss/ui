import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { expectSlide } from './overlay-test';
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
    title: 'Overlays/Popover/Motion',
  });

// The panel enters from, and exits toward, 4px nearer the trigger.
export const Bottom = meta.story({
  play: async () => {
    const { panel } = await settledPopover();
    await expectSlide(panel, '0px -4px');
  },
});

export const Top = meta.story({
  args: { placement: 'top' },
  play: async () => {
    const { panel } = await settledPopover();
    await expectSlide(panel, '0px 4px');
  },
});

export const Left = meta.story({
  args: { placement: 'left' },
  play: async () => {
    const { panel } = await settledPopover();
    await expectSlide(panel, '4px');
  },
});

export const Right = meta.story({
  args: { placement: 'right' },
  play: async () => {
    const { panel } = await settledPopover();
    await expectSlide(panel, '-4px');
  },
});

export const Transition = meta.story({
  play: async () => {
    const { panel } = await settledPopover();
    const style = getComputedStyle(panel);
    await expect(style.transitionDuration).toBe('0.15s');
    await expect(style.transitionProperty).toMatch(/translate/u);
  },
});
