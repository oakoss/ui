import type { Key } from 'react-aria-components';

import * as Icon from '@oakoss/ui/components/icons';
import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { wait } from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { clickReal } from '#/helpers/pointer';

import preview from '../../.storybook/preview';
import { FolderPicker } from './tree-demo';

const meta = preview.meta({
  component: FolderPicker,
  title: 'Data display/Tree selection',
});

const row = (name: string) => screen.getByRole('row', { name });
const change = fn();
const open = fn();

const pick = (keys: Key[]) => {
  change(keys);
};

const chosen = () => new Set(change.mock.lastCall?.[0]);

// A press at the checkbox itself, wherever it lands.
async function shiftClick(target: Element) {
  const { height, left, top, width } = target.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  if (!hit) throw new Error('Nothing there');
  const user = userEvent.setup();
  await user.keyboard('{Shift>}');
  await user.click(hit);
  await user.keyboard('{/Shift}');
}

const all = { defaultExpandedKeys: ['family', 'letters', 'county'] };

// The app here keeps a copy of the keys, not the set it was given.
export const RangeFromCheckbox = meta.story({
  args: { ...all, onChange: pick, selectionMode: 'multiple' },
  play: async () => {
    await clickReal(row('Letters to Anna'));
    await shiftClick(part('checkbox-indicator', row('Photographs')));
    await expect(chosen()).toEqual(new Set(['anna', 'photos', 'ruth']));
    // And back.
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
    await waitFor(() => expect(chosen()).toEqual(new Set(['anna', 'ruth'])));
    // The row took the press, and with it the focus.
    await clickReal(part('checkbox-indicator', row('Maps')));
    await expect(row('Maps')).toHaveFocus();
  },
});

// Nor does a range, made smaller, clear what a folder hid while it was made.
export const ReopenedStaysAsItWas = meta.story({
  args: { ...all, onChange: pick, selectionMode: 'multiple' },
  play: async () => {
    const chevron = () => part('tree-row-chevron', row('Letters'));
    await clickReal(row('Letters to Ruth'));
    await clickReal(chevron());
    await clickReal(row('Family papers'));
    await shiftClick(row('Photographs'));
    await clickReal(chevron());
    await shiftClick(row('Letters'));
    await expect(chosen()).toContain('ruth');
  },
});

// What a closed folder hides is neither added nor lost.
export const HiddenStaysAsItWas = meta.story({
  args: { ...all, onChange: pick, selectionMode: 'multiple' },
  play: async () => {
    await clickReal(row('Letters to Anna'));
    await clickReal(part('tree-row-chevron', row('Letters')));
    await shiftClick(row('Photographs'));
    await expect(chosen()).toEqual(new Set(['anna', 'photos']));
    await userEvent.keyboard('{Control>}a{/Control}{Meta>}a{/Meta}');
    await expect(chosen()).toEqual(
      new Set(['anna', 'census', 'family', 'letters', 'maps', 'photos']),
    );
  },
});

export const KeepsOne = meta.story({
  play: async () => {
    change.mockClear();
    await clickReal(row('Maps'));
    await expect(row('Maps')).toHaveAttribute('aria-selected', 'true');
    await expect(change).not.toHaveBeenCalledWith([]);
  },
  render: () => (
    <Tree
      aria-label="Files"
      disallowEmptySelection
      onSelectionChange={(keys) => {
        change([...keys]);
      }}
      selectedKeys={['maps']}
      selectionMode="single"
    >
      <TreeItem id="maps" label="Maps" />
    </Tree>
  ),
});

function Openable() {
  const [selected, setSelected] = useState(() => new Set<Key>());
  return (
    <Tree
      aria-label="Files"
      defaultExpandedKeys={['empty']}
      onAction={(key) => {
        open(key);
      }}
      onSelectionChange={setSelected}
      selectedKeys={selected}
      selectionMode="multiple"
    >
      <TreeItem id="first" label="First" />
      <TreeItem id="second" label="Second" />
      <TreeItem id="third" label="Third" />
      <TreeItem id="folder" isSelectable={false} label="Folder">
        <TreeItem id="inside" label="Inside" />
      </TreeItem>
      <TreeItem id="notice" isSelectable={false} label="Notice" />
      <TreeItem id="empty" isEmpty label="Empty" />
    </Tree>
  );
}

export const OpensOrActs = meta.story({
  play: async () => {
    open.mockClear();
    // A folder nobody can choose opens, whatever else a press does.
    await clickReal(row('Folder'));
    await expect(row('Inside')).toBeVisible();
    await clickReal(row('Notice'));
    await expect(row('Notice')).not.toHaveAttribute('aria-disabled');
    // Not an item of the app's.
    await clickReal(row('Nothing here yet.'));
    await expect(open.mock.calls).toEqual([['notice']]);
    // Beside the box is still the checkbox, not a press on the row.
    const box = part('checkbox-indicator', row('First'));
    const { bottom, left } = box.getBoundingClientRect();
    await expect(
      part('tree-item-checkbox', row('First')).contains(
        document.elementFromPoint(left + 4, bottom + 5),
      ),
    ).toBe(true);
    await clickReal(box);
    await shiftClick(part('checkbox-indicator', row('Third')));
    await expect(row('Second')).toHaveAttribute('aria-selected', 'true');
    await expect(open).toHaveBeenCalledTimes(1);
    // A press with Shift doesn't outlast itself.
    await userEvent.keyboard(' ');
    await expect(row('Third')).toHaveAttribute('aria-selected', 'false');
  },
  render: () => <Openable />,
});

