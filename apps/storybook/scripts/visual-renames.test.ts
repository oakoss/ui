import { describe, expect, test } from 'vitest';

import { pair, storyImages } from './visual-renames.mjs';

const head = {
  'data-chart-default': 'Data/Chart/Default',
  'data-data-table-phone': 'Data/Data Table/Phone',
  'data-data-table-status-loading': 'Data/Data Table/Loading',
  'feedback-toast-behavior-default': 'Feedback/Toast/Default',
};
const base = {
  'data-data-table-pagination-phone': 'Data/Data Table/Phone',
  'data-data-table-states-loading': 'Data/Data Table/Loading',
  'feedback-toast-default': 'Feedback/Toast/Default',
};

describe('pair', () => {
  test('pairs a story moved to another title', () => {
    expect(
      pair(
        ['light/data-data-table-status-loading.png'],
        ['light/data-data-table-states-loading.png'],
        head,
        base,
      ),
    ).toEqual({
      pairs: [
        {
          file: 'light/data-data-table-status-loading.png',
          old: 'light/data-data-table-states-loading.png',
        },
      ],
      unpaired: [],
    });
  });

  test('pairs only within a project', () => {
    const { pairs, unpaired } = pair(
      ['dark/data-data-table-status-loading.png'],
      ['light/data-data-table-states-loading.png'],
      head,
      base,
    );
    expect(pairs).toEqual([]);
    expect(unpaired).toHaveLength(2);
  });

  test('leaves a story two new images share unpaired', () => {
    const { pairs, unpaired } = pair(
      ['light/data-data-table-phone.png', 'light/data-data-table-phone.png'],
      ['light/data-data-table-pagination-phone.png'],
      head,
      base,
    );
    expect(pairs).toEqual([]);
    expect(unpaired).toHaveLength(3);
  });

  test('keeps the same export in another component apart', () => {
    const { pairs, unpaired } = pair(
      ['light/data-chart-default.png'],
      ['light/feedback-toast-default.png'],
      head,
      base,
    );
    expect(pairs).toEqual([]);
    expect(unpaired).toEqual([
      'new/light/data-chart-default.png',
      'deleted/light/feedback-toast-default.png',
    ]);
  });

  test('leaves an image no story names, or that is not a png, unpaired', () => {
    expect(
      pair(
        ['light/unknown.png', 'light/feedback-toast-behavior-default.webp'],
        [],
        head,
        base,
      ).unpaired,
    ).toEqual([
      'new/light/unknown.png',
      'new/light/feedback-toast-behavior-default.webp',
    ]);
  });
});

describe('storyImages', () => {
  test("names each exported story by the meta's own title", () => {
    expect(
      storyImages(
        `
        const meta = {
          args: { title: 'Visitors by month' },
          title: 'Data/Data Table/Status',
        } satisfies Meta<typeof DataTable>;
        export default meta;
        const shared = { title: 'Shared' };
        export const LinkedRowOnLaterPage: Story = {};
        const helper = 1;
      `,
        'status.stories.tsx',
      ),
    ).toEqual({
      'data-data-table-status-linked-row-on-later-page':
        'Data/Data Table/LinkedRowOnLaterPage',
    });
  });

  test('reads the title from preview.meta', () => {
    expect(
      storyImages(
        `
        const meta = preview.type<{ args: Args }>().meta({
          component: Toggle,
          title: 'Inputs/Toggle',
        });
        export const Default = meta.story({ args: { title: 'Bold' } });
      `,
        'toggle.stories.tsx',
      ),
    ).toEqual({ 'inputs-toggle-default': 'Inputs/Toggle/Default' });
  });

  test('throws without a literal meta title', () => {
    expect(() =>
      storyImages('const meta = { title: prefix + name };', 'a.stories.tsx'),
    ).toThrow('a.stories.tsx has no literal meta title');
  });
});
