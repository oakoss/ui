import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { checkDarkContrast, lastChecked } from './dark-contrast';

const meta = {
  render: () => <p>Checked in dark</p>,
  title: 'Helpers/Dark Contrast',
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const check = () =>
  checkDarkContrast({
    globals: {},
    id: 'direct',
    parameters: { a11y: { test: 'error' } },
  });

const isOn = import.meta.env.VITE_CHECK_DARK === 'true';

// Text that reads in light and not in dark fails, and the page is light again.
export const Catches: Story = {
  play: async ({ canvasElement }) => {
    if (!isOn) return;
    await expect(check()).resolves.toBeUndefined();
    const text = document.createElement('p');
    text.textContent = 'Lost in dark';
    text.style.color = 'black';
    canvasElement.append(text);
    await expect(check()).rejects.toThrow('Lost in dark');
    text.remove();
    await expect(document.documentElement).not.toHaveClass('dark');
  },
};

// The preview ran the check on the story before this one.
export const RunsAfterEachStory: Story = {
  play: async () => {
    if (isOn) {
      await expect(lastChecked()).toBe('helpers-dark-contrast--catches');
    }
  },
};
