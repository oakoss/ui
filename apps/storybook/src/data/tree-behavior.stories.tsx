import type { Key } from 'react-aria-components';

import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Dialog,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { nextFrame } from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { clickReal } from '#/helpers/pointer';

import preview from '../../.storybook/preview';
import { FolderPicker, folders } from './tree-demo';

const meta = preview.meta({
  component: FolderPicker,
  title: 'Data display/Tree behavior',
});

const row = (name: RegExp | string) => screen.getByRole('row', { name });
const change = fn();

const pick = (keys: Key[]) => {
  change(keys);
};

async function press(keys: string, focused: RegExp | string) {
  await userEvent.keyboard(keys);
  await waitFor(() => expect(row(focused)).toHaveFocus());
}

export const PressSelects = meta.story({
  args: { defaultExpandedKeys: ['family'], onChange: pick },
  play: async () => {
    change.mockClear();
    await clickReal(row('Photographs'));
    await expect(change).toHaveBeenLastCalledWith(['photos']);
    await expect(row('Photographs')).toHaveAttribute('aria-selected', 'true');
    // A folder too, which stays as it was.
    await clickReal(row('Letters'));
    await expect(change).toHaveBeenLastCalledWith(['letters']);
    await expect(row('Letters')).toHaveAttribute('aria-expanded', 'false');
    await clickReal(part('tree-row-chevron', row('Letters')));
    await expect(row('Letters')).toHaveAttribute('aria-expanded', 'true');
    await expect(change).toHaveBeenCalledTimes(2);
    await press('{ArrowRight}', 'Letters to Anna');
    await userEvent.keyboard('{Enter}');
    await expect(change).toHaveBeenLastCalledWith(['anna']);
  },
});

export const RangeAndAll = meta.story({
  args: {
    defaultExpandedKeys: ['family', 'letters', 'county'],
    onChange: pick,
    selectionMode: 'multiple',
  },
  play: async () => {
    change.mockClear();
    await clickReal(row('Letters to Anna'));
    await clickReal(part('checkbox-indicator', row('Photographs')));
    await expect(change).toHaveBeenLastCalledWith(['anna', 'photos']);
    const user = userEvent.setup();
    await user.keyboard('{Shift>}');
    await user.click(row('Maps'));
    await user.keyboard('{/Shift}');
    // Passes over what can't be selected.
    await expect(new Set(change.mock.lastCall?.[0])).toEqual(
      new Set(['anna', 'census', 'maps', 'photos']),
    );
    await userEvent.keyboard('{Control>}a{/Control}{Meta>}a{/Meta}');
    await expect(new Set(change.mock.lastCall?.[0])).toEqual(
      new Set([
        'anna',
        'census',
        'family',
        'letters',
        'maps',
        'photos',
        'ruth',
      ]),
    );
  },
});

export const OpensOnly = meta.story({
  args: { onChange: pick },
  play: async () => {
    change.mockClear();
    const county = row(/County/u);
    await expect(county).not.toHaveAttribute('aria-selected');
    await clickReal(county);
    await expect(county).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(county).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Enter}');
    await expect(county).not.toHaveAttribute('aria-disabled');
    // Found by the arrow keys, though it can't be chosen.
    await press('{ArrowRight}{ArrowDown}', 'Sealed records');
    await expect(row('Sealed records')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await clickReal(row('Sealed records'));
    await userEvent.keyboard('{Enter} ');
    await expect(change).not.toHaveBeenCalled();
    await press('{ArrowDown}', 'Maps');
  },
});

function MoveDialog() {
  return (
    <DialogTrigger>
      <Button>Move</Button>
      <Dialog>
        <DialogTitle>Move to</DialogTitle>
        <FolderPicker defaultSelected={['ruth']} onChange={pick} />
      </Dialog>
    </DialogTrigger>
  );
}

// It opens to what's selected, and Escape closes the dialog with it as it was.
export const InDialog = meta.story({
  play: async () => {
    change.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    await screen.findByRole('dialog');
    await waitFor(() => expect(row('Letters to Ruth')).toBeVisible());
    row('Letters to Ruth').focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(change).not.toHaveBeenCalled();
  },
  render: () => <MoveDialog />,
});

export const MarksClosedFolder = meta.story({
  args: { defaultSelected: ['anna'] },
  play: async () => {
    await waitFor(() => expect(row('Letters to Anna')).toBeVisible());
    await expect(row('Letters')).not.toHaveAttribute('data-selected-inside');
    await userEvent.tab();
    await waitFor(() => expect(row('Letters to Anna')).toHaveFocus());
    await press('{ArrowLeft}{ArrowLeft}', 'Letters');
    await expect(row('Letters')).toHaveAttribute('aria-expanded', 'false');
    await expect(row('Letters')).toHaveAccessibleDescription(
      '12 Contains selected items',
    );
    await expect(part('tree-row-marker', row('Letters'))).toBeVisible();
  },
});

