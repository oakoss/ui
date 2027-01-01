import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { checkThemeContrast, lastChecked } from './theme-contrast';

const meta = preview.meta({
  render: () => <p>Checked in other themes</p>,
  title: 'Helpers/Theme Contrast',
});

const check = (globals = {}) =>
  checkThemeContrast({
    globals,
    id: 'direct',
    parameters: { a11y: { test: 'error' } },
  });

const isOn = import.meta.env.VITE_CHECK_THEMES === 'true';

// Text that reads in light and not in dark fails, and the page is light again.
export const Catches = meta.story({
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
});

// Text faded by a fixed share reads in the default theme, light and dark, and
// not in Catppuccin. A story that chooses its own family keeps it.
export const CatchesFadedText = meta.story({
  play: async ({ canvasElement }) => {
    if (!isOn) return;
    const text = document.createElement('p');
    text.textContent = 'Lost in Catppuccin';
    text.style.color =
      'color-mix(in oklab, var(--foreground) 65%, transparent)';
    canvasElement.append(text);
    await expect(check()).rejects.toThrow(
      /^Low contrast in Catppuccin, in 1 places/u,
    );
    await expect(check({ family: 'zinc' })).resolves.toBeUndefined();
    text.remove();
    await expect(document.documentElement).not.toHaveAttribute('data-family');
  },
});

// The preview ran the check on the story before this one.
export const RunsAfterEachStory = meta.story({
  play: async () => {
    if (isOn) {
      await expect(lastChecked()).toBe(
        'helpers-theme-contrast--catches-faded-text',
      );
    }
  },
});