export const Unselectable = meta.story({
  play: async () => {
    // Its menu works, so the row isn't called unavailable.
    await expect(row('With a menu')).not.toHaveAttribute('aria-disabled');
    await expect(row('Alone')).toHaveAttribute('aria-disabled', 'true');
    // Opened by a press, though only a status row is inside.
    await clickReal(row('Failed'));
    await expect(row('Couldn’t load.')).toBeVisible();
    for (const name of ['Empty', 'Not loaded']) {
      await clickReal(row(name));
      await expect(row(name)).toHaveAttribute('aria-expanded', 'true');
    }
    await clickReal(row('Disabled'));
    await expect(row('Disabled')).toHaveAttribute('aria-expanded', 'false');
  },
  render: () => (
    <Tree
      aria-label="Files"
      className="max-w-72"
      onSelectionChange={() => undefined}
      selectedKeys={[]}
      selectionMode="single"
    >
      <TreeItem
        end={
          <Button
            aria-label="Options"
            intent="neutral"
            size="icon-sm"
            variant="ghost"
          >
            <Icon.Ellipsis />
          </Button>
        }
        id="menu"
        isSelectable={false}
        label="With a menu"
      />
      <TreeItem id="alone" isSelectable={false} label="Alone" />
      <TreeItem
        id="failed"
        isSelectable={false}
        label="Failed"
        loadingState="error"
      />
      <TreeItem id="empty" isEmpty isSelectable={false} label="Empty" />
      <TreeItem
        hasChildItems
        id="unloaded"
        isSelectable={false}
        label="Not loaded"
      />
      <TreeItem id="disabled" isDisabled isSelectable={false} label="Disabled">
        <TreeItem id="inside" label="Inside" />
      </TreeItem>
    </Tree>
  ),
});

function Changing() {
  const [selected, setSelected] = useState<readonly Key[]>([]);
  return (
    <div className="flex flex-col gap-4">
      <Tree
        aria-label="Files"
        onAction={() => {
          open(selected.length);
        }}
        onSelectionChange={(keys) => {
          setSelected([...keys]);
        }}
        selectedKeys={selected}
        selectionMode="multiple"
      >
        <TreeItem id="first" label="First" />
        <TreeItem id="second" label="Second" />
        <TreeItem id="notice" isSelectable={false} label="Notice" />
      </Tree>
      <Button
        onPress={() => {
          setSelected(['first', 'second']);
        }}
      >
        Choose both
      </Button>
      <Button
        onPress={() => {
          setSelected([]);
        }}
      >
        Clear
      </Button>
    </div>
  );
}

// The app's own changes show, after the user's, and `onAction` knows of them.
export const AppChangesSelection = meta.story({
  play: async () => {
    await clickReal(part('checkbox-indicator', row('First')));
    await userEvent.click(screen.getByRole('button', { name: 'Choose both' }));
    await expect(row('Second')).toHaveAttribute('aria-selected', 'true');
    await clickReal(row('Notice'));
    await expect(open).toHaveBeenLastCalledWith(2);
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await expect(row('First')).toHaveAttribute('aria-selected', 'false');
    await expect(row('Second')).toHaveAttribute('aria-selected', 'false');
  },
  render: () => <Changing />,
});

const rows = Array.from({ length: 30 }, (_, index) => `Page ${String(index)}`);

function LateItem() {
  const [selected, setSelected] = useState<readonly Key[]>(['late']);
  const [hasLoaded, setHasLoaded] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Tree
        aria-label="Files"
        className="block h-48 overflow-y-auto"
        onSelectionChange={(keys) => {
          setSelected([...keys]);
        }}
        selectedKeys={selected}
        selectionMode="single"
      >
        {rows.map((name) => (
          <TreeItem id={name} key={name} label={name} />
        ))}
        <TreeItem hasChildItems id="folder" label="Folder">
          {hasLoaded ? <TreeItem id="late" label="Late" /> : null}
        </TreeItem>
      </Tree>
      <Button
        onPress={() => {
          setHasLoaded(true);
        }}
      >
        Load
      </Button>
      <Button
        onPress={() => {
          setTimeout(() => {
            setHasLoaded(true);
          }, 300);
        }}
      >
        Load soon
      </Button>
    </div>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

const isStill = async () => {
  await wait(300);
  const { scrollTop } = screen.getByRole('treegrid');
  await expect(scrollTop).toBe(0);
  await expect(screen.queryByRole('row', { name: 'Late' })).toBeNull();
};

// Its folder stays closed: someone chose another item before it loaded.
export const ReplacedBeforeLoading = meta.story({
  play: async () => {
    await clickReal(row('Page 1'));
    await userEvent.click(button('Load'));
    await isStill();
  },
  render: () => <LateItem />,
});

// Or someone is using the tree as it loads.
export const LoadsWhileInUse = meta.story({
  play: async () => {
    await userEvent.click(button('Load soon'));
    row('Page 1').focus();
    await wait(300);
    await isStill();
    await expect(row('Page 1')).toHaveFocus();
  },
  render: () => <LateItem />,
});

export const LoadsUnattended = meta.story({
  play: async () => {
    await userEvent.click(button('Load'));
    await waitFor(() => expect(row('Late')).toBeVisible());
    await waitFor(async () => {
      const { scrollTop } = screen.getByRole('treegrid');
      await expect(scrollTop).toBeGreaterThan(100);
    });
  },
  render: () => <LateItem />,
});
