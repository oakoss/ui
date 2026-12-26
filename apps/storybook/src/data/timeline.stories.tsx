import type { Meta, StoryObj } from '@storybook/react-vite';

import * as Icon from '@oakoss/ui/components/icons';
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineItem,
  TimelineMarker,
} from '@oakoss/ui/components/ui/data/timeline';
import { expect, within } from 'storybook/test';

import { part } from '#/helpers/parts';
import { phoneViewport } from '#/helpers/viewport';

const meta = {
  component: Timeline,
  render: () => (
    <Timeline aria-label="Alex Bell" className="max-w-md">
      <TimelineItem line="dashed">
        <TimelineDate>1891</TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p>Birth</p>
          <p>The family tree gives a year. The day and place are unknown.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem line="none">
        <TimelineDate>about 1904</TimelineDate>
        <TimelineMarker variant="outline" />
        <TimelineContent>Moved to Nashville, probably</TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>between November 1909 and January 1912</TimelineDate>
        <TimelineMarker>
          <Icon.Check />
        </TimelineMarker>
        <TimelineContent>Listed as a clerk</TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>1950</TimelineDate>
        <TimelineMarker />
        <TimelineContent>Death</TimelineContent>
      </TimelineItem>
    </Timeline>
  ),
  title: 'Data/Timeline',
} satisfies Meta<typeof Timeline>;

export default meta;

type Story = StoryObj<typeof meta>;

// The line's two parts in an item: above its marker, and on to the next item.
function lines(item: Element) {
  const [column] = item.querySelectorAll('[aria-hidden=true]');
  if (!column) throw new Error('No marker');
  const read = (pseudo: '::after' | '::before') => {
    const style = getComputedStyle(column, pseudo);
    return {
      height: Number(style.height.replace('px', '')),
      style: style.borderInlineStartStyle,
    };
  };
  return { above: read('::before'), below: read('::after'), column };
}

// A named, ordered list read date first, with the markers hidden. Its line runs
// unbroken from marker to marker, in the style each item sets for the next.
export const Default: Story = {
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list', { name: 'Alex Bell' });
    const items = within(list).getAllByRole('listitem');
    await expect(items[1]).toHaveTextContent(
      'about 1904Moved to Nashville, probably',
    );
    const styles = items.map((item) => {
      const { above, below } = lines(item);
      return [above.style, below.style];
    });
    await expect(styles).toEqual([
      ['none', 'dashed'],
      ['dashed', 'none'],
      ['none', 'solid'],
      ['solid', 'none'],
    ]);
    for (const item of items) {
      const { above, below, column } = lines(item);
      const marker = column.firstElementChild?.getBoundingClientRect();
      const { height, top } = item.getBoundingClientRect();
      const filled = above.height + (marker?.height ?? 0) + below.height;
      await expect(filled).toBeCloseTo(height, 0);
      // Every marker centers on the first line of text.
      const center = (marker?.top ?? 0) + (marker?.height ?? 0) / 2;
      await expect(center - top).toBeCloseTo(12, 0);
    }
  },
};

// Long dates wrap in their column, at 200% text too, so the page never scrolls
// sideways, and a solid dot stays solid.
export const Phone: Story = {
  globals: phoneViewport,
  play: async ({ canvas }) => {
    const root = document.documentElement;
    const range = canvas.getByText(/between November/u);
    try {
      for (const size of ['', '200%']) {
        root.style.fontSize = size;
        await expect(root.scrollWidth).toBe(root.clientWidth);
        await expect(range.scrollWidth).toBeLessThanOrEqual(range.clientWidth);
        await expect(range.offsetWidth).toBeLessThan(root.clientWidth / 2);
        const dot = part('timeline-marker');
        const { borderTopWidth, width } = getComputedStyle(dot);
        const border = Number(borderTopWidth.replace('px', ''));
        await expect(border * 2).toBe(Number(width.replace('px', '')));
      }
    } finally {
      root.style.fontSize = '';
    }
  },
};

export const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const date = canvas.getByText('1891').getBoundingClientRect();
    const event = canvas.getByText('Birth').getBoundingClientRect();
    await expect(date.left).toBeGreaterThan(event.right);
  },
};

// A dot an app enlarges stays solid, though forced colors drop backgrounds.
export const ForcedColors: Story = {
  play: async () => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const { backgroundColor, borderTopColor } = getComputedStyle(
      part('timeline-marker'),
    );
    await expect(backgroundColor).toBe(borderTopColor);
  },
  render: () => (
    <Timeline aria-label="Alex Bell">
      <TimelineItem>
        <TimelineMarker className="size-4" />
        <TimelineContent>Birth</TimelineContent>
      </TimelineItem>
    </Timeline>
  ),
  tags: ['forced-colors'],
};

// A list inside an event keeps its own lines and spacing.
export const Nested: Story = {
  play: async ({ canvas }) => {
    const [first, second] = within(
      canvas.getByRole('list', { name: 'Household' }),
    ).getAllByRole('listitem');
    if (!first || !second) throw new Error('No items');
    await expect(lines(first).above.style).toBe('none');
    await expect(lines(first).below.style).toBe('solid');
    await expect(lines(second).below.style).toBe('none');
    await expect(first.offsetHeight).toBe(second.offsetHeight + 32);
  },
  render: () => (
    <Timeline aria-label="Rose Bell" className="max-w-md">
      <TimelineItem line="dashed">
        <TimelineMarker />
        <TimelineContent>Birth</TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineMarker />
        <TimelineContent>
          <Timeline aria-label="Household">
            <TimelineItem>
              <TimelineMarker />
              <TimelineContent>Ruth born</TimelineContent>
            </TimelineItem>
            <TimelineItem>
              <TimelineMarker />
              <TimelineContent>Henry born</TimelineContent>
            </TimelineItem>
          </Timeline>
        </TimelineContent>
      </TimelineItem>
    </Timeline>
  ),
};