const open = fn();

const openFile = (key: Key) => {
  open(key);
};

function Openable({ isMultiple = false }: { isMultiple?: boolean }) {
  const [selected, setSelected] = useState(() => new Set<Key>());
  const items = (
    <>
      <TreeItem id="letters" label="Letters">
        <TreeItem id="anna" label="Letter to Anna" />
      </TreeItem>
      <TreeItem id="maps" label="Maps" />
    </>
  );
  return isMultiple ? (
    <Tree
      aria-label="Files"
      onAction={openFile}
      onSelectionChange={setSelected}
      selectedKeys={selected}
      selectionMode="multiple"
    >
      {items}
    </Tree>
  ) : (
    <Tree aria-label="Files" onAction={openFile}>
      {items}
    </Tree>
  );
}

export const PressOpens = meta.story({
  play: async () => {
    open.mockClear();
    await clickReal(row('Maps'));
    await expect(open).toHaveBeenLastCalledWith('maps');
    await userEvent.keyboard('{Home}{Enter}');
    await expect(open).toHaveBeenLastCalledWith('letters');
  },
  render: () => <Openable />,
});

export const CheckboxBesideAction = meta.story({
  play: async () => {
    open.mockClear();
    await clickReal(part('checkbox-indicator', row('Maps')));
    await expect(row('Maps')).toHaveAttribute('aria-selected', 'true');
    await expect(open).not.toHaveBeenCalled();
    // While choosing, a press chooses.
    await clickReal(row('Letters'));
    await expect(row('Letters')).toHaveAttribute('aria-selected', 'true');
    await clickReal(row('Letters'));
    await clickReal(row('Maps'));
    await clickReal(row('Maps'));
    await expect(open).toHaveBeenLastCalledWith('maps');
    // Space ticks a row, so its checkbox is no Tab stop of its own.
    await userEvent.tab();
    await expect(document.body).toHaveFocus();
  },
  render: () => <Openable isMultiple />,
});

export const Keys = meta.story({
  args: { defaultExpandedKeys: ['family'], hasMenu: true },
  play: async () => {
    await userEvent.tab();
    await waitFor(() => expect(row('Family papers')).toHaveFocus());
    await press('{ArrowRight}', 'Letters');
    await press('{End}', 'Maps');
    await press('ph', 'Photographs');
    await press('{Home}', 'Family papers');
    await userEvent.tab();
    await expect(
      screen.getByRole('button', { name: 'Options for Family papers' }),
    ).toHaveFocus();
    await press('{ArrowDown}', 'Letters');
    await nextFrame();
    await userEvent.tab({ shift: true });
    await expect(document.body).toHaveFocus();
  },
});

export const LoadsLater = meta.story({
  play: async () => {
    await expect(screen.getByText('No folders yet.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Load' }));
    await waitFor(() => expect(row('Letters to Ruth')).toBeVisible());
  },
  render: function Render() {
    const [hasLoaded, setHasLoaded] = useState(false);
    return (
      <FolderPicker
        defaultSelected={['ruth']}
        emptyState={
          <>
            No folders yet.
            <Button
              onPress={() => {
                setHasLoaded(true);
              }}
              size="sm"
            >
              Load
            </Button>
          </>
        }
        items={hasLoaded ? folders : []}
      />
    );
  },
});

// Its rows about loading aren't things to choose.
export const StatusIsNoChoice = meta.story({
  play: async () => {
    change.mockClear();
    const failure = row('Couldn’t load.');
    await expect(failure).not.toHaveAttribute('aria-selected');
    await expect(failure).not.toHaveAttribute('aria-disabled');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    const retry = screen.getByRole('button', { name: 'Try again' });
    await waitFor(() => expect(retry).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(row('Letter to Anna')).toHaveFocus());
    await userEvent.keyboard('{Control>}a{/Control}{Meta>}a{/Meta}');
    await expect(new Set(change.mock.lastCall?.[0])).toEqual(
      new Set(['anna', 'letters']),
    );
  },
  render: function Render() {
    const [hasLoaded, setHasLoaded] = useState(false);
    return (
      <Tree
        aria-label="Files"
        defaultExpandedKeys={['letters']}
        onSelectionChange={(keys) => {
          change([...keys]);
        }}
        selectedKeys={[]}
        selectionMode="multiple"
      >
        <TreeItem
          id="letters"
          label="Letters"
          loadingState={hasLoaded ? 'idle' : 'error'}
          onRetry={() => {
            setHasLoaded(true);
          }}
        >
          {hasLoaded ? <TreeItem id="anna" label="Letter to Anna" /> : null}
        </TreeItem>
      </Tree>
    );
  },
});
