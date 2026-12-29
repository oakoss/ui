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
    // A link that only its color tells from the text around it, in light.
    const line = document.createElement('p');
    line.innerHTML =
      '<style>#told { color: #737373; text-decoration: none } .dark #told { color: #e0e0e0 }</style>Some text with <a href="#x" id="told">a link</a> inside.';
    canvasElement.append(line);
    await expect(check()).rejects.toThrow('a link');
    line.remove();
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
