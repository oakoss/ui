import * as Icon from '@oakoss/ui/components/icons';
import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { I18nProvider } from 'react-aria-components';
import { expect, screen, waitFor } from 'storybook/test';

import { part } from '#/helpers/parts';
import { hoverReal } from '#/helpers/pointer';
import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import { names } from '../foundations/strings-names';
import { FolderPicker } from './tree-demo';

const meta = preview.meta({
  component: FolderPicker,
  title: 'Data display/Tree',
});

const row = (name: string) => screen.getByRole('row', { name });

const expanded = ['family', 'letters', 'county'];

const noChange = () => undefined;

export const Default = meta.story({
  args: { defaultExpandedKeys: expanded, defaultSelected: ['ruth'] },
  play: async () => {
    const letter = row('Letters to Ruth');
    await expect(letter).toHaveAttribute('aria-selected', 'true');
    await expect(letter).toHaveAttribute('aria-level', '3');
    // More than the fill, which is faint.
    await expect(part('tree-row-marker', letter)).toHaveAttribute(
      'data-marker',
      'selected',
    );
    await expect(row('Letters')).toHaveAccessibleDescription('12');
    await expect(row('County records')).toHaveAccessibleDescription(
      'Shared with the county',
    );
  },
});

// Its count stays readable there too, which the contrast checks look at.
export const HoverSelected = meta.story({
  args: { defaultExpandedKeys: expanded, defaultSelected: ['letters'] },
  play: async () => {
    const letters = row('Letters');
    const fill = () => getComputedStyle(letters).backgroundColor;
    const atRest = fill();
    await hoverReal(letters);
    await waitFor(() => expect(letters).toHaveAttribute('data-hovered'));
    await expect(fill()).not.toBe(atRest);
  },
});

// In place of the bar.
export const Checkmark = meta.story({
  args: {
    defaultExpandedKeys: expanded,
    defaultSelected: ['ruth'],
    showCheckmark: true,
  },
  play: async () => {
    const letter = row('Letters to Ruth');
    await expect(part('tree-item-check', letter)).toBeVisible();
    await expect(
      letter.querySelector('[data-slot=tree-row-marker]'),
    ).toBeNull();
  },
});

export const Multiple = meta.story({
  args: {
    defaultExpandedKeys: expanded,
    defaultSelected: ['letters', 'anna', 'maps'],
    hasMenu: true,
    selectionMode: 'multiple',
  },
});

export const States = meta.story({
  render: () => (
    <Tree
      aria-label="Files"
      className="max-w-72"
      defaultExpandedKeys={['loading', 'failed', 'stuck', 'empty']}
      onSelectionChange={noChange}
      selectedKeys={['chosen']}
      selectionMode="multiple"
    >
      <TreeItem id="loading" label="Loading" loadingState="loading" />
      <TreeItem
        id="failed"
        label="Failed"
        loadingState="error"
        onRetry={noChange}
      />
      <TreeItem id="stuck" label="Failed for good" loadingState="error" />
      <TreeItem id="empty" isEmpty label="Empty" />
      <TreeItem id="chosen" label="Chosen" media={<Icon.File />} />
      <TreeItem id="fixed" isSelectable={false} label="Not for choosing" />
      <TreeItem id="disabled" isDisabled label="Disabled" />
    </Tree>
  ),
});

// Closed after it opened to what's selected.
export const HoldsSelected = meta.story({
  args: { defaultSelected: ['ruth'], expandedKeys: ['family'] },
  play: async () => {
    await expect(row('Letters')).toHaveAttribute('data-selected-inside');
    // A dot, not the bar of a selected row.
    const { height, width } = part(
      'tree-row-marker',
      row('Letters'),
    ).getBoundingClientRect();
    await expect(height).toBe(width);
  },
});

export const Empty = meta.story({
  args: {
    emptyState: (
      <>
        No collections yet.
        <Button size="sm">New collection</Button>
      </>
    ),
    items: [],
  },
});

function Level({ level }: { level: number }) {
  return (
    <TreeItem
      count={level}
      id={level}
      label={`Level ${String(level)} of the records of one county`}
    >
      {level === 8 ? null : <Level level={level + 1} />}
    </TreeItem>
  );
}

export const LongLabels = meta.story({
  globals: phoneViewport,
  play: async ({ canvasElement }) => {
    await expect(row('Level 8 of the records of one county')).toBeVisible();
    await expect(
      canvasElement.scrollWidth - canvasElement.clientWidth,
    ).toBeLessThanOrEqual(0);
  },
  render: () => (
    <Tree
      aria-label="Deep"
      defaultExpandedKeys={[1, 2, 3, 4, 5, 6, 7]}
      onSelectionChange={noChange}
      selectedKeys={[8]}
      selectionMode="multiple"
    >
      <Level level={1} />
    </Tree>
  ),
});

export const RightToLeft = meta.story({
  args: { defaultExpandedKeys: expanded, defaultSelected: ['ruth'] },
  render: (args) => (
    <I18nProvider locale="ar-EG">
      <div dir="rtl">
        <FolderPicker {...args} selectionMode="multiple" />
      </div>
    </I18nProvider>
  ),
});

export const ForcedColors = meta.story({
  render: () => (
    <div className="flex gap-6">
      <FolderPicker defaultExpandedKeys={expanded} defaultSelected={['ruth']} />
      <FolderPicker
        defaultExpandedKeys={expanded}
        defaultSelected={['ruth']}
        showCheckmark
      />
      <FolderPicker
        defaultExpandedKeys={expanded}
        defaultSelected={['ruth', 'maps']}
        selectionMode="multiple"
      />
    </div>
  ),
  tags: ['forced-colors'],
});

export const Strings = meta.story({
  play: async () => {
    const { errorLabel, retryLabel, selectedInsideLabel } = names.tree;
    await expect(row(errorLabel)).toBeVisible();
    await expect(
      screen.getByRole('button', { name: retryLabel }),
    ).toBeVisible();
    await expect(row('B')).toHaveAccessibleDescription(selectedInsideLabel);
    await expect(row('None yet')).toBeVisible();
  },
  render: () => (
    <StringsProvider strings={names}>
      <Tree
        aria-label="Files"
        expandedKeys={['failed', 'empty']}
        messages={{ emptyLabel: 'None yet' }}
        onSelectionChange={noChange}
        selectedKeys={['inside']}
        selectionMode="single"
      >
        <TreeItem
          id="failed"
          label="A"
          loadingState="error"
          onRetry={noChange}
        />
        <TreeItem id="closed" label="B">
          <TreeItem id="inside" label="C" />
        </TreeItem>
        <TreeItem id="empty" isEmpty label="D" />
      </Tree>
    </StringsProvider>
  ),
});
