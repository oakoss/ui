import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { expect, fireEvent, fn, userEvent, waitFor } from 'storybook/test';

import { withDocsFrame } from '#/components/docs-frame';

import { tokenColor } from './color';

const meta = {
  // Storybook paints a docs story frame with one generated class, from a
  // stylesheet that loads after app.css; this sheet stands in for it.
  beforeEach: () => {
    const storybook = new CSSStyleSheet();
    storybook.replaceSync(
      '[data-testid=frame] { background-color: rgb(255, 255, 255); color: rgb(1, 2, 3); }',
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, storybook];
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (sheet) => sheet !== storybook,
      );
    };
  },
  render: () => <div className="sbdocs sbdocs-preview" data-testid="frame" />,
  title: 'Internal/Docs frame',
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// A docs frame takes the theme's colors, so dark-theme text doesn't land
// on Storybook's white.
export const ThemeColors: Story = {
  play: async ({ canvas }) => {
    const frame = getComputedStyle(canvas.getByTestId('frame'));
    await expect(frame.backgroundColor).toBe(tokenColor('--color-background'));
    await expect(frame.color).toBe(tokenColor('--color-foreground'));
  },
};

const initialArgs = { defaultOpen: true, label: 'one' };

// A framed story as a Docs page draws it, far enough down that its lazy frame
// never loads, so the play function can stand in for the preview inside.
export const FollowsControls: Story = {
  play: async ({ canvas }) => {
    const frame = canvas.getByTitle<HTMLIFrameElement>('Follows Controls');
    const search = new URL(frame.src).searchParams;
    await expect(search.get('embed')).toBe('true');
    await expect(search.get('viewMode')).toBe('story');
    await expect(search.get('globals')).toContain('theme:dark');

    const onUpdateArgs = fn();
    const once = fn<(event: string, listener: () => void) => void>();
    Object.assign(frame.contentWindow ?? {}, {
      __STORYBOOK_ADDONS_CHANNEL__: { last: () => undefined, once },
      __STORYBOOK_PREVIEW__: { onUpdateArgs },
    });
    const update = canvas.getByRole('button', { name: 'Update' });
    await userEvent.click(update);
    await fireEvent.load(frame);
    await expect(onUpdateArgs).not.toHaveBeenCalled();
    const sent = {
      storyId: 'internal-docs-frame--follows-controls',
      updatedArgs: { defaultOpen: false, label: 'two' },
    };
    once.mock.lastCall?.[1]();
    await waitFor(() => expect(onUpdateArgs.mock.calls).toEqual([[sent]]));

    // A reloaded frame starts over, so it gets every change again.
    await fireEvent.load(frame);
    once.mock.lastCall?.[1]();
    await waitFor(() =>
      expect(onUpdateArgs.mock.calls).toEqual([[sent], [sent]]),
    );
  },
  render: function FramedStory(_, context) {
    const [args, setArgs] = useState(initialArgs);
    return (
      <>
        <button
          onClick={() => {
            setArgs({ defaultOpen: false, label: 'two' });
          }}
          type="button"
        >
          Update
        </button>
        <div className="absolute top-2500">
          {withDocsFrame(
            () => (
              <p>Inline</p>
            ),
            { ...context, args, initialArgs, parameters: {}, viewMode: 'docs' },
          )}
        </div>
      </>
    );
  },
};

// The parameter wins over args that say whether the story starts open.
export const ParameterWins: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByTitle('Parameter Wins')).toBeVisible();
    await expect(canvas.getByText(/Inline/u)).toHaveTextContent('Inline false');
  },
  render: (_, context) => (
    <div className="absolute top-2500">
      {[true, false].map((docsFrame) => (
        <div key={String(docsFrame)}>
          {withDocsFrame(
            () => (
              <p>Inline {String(docsFrame)}</p>
            ),
            {
              ...context,
              initialArgs: { defaultOpen: !docsFrame },
              parameters: { docsFrame },
              viewMode: 'docs',
            },
          )}
        </div>
      ))}
    </div>
  ),
};
