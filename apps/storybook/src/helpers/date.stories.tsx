import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { freezeDate } from './date';

const meta = preview.meta({ render: () => <></>, title: 'Internal/Date' });

const recent = new Date(2020, 0, 1).getTime();

// Each restore puts back the real clock, not the one before it, so a story's
// freeze over its meta's unwinds in either order.
export const Restore = meta.story({
  play: async () => {
    const outer = freezeDate(new Date(2000, 0, 1));
    const inner = freezeDate(new Date(2001, 0, 1));
    try {
      outer();
      await expect(Date.now()).toBeGreaterThan(recent);
    } finally {
      inner();
    }
    await expect(Date.now()).toBeGreaterThan(recent);
  },
});

export const InvalidDate = meta.story({
  play: async () => {
    await expect(() => freezeDate(new Date('not a date'))).toThrow(
      'freezeDate needs a valid date',
    );
  },
});
