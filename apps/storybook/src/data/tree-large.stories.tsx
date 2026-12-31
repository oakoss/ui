import { Tree } from '@oakoss/ui/components/ui/data/tree/tree';
import { useState } from 'react';
import { type Key, ListLayout, Virtualizer } from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { nextFrame, wait } from '#/helpers/announcer';
import { clickReal } from '#/helpers/pointer';

import preview from '../../.storybook/preview';
import { type Folder, FolderItem } from './tree-demo';

const meta = preview.meta({
  component: Tree,
  title: 'Data display/Tree large',
});

const row = (name: string) => screen.getByRole('row', { name });

const many: Folder[] = Array.from({ length: 100 }, (_, box) => ({
  id: `box-${String(box)}`,
  items: Array.from({ length: 99 }, (__, page) => ({
    id: `page-${String(box)}-${String(page)}`,
    label: `Box ${String(box)}, page ${String(page)}`,
  })),
  label: `Box ${String(box)}`,
}));

const latest: { rows: object[] } = { rows: [] };

class WatchedLayout extends ListLayout<object> {
  override update(...args: Parameters<ListLayout<object>['update']>) {
    super.update(...args);
    if (this.virtualizer) latest.rows = [...this.virtualizer.collection];
  }
}

function LargePicker() {
  const [selected, setSelected] = useState(() => new Set<Key>(['page-50-5']));
  return (
    <Virtualizer
      layout={WatchedLayout}
      layoutOptions={{ estimatedRowSize: 32 }}
    >
      <Tree
        aria-label="Boxes"
        className="block h-96 max-w-72 overflow-y-auto"
        defaultExpandedKeys={many.slice(0, 50).map(({ id }) => id)}
        items={many}
        onSelectionChange={setSelected}
        selectedKeys={selected}
        selectionMode="multiple"
      >
        {(folder) => <FolderItem folder={folder} />}
      </Tree>
    </Virtualizer>
  );
}

// It opens to the page selected at first, far down, and a choice there makes
// no other rows again.
export const LargeList = meta.story({
  play: async () => {
    await waitFor(
      async () => {
        const box = screen.getByRole('treegrid').getBoundingClientRect();
        const { bottom, top } = row('Box 50, page 5').getBoundingClientRect();
        await expect(top).toBeGreaterThanOrEqual(box.top);
        await expect(bottom).toBeLessThanOrEqual(box.bottom);
      },
      { timeout: 3000 },
    );
    await expect(screen.getAllByRole('row').length).toBeLessThan(100);
    // It scrolls over a few frames.
    await wait(300);
    const before = new Set(latest.rows);
    await clickReal(row('Box 50, page 6'));
    await waitFor(() =>
      expect(row('Box 50, page 6')).toHaveAttribute('aria-selected', 'true'),
    );
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(row('Box 50, page 7')).toHaveFocus());
    // Drawn inside the row, or the tree's edges would cut it off.
    await expect(getComputedStyle(row('Box 50, page 7')).outlineOffset).toBe(
      '-3px',
    );
    await userEvent.keyboard(' ');
    await waitFor(() =>
      expect(row('Box 50, page 7')).toHaveAttribute('aria-selected', 'true'),
    );
    await nextFrame();
    await expect(before.size).toBeGreaterThan(5000);
    const made = latest.rows.filter((each) => !before.has(each));
    await expect(made.length).toBeLessThan(5);
  },
  render: () => <LargePicker />,
});
